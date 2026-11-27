USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuXuat_GetById', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuXuat_GetById;
GO

CREATE PROCEDURE dbo.sp_PhieuXuat_GetById
    @MAPX NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;

    -- Recordset 1: Thong tin phieu xuat (Master)
    SELECT
        px.MAPX,
        px.NGAY,
        px.HOTENKH,
        px.MANV,
        ISNULL(
            RTRIM(nv.HO) + N' ' + RTRIM(nv.TEN),
            N'Chưa rõ'
        ) AS HoTenNV
    FROM dbo.PhieuXuat AS px
    LEFT JOIN dbo.Nhanvien AS nv
        ON px.MANV = nv.MANV
    WHERE px.MAPX = @MAPX;

    -- Recordset 2: Chi tiet phieu xuat (Details)
    SELECT
        ct.MAPX,
        ct.MAVT,
        vt.TENVT,
        vt.DVT,
        ct.SOLUONG,
        ct.DONGIA,
        ct.SOLUONG * ct.DONGIA AS THANHTIEN
    FROM dbo.CTPX AS ct
    INNER JOIN dbo.Vattu AS vt
        ON ct.MAVT = vt.MAVT
    WHERE ct.MAPX = @MAPX
    ORDER BY ct.MAVT ASC;
END;
GO

PRINT N'Tao Stored Procedure sp_PhieuXuat_GetById thanh cong!';
GO
