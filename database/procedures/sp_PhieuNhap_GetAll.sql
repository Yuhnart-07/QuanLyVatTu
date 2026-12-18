USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_GetAll;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    -- Quy tắc 1: Chiếu trước các cột cần dùng và gom nhóm CTPN trước khi kết
    ;WITH PhieuNhapCTE AS (
        SELECT MAPN, NGAY, MasoDDH, MANV
        FROM dbo.PhieuNhap
    ),
    DatHangCTE AS (
        SELECT MasoDDH, NhaCC
        FROM dbo.DatHang
    ),
    NhanVienCTE AS (
        SELECT MANV, HO, TEN
        FROM dbo.Nhanvien
    ),
    TongTienCTE AS (
        SELECT MAPN, SUM(SOLUONG * DONGIA) AS TongTien
        FROM dbo.CTPN
        GROUP BY MAPN
    )
    SELECT 
        pn.MAPN, 
        pn.NGAY, 
        pn.MasoDDH, 
        ddh.NhaCC,
        pn.MANV,
        ISNULL(RTRIM(nv.HO) + ' ' + RTRIM(nv.TEN), N'Chưa rõ') AS HoTenNV,
        ISNULL(ct.TongTien, 0) AS TongTien
    FROM PhieuNhapCTE pn
    LEFT JOIN DatHangCTE ddh ON pn.MasoDDH = ddh.MasoDDH
    LEFT JOIN NhanVienCTE nv ON pn.MANV = nv.MANV
    LEFT JOIN TongTienCTE ct ON pn.MAPN = ct.MAPN
    ORDER BY pn.NGAY DESC, pn.MAPN DESC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_GetAll';
GO
