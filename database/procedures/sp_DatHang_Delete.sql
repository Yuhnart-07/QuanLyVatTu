-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Delete.sql
-- Mô tả: Xóa đơn đặt hàng và toàn bộ chi tiết liên quan (có kiểm tra ràng buộc nhập kho).
--         Tối ưu: Đọc CTDDH đúng 1 lần vào biến bảng @OldCT theo PK_CTDDH,
--         dùng Index Hint PK_DatHang, PK_CTDDH, PK_Vattu.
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

        -- 3. Chọn/chiếu trước chi tiết cũ đúng 1 lần theo PK_CTDDH để check âm kho & hoàn tác tồn
        DECLARE @OldCT TABLE (
            MAVT    NCHAR(4) NOT NULL PRIMARY KEY,
            SOLUONG INT      NOT NULL
        );

        INSERT INTO @OldCT (MAVT, SOLUONG)
        SELECT MAVT, SOLUONG
        FROM dbo.CTDDH WITH (INDEX = PK_CTDDH)
        WHERE MasoDDH = @MasoDDH;

        -- 4. Kiểm tra an toàn tồn kho trước khi hoàn tác trừ tồn (dùng PK_Vattu)
        IF EXISTS (
            SELECT 1
            FROM @OldCT o
            INNER JOIN dbo.Vattu vt WITH (INDEX = PK_Vattu) ON vt.MAVT = o.MAVT
            WHERE vt.Soluongton < o.SOLUONG
        )
            THROW 50001, N'Không thể xóa đơn đặt hàng vì số lượng tồn kho hiện tại không đủ để hoàn tác.', 1;

        -- 5. Hoàn tác trừ số lượng tồn kho Vattu theo PK_Vattu
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton - o.SOLUONG
        FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
        INNER JOIN @OldCT o ON vt.MAVT = o.MAVT;

        -- 6. Xóa chi tiết (PK_CTDDH) và chứng từ cha (PK_DatHang)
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
