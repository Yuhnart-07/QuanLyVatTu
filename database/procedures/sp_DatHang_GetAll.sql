-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_GetAll.sql
-- Mô tả: Lấy danh sách toàn bộ Đơn đặt hàng kèm thông tin nhân viên, tổng tiền và cờ khóa xóa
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

    WITH DatAgg AS (
        SELECT 
            ct.MasoDDH,
            ISNULL(SUM(ct.SOLUONG), 0) AS TongSoLuongDat,
            ISNULL(SUM(ct.SOLUONG * ct.DONGIA), 0) AS TongTien,
            COUNT(1) AS SoMatHang
        FROM dbo.CTDDH ct
        GROUP BY ct.MasoDDH
    ),
    DaNhapCTE AS (
        SELECT 
            pn.MasoDDH,
            ctpn.MAVT,
            SUM(ctpn.SOLUONG) AS TongDaNhap
        FROM dbo.PhieuNhap pn
        INNER JOIN dbo.CTPN ctpn ON pn.MAPN = ctpn.MAPN
        WHERE pn.MasoDDH IS NOT NULL
        GROUP BY pn.MasoDDH, ctpn.MAVT
    ),
    ConThieuAgg AS (
        SELECT 
            ct.MasoDDH,
            SUM(CASE WHEN ct.SOLUONG > ISNULL(dn.TongDaNhap, 0) THEN 1 ELSE 0 END) AS SoMatHangConThieu
        FROM dbo.CTDDH ct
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
            WHEN EXISTS (SELECT 1 FROM dbo.PhieuNhap pn WHERE pn.MasoDDH = d.MasoDDH) THEN 1 
            ELSE 0 
        END AS DA_CO_PHIEU_NHAP,
        CASE 
            WHEN NOT EXISTS (SELECT 1 FROM dbo.PhieuNhap pn WHERE pn.MasoDDH = d.MasoDDH) THEN 'CHUA_NHAP'
            WHEN ISNULL(cta.SoMatHangConThieu, 0) > 0 THEN 'NHAP_MOT_PHAN'
            ELSE 'DA_NHAP_DU'
        END AS TRANG_THAI_NHAP
    FROM dbo.DatHang d
    LEFT JOIN dbo.Nhanvien nv ON d.MANV = nv.MANV
    LEFT JOIN DatAgg da ON d.MasoDDH = da.MasoDDH
    LEFT JOIN ConThieuAgg cta ON d.MasoDDH = cta.MasoDDH
    ORDER BY d.NGAY DESC, d.MasoDDH DESC;
END;
GO

PRINT N'  [OK] Cập nhật Stored Procedure: sp_DatHang_GetAll';
GO
