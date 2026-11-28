<<<<<<< HEAD
=======
-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_XoaLogin.sql
-- Mô tả: Xóa tài khoản đăng nhập SQL Server và thu hồi toàn bộ quyền liên kết.
--         Tối ưu: Kiểm tra điều kiện nhẹ (sa, self-delete) trước khi đọc bảng hệ thống,
--         dùng SUSER_SID() và IS_ROLEMEMBER() bỏ subquery lồng nhiều cấp.
-- Tham chiếu: De.md Mục II.3.1, Rule 04, PhanTichNghiepVu.md UC05
-- ====================================================================================

>>>>>>> origin/Phuc
USE QLVT;
GO

IF OBJECT_ID('dbo.sp_XoaLogin', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_XoaLogin;
GO

CREATE PROCEDURE dbo.sp_XoaLogin
    @LoginName NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Kiểm tra điều kiện nhẹ trên biến bộ nhớ trước (fail-fast, không tốn query)
    IF LOWER(@LoginName) = N'sa'
        THROW 50001, N'Không được phép xóa tài khoản quản trị hệ thống sa.', 1;

    IF @LoginName = SUSER_SNAME()
        THROW 50001, N'Không được phép xóa tài khoản đang đăng nhập.', 1;

    -- Kiểm tra tài khoản có tồn tại trên máy chủ SQL Server không
    IF NOT EXISTS (SELECT 1 FROM sys.server_principals WHERE name = @LoginName AND type = 'S')
        THROW 50001, N'Tài khoản đăng nhập không tồn tại trong hệ thống.', 1;

    DECLARE @SqlCmd NVARCHAR(MAX);

    BEGIN TRY
        -- 2. Gỡ bỏ quyền quản trị server securityadmin (nếu có)
        IF IS_SRVROLEMEMBER('securityadmin', @LoginName) = 1
        BEGIN
            SET @SqlCmd = N'ALTER SERVER ROLE [securityadmin] DROP MEMBER ' + QUOTENAME(@LoginName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        -- 3. Tìm Database User tương ứng trong CSDL QLVT trực tiếp theo SUSER_SID (khử JOIN)
        DECLARE @DbUserName NVARCHAR(128);

        SELECT @DbUserName = dp.name
        FROM sys.database_principals dp
        WHERE dp.type = 'S'
          AND dp.sid = SUSER_SID(@LoginName);

        -- 4 & 5. Thu hồi Role (qua IS_ROLEMEMBER) và xóa Database User khỏi CSDL QLVT
        IF @DbUserName IS NOT NULL
        BEGIN
            IF IS_ROLEMEMBER(N'Admin', @DbUserName) = 1
            BEGIN
                SET @SqlCmd = N'ALTER ROLE [Admin] DROP MEMBER ' + QUOTENAME(@DbUserName) + N';';
                EXEC sp_executesql @SqlCmd;
            END

            IF IS_ROLEMEMBER(N'Nhanvien', @DbUserName) = 1
            BEGIN
                SET @SqlCmd = N'ALTER ROLE [Nhanvien] DROP MEMBER ' + QUOTENAME(@DbUserName) + N';';
                EXEC sp_executesql @SqlCmd;
            END

            SET @SqlCmd = N'DROP USER ' + QUOTENAME(@DbUserName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        -- 6. Xóa Server Login khỏi máy chủ SQL Server
        SET @SqlCmd = N'DROP LOGIN ' + QUOTENAME(@LoginName) + N';';
        EXEC sp_executesql @SqlCmd;

    END TRY
    BEGIN CATCH
        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        THROW 50001, @ErrorMessage, 1;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_XoaLogin';
GO
