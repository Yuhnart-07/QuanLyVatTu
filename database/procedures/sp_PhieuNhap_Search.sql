USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_PhieuNhap_Search', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_PhieuNhap_Search;
GO

CREATE PROCEDURE dbo.sp_PhieuNhap_Search
    @SearchField    NVARCHAR(20)  = N'all',
    @TuKhoa         NVARCHAR(100) = NULL,
    @NhaCC          NVARCHAR(100) = NULL,
    @MANV           INT           = NULL,
    @TuNgay         DATE          = NULL,
    @DenNgay        DATE          = NULL,
    @PageIndex      INT           = 1,
    @PageSize       INT           = 10
AS
BEGIN
    SET NOCOUNT ON;

    -- Chuẩn hóa tham số phân trang & lọc
    IF @PageIndex IS NULL OR @PageIndex < 1 SET @PageIndex = 1;
    IF @PageSize IS NULL OR @PageSize < 1 SET @PageSize = 10;
    IF @PageSize > 100 SET @PageSize = 100;

    SET @SearchField = ISNULL(NULLIF(LTRIM(RTRIM(@SearchField)), N''), N'all');
    SET @TuKhoa = NULLIF(LTRIM(RTRIM(@TuKhoa)), N'');
    SET @NhaCC = NULLIF(LTRIM(RTRIM(@NhaCC)), N'');

    -- Thoát ký tự wildcard LIKE để tìm chuỗi an toàn
    DECLARE @LikePattern NVARCHAR(220) = NULL;
    IF @TuKhoa IS NOT NULL
    BEGIN
        DECLARE @Escaped NVARCHAR(200) = @TuKhoa;
        SET @Escaped = REPLACE(@Escaped, N'\', N'\\');
        SET @Escaped = REPLACE(@Escaped, N'%', N'\%');
        SET @Escaped = REPLACE(@Escaped, N'_', N'\_');
        SET @Escaped = REPLACE(@Escaped, N'[', N'\[');
        SET @LikePattern = N'%' + @Escaped + N'%';
    END;

    -- Quy tắc 2 (Khử phép kết): Nếu lọc cố định 1 nhân viên (@MANV), truy vấn riêng HoTenNV 1 lần
    DECLARE @FixedHoTenNV NVARCHAR(55) = NULL;
    IF @MANV IS NOT NULL
    BEGIN
        SELECT @FixedHoTenNV = ISNULL(RTRIM(HO) + N' ' + RTRIM(TEN), N'Chưa rõ')
        FROM dbo.Nhanvien
        WHERE MANV = @MANV;
    END;

    -- Quy tắc 3: Gom kết quả đã lọc vào biến bảng để dùng chung cho Phân trang (RS1) & Tổng hợp (RS2)
    -- không lặp lại biểu thức điều kiện ở nhiều truy vấn
    DECLARE @FilteredPN TABLE (
        MAPN        NCHAR(8)      NOT NULL PRIMARY KEY,
        NGAY        DATE          NOT NULL,
        MasoDDH     NCHAR(8)      NULL,
        NhaCC       NVARCHAR(100) NULL,
        MANV        INT           NULL,
        HoTenNV     NVARCHAR(55)  NULL
    );

    -- Quy tắc 1 (Chọn/chiếu trước, kết sau) & Quy tắc 4 (AND: điều kiện lọc mạnh/rẻ đặt trước)
    ;WITH PhieuNhapBaseCTE AS (
        SELECT MAPN, NGAY, MasoDDH, MANV
        FROM dbo.PhieuNhap
        WHERE (@MANV IS NULL OR MANV = @MANV)
          AND (@TuNgay IS NULL OR NGAY >= @TuNgay)
          AND (@DenNgay IS NULL OR NGAY <= @DenNgay)
          AND (@SearchField <> N'MAPN' OR @LikePattern IS NULL OR MAPN COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\')
          AND (@SearchField <> N'MasoDDH' OR @LikePattern IS NULL OR MasoDDH COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\')
          AND (
              @SearchField <> N'NGAY'
              OR @LikePattern IS NULL
              OR CONVERT(NVARCHAR(10), NGAY, 103) LIKE @LikePattern ESCAPE N'\'
              OR CONVERT(NVARCHAR(10), NGAY, 23) LIKE @LikePattern ESCAPE N'\'
          )
    ),
    DatHangBaseCTE AS (
        SELECT MasoDDH, NhaCC
        FROM dbo.DatHang
        WHERE (@NhaCC IS NULL OR NhaCC = @NhaCC)
          AND (@SearchField <> N'NhaCC' OR @LikePattern IS NULL OR NhaCC COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\')
    ),
    NhanVienBaseCTE AS (
        SELECT MANV, ISNULL(RTRIM(HO) + N' ' + RTRIM(TEN), N'Chưa rõ') AS HoTenNV
        FROM dbo.Nhanvien
        WHERE @MANV IS NULL
    )
    INSERT INTO @FilteredPN (MAPN, NGAY, MasoDDH, NhaCC, MANV, HoTenNV)
    SELECT
        pn.MAPN,
        pn.NGAY,
        pn.MasoDDH,
        ddh.NhaCC,
        pn.MANV,
        CASE WHEN @MANV IS NOT NULL THEN ISNULL(@FixedHoTenNV, N'Chưa rõ') ELSE ISNULL(nv.HoTenNV, N'Chưa rõ') END
    FROM PhieuNhapBaseCTE pn
    INNER JOIN DatHangBaseCTE ddh ON pn.MasoDDH = ddh.MasoDDH
    LEFT JOIN NhanVienBaseCTE nv ON @MANV IS NULL AND pn.MANV = nv.MANV
    WHERE
        -- Lọc theo HoTenNV khi chọn SearchField = HoTenNV
        (
            @SearchField <> N'HoTenNV'
            OR @LikePattern IS NULL
            OR (CASE WHEN @MANV IS NOT NULL THEN ISNULL(@FixedHoTenNV, N'Chưa rõ') ELSE ISNULL(nv.HoTenNV, N'Chưa rõ') END) COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\'
            OR CAST(pn.MANV AS NVARCHAR(15)) LIKE @LikePattern ESCAPE N'\'
        )
        -- Quy tắc 4 (OR): khi tìm trên 'all', đặt điều kiện xác suất khớp cao hơn / nhẹ hơn trước
        AND (
            @SearchField <> N'all'
            OR @LikePattern IS NULL
            OR ddh.NhaCC COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\'
            OR pn.MAPN COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\'
            OR pn.MasoDDH COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\'
            OR (CASE WHEN @MANV IS NOT NULL THEN ISNULL(@FixedHoTenNV, N'Chưa rõ') ELSE ISNULL(nv.HoTenNV, N'Chưa rõ') END) COLLATE Latin1_General_100_CI_AI LIKE @LikePattern ESCAPE N'\'
            OR CONVERT(NVARCHAR(10), pn.NGAY, 103) LIKE @LikePattern ESCAPE N'\'
            OR CONVERT(NVARCHAR(10), pn.NGAY, 23) LIKE @LikePattern ESCAPE N'\'
        );

    -- Quy tắc 1: Chiếu và gom nhóm CTPN CHỈ trên các MAPN đã lọt qua bộ lọc (@FilteredPN)
    DECLARE @TongTienTheoPhieu TABLE (
        MAPN     NCHAR(8) NOT NULL PRIMARY KEY,
        TongTien FLOAT    NOT NULL
    );

    INSERT INTO @TongTienTheoPhieu (MAPN, TongTien)
    SELECT
        f.MAPN,
        ISNULL(SUM(ct.SOLUONG * ct.DONGIA), 0) AS TongTien
    FROM @FilteredPN f
    INNER JOIN (
        SELECT MAPN, SOLUONG, DONGIA
        FROM dbo.CTPN
    ) ct ON f.MAPN = ct.MAPN
    GROUP BY f.MAPN;

    -- Recordset 1: Danh sách phiếu nhập theo trang hiện tại
    SELECT
        f.MAPN,
        f.NGAY,
        f.MasoDDH,
        f.NhaCC,
        f.MANV,
        f.HoTenNV,
        ISNULL(tt.TongTien, 0) AS TongTien
    FROM @FilteredPN f
    LEFT JOIN @TongTienTheoPhieu tt ON f.MAPN = tt.MAPN
    ORDER BY f.NGAY DESC, f.MAPN DESC
    OFFSET (@PageIndex - 1) * @PageSize ROWS
    FETCH NEXT @PageSize ROWS ONLY;

    -- Recordset 2: Tổng hợp cho Phân trang & 3 thẻ Quick Metrics (theo đúng kết quả đã lọc)
    SELECT
        COUNT(1) AS TotalRecords,
        ISNULL(SUM(ISNULL(tt.TongTien, 0)), 0) AS TotalValue,
        COUNT(DISTINCT NULLIF(RTRIM(f.MasoDDH), N'')) AS UniqueOrders
    FROM @FilteredPN f
    LEFT JOIN @TongTienTheoPhieu tt ON f.MAPN = tt.MAPN;

    -- Recordset 3: Danh sách Nhà cung cấp có phát sinh phiếu nhập (phục vụ dropdown bộ lọc)
    SELECT DISTINCT d.NhaCC
    FROM (SELECT DISTINCT MasoDDH FROM dbo.PhieuNhap WHERE MasoDDH IS NOT NULL) pn
    INNER JOIN (SELECT MasoDDH, NhaCC FROM dbo.DatHang WHERE NhaCC IS NOT NULL) d
        ON pn.MasoDDH = d.MasoDDH
    ORDER BY d.NhaCC ASC;

    -- Recordset 4: Danh sách Nhân viên có phát sinh phiếu nhập (phục vụ dropdown bộ lọc)
    SELECT DISTINCT
        nv.MANV,
        ISNULL(RTRIM(nv.HO) + N' ' + RTRIM(nv.TEN), N'Chưa rõ') AS HoTenNV
    FROM (SELECT DISTINCT MANV FROM dbo.PhieuNhap WHERE MANV IS NOT NULL) pn
    INNER JOIN (SELECT MANV, HO, TEN FROM dbo.Nhanvien) nv
        ON pn.MANV = nv.MANV
    ORDER BY HoTenNV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_PhieuNhap_Search';
GO
