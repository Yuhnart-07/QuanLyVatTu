-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Report_DanhMucVatTu.sql
-- Mô tả: Báo cáo 2.2 - In danh mục vật tư sắp xếp tăng dần theo Tên vật tư
-- Tham chiếu: De.md Mục II.2.2, PhanTichNghiepVu.md UC08, Rule.md mục 9
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_Report_DanhMucVatTu', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Report_DanhMucVatTu;
GO

CREATE PROCEDURE dbo.sp_Report_DanhMucVatTu
AS
BEGIN
    SET NOCOUNT ON;

    SELECT
        RTRIM(LTRIM(ISNULL(vt.MAVT, N''))) AS MAVT,
        RTRIM(LTRIM(ISNULL(vt.TENVT, N''))) AS TENVT,
        RTRIM(LTRIM(ISNULL(vt.DVT, N''))) AS DVT,
        ISNULL(vt.Soluongton, 0) AS Soluongton
    FROM dbo.Vattu vt
    ORDER BY
        RTRIM(LTRIM(ISNULL(vt.TENVT, N''))) COLLATE Vietnamese_CI_AS ASC,
        RTRIM(LTRIM(ISNULL(vt.MAVT, N''))) COLLATE Vietnamese_CI_AS ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Report_DanhMucVatTu';
GO
