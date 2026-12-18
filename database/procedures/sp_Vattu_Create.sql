USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Vattu_Create', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Vattu_Create;
GO

CREATE PROCEDURE dbo.sp_Vattu_Create
    @MAVT       NCHAR(4),
    @TENVT      NVARCHAR(30),
    @DVT        NVARCHAR(15),
    @Soluongton INT = 0
AS
BEGIN
    SET NOCOUNT ON;

    -- Chuẩn hóa dữ liệu đầu vào
    SET @MAVT = UPPER(RTRIM(LTRIM(@MAVT)));
    SET @TENVT = RTRIM(LTRIM(@TENVT));
    SET @DVT = RTRIM(LTRIM(@DVT));

    -- 1. Kiểm tra trùng khóa chính (PK)
    IF EXISTS (SELECT 1 FROM dbo.Vattu WITH (INDEX=PK_Vattu) WHERE MAVT = @MAVT)
    BEGIN
        THROW 50001, N'Mã vật tư đã tồn tại trong hệ thống.', 1;
        RETURN;
    END

    -- 2. Kiểm tra tên vật tư phải duy nhất 
    IF EXISTS (SELECT 1 FROM dbo.Vattu WITH (INDEX=UQ_Vattu_TenVT) WHERE TENVT = @TENVT)
    BEGIN
        THROW 50001, N'Tên vật tư đã tồn tại trong hệ thống.', 1;
        RETURN;
    END

    -- 3. Thêm mới bản ghi vào bảng Vattu
    INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton)
    VALUES (@MAVT, @TENVT, @DVT, ISNULL(@Soluongton, 0));

    -- Trả về bản ghi vừa tạo trực tiếp từ biến 
    SELECT 
        RTRIM(@MAVT) AS MAVT,
        @TENVT AS TENVT,
        @DVT AS DVT,
        ISNULL(@Soluongton, 0) AS Soluongton,
        0 AS DA_PHAT_SINH_GIAO_DICH;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Vattu_Create';
GO
