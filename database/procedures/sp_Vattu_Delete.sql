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

    -- 1. Kiểm tra phát sinh giao dịch kho mỗi bảng 1 lần duy nhất 
    DECLARE @CoCTDDH BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.CTDDH WITH (INDEX=IX_CTDDH_MAVT) WHERE MAVT = @MAVT) THEN 1 ELSE 0 END;
    DECLARE @CoCTPN  BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPN  WITH (INDEX=IX_CTPN_MAVT)  WHERE MAVT = @MAVT) THEN 1 ELSE 0 END;
    DECLARE @CoCTPX  BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPX  WITH (INDEX=IX_CTPX_MAVT)  WHERE MAVT = @MAVT) THEN 1 ELSE 0 END;

    IF @CoCTDDH = 1 OR @CoCTPN = 1 OR @CoCTPX = 1
    BEGIN
        DECLARE @LyDo NVARCHAR(500) = N'';
        IF @CoCTDDH = 1 SET @LyDo = @LyDo + N', đơn đặt hàng';
        IF @CoCTPN  = 1 SET @LyDo = @LyDo + N', phiếu nhập';
        IF @CoCTPX  = 1 SET @LyDo = @LyDo + N', phiếu xuất';
        
        IF LEN(@LyDo) > 2
            SET @LyDo = SUBSTRING(@LyDo, 3, LEN(@LyDo) - 2);

        DECLARE @ErrMsg NVARCHAR(600) = N'Không thể xóa vật tư này vì đã phát sinh trong chi tiết ' + @LyDo + N'.';
        THROW 50001, @ErrMsg, 1;
        RETURN;
    END

    -- 2. Thực thi xóa bản ghi
    DELETE vt
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Delete';
GO
