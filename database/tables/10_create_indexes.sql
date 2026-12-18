-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: 10_create_indexes.sql
-- Mô tả: Thiết lập bộ chỉ mục hiệu năng cao (Non-clustered Performance Indexes)
--         cho toàn bộ các bảng nghiệp vụ, đặc biệt là các cột Khóa ngoại và Cột lọc.
-- Mục tiêu:
--   1. Chuyển đổi toàn bộ Table Scan / Index Scan thành Index Seek tốc độ cao.
--   2. Áp dụng kỹ thuật Covering Index (INCLUDE) để loại bỏ Key Lookup.
--   3. Tối ưu triệt để cho các Stored Procedure của Thành viên 2 (Nhập kho & Báo biểu).
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

PRINT N'>>> Bắt đầu thiết lập bộ chỉ mục tối ưu hiệu năng (Performance Indexes)...';
GO

-- ====================================================================================
-- 1. CHỈ MỤC CHO BẢNG: PhieuNhap
-- ====================================================================================

-- 1.1 Index khóa ngoại MasoDDH: Tối ưu tìm kiếm và tính tổng đã nhập theo Đơn đặt hàng
-- Hỗ trợ: sp_PhieuNhap_GetOrderItems, sp_PhieuNhap_Create, sp_Report_DDHChuaHoanTat
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PhieuNhap_MasoDDH' AND object_id = OBJECT_ID(N'dbo.PhieuNhap'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_PhieuNhap_MasoDDH 
    ON dbo.PhieuNhap(MasoDDH) 
    INCLUDE (MAPN, NGAY, MANV);
    PRINT N'  [OK] Tạo Index: IX_PhieuNhap_MasoDDH (Covering Index)';
END
GO

-- 1.2 Index theo Ngày nhập: Tối ưu lọc báo cáo theo năm và sắp xếp danh sách phiếu
-- Hỗ trợ: sp_Report_ThongKePhieuNhap, sp_PhieuNhap_GetAll
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PhieuNhap_NGAY' AND object_id = OBJECT_ID(N'dbo.PhieuNhap'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_PhieuNhap_NGAY 
    ON dbo.PhieuNhap(NGAY DESC, MAPN DESC) 
    INCLUDE (MasoDDH, MANV);
    PRINT N'  [OK] Tạo Index: IX_PhieuNhap_NGAY (Sắp xếp và lọc khoảng ngày)';
END
GO

-- 1.3 Index khóa ngoại MANV: Tối ưu liên kết với bảng Nhanvien
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PhieuNhap_MANV' AND object_id = OBJECT_ID(N'dbo.PhieuNhap'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_PhieuNhap_MANV 
    ON dbo.PhieuNhap(MANV) 
    INCLUDE (MAPN, NGAY, MasoDDH);
    PRINT N'  [OK] Tạo Index: IX_PhieuNhap_MANV';
END
GO

-- ====================================================================================
-- 2. CHỈ MỤC CHO BẢNG: CTPN (Chi tiết phiếu nhập)
-- ====================================================================================

-- 2.1 Index theo MAVT: Tối ưu tra cứu số lượng nhập theo vật tư và kiểm tra tồn kho
-- Hỗ trợ: sp_PhieuNhap_Create, sp_PhieuNhap_Delete, sp_Report_DDHChuaHoanTat
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CTPN_MAVT' AND object_id = OBJECT_ID(N'dbo.CTPN'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_CTPN_MAVT 
    ON dbo.CTPN(MAVT) 
    INCLUDE (MAPN, SOLUONG, DONGIA);
    PRINT N'  [OK] Tạo Index: IX_CTPN_MAVT (Tra cứu ngược theo vật tư)';
END
GO

-- ====================================================================================
-- 3. CHỈ MỤC CHO BẢNG: DatHang (Đơn đặt hàng)
-- ====================================================================================

-- 3.1 Index theo Ngày đặt: Tối ưu sắp xếp danh sách đơn hàng và Báo cáo 2.3
-- Hỗ trợ: sp_Report_DDHChuaHoanTat, sp_DatHang_GetAll
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DatHang_NGAY' AND object_id = OBJECT_ID(N'dbo.DatHang'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_DatHang_NGAY 
    ON dbo.DatHang(NGAY DESC, MasoDDH ASC) 
    INCLUDE (NhaCC, MANV);
    PRINT N'  [OK] Tạo Index: IX_DatHang_NGAY';
END
GO

