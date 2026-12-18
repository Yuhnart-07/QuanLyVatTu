-- ====================================================================================
-- Báo cáo 2.4: Bảng kê chi tiết số lượng - trị giá hàng nhập / xuất theo từng tháng
-- Khoảng thời gian do người dùng chọn (bao gồm cả ngày bắt đầu và ngày kết thúc).
-- Nguồn dữ liệu: PhieuNhap/CTPN và PhieuXuat/CTPX.
-- ====================================================================================
USE QLVT;
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_ChiTietNhapXuat', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_ChiTietNhapXuat;
GO

CREATE PROCEDURE dbo.sp_Report_ChiTietNhapXuat
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;

    IF @TuNgay IS NULL OR @DenNgay IS NULL
        THROW 50001, N'Vui lòng cung cấp đầy đủ ngày bắt đầu và ngày kết thúc.', 1;

    IF @TuNgay > @DenNgay
        THROW 50002, N'Ngày bắt đầu không được lớn hơn ngày kết thúc.', 1;

    ;WITH GiaoDichNhap AS
    (
        SELECT N'NHẬP' AS LoaiGiaoDich,
               YEAR(pn.NGAY) AS Nam,
               MONTH(pn.NGAY) AS Thang,
               pn.NGAY AS Ngay,
               RTRIM(pn.MAPN) AS MaPhieu,
               RTRIM(vt.MAVT) AS MaVatTu,
               vt.TENVT AS TenVatTu,
               vt.DVT,
               ct.SOLUONG AS SoLuong,
               CAST(ct.DONGIA AS DECIMAL(18, 4)) AS DonGia,
               CAST(ct.SOLUONG * CAST(ct.DONGIA AS DECIMAL(18, 4)) AS DECIMAL(18, 2)) AS TriGia
        FROM dbo.PhieuNhap AS pn
        INNER JOIN dbo.CTPN AS ct ON ct.MAPN = pn.MAPN
        INNER JOIN dbo.Vattu AS vt ON vt.MAVT = ct.MAVT
        WHERE pn.NGAY >= @TuNgay AND pn.NGAY <= @DenNgay
    ),
    GiaoDichXuat AS
    (
        SELECT N'XUẤT' AS LoaiGiaoDich,
               YEAR(px.NGAY) AS Nam,
               MONTH(px.NGAY) AS Thang,
               px.NGAY AS Ngay,
               RTRIM(px.MAPX) AS MaPhieu,
               RTRIM(vt.MAVT) AS MaVatTu,
               vt.TENVT AS TenVatTu,
               vt.DVT,
               ct.SOLUONG AS SoLuong,
               CAST(ct.DONGIA AS DECIMAL(18, 4)) AS DonGia,
               CAST(ct.SOLUONG * CAST(ct.DONGIA AS DECIMAL(18, 4)) AS DECIMAL(18, 2)) AS TriGia
        FROM dbo.PhieuXuat AS px
        INNER JOIN dbo.CTPX AS ct ON ct.MAPX = px.MAPX
        INNER JOIN dbo.Vattu AS vt ON vt.MAVT = ct.MAVT
        WHERE px.NGAY >= @TuNgay AND px.NGAY <= @DenNgay
    ),
    TatCaGiaoDich AS
    (
        SELECT LoaiGiaoDich, Nam, Thang, Ngay, MaPhieu, MaVatTu,
               TenVatTu, DVT, SoLuong, DonGia, TriGia
        FROM GiaoDichNhap
        UNION ALL
        SELECT LoaiGiaoDich, Nam, Thang, Ngay, MaPhieu, MaVatTu,
               TenVatTu, DVT, SoLuong, DonGia, TriGia
        FROM GiaoDichXuat
    )
    SELECT LoaiGiaoDich, Nam, Thang, Ngay, MaPhieu, MaVatTu,
           TenVatTu, DVT, SoLuong, DonGia, TriGia
    FROM TatCaGiaoDich
    ORDER BY Nam, Thang, Ngay, LoaiGiaoDich, MaPhieu, MaVatTu;
END;
GO
PRINT N'Tao Stored Procedure sp_Report_ChiTietNhapXuat thanh cong!';
GO
