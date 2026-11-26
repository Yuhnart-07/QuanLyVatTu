-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_NhatKyMatKhau_GetByUsername.sql
-- Mô tả: Truy vấn toàn bộ nhật ký biến động mật khẩu (Hộp Đen Minh Bạch) của tài khoản
--         đang đăng nhập, phục vụ hiển thị Timeline chỉ đọc tại Form 3.3 (frmDoiPass).
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_NhatKyMatKhau_GetByUsername', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_NhatKyMatKhau_GetByUsername;
GO

CREATE PROCEDURE dbo.sp_NhatKyMatKhau_GetByUsername
    @Username NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        nk.ID,
        nk.MANV,
        nk.Username,
        nk.LoaiThaoTac,
        nk.NguoiThucHien_MANV,
        nk.NguoiThucHien_Username,
        ISNULL(RTRIM(LTRIM(CONCAT(nv.HO, ' ', nv.TEN))), nk.NguoiThucHien_Username) AS NguoiThucHien_HoTen,
        nk.VaiTroNguoiThucHien,
        CONVERT(VARCHAR(19), nk.NgayThucHien, 120) AS NgayThucHien,
        nk.GhiChu
    FROM dbo.NhatKyMatKhau nk
    LEFT JOIN dbo.NhanVien nv ON nk.NguoiThucHien_MANV = nv.MANV
    WHERE nk.Username = @Username
    ORDER BY nk.ID DESC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhatKyMatKhau_GetByUsername';
GO
