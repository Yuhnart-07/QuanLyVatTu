-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: database/tables/09_create_NhatKyMatKhau.sql
-- Mô tả: Bảng Hộp Đen Minh Bạch (Audit Trail) lưu trữ nhật ký biến động mật khẩu.
--         Hỗ trợ cơ chế phát hiện Admin lạm quyền và Force Password Change.
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.NhatKyMatKhau', 'U') IS NULL
BEGIN
    CREATE TABLE dbo.NhatKyMatKhau (
        ID                      INT IDENTITY(1,1) NOT NULL,
        MANV                    INT               NOT NULL,           -- Mã nhân viên sở hữu tài khoản
        Username                NVARCHAR(50)      NOT NULL,           -- Tên Login được tác động
        LoaiThaoTac             NVARCHAR(50)      NOT NULL,           -- 'TAO_LOGIN', 'ADMIN_RESET', 'TU_DOI_MAT_KHAU'
        NguoiThucHien_MANV      INT               NULL,               -- Mã NV của người thực hiện thao tác
        NguoiThucHien_Username  NVARCHAR(50)      NOT NULL,           -- Tên đăng nhập của người thực hiện
        VaiTroNguoiThucHien     NVARCHAR(20)      NOT NULL,           -- 'Admin' hoặc 'Nhanvien'
        NgayThucHien            DATETIME          NOT NULL DEFAULT GETDATE(), -- Thời điểm chính xác đến từng giây
        GhiChu                  NVARCHAR(255)     NULL,               -- Ghi chú ngữ cảnh

        CONSTRAINT PK_NhatKyMatKhau PRIMARY KEY (ID),
        CONSTRAINT FK_NhatKyMatKhau_NhanVien FOREIGN KEY (MANV) 
            REFERENCES dbo.Nhanvien(MANV)
    );
    PRINT N'  [OK] Tạo bảng 9: NhatKyMatKhau';
END
ELSE
BEGIN
    PRINT N'  [OK] Bảng NhatKyMatKhau đã tồn tại.';
END
GO

IF EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = N'IX_NhatKyMatKhau_Username_ID'
      AND object_id = OBJECT_ID(N'dbo.NhatKyMatKhau')
)
BEGIN
    DROP INDEX IX_NhatKyMatKhau_Username_ID ON dbo.NhatKyMatKhau;
END
GO

CREATE NONCLUSTERED INDEX IX_NhatKyMatKhau_Username_ID
    ON dbo.NhatKyMatKhau (Username ASC, ID DESC)
    INCLUDE (MANV, LoaiThaoTac, NguoiThucHien_MANV, NguoiThucHien_Username, VaiTroNguoiThucHien, NgayThucHien, GhiChu);
PRINT N'  [OK] Tạo/Cập nhật Covering Index: IX_NhatKyMatKhau_Username_ID';
GO
