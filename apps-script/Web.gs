/* ================= WEB APP ================= */
function doGet(e) {
  if (e && e.parameter && e.parameter.bridge === '1') {
    const channel = String(e.parameter.channel || '');
    if (!/^[a-f0-9]{64}$/.test(channel)) return HtmlService.createHtmlOutput('Kết nối không hợp lệ.');
    const bridge = HtmlService.createTemplateFromFile('Bridge');
    bridge.bridgeChannel = channel;
    return bridge.evaluate()
      .setTitle('Kết nối Korean Tutor')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Korean Tutor - Học tiếng Hàn mỗi ngày')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Public RPC surface for the GitHub Pages interface. Keep this allowlist narrow. */
function bridgeCall(method, args) {
  const methods = {
    login: { fn: login_, arity: 1 },
    register: { fn: register_, arity: 1 },
    getBootstrapData: { fn: getBootstrapData_, arity: 1 },
    setCurrentCourse: { fn: setCurrentCourse_, arity: 2 },
    saveLessonProgress: { fn: saveLessonProgress_, arity: 2 },
    saveVocabulary: { fn: saveVocabulary_, arity: 2 },
    saveQuizResult: { fn: saveQuizResult_, arity: 2 },
    saveProfile: { fn: saveProfile_, arity: 2 }
  };
  try {
    if (typeof method !== 'string' || !Object.prototype.hasOwnProperty.call(methods, method) || !Array.isArray(args)) {
      throw new Error('RPC_INVALID');
    }
    const entry = methods[method];
    if (args.length !== entry.arity || !bridgeJsonValue_(args, 0, []) || JSON.stringify(args).length > 65536) {
      throw new Error('RPC_INVALID');
    }
    if (method === 'login' || method === 'register') {
      const fields = args[0];
      if (!fields || typeof fields.username !== 'string' || typeof fields.password !== 'string' ||
          fields.username.length > 100 || fields.password.length > 64 ||
          (fields.displayName !== undefined && typeof fields.displayName !== 'string')) throw new Error('RPC_INVALID');
    } else {
      if (typeof args[0] !== 'string' || args[0].length > 2048) throw new Error('RPC_INVALID');
      if (method === 'setCurrentCourse') {
        if (typeof args[1] !== 'string' || args[1].length > 200) throw new Error('RPC_INVALID');
      } else if (entry.arity === 2 && (!args[1] || typeof args[1] !== 'object' || Array.isArray(args[1]))) {
        throw new Error('RPC_INVALID');
      }
    }
    const result = entry.fn.apply(null, args);
    return { ok: true, result: result === undefined ? null : result };
  } catch (error) {
    return { ok: false, error: { message: bridgeError_(error) } };
  }
}

function bridgeJsonValue_(value, depth, parents) {
  if (depth > 12) return false;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value !== 'object' || parents.indexOf(value) !== -1) return false;
  const keys = Object.keys(value);
  if (keys.length > 5000) return false;
  parents.push(value);
  const valid = keys.every(key => key !== '__proto__' && key !== 'constructor' && key !== 'prototype' && bridgeJsonValue_(value[key], depth + 1, parents));
  parents.pop();
  return valid;
}

function bridgeError_(error) {
  const safeMessages = [
    'AUTH_REQUIRED',
    'Hệ thống đang bận, vui lòng thử lại sau ít phút.',
    'Tên đăng nhập gồm 3 đến 20 ký tự: chữ thường không dấu, số, dấu chấm hoặc gạch dưới.',
    'Mật khẩu cần từ 6 đến 64 ký tự.',
    'Tên đăng nhập này đã có người dùng.',
    'Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 10 phút.',
    'Sai tên đăng nhập hoặc mật khẩu.',
    'Khóa học không tồn tại hoặc đang tắt.',
    'Bài học không tồn tại trong khóa này.',
    'Cần nhập từ tiếng Hàn và nghĩa.',
    'Sổ tay đã đạt giới hạn ' + MAX_VOCAB_PER_USER + ' từ.'
  ];
  const message = error && typeof error.message === 'string' ? error.message : '';
  if (safeMessages.indexOf(message) !== -1) return message;
  if (message === 'RPC_INVALID') return 'Yêu cầu gửi tới Google không hợp lệ.';
  return 'Không xử lý được dữ liệu trên máy chủ Google. Vui lòng thử lại sau.';
}
