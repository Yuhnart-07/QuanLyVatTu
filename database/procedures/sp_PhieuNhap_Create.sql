<<<<<<< HEAD
=======
-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_PhieuNhap_Create.sql
-- Mô tả: Lập phiếu nhập kho Master-Detail (RULE 01 & RULE 02 & RULE 03)
--         Sử dụng OPENJSON(@ChiTietJSON) và Transaction nguyên tử.
--         Kiểm soát: Số lượng nhập <= Số lượng đặt còn lại của đơn hàng.
--         (Tồn kho Vattu.Soluongton được cập nhật tại Đơn đặt hàng theo Hướng 2, không cộng trùng ở Phiếu nhập)
-- Người phụ trách: Thành viên 2 (Nhập kho)
-- Tham chiếu: Rule.md mục 10, docs/01-SYSTEM_RULES.md, docs/03-BUSINESS_MODULES.md
-- ====================================================================================

>>>>>>> origin/Phuc
USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_Create', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_Create;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_Create
    @MAPN           NCHAR(8),
    @MasoDDH        NCHAR(8),
    @MANV           INT,
    @ChiTietJSON    NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;


    -- 1.1 Kiểm tra trùng mã phiếu nhập
    IF EXISTS (SELECT 1 FROM dbo.PhieuNhap WHERE MAPN = @MAPN)
    BEGIN
        THROW 50001, N'Mã phiếu nhập đã tồn tại trong hệ thống.', 1;
    END;

    -- 1.2 Kiểm tra đơn đặt hàng hợp lệ
    IF NOT EXISTS (SELECT 1 FROM dbo.DatHang WHERE MasoDDH = @MasoDDH)
    BEGIN
        THROW 50001, N'Đơn đặt hàng căn cứ không tồn tại trong hệ thống.', 1;
    END;

    -- 1.3 Kiểm tra nhân viên hợp lệ
    IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WHERE MANV = @MANV)
    BEGIN
        THROW 50001, N'Nhân viên thực hiện không tồn tại trong hệ thống.', 1;
    END;

    -- 1.4 Đổ dữ liệu JSON vào Table Variable (Nhẹ, không tốn I/O ổ đĩa tempdb)
    DECLARE @ChiTietTable TABLE (
        mavt    NCHAR(4) NOT NULL,
        soluong INT      NOT NULL,
        dongia  FLOAT    NOT NULL
    );

    INSERT INTO @ChiTietTable (mavt, soluong, dongia)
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

    -- 1.5 Kiểm tra danh sách chi tiết có rỗng không
    IF NOT EXISTS (SELECT 1 FROM @ChiTietTable)
    BEGIN
        THROW 50001, N'Chi tiết phiếu nhập không được để trống.', 1;
    END;

    -- 1.6 Kiểm tra vật tư có thuộc đơn đặt hàng không (RULE_RECEIPT_002)
    IF EXISTS (
        SELECT 1 FROM @ChiTietTable t
        WHERE NOT EXISTS (
            SELECT 1 FROM dbo.CTDDH c 
            WHERE c.MasoDDH = @MasoDDH AND c.MAVT = t.mavt
        )
    )
    BEGIN
        THROW 50001, N'Có vật tư không nằm trong danh mục của đơn đặt hàng này.', 1;
    END;

    -- 1.7 KIỂM SOÁT HẠN MỨC SỐ LƯỢNG NHẬP 
    -- Quy tắc 1 & 5: Chọn/chiếu CTDDH và PhieuNhap (qua IX_PhieuNhap_MasoDDH) theo @MasoDDH trước khi kết
    -- Số lượng nhập mới <= Số lượng đặt - Tổng đã nhập qua các phiếu trước
    DECLARE @ViPhamMAVT NCHAR(4) = NULL;
    DECLARE @SLConLai INT = 0;
    DECLARE @SLYeuCau INT = 0;

    ;WITH ChiTietDonHangCTE AS (
        SELECT MAVT, SOLUONG
        FROM dbo.CTDDH
        WHERE MasoDDH = @MasoDDH
    ),
    PhieuNhapTheoDonCTE AS (
        SELECT MAPN
        FROM dbo.PhieuNhap WITH (INDEX=IX_PhieuNhap_MasoDDH)
        WHERE MasoDDH = @MasoDDH
    ),
    DaNhapCTE AS (
        SELECT ctpn.MAVT, SUM(ctpn.SOLUONG) AS TongDaNhap
        FROM PhieuNhapTheoDonCTE pn
        INNER JOIN (
            SELECT MAPN, MAVT, SOLUONG
            FROM dbo.CTPN
        ) ctpn ON ctpn.MAPN = pn.MAPN
        GROUP BY ctpn.MAVT
    )
    SELECT TOP 1
        @ViPhamMAVT = t.mavt,
        @SLYeuCau = t.soluong,
        @SLConLai = (c.SOLUONG - ISNULL(dn.TongDaNhap, 0))
    FROM @ChiTietTable t
    INNER JOIN ChiTietDonHangCTE c ON c.MAVT = t.mavt
    LEFT JOIN DaNhapCTE dn ON dn.MAVT = t.mavt
    WHERE t.soluong > (c.SOLUONG - ISNULL(dn.TongDaNhap, 0));

    IF @ViPhamMAVT IS NOT NULL
    BEGIN
        DECLARE @ErrMsg NVARCHAR(250);
        SET @ErrMsg = N'Vật tư ' + RTRIM(@ViPhamMAVT) + N' yêu cầu nhập ' + CAST(@SLYeuCau AS NVARCHAR(10)) 
                      + N', nhưng số lượng còn lại chỉ là ' + CAST(@SLConLai AS NVARCHAR(10)) + N'.';
        THROW 50001, @ErrMsg, 1;
    END;
    BEGIN TRY
        BEGIN TRANSACTION;

        -- 2.1 Insert chứng từ Master PhieuNhap
        INSERT INTO dbo.PhieuNhap (MAPN, NGAY, MasoDDH, MANV)
        VALUES (@MAPN, GETDATE(), @MasoDDH, @MANV);

        -- 2.2 Insert danh sách chi tiết CTPN
        INSERT INTO dbo.CTPN (MAPN, MAVT, SOLUONG, DONGIA)
        SELECT @MAPN, mavt, soluong, dongia
        FROM @ChiTietTable;

<<<<<<< HEAD
        -- 2.3 Tự động CẬP NHẬT TĂNG TỒN KHO Vattu theo PK_Vattu (BR07)
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton + t.soluong
        FROM dbo.Vattu vt WITH (INDEX = PK_Vattu)
        INNER JOIN @ChiTietTable t ON vt.MAVT = t.mavt;
=======
        -- Lưu ý (Hướng 2): Tồn kho Vattu.Soluongton đã được cộng khi lập Đơn đặt hàng, không cộng trùng tại Phiếu nhập.
>>>>>>> origin/Phuc

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_Create';
GO
