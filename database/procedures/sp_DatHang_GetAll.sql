-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_GetAll.sql
-- Mô tả: Lấy danh sách toàn bộ Đơn đặt hàng kèm thông tin nhân viên, tổng tiền và cờ khóa xóa.
--         Tối ưu: Chọn/chiếu trước trên từng bảng trước khi JOIN, khử 2 correlated subquery
--         EXISTS trên PhieuNhap bằng CTE PN_Filtered / PN_Exists.
-- Tham chiếu: Module 1.3 & Rule.md
-- ====================================================================================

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

    ;WITH DDH_Proj AS (
        SELECT MasoDDH, NGAY, NhaCC, MANV
        FROM dbo.DatHang WITH (INDEX = PK_DatHang)
    ),
    NV_Proj AS (
        SELECT MANV, HO, TEN
        FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien)
    ),
    CTDDH_Proj AS (
        SELECT MasoDDH, MAVT, SOLUONG, DONGIA
        FROM dbo.CTDDH WITH (INDEX = PK_CTDDH)
    ),
    DatAgg AS (
        SELECT
            MasoDDH,
            ISNULL(SUM(SOLUONG), 0) AS TongSoLuongDat,
            ISNULL(SUM(SOLUONG * DONGIA), 0) AS TongTien,
            COUNT(1) AS SoMatHang
        FROM CTDDH_Proj
        GROUP BY MasoDDH
    ),
    PN_Filtered AS (
        SELECT MAPN, MasoDDH
        FROM dbo.PhieuNhap
        WHERE MasoDDH IS NOT NULL
    ),
    PN_Exists AS (
        SELECT DISTINCT MasoDDH
        FROM PN_Filtered
    ),
    CTPN_Proj AS (
        SELECT MAPN, MAVT, SOLUONG
        FROM dbo.CTPN WITH (INDEX = PK_CTPN)
    ),
    DaNhapCTE AS (
        SELECT
            pn.MasoDDH,
            ctpn.MAVT,
            SUM(ctpn.SOLUONG) AS TongDaNhap
        FROM PN_Filtered pn
        INNER JOIN CTPN_Proj ctpn ON pn.MAPN = ctpn.MAPN
        GROUP BY pn.MasoDDH, ctpn.MAVT
    ),
    ConThieuAgg AS (
        SELECT
            ct.MasoDDH,
            SUM(CASE WHEN ct.SOLUONG > ISNULL(dn.TongDaNhap, 0) THEN 1 ELSE 0 END) AS SoMatHangConThieu
        FROM CTDDH_Proj ct
        LEFT JOIN DaNhapCTE dn ON ct.MasoDDH = dn.MasoDDH AND ct.MAVT = dn.MAVT
        GROUP BY ct.MasoDDH
    )
    SELECT
        d.MasoDDH,
        d.NGAY,
        d.NhaCC,
        d.MANV,
        RTRIM(LTRIM(CONCAT(nv.HO, ' ', nv.TEN))) AS HoTenNV,
        ISNULL(da.TongTien, 0) AS TongTien,
        ISNULL(da.SoMatHang, 0) AS SoMatHang,
        ISNULL(da.TongSoLuongDat, 0) AS TongSoLuongDat,
        CASE
            WHEN pe.MasoDDH IS NOT NULL THEN 1
            ELSE 0
        END AS DA_CO_PHIEU_NHAP,
        CASE
            WHEN pe.MasoDDH IS NULL THEN 'CHUA_NHAP'
            WHEN ISNULL(cta.SoMatHangConThieu, 0) > 0 THEN 'NHAP_MOT_PHAN'
            ELSE 'DA_NHAP_DU'
        END AS TRANG_THAI_NHAP
    FROM DDH_Proj d
    LEFT JOIN NV_Proj nv ON d.MANV = nv.MANV
    LEFT JOIN DatAgg da ON d.MasoDDH = da.MasoDDH
    LEFT JOIN PN_Exists pe ON d.MasoDDH = pe.MasoDDH
    LEFT JOIN ConThieuAgg cta ON d.MasoDDH = cta.MasoDDH
    ORDER BY d.NGAY DESC, d.MasoDDH DESC;
END;
GO

PRINT N'  [OK] Cập nhật Stored Procedure: sp_DatHang_GetAll';
GO
