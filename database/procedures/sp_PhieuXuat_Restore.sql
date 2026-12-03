CREATE OR ALTER PROCEDURE dbo.sp_PhieuXuat_Restore
    @MAPX NCHAR(8),
    @NGAY DATE,
    @HOTENKH NVARCHAR(100),
    @MANV INT,
    @ChiTietJSON NVARCHAR(MAX)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        IF @MAPX IS NULL OR LTRIM(RTRIM(@MAPX)) = N''
            THROW 50101, N'Mã phiếu xuất cần khôi phục không hợp lệ.', 1;
        IF EXISTS (SELECT 1 FROM dbo.PhieuXuat WITH (UPDLOCK, HOLDLOCK) WHERE MAPX = @MAPX)
            THROW 50102, N'Mã phiếu xuất đã tồn tại, không thể khôi phục.', 1;
        IF @NGAY IS NULL SET @NGAY = CONVERT(DATE, GETDATE());
        IF @HOTENKH IS NULL OR LTRIM(RTRIM(@HOTENKH)) = N''
            THROW 50103, N'Họ tên khách hàng không hợp lệ.', 1;
        IF NOT EXISTS (SELECT 1 FROM dbo.Nhanvien WHERE MANV = @MANV)
            THROW 50104, N'Nhân viên lập phiếu không tồn tại.', 1;
        IF @ChiTietJSON IS NULL OR ISJSON(@ChiTietJSON) <> 1
            THROW 50105, N'Dữ liệu chi tiết không hợp lệ.', 1;

        CREATE TABLE #D (MAVT NCHAR(4) NOT NULL, SOLUONG INT NOT NULL, DONGIA FLOAT NOT NULL);
        INSERT INTO #D(MAVT, SOLUONG, DONGIA)
        SELECT MAVT, SOLUONG, DONGIA
        FROM OPENJSON(@ChiTietJSON)
        WITH (MAVT NCHAR(4) '$.mavt', SOLUONG INT '$.soluong', DONGIA FLOAT '$.dongia');
        IF NOT EXISTS (SELECT 1 FROM #D)
            THROW 50106, N'Phiếu xuất phải có ít nhất một dòng chi tiết.', 1;
        IF EXISTS (SELECT 1 FROM #D WHERE SOLUONG <= 0 OR DONGIA < 0)
            THROW 50107, N'Số lượng hoặc đơn giá không hợp lệ.', 1;
        IF EXISTS (SELECT MAVT FROM #D GROUP BY MAVT HAVING COUNT(*) > 1)
            THROW 50108, N'Vật tư bị trùng trong chi tiết.', 1;
        IF EXISTS (SELECT 1 FROM #D d LEFT JOIN dbo.Vattu v ON v.MAVT=d.MAVT WHERE v.MAVT IS NULL)
            THROW 50109, N'Vật tư không tồn tại.', 1;

        UPDATE v
        SET v.Soluongton = v.Soluongton - d.SOLUONG
        FROM dbo.Vattu v JOIN #D d ON d.MAVT=v.MAVT
        WHERE v.Soluongton >= d.SOLUONG;
        IF @@ROWCOUNT <> (SELECT COUNT(*) FROM #D)
            THROW 50110, N'Tồn kho hiện tại không đủ để khôi phục phiếu xuất.', 1;

        INSERT INTO dbo.PhieuXuat(MAPX, NGAY, HOTENKH, MANV)
        VALUES(@MAPX, @NGAY, LTRIM(RTRIM(@HOTENKH)), @MANV);
        INSERT INTO dbo.CTPX(MAPX, MAVT, SOLUONG, DONGIA)
        SELECT @MAPX, MAVT, SOLUONG, DONGIA FROM #D;
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO