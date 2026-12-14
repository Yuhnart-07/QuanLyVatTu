// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/repositories/adminRepository.js
// Mô tả: Tầng truy xuất CSDL duy nhất cho Quản trị hệ thống (Mục 3.1 & 3.2).
//         100% gọi Stored Procedure qua Connection Pool chung của ứng dụng.
// Tham chiếu: Rule.md mục 9 & 12, Rule 04, De.md Mục II.3
// SP sử dụng: sp_Login_GetAll, sp_TaoLogin, sp_XoaLogin
// ====================================================================================

const path = require('path');
const env = require('../config/env');
const { getPool, sql } = require('../config/database');

const DATABASE_NAME = env.DB.NAME || 'QLVT';
const BACKUP_DIR = path.win32.normalize(
  process.env.DB_BACKUP_DIR ||
  'C:\\Program Files\\Microsoft SQL Server\\MSSQL16.MSSQLSERVER\\MSSQL\\Backup\\QLVT'
);

function quoteSqlIdentifier(value) {
  return `[${String(value).replace(/]/g, ']]')}]`;
}

function assertSafeBackupFile(fileName) {
  if (typeof fileName !== 'string' || !/^QLVT_\d{8}_\d{6}\.bak$/i.test(fileName)) {
    const err = new Error('Tên file backup không hợp lệ.');
    err.status = 400;
    throw err;
  }
  return path.win32.join(BACKUP_DIR, fileName);
}

async function withMasterPool(work) {
  const currentPool = await getPool();
  const masterPool = new sql.ConnectionPool({
    ...currentPool.config,
    database: 'master',
    pool: { max: 2, min: 0, idleTimeoutMillis: 30000 }
  });
  await masterPool.connect();
  try {
    return await work(masterPool);
  } finally {
    await masterPool.close();
  }
}

/**
 * Lấy danh sách toàn bộ nhân viên kèm trạng thái tài khoản Login trên SQL Server
 * Gọi Stored Procedure: sp_Login_GetAll
 * @returns {Promise<Array<{MANV: number, HoTen: string|null, HasLogin: 0|1, Username: string|null, Role: string|null}>>}
 */
exports.getAllLogins = async () => {
  const pool = await getPool();
  const result = await pool.request().execute('sp_Login_GetAll');
  return result.recordset;
};

/**
 * Tạo Login SQL Server, Database User (tên MANV) và gán Role 
 * Gọi Stored Procedure: sp_TaoLogin
 * @param {Object} param0 { manv, username, password, role }
 * @returns {Promise<boolean>}
 */
exports.createLogin = async ({ manv, username, password, role, adminManv, adminUsername, adminRole }) => {
  const pool = await getPool();
  await pool.request()
    .input('MANV', sql.Int, manv)
    .input('LoginName', sql.NVarChar(50), username)
    .input('Password', sql.NVarChar(100), password)
    .input('Role', sql.NVarChar(20), role)
    .input('AdminMANV', sql.Int, adminManv || null)
    .input('AdminUsername', sql.NVarChar(50), adminUsername || null)
    .input('AdminRole', sql.NVarChar(20), adminRole || 'Admin')
    .execute('sp_TaoLogin');
  return true;
};

/**
 * Xóa Server Login, thu hồi Role và Database User liên kết
 * Gọi Stored Procedure: sp_XoaLogin
 * @param {string} username - Tên đăng nhập SQL Server cần xóa
 * @returns {Promise<boolean>}
 */
exports.deleteLogin = async (username) => {
  const pool = await getPool();
  await pool.request()
    .input('LoginName', sql.NVarChar(50), username)
    .execute('sp_XoaLogin');
  return true;
};

/**
 * Quản trị viên (Admin) đặt lại mật khẩu cho nhân viên theo tên Login
 * Bắt buộc ghi nhận cả tài khoản được đổi và Mã NV của Admin thực hiện
 * Gọi Stored Procedure: sp_Admin_ResetPassword
 * @param {Object} param0 { targetUsername, newPassword, adminManv, adminUsername }
 * @returns {Promise<boolean>}
 */
