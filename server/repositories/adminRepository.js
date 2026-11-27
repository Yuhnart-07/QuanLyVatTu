// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/repositories/adminRepository.js
// Mô tả: Tầng truy xuất CSDL duy nhất cho Quản trị hệ thống (Mục 3.1 & 3.2).
//         100% gọi Stored Procedure qua Connection Pool chung của ứng dụng.
// Tham chiếu: Rule.md mục 9 & 12, Rule 04, De.md Mục II.3
// SP sử dụng: sp_Login_GetAll, sp_TaoLogin, sp_XoaLogin
// ====================================================================================

const sql = require('mssql');
const { getPool, config } = require('../config/database');
const path = require('path');

const DATABASE_NAME = config.database || 'QLVT';
const BACKUP_DIR = path.win32.normalize(
  process.env.DB_BACKUP_DIR ||
  'C:\\Program Files\\Microsoft SQL Server\\MSSQL15.SQLEXPRESS\\MSSQL\\Backup\\QLVT'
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
function masterConfig() {
  return { ...config, database: 'master', pool: { max: 2, min: 0, idleTimeoutMillis: 30000 } };
}
async function withMasterPool(work) {
  const pool = new sql.ConnectionPool(masterConfig());
  await pool.connect();
  try { return await work(pool); }
  finally { await pool.close(); }
}

/** Lịch sử lấy từ msdb, chỉ hiển thị các backup do module này tạo trong thư mục cấu hình. */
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

exports.backupDatabase = async () => {
  const pool = await getPool();
  const stamp = new Date();
  const pad = n => String(n).padStart(2, '0');
  const fileName = `QLVT_${stamp.getFullYear()}${pad(stamp.getMonth()+1)}${pad(stamp.getDate())}_${pad(stamp.getHours())}${pad(stamp.getMinutes())}${pad(stamp.getSeconds())}.bak`;
  const fullPath = path.win32.join(BACKUP_DIR, fileName);
  // BACKUP DATABASE không chạy bên trong transaction. Tên DB được quote như identifier,
  // đường dẫn được escape dấu nháy đơn trước khi đưa vào lệnh BACKUP.
  const db = quoteSqlIdentifier(DATABASE_NAME);
  const disk = fullPath.replace(/'/g, "''");
  await pool.request().query(`
    BACKUP DATABASE ${db}
    TO DISK = N'${disk}'
    WITH COPY_ONLY, INIT, CHECKSUM, STATS = 10;
  `);
  return { fileName, fullPath };
};

exports.restoreDatabase = async (fileName) => {
  const fullPath = assertSafeBackupFile(fileName);
  const db = quoteSqlIdentifier(DATABASE_NAME);
  const disk = fullPath.replace(/'/g, "''");

  return withMasterPool(async (pool) => {
    // Kiểm tra file backup trước khi ngắt các kết nối hiện tại.
    await pool.request().query(`
      RESTORE VERIFYONLY
      FROM DISK = N'${disk}'
      WITH CHECKSUM;
    `);

    // Cần master vì không thể restore database trong khi connection đang dùng chính DB đó.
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
      // Cố gắng đưa DB về MULTI_USER kể cả khi restore thất bại.
      try {
        await pool.request().query(`ALTER DATABASE ${db} SET MULTI_USER;`);
      } catch (e) {
        console.error('[Backup] Không thể chuyển DB về MULTI_USER:', e.message);
      }
    }
    return true;
  });
};
