// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/services/adminService.js
// Mô tả: Tầng nghiệp vụ (Business Logic) cho Quản trị hệ thống (Mục 3.1 & 3.2).
//         Điều phối luồng xử lý dữ liệu và kiểm tra các ràng buộc an toàn nghiệp vụ.
// Tham chiếu: Rule.md mục 8, De.md Mục II.3
// ====================================================================================

const adminRepository = require('../repositories/adminRepository');

exports.getAllLogins = async () => adminRepository.getAllLogins();
exports.createLogin = async (data) => adminRepository.createLogin(data);

exports.deleteLogin = async (username, currentLoggedInUser) => {
  if (currentLoggedInUser && currentLoggedInUser.username &&
      currentLoggedInUser.username.trim().toLowerCase() === username.trim().toLowerCase()) {
    const error = new Error('Không được phép tự xóa tài khoản đang đăng nhập.');
    error.status = 400;
    throw error;
  }
  return adminRepository.deleteLogin(username);
};

exports.getBackupHistory = async () => adminRepository.getBackupHistory();
exports.backupDatabase = async () => adminRepository.backupDatabase();
exports.restoreDatabase = async (fileName) => {
  if (!fileName) {
    const error = new Error('Vui lòng chọn bản sao lưu cần phục hồi.');
    error.status = 400;
    throw error;
  }
  return adminRepository.restoreDatabase(fileName);
};
