// =======================================================
// server/repositories/materialRepository.js
// Gọi Stored Procedure cho danh mục Vật tư
// 100% thông qua Stored Procedure theo Rule.md mục 9
// =======================================================

const { getPool, sql } = require('../config/database');

async function runTransaction(work) {
  const pool = await getPool();
  const tx = pool.transaction();
  let rolledBack = false;
  tx.once('rollback', () => { rolledBack = true; });
  await tx.begin(sql.ISOLATION_LEVEL.REPEATABLE_READ);
  try {
    const result = await work(tx);
    await tx.commit();
    return result;
  } catch (error) {
    if (!rolledBack) {
      try {
        await tx.rollback();
      } catch (rollbackError) {
        if (!rolledBack) console.error('Không thể rollback giao dịch vật tư:', rollbackError);
      }
    }
    throw error;
  }
}

exports.withTransaction = async (work) => {
  try {
    return await runTransaction(work);
  } catch (error) {
    // SQL Server đã rollback giao dịch bị chọn làm nạn nhân deadlock.
    if (error.number !== 1205) throw error;
    return runTransaction(work);
  }
};

exports.getAll = async (tx) => {
  const pool = tx || await getPool();
  const result = await pool.request().execute('sp_Vattu_GetAll');
  return result.recordset;
};

exports.getById = async (mavt, tx) => {
  const pool = tx || await getPool();
  const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
  const result = await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .execute('sp_Vattu_GetById');
  return result.recordset[0] || null;
};

exports.create = async ({ mavt, tenvt, dvt, soluongton }) => {
  const pool = await getPool();
  const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
  const cleanTenvt = tenvt ? tenvt.trim() : '';
  const cleanDvt = dvt ? dvt.trim() : '';
  const sl = (soluongton !== undefined && soluongton !== null && soluongton !== '') 
    ? parseInt(soluongton, 10) 
    : 0;

  await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .input('TENVT', sql.NVarChar(30), cleanTenvt)
    .input('DVT', sql.NVarChar(15), cleanDvt)
    .input('Soluongton', sql.Int, sl)
    .execute('sp_Vattu_Create');

  return {
    MAVT: cleanMavt,
    TENVT: cleanTenvt,
    DVT: cleanDvt,
    Soluongton: sl,
    DA_PHAT_SINH_GIAO_DICH: 0
  };
};

exports.update = async (mavt, { tenvt, dvt, soluongton }, tx) => {
  const pool = tx || await getPool();
  const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
  const cleanTenvt = tenvt ? tenvt.trim() : '';
  const cleanDvt = dvt ? dvt.trim() : '';
  const sl = (soluongton !== undefined && soluongton !== null && soluongton !== '') 
    ? parseInt(soluongton, 10) 
    : null;

  await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .input('TENVT', sql.NVarChar(30), cleanTenvt)
    .input('DVT', sql.NVarChar(15), cleanDvt)
    .input('Soluongton', sql.Int, sl)
    .execute('sp_Vattu_Update');
};

exports.delete = async (mavt, tx) => {
  const pool = tx || await getPool();
  const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
  await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .execute('sp_Vattu_Delete');
  return true;
};
