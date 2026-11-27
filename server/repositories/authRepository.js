// =======================================================
// server/repositories/authRepository.js
// Tầng truy xuất CSDL duy nhất cho xác thực
// Kết nối SQL Server trực tiếp bằng username/password người dùng nhập,
// sau đó mới gọi Stored Procedure trên chính kết nối đó.
// Tham chiếu: Rule.md mục 9, 12 & Rule 04
// SP: sp_XacThucTaiKhoan, sp_DoiMatKhau, sp_NhatKyMatKhau_GetByUsername
// =======================================================

const { getPool, connectWithCredentials, sql } = require('../config/database');

/**
 * Xác thực tài khoản bằng cách mở kết nối SQL Server trực tiếp với username/password.
 * Nếu kết nối thành công -> gọi sp_XacThucTaiKhoan ngay trên chính pool vừa mở.
 * @param {string} username - Tên đăng nhập SQL Server Login (VD: NV_1, NV_2)
 * @param {string} password - Mật khẩu người dùng nhập
 * @returns {Promise<{ user: Object|null, pool: sql.ConnectionPool }>}
 */
exports.verifyCredentials = async (username, password) => {
  let userPool = null;
  try {
    // 1. Tạo cấu hình 4 thông số (server, database, user, password) và mở kết nối trực tiếp
    userPool = await connectWithCredentials(username, password);
  } catch (err) {
    const authError = new Error(
      err.code === 'ELOGIN' || err.number === 18456 || (err.message && err.message.toLowerCase().includes('login failed'))
        ? 'Tên đăng nhập hoặc mật khẩu không chính xác.'
        : 'Không thể kết nối cơ sở dữ liệu bằng tài khoản này.'
    );
    authError.status = 401;
    throw authError;
  }

  try {
    // 2. Kết nối thành công -> gọi SP trên chính kết nối đó để lấy thông tin từ Login
    const result = await userPool.request().execute('sp_XacThucTaiKhoan');

    if (!result.recordset || result.recordset.length === 0) {
      await userPool.close().catch(() => {});
      return { user: null, pool: null };
    }

    return {
      user: result.recordset[0],
      pool: userPool
    };
  } catch (err) {
    // Đóng pool vừa mở nếu tài khoản chưa được phân quyền trong CSDL QLVT
    if (userPool) {
      await userPool.close().catch(() => {});
    }
    if (!err.status) {
      err.status = 401;
    }
    throw err;
  }
};

/**
 * Đổi mật khẩu tài khoản SQL Server Login qua SP sp_DoiMatKhau
 * @param {string} username - Tên đăng nhập hiện tại
 * @param {string} oldPassword - Mật khẩu cũ cần xác minh
 * @param {string} newPassword - Mật khẩu mới
 * @returns {Promise<boolean>} true nếu thành công
 */
exports.changePassword = async (username, oldPassword, newPassword) => {
  const pool = await getPool();
  await pool.request()
    .input('Username', sql.NVarChar(50), username)
    .input('OldPassword', sql.NVarChar(100), oldPassword)
    .input('NewPassword', sql.NVarChar(100), newPassword)
    .execute('sp_DoiMatKhau');

  return true;
};

/**
 * Mở lại kết nối mới bằng mật khẩu mới sau khi đổi mật khẩu thành công
 * @param {string} username
 * @param {string} newPassword
 * @returns {Promise<sql.ConnectionPool>}
 */
exports.createUserPool = async (username, newPassword) => {
  return await connectWithCredentials(username, newPassword);
};

/**
 * Lấy danh sách nhật ký biến động mật khẩu (Hộp Đen Minh Bạch) của tài khoản
 * Gọi Stored Procedure: sp_NhatKyMatKhau_GetByUsername
 * @param {string} username - Tên đăng nhập cần tra cứu lịch sử
 * @returns {Promise<Array>} Danh sách nhật ký biến động
 */
exports.getPasswordAuditLogs = async (username) => {
  const pool = await getPool();
  const result = await pool.request()
    .input('Username', sql.NVarChar(50), username)
    .execute('sp_NhatKyMatKhau_GetByUsername');

  return result.recordset || [];
};
