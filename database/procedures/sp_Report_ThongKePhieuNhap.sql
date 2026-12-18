USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_ThongKePhieuNhap', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_ThongKePhieuNhap;
GO

CREATE PROCEDURE dbo.sp_Report_ThongKePhieuNhap
    @Nam INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Nếu không truyền năm hoặc năm <= 0, mặc định lấy năm hiện tại
    IF @Nam IS NULL OR @Nam <= 0
        SET @Nam = YEAR(GETDATE());

    -- Chuẩn bị khoảng ngày đầu năm và cuối năm (SARGable Boundary)
    DECLARE @TuNgay DATE = DATEFROMPARTS(@Nam, 1, 1);
    DECLARE @DenNgay DATE = DATEFROMPARTS(@Nam, 12, 31);

    -- Bảng ảo 12 tháng bằng cú pháp VALUES 
    WITH Thang12CTE(Thang) AS (
        SELECT * FROM (VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12)) AS t(Thang)
    ),
    -- 1. Chọn trước: Lọc danh sách phiếu nhập trong năm chỉ định (Index Seek trên IX_PhieuNhap_NGAY)
    PhieuTrongNamCTE AS (
        SELECT 
            MAPN,
            MONTH(NGAY) AS Thang
        FROM dbo.PhieuNhap WITH (INDEX=IX_PhieuNhap_NGAY)
        WHERE NGAY >= @TuNgay AND NGAY <= @DenNgay
    ),
    -- 2. Chiếu CTPN & kết nối sau: Tính trị giá từng phiếu nhập từ danh sách phiếu đã lọc
    TienTungPhieuCTE AS (
        SELECT 
            pn.MAPN,
            pn.Thang,
            SUM(ct.SOLUONG * ct.DONGIA) AS TriGiaPhieu
        FROM PhieuTrongNamCTE pn
        INNER JOIN (
            SELECT MAPN, SOLUONG, DONGIA
            FROM dbo.CTPN
        ) ct ON pn.MAPN = ct.MAPN
        GROUP BY pn.MAPN, pn.Thang
    ),
    -- 3. Thống kê số phiếu và tổng tiền theo tháng (Không cần COUNT DISTINCT tốn kém)
    DuLieuThangCTE AS (
        SELECT 
            Thang,
            COUNT(MAPN) AS SoPhieu,
            SUM(TriGiaPhieu) AS TongTriGia
        FROM TienTungPhieuCTE
        GROUP BY Thang
    )
    SELECT 
        t.Thang,
        @Nam AS Nam,
        ISNULL(d.SoPhieu, 0) AS SoPhieuNhap,
        ISNULL(d.TongTriGia, 0) AS TongGiaTriNhap
    FROM Thang12CTE t
    LEFT JOIN DuLieuThangCTE d ON t.Thang = d.Thang
    ORDER BY t.Thang ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Report_ThongKePhieuNhap';
GO
