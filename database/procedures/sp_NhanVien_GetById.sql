USE QLVT;
GO

IF OBJECT_ID('dbo.sp_NhanVien_GetById', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_NhanVien_GetById;
GO

CREATE PROCEDURE dbo.sp_NhanVien_GetById
    @MANV INT
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        MANV, 
        HO, 
        TEN, 
        DIACHI, 
        NGAYSINH, 
        LUONG, 
        GHICHU 
    FROM dbo.Nhanvien WITH (INDEX=PK_Nhanvien)
    WHERE MANV = @MANV;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_GetById';
GO
