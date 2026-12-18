USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuXuat_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuXuat_GetAll;
GO

CREATE PROCEDURE dbo.sp_PhieuXuat_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        px.MAPX,
        px.NGAY,
        px.HOTENKH,
        px.MANV,
        ISNULL(
            RTRIM(nv.HO) + N' ' + RTRIM(nv.TEN),
            N'Chưa rõ'
        ) AS HoTenNV,
        ISNULL(SUM(ct.SOLUONG * ct.DONGIA), 0) AS TongTien
    FROM dbo.PhieuXuat AS px
    LEFT JOIN dbo.Nhanvien AS nv
        ON px.MANV = nv.MANV
    LEFT JOIN dbo.CTPX AS ct
        ON px.MAPX = ct.MAPX
    GROUP BY
        px.MAPX,
        px.NGAY,
        px.HOTENKH,
        px.MANV,
        nv.HO,
        nv.TEN
    ORDER BY
        px.NGAY DESC,
        px.MAPX DESC;
END;
GO

PRINT N'Tao Stored Procedure sp_PhieuXuat_GetAll thanh cong!';
GO
