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

    IF @NGAY IS NULL
        SET @NGAY = CAST(GETDATE() AS DATE);

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Parse JSON vào biến bảng @CTDDH 
        DECLARE @CTDDH TABLE (
            mavt    NCHAR(4) NOT NULL PRIMARY KEY,
            soluong INT      NOT NULL,
            dongia  FLOAT    NOT NULL
        );

        INSERT INTO @CTDDH (mavt, soluong, dongia)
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

        -- 3. Ghi Master DatHang & Details CTDDH
        INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV)
        VALUES (@MasoDDH, @NGAY, @NhaCC, @MANV);

        INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
        SELECT @MasoDDH, mavt, soluong, dongia
        FROM @CTDDH;

        -- 4. Tổng hợp kết quả trả về từ @CTDDH 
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
