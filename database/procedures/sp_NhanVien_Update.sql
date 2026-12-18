USE QLVT;
GO

IF OBJECT_ID('dbo.sp_NhanVien_Update', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_NhanVien_Update;
GO

CREATE PROCEDURE dbo.sp_NhanVien_Update
    @MANV       INT,
    @HO         NVARCHAR(40),
    @TEN        NVARCHAR(10),
    @DIACHI     NVARCHAR(100) = NULL,
    @NGAYSINH   DATE = NULL,
    @LUONG      FLOAT = NULL,
    @GHICHU     NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Cập nhật bản ghi 
    UPDATE nv
    SET HO = @HO,
        TEN = @TEN,
        DIACHI = @DIACHI,
        NGAYSINH = @NGAYSINH,
        LUONG = @LUONG,
        GHICHU = @GHICHU
    FROM dbo.Nhanvien nv WITH (INDEX=PK_Nhanvien)
    WHERE nv.MANV = @MANV;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_Update';
GO
