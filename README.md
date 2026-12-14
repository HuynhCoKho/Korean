# Korean Tutor

[Mở Korean Tutor](https://huynhcokho.github.io/Korean/) để học tiếng Hàn bằng tiếng Việt. Dùng tài khoản Korean Tutor hiện có hoặc chọn **Tạo tài khoản**. Khi đổi giữa hai địa chỉ, hãy đăng nhập bằng cùng tài khoản để tiếp tục học.

Ứng dụng có bài học theo ngày, tập viết Hangul, luyện hội thoại, sổ từ vựng, thẻ ôn tập, bài kiểm tra và báo cáo tiến độ. Phát âm sử dụng giọng tiếng Hàn trên thiết bị.

## Mã nguồn và kiểm thử

- GitHub Pages phục vụ `docs/index.html` từ nhánh `main`. Đây cũng là giao diện của ứng dụng Google.
- `apps-script/Bridge.html` và `apps-script/Web.gs` kết nối giao diện với ứng dụng Google. Phần lưu trữ và cấu hình được quản lý riêng. Bản sao repo không tự tạo máy chủ mới.
- Chạy `node --test` bằng Node.js 22 trở lên để kiểm tra giao tiếp và xử lý lỗi với dữ liệu giả. Để sử dụng đầy đủ, mở trang chính thức ở trên.
