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
    DECLARE @DbUserName NVARCHAR(128);
    DECLARE @TranCount INT = @@TRANCOUNT;

    BEGIN TRY
        IF @TranCount = 0
            BEGIN TRANSACTION;
        ELSE
            SAVE TRANSACTION XoaLogin;

        -- 1. Tìm Database User tương ứng trong CSDL QLVT theo SID của Login
        SELECT @DbUserName = dp.name
        FROM sys.database_principals dp
        WHERE dp.sid = SUSER_SID(@LoginName)
          AND dp.type = 'S';

        -- 2. Xóa Database User nếu có, đồng thời gỡ tư cách thành viên Database Role
        IF @DbUserName IS NOT NULL
        BEGIN
            SET @SqlCmd = N'DROP USER ' + QUOTENAME(@DbUserName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        -- 3. Xóa Server Login cùng tư cách thành viên Server Role
        SET @SqlCmd = N'DROP LOGIN ' + QUOTENAME(@LoginName) + N';';
        EXEC sp_executesql @SqlCmd;

        IF @TranCount = 0
            COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @TranCount = 0 AND XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        ELSE IF @TranCount > 0 AND XACT_STATE() = 1
            ROLLBACK TRANSACTION XoaLogin;

        DECLARE @ErrorMessage NVARCHAR(4000) = ERROR_MESSAGE();
        THROW 50001, @ErrorMessage, 1;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_XoaLogin';
GO
