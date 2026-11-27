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

        -- 2. Kiểm tra nhân viên lập đơn tồn tại (dùng PK_Nhanvien)
        IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien) WHERE MANV = @MANV)
            THROW 50001, N'Nhân viên lập đơn không tồn tại trong hệ thống.', 1;

        -- 3. Parse JSON vào biến bảng @CTDDH (1 lần đọc OPENJSON, dùng @@ROWCOUNT check rỗng)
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

        IF @@ROWCOUNT = 0
            THROW 50001, N'Đơn đặt hàng phải có ít nhất 1 mặt hàng chi tiết.', 1;

        -- 4. Kiểm tra tất cả vật tư tồn tại trong bảng Vattu (dùng PK_Vattu)
        IF EXISTS (
            SELECT 1
            FROM @CTDDH t
            WHERE NOT EXISTS (
                SELECT 1
                FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
                WHERE vt.MAVT = t.mavt
            )
        )
            THROW 50001, N'Có mặt hàng không tồn tại trong danh mục vật tư.', 1;

        -- 5. Ghi Master DatHang & Details CTDDH
        INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV)
        VALUES (@MasoDDH, @NGAY, @NhaCC, @MANV);

        INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
        SELECT @MasoDDH, mavt, soluong, dongia
        FROM @CTDDH;

        -- 6. Tự động tăng số lượng tồn kho Vattu theo PK_Vattu
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton + t.soluong
        FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
        INNER JOIN @CTDDH t ON vt.MAVT = t.mavt;

        -- 7. Tổng hợp kết quả trả về từ @CTDDH (khử phép JOIN lại DatHang & 2 subquery)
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
