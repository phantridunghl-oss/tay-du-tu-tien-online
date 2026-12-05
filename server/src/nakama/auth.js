/**
 * Hook xác thực Email & Mật khẩu cho Nakama.
 *
 * Cơ chế bảo mật mật khẩu:
 * - Client gửi email + mật khẩu qua HTTPS (`POST /v2/account/authenticate/email`).
 * - Hook `beforeAuthenticateEmail` kiểm tra định dạng email và độ mạnh mật khẩu
 *   khi đăng ký tài khoản mới; tuyệt đối không ghi log hoặc lưu giữ mật khẩu gốc.
 * - Sau khi hook cho phép đi tiếp, nhân lõi Nakama tự động băm mật khẩu bằng
 *   thuật toán bcrypt (kèm salt ngẫu nhiên) trước khi lưu vào bảng `users` trong PostgreSQL.
 */

function isValidEmail(email) {
  if (typeof email !== "string") { return false; }
  var trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 120) { return false; }
  var re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(trimmed);
}

function isStrongPassword(password) {
  if (typeof password !== "string") { return false; }
  if (password.length < 8 || password.length > 128) { return false; }
  var hasLetter = /[A-Za-z]/.test(password);
  var hasDigit = /[0-9]/.test(password);
  return hasLetter && hasDigit;
}

function beforeAuthenticateEmail(ctx, logger, nk, data) {
  var account = data && data.account ? data.account : {};
  var email = account.email || "";
  var password = account.password || "";

  if (!isValidEmail(email)) {
    throw new Error("Định dạng email không hợp lệ.");
  }

  // Khi đăng ký mới (data.create === true), áp dụng chính sách mật khẩu tối thiểu 8 ký tự gồm chữ và số.
  // Khi đăng nhập, chỉ kiểm tra không rỗng để Nakama đối chiếu bcrypt hash trong PostgreSQL.
  if (data && data.create) {
    if (!isStrongPassword(password)) {
      throw new Error("Mật khẩu đăng ký phải dài ít nhất 8 ký tự và chứa cả chữ cái lẫn chữ số.");
    }
  } else {
    if (typeof password !== "string" || password.length === 0) {
      throw new Error("Vui lòng nhập mật khẩu.");
    }
  }

  // Chuẩn hóa email về chữ thường (không chạm hay log password)
  account.email = email.trim().toLowerCase();
  data.account = account;
  return data;
}

function afterAuthenticateEmail(ctx, logger, nk, data, request) {
  // Chỉ log userId và trạng thái tạo mới, tuyệt đối không log mật khẩu hay token
  var uid = (ctx && ctx.userId) ? ctx.userId : "unknown";
  var created = !!(data && data.created);
  logger.info("Email auth succeeded for userId=" + uid + " created=" + created);
}

module.exports = {
  isValidEmail: isValidEmail,
  isStrongPassword: isStrongPassword,
  beforeAuthenticateEmail: beforeAuthenticateEmail,
  afterAuthenticateEmail: afterAuthenticateEmail
};
