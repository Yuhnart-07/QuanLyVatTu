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
        END AS DA_PHAT_SINH_GIAO_DICH,
        -- Cờ hiệu chi tiết từng loại chứng từ phát sinh
        CASE WHEN EXISTS (SELECT 1 FROM dbo.CTDDH ct WHERE ct.MAVT = vt.MAVT) THEN 1 ELSE 0 END AS CO_CTDDH,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPN ct WHERE ct.MAVT = vt.MAVT) THEN 1 ELSE 0 END AS CO_CTPN,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPX ct WHERE ct.MAVT = vt.MAVT) THEN 1 ELSE 0 END AS CO_CTPX,
        -- Lý do khóa xóa chi tiết hiển thị tooltip (BR11)
        CASE 
            WHEN NOT EXISTS (SELECT 1 FROM dbo.CTDDH WHERE MAVT = vt.MAVT)
             AND NOT EXISTS (SELECT 1 FROM dbo.CTPN WHERE MAVT = vt.MAVT)
             AND NOT EXISTS (SELECT 1 FROM dbo.CTPX WHERE MAVT = vt.MAVT)
            THEN NULL
            ELSE 
                N'Không thể xóa do đã phát sinh trong ' + 
                STUFF(
                    (CASE WHEN EXISTS (SELECT 1 FROM dbo.CTDDH WHERE MAVT = vt.MAVT) THEN N', đơn đặt hàng' ELSE N'' END) +
                    (CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPN WHERE MAVT = vt.MAVT) THEN N', phiếu nhập' ELSE N'' END) +
                    (CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPX WHERE MAVT = vt.MAVT) THEN N', phiếu xuất' ELSE N'' END),
                    1, 2, N''
                )
        END AS LY_DO_KHOA_XOA
    FROM dbo.Vattu vt
    ORDER BY vt.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_GetAll';
GO
