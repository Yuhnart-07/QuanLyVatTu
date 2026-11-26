-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Vattu_Delete.sql
-- Mô tả: Xóa vật tư theo mã vật tư (MAVT)
-- Tham chiếu: De.md Mục II.1.2, Rule.md mục 6 & 9, PhanTichNghiepVu.md BR11
-- Ràng buộc: BR11 - Chặn xóa nếu vật tư đã phát sinh trong CTDDH, CTPN hoặc CTPX
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Delete', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Delete;
GO

CREATE PROCEDURE dbo.sp_Vattu_Delete
    @MAVT NCHAR(4)
AS
BEGIN
    SET NOCOUNT ON;

    SET @MAVT = UPPER(RTRIM(LTRIM(@MAVT)));

    -- 1. Kiểm tra tồn tại vật tư
    IF NOT EXISTS (SELECT 1 FROM dbo.Vattu WHERE MAVT = @MAVT)
    BEGIN
        THROW 50001, N'Không tìm thấy vật tư cần xóa.', 1;
        RETURN;
    END

    -- 2. Chặn xóa vật tư đã có giao dịch kho (BR11)
    IF EXISTS (SELECT 1 FROM dbo.CTDDH WHERE MAVT = @MAVT)
       OR EXISTS (SELECT 1 FROM dbo.CTPN WHERE MAVT = @MAVT)
       OR EXISTS (SELECT 1 FROM dbo.CTPX WHERE MAVT = @MAVT)
    BEGIN
        DECLARE @LyDo NVARCHAR(500) = N'';
        IF EXISTS (SELECT 1 FROM dbo.CTDDH WHERE MAVT = @MAVT)
            SET @LyDo = @LyDo + N', đơn đặt hàng';
        IF EXISTS (SELECT 1 FROM dbo.CTPN WHERE MAVT = @MAVT)
            SET @LyDo = @LyDo + N', phiếu nhập';
        IF EXISTS (SELECT 1 FROM dbo.CTPX WHERE MAVT = @MAVT)
            SET @LyDo = @LyDo + N', phiếu xuất';
        
        IF LEN(@LyDo) > 2
            SET @LyDo = SUBSTRING(@LyDo, 3, LEN(@LyDo) - 2);

        DECLARE @ErrMsg NVARCHAR(600) = N'Không thể xóa vật tư này vì đã phát sinh trong chi tiết ' + @LyDo + N'.';
        THROW 50001, @ErrMsg, 1;
        RETURN;
    END

    -- 3. Thực thi xóa bản ghi
    DELETE FROM dbo.Vattu WHERE MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Delete';
GO
