USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_DDHChuaHoanTat', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_DDHChuaHoanTat;
GO

CREATE PROCEDURE dbo.sp_Report_DDHChuaHoanTat
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Chọn & chiếu PhieuNhap trước, rồi tính tổng đã nhập theo từng (MasoDDH, MAVT)
    WITH PhieuNhapHopLeCTE AS (
        SELECT MAPN, MasoDDH
        FROM dbo.PhieuNhap
        WHERE MasoDDH IS NOT NULL
    ),
    DaNhapCTE AS (
        SELECT 
            pn.MasoDDH,
            ctpn.MAVT,
            SUM(ctpn.SOLUONG) AS TongDaNhap
        FROM PhieuNhapHopLeCTE pn
        INNER JOIN (
            SELECT MAPN, MAVT, SOLUONG
            FROM dbo.CTPN
        ) ctpn ON pn.MAPN = ctpn.MAPN
        GROUP BY pn.MasoDDH, ctpn.MAVT
    ),
    -- 2. Chọn trước (Lọc trước): Loại bỏ các dòng đã nhập đủ ngay từ đầu trên các cột khóa/số
    ChuaHoanTatCTE AS (
        SELECT 
            c.MasoDDH,
            c.MAVT,
            c.SOLUONG AS SoLuongDat,
            c.DONGIA AS DonGiaDat,
            ISNULL(dn.TongDaNhap, 0) AS SoLuongDaNhap,
            (c.SOLUONG - ISNULL(dn.TongDaNhap, 0)) AS SoLuongConLai,
            CASE 
                WHEN ISNULL(dn.TongDaNhap, 0) = 0 THEN N'Chưa nhập'
                ELSE N'Nhập một phần'
            END AS TrangThaiVatTu
        FROM (
            SELECT MasoDDH, MAVT, SOLUONG, DONGIA
            FROM dbo.CTDDH
        ) c
        LEFT JOIN DaNhapCTE dn ON c.MasoDDH = dn.MasoDDH AND c.MAVT = dn.MAVT
        WHERE c.SOLUONG > ISNULL(dn.TongDaNhap, 0)
    ),
    DatHangCTE AS (
        SELECT MasoDDH, NGAY, NhaCC, MANV
        FROM dbo.DatHang
    ),
    VatTuCTE AS (
        SELECT MAVT, TENVT, DVT
        FROM dbo.Vattu
    ),
    NhanVienCTE AS (
        SELECT MANV, HO, TEN
        FROM dbo.Nhanvien
    )
    -- 3. Kết nối sau & Chiếu sau: Chỉ JOIN các dòng còn thiếu với các cột cần dùng của bảng danh mục
    SELECT 
        d.MasoDDH,
        d.NGAY AS NgayDat,
        d.NhaCC,
        ISNULL(RTRIM(nv.HO) + ' ' + RTRIM(nv.TEN), N'Chưa rõ') AS NhanVienPhuTrach,
        cht.MAVT,
        vt.TENVT,
        vt.DVT,
        cht.SoLuongDat,
        cht.DonGiaDat,
        cht.SoLuongDaNhap,
        cht.SoLuongConLai,
        cht.TrangThaiVatTu
    FROM ChuaHoanTatCTE cht
    INNER JOIN DatHangCTE d ON cht.MasoDDH = d.MasoDDH
    INNER JOIN VatTuCTE vt ON cht.MAVT = vt.MAVT
    LEFT JOIN NhanVienCTE nv ON d.MANV = nv.MANV
    ORDER BY d.NGAY DESC, d.MasoDDH ASC, cht.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Report_DDHChuaHoanTat';
GO
