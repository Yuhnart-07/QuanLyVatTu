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

    -- 1. Xác định Database User, MANV và Role
    DECLARE @LoginSid VARBINARY(85) = SUSER_SID(@Username);
    DECLARE @DbUserName NVARCHAR(128) = NULL;
    DECLARE @MANV INT = NULL;

    IF @LoginSid IS NOT NULL
    BEGIN
        SELECT @DbUserName = dp.name
        FROM sys.database_principals dp
        WHERE dp.sid = @LoginSid
          AND dp.type = 'S';
    END;

    SET @MANV = TRY_CAST(@DbUserName AS INT);

    IF @MANV IS NULL
        THROW 50001, N'Không thể xác định mã nhân viên từ định danh tài khoản này.', 1;

    DECLARE @Role NVARCHAR(20) = CASE
        WHEN IS_ROLEMEMBER(N'Admin', @DbUserName) = 1 THEN N'Admin'
        ELSE N'Nhanvien'
    END;

    -- 2. Thực thi đổi mật khẩu qua ALTER LOGIN ... OLD_PASSWORD (SQL Server tự xác thực mật khẩu cũ)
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

    -- 3. Tự động ghi vết vào bảng NhatKyMatKhau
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
        @Role,
        GETDATE(),
        N'Chính chủ tự đổi mật mã cá nhân'
    );
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DoiMatKhau';
GO
