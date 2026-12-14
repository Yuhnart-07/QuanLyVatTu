USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_DatHang_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DatHang_GetAll;
GO

CREATE PROCEDURE dbo.sp_DatHang_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    ;WITH PN AS (
        SELECT MAPN, MasoDDH
        FROM dbo.PhieuNhap WITH (INDEX = IX_PhieuNhap_MasoDDH)
        WHERE MasoDDH IS NOT NULL
    ),
    DaNhap AS (
        -- Gom các lần nhập cùng vật tư trước khi kết với chi tiết đặt hàng.
        SELECT pn.MasoDDH, ct.MAVT, SUM(ct.SOLUONG) AS TongDaNhap
        FROM PN pn
        INNER JOIN (
            SELECT MAPN, MAVT, SOLUONG
            FROM dbo.CTPN WITH (INDEX = PK_CTPN)
        ) ct ON ct.MAPN = pn.MAPN
        GROUP BY pn.MasoDDH, ct.MAVT
    ),
    TongHop AS (
        SELECT
            ct.MasoDDH,
            SUM(ct.SOLUONG * ct.DONGIA) AS TongTien,
            COUNT(*) AS SoMatHang,
            SUM(ct.SOLUONG) AS TongSoLuongDat,
            MAX(CASE WHEN ct.SOLUONG > ISNULL(dn.TongDaNhap, 0)
                     THEN 1 ELSE 0 END) AS ConThieu
        FROM dbo.CTDDH ct WITH (INDEX = PK_CTDDH)
        LEFT JOIN DaNhap dn ON dn.MasoDDH = ct.MasoDDH AND dn.MAVT = ct.MAVT
        GROUP BY ct.MasoDDH
    ),
    CoPhieu AS (
        -- Phiếu chưa có chi tiết vẫn khóa sửa và xóa đơn.
        SELECT DISTINCT MasoDDH
        FROM PN
    )
    SELECT
        d.MasoDDH,
        d.NGAY,
        d.NhaCC,
        d.MANV,
        RTRIM(LTRIM(CONCAT(nv.HO, ' ', nv.TEN))) AS HoTenNV,
        ISNULL(th.TongTien, 0) AS TongTien,
        ISNULL(th.SoMatHang, 0) AS SoMatHang,
        ISNULL(th.TongSoLuongDat, 0) AS TongSoLuongDat,
        CASE WHEN cp.MasoDDH IS NOT NULL THEN 1 ELSE 0 END AS DA_CO_PHIEU_NHAP,
        CASE
            WHEN cp.MasoDDH IS NULL THEN 'CHUA_NHAP'
            WHEN th.ConThieu = 1 THEN 'NHAP_MOT_PHAN'
            ELSE 'DA_NHAP_DU'
        END AS TRANG_THAI_NHAP
    FROM dbo.DatHang d WITH (INDEX = PK_DatHang)
    LEFT JOIN (
        SELECT MANV, HO, TEN
        FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien)
    ) nv ON nv.MANV = d.MANV
    LEFT JOIN TongHop th ON th.MasoDDH = d.MasoDDH
    LEFT JOIN CoPhieu cp ON cp.MasoDDH = d.MasoDDH
    ORDER BY d.NGAY DESC, d.MasoDDH DESC;
END;
GO

PRINT N'  [OK] Cập nhật Stored Procedure: sp_DatHang_GetAll';
GO
