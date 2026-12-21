USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Create', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Create;
GO

CREATE PROCEDURE dbo.sp_Vattu_Create
    @MAVT       NCHAR(4),
    @TENVT      NVARCHAR(30),
    @DVT        NVARCHAR(15),
    @Soluongton INT = 0
AS
BEGIN
    SET NOCOUNT ON;

    SET @MAVT = UPPER(TRIM(@MAVT));
    SET @TENVT = TRIM(@TENVT);
    SET @DVT = TRIM(@DVT);

    INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton)
    VALUES (@MAVT, @TENVT, @DVT, ISNULL(@Soluongton, 0));

    SELECT
        RTRIM(@MAVT) AS MAVT,
        @TENVT AS TENVT,
        @DVT AS DVT,
        ISNULL(@Soluongton, 0) AS Soluongton,
        0 AS DA_PHAT_SINH_GIAO_DICH;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Create';
GO
