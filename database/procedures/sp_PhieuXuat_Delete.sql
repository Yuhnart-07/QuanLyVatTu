USE QLVT;
GO

SET ANSI_NULLS ON;
GO

SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuXuat_Delete', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuXuat_Delete;
GO

CREATE PROCEDURE dbo.sp_PhieuXuat_Delete
    @MAPX NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra mã phiếu xuất
        IF @MAPX IS NULL OR LTRIM(RTRIM(@MAPX)) = ''
        BEGIN
            THROW 50001, N'Mã phiếu xuất không hợp lệ.', 1;
        END;

        -- 2. Kiểm tra phiếu xuất có tồn tại không
        IF NOT EXISTS (
            SELECT 1
            FROM dbo.PhieuXuat WITH (UPDLOCK, HOLDLOCK)
            WHERE MAPX = @MAPX
        )
        BEGIN
            THROW 50002, N'Phiếu xuất không tồn tại.', 1;
        END;

        -- 3. Hoàn trả số lượng vật tư vào kho
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton + ct.SOLUONG
        FROM dbo.Vattu AS vt
        INNER JOIN dbo.CTPX AS ct
            ON vt.MAVT = ct.MAVT
        WHERE ct.MAPX = @MAPX;

        -- 4. Xóa chi tiết phiếu xuất
        DELETE FROM dbo.CTPX
        WHERE MAPX = @MAPX;

        -- 5. Xóa phiếu xuất
        DELETE FROM dbo.PhieuXuat
        WHERE MAPX = @MAPX;

        -- 6. Hoàn tất giao dịch
        COMMIT TRANSACTION;

        SELECT
            1 AS Success,
            N'Xóa phiếu xuất thành công và đã hoàn trả tồn kho.' AS Message;

    END TRY
    BEGIN CATCH

        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;

    END CATCH;
END;
GO

PRINT N'Tao Stored Procedure sp_PhieuXuat_Delete thanh cong!';
GO

