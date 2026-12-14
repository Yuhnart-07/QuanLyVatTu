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

        -- Xóa chi tiết trước. Nếu FK_PhieuNhap_DatHang chặn xóa đơn, hoàn tác cả hai bảng.
        DELETE ct
        FROM dbo.CTDDH ct WITH (INDEX = PK_CTDDH)
        WHERE ct.MasoDDH = @MasoDDH;

        DELETE d
        FROM dbo.DatHang d WITH (INDEX = PK_DatHang)
        WHERE d.MasoDDH = @MasoDDH;

        IF @@ROWCOUNT = 0
            THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;

        COMMIT TRANSACTION;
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
