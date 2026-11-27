-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_XacThucTaiKhoan.sql
-- Mô tả: Lấy thông tin tài khoản từ chính kết nối SQL Server đã đăng nhập thành công.
--         Tối ưu: Khử phép kết đầu ra, bỏ subquery lồng 3 cấp, dùng Index Hint.
-- Tham chiếu: Rule.md mục 12 & Rule 04, ImplementMap.md mục 7.1 & 12
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_XacThucTaiKhoan', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_XacThucTaiKhoan;
GO

CREATE PROCEDURE dbo.sp_XacThucTaiKhoan
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Lấy chính xác Login Name đang mở kết nối hiện tại
    DECLARE @Username NVARCHAR(128) = SUSER_SNAME();

    IF @Username IS NULL OR LTRIM(RTRIM(@Username)) = N''
        THROW 50001, N'Không thể xác định tài khoản đăng nhập từ kết nối SQL Server.', 1;

    -- 2. Chọn/chiếu trước Database User tương ứng theo SID (RULE 04)
    DECLARE @DbUserName NVARCHAR(128);

    SELECT @DbUserName = dp.name
    FROM sys.database_principals dp
    WHERE dp.type = 'S'
      AND dp.sid = SUSER_SID(@Username);

    IF @DbUserName IS NULL
        THROW 50001, N'Tài khoản chưa được phân quyền truy cập vào cơ sở dữ liệu QLVT!', 1;

    -- 3. Xác định MANV từ Database User Name (Quy ước: User Name chính là MANV)
    DECLARE @MANV INT = TRY_CAST(@DbUserName AS INT);

    IF @MANV IS NULL
        THROW 50001, N'Không thể xác định mã nhân viên từ định danh bảo mật.', 1;

    -- 4. Khử phép kết: Kiểm tra tồn tại và lấy luôn Họ tên nhân viên trong 1 lần đọc theo PK_Nhanvien
    DECLARE @FoundNV BIT = 0;
    DECLARE @HoTen NVARCHAR(60) = NULL;

    SELECT
        @FoundNV = 1,
        @HoTen = RTRIM(HO) + N' ' + RTRIM(TEN)
    FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien)
    WHERE MANV = @MANV;

    IF @FoundNV = 0
        THROW 50001, N'Không tìm thấy nhân viên tương ứng với tài khoản này.', 1;

    -- 5. Xác định Role trực tiếp qua IS_ROLEMEMBER (bỏ subquery lồng 3 cấp, ưu tiên Admin > Nhanvien)
    DECLARE @Role NVARCHAR(20) = CASE
        WHEN IS_ROLEMEMBER(N'Admin', @DbUserName) = 1 THEN N'Admin'
        WHEN IS_ROLEMEMBER(N'Nhanvien', @DbUserName) = 1 THEN N'Nhanvien'
        ELSE NULL
    END;

    IF @Role IS NULL
        THROW 50001, N'Tài khoản chưa được phân quyền trong hệ thống.', 1;

    -- 6. Kiểm tra cờ MustChangePassword từ Hộp Đen (dùng Index IX_NhatKyMatKhau_Username_ID)
    DECLARE @MustChangePassword BIT = 0;

    IF OBJECT_ID('dbo.NhatKyMatKhau', 'U') IS NOT NULL
    BEGIN
        DECLARE @LatestAction NVARCHAR(50) = NULL;

        SELECT TOP 1 @LatestAction = LoaiThaoTac
        FROM dbo.NhatKyMatKhau WITH (INDEX = IX_NhatKyMatKhau_Username_ID)
        WHERE Username = @Username
        ORDER BY ID DESC;

        IF @LatestAction = N'ADMIN_RESET'
            SET @MustChangePassword = 1;
    END

    -- 7. Trả về trực tiếp từ các biến đã tổng hợp (khử hoàn toàn phép JOIN cuối)
    SELECT
        @MANV               AS manv,
        @HoTen              AS hoTen,
        @Username           AS username,
        @Role               AS role,
        @MustChangePassword AS mustChangePassword;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_XacThucTaiKhoan';
GO
