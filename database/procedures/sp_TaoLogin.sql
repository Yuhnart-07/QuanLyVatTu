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
    @AdminUsername  NVARCHAR(50) = NULL,
    @AdminRole      NVARCHAR(20) = N'Admin'
AS
BEGIN
    SET NOCOUNT ON;

    DECLARE @DbUserName NVARCHAR(20) = CAST(@MANV AS NVARCHAR(10));
    DECLARE @SqlCmd NVARCHAR(MAX);
    DECLARE @CreatedLogin BIT = 0;
    DECLARE @CreatedUser BIT = 0;

    BEGIN TRY
        -- BƯỚC 1: Tạo Server Login 
        SET @SqlCmd = N'CREATE LOGIN ' + QUOTENAME(@LoginName)
                    + N' WITH PASSWORD = ' + QUOTENAME(@Password, '''')
                    + N', CHECK_POLICY = OFF;';
        EXEC sp_executesql @SqlCmd;
        SET @CreatedLogin = 1;

        -- BƯỚC 2: Tạo Database User có tên là MANV
        SET @SqlCmd = N'CREATE USER ' + QUOTENAME(@DbUserName)
                    + N' FOR LOGIN ' + QUOTENAME(@LoginName) + N';';
        EXEC sp_executesql @SqlCmd;
        SET @CreatedUser = 1;

        -- BƯỚC 3: Đưa Database User vào nhóm quyền (Admin hoặc Nhanvien)
        SET @SqlCmd = N'ALTER ROLE ' + QUOTENAME(@Role)
                    + N' ADD MEMBER ' + QUOTENAME(@DbUserName) + N';';
        EXEC sp_executesql @SqlCmd;

        -- BƯỚC 4: Cấp quyền server role securityadmin nếu là Admin
        IF @Role = N'Admin'
        BEGIN
            SET @SqlCmd = N'ALTER SERVER ROLE [securityadmin] ADD MEMBER ' + QUOTENAME(@LoginName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        -- BƯỚC 5: Ghi vết vào bảng NhatKyMatKhau
        IF OBJECT_ID('dbo.NhatKyMatKhau', 'U') IS NOT NULL
        BEGIN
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
                @AdminMANV,
                COALESCE(@AdminUsername, SUSER_SNAME()),
                COALESCE(@AdminRole, N'Admin'),
                GETDATE(),
                N'Khởi tạo tài khoản đăng nhập lần đầu'
            );
        END

    END TRY
    BEGIN CATCH
        DECLARE @ErrNum INT = ERROR_NUMBER();
        DECLARE @RawMessage NVARCHAR(4000) = ERROR_MESSAGE();

        IF @CreatedUser = 1
        BEGIN
            SET @SqlCmd = N'DROP USER ' + QUOTENAME(@DbUserName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        IF @CreatedLogin = 1
        BEGIN
            SET @SqlCmd = N'DROP LOGIN ' + QUOTENAME(@LoginName) + N';';
            EXEC sp_executesql @SqlCmd;
        END

        DECLARE @ErrorMessage NVARCHAR(4000) = CASE
            WHEN @ErrNum = 15025 THEN N'Tên đăng nhập đã tồn tại trong hệ thống. Vui lòng chọn tên đăng nhập khác.'
            WHEN @ErrNum = 15023 THEN N'Nhân viên này đã được cấp tài khoản đăng nhập trên hệ thống.'
            WHEN @ErrNum = 547   THEN N'Mã nhân viên không tồn tại trong hệ thống.'
            ELSE @RawMessage
        END;
        THROW 50001, @ErrorMessage, 1;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_TaoLogin';
GO
