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
    -- 1. Kiểm tra Login tồn tại và quyền đổi mật khẩu chính chủ
    --    Lưu ý: User thuộc Nhanvien không đọc được sys.sql_logins.password_hash
    --    nên xác minh mật khẩu cũ bằng OLD_PASSWORD trong ALTER LOGIN.
    -- --------------------------------------------------------------------------------
    IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = @Username AND type = 'S')
        THROW 50001, N'Tài khoản không tồn tại trong hệ thống.', 1;

    DECLARE @PasswordHash VARBINARY(MAX) = NULL;
    SELECT @PasswordHash = password_hash
    FROM sys.sql_logins
    WHERE name = @Username;

    -- Nếu có quyền đọc password_hash (Admin/securityadmin), kiểm tra trước bằng PWDCOMPARE
    IF @PasswordHash IS NOT NULL AND PWDCOMPARE(@OldPassword, @PasswordHash) = 0
        THROW 50001, N'Mật khẩu cũ không chính xác.', 1;

    -- --------------------------------------------------------------------------------
    -- 2. Xác định MANV và Role của tài khoản để ghi Hộp Đen
    -- --------------------------------------------------------------------------------
    DECLARE @MANV INT = NULL;
    DECLARE @Role NVARCHAR(20) = N'Nhanvien';

    SELECT 
        @MANV = TRY_CAST(dp.name AS INT)
    FROM sys.database_principals dp
    WHERE dp.sid = SUSER_SID(@Username)
      AND dp.type = 'S';

    IF @MANV IS NULL
    BEGIN
        THROW 50001, N'Không thể xác định mã nhân viên từ định danh tài khoản này.', 1;
    END

    -- Xác định Role bằng truy vấn lồng
    SELECT TOP 1 @Role = name
    FROM sys.database_principals
    WHERE type = 'R'
      AND name IN (N'Admin', N'Nhanvien')
      AND principal_id IN (
          SELECT role_principal_id
          FROM sys.database_role_members
          WHERE member_principal_id = (
              SELECT principal_id
              FROM sys.database_principals
              WHERE name = CAST(@MANV AS NVARCHAR(10))
                AND type = 'S'
          )
      )
    ORDER BY CASE WHEN name = N'Admin' THEN 1 ELSE 2 END;

    -- --------------------------------------------------------------------------------
    -- 3. Thực thi đổi mật khẩu qua ALTER LOGIN ... WITH PASSWORD ... OLD_PASSWORD
    --    Cho phép chính chủ (kể cả Nhanvien không có securityadmin) tự đổi mật khẩu
    --    và buộc SQL Server kiểm tra chính xác mật khẩu cũ.
    -- --------------------------------------------------------------------------------
    DECLARE @SqlCmd NVARCHAR(1000);
    SET @SqlCmd = N'ALTER LOGIN ' + QUOTENAME(@Username) 
                + N' WITH PASSWORD = ' + QUOTENAME(@NewPassword, '''')
                + N' OLD_PASSWORD = ' + QUOTENAME(@OldPassword, '''') + N';';

    BEGIN TRY
        EXEC sp_executesql @SqlCmd;
    END TRY
    BEGIN CATCH
        IF ERROR_NUMBER() = 15151
            THROW 50001, N'Mật khẩu cũ không chính xác.', 1;
        ELSE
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
