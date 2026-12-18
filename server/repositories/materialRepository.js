// =======================================================
// server/repositories/materialRepository.js
// Gọi Stored Procedure cho danh mục Vật tư
// 100% thông qua Stored Procedure theo Rule.md mục 9
// =======================================================

const { getPool, sql } = require('../config/database');

exports.getAll = async () => {
  const pool = await getPool();
  const result = await pool.request().execute('sp_Vattu_GetAll');
  return result.recordset;
};

exports.getById = async (mavt) => {
  const pool = await getPool();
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

  const result = await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .input('TENVT', sql.NVarChar(30), cleanTenvt)
    .input('DVT', sql.NVarChar(15), cleanDvt)
    .input('Soluongton', sql.Int, sl)
    .execute('sp_Vattu_Create');

  return result.recordset[0] || { mavt: cleanMavt, tenvt: cleanTenvt, dvt: cleanDvt, soluongton: sl };
};

exports.update = async (mavt, { tenvt, dvt, soluongton }) => {
  const pool = await getPool();
  const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
  const cleanTenvt = tenvt ? tenvt.trim() : '';
  const cleanDvt = dvt ? dvt.trim() : '';
  const sl = (soluongton !== undefined && soluongton !== null && soluongton !== '') 
    ? parseInt(soluongton, 10) 
    : null;

  const result = await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .input('TENVT', sql.NVarChar(30), cleanTenvt)
    .input('DVT', sql.NVarChar(15), cleanDvt)
    .input('Soluongton', sql.Int, sl)
    .execute('sp_Vattu_Update');

  return result.recordset[0] || { mavt: cleanMavt, tenvt: cleanTenvt, dvt: cleanDvt, soluongton: sl };
};

exports.delete = async (mavt) => {
  const pool = await getPool();
  const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
  await pool.request()
    .input('MAVT', sql.NChar(4), cleanMavt)
    .execute('sp_Vattu_Delete');
  return true;
};
