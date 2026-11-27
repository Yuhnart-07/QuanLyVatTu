-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Update.sql
-- Mô tả: Cập nhật thông tin đơn đặt hàng và chi tiết (Master-Detail)
-- Ràng buộc: Không được chỉnh sửa đơn đặt hàng nếu đã phát sinh phiếu nhập kho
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

        -- 1. Kiểm tra tồn tại đơn đặt hàng
        IF NOT EXISTS (SELECT 1 FROM dbo.DatHang WHERE MasoDDH = @MasoDDH)
        BEGIN
            THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;
        END

        -- 2. Kiểm tra ràng buộc phiếu nhập: Đã có phiếu nhập thì CẤM SỬA
        IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MasoDDH = @MasoDDH)
        BEGIN
            THROW 50001, N'Không thể chỉnh sửa đơn đặt hàng này vì đã phát sinh phiếu nhập kho.', 1;
        END

        -- 3. Kiểm tra nhà cung cấp
        IF @NhaCC IS NULL OR LEN(@NhaCC) = 0
        BEGIN
            THROW 50001, N'Tên nhà cung cấp không được để trống.', 1;
        END

        -- 4. Cập nhật bảng Master
        UPDATE dbo.DatHang
        SET 
            NGAY = ISNULL(@NGAY, NGAY),
            NhaCC = @NhaCC
        WHERE MasoDDH = @MasoDDH;

        -- 5. Nếu có truyền danh sách chi tiết mới
        IF @ChiTietJSON IS NOT NULL AND LEN(@ChiTietJSON) > 0
        BEGIN
            IF ISJSON(@ChiTietJSON) = 0
            BEGIN
                THROW 50001, N'Dữ liệu chi tiết đơn đặt hàng không hợp lệ (sai định dạng JSON).', 1;
            END

            CREATE TABLE #TempCTDDH_Update (
                mavt    NCHAR(4) NOT NULL,
                soluong INT      NOT NULL,
                dongia  FLOAT    NOT NULL
            );

            INSERT INTO #TempCTDDH_Update (mavt, soluong, dongia)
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

            IF NOT EXISTS (SELECT 1 FROM #TempCTDDH_Update)
            BEGIN
                THROW 50001, N'Đơn đặt hàng phải có ít nhất 1 mặt hàng chi tiết.', 1;
            END

            IF EXISTS (
                SELECT mavt 
                FROM #TempCTDDH_Update 
                GROUP BY mavt 
                HAVING COUNT(*) > 1
            )
            BEGIN
                THROW 50001, N'Danh sách chi tiết có mặt hàng bị trùng lặp.', 1;
            END

            IF EXISTS (
                SELECT 1 FROM #TempCTDDH_Update t
                WHERE NOT EXISTS (
                    SELECT 1 FROM dbo.Vattu vt 
                    WHERE vt.MAVT = t.mavt
                )
            )
            BEGIN
                THROW 50001, N'Có mặt hàng không tồn tại trong danh mục vật tư.', 1;
            END

            IF EXISTS (SELECT 1 FROM #TempCTDDH_Update WHERE soluong <= 0)
            BEGIN
                THROW 50001, N'Số lượng đặt phải là số nguyên lớn hơn 0.', 1;
            END

            IF EXISTS (SELECT 1 FROM #TempCTDDH_Update WHERE dongia < 0)
            BEGIN
                THROW 50001, N'Đơn giá đặt không được âm.', 1;
            END

            -- Tính chênh lệch tồn kho (Moi - Cu) và kiểm tra chống âm kho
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
                FROM dbo.CTDDH
                WHERE MasoDDH = @MasoDDH
            ) o
            FULL OUTER JOIN #TempCTDDH_Update n ON o.MAVT = n.mavt
            WHERE ISNULL(n.soluong, 0) - ISNULL(o.SOLUONG, 0) <> 0;

            IF EXISTS (
                SELECT 1
                FROM @StockDelta d
                INNER JOIN dbo.Vattu vt ON vt.MAVT = d.MAVT
                WHERE vt.Soluongton + d.Delta < 0
            )
            BEGIN
                THROW 50001, N'Không thể cập nhật đơn đặt hàng vì số lượng tồn kho hiện tại không đủ để điều chỉnh giảm.', 1;
            END

            UPDATE vt
            SET vt.Soluongton = vt.Soluongton + d.Delta
            FROM dbo.Vattu vt
            INNER JOIN @StockDelta d ON vt.MAVT = d.MAVT;

            -- Thay thế chi tiết cũ bằng chi tiết mới
            DELETE FROM dbo.CTDDH WHERE MasoDDH = @MasoDDH;

            INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
            SELECT @MasoDDH, mavt, soluong, dongia
            FROM #TempCTDDH_Update;
        END

        COMMIT TRANSACTION;

        SELECT 
            d.MasoDDH,
            d.NGAY,
            d.NhaCC,
            d.MANV
        FROM dbo.DatHang d
        WHERE d.MasoDDH = @MasoDDH;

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
