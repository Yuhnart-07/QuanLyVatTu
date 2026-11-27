USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_GetById', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_GetById;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_GetById
    @MAPN NCHAR(8)
AS
BEGIN
    SET NOCOUNT ON;

    -- 1: Thông tin phiếu cha
    -- Quy tắc 2 (Khử phép kết): Vì @MAPN là khóa chính (tối đa 1 dòng),
    -- truy vấn riêng NhaCC và HoTenNV vào biến để loại bỏ 2 phép LEFT JOIN.
    DECLARE @Found BIT = 0;
    DECLARE @NGAY DATE = NULL;
    DECLARE @MasoDDH NCHAR(8) = NULL;
    DECLARE @MANV INT = NULL;
    DECLARE @NhaCC NVARCHAR(100) = NULL;
    DECLARE @HoTenNV NVARCHAR(55) = NULL;

    SELECT 
        @Found = 1,
        @NGAY = NGAY,
        @MasoDDH = MasoDDH,
        @MANV = MANV
    FROM dbo.PhieuNhap
    WHERE MAPN = @MAPN;

    IF @Found = 1
    BEGIN
        IF @MasoDDH IS NOT NULL
            SELECT @NhaCC = NhaCC FROM dbo.DatHang WHERE MasoDDH = @MasoDDH;

        IF @MANV IS NOT NULL
            SELECT @HoTenNV = RTRIM(HO) + ' ' + RTRIM(TEN) FROM dbo.Nhanvien WHERE MANV = @MANV;
    END;

    -- Luôn trả về Recordset 1 (0 dòng nếu không tìm thấy, 1 dòng nếu tìm thấy)
    SELECT 
        @MAPN AS MAPN,
        @NGAY AS NGAY,
        @MasoDDH AS MasoDDH,
        @NhaCC AS NhaCC,
        @MANV AS MANV,
        ISNULL(@HoTenNV, N'Chưa rõ') AS HoTenNV
    WHERE @Found = 1;

    -- 2: Danh sách dòng vật tư con
    -- Quy tắc 1: Chọn & chiếu CTPN theo @MAPN, chiếu Vattu trước khi kết
    ;WITH ChiTietCTE AS (
        SELECT MAPN, MAVT, SOLUONG, DONGIA
        FROM dbo.CTPN
        WHERE MAPN = @MAPN
    ),
    VatTuCTE AS (
        SELECT MAVT, TENVT, DVT
        FROM dbo.Vattu
    )
    SELECT 
        ct.MAPN,
        ct.MAVT,
        vt.TENVT,
        vt.DVT,
        ct.SOLUONG,
        ct.DONGIA,
        (ct.SOLUONG * ct.DONGIA) AS THANHTIEN
    FROM ChiTietCTE ct
    INNER JOIN VatTuCTE vt ON ct.MAVT = vt.MAVT
    ORDER BY ct.MAVT ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_GetById';
GO
