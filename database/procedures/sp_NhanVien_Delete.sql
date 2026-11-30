-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_NhanVien_Delete.sql
-- Mô tả: Xóa nhân viên theo mã nhân viên (MANV)
-- Tham chiếu: De.md Mục II.1.1, Rule.md mục 6 & 9, PhanTichNghiepVu.md BR11
-- Ràng buộc: BR11 - Chặn xóa nếu nhân viên đã đứng tên lập Đơn đặt hàng, Phiếu nhập hoặc Phiếu xuất
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_NhanVien_Delete', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_NhanVien_Delete;
GO

CREATE PROCEDURE dbo.sp_NhanVien_Delete
    @MANV INT
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Chặn xóa nếu đã lập Đơn đặt hàng, Phiếu nhập hoặc Phiếu xuất (BR11)
    -- (Kiểm tra tồn tại MANV đã được thực hiện ở tầng Service trước khi gọi SP)
    DECLARE @LyDo NVARCHAR(500) = N'';
    IF EXISTS (SELECT 1 FROM dbo.DatHang WITH (INDEX=IX_DatHang_MANV) WHERE MANV = @MANV)
        SET @LyDo = @LyDo + N', Đơn đặt hàng';
    IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WITH (INDEX=IX_PhieuNhap_MANV) WHERE MANV = @MANV)
        SET @LyDo = @LyDo + N', Phiếu nhập';
    IF EXISTS (SELECT 1 FROM dbo.PhieuXuat WITH (INDEX=IX_PhieuXuat_MANV) WHERE MANV = @MANV)
        SET @LyDo = @LyDo + N', Phiếu xuất';

    IF @LyDo <> N''
    BEGIN
        SET @LyDo = SUBSTRING(@LyDo, 3, LEN(@LyDo) - 2);
        DECLARE @ErrMsg NVARCHAR(600) = N'Không thể xóa nhân viên này do đã lập ' + @LyDo + N'.';
        THROW 50001, @ErrMsg, 1;
        RETURN;
    END

    -- 2. Thực thi xóa bản ghi
    DELETE FROM dbo.Nhanvien WITH (INDEX=PK_Nhanvien) WHERE MANV = @MANV;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_Delete';
GO
