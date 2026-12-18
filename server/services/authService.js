// =======================================================
// server/services/authService.js
// Nghiệp vụ Xác thực người dùng qua kết nối SQL Server trực tiếp
// Tham chiếu: Rule 04 & Rule.md mục 8
// =======================================================

const authRepository = require('../repositories/authRepository');
const { setSessionPool } = require('../config/database');

/**
 * Xác thực đăng nhập và giữ lại Connection Pool của tài khoản để gắn vào session.
 * @param {string} username
 * @param {string} password
 * @returns {Promise<{ user: Object, pool: Object }>}
 */
exports.authenticateWithPool = async (username, password) => {
  const { user, pool } = await authRepository.verifyCredentials(username, password);

  if (!user || !pool) {
    if (pool) {
      await pool.close().catch(() => {});
    }
    const error = new Error('Không thể xác thực tài khoản. Vui lòng kiểm tra lại.');
    error.status = 401;
    throw error;
  }

  return { user, pool };
};

/**
 * Xác thực đăng nhập một lần (tự đóng pool sau khi lấy thông tin — dùng cho script kiểm thử)
 * @param {string} username
 * @param {string} password
 * @returns {Promise<Object>} { manv, hoTen, username, role, mustChangePassword }
 */
exports.authenticate = async (username, password) => {
  const { user, pool } = await exports.authenticateWithPool(username, password);
  await pool.close().catch(() => {});
  return user;
};

/**
 * Đổi mật khẩu: gọi Repository → SP sp_DoiMatKhau
 * @param {string} username
 * @param {string} oldPassword
 * @param {string} newPassword
 * @returns {Promise<boolean>}
 */
exports.changePassword = async (username, oldPassword, newPassword) => {
  return await authRepository.changePassword(username, oldPassword, newPassword);
};

/**
 * Cập nhật lại Connection Pool của phiên bằng mật khẩu mới sau khi đổi mật mã
 * @param {string} sessionId
 * @param {string} username
 * @param {string} newPassword
 */
exports.refreshSessionPool = async (sessionId, username, newPassword) => {
  if (!sessionId) return;
  const newPool = await authRepository.createUserPool(username, newPassword);
  await setSessionPool(sessionId, newPool);
};

/**
 * Lấy danh sách lịch sử biến động mật khẩu (Hộp Đen Minh Bạch) của tài khoản
 * @param {string} username
 * @returns {Promise<Array>}
 */
exports.getPasswordAuditLogs = async (username) => {
  return await authRepository.getPasswordAuditLogs(username);
};
