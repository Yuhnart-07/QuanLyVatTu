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

    DECLARE @SqlCmd NVARCHAR(MAX);

    BEGIN TRY
        -- 1. Gỡ bỏ quyền quản trị server securityadmin (nếu có)
        IF IS_SRVROLEMEMBER('securityadmin', @LoginName) = 1
        BEGIN
            SET @SqlCmd = N'ALTER SERVER ROLE [securityadmin] DROP MEMBER ' + QUOTENAME(@LoginName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        -- 2. Tìm Database User tương ứng trong CSDL QLVT trực tiếp theo SUSER_SID 
        DECLARE @DbUserName NVARCHAR(128);

        SELECT @DbUserName = dp.name
        FROM sys.database_principals dp
        WHERE dp.type = 'S'
          AND dp.sid = SUSER_SID(@LoginName);

        -- 3 & 4. Thu hồi Role (qua IS_ROLEMEMBER) và xóa Database User khỏi CSDL QLVT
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

        -- 5. Xóa Server Login khỏi máy chủ SQL Server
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
