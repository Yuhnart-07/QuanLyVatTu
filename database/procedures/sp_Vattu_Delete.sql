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

    SET @MAVT = UPPER(TRIM(@MAVT));

    DECLARE @LyDo NVARCHAR(500) = CONCAT_WS(N', ',
        CASE WHEN EXISTS (SELECT 1 FROM dbo.CTDDH WITH (INDEX=IX_CTDDH_MAVT) WHERE MAVT = @MAVT) THEN N'đơn đặt hàng' END,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPN  WITH (INDEX=IX_CTPN_MAVT)  WHERE MAVT = @MAVT) THEN N'phiếu nhập' END,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPX  WITH (INDEX=IX_CTPX_MAVT)  WHERE MAVT = @MAVT) THEN N'phiếu xuất' END
    );

    IF @LyDo <> N''
    BEGIN
        DECLARE @ErrMsg NVARCHAR(600) = N'Không thể xóa vật tư này vì đã phát sinh trong chi tiết ' + @LyDo + N'.';
        THROW 50001, @ErrMsg, 1;
    END

    DELETE vt
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Delete';
GO
