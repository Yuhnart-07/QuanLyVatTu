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

    DELETE nv
    FROM dbo.Nhanvien nv WITH (INDEX=PK_Nhanvien)
    WHERE nv.MANV = @MANV;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_Delete';
GO
