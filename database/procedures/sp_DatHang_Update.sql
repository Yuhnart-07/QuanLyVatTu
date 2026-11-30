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

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Đọc NGAY, MANV theo PK_DatHang để khử SELECT cuối
        DECLARE @ExistingNgay DATE;
        DECLARE @MANV INT;

        SELECT
            @ExistingNgay = NGAY,
            @MANV = MANV
        FROM dbo.DatHang WITH (INDEX = PK_DatHang)
        WHERE MasoDDH = @MasoDDH;

        -- 2. Kiểm tra ràng buộc phiếu nhập: Đã có phiếu nhập thì CẤM SỬA
        IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WITH (INDEX = IX_PhieuNhap_MasoDDH) WHERE MasoDDH = @MasoDDH)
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
                mavt,
                soluong,
                dongia
            FROM OPENJSON(@ChiTietJSON)
            WITH (
                mavt    NCHAR(4) '$.mavt',
                soluong INT      '$.soluong',
                dongia  FLOAT    '$.dongia'
            );

            -- Thay thế chi tiết cũ bằng chi tiết mới theo PK_CTDDH;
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
