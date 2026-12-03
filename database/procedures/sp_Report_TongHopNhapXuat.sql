USE QLVT;
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_TongHopNhapXuat', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_TongHopNhapXuat;
GO

CREATE PROCEDURE dbo.sp_Report_TongHopNhapXuat
    @TuNgay DATE,
    @DenNgay DATE
AS
BEGIN
    SET NOCOUNT ON;

    IF @TuNgay IS NULL OR @DenNgay IS NULL
        THROW 50004, N'Vui lòng cung cấp đầy đủ ngày bắt đầu và ngày kết thúc.', 1;

    IF @TuNgay > @DenNgay
        THROW 50005, N'Ngày bắt đầu không được lớn hơn ngày kết thúc.', 1;

    ;WITH DanhSachNgay AS
    (
        SELECT @TuNgay AS Ngay
        UNION ALL
        SELECT DATEADD(DAY, 1, Ngay)
        FROM DanhSachNgay
        WHERE Ngay < @DenNgay
    ),
    NhapTheoNgay AS
    (
        SELECT pn.NGAY AS Ngay,
               SUM(CAST(ct.SOLUONG AS DECIMAL(18, 4)) *
                   CAST(ct.DONGIA AS DECIMAL(18, 4))) AS TongNhap
        FROM dbo.PhieuNhap AS pn
        INNER JOIN dbo.CTPN AS ct ON ct.MAPN = pn.MAPN
        WHERE pn.NGAY >= @TuNgay AND pn.NGAY <= @DenNgay
        GROUP BY pn.NGAY
    ),
    XuatTheoNgay AS
    (
        SELECT px.NGAY AS Ngay,
               SUM(CAST(ct.SOLUONG AS DECIMAL(18, 4)) *
                   CAST(ct.DONGIA AS DECIMAL(18, 4))) AS TongXuat
        FROM dbo.PhieuXuat AS px
        INNER JOIN dbo.CTPX AS ct ON ct.MAPX = px.MAPX
        WHERE px.NGAY >= @TuNgay AND px.NGAY <= @DenNgay
        GROUP BY px.NGAY
    ),
    DuLieuNgay AS
    (
        SELECT d.Ngay,
               CAST(ISNULL(n.TongNhap, 0) AS DECIMAL(38, 2)) AS TongNhap,
               CAST(ISNULL(x.TongXuat, 0) AS DECIMAL(38, 2)) AS TongXuat
        FROM DanhSachNgay AS d
        LEFT JOIN NhapTheoNgay AS n ON n.Ngay = d.Ngay
        LEFT JOIN XuatTheoNgay AS x ON x.Ngay = d.Ngay
    ),
    TongCong AS
    (
        SELECT SUM(TongNhap) AS TongNhapKy,
               SUM(TongXuat) AS TongXuatKy
        FROM DuLieuNgay
    )
    SELECT d.Ngay,
           d.TongNhap,
           CAST(CASE WHEN ISNULL(t.TongNhapKy, 0) = 0 THEN 0
                     ELSE d.TongNhap * 100.0 / t.TongNhapKy END AS DECIMAL(9, 2)) AS TyLeNhap,
           d.TongXuat,
           CAST(CASE WHEN ISNULL(t.TongXuatKy, 0) = 0 THEN 0
                     ELSE d.TongXuat * 100.0 / t.TongXuatKy END AS DECIMAL(9, 2)) AS TyLeXuat
    FROM DuLieuNgay AS d
    CROSS JOIN TongCong AS t
    ORDER BY d.Ngay
    OPTION (MAXRECURSION 0);
END;
GO
PRINT N'Tao Stored Procedure sp_Report_TongHopNhapXuat thanh cong!';
GO