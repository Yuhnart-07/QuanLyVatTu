-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DoiMatKhau.sql
-- Mô tả: Đổi mật mã tài khoản SQL Server Login cho nhân viên đang đăng nhập (Mục 3.3).
--         Xác minh mật khẩu cũ bằng PWDCOMPARE trước khi thực thi ALTER LOGIN.
--         Tự động ghi vết vào bảng Hộp Đen Minh Bạch (NhatKyMatKhau) với loại TU_DOI_MAT_KHAU.
-- Tham chiếu: Rule.md mục 12 & Rule 04, De.md Mục II.3.3, BR13
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_DoiMatKhau', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DoiMatKhau;
GO

CREATE PROCEDURE dbo.sp_DoiMatKhau
    @Username       NVARCHAR(50),
    @OldPassword    NVARCHAR(100),
    @NewPassword    NVARCHAR(100)
AS
BEGIN
    SET NOCOUNT ON;

    -- --------------------------------------------------------------------------------
    -- 1. Kiểm tra Login có tồn tại trong hệ thống
    -- --------------------------------------------------------------------------------
    DECLARE @PasswordHash VARBINARY(MAX);

    SELECT @PasswordHash = password_hash
    FROM sys.sql_logins
    WHERE name = @Username;

    IF @PasswordHash IS NULL
        THROW 50001, N'Tài khoản không tồn tại trong hệ thống.', 1;

    -- --------------------------------------------------------------------------------
    -- 2. Xác minh mật khẩu cũ bằng PWDCOMPARE
    -- --------------------------------------------------------------------------------
    IF PWDCOMPARE(@OldPassword, @PasswordHash) = 0
        THROW 50001, N'Mật khẩu cũ không chính xác.', 1;

    -- --------------------------------------------------------------------------------
    -- 3. Xác định MANV và Role của tài khoản để ghi Hộp Đen
    -- --------------------------------------------------------------------------------
    DECLARE @MANV INT = NULL;
    DECLARE @Role NVARCHAR(20) = N'Nhanvien';

    SELECT 
        @MANV = TRY_CAST(dp.name AS INT)
    FROM sys.database_principals dp
    INNER JOIN sys.server_principals sp ON dp.sid = sp.sid AND sp.type = 'S'
    WHERE sp.name = @Username;

    IF @MANV IS NULL
    BEGIN
        THROW 50001, N'Không thể xác định mã nhân viên từ định danh tài khoản này.', 1;
    END

    -- Xác định Role
    SELECT TOP 1 @Role = role_dp.name
    FROM sys.database_role_members drm
    INNER JOIN sys.database_principals role_dp ON drm.role_principal_id = role_dp.principal_id
    INNER JOIN sys.database_principals member_dp ON drm.member_principal_id = member_dp.principal_id
    WHERE member_dp.name = CAST(@MANV AS NVARCHAR(10))
      AND role_dp.name IN (N'Admin', N'Nhanvien');

    -- --------------------------------------------------------------------------------
    -- 4. Thực thi đổi mật khẩu qua ALTER LOGIN (Dynamic SQL)
    -- --------------------------------------------------------------------------------
    DECLARE @SqlCmd NVARCHAR(500);
    SET @SqlCmd = N'ALTER LOGIN ' + QUOTENAME(@Username) 
                + N' WITH PASSWORD = ' + QUOTENAME(@NewPassword, '''') + N';';

    BEGIN TRY
        EXEC sp_executesql @SqlCmd;
    END TRY
    BEGIN CATCH
        THROW 50001, N'Không thể đổi mật khẩu. Mật khẩu mới có thể không đạt yêu cầu chính sách bảo mật SQL Server.', 1;
    END CATCH

    -- --------------------------------------------------------------------------------
    -- 5. Tự động ghi vết vào bảng Hộp Đen Minh Bạch (NhatKyMatKhau)
    -- --------------------------------------------------------------------------------
    INSERT INTO dbo.NhatKyMatKhau (
        MANV,
        Username,
        LoaiThaoTac,
        NguoiThucHien_MANV,
        NguoiThucHien_Username,
        VaiTroNguoiThucHien,
        NgayThucHien,
        GhiChu
    )
    VALUES (
        @MANV,
        @Username,
        N'TU_DOI_MAT_KHAU',
        @MANV,
        @Username,
        ISNULL(@Role, N'Nhanvien'),
        GETDATE(),
        N'Chính chủ tự đổi mật mã cá nhân'
    );
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DoiMatKhau';
GO
