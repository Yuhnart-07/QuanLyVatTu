<<<<<<< HEAD
=======
-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_PhieuNhap_Delete.sql
-- Mô tả: Xóa phiếu nhập kho (RULE 02)
--         (Tồn kho Vattu.Soluongton được quản lý tại Đơn đặt hàng theo Hướng 2, không trừ trùng khi xóa Phiếu nhập)
-- Người phụ trách: Thành viên 2 (Nhập kho)
-- Tham chiếu: docs/03-BUSINESS_MODULES.md
-- ====================================================================================

>>>>>>> origin/Phuc
USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_Delete', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_Delete;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_Delete
    @MAPN NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;

    -- 1. Kiểm tra tồn tại phiếu nhập (ngoài Transaction)
    IF NOT EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MAPN = @MAPN)
    BEGIN
        THROW 50001, N'Phiếu nhập không tồn tại trong hệ thống.', 1;
    END;

    -- 2. Mở Transaction nguyên tử ngắn nhất cho các lệnh ghi
    BEGIN TRY
        BEGIN TRANSACTION;

<<<<<<< HEAD
        -- Hoàn tác trừ tồn kho (Quy tắc 1: lọc CTPN theo @MAPN trước khi kết)
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton - ct.SOLUONG
        FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
        INNER JOIN (
            SELECT MAVT, SOLUONG
            FROM dbo.CTPN
            WHERE MAPN = @MAPN
        ) ct ON vt.MAVT = ct.MAVT;

        -- Xóa chi tiết CTPN
=======
        -- Xóa chi tiết CTPN (không trừ tồn kho để tránh lệch tồn đang quản lý ở Đơn đặt hàng)
>>>>>>> origin/Phuc
        DELETE FROM dbo.CTPN WHERE MAPN = @MAPN;

        -- Xóa phiếu Master PhieuNhap
        DELETE FROM dbo.PhieuNhap WHERE MAPN = @MAPN;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_Delete';
GO
