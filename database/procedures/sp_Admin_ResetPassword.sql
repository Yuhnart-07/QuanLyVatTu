-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Admin_ResetPassword.sql
-- Mô tả: Quản trị viên (Admin) đặt lại mật mã cho nhân viên tại Mục 3.1 (/admin/logins).
--         Bắt buộc ghi nhận cả Mã NV của nhân viên được đổi và Mã NV của Admin thực hiện.
--         Tự động ghi vết vào bảng Hộp Đen Minh Bạch (NhatKyMatKhau) với loại ADMIN_RESET.
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Admin_ResetPassword', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Admin_ResetPassword;
GO

CREATE PROCEDURE dbo.sp_Admin_ResetPassword
    @TargetMANV       INT,
    @NewPassword      NVARCHAR(100),
    @AdminMANV        INT,
    @AdminUsername    NVARCHAR(50)
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Kiểm tra nhân viên có tồn tại trong bảng Nhanvien
    IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WHERE MANV = @TargetMANV)
    BEGIN
        THROW 50001, N'Mã nhân viên không tồn tại trong hệ thống.', 1;
    END

    -- 2. Tìm tên Login SQL Server tương ứng với nhân viên
    DECLARE @TargetUsername NVARCHAR(50) = NULL;

    SELECT @TargetUsername = sp.name
    FROM sys.database_principals dp
    INNER JOIN sys.server_principals sp ON dp.sid = sp.sid AND sp.type = 'S'
    WHERE TRY_CAST(dp.name AS INT) = @TargetMANV;

    IF @TargetUsername IS NULL
    BEGIN
        THROW 50001, N'Nhân viên này chưa được cấp tài khoản đăng nhập trên hệ thống.', 1;
    END

    -- 3. Thực thi đổi mật khẩu qua ALTER LOGIN
    DECLARE @SqlCmd NVARCHAR(500);
    SET @SqlCmd = N'ALTER LOGIN ' + QUOTENAME(@TargetUsername) 
                + N' WITH PASSWORD = ' + QUOTENAME(@NewPassword, '''') + N';';

    BEGIN TRY
        EXEC sp_executesql @SqlCmd;
    END TRY
    BEGIN CATCH
        THROW 50001, N'Không thể đặt lại mật khẩu. Mật khẩu mới có thể không đạt yêu cầu bảo mật SQL Server.', 1;
    END CATCH

    -- 4. Tự động ghi nhận vào Hộp Đen Minh Bạch (NhatKyMatKhau)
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
