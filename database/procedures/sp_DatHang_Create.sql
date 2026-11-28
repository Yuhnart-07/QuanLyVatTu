-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Create.sql
-- Mô tả: Lập Đơn đặt hàng Master-Detail (RULE 01 & RULE 02 & RULE 03)
--         Tối ưu: Lược bỏ validate định dạng trùng với orderValidator.js,
--         dùng biến bảng @CTDDH giảm số lần đọc, dùng Index Hint PK_*, khử subquery cuối.
-- Tham chiếu: De.md Mục II.1.3, Rule.md mục 10, PhanTichNghiepVu.md UC03, BR03
-- ====================================================================================

USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_DatHang_Create', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DatHang_Create;
GO

CREATE PROCEDURE dbo.sp_DatHang_Create
    @MasoDDH        NCHAR(8),
    @NGAY           DATE = NULL,
    @NhaCC          NVARCHAR(100),
    @MANV           INT,
    @ChiTietJSON    NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;

    SET @MasoDDH = UPPER(RTRIM(LTRIM(@MasoDDH)));
    SET @NhaCC = RTRIM(LTRIM(@NhaCC));
    IF @NGAY IS NULL
        SET @NGAY = CAST(GETDATE() AS DATE);

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra trùng khóa chính MasoDDH (dùng PK_DatHang)
        IF EXISTS (SELECT 1 FROM dbo.DatHang WITH (INDEX = PK_DatHang) WHERE MasoDDH = @MasoDDH)
            THROW 50001, N'Mã số đơn đặt hàng đã tồn tại trong hệ thống.', 1;

        -- 2. Parse JSON vào biến bảng @CTDDH (tính hợp lệ & không rỗng đã kiểm ở orderValidator.js;
        --    tính tồn tại MANV & MAVT được bảo vệ bởi FK_DatHang_NhanVien và FK_CTDDH_Vattu)
        DECLARE @CTDDH TABLE (
            mavt    NCHAR(4) NOT NULL PRIMARY KEY,
            soluong INT      NOT NULL,
            dongia  FLOAT    NOT NULL
        );

        INSERT INTO @CTDDH (mavt, soluong, dongia)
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

        -- 3. Ghi Master DatHang & Details CTDDH
        INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV)
        VALUES (@MasoDDH, @NGAY, @NhaCC, @MANV);

        INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
        SELECT @MasoDDH, mavt, soluong, dongia
        FROM @CTDDH;

        -- 4. Tổng hợp kết quả trả về từ @CTDDH (khử phép JOIN lại DatHang & 2 subquery)
        DECLARE @SoMatHang INT;
        DECLARE @TongTien FLOAT;

        SELECT
            @SoMatHang = COUNT(1),
            @TongTien = ISNULL(SUM(soluong * dongia), 0)
        FROM @CTDDH;

        COMMIT TRANSACTION;

        SELECT
            @MasoDDH   AS MasoDDH,
            @NGAY      AS NGAY,
            @NhaCC     AS NhaCC,
            @MANV      AS MANV,
            @SoMatHang AS SoMatHang,
            @TongTien  AS TongTien;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DatHang_Create';
GO
