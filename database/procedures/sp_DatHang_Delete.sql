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

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra ràng buộc phiếu nhập: Đã có phiếu nhập thì CẤM XÓA
        IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WITH (INDEX = IX_PhieuNhap_MasoDDH) WHERE MasoDDH = @MasoDDH)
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
