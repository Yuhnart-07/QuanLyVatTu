-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Vattu_Create.sql
-- Mô tả: Thêm mới vật tư vào hệ thống
-- Tham chiếu: De.md Mục II.1.2, Rule.md mục 6 & 9, PhanTichNghiepVu.md BR02
-- Ràng buộc: BR02 - Tên vật tư phải có tính duy nhất (Unique)
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Create', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Create;
GO

CREATE PROCEDURE dbo.sp_Vattu_Create
    @MAVT       NCHAR(4),
    @TENVT      NVARCHAR(30),
    @DVT        NVARCHAR(15),
    @Soluongton INT = 0
AS
BEGIN
    SET NOCOUNT ON;

    -- Chuẩn hóa dữ liệu đầu vào
    SET @MAVT = UPPER(RTRIM(LTRIM(@MAVT)));
    SET @TENVT = RTRIM(LTRIM(@TENVT));
    SET @DVT = RTRIM(LTRIM(@DVT));

    -- 1. Kiểm tra mã vật tư
    IF @MAVT IS NULL OR LEN(@MAVT) = 0
    BEGIN
        THROW 50001, N'Mã vật tư không được để trống.', 1;
        RETURN;
    END

    -- 2. Kiểm tra trùng khóa chính (PK)
    IF EXISTS (SELECT 1 FROM dbo.Vattu WHERE MAVT = @MAVT)
    BEGIN
        THROW 50001, N'Mã vật tư đã tồn tại trong hệ thống.', 1;
        RETURN;
    END

    -- 3. Kiểm tra tên vật tư không rỗng
    IF @TENVT IS NULL OR LEN(@TENVT) = 0
    BEGIN
        THROW 50001, N'Tên vật tư không được để trống.', 1;
        RETURN;
    END

    -- 4. Kiểm tra tên vật tư phải duy nhất
    IF EXISTS (SELECT 1 FROM dbo.Vattu WHERE TENVT = @TENVT)
    BEGIN
        THROW 50001, N'Tên vật tư đã tồn tại trong hệ thống.', 1;
        RETURN;
    END

    -- 5. Kiểm tra đơn vị tính
    IF @DVT IS NULL OR LEN(@DVT) = 0
    BEGIN
        THROW 50001, N'Đơn vị tính không được để trống.', 1;
        RETURN;
    END

    -- 6. Kiểm tra số lượng tồn không được âm
    IF @Soluongton < 0
    BEGIN
        THROW 50001, N'Số lượng tồn kho không được là số âm.', 1;
        RETURN;
    END

    -- 7. Thêm mới bản ghi vào bảng Vattu
    INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton)
    VALUES (@MAVT, @TENVT, @DVT, ISNULL(@Soluongton, 0));

    -- Trả về bản ghi vừa tạo
    SELECT 
        RTRIM(MAVT) AS MAVT,
        TENVT,
        DVT,
        Soluongton,
        0 AS DA_PHAT_SINH_GIAO_DICH
    FROM dbo.Vattu
    WHERE MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Create';
GO
