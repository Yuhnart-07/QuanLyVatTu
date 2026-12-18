USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_GetOrderItems', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_GetOrderItems;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_GetOrderItems
    @MasoDDH NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;

    -- Kiểm tra đơn hàng có tồn tại không
    IF NOT EXISTS (SELECT 1 FROM dbo.DatHang WHERE MasoDDH = @MasoDDH)
    BEGIN
        THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;
    END;

    -- 1. Chọn trước: Lọc danh sách phiếu nhập của riêng đơn hàng này (Index Seek)
    ;WITH PhieuNhapTheoDonCTE AS (
        SELECT MAPN 
        FROM dbo.PhieuNhap WITH (INDEX=IX_PhieuNhap_MasoDDH)
        WHERE MasoDDH = @MasoDDH
    ),
    -- Tính tổng đã nhập của từng vật tư dựa trên các phiếu nhập đã chọn trước
    DaNhapCTE AS (
        SELECT 
            ctpn.MAVT,
            SUM(ctpn.SOLUONG) AS TongDaNhap
        FROM PhieuNhapTheoDonCTE pn
        INNER JOIN (
            SELECT MAPN, MAVT, SOLUONG
            FROM dbo.CTPN
        ) ctpn ON ctpn.MAPN = pn.MAPN
        GROUP BY ctpn.MAVT
    ),
    -- 2. Chọn trước: Chỉ chọn các dòng chi tiết của đơn đặt hàng này
    ChiTietDonHangCTE AS (
        SELECT 
            MasoDDH,
            MAVT,
            DONGIA AS DonGiaDat,
            SOLUONG AS SoLuongDat
        FROM dbo.CTDDH
        WHERE MasoDDH = @MasoDDH
    ),
    VatTuCTE AS (
        SELECT MAVT, TENVT, DVT
        FROM dbo.Vattu
    )
    -- 3. Kết nối sau & Chiếu sau: Chỉ lấy các vật tư còn số lượng cần nhập (ConLai > 0)
    SELECT 
        c.MasoDDH,
        c.MAVT,
        vt.TENVT,
        vt.DVT,
        c.DonGiaDat,
        c.SoLuongDat,
        ISNULL(dn.TongDaNhap, 0) AS DaNhap,
        (c.SoLuongDat - ISNULL(dn.TongDaNhap, 0)) AS ConLai
    FROM ChiTietDonHangCTE c
    INNER JOIN VatTuCTE vt ON c.MAVT = vt.MAVT
    LEFT JOIN DaNhapCTE dn ON c.MAVT = dn.MAVT
    WHERE (c.SoLuongDat - ISNULL(dn.TongDaNhap, 0)) > 0
    ORDER BY c.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_GetOrderItems';
GO
