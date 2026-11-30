// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/scripts/testChangePasswordFeature.js
// Mô tả: Script kiểm thử tự động toàn diện tính năng Đổi Mật Mã (Mục 3.3):
//         1. Lớp 2: Validator Middleware (bắt lỗi dữ liệu đổi mật khẩu và đặt lại mật khẩu).
//         2. Lớp 3: Stored Procedure sp_DoiMatKhau (chặn sai mật khẩu cũ, cập nhật chính chủ).
//         3. Hộp Đen Minh Bạch (NhatKyMatKhau): Kiểm tra ghi vết tự động & Trigger chống sửa/xóa (Immutability).
//         4. Admin đặt lại mật khẩu cho nhân viên (Mục 3.1): Kèm Mã NV nhân viên & Mã NV Admin.
//         5. Cơ chế Bắt buộc đổi mật mã lần đầu (Force Password Change on Next Login):
//            - Khóa toàn hệ thống khi đăng nhập bằng mật khẩu do Admin reset (MustChangePassword = 1).
//            - Mở khóa toàn hệ thống ngay sau khi nhân viên tự đổi mật khẩu thành công (MustChangePassword = 0).
//         6. Khôi phục dữ liệu ban đầu bảo đảm an toàn CSDL.
// ====================================================================================

require('dotenv').config();
const { getPool, setSessionPool, closeSessionPool, sql } = require('../config/database');
const authService = require('../services/authService');
const authRepository = require('../repositories/authRepository');
const adminService = require('../services/adminService');
const adminRepository = require('../repositories/adminRepository');
const { validateChangePassword } = require('../validators/auth.validator');
const { validateResetPassword } = require('../validators/adminValidator');
const authMiddleware = require('../middlewares/authMiddleware');

