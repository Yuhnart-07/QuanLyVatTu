-- =======================================================
-- Tạo phiếu xuất kho và chi tiết theo cơ chế Master-Detail.
-- MAPX được SQL Server tự sinh theo định dạng PX000001.
-- RULE 01: Nhận toàn bộ chi tiết qua JSON / OPENJSON.
-- RULE 02: Ghi phiếu, chi tiết và trừ tồn kho trong một transaction.
-- =======================================================
CREATE OR ALTER PROCEDURE dbo.sp_PhieuXuat_Create
    @HOTENKH NVARCHAR(100),
    @MANV INT,
    @ChiTietJSON NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @MAPX NCHAR(8);
    DECLARE @NextNumber INT;
    DECLARE @DetailCount INT;
    DECLARE @UpdatedCount INT;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF @HOTENKH IS NULL OR LTRIM(RTRIM(@HOTENKH)) = N''
            THROW 50001, N'Họ tên khách hàng không được để trống.', 1;

        IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WHERE MANV = @MANV)
            THROW 50002, N'Nhân viên lập phiếu không tồn tại.', 1;

        IF @ChiTietJSON IS NULL OR ISJSON(@ChiTietJSON) <> 1
            THROW 50003, N'Dữ liệu chi tiết phiếu xuất không phải JSON hợp lệ.', 1;

        CREATE TABLE #ChiTiet
        (
            MAVT NCHAR(4) NOT NULL,
            SOLUONG INT NULL,
            DONGIA FLOAT NULL
        );

        INSERT INTO #ChiTiet (MAVT, SOLUONG, DONGIA)
        SELECT MAVT, SOLUONG, DONGIA
        FROM OPENJSON(@ChiTietJSON)
        WITH
        (
            MAVT NCHAR(4) '$.mavt',
            SOLUONG INT '$.soluong',
            DONGIA FLOAT '$.dongia'
        );

        SELECT @DetailCount = COUNT(*) FROM #ChiTiet;

        IF @DetailCount = 0
            THROW 50004, N'Phiếu xuất phải có ít nhất một dòng chi tiết.', 1;

        IF EXISTS
        (
            SELECT 1
            FROM #ChiTiet
            WHERE MAVT IS NULL OR LTRIM(RTRIM(MAVT)) = N''
               OR SOLUONG IS NULL OR SOLUONG <= 0
               OR DONGIA IS NULL OR DONGIA < 0
        )
            THROW 50005, N'Mã vật tư, số lượng hoặc đơn giá trong chi tiết không hợp lệ.', 1;

        IF EXISTS
        (
            SELECT MAVT
            FROM #ChiTiet
            GROUP BY MAVT
            HAVING COUNT(*) > 1
        )
            THROW 50006, N'Một vật tư không được xuất lặp lại trong cùng một phiếu.', 1;

        IF EXISTS
        (
            SELECT 1
            FROM #ChiTiet ct
            LEFT JOIN dbo.Vattu vt ON vt.MAVT = ct.MAVT
            WHERE vt.MAVT IS NULL
        )
            THROW 50007, N'Có mã vật tư không tồn tại trong danh mục.', 1;

        -- Khóa bảng trong transaction để hai phiên lập phiếu không lấy cùng một mã.
        SELECT @NextNumber =
            ISNULL(MAX(TRY_CONVERT(INT, SUBSTRING(RTRIM(MAPX), 3, 6))), 0) + 1
        FROM dbo.PhieuXuat WITH (TABLOCKX, HOLDLOCK)
        WHERE RTRIM(MAPX) LIKE 'PX[0-9][0-9][0-9][0-9][0-9][0-9]';

        IF @NextNumber > 999999
            THROW 50008, N'Đã vượt quá giới hạn mã phiếu xuất PX999999.', 1;

        SET @MAPX = N'PX' + RIGHT('000000' + CONVERT(VARCHAR(6), @NextNumber), 6);

        -- Chỉ trừ tồn kho nếu đủ số lượng. UPDATE khóa các dòng vật tư liên quan.
        UPDATE vt
        SET vt.Soluongton = vt.Soluongton - ct.SOLUONG
        FROM dbo.Vattu AS vt
        INNER JOIN #ChiTiet AS ct ON ct.MAVT = vt.MAVT
        WHERE vt.Soluongton >= ct.SOLUONG;

        SET @UpdatedCount = @@ROWCOUNT;

        IF @UpdatedCount <> @DetailCount
            THROW 50009, N'Số lượng tồn kho không đủ cho một hoặc nhiều vật tư.', 1;

        INSERT INTO dbo.PhieuXuat (MAPX, NGAY, HOTENKH, MANV)
        VALUES (@MAPX, CONVERT(DATE, GETDATE()), LTRIM(RTRIM(@HOTENKH)), @MANV);

        INSERT INTO dbo.CTPX (MAPX, MAVT, SOLUONG, DONGIA)
        SELECT @MAPX, MAVT, SOLUONG, DONGIA
        FROM #ChiTiet;

        COMMIT TRANSACTION;

        SELECT RTRIM(@MAPX) AS MAPX;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO
