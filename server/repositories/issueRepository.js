// =======================================================
// Repository Phiếu xuất kho - gọi Stored Procedure.
// RULE 01: Toàn bộ details được gửi trong một JSON.
// =======================================================
const { getPool, sql } = require('../config/database');

exports.getAll = async () => {
  const pool = await getPool();
  const result = await pool.request().execute('sp_PhieuXuat_GetAll');
  return result.recordset || [];
};

exports.getById = async (mapx) => {
  const pool = await getPool();
  const result = await pool.request()
    .input('MAPX', sql.NChar(8), mapx)
    .execute('sp_PhieuXuat_GetById');

  const master = result.recordsets?.[0]?.[0] || null;
  const details = result.recordsets?.[1] || [];
  return master ? { ...master, details } : null;
};

// Tạo phiếu mới: MAPX và NGAY do SQL Server tự sinh.
exports.create = async ({ hotenkh, manv, details }) => {
  const pool = await getPool();
  const result = await pool.request()
    .input('HOTENKH', sql.NVarChar(100), hotenkh)
    .input('MANV', sql.Int, manv)
    .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify(details))
    .execute('sp_PhieuXuat_Create');

  const generatedMapx = result.recordset?.[0]?.MAPX?.trim();
  if (!generatedMapx) throw new Error('SQL Server không trả về mã phiếu xuất vừa tạo.');
  return { mapx: generatedMapx, hotenkh, manv };
};

// Khôi phục phiếu đã xóa: giữ nguyên mã và ngày, đồng thời cộng trừ tồn kho trong transaction.
exports.restore = async ({ mapx, ngay, hotenkh, manv, details }) => {
  const pool = await getPool();
  await pool.request()
    .input('MAPX', sql.NChar(8), mapx)
    .input('NGAY', sql.Date, ngay ? new Date(ngay) : null)
    .input('HOTENKH', sql.NVarChar(100), hotenkh)
    .input('MANV', sql.Int, manv)
    .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify(details))
    .execute('sp_PhieuXuat_Restore');
  return true;
};

exports.delete = async (mapx) => {
  const pool = await getPool();
  await pool.request()
    .input('MAPX', sql.NChar(8), mapx)
    .execute('sp_PhieuXuat_Delete');
  return true;
};

exports.update = async ({ mapx, hotenkh, manv, details }) => {
  const pool = await getPool();
  await pool.request().input('MAPX', sql.NChar(8), mapx).input('HOTENKH', sql.NVarChar(100), hotenkh)
    .input('MANV', sql.Int, manv).input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify(details))
    .execute('sp_PhieuXuat_Update');
  return true;
};