let totalTests = 0;
let passedTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${testName}`);
  }
}

async function runTests() {
  console.log('======================================================================');
  console.log('🧪 BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG CHỨC NĂNG ĐỔI MẬT MÃ & HỘP ĐEN (MỤC 3.3)');
  console.log('======================================================================\n');

  try {
    const pool = await getPool();

    // SETUP BAN ĐẦU: Đảm bảo tài khoản NV_1 và NV_2 có mật khẩu mặc định 123456
    await pool.request().query("ALTER LOGIN [NV_1] WITH PASSWORD = '123456'; ALTER LOGIN [NV_2] WITH PASSWORD = '123456';");

    // --------------------------------------------------------------------------------
    // TEST SUITE 1: TẦNG VALIDATOR (LỚP 2 VALIDATION)
    // --------------------------------------------------------------------------------
    console.log('👉 [1/6] Kiểm thử Lớp 2: Validator Middleware...');

    // 1.1: Chặn khi thiếu mật khẩu cũ
    let vError1 = null;
    validateChangePassword({ body: { oldPassword: '', newPassword: 'newPassword123', confirmPassword: 'newPassword123' } }, {
      status: (c) => ({ json: (d) => { vError1 = { code: c, ...d }; } })
    }, () => {});
    assert(vError1 && vError1.code === 400 && vError1.errorCode === 'INVALID_OLD_PASSWORD',
      'Validator chặn khi thiếu mật khẩu cũ');

    // 1.2: Chặn khi mật khẩu mới < 6 ký tự
    let vError2 = null;
    validateChangePassword({ body: { oldPassword: 'oldPass', newPassword: '123', confirmPassword: '123' } }, {
      status: (c) => ({ json: (d) => { vError2 = { code: c, ...d }; } })
    }, () => {});
    assert(vError2 && vError2.code === 400 && vError2.errorCode === 'INVALID_NEW_PASSWORD',
      'Validator chặn khi mật khẩu mới < 6 ký tự');

    // 1.3: Chặn khi mật khẩu xác nhận không khớp
    let vError3 = null;
    validateChangePassword({ body: { oldPassword: 'oldPass', newPassword: 'Password123', confirmPassword: 'WrongPassword' } }, {
      status: (c) => ({ json: (d) => { vError3 = { code: c, ...d }; } })
    }, () => {});
    assert(vError3 && vError3.code === 400 && vError3.errorCode === 'PASSWORD_MISMATCH',
      'Validator chặn khi mật khẩu xác nhận không khớp');

    // 1.4: Validator Admin đặt lại mật khẩu: chặn username không hợp lệ
    let vError4 = null;
    validateResetPassword({ body: { manv: 2, username: '  ', newPassword: 'Password123', confirmPassword: 'Password123' } }, {
      status: (c) => ({ json: (d) => { vError4 = { code: c, ...d }; } })
    }, () => {});
    assert(vError4 && vError4.code === 400 && vError4.errorCode === 'INVALID_USERNAME',
      'Validator Admin Reset chặn khi username rỗng hoặc không hợp lệ');

    // --------------------------------------------------------------------------------
    // TEST SUITE 2: ĐỔI MẬT KHẨU CÁ NHÂN (sp_DoiMatKhau)
    // --------------------------------------------------------------------------------
    console.log('\n👉 [2/6] Kiểm thử Stored Procedure sp_DoiMatKhau (Đổi mật khẩu cá nhân)...');

    // 2.1: Chặn khi nhập sai mật khẩu cũ
    let oldPassError = null;
    try {
      await authService.changePassword('NV_2', 'SaiMatKhauCu', 'NewPass123456');
    } catch (err) {
      oldPassError = err;
    }
    assert(oldPassError && oldPassError.message && oldPassError.message.includes('Mật khẩu cũ không chính xác'),
      'sp_DoiMatKhau chặn đổi mật khẩu khi nhập sai mật khẩu cũ');

    // 2.2: Đổi thành công khi nhập đúng mật khẩu cũ (từ 123456 sang MySecret123)
    let changeSuccess = false;
    try {
      await authService.changePassword('NV_2', '123456', 'MySecret123');
      changeSuccess = true;
    } catch (err) {
      console.error(err);
    }
    assert(changeSuccess, 'Đổi mật khẩu cá nhân thành công với đúng mật khẩu cũ');

    // 2.3: Xác thực đăng nhập ngay bằng mật khẩu mới
    const authUser = await authService.authenticate('NV_2', 'MySecret123');
    assert(authUser && authUser.manv === 2, 'Đăng nhập thành công ngay với mật khẩu mới vừa đổi');

    // --------------------------------------------------------------------------------
    // TEST SUITE 3: HỘP ĐEN MINH BẠCH & TÍNH BẤT BIẾN (IMMUTABILITY)
    // --------------------------------------------------------------------------------
    console.log('\n👉 [3/6] Kiểm thử Hộp Đen Minh Bạch (NhatKyMatKhau) & Trigger chống can thiệp...');

    // 3.1: Kiểm tra Hộp đen tự động ghi nhận log TU_DOI_MAT_KHAU
    const auditLogs = await authService.getPasswordAuditLogs('NV_2');
    assert(Array.isArray(auditLogs) && auditLogs.length > 0,
      `Hộp Đen lưu vết thành công ${auditLogs.length} sự kiện biến động của NV_2`);

    const latestLog = auditLogs[0];
    assert(latestLog.LoaiThaoTac === 'TU_DOI_MAT_KHAU' && latestLog.NguoiThucHien_MANV === 2,
      'Dòng log mới nhất ghi nhận chính xác loại TU_DOI_MAT_KHAU và Mã NV chính chủ = 2');

    // 3.2: Kiểm tra Trigger trg_NhatKyMatKhau_PreventTamper chặn đứng thao tác DELETE
    let deletePrevented = false;
    try {
      await pool.request().query(`DELETE FROM dbo.NhatKyMatKhau WHERE ID = ${latestLog.ID};`);
    } catch (err) {
      deletePrevented = true;
      assert(err.message && err.message.includes('bất biến'),
        'Trigger chặn đứng lệnh DELETE vào bảng Hộp Đen (Bảo vệ chứng cứ)');
    }
    assert(deletePrevented, 'Tính bất biến: Không ai được phép xóa dữ liệu Hộp Đen');

    // 3.3: Kiểm tra Trigger chặn đứng thao tác UPDATE
    let updatePrevented = false;
    try {
      await pool.request().query(`UPDATE dbo.NhatKyMatKhau SET GhiChu = N'Hack log' WHERE ID = ${latestLog.ID};`);
    } catch (err) {
      updatePrevented = true;
      assert(err.message && err.message.includes('bất biến'),
        'Trigger chặn đứng lệnh UPDATE vào bảng Hộp Đen (Chống sửa đổi dấu vết)');
    }
    assert(updatePrevented, 'Tính bất biến: Không ai được phép chỉnh sửa dữ liệu Hộp Đen');

    // --------------------------------------------------------------------------------
    // TEST SUITE 4: QUẢN TRỊ VIÊN ĐẶT LẠI MẬT KHẨU KÈM MÃ NHÂN VIÊN (sp_Admin_ResetPassword)
    // --------------------------------------------------------------------------------
    console.log('\n👉 [4/6] Kiểm thử Quản trị viên (Admin) đặt lại mật khẩu cho nhân viên...');

    // 4.1: Admin (MANV: 1, NV_1) đặt lại mật khẩu cho tài khoản NV_2
    let adminResetSuccess = false;
    try {
      await adminService.resetPassword({
        targetManv: 2,
        targetUsername: 'NV_2',
        newPassword: 'TempAdminPass123',
        adminManv: 1,
        adminUsername: 'NV_1'
      });
      adminResetSuccess = true;
    } catch (err) {
      console.error(err);
    }
    assert(adminResetSuccess, 'Admin đặt lại mật khẩu thành công cho tài khoản NV_2');

    // 4.2: Kiểm tra Hộp đen ghi nhận đúng cả Mã NV của nhân viên và Mã NV của Admin
    const auditLogsAfterReset = await authService.getPasswordAuditLogs('NV_2');
    const resetLog = auditLogsAfterReset[0];
    assert(resetLog.LoaiThaoTac === 'ADMIN_RESET' && 
           resetLog.MANV === 2 && 
           resetLog.NguoiThucHien_MANV === 1 && 
           resetLog.NguoiThucHien_Username === 'NV_1',
      'Hộp Đen ghi nhận minh bạch: Admin (Mã NV: 1 - NV_1) đã đặt lại mật khẩu cho Nhân viên (Mã NV: 2)');

    // --------------------------------------------------------------------------------
    // TEST SUITE 5: CƠ CHẾ BẮT BUỘC ĐỔI MẬT MÃ (FORCE PASSWORD CHANGE ON NEXT LOGIN)
    // --------------------------------------------------------------------------------
    console.log('\n👉 [5/6] Kiểm thử Cơ chế Bắt buộc đổi mật mã lần đầu (Force Password Change)...');

    // 5.1: Nhân viên đăng nhập bằng mật khẩu tạm do Admin cấp -> Phải trả về mustChangePassword = 1
    const userWithMustChange = await authService.authenticate('NV_2', 'TempAdminPass123');
    assert(userWithMustChange && (userWithMustChange.mustChangePassword === 1 || userWithMustChange.mustChangePassword === true),
      'sp_XacThucTaiKhoan kích hoạt cờ mustChangePassword = 1 sau khi Admin vừa reset mật khẩu');

    // 5.2: Middleware authMiddleware chặn truy cập các trang nghiệp vụ khi mustChangePassword = true
    const testSessionId = 'test-force-change-session';
    await setSessionPool(testSessionId, { connected: true, close: async () => {} });

    let redirectUrl = null;
    const mockReq = {
      sessionID: testSessionId,
      session: {
        user: { ...userWithMustChange, mustChangePassword: true }
      },
      originalUrl: '/employees',
      path: '/employees',
      headers: {}
    };
    const mockRes = {
      redirect: (url) => { redirectUrl = url; }
    };
    let nextCalled = false;
    authMiddleware(mockReq, mockRes, () => { nextCalled = true; });

    assert(redirectUrl && redirectUrl.includes('/auth/change-password?forced=true') && !nextCalled,
      'authMiddleware KHÓA TOÀN HỆ THỐNG: Chặn vào /employees và chuyển hướng về /auth/change-password');

    // 5.3: authMiddleware cho phép truy cập trang /auth/change-password để đổi mật mã
    let allowChangePass = false;
    const mockReqAllowed = {
      sessionID: testSessionId,
      session: {
        user: { ...userWithMustChange, mustChangePassword: true }
      },
      originalUrl: '/auth/change-password',
      path: '/change-password',
      headers: {}
    };
    authMiddleware(mockReqAllowed, {}, () => { allowChangePass = true; });
    assert(allowChangePass, 'authMiddleware cho phép truy cập form đổi mật khẩu');

    // 5.4: Nhân viên tự đổi từ mật khẩu tạm sang mật khẩu mới chính thức
    await authService.changePassword('NV_2', 'TempAdminPass123', 'FinalSecret123');

    // 5.5: Đăng nhập lại -> cờ mustChangePassword tự động chuyển về 0 (Đã mở khóa)
    const userUnlocked = await authService.authenticate('NV_2', 'FinalSecret123');
    assert(userUnlocked && (userUnlocked.mustChangePassword === 0 || userUnlocked.mustChangePassword === false),
      'Sau khi tự đổi mật khẩu thành công, cờ mustChangePassword tự động chuyển về 0 (MỞ KHÓA TOÀN BỘ)');

    // 5.6: Middleware cho phép truy cập lại các trang nghiệp vụ bình thường
    let allowNormal = false;
    const mockReqNormal = {
      sessionID: testSessionId,
      session: {
        user: { ...userUnlocked, mustChangePassword: false }
      },
      originalUrl: '/employees',
      path: '/employees',
      headers: {}
    };
    authMiddleware(mockReqNormal, {}, () => { allowNormal = true; });
    assert(allowNormal, 'authMiddleware MỞ KHÓA: Cho phép nhân viên truy cập lại hệ thống bình thường');
    await closeSessionPool(testSessionId);

    // --------------------------------------------------------------------------------
    // TEST SUITE 6: DỌN DẸP & KHÔI PHỤC DỮ LIỆU BAN ĐẦU (TEARDOWN)
    // --------------------------------------------------------------------------------
    console.log('\n👉 [6/6] Khôi phục mật khẩu ban đầu bảo đảm an toàn CSDL...');

    // Khôi phục mật khẩu tài khoản NV_2 về 123456
    await authService.changePassword('NV_2', 'FinalSecret123', '123456');
    const restoredUser = await authService.authenticate('NV_2', '123456');
    assert(restoredUser && restoredUser.manv === 2, 'Khôi phục mật khẩu NV_2 về 123456 thành công');

    // Khôi phục mật khẩu tài khoản Admin NV_1 về 123456 (đảm bảo đồng bộ cho các bài test khác)
    await pool.request().query("ALTER LOGIN [NV_1] WITH PASSWORD = '123456';");
    const restoredAdmin = await authService.authenticate('NV_1', '123456');
    assert(restoredAdmin && restoredAdmin.manv === 1 && restoredAdmin.role === 'Admin',
      'Xác nhận tài khoản Admin NV_1 hoạt động ổn định');

    console.log('\n======================================================================');
    console.log(`🎉 TỔNG KẾT: ĐẠT ${passedTests}/${totalTests} KIỂM THỬ (${Math.round(passedTests/totalTests*100)}% SUCCESS)`);
    console.log('======================================================================');

    process.exit(passedTests === totalTests ? 0 : 1);

  } catch (error) {
    console.error('❌ Lỗi không mong muốn trong quá trình kiểm thử:', error);
    process.exit(1);
  }
}

runTests();
