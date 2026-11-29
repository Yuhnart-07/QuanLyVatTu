-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Report_DanhSachNhanVien.sql
-- Mô tả: Báo cáo 2.1 - In danh sách nhân viên sắp xếp tăng dần theo Tên + Họ
-- Tham chiếu: De.md Mục II.2.1, PhanTichNghiepVu.md UC07, Rule.md mục 9
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_DanhSachNhanVien', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_DanhSachNhanVien;
GO

CREATE PROCEDURE dbo.sp_Report_DanhSachNhanVien
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        nv.MANV,
        RTRIM(LTRIM(ISNULL(nv.HO, N''))) AS HO,
        RTRIM(LTRIM(ISNULL(nv.TEN, N''))) AS TEN,
        nv.DIACHI,
        nv.NGAYSINH,
        nv.LUONG,
        nv.GHICHU
    FROM dbo.Nhanvien nv
    ORDER BY
        RTRIM(LTRIM(ISNULL(nv.TEN, N''))) COLLATE Vietnamese_CI_AS ASC,
        RTRIM(LTRIM(ISNULL(nv.HO, N''))) COLLATE Vietnamese_CI_AS ASC,
        nv.MANV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Report_DanhSachNhanVien';
GO
