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
    FROM dbo.Vattu vt WITH (INDEX=IX_Vattu_TENVT)
    ORDER BY
        RTRIM(LTRIM(ISNULL(vt.TENVT, N''))) COLLATE Vietnamese_CI_AS ASC,
        RTRIM(LTRIM(ISNULL(vt.MAVT, N''))) COLLATE Vietnamese_CI_AS ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Report_DanhMucVatTu';
GO
