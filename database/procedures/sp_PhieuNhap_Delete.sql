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

    -- 2. Kiểm tra an toàn tồn kho trước khi hoàn tác trừ tồn
    -- Quy tắc 1: Chọn & chiếu CTPN theo @MAPN, chiếu Vattu trước khi kết
    -- Nếu Soluongton hiện tại < SOLUONG đã nhập -> Hàng đã xuất đi, không được phép xóa!
    IF EXISTS (
        SELECT 1 
        FROM (
            SELECT MAVT, SOLUONG
            FROM dbo.CTPN
            WHERE MAPN = @MAPN
        ) ct
        INNER JOIN (
            SELECT MAVT, Soluongton
            FROM dbo.Vattu
        ) vt ON ct.MAVT = vt.MAVT
        WHERE vt.Soluongton < ct.SOLUONG
    )
    BEGIN
        THROW 50001, N'Không thể xóa phiếu nhập vì hàng đã được xuất kho (tồn kho hiện tại không đủ để hoàn tác).', 1;
    END;

    -- 3. Mở Transaction nguyên tử ngắn nhất cho các lệnh ghi
    BEGIN TRY
        BEGIN TRANSACTION;

        -- Hoàn tác trừ tồn kho (Quy tắc 1: lọc CTPN theo @MAPN trước khi kết)
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton - ct.SOLUONG
        FROM dbo.Vattu vt
        INNER JOIN (
            SELECT MAVT, SOLUONG
            FROM dbo.CTPN
            WHERE MAPN = @MAPN
        ) ct ON vt.MAVT = ct.MAVT;

<<<<<<< HEAD
        -- 2. Xóa chi tiết CTPN (không trừ tồn kho để tránh lệch tồn đang quản lý ở Đơn đặt hàng)
        DELETE FROM dbo.CTPN WHERE MAPN = @MAPN;

        -- 3. Xóa phiếu Master PhieuNhap
=======
        -- Xóa chi tiết CTPN
        DELETE FROM dbo.CTPN WHERE MAPN = @MAPN;

        -- Xóa phiếu Master PhieuNhap
>>>>>>> origin/Phuc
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
