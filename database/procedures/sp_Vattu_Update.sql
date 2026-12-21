USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Update', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Update;
GO

CREATE PROCEDURE dbo.sp_Vattu_Update
    @MAVT       NCHAR(4),
    @TENVT      NVARCHAR(30),
    @DVT        NVARCHAR(15),
    @Soluongton INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE vt
    SET TENVT = @TENVT,
        DVT = @DVT,
        Soluongton = ISNULL(@Soluongton, vt.Soluongton)
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Update';
GO
