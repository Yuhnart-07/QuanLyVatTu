// =======================================================
// server/controllers/authController.js
// Tiếp nhận Request / Response cho chức năng Xác thực
// Tham chiếu: Rule.md mục 7 & Rule 04
// Luồng: Route → [Validator] → Controller → Service → Repository → SP
// =======================================================

const authService = require('../services/authService');
const { setSessionPool, getSessionPool, closeSessionPool } = require('../config/database');

/**
 * Hiển thị form đăng nhập (GET /auth/login)
 * Nếu đã có session và pool kết nối còn hoạt động → redirect về trang chính
 */
exports.showLoginForm = (req, res) => {
  if (req.session && req.session.user && getSessionPool(req.sessionID)) {
    return res.redirect('/employees');
  }
  // Truyền biến error (nếu có) để hiển thị thông báo lỗi trên form
  const error = req.query.error || null;
  res.render('auth/login', {
    title: 'Đăng nhập - QLVT',
    layout: 'layouts/main',
    error: error
  });
};

/**
 * Xử lý đăng nhập (POST /auth/login)
 * Mở kết nối SQL Server trực tiếp bằng username/password người dùng nhập,
 * lấy thông tin tài khoản từ kết nối đó và gắn pool vào session.
 * RULE 03: manv từ SP → session → req.user.manv (qua authMiddleware)
 */
exports.login = async (req, res, next) => {
  try {
    const { username, password } = req.body;
    const trimmedUsername = (username || '').trim();
    const { user, pool } = await authService.authenticateWithPool(trimmedUsername, password);

    // Lưu session người dùng (chuẩn Rule 03)
    req.session.user = {
      manv: user.manv,
      hoTen: user.hoTen,
      username: user.username,
      role: user.role,
      mustChangePassword: !!user.mustChangePassword
    };

    // Gắn Connection Pool của chính tài khoản vừa đăng nhập vào Session ID hiện tại
    await setSessionPool(req.sessionID, pool);

    // Phân biệt AJAX request vs Browser request
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ 
        success: true, 
        user: req.session.user,
        mustChangePassword: req.session.user.mustChangePassword
      });
    }

    if (req.session.user.mustChangePassword) {
      return res.redirect('/auth/change-password?forced=true');
    }

    res.redirect('/employees');
  } catch (err) {
    // Render lại form login kèm error message thay vì redirect đến trang lỗi
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      const statusCode = err.status || 401;
      return res.status(statusCode).json({
        success: false,
        errorCode: 'LOGIN_FAILED',
        message: err.message || 'Đăng nhập thất bại.'
      });
    }
    // Browser request: render lại trang login với thông báo lỗi
    // Xóa currentUser để layout main.ejs hiển thị chế độ toàn trang (Login)
    // thay vì chế độ Dashboard (sidebar + navbar) từ session cũ
    res.locals.currentUser = null;
    res.render('auth/login', {
      title: 'Đăng nhập - QLVT',
      layout: 'layouts/main',
      error: err.message || 'Sai tên đăng nhập hoặc mật khẩu.'
    });
  }
};

/**
 * Đăng xuất (POST /auth/logout)
 * Đóng Connection Pool của phiên, hủy session và redirect về trang login
 */
exports.logout = async (req, res) => {
  await closeSessionPool(req.sessionID);
  req.session.destroy(() => {
    res.redirect('/auth/login');
  });
};

/**
 * Hiển thị form đổi mật khẩu cá nhân (GET /auth/change-password)
 * Yêu cầu đã đăng nhập (authMiddleware)
 * Bố cục 2 phần: Form đổi mật mã cá nhân + Bảng Hộp Đen Minh Bạch (Nhật ký biến động)
 */
exports.showChangePasswordForm = async (req, res, next) => {
  try {
    const username = req.user.username;
    const auditLogs = await authService.getPasswordAuditLogs(username);
    const forced = req.query.forced === 'true' || !!req.user.mustChangePassword;

    // Hỗ trợ AJAX lấy dữ liệu nhật ký mới nhất nếu client yêu cầu
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ success: true, auditLogs, forced });
    }

    res.render('auth/change-password', {
      title: 'Đổi Mật Mã Cá Nhân (frmDoiPass)',
      auditLogs,
      forced,
      path: '/auth/change-password'
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Xử lý đổi mật khẩu cá nhân (POST /auth/change-password)
 * Auth: authMiddleware → validateChangePassword → controller
 * BR13: Chỉ đổi pass cho user đã có tài khoản
 * Rule 03: username lấy thẳng từ req.user.username
 */
exports.changePassword = async (req, res, next) => {
  try {
    const { oldPassword, newPassword } = req.body;
    await authService.changePassword(req.user.username, oldPassword, newPassword);

    // Mở lại Connection Pool của phiên với mật khẩu mới
    await authService.refreshSessionPool(req.sessionID, req.user.username, newPassword);

    // Gỡ bỏ cờ bắt buộc đổi mật khẩu trong session ngay khi đổi thành công
    if (req.session && req.session.user) {
      req.session.user.mustChangePassword = false;
    }

    res.json({
      success: true,
      message: 'Đổi mật mã thành công! Mật mã mới đã có hiệu lực.'
    });
  } catch (err) {
    next(err);
  }
};
