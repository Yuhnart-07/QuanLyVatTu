-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Vattu_GetAll.sql
-- Mô tả: Lấy danh sách toàn bộ vật tư trong hệ thống (kèm cờ hiệu BR11)
-- Tham chiếu: De.md Mục II.1.2, Rule.md mục 9, BR11
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_GetAll;
GO

CREATE PROCEDURE dbo.sp_Vattu_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        RTRIM(vt.MAVT) AS MAVT,
        vt.TENVT,
        ISNULL(vt.DVT, N'') AS DVT,
        vt.Soluongton,
        -- Cờ hiệu BR11: 1 nếu vật tư đã phát sinh trong CTDDH, CTPN, hoặc CTPX; 0 nếu chưa
        CASE 
            WHEN EXISTS (SELECT 1 FROM dbo.CTDDH ct WHERE ct.MAVT = vt.MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPN ct WHERE ct.MAVT = vt.MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPX ct WHERE ct.MAVT = vt.MAVT)
            THEN 1 
            ELSE 0 
        END AS DA_PHAT_SINH_GIAO_DICH
    FROM dbo.Vattu vt
    ORDER BY vt.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_GetAll';
GO
