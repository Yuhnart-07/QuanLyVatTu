USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Admin_ResetPassword', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Admin_ResetPassword;
GO

CREATE PROCEDURE dbo.sp_Admin_ResetPassword
    @TargetMANV       INT,
    @TargetUsername   NVARCHAR(50),
    @NewPassword      NVARCHAR(100),
    @AdminMANV        INT,
    @AdminUsername    NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Thực thi đổi mật khẩu qua ALTER LOGIN 
    DECLARE @SqlCmd NVARCHAR(500);
    SET @SqlCmd = N'ALTER LOGIN ' + QUOTENAME(@TargetUsername)
                + N' WITH PASSWORD = ' + QUOTENAME(@NewPassword, '''') + N';';

    BEGIN TRY
        EXEC sp_executesql @SqlCmd;
    END TRY
    BEGIN CATCH
        IF ERROR_NUMBER() = 15151
            THROW 50001, N'Tài khoản đăng nhập không tồn tại hoặc chưa được phân quyền trong hệ thống.', 1;
        ELSE
            THROW 50001, N'Không thể đặt lại mật khẩu. Mật khẩu mới có thể không đạt yêu cầu bảo mật SQL Server.', 1;
    END CATCH

    -- 2. Tự động ghi nhận vào Hộp Đen Minh Bạch (FK_NhatKyMatKhau_NhanVien tự kiểm tra @TargetMANV)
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
        @TargetMANV,
        @TargetUsername,
        N'ADMIN_RESET',
        @AdminMANV,
        @AdminUsername,
        N'Admin',
        GETDATE(),
        N'Quản trị viên đặt lại mật khẩu cho nhân viên'
    );
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Admin_ResetPassword';
GO
