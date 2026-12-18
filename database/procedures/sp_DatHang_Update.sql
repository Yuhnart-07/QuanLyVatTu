USE QLVT;
GO

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

IF OBJECT_ID('dbo.sp_DatHang_Update', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_DatHang_Update;
GO

CREATE PROCEDURE dbo.sp_DatHang_Update
    @MasoDDH        NCHAR(8),
    @NhaCC          NVARCHAR(100),
    @ChiTietJSON    NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- 1. Đơn đã phát sinh phiếu nhập không được phép sửa
        IF EXISTS (
            SELECT 1
            FROM dbo.PhieuNhap WITH (INDEX = IX_PhieuNhap_MasoDDH)
            WHERE MasoDDH = @MasoDDH
        )
            THROW 50001, N'Không thể chỉnh sửa đơn đặt hàng này vì đã phát sinh phiếu nhập kho.', 1;

        -- 2. Giữ nguyên ngày và nhân viên lập đơn
        UPDATE d
        SET d.NhaCC = @NhaCC
        FROM dbo.DatHang d WITH (INDEX = PK_DatHang)
        WHERE d.MasoDDH = @MasoDDH;

        IF @@ROWCOUNT = 0
            THROW 50001, N'Đơn đặt hàng không tồn tại trong hệ thống.', 1;

        -- 3. NULL giữ nguyên chi tiết. Danh sách thay thế phải có ít nhất một dòng.
        IF LEN(@ChiTietJSON) > 0
        BEGIN
            DELETE ct
            FROM dbo.CTDDH ct WITH (INDEX = PK_CTDDH)
            WHERE ct.MasoDDH = @MasoDDH;

            INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA)
            SELECT @MasoDDH, mavt, soluong, dongia
            FROM OPENJSON(@ChiTietJSON)
            WITH (
                mavt    NCHAR(4) '$.mavt',
                soluong INT      '$.soluong',
                dongia  FLOAT    '$.dongia'
            );

            IF @@ROWCOUNT = 0
                THROW 50001, N'Đơn đặt hàng phải có ít nhất một vật tư.', 1;
        END

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0
            ROLLBACK TRANSACTION;

        THROW;
    END CATCH
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_DatHang_Update';
GO
