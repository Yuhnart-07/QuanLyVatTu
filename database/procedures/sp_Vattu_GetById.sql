USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_GetById', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_GetById;
GO

CREATE PROCEDURE dbo.sp_Vattu_GetById
    @MAVT NCHAR(4)
AS
BEGIN
    SET NOCOUNT ON;

    SET @MAVT = UPPER(RTRIM(LTRIM(@MAVT)));

    SELECT 
        RTRIM(vt.MAVT) AS MAVT,
        vt.TENVT,
        ISNULL(vt.DVT, N'') AS DVT,
        vt.Soluongton,
        -- 1 nếu vật tư đã phát sinh trong CTDDH, CTPN, hoặc CTPX; 0 nếu chưa
        CASE 
            WHEN EXISTS (SELECT 1 FROM dbo.CTDDH ct WITH (INDEX=IX_CTDDH_MAVT) WHERE ct.MAVT = @MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPN  ct WITH (INDEX=IX_CTPN_MAVT)  WHERE ct.MAVT = @MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPX  ct WITH (INDEX=IX_CTPX_MAVT)  WHERE ct.MAVT = @MAVT)
            THEN 1 
            ELSE 0 
        END AS DA_PHAT_SINH_GIAO_DICH
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_GetById';
GO
