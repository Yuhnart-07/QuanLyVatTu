-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_DatHang_Create.sql
-- Mô tả: Lập Đơn đặt hàng Master-Detail (RULE 01 & RULE 02 & RULE 03)
--        Sử dụng OPENJSON(@ChiTietJSON) và Transaction nguyên tử.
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

    -- Chuẩn hóa dữ liệu đầu vào
    SET @MasoDDH = UPPER(RTRIM(LTRIM(@MasoDDH)));
    SET @NhaCC = RTRIM(LTRIM(@NhaCC));
    IF @NGAY IS NULL
        SET @NGAY = CAST(GETDATE() AS DATE);

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Kiểm tra mã đơn đặt hàng
        IF @MasoDDH IS NULL OR LEN(@MasoDDH) = 0
        BEGIN
            THROW 50001, N'Mã số đơn đặt hàng không được để trống.', 1;
        END

        IF LEN(@MasoDDH) > 8
        BEGIN
            THROW 50001, N'Mã số đơn đặt hàng không được vượt quá 8 ký tự.', 1;
        END

        IF EXISTS (SELECT 1 FROM dbo.DatHang WHERE MasoDDH = @MasoDDH)
        BEGIN
            THROW 50001, N'Mã số đơn đặt hàng đã tồn tại trong hệ thống.', 1;
        END

        -- 2. Kiểm tra tên nhà cung cấp
        IF @NhaCC IS NULL OR LEN(@NhaCC) = 0
        BEGIN
            THROW 50001, N'Tên nhà cung cấp không được để trống.', 1;
        END

        -- 3. Kiểm tra nhân viên lập đơn
        IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WHERE MANV = @MANV)
        BEGIN
            THROW 50001, N'Nhân viên lập đơn không tồn tại trong hệ thống.', 1;
        END

        -- 4. Kiểm tra chuỗi JSON chi tiết
        IF @ChiTietJSON IS NULL OR ISJSON(@ChiTietJSON) = 0
        BEGIN
            THROW 50001, N'Dữ liệu chi tiết đơn đặt hàng không hợp lệ (sai định dạng JSON).', 1;
        END

        -- 5. Đổ dữ liệu JSON vào bảng tạm để kiểm tra
        CREATE TABLE #TempCTDDH (
            mavt    NCHAR(4) NOT NULL,
            soluong INT      NOT NULL,
            dongia  FLOAT    NOT NULL
        );

        INSERT INTO #TempCTDDH (mavt, soluong, dongia)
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

        -- Kiểm tra danh sách chi tiết có rỗng không
        IF NOT EXISTS (SELECT 1 FROM #TempCTDDH)
        BEGIN
            THROW 50001, N'Đơn đặt hàng phải có ít nhất 1 mặt hàng chi tiết.', 1;
        END

        -- 6. Kiểm tra không có vật tư bị trùng lặp trong cùng một đơn
        IF EXISTS (
            SELECT mavt 
            FROM #TempCTDDH 
            GROUP BY mavt 
            HAVING COUNT(*) > 1
        )
        BEGIN
            THROW 50001, N'Danh sách chi tiết có mặt hàng bị trùng lặp.', 1;
        END

        -- 7. Kiểm tra tất cả vật tư phải tồn tại trong bảng Vattu
        IF EXISTS (
            SELECT 1 FROM #TempCTDDH t
            WHERE NOT EXISTS (
                SELECT 1 FROM dbo.Vattu vt 
                WHERE vt.MAVT = t.mavt
            )
        )
        BEGIN
            THROW 50001, N'Có mặt hàng không tồn tại trong danh mục vật tư.', 1;
        END

        -- 8. Kiểm tra số lượng và đơn giá (BR03: SOLUONG > 0, DONGIA >= 0)
        IF EXISTS (SELECT 1 FROM #TempCTDDH WHERE soluong <= 0)
        BEGIN
            THROW 50001, N'Số lượng đặt phải là số nguyên lớn hơn 0.', 1;
        END

        IF EXISTS (SELECT 1 FROM #TempCTDDH WHERE dongia < 0)
        BEGIN
            THROW 50001, N'Đơn giá đặt không được âm.', 1;
        END

        -- 9. Ghi dữ liệu vào bảng Master DatHang
        INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV)
        VALUES (@MasoDDH, @NGAY, @NhaCC, @MANV);

        -- 10. Ghi dữ liệu vào bảng Details CTDDH
        INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
        SELECT @MasoDDH, mavt, soluong, dongia
        FROM #TempCTDDH;

        -- 11. Tự động tăng số lượng tồn kho Vattu khi lưu đơn đặt hàng
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton + t.soluong
        FROM dbo.Vattu vt
        INNER JOIN #TempCTDDH t ON vt.MAVT = t.mavt;

        COMMIT TRANSACTION;

        -- Trả về thông tin đơn hàng vừa tạo
        SELECT 
            d.MasoDDH,
            d.NGAY,
            d.NhaCC,
            d.MANV,
            (SELECT COUNT(1) FROM #TempCTDDH) AS SoMatHang,
            (SELECT ISNULL(SUM(soluong * dongia), 0) FROM #TempCTDDH) AS TongTien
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

PRINT N'  [OK] Tạo Stored Procedure: sp_DatHang_Create';
GO
