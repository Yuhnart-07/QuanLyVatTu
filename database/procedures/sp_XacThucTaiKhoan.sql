-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_XacThucTaiKhoan.sql
-- Mô tả: Lấy thông tin tài khoản từ chính kết nối SQL Server đã đăng nhập thành công.
--         Ứng dụng mở kết nối trực tiếp bằng username/password người dùng nhập,
--         sau đó gọi SP này trên kết nối đó để lấy thông tin qua SUSER_SNAME() & SID.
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

    -- -------------------------------------------------------
    -- 1. Lấy chính xác Login Name đang mở kết nối hiện tại
    -- -------------------------------------------------------
    DECLARE @Username NVARCHAR(128) = SUSER_SNAME();

    IF @Username IS NULL OR LTRIM(RTRIM(@Username)) = N''
        THROW 50001, N'Không thể xác định tài khoản đăng nhập từ kết nối SQL Server.', 1;

    -- -------------------------------------------------------
    -- 2. Tìm Database User tương ứng với Login trong CSDL QLVT (RULE 04)
    -- -------------------------------------------------------
    DECLARE @DbUserName NVARCHAR(128);

    SELECT @DbUserName = dp.name
    FROM sys.database_principals dp
    WHERE dp.sid = SUSER_SID(@Username)
      AND dp.type = 'S';

    IF @DbUserName IS NULL
    BEGIN
        THROW 50001, N'Tài khoản chưa được phân quyền truy cập vào cơ sở dữ liệu QLVT!', 1;
    END

    -- -------------------------------------------------------
    -- 3. Xác định MANV từ Database User Name (Quy ước: User Name chính là MANV)
    -- -------------------------------------------------------
    DECLARE @MANV INT = TRY_CAST(@DbUserName AS INT);

    IF @MANV IS NULL
    BEGIN
        THROW 50001, N'Không thể xác định mã nhân viên từ định danh bảo mật.', 1;
    END

    -- Kiểm tra MANV có tồn tại trong bảng Nhanvien
    IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WHERE MANV = @MANV)
        THROW 50001, N'Không tìm thấy nhân viên tương ứng với tài khoản này.', 1;

    -- -------------------------------------------------------
    -- 4. Xác định Role qua truy vấn lồng trên sys.database_principals
    --    Ưu tiên Admin > Nhanvien. Nếu không có role thì báo lỗi.
    -- -------------------------------------------------------
    DECLARE @Role NVARCHAR(20) = NULL;

    SELECT TOP 1 @Role = name
    FROM sys.database_principals
    WHERE type = 'R'
      AND name IN (N'Admin', N'Nhanvien')
      AND principal_id IN (
          SELECT role_principal_id
          FROM sys.database_role_members
          WHERE member_principal_id = (
              SELECT principal_id
              FROM sys.database_principals
              WHERE name = @DbUserName
                AND type = 'S'
          )
      )
    ORDER BY CASE WHEN name = N'Admin' THEN 1 ELSE 2 END; -- Ưu tiên Admin nếu thuộc cả 2 nhóm

    IF @Role IS NULL
    BEGIN
        THROW 50001, N'Tài khoản chưa được phân quyền trong hệ thống.', 1;
    END

    -- -------------------------------------------------------
    -- 5. Trả về thông tin người dùng cho Node.js lưu vào session
    --    Kiểm tra cờ MustChangePassword từ Hộp Đen (NhatKyMatKhau)
    --    CHỈ KHI thao tác mới nhất là ADMIN_RESET thì mới bắt buộc đổi mật khẩu!
    -- -------------------------------------------------------
    DECLARE @MustChangePassword BIT = 0;
    IF OBJECT_ID('dbo.NhatKyMatKhau', 'U') IS NOT NULL
    BEGIN
        DECLARE @LatestAction NVARCHAR(50) = NULL;
        SELECT TOP 1 @LatestAction = LoaiThaoTac
        FROM dbo.NhatKyMatKhau
        WHERE Username = @Username
        ORDER BY ID DESC;

        IF @LatestAction = N'ADMIN_RESET'
            SET @MustChangePassword = 1;
    END

    SELECT 
        nv.MANV        AS manv,
        RTRIM(nv.HO) + N' ' + RTRIM(nv.TEN) AS hoTen,
        @Username      AS username,
        @Role          AS role,
        @MustChangePassword AS mustChangePassword
    FROM dbo.Nhanvien nv
    WHERE nv.MANV = @MANV;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_XacThucTaiKhoan';
GO