exports.resetPassword = async ({ targetManv, targetUsername, newPassword, adminManv, adminUsername }) => {
  const pool = await getPool();
  await pool.request()
    .input('TargetMANV', sql.Int, targetManv)
    .input('TargetUsername', sql.NVarChar(50), targetUsername)
    .input('NewPassword', sql.NVarChar(100), newPassword)
    .input('AdminMANV', sql.Int, adminManv)
    .input('AdminUsername', sql.NVarChar(50), adminUsername)
    .execute('sp_Admin_ResetPassword');
  return true;
};

/**
 * Lấy lịch sử các bản sao lưu cơ sở dữ liệu từ msdb
 * @returns {Promise<Array>}
 */
exports.getBackupHistory = async () => {
  const pool = await getPool();
  const result = await pool.request()
    .input('DatabaseName', sql.NVarChar(128), DATABASE_NAME)
    .input('DirectoryPrefix', sql.NVarChar(4000), BACKUP_DIR.replace(/'/g, "''") + '\\%')
    .query(`
      SELECT
        bs.backup_set_id AS Position,
        mf.physical_device_name AS FilePath,
        RIGHT(mf.physical_device_name,
              CHARINDEX('\\', REVERSE(mf.physical_device_name)) - 1) AS FileName,
        bs.backup_start_date AS BackupDate,
        bs.backup_finish_date AS BackupFinishDate,
        CAST(bs.backup_size / 1048576.0 AS DECIMAL(18,2)) AS SizeMB,
        bs.type AS BackupType
      FROM msdb.dbo.backupset bs
      INNER JOIN msdb.dbo.backupmediafamily mf
        ON bs.media_set_id = mf.media_set_id
      WHERE bs.database_name = @DatabaseName
        AND bs.type = 'D'
        AND mf.physical_device_name LIKE @DirectoryPrefix
      ORDER BY bs.backup_finish_date DESC;
    `);
  return result.recordset;
};

/**
 * Thực hiện sao lưu cơ sở dữ liệu ra file .bak
 * @returns {Promise<{ fileName: string, fullPath: string }>}
 */
exports.backupDatabase = async () => {
  const pool = await getPool();
  const stamp = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fileName = `QLVT_${stamp.getFullYear()}${pad(stamp.getMonth() + 1)}${pad(stamp.getDate())}_${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}.bak`;
  const fullPath = path.win32.join(BACKUP_DIR, fileName);
  const db = quoteSqlIdentifier(DATABASE_NAME);
  const disk = fullPath.replace(/'/g, "''");

  await pool.request().query(`
    BACKUP DATABASE ${db}
    TO DISK = N'${disk}'
    WITH COPY_ONLY, INIT, CHECKSUM, STATS = 10;
  `);

  return { fileName, fullPath };
};

/**
 * Phục hồi cơ sở dữ liệu từ bản backup chỉ định
 * @param {string} fileName
 * @returns {Promise<boolean>}
 */
exports.restoreDatabase = async (fileName) => {
  const fullPath = assertSafeBackupFile(fileName);
  const db = quoteSqlIdentifier(DATABASE_NAME);
  const disk = fullPath.replace(/'/g, "''");

  return withMasterPool(async (pool) => {
    await pool.request().query(`
      RESTORE VERIFYONLY
      FROM DISK = N'${disk}'
      WITH CHECKSUM;
    `);

    await pool.request().query(`
      ALTER DATABASE ${db} SET SINGLE_USER WITH ROLLBACK IMMEDIATE;
    `);

    try {
      await pool.request().query(`
        RESTORE DATABASE ${db}
        FROM DISK = N'${disk}'
        WITH FILE = 1, REPLACE, CHECKSUM, STATS = 10;
      `);
    } finally {
      try {
        await pool.request().query(`ALTER DATABASE ${db} SET MULTI_USER;`);
      } catch (e) {
        console.error('[Backup] Không thể chuyển DB về MULTI_USER:', e.message);
      }
    }

    return true;
  });
};
