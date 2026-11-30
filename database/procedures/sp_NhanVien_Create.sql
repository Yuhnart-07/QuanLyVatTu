USE QLVT;
GO

IF OBJECT_ID('dbo.sp_NhanVien_Create', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_NhanVien_Create;
GO

CREATE PROCEDURE dbo.sp_NhanVien_Create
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

    -- Thực hiện thêm mới (PK_Nhanvien và CK_Nhanvien_Luong được đảm bảo bởi ràng buộc bảng & tầng trên)
    INSERT INTO dbo.Nhanvien (MANV, HO, TEN, DIACHI, NGAYSINH, LUONG, GHICHU)
    VALUES (@MANV, @HO, @TEN, @DIACHI, @NGAYSINH, @LUONG, @GHICHU);
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_Create';
GO
