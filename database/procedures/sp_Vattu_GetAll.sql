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
        -- 1 nếu vật tư đã phát sinh trong CTDDH, CTPN, hoặc CTPX; 0 nếu chưa
        CASE 
            WHEN flags.CO_CTDDH = 1 OR flags.CO_CTPN = 1 OR flags.CO_CTPX = 1
            THEN 1 
            ELSE 0 
        END AS DA_PHAT_SINH_GIAO_DICH,
        -- Cờ hiệu chi tiết từng loại chứng từ phát sinh
        flags.CO_CTDDH,
        flags.CO_CTPN,
        flags.CO_CTPX,
        -- Lý do khóa xóa chi tiết hiển thị tooltip 
        CASE 
            WHEN flags.CO_CTDDH = 0 AND flags.CO_CTPN = 0 AND flags.CO_CTPX = 0
            THEN NULL
            ELSE 
                N'Không thể xóa do đã phát sinh trong ' + 
                STUFF(
                    (CASE WHEN flags.CO_CTDDH = 1 THEN N', đơn đặt hàng' ELSE N'' END) +
                    (CASE WHEN flags.CO_CTPN  = 1 THEN N', phiếu nhập'   ELSE N'' END) +
                    (CASE WHEN flags.CO_CTPX  = 1 THEN N', phiếu xuất'   ELSE N'' END),
                    1, 2, N''
                )
        END AS LY_DO_KHOA_XOA
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    CROSS APPLY (
        SELECT
            CASE WHEN EXISTS (SELECT 1 FROM dbo.CTDDH ct WITH (INDEX=IX_CTDDH_MAVT) WHERE ct.MAVT = vt.MAVT) THEN 1 ELSE 0 END AS CO_CTDDH,
            CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPN  ct WITH (INDEX=IX_CTPN_MAVT)  WHERE ct.MAVT = vt.MAVT) THEN 1 ELSE 0 END AS CO_CTPN,
            CASE WHEN EXISTS (SELECT 1 FROM dbo.CTPX  ct WITH (INDEX=IX_CTPX_MAVT)  WHERE ct.MAVT = vt.MAVT) THEN 1 ELSE 0 END AS CO_CTPX
    ) flags
    ORDER BY vt.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_GetAll';
GO
