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

    INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton)
    VALUES (@MAVT, @TENVT, @DVT, ISNULL(@Soluongton, 0));
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Create';
GO
