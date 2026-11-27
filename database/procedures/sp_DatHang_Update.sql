-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Update.sql
-- Mô tả: Cập nhật thông tin đơn đặt hàng và chi tiết (Master-Detail).
--         Tối ưu: Lược bỏ validate định dạng trùng với orderValidator.js,
--         chọn/chiếu trước trên CTDDH (PK_CTDDH), dùng biến bảng & Index Hint PK_*.
-- Ràng buộc: Không được chỉnh sửa đơn đặt hàng nếu đã phát sinh phiếu nhập kho.
-- Tham chiếu: De.md Mục II.1.3, Rule.md mục 10
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_DatHang_Update', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DatHang_Update;
GO

CREATE PROCEDURE dbo.sp_DatHang_Update
    @MasoDDH        NCHAR(8),
    @NGAY           DATE = NULL,
    @NhaCC          NVARCHAR(100),
    @ChiTietJSON    NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    SET @MasoDDH = UPPER(RTRIM(LTRIM(@MasoDDH)));
    SET @NhaCC = RTRIM(LTRIM(@NhaCC));

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Đọc đơn đặt hàng theo PK_DatHang (vừa check tồn tại vừa lấy NGAY, MANV để khử SELECT cuối)
        DECLARE @Found BIT = 0;
        DECLARE @ExistingNgay DATE;
        DECLARE @MANV INT;

        SELECT
            @Found = 1,
            @ExistingNgay = NGAY,
            @MANV = MANV
        FROM dbo.DatHang WITH (INDEX = PK_DatHang)
        WHERE MasoDDH = @MasoDDH;

        IF @Found = 0
            THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;

        -- 2. Kiểm tra ràng buộc phiếu nhập: Đã có phiếu nhập thì CẤM SỬA
        IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MasoDDH = @MasoDDH)
            THROW 50001, N'Không thể chỉnh sửa đơn đặt hàng này vì đã phát sinh phiếu nhập kho.', 1;

        -- 3. Cập nhật bảng Master theo PK_DatHang
        DECLARE @FinalNgay DATE = ISNULL(@NGAY, @ExistingNgay);

        UPDATE d
        SET
            d.NGAY = @FinalNgay,
            d.NhaCC = @NhaCC
        FROM dbo.DatHang d WITH (INDEX = PK_DatHang)
        WHERE d.MasoDDH = @MasoDDH;

        -- 4. Nếu có truyền danh sách chi tiết mới
        IF @ChiTietJSON IS NOT NULL AND LEN(@ChiTietJSON) > 0
        BEGIN
            DECLARE @CTDDH_New TABLE (
                mavt    NCHAR(4) NOT NULL PRIMARY KEY,
                soluong INT      NOT NULL,
                dongia  FLOAT    NOT NULL
            );

            INSERT INTO @CTDDH_New (mavt, soluong, dongia)
            SELECT
                UPPER(RTRIM(LTRIM(mavt))),
                soluong,
                dongia
            FROM OPENJSON(@ChiTietJSON)
            WITH (
                mavt    NCHAR(4) '$.mavt',
                soluong INT      '$.soluong',
                dongia  FLOAT    '$.dongia'
            );

            IF @@ROWCOUNT = 0
                THROW 50001, N'Đơn đặt hàng phải có ít nhất 1 mặt hàng chi tiết.', 1;

            -- Kiểm tra vật tư tồn tại trong bảng Vattu theo PK_Vattu
            IF EXISTS (
                SELECT 1
                FROM @CTDDH_New t
                WHERE NOT EXISTS (
                    SELECT 1
                    FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
                    WHERE vt.MAVT = t.mavt
                )
            )
                THROW 50001, N'Có mặt hàng không tồn tại trong danh mục vật tư.', 1;

            -- Chọn/chiếu trước chi tiết cũ theo PK_CTDDH rồi tính chênh lệch tồn kho (Moi - Cu)
            DECLARE @StockDelta TABLE (
                MAVT  NCHAR(4) NOT NULL PRIMARY KEY,
                Delta INT      NOT NULL
            );

            INSERT INTO @StockDelta (MAVT, Delta)
            SELECT
                COALESCE(n.mavt, o.MAVT) AS MAVT,
                ISNULL(n.soluong, 0) - ISNULL(o.SOLUONG, 0) AS Delta
            FROM (
                SELECT MAVT, SOLUONG
                FROM dbo.CTDDH WITH (INDEX = PK_CTDDH)
                WHERE MasoDDH = @MasoDDH
            ) o
            FULL OUTER JOIN @CTDDH_New n ON o.MAVT = n.mavt
            WHERE ISNULL(n.soluong, 0) - ISNULL(o.SOLUONG, 0) <> 0;

            -- Kiểm tra chống âm kho theo PK_Vattu
            IF EXISTS (
                SELECT 1
                FROM @StockDelta d
                INNER JOIN dbo.Vattu vt WITH (INDEX = PK_Vattu) ON vt.MAVT = d.MAVT
                WHERE vt.Soluongton + d.Delta < 0
            )
                THROW 50001, N'Không thể cập nhật đơn đặt hàng vì số lượng tồn kho hiện tại không đủ để điều chỉnh giảm.', 1;

            UPDATE vt
            SET vt.Soluongton = vt.Soluongton + d.Delta
            FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
            INNER JOIN @StockDelta d ON vt.MAVT = d.MAVT;

            -- Thay thế chi tiết cũ bằng chi tiết mới theo PK_CTDDH
            DELETE ct
            FROM dbo.CTDDH ct WITH (INDEX = PK_CTDDH)
            WHERE ct.MasoDDH = @MasoDDH;

            INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
            SELECT @MasoDDH, mavt, soluong, dongia
            FROM @CTDDH_New;
        END

        COMMIT TRANSACTION;

        SELECT
            @MasoDDH   AS MasoDDH,
            @FinalNgay AS NGAY,
            @NhaCC     AS NhaCC,
            @MANV      AS MANV;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DatHang_Update';
GO
