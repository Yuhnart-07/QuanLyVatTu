-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_TaoLogin.sql
-- Mô tả: Khởi tạo tài khoản SQL Server Login, tạo Database User và phân quyền (5 bước chuẩn).
--         Tối ưu: Chuẩn hóa SARGable theo @DbUserName, dùng Index PK_Nhanvien,
--         bỏ validate @Role trùng với Validator, sửa lỗi ghi đúng VaiTroNguoiThucHien.
-- Tham chiếu: De.md Mục II.3.1, Rule 04, PhanTichNghiepVu.md UC05
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_TaoLogin', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_TaoLogin;
GO

CREATE PROCEDURE dbo.sp_TaoLogin
    @MANV           INT,
    @LoginName      NVARCHAR(50),
    @Password       NVARCHAR(100),
    @Role           NVARCHAR(20),
    @AdminMANV      INT = NULL,
    @AdminUsername  NVARCHAR(50) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Tên Database User theo quy chuẩn bắt buộc là MÃ NHÂN VIÊN (chuỗi số nguyên)
    DECLARE @DbUserName NVARCHAR(20) = CAST(@MANV AS NVARCHAR(10));
    DECLARE @SqlCmd NVARCHAR(MAX);

    -- 1. Kiểm tra mã nhân viên tồn tại (dùng PK_Nhanvien)
    IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien) WHERE MANV = @MANV)
        THROW 50001, N'Mã nhân viên không tồn tại trong hệ thống.', 1;

    -- 2. Kiểm tra nhân viên đã có tài khoản đăng nhập chưa (SARGable theo dp.name = @DbUserName)
    IF EXISTS (
        SELECT 1
        FROM sys.database_principals dp
        INNER JOIN sys.server_principals sp ON dp.sid = sp.sid
        WHERE dp.name = @DbUserName
          AND dp.type = 'S'
          AND sp.type = 'S'
    )
        THROW 50001, N'Nhân viên này đã được cấp tài khoản đăng nhập trên hệ thống.', 1;

    -- 3. Kiểm tra tên đăng nhập (Login Name) đã tồn tại trên SQL Server chưa
    IF EXISTS (SELECT 1 FROM sys.server_principals WHERE name = @LoginName)
        THROW 50001, N'Tên đăng nhập đã tồn tại trong hệ thống. Vui lòng chọn tên đăng nhập khác.', 1;

    -- Dọn dẹp Database User cũ mồ côi (nếu trước đó login đã bị xóa ngoài nhưng user còn sót lại)
    IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = @DbUserName AND type = 'S')
    BEGIN
        SET @SqlCmd = N'DROP USER ' + QUOTENAME(@DbUserName) + N';';
        EXEC sp_executesql @SqlCmd;
    END

    BEGIN TRY
        -- BƯỚC 2: Tạo Server Login (CHECK_POLICY = OFF)
        SET @SqlCmd = N'CREATE LOGIN ' + QUOTENAME(@LoginName)
                    + N' WITH PASSWORD = ' + QUOTENAME(@Password, '''')
                    + N', CHECK_POLICY = OFF;';
        EXEC sp_executesql @SqlCmd;

        -- BƯỚC 3: Tạo Database User có tên là MANV liên kết với Login
        SET @SqlCmd = N'CREATE USER ' + QUOTENAME(@DbUserName)
                    + N' FOR LOGIN ' + QUOTENAME(@LoginName) + N';';
        EXEC sp_executesql @SqlCmd;

        -- BƯỚC 4: Đưa Database User vào nhóm quyền (Admin hoặc Nhanvien)
        SET @SqlCmd = N'ALTER ROLE ' + QUOTENAME(@Role)
                    + N' ADD MEMBER ' + QUOTENAME(@DbUserName) + N';';
        EXEC sp_executesql @SqlCmd;

        -- BƯỚC 5: Cấp quyền server role securityadmin nếu là Admin
        IF @Role = N'Admin'
        BEGIN
            SET @SqlCmd = N'ALTER SERVER ROLE [securityadmin] ADD MEMBER ' + QUOTENAME(@LoginName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        -- BƯỚC 6: Ghi vết vào bảng Hộp Đen Minh Bạch (NhatKyMatKhau)
        IF OBJECT_ID('dbo.NhatKyMatKhau', 'U') IS NOT NULL
        BEGIN
            DECLARE @EffectiveAdminMANV INT = @AdminMANV;
            DECLARE @EffectiveAdminUsername NVARCHAR(50) = @AdminUsername;

            IF @EffectiveAdminMANV IS NULL
            BEGIN
                SELECT @EffectiveAdminMANV = TRY_CAST(dp.name AS INT)
                FROM sys.database_principals dp
                WHERE dp.type = 'S'
                  AND dp.sid = SUSER_SID(SUSER_SNAME());
            END

            IF @EffectiveAdminUsername IS NULL
                SET @EffectiveAdminUsername = SUSER_SNAME();

            -- Xác định đúng vai trò của người thực hiện thao tác (không lấy nhầm @Role của tài khoản mới)
            DECLARE @ExecutorRole NVARCHAR(20) = N'Admin';
            IF @EffectiveAdminMANV IS NOT NULL
            BEGIN
                DECLARE @ExecutorDbUser NVARCHAR(20) = CAST(@EffectiveAdminMANV AS NVARCHAR(10));
                IF IS_ROLEMEMBER(N'Admin', @ExecutorDbUser) = 1
                    SET @ExecutorRole = N'Admin';
                ELSE IF IS_ROLEMEMBER(N'Nhanvien', @ExecutorDbUser) = 1
                    SET @ExecutorRole = N'Nhanvien';
            END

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
                @LoginName,
                N'TAO_LOGIN',
                @EffectiveAdminMANV,
                @EffectiveAdminUsername,
                @ExecutorRole,
                GETDATE(),
                N'Khởi tạo tài khoản đăng nhập lần đầu'
            );
        END

    END TRY
    BEGIN CATCH
        IF EXISTS (SELECT 1 FROM sys.database_principals WHERE name = @DbUserName AND type = 'S')
        BEGIN
            SET @SqlCmd = N'DROP USER ' + QUOTENAME(@DbUserName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        IF EXISTS (SELECT 1 FROM sys.server_principals WHERE name = @LoginName)
        BEGIN
            SET @SqlCmd = N'DROP LOGIN ' + QUOTENAME(@LoginName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        THROW 50001, @ErrorMessage, 1;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_TaoLogin';
GO
