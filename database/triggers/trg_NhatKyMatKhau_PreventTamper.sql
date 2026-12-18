-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: database/triggers/trg_NhatKyMatKhau_PreventTamper.sql
-- Mô tả: Trigger bảo vệ tính toàn vẹn và bất biến (Immutability) của Hộp Đen Minh Bạch.
--         Chỉ cho phép INSERT; Chặn đứng mọi hành vi UPDATE hoặc DELETE từ bất kỳ ai.
-- ====================================================================================

USE QLVT;
GO

IF OBJECT_ID('dbo.trg_NhatKyMatKhau_PreventTamper', 'TR') IS NOT NULL
    DROP TRIGGER dbo.trg_NhatKyMatKhau_PreventTamper;
GO

CREATE TRIGGER dbo.trg_NhatKyMatKhau_PreventTamper
ON dbo.NhatKyMatKhau
FOR UPDATE, DELETE
AS
BEGIN
    SET NOCOUNT ON;
    ROLLBACK TRANSACTION;
    THROW 50001, N'Nhật ký biến động mật khẩu là dữ liệu bất biến (Append-Only), nghiêm cấm chỉnh sửa hoặc xóa bỏ!', 1;
END;
GO

PRINT N'  [OK] Tạo Trigger: trg_NhatKyMatKhau_PreventTamper';
GO
