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

    -- 1. Đọc Master theo PK_DatHang; nếu không tồn tại thì trả về 2 tập rỗng
    DECLARE @NGAY DATE;
    DECLARE @NhaCC NVARCHAR(100);
    DECLARE @MANV INT;

    SELECT
        @NGAY = NGAY,
        @NhaCC = NhaCC,
        @MANV = MANV
    FROM dbo.DatHang WITH (INDEX = PK_DatHang)
    WHERE MasoDDH = @MasoDDH;

    IF @@ROWCOUNT = 0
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

    -- 4. Xác định cờ khóa từ phiếu nhập, kể cả phiếu chưa có chi tiết
    DECLARE @PNList TABLE (
        MAPN NCHAR(8) NOT NULL
    );

    INSERT INTO @PNList (MAPN)
    SELECT MAPN
    FROM dbo.PhieuNhap WITH (INDEX = IX_PhieuNhap_MasoDDH)
    WHERE MasoDDH = @MasoDDH;

    DECLARE @HasPhieuNhap INT = CASE WHEN @@ROWCOUNT > 0 THEN 1 ELSE 0 END;

    -- 5. Gom các lần nhập theo vật tư trước khi tổng hợp đơn hàng
    DECLARE @TongTien FLOAT;
    DECLARE @SoMatHang INT;
    DECLARE @TongSoLuongDat INT;
    DECLARE @TrangThaiNhap VARCHAR(20);

    ;WITH DaNhap AS (
        SELECT ct.MAVT, SUM(ct.SOLUONG) AS TongDaNhap
        FROM @PNList pn
        INNER JOIN (
            SELECT MAPN, MAVT, SOLUONG
            FROM dbo.CTPN WITH (INDEX = PK_CTPN)
        ) ct ON ct.MAPN = pn.MAPN
        GROUP BY ct.MAVT
    )
    SELECT
        @TongTien = ISNULL(SUM(ct.SOLUONG * ct.DONGIA), 0),
        @SoMatHang = COUNT(*),
        @TongSoLuongDat = ISNULL(SUM(ct.SOLUONG), 0),
        @TrangThaiNhap = CASE
            WHEN @HasPhieuNhap = 0 THEN 'CHUA_NHAP'
            WHEN MAX(CASE WHEN ct.SOLUONG > ISNULL(dn.TongDaNhap, 0)
                          THEN 1 ELSE 0 END) = 1 THEN 'NHAP_MOT_PHAN'
            ELSE 'DA_NHAP_DU'
        END
    FROM @CT ct
    LEFT JOIN DaNhap dn ON dn.MAVT = ct.MAVT
    -- Chọn kế hoạch theo số vật tư và phiếu nhập của đơn đang xem.
    OPTION (RECOMPILE);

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
