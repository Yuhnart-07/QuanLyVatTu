// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/controllers/adminController.js
// Mô tả: Tiếp nhận HTTP Request và gửi trả HTTP Response cho Quản trị hệ thống (Mục 3.1 & 3.2).
// Tham chiếu: Rule.md mục 7, De.md Mục II.3 (Chỉ Admin có quyền)
// ====================================================================================

const adminService = require('../services/adminService');

exports.showLogins = async (req, res, next) => {
  try {
    const logins = await adminService.getAllLogins();
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ success: true, logins });
    }
    res.render('admin/logins', {
      title: 'Quản lý tài khoản đăng nhập (Tạo / Xóa Login)',
      logins, path: '/admin/logins'
    });
  } catch (err) { next(err); }
};

exports.createLogin = async (req, res, next) => {
  try {
    const { manv, username, password, role } = req.body;
    await adminService.createLogin({ manv, username, password, role });
    res.status(201).json({ success: true, message: 'Tạo tài khoản đăng nhập thành công.' });
  } catch (err) { next(err); }
};

exports.deleteLogin = async (req, res, next) => {
  try {
    await adminService.deleteLogin(req.params.username, req.user || req.session.user);
    res.json({ success: true, message: 'Xóa tài khoản đăng nhập thành công.' });
  } catch (err) { next(err); }
};

exports.showBackupRestore = async (req, res, next) => {
  try {
    const backupHistory = await adminService.getBackupHistory();
    res.render('admin/backup', {
      title: 'Sao lưu & Phục hồi CSDL',
      backupHistory, path: '/admin/backup-restore'
    });
  } catch (err) { next(err); }
};

exports.backupDatabase = async (req, res, next) => {
  try {
    const result = await adminService.backupDatabase();
    res.json({
      success: true,
      message: 'Sao lưu CSDL thành công.',
      backup: result
    });
  } catch (err) { next(err); }
};

exports.restoreDatabase = async (req, res, next) => {
  try {
    // Chỉ nhận tên file do server sinh ra; tuyệt đối không nhận đường dẫn từ trình duyệt.
    await adminService.restoreDatabase(req.body.fileName);
    res.json({ success: true, message: 'Phục hồi CSDL thành công.' });
  } catch (err) { next(err); }
};
