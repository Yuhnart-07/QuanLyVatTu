USE QLVT;
GO

IF OBJECT_ID('dbo.sp_NhanVien_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_NhanVien_GetAll;
GO

CREATE PROCEDURE dbo.sp_NhanVien_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    SELECT 
        nv.MANV, 
        nv.HO, 
        nv.TEN, 
        nv.DIACHI, 
        nv.NGAYSINH, 
        nv.LUONG, 
        nv.GHICHU,
        -- STUFF trả NULL nếu nhân viên chưa lập chứng từ.
        N'Không thể xóa do đã lập ' + STUFF(
            (CASE WHEN EXISTS (
                SELECT 1 FROM dbo.DatHang dh WITH (INDEX=IX_DatHang_MANV)
                WHERE dh.MANV = nv.MANV
            ) THEN N', đơn đặt hàng' ELSE N'' END) +
            (CASE WHEN EXISTS (
                SELECT 1 FROM dbo.PhieuNhap pn WITH (INDEX=IX_PhieuNhap_MANV)
                WHERE pn.MANV = nv.MANV
            ) THEN N', phiếu nhập' ELSE N'' END) +
            (CASE WHEN EXISTS (
                SELECT 1 FROM dbo.PhieuXuat px WITH (INDEX=IX_PhieuXuat_MANV)
                WHERE px.MANV = nv.MANV
            ) THEN N', phiếu xuất' ELSE N'' END),
            1, 2, N''
        ) AS LY_DO_KHOA_XOA
    FROM dbo.Nhanvien nv WITH (INDEX=PK_Nhanvien)
    ORDER BY nv.MANV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_GetAll';
GO
