// ====================================================================================
// File: server/routes/adminRoutes.js
// Mô tả: Định tuyến các chức năng Quản trị hệ thống (Chỉ dành cho Admin).
//         Luồng: Route -> Validator Middleware -> Controller
// Tham chiếu: Rule.md mục 5 & 6, De.md Mục II.3
// Lưu ý: Toàn bộ router này đã được bảo vệ tập trung tại server/routes/index.js
//        bằng authMiddleware và requireAdmin (chặn nhóm Nhanvien bằng HTTP 403 Forbidden).
// ====================================================================================

const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { requireAdmin } = require('../middlewares/roleMiddleware');
const { validateCreateLogin, validateDeleteLogin, validateResetPassword } = require('../validators/adminValidator');

// ------------------------------------------------------------------------------------
// PHÂN HỆ QUẢN LÝ / TRA CỨU TÀI KHOẢN ĐĂNG NHẬP (MỤC 3.1)
// ------------------------------------------------------------------------------------

// Hiển thị Danh sách tài khoản (cho phép cả Admin và Nhân viên xem)
router.get('/logins', adminController.showLogins);

// Tạo mới tài khoản Login SQL Server (Chỉ Admin mới có quyền)
router.post('/logins', requireAdmin, validateCreateLogin, adminController.createLogin);

// Đặt lại mật khẩu cho nhân viên (Chỉ Admin mới có quyền - Mục 3.1)
router.post('/reset-password', requireAdmin, validateResetPassword, adminController.resetPassword);

// Xóa tài khoản Login SQL Server (Chỉ Admin mới có quyền)
router.delete('/logins/:username', requireAdmin, validateDeleteLogin, adminController.deleteLogin);

// ------------------------------------------------------------------------------------
// PHÂN HỆ SAO LƯU & PHỤC HỒI CSDL (MỤC 3.2 - CHỈ DÀNH CHO ADMIN)
// ------------------------------------------------------------------------------------

// Hiển thị danh sách các bản backup
router.get('/backup-restore', requireAdmin, adminController.showBackupRestore);

// Thực thi sao lưu CSDL ra file .bak
router.post('/backup', requireAdmin, adminController.backupDatabase);

// Thực thi phục hồi CSDL theo mốc thời gian
router.post('/restore', requireAdmin, adminController.restoreDatabase);

module.exports = router;