-- 3.2 Index khóa ngoại MANV: Tối ưu tìm kiếm đơn hàng theo nhân viên lập
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_DatHang_MANV' AND object_id = OBJECT_ID(N'dbo.DatHang'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_DatHang_MANV 
    ON dbo.DatHang(MANV) 
    INCLUDE (MasoDDH, NGAY, NhaCC);
    PRINT N'  [OK] Tạo Index: IX_DatHang_MANV';
END
GO

-- ====================================================================================
-- 4. CHỈ MỤC CHO BẢNG: CTDDH (Chi tiết đơn đặt hàng)
-- ====================================================================================

-- 4.1 Index theo MAVT: Tối ưu JOIN ngược từ vật tư sang chi tiết đơn đặt hàng
-- Hỗ trợ: sp_Report_DDHChuaHoanTat, sp_PhieuNhap_GetOrderItems
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CTDDH_MAVT' AND object_id = OBJECT_ID(N'dbo.CTDDH'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_CTDDH_MAVT 
    ON dbo.CTDDH(MAVT) 
    INCLUDE (MasoDDH, SOLUONG, DONGIA);
    PRINT N'  [OK] Tạo Index: IX_CTDDH_MAVT';
END
GO

-- ====================================================================================
-- 5. CHỈ MỤC CHO BẢNG: PhieuXuat & CTPX (Phiếu xuất hàng)
-- ====================================================================================

-- 5.1 Index theo Ngày xuất kho
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PhieuXuat_NGAY' AND object_id = OBJECT_ID(N'dbo.PhieuXuat'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_PhieuXuat_NGAY 
    ON dbo.PhieuXuat(NGAY DESC, MAPX DESC) 
    INCLUDE (HOTENKH, MANV);
    PRINT N'  [OK] Tạo Index: IX_PhieuXuat_NGAY';
END
GO

-- 5.2 Index khóa ngoại MANV trong PhieuXuat: Tối ưu kiểm tra chứng từ theo nhân viên
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_PhieuXuat_MANV' AND object_id = OBJECT_ID(N'dbo.PhieuXuat'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_PhieuXuat_MANV 
    ON dbo.PhieuXuat(MANV) 
    INCLUDE (MAPX, NGAY, HOTENKH);
    PRINT N'  [OK] Tạo Index: IX_PhieuXuat_MANV';
END
GO

-- 5.3 Index theo MAVT trong CTPX: Tối ưu tính toán tổng lượng xuất kho của từng vật tư
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_CTPX_MAVT' AND object_id = OBJECT_ID(N'dbo.CTPX'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_CTPX_MAVT 
    ON dbo.CTPX(MAVT) 
    INCLUDE (MAPX, SOLUONG, DONGIA);
    PRINT N'  [OK] Tạo Index: IX_CTPX_MAVT';
END
GO

-- ====================================================================================
-- 6. CHỈ MỤC CHO BẢNG: Nhanvien (Nhân viên)
-- ====================================================================================

-- 6.1 Covering Index theo Tên + Họ: Hỗ trợ Báo cáo 2.1 (sp_Report_DanhSachNhanVien)
-- Giữ nguyên cấu trúc cột gốc bảng Nhanvien; INCLUDE các cột hiển thị để tránh Key Lookup
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Nhanvien_TEN_HO' AND object_id = OBJECT_ID(N'dbo.Nhanvien'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Nhanvien_TEN_HO
    ON dbo.Nhanvien(TEN ASC, HO ASC, MANV ASC)
    INCLUDE (DIACHI, NGAYSINH, LUONG, GHICHU);
    PRINT N'  [OK] Tạo Index: IX_Nhanvien_TEN_HO (Covering Index)';
END
GO

-- ====================================================================================
-- 7. CHỈ MỤC CHO BẢNG: Vattu (Vật tư)
-- ====================================================================================

-- 7.1 Covering Index theo Tên vật tư: Hỗ trợ Báo cáo 2.2 (sp_Report_DanhMucVatTu)
-- Giữ nguyên cấu trúc cột gốc bảng Vattu; INCLUDE DVT & Soluongton để tránh Key Lookup
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IX_Vattu_TENVT' AND object_id = OBJECT_ID(N'dbo.Vattu'))
BEGIN
    CREATE NONCLUSTERED INDEX IX_Vattu_TENVT
    ON dbo.Vattu(TENVT ASC, MAVT ASC)
    INCLUDE (DVT, Soluongton);
    PRINT N'  [OK] Tạo Index: IX_Vattu_TENVT (Covering Index)';
END
GO

PRINT N'===========================================================';
PRINT N'>>> ĐÃ THIẾT LẬP BỘ CHỈ MỤC HIỆU NĂNG CAO THÀNH CÔNG! <<<';
PRINT N'===========================================================';
GO
