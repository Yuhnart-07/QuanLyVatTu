// =======================================================
// server/middlewares/authMiddleware.js
// Xác thực trạng thái đăng nhập của người dùng
// Gán thông tin req.user = { manv, role, username }
// Tham chiếu: Rule.md mục 6 & 11
// =======================================================

function authMiddleware(req, res, next) {
  if (req.session && req.session.user) {
    req.user = req.session.user; // Bắt buộc cho Rule 03: req.user.manv

    // =========================================================================
    // CƠ CHẾ BẮT BUỘC ĐỔI MẬT MÃ (FORCE PASSWORD CHANGE ON NEXT LOGIN)
    // CHỈ KHI ADMIN ĐỔI MẬT KHẨU THÌ MỚI THỰC THI VIỆC NÀY (mustChangePassword == true)
    // =========================================================================
    if (req.user.mustChangePassword) {
      const originalUrl = req.originalUrl || req.url || '';
      const path = req.path || '';
      const isAllowed = originalUrl.startsWith('/auth/change-password') || 
                        originalUrl.startsWith('/auth/logout') ||
                        path.startsWith('/change-password') ||
                        path.startsWith('/logout');

      if (!isAllowed) {
        if (req.xhr || (req.headers?.accept && req.headers.accept.includes('application/json'))) {
          return res.status(403).json({
            success: false,
            errorCode: 'MUST_CHANGE_PASSWORD',
            message: 'Tài khoản của bạn vừa được Quản trị viên đặt lại mật khẩu. Vui lòng đổi mật mã mới để tiếp tục sử dụng hệ thống.'
          });
        }
        return res.redirect('/auth/change-password?forced=true');
      }
    }

    return next();
  }

  // Nếu là gọi API AJAX thì trả mã 401 JSON
  if (req.xhr || (req.headers?.accept && req.headers.accept.includes('application/json'))) {
    return res.status(401).json({
      success: false,
      errorCode: 'UNAUTHORIZED',
      message: 'Bạn chưa đăng nhập hoặc phiên làm việc đã hết hạn.'
    });
  }

  // Nếu duyệt web thông thường thì chuyển hướng về trang login
  res.redirect('/auth/login');
}

module.exports = authMiddleware;
