USE QLVT;
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_ThongKePhieuXuat', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_ThongKePhieuXuat;
GO

CREATE PROCEDURE dbo.sp_Report_ThongKePhieuXuat
    @Nam INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    IF @Nam IS NULL OR @Nam <= 0
        SET @Nam = YEAR(GETDATE());

    IF @Nam < 1753 OR @Nam > 9998
        THROW 50003, N'Năm thống kê không hợp lệ.', 1;

    DECLARE @TuNgay DATE = DATEFROMPARTS(@Nam, 1, 1);
    DECLARE @DenNgay DATE = DATEFROMPARTS(@Nam + 1, 1, 1);

    ;WITH Thang12 AS
    (
        SELECT 1 AS Thang UNION ALL SELECT 2 UNION ALL SELECT 3 UNION ALL
        SELECT 4 UNION ALL SELECT 5 UNION ALL SELECT 6 UNION ALL
        SELECT 7 UNION ALL SELECT 8 UNION ALL SELECT 9 UNION ALL
        SELECT 10 UNION ALL SELECT 11 UNION ALL SELECT 12
    ),
    DuLieuXuat AS
    (
        SELECT MONTH(px.NGAY) AS Thang,
               COUNT(DISTINCT px.MAPX) AS SoPhieuXuat,
               CAST(SUM(CAST(ct.SOLUONG AS DECIMAL(18, 4)) *
                        CAST(ct.DONGIA AS DECIMAL(18, 4))) AS DECIMAL(38, 2)) AS TongGiaTriXuat
        FROM dbo.PhieuXuat AS px
        INNER JOIN dbo.CTPX AS ct ON ct.MAPX = px.MAPX
        WHERE px.NGAY >= @TuNgay AND px.NGAY < @DenNgay
        GROUP BY MONTH(px.NGAY)
    )
    SELECT t.Thang,
           @Nam AS Nam,
           ISNULL(d.SoPhieuXuat, 0) AS SoPhieuXuat,
           ISNULL(d.TongGiaTriXuat, 0) AS TongGiaTriXuat
    FROM Thang12 AS t
    LEFT JOIN DuLieuXuat AS d ON d.Thang = t.Thang
    ORDER BY t.Thang;
END;
GO
PRINT N'Tao Stored Procedure sp_Report_ThongKePhieuXuat thanh cong!';
GO