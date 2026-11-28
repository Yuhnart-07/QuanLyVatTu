<<<<<<< HEAD
=======
-- ====================================================================================
-- DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
-- File: sp_Login_GetAll.sql
-- Mô tả: Lấy danh sách toàn bộ nhân viên kèm trạng thái tài khoản Login SQL Server.
--         Tối ưu: Chọn/chiếu trước phép kết, dùng SARGable dp.name = CAST(nv.MANV AS NVARCHAR(10)).
-- Tham chiếu: De.md Mục II.3.1, Rule 04, PhanTichNghiepVu.md UC05
-- ====================================================================================

>>>>>>> origin/Phuc
USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Login_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Login_GetAll;
GO

CREATE PROCEDURE dbo.sp_Login_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    -- Chọn/chiếu trước trên từng nguồn dữ liệu trước khi thực hiện phép kết
    ;WITH NV_Proj AS (
        SELECT MANV, HO, TEN
        FROM dbo.Nhanvien WITH (INDEX = PK_Nhanvien)
    ),
    DBUsers AS (
        SELECT principal_id, name, sid
        FROM sys.database_principals
        WHERE type = 'S'
    ),
    SrvLogins AS (
        SELECT sid, name
        FROM sys.server_principals
        WHERE type = 'S'
    )
    SELECT
        nv.MANV,
        RTRIM(nv.HO) AS HO,
        RTRIM(nv.TEN) AS TEN,
        RTRIM(nv.HO) + N' ' + RTRIM(nv.TEN) AS HoTen,
        CASE
            WHEN sp.name IS NOT NULL THEN 1
            ELSE 0
        END AS HasLogin,
        sp.name AS Username,
        role_info.name AS Role
    FROM NV_Proj nv
    LEFT JOIN DBUsers dp
        ON dp.name = CAST(nv.MANV AS NVARCHAR(10))
    LEFT JOIN SrvLogins sp
        ON dp.sid = sp.sid
    OUTER APPLY (
        SELECT TOP 1 role_dp.name
        FROM sys.database_role_members drm
        INNER JOIN sys.database_principals role_dp
            ON drm.role_principal_id = role_dp.principal_id
        WHERE drm.member_principal_id = dp.principal_id
          AND role_dp.type = 'R'
          AND role_dp.name IN (N'Admin', N'Nhanvien')
        ORDER BY CASE WHEN role_dp.name = N'Admin' THEN 1 ELSE 2 END
    ) role_info
    ORDER BY nv.MANV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Login_GetAll';
GO
