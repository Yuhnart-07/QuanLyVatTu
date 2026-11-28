-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Delete.sql
-- Mô tả: Xóa đơn đặt hàng và toàn bộ chi tiết liên quan (có kiểm tra ràng buộc nhập kho).
--         Tối ưu: Dùng Index Hint PK_DatHang, PK_CTDDH (không tác động Vattu.Soluongton theo BR07).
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

        -- 1. Kiểm tra tồn tại đơn đặt hàng theo PK_DatHang
        IF NOT EXISTS (SELECT 1 FROM dbo.DatHang WITH (INDEX = PK_DatHang) WHERE MasoDDH = @MasoDDH)
            THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;

        -- 2. Kiểm tra ràng buộc phiếu nhập (BR11): Đã có phiếu nhập thì CẤM XÓA
        IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MasoDDH = @MasoDDH)
            THROW 50001, N'Không thể xóa đơn đặt hàng này vì đã phát sinh phiếu nhập kho.', 1;

        -- 3. Xóa chi tiết (PK_CTDDH) và chứng từ cha (PK_DatHang)
        DELETE ct
        FROM dbo.CTDDH ct WITH (INDEX = PK_CTDDH)
        WHERE ct.MasoDDH = @MasoDDH;

        DELETE d
        FROM dbo.DatHang d WITH (INDEX = PK_DatHang)
        WHERE d.MasoDDH = @MasoDDH;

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
