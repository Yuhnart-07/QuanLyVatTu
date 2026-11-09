-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Vattu_Update.sql
-- Mô tả: Cập nhật thông tin vật tư
-- Tham chiếu: De.md Mục II.1.2, Rule.md mục 6 & 9, PhanTichNghiepVu.md BR02
-- Ràng buộc: BR02 - Tên vật tư phải có tính duy nhất (Unique)
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Update', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Update;
GO

CREATE PROCEDURE dbo.sp_Vattu_Update
    @MAVT       NCHAR(4),
    @TENVT      NVARCHAR(30),
    @DVT        NVARCHAR(15),
    @Soluongton INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Chuẩn hóa dữ liệu đầu vào
    SET @MAVT = UPPER(RTRIM(LTRIM(@MAVT)));
    SET @TENVT = RTRIM(LTRIM(@TENVT));
    SET @DVT = RTRIM(LTRIM(@DVT));

    -- 1. Kiểm tra tồn tại vật tư cần cập nhật
    IF NOT EXISTS (SELECT 1 FROM dbo.Vattu WHERE MAVT = @MAVT)
    BEGIN
        THROW 50001, N'Không tìm thấy vật tư cần cập nhật.', 1;
        RETURN;
    END

    -- 2. Kiểm tra tên vật tư không rỗng
    IF @TENVT IS NULL OR LEN(@TENVT) = 0
    BEGIN
        THROW 50001, N'Tên vật tư không được để trống.', 1;
        RETURN;
    END

    -- 3. Kiểm tra tên vật tư phải duy nhất (trừ chính nó)
    IF EXISTS (SELECT 1 FROM dbo.Vattu WHERE TENVT = @TENVT AND MAVT <> @MAVT)
    BEGIN
        THROW 50001, N'Tên vật tư đã tồn tại trong hệ thống.', 1;
        RETURN;
    END

    -- 4. Kiểm tra đơn vị tính
    IF @DVT IS NULL OR LEN(@DVT) = 0
    BEGIN
        THROW 50001, N'Đơn vị tính không được để trống.', 1;
        RETURN;
    END

    -- 5. Kiểm tra số lượng tồn (nếu có cập nhật thì không được âm)
    IF @Soluongton IS NOT NULL AND @Soluongton < 0
    BEGIN
        THROW 50001, N'Số lượng tồn kho không được là số âm.', 1;
        RETURN;
    END

    -- 6. Thực thi cập nhật
    UPDATE dbo.Vattu
    SET 
        TENVT = @TENVT,
        DVT = @DVT,
        Soluongton = ISNULL(@Soluongton, Soluongton)
    WHERE MAVT = @MAVT;

    -- Trả về dữ liệu sau cập nhật
    SELECT 
        RTRIM(vt.MAVT) AS MAVT,
        vt.TENVT,
        vt.DVT,
        vt.Soluongton,
        CASE 
            WHEN EXISTS (SELECT 1 FROM dbo.CTDDH ct WHERE ct.MAVT = vt.MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPN ct WHERE ct.MAVT = vt.MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPX ct WHERE ct.MAVT = vt.MAVT)
            THEN 1 
            ELSE 0 
        END AS DA_PHAT_SINH_GIAO_DICH
    FROM dbo.Vattu vt
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Update';
GO
