-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Delete.sql
-- Mô tả: Xóa đơn đặt hàng và toàn bộ chi tiết liên quan (có kiểm tra ràng buộc nhập kho)
-- Tham chiếu: De.md Mục II.1.3, Rule.md mục 10, PhanTichNghiepVu.md BR11
-- Ràng buộc: Không được xóa đơn đặt hàng nếu đã phát sinh phiếu nhập kho trong PhieuNhap
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_DatHang_Delete', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DatHang_Delete;
GO

CREATE PROCEDURE dbo.sp_DatHang_Delete
    @MasoDDH NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;

    SET @MasoDDH = UPPER(RTRIM(LTRIM(@MasoDDH)));

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra tồn tại đơn đặt hàng
        IF NOT EXISTS (SELECT 1 FROM dbo.DatHang WHERE MasoDDH = @MasoDDH)
        BEGIN
            THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;
        END

        -- 2. Kiểm tra ràng buộc phiếu nhập (BR11): Đã có phiếu nhập thì CẤM XÓA
        IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MasoDDH = @MasoDDH)
        BEGIN
            THROW 50001, N'Không thể xóa đơn đặt hàng này vì đã phát sinh phiếu nhập kho.', 1;
        END

        -- 3. Kiểm tra an toàn tồn kho trước khi hoàn tác trừ tồn
        IF EXISTS (
            SELECT 1
            FROM dbo.CTDDH ct
            INNER JOIN dbo.Vattu vt ON ct.MAVT = vt.MAVT
            WHERE ct.MasoDDH = @MasoDDH AND vt.Soluongton < ct.SOLUONG
        )
        BEGIN
            THROW 50001, N'Không thể xóa đơn đặt hàng vì số lượng tồn kho hiện tại không đủ để hoàn tác.', 1;
        END

        -- 4. Hoàn tác trừ số lượng tồn kho Vattu
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton - ct.SOLUONG
        FROM dbo.Vattu vt
        INNER JOIN dbo.CTDDH ct ON vt.MAVT = ct.MAVT
        WHERE ct.MasoDDH = @MasoDDH;

        -- 5. Xóa các dòng chi tiết trong bảng con CTDDH
        DELETE FROM dbo.CTDDH 
        WHERE MasoDDH = @MasoDDH;

        -- 6. Xóa chứng từ cha trong bảng Master DatHang
        DELETE FROM dbo.DatHang 
        WHERE MasoDDH = @MasoDDH;

        COMMIT TRANSACTION;

        SELECT 1 AS Success;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DatHang_Delete';
GO
