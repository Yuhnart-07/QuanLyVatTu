USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Login_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Login_GetAll;
GO

CREATE PROCEDURE dbo.sp_Login_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    -- Mỗi User chỉ lấy một Role, ưu tiên Admin khi có cả hai.
    ;WITH UserRoles AS (
        SELECT
            drm.member_principal_id,
            r.name,
            ROW_NUMBER() OVER (
                PARTITION BY drm.member_principal_id
                ORDER BY CASE WHEN r.name = N'Admin' THEN 1 ELSE 2 END
            ) AS rn
        FROM sys.database_role_members drm
        INNER JOIN sys.database_principals r
            ON r.principal_id = drm.role_principal_id
        WHERE r.type = 'R'
          AND r.name IN (N'Admin', N'Nhanvien')
    )
    SELECT
        nv.MANV,
        RTRIM(nv.HO) + N' ' + RTRIM(nv.TEN) AS HoTen,
        CASE WHEN sp.name IS NOT NULL THEN 1 ELSE 0 END AS HasLogin,
        sp.name AS Username,
        ur.name AS Role
    FROM dbo.Nhanvien nv WITH (INDEX = PK_Nhanvien)
    LEFT JOIN sys.database_principals dp
        ON dp.name = CAST(nv.MANV AS NVARCHAR(10))
       AND dp.type = 'S'
    LEFT JOIN sys.server_principals sp
        ON sp.sid = dp.sid
       AND sp.type = 'S'
    LEFT JOIN UserRoles ur
        ON ur.member_principal_id = dp.principal_id
       AND ur.rn = 1
    ORDER BY nv.MANV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Login_GetAll';
GO
