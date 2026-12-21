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

    SELECT
        RTRIM(MAVT) AS MAVT,
        TENVT,
        ISNULL(DVT, N'') AS DVT,
        Soluongton
    FROM dbo.Vattu WITH (INDEX=PK_Vattu)
    WHERE MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_GetById';
GO
