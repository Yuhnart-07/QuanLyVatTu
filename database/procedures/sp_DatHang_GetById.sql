-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_GetById.sql
-- Mô tả: Lấy thông tin chi tiết một Đơn đặt hàng (Master-Detail).
--         Tối ưu: Khử phép kết hoàn toàn ở Recordset 1 bằng biến cục bộ,
--         chỉ đọc CTDDH 1 lần (dùng chung cho cả Recordset 1 và Recordset 2),
--         bỏ qua truy vấn CTPN khi đơn chưa phát sinh phiếu nhập, dùng Index Hint PK_*.
-- Tham chiếu: Module 1.3 & Rule 01
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_DatHang_GetById', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DatHang_GetById;
GO

CREATE PROCEDURE dbo.sp_DatHang_GetById
    @MasoDDH NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;

    SET @MasoDDH = UPPER(RTRIM(LTRIM(@MasoDDH)));

    -- 1. Đọc Master theo PK_DatHang (khử JOIN); nếu không tồn tại thì trả về 2 tập rỗng
    DECLARE @Found BIT = 0;
    DECLARE @NGAY DATE;
    DECLARE @NhaCC NVARCHAR(100);
    DECLARE @MANV INT;

    SELECT
        @Found = 1,
        @NGAY = NGAY,
        @NhaCC = NhaCC,
        @MANV = MANV
    FROM dbo.DatHang WITH (INDEX = PK_DatHang)
    WHERE MasoDDH = @MasoDDH;

    IF @Found = 0
    BEGIN
        SELECT
            CAST(NULL AS NCHAR(8))       AS MasoDDH,
            CAST(NULL AS DATE)           AS NGAY,
            CAST(NULL AS NVARCHAR(100))  AS NhaCC,
            CAST(NULL AS INT)            AS MANV,
            CAST(NULL AS NVARCHAR(60))   AS HoTenNV,
            CAST(0 AS FLOAT)             AS TongTien,
            CAST(0 AS INT)               AS SoMatHang,
            CAST(0 AS INT)               AS TongSoLuongDat,
            CAST(0 AS INT)               AS DA_CO_PHIEU_NHAP,
            CAST(NULL AS VARCHAR(20))    AS TRANG_THAI_NHAP
        WHERE 1 = 0;

        SELECT
            CAST(NULL AS NCHAR(8))      AS MasoDDH,
            CAST(NULL AS NCHAR(4))      AS MAVT,
            CAST(NULL AS NVARCHAR(30))  AS TENVT,
            CAST(NULL AS NVARCHAR(15))  AS DVT,
            CAST(0 AS INT)              AS SOLUONG,
            CAST(0 AS FLOAT)            AS DONGIA,
            CAST(0 AS FLOAT)            AS ThanhTien
        WHERE 1 = 0;
        RETURN;
    END

    -- 2. Khử phép kết: lấy riêng HoTenNV theo PK_Nhanvien
    DECLARE @HoTenNV NVARCHAR(60) = N'';
    IF @MANV IS NOT NULL
    BEGIN
        SELECT @HoTenNV = RTRIM(LTRIM(CONCAT(HO, ' ', TEN)))
        FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien)
        WHERE MANV = @MANV;
    END

    -- 3. Đọc CTDDH đúng 1 lần theo PK_CTDDH vào biến bảng @CT (dùng chung cho Recordset 1 & 2)
    DECLARE @CT TABLE (
        MAVT    NCHAR(4) NOT NULL PRIMARY KEY,
        SOLUONG INT      NOT NULL,
        DONGIA  FLOAT    NOT NULL
    );

    INSERT INTO @CT (MAVT, SOLUONG, DONGIA)
    SELECT MAVT, SOLUONG, DONGIA
    FROM dbo.CTDDH WITH (INDEX = PK_CTDDH)
    WHERE MasoDDH = @MasoDDH;

    DECLARE @TongTien FLOAT = 0;
    DECLARE @SoMatHang INT = 0;
    DECLARE @TongSoLuongDat INT = 0;

    SELECT
        @TongTien = ISNULL(SUM(SOLUONG * DONGIA), 0),
        @SoMatHang = COUNT(1),
        @TongSoLuongDat = ISNULL(SUM(SOLUONG), 0)
    FROM @CT;

    -- 4. Kiểm tra phiếu nhập 1 lần duy nhất; chỉ truy vấn CTPN khi thực sự đã có phiếu nhập
    DECLARE @PNList TABLE (
        MAPN NCHAR(8) NOT NULL PRIMARY KEY
    );

    INSERT INTO @PNList (MAPN)
    SELECT MAPN
    FROM dbo.PhieuNhap
    WHERE MasoDDH = @MasoDDH;

    DECLARE @HasPhieuNhap INT = CASE WHEN @@ROWCOUNT > 0 THEN 1 ELSE 0 END;
    DECLARE @TrangThaiNhap VARCHAR(20) = 'CHUA_NHAP';

    IF @HasPhieuNhap = 1
    BEGIN
        DECLARE @SoMatHangConThieu INT = 0;

        ;WITH DaNhapCTE AS (
            SELECT
                ctpn.MAVT,
                SUM(ctpn.SOLUONG) AS TongDaNhap
            FROM @PNList pn
            INNER JOIN (
                SELECT MAPN, MAVT, SOLUONG
                FROM dbo.CTPN WITH (INDEX = PK_CTPN)
            ) ctpn ON pn.MAPN = ctpn.MAPN
            GROUP BY ctpn.MAVT
        )
        SELECT @SoMatHangConThieu = SUM(CASE WHEN ct.SOLUONG > ISNULL(dn.TongDaNhap, 0) THEN 1 ELSE 0 END)
        FROM @CT ct
        LEFT JOIN DaNhapCTE dn ON ct.MAVT = dn.MAVT;

        SET @TrangThaiNhap = CASE
            WHEN ISNULL(@SoMatHangConThieu, 0) > 0 THEN 'NHAP_MOT_PHAN'
            ELSE 'DA_NHAP_DU'
        END;
    END

    -- Recordset 1: Trả thẳng các biến đã tính (0 phép JOIN)
    SELECT
        @MasoDDH                AS MasoDDH,
        @NGAY                   AS NGAY,
        @NhaCC                  AS NhaCC,
        @MANV                   AS MANV,
        ISNULL(@HoTenNV, N'')   AS HoTenNV,
        @TongTien               AS TongTien,
        @SoMatHang              AS SoMatHang,
        @TongSoLuongDat         AS TongSoLuongDat,
        @HasPhieuNhap           AS DA_CO_PHIEU_NHAP,
        @TrangThaiNhap          AS TRANG_THAI_NHAP;

    -- Recordset 2: Chi tiết vật tư từ @CT kết hợp tập chiếu Vattu (PK_Vattu)
    SELECT
        @MasoDDH                AS MasoDDH,
        ct.MAVT,
        vt.TENVT,
        vt.DVT,
        ct.SOLUONG,
        ct.DONGIA,
        (ct.SOLUONG * ct.DONGIA) AS ThanhTien
    FROM @CT ct
    INNER JOIN (
        SELECT MAVT, TENVT, DVT
        FROM dbo.Vattu WITH (INDEX = PK_Vattu)
    ) vt ON ct.MAVT = vt.MAVT
    ORDER BY ct.MAVT ASC;
END;
GO

PRINT N'  [OK] Cập nhật Stored Procedure: sp_DatHang_GetById';
GO
