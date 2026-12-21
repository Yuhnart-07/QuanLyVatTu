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
        CAST(N'Không thể xóa do đã phát sinh trong ' + STUFF(
            (CASE WHEN EXISTS (
                SELECT 1 FROM dbo.CTDDH ct WITH (INDEX=IX_CTDDH_MAVT)
                WHERE ct.MAVT = vt.MAVT
            ) THEN N', đơn đặt hàng' ELSE N'' END) +
            (CASE WHEN EXISTS (
                SELECT 1 FROM dbo.CTPN ct WITH (INDEX=IX_CTPN_MAVT)
                WHERE ct.MAVT = vt.MAVT
            ) THEN N', phiếu nhập' ELSE N'' END) +
            (CASE WHEN EXISTS (
                SELECT 1 FROM dbo.CTPX ct WITH (INDEX=IX_CTPX_MAVT)
                WHERE ct.MAVT = vt.MAVT
            ) THEN N', phiếu xuất' ELSE N'' END),
            1, 2, N''
        ) AS NVARCHAR(73)) AS LY_DO_KHOA_XOA
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    ORDER BY vt.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_GetAll';
GO
