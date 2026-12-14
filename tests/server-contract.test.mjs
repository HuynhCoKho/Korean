import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = readFileSync(new URL('../apps-script/Web.gs', import.meta.url), 'utf8');
const methods = [
  'login', 'register', 'getBootstrapData', 'setCurrentCourse',
  'saveLessonProgress', 'saveVocabulary', 'saveQuizResult', 'saveProfile',
];

function makeServer(overrides = {}) {
  // The storage and account implementations stay in the private Apps Script project.
  const context = vm.createContext({ MAX_VOCAB_PER_USER: 100 });
  for (const name of methods) {
    context[name + '_'] = overrides[name] ?? (() => { throw new Error('Unexpected dispatch'); });
  }
  vm.runInContext(source, context, { filename: 'Web.gs' });
  return context;
}

test('the eight learner operations use a fixed allowlist and preserve arguments', () => {
  const calls = [];
  const server = makeServer(Object.fromEntries(methods.map(name => [name, (...args) => {
    calls.push({ name, args });
    return { dispatched: name };
  }])));
  const inputs = [
    ['login', [{ username: 'hana', password: 'sample-password' }]],
    ['register', [{ username: 'hana', password: 'sample-password' }]],
    ['getBootstrapData', ['signed-token']],
    ['setCurrentCourse', ['signed-token', 'demo']],
    ['saveLessonProgress', ['signed-token', { day: 2, completed: true }]],
    ['saveVocabulary', ['signed-token', { word: '안녕', meaning: 'xin chào' }]],
    ['saveQuizResult', ['signed-token', { day: 2, score: 90 }]],
    ['saveProfile', ['signed-token', { dailyGoal: 20 }]],
  ];
  for (const [method, args] of inputs) {
    assert.deepEqual(JSON.parse(JSON.stringify(server.bridgeCall(method, args))), {
      ok: true, result: { dispatched: method },
    });
  }
  assert.deepEqual(calls, inputs.map(([name, args]) => ({ name, args })));
  assert.deepEqual(JSON.parse(JSON.stringify(server.bridgeCall('unknownAction', []))), {
    ok: false, error: { message: 'Yêu cầu gửi tới Google không hợp lệ.' },
  });
});

test('missing, extra, malformed, non-JSON and oversized arguments are rejected before dispatch', () => {
  let dispatches = 0;
  const server = makeServer({ saveProfile: () => { dispatches += 1; return { ok: true }; } });
  const wrongArity = server.bridgeCall('saveProfile', ['signed-token']);
  const wrongPayload = server.bridgeCall('saveProfile', ['signed-token', 'not-an-object']);
  const unsafeObject = server.bridgeCall('saveProfile', ['signed-token', JSON.parse('{"constructor":1}')]);
  const cycle = [];
  cycle.push(cycle);
  const nonJson = server.bridgeCall('saveProfile', ['signed-token', cycle]);
  const oversized = server.bridgeCall('saveProfile', ['signed-token', { notes: 'x'.repeat(70000) }]);
  const extra = server.bridgeCall('saveProfile', ['signed-token', {}, 1]);
  const failures = [wrongArity, wrongPayload, unsafeObject, nonJson, oversized, extra];
  for (const result of failures) assert.equal(result.ok, false);
  assert.equal(dispatches, 0);
});

test('all responses hide spreadsheet/service details from infrastructure errors', () => {
  const server = makeServer({ saveProfile: () => { throw new Error('sensitive infrastructure detail'); } });
  assert.deepEqual(JSON.parse(JSON.stringify(server.bridgeCall('saveProfile', ['signed-token', {}]))), {
    ok: false,
    error: { message: 'Không xử lý được dữ liệu trên máy chủ Google. Vui lòng thử lại sau.' },
  });
});

test('sign-in dispatch permits the guest bootstrap flow to request reauthentication', () => {
  const server = makeServer({ getBootstrapData: token => { assert.equal(token, ''); throw new Error('AUTH_REQUIRED'); } });
  assert.equal(server.bridgeCall('getBootstrapData', ['']).error.message, 'AUTH_REQUIRED');
});

test('the normal web app and embedded bridge use separate views and framing policies', () => {
  const server = makeServer();
  const view = name => ({
    name, setTitle() { return this; }, addMetaTag() { return this; },
    setXFrameOptionsMode(mode) { this.mode = mode; return this; },
  });
  server.HtmlService = {
    createHtmlOutputFromFile: view,
    createHtmlOutput: message => ({ message }),
    createTemplateFromFile: name => ({ evaluate() { return { ...view(name), channel: this.bridgeChannel }; } }),
    XFrameOptionsMode: { ALLOWALL: 'embed' },
  };
  const direct = server.doGet();
  assert.equal(direct.name, 'Index');
  assert.equal(direct.mode, undefined);
  const channel = 'a'.repeat(64);
  const bridge = server.doGet({ parameter: { bridge: '1', channel } });
  assert.equal(bridge.name, 'Bridge');
  assert.equal(bridge.mode, 'embed');
  assert.equal(bridge.channel, channel);
  assert.ok(server.doGet({ parameter: { bridge: '1', channel: 'bad' } }).message);
});
