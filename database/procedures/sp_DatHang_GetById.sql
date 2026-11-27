-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_GetById.sql
-- Mô tả: Lấy thông tin chi tiết một Đơn đặt hàng (Master-Detail)
--        Trả về 2 Recordsets:
--          Recordset 1: Thông tin Master đơn hàng kèm cờ khóa xóa
--          Recordset 2: Danh sách chi tiết các mặt hàng đặt mua (thuần túy CTDDH)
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

    -- Recordset 1: Master chứng từ đơn đặt hàng
    WITH DatAgg AS (
        SELECT 
            ct.MasoDDH,
            ISNULL(SUM(ct.SOLUONG), 0) AS TongSoLuongDat,
            ISNULL(SUM(ct.SOLUONG * ct.DONGIA), 0) AS TongTien,
            COUNT(1) AS SoMatHang
        FROM dbo.CTDDH ct
        WHERE ct.MasoDDH = @MasoDDH
        GROUP BY ct.MasoDDH
    ),
    DaNhapCTE AS (
        SELECT 
            pn.MasoDDH,
            ctpn.MAVT,
            SUM(ctpn.SOLUONG) AS TongDaNhap
        FROM dbo.PhieuNhap pn
        INNER JOIN dbo.CTPN ctpn ON pn.MAPN = ctpn.MAPN
        WHERE pn.MasoDDH = @MasoDDH
        GROUP BY pn.MasoDDH, ctpn.MAVT
    ),
    ConThieuAgg AS (
        SELECT 
            ct.MasoDDH,
            SUM(CASE WHEN ct.SOLUONG > ISNULL(dn.TongDaNhap, 0) THEN 1 ELSE 0 END) AS SoMatHangConThieu
        FROM dbo.CTDDH ct
        LEFT JOIN DaNhapCTE dn ON ct.MasoDDH = dn.MasoDDH AND ct.MAVT = dn.MAVT
        WHERE ct.MasoDDH = @MasoDDH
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
    WHERE d.MasoDDH = @MasoDDH;

    -- Recordset 2: Details danh sách vật tư đặt mua (thuần túy CTDDH)
    SELECT 
        ct.MasoDDH,
        ct.MAVT,
        vt.TENVT,
        vt.DVT,
        ct.SOLUONG,
        ct.DONGIA,
        (ct.SOLUONG * ct.DONGIA) AS ThanhTien
    FROM dbo.CTDDH ct
    INNER JOIN dbo.Vattu vt ON ct.MAVT = vt.MAVT
    WHERE ct.MasoDDH = @MasoDDH
    ORDER BY ct.MAVT ASC;
END;
GO

PRINT N'  [OK] Cập nhật Stored Procedure: sp_DatHang_GetById';
GO
