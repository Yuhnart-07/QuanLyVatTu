-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_NhanVien_GetAll.sql
-- Mô tả: Lấy danh sách toàn bộ nhân viên trong hệ thống 
-- Tham chiếu: De.md Mục II.1.1, Rule.md mục 9, BR11
-- ====================================================================================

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
        -- Cờ hiệu BR11: 1 nếu nhân viên đã lập Đơn đặt hàng, Phiếu nhập hoặc Phiếu xuất; 0 nếu chưa
        CASE 
            WHEN EXISTS (SELECT 1 FROM dbo.DatHang dh WHERE dh.MANV = nv.MANV)
              OR EXISTS (SELECT 1 FROM dbo.PhieuNhap pn WHERE pn.MANV = nv.MANV)
              OR EXISTS (SELECT 1 FROM dbo.PhieuXuat px WHERE px.MANV = nv.MANV)
            THEN 1 
            ELSE 0 
        END AS DA_LAP_PHIEU,
        -- Cờ hiệu chi tiết từng loại chứng từ
        CASE WHEN EXISTS (SELECT 1 FROM dbo.DatHang dh WHERE dh.MANV = nv.MANV) THEN 1 ELSE 0 END AS CO_DATHANG,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.PhieuNhap pn WHERE pn.MANV = nv.MANV) THEN 1 ELSE 0 END AS CO_PHIEUNHAP,
        CASE WHEN EXISTS (SELECT 1 FROM dbo.PhieuXuat px WHERE px.MANV = nv.MANV) THEN 1 ELSE 0 END AS CO_PHIEUXUAT,
        -- Lý do khóa xóa chi tiết hiển thị tooltip (BR11)
        CASE 
            WHEN NOT EXISTS (SELECT 1 FROM dbo.DatHang WHERE MANV = nv.MANV)
             AND NOT EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MANV = nv.MANV)
             AND NOT EXISTS (SELECT 1 FROM dbo.PhieuXuat WHERE MANV = nv.MANV)
            THEN NULL
            ELSE 
                N'Không thể xóa do đã lập ' + 
                STUFF(
                    (CASE WHEN EXISTS (SELECT 1 FROM dbo.DatHang WHERE MANV = nv.MANV) THEN N', đơn đặt hàng' ELSE N'' END) +
                    (CASE WHEN EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MANV = nv.MANV) THEN N', phiếu nhập' ELSE N'' END) +
                    (CASE WHEN EXISTS (SELECT 1 FROM dbo.PhieuXuat WHERE MANV = nv.MANV) THEN N', phiếu xuất' ELSE N'' END),
                    1, 2, N''
                )
        END AS LY_DO_KHOA_XOA
    FROM dbo.Nhanvien nv 
    ORDER BY nv.MANV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_NhanVien_GetAll';
GO
