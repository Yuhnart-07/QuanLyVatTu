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
    DECLARE @DbUserName SYSNAME;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Tìm Database User tương ứng trong CSDL QLVT theo SID của Login
        SELECT @DbUserName = dp.name
        FROM sys.database_principals dp
        WHERE dp.sid = SUSER_SID(@LoginName)
          AND dp.type = 'S';

        IF @DbUserName IS NULL
            THROW 50001, N'Không tìm thấy User tương ứng trong CSDL QLVT.', 1;

        -- 2. Xóa Database User cùng tư cách thành viên Database Role
        SET @SqlCmd = N'DROP USER ' + QUOTENAME(@DbUserName) + N';';
        EXEC sp_executesql @SqlCmd;

        -- 3. Xóa Server Login cùng tư cách thành viên Server Role
        SET @SqlCmd = N'DROP LOGIN ' + QUOTENAME(@LoginName) + N';';
        EXEC sp_executesql @SqlCmd;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        DECLARE @ErrorMessage NVARCHAR(2048) = ERROR_MESSAGE();
        THROW 50001, @ErrorMessage, 1;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_XoaLogin';
GO
