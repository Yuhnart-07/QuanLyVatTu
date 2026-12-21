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

    DELETE vt
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Delete';
GO
