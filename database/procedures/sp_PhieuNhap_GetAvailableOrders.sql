USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_GetAvailableOrders', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_GetAvailableOrders;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_GetAvailableOrders
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Chọn & chiếu PhieuNhap + CTPN theo từng cặp (MasoDDH, MAVT)
    ;WITH DaNhapCTE AS (
        SELECT
            pn.MasoDDH,
            ct.MAVT,
            SUM(ct.SOLUONG) AS TongDaNhap
        FROM dbo.PhieuNhap pn
        INNER JOIN dbo.CTPN ct ON pn.MAPN = ct.MAPN
        WHERE pn.MasoDDH IS NOT NULL
        GROUP BY pn.MasoDDH, ct.MAVT
    ),
    -- 2. Chỉ giữ các MasoDDH còn ít nhất 01 vật tư có số lượng còn lại > 0
    DonConThieuCTE AS (
        SELECT DISTINCT c.MasoDDH
        FROM dbo.CTDDH c
        LEFT JOIN DaNhapCTE dn ON c.MasoDDH = dn.MasoDDH AND c.MAVT = dn.MAVT
        WHERE (c.SOLUONG - ISNULL(dn.TongDaNhap, 0)) > 0
    )
    SELECT
        d.MasoDDH,
        d.NGAY,
        d.NhaCC,
        d.MANV
    FROM dbo.DatHang d
    INNER JOIN DonConThieuCTE dct ON d.MasoDDH = dct.MasoDDH
    ORDER BY d.NGAY DESC, d.MasoDDH DESC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_GetAvailableOrders';
GO
