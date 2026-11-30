USE QLVT;
GO

IF OBJECT_ID('dbo.sp_Login_GetAll', 'P') IS NOT NULL
    DROP PROCEDURE dbo.sp_Login_GetAll;
GO

CREATE PROCEDURE dbo.sp_Login_GetAll
AS
BEGIN
    SET NOCOUNT ON;

    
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
    ),
    AppRoles AS (
        SELECT principal_id, name
        FROM sys.database_principals
        WHERE name IN (N'Admin', N'Nhanvien')
          AND type = 'R'
    ),
    RoleMembers AS (
        SELECT role_principal_id, member_principal_id
        FROM sys.database_role_members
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
        SELECT TOP 1 r.name
        FROM RoleMembers drm
        INNER JOIN AppRoles r
            ON drm.role_principal_id = r.principal_id
        WHERE drm.member_principal_id = dp.principal_id
        ORDER BY CASE WHEN r.name = N'Admin' THEN 1 ELSE 2 END
    ) role_info
    ORDER BY nv.MANV ASC;
END;
GO

PRINT N'  [OK] Tạo Stored Procedure: sp_Login_GetAll';
GO
