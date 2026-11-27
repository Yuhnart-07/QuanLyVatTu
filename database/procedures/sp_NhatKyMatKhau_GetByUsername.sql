-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_NhatKyMatKhau_GetByUsername.sql
-- Mô tả: Truy vấn toàn bộ nhật ký biến động mật khẩu (Hộp Đen Minh Bạch) của tài khoản.
--         Tối ưu: Chọn/chiếu trước trên NhatKyMatKhau (WITH INDEX = IX_NhatKyMatKhau_Username_ID)
--         và Nhanvien (WITH INDEX = PK_Nhanvien) trước khi JOIN.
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

    ;WITH NK_Filtered AS (
        SELECT
            ID,
            MANV,
            Username,
            LoaiThaoTac,
            NguoiThucHien_MANV,
            NguoiThucHien_Username,
            VaiTroNguoiThucHien,
            NgayThucHien,
            GhiChu
        FROM dbo.NhatKyMatKhau WITH (INDEX = IX_NhatKyMatKhau_Username_ID)
        WHERE Username = @Username
    ),
    NV_Proj AS (
        SELECT MANV, HO, TEN
        FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien)
    )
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
    FROM NK_Filtered nk
    LEFT JOIN NV_Proj nv ON nk.NguoiThucHien_MANV = nv.MANV
    ORDER BY nk.ID DESC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhatKyMatKhau_GetByUsername';
GO
