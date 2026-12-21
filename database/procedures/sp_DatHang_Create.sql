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

        -- 1. Thêm đơn đặt hàng
        INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV)
        VALUES (@MasoDDH, @NGAY, @NhaCC, @MANV);

        -- 2. Ghi trực tiếp các dòng chi tiết từ JSON
        INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
        SELECT @MasoDDH, mavt, soluong, dongia
        FROM OPENJSON(@ChiTietJSON)
        WITH (
            mavt    NCHAR(4) '$.mavt',
            soluong INT      '$.soluong',
            dongia  FLOAT    '$.dongia'
        );

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DatHang_Create';
GO
