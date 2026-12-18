USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Update', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Update;
GO

CREATE PROCEDURE dbo.sp_Vattu_Update
    @MAVT       NCHAR(4),
    @TENVT      NVARCHAR(30),
    @DVT        NVARCHAR(15),
    @Soluongton INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    -- Chuẩn hóa dữ liệu đầu vào
    SET @MAVT = UPPER(RTRIM(LTRIM(@MAVT)));
    SET @TENVT = RTRIM(LTRIM(@TENVT));
    SET @DVT = RTRIM(LTRIM(@DVT));

    -- 1. Kiểm tra tên vật tư phải duy nhất 
    IF EXISTS (SELECT 1 FROM dbo.Vattu WITH (INDEX=UQ_Vattu_TenVT) WHERE TENVT = @TENVT AND MAVT <> @MAVT)
    BEGIN
        THROW 50001, N'Tên vật tư đã tồn tại trong hệ thống.', 1;
        RETURN;
    END

    -- 2. Thực thi cập nhật
    UPDATE vt
    SET 
        TENVT = @TENVT,
        DVT = @DVT,
        Soluongton = ISNULL(@Soluongton, vt.Soluongton)
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;

    -- Trả về dữ liệu sau cập nhật
    SELECT 
        RTRIM(vt.MAVT) AS MAVT,
        vt.TENVT,
        vt.DVT,
        vt.Soluongton,
        CASE 
            WHEN EXISTS (SELECT 1 FROM dbo.CTDDH ct WITH (INDEX=IX_CTDDH_MAVT) WHERE ct.MAVT = @MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPN  ct WITH (INDEX=IX_CTPN_MAVT)  WHERE ct.MAVT = @MAVT)
              OR EXISTS (SELECT 1 FROM dbo.CTPX  ct WITH (INDEX=IX_CTPX_MAVT)  WHERE ct.MAVT = @MAVT)
            THEN 1 
            ELSE 0 
        END AS DA_PHAT_SINH_GIAO_DICH
    FROM dbo.Vattu vt WITH (INDEX=PK_Vattu)
    WHERE vt.MAVT = @MAVT;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Update';
GO
