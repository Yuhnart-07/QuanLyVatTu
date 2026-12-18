// =======================================================
// server/repositories/receiptRepository.js
// Gọi Stored Procedure cho Phiếu nhập hàng (Master-Detail)
// BẮT BUỘC TUÂN THỦ RULE 01:
//   Mảng details được ép thành JSON string và truyền qua @ChiTietJSON
// Tham chiếu: Rule.md mục 10 & Rule 01
// =======================================================

const { getPool, sql } = require('../config/database');

exports.getAll = async () => {
  const pool = await getPool();
  const result = await pool.request().execute('sp_PhieuNhap_GetAll');
  return result.recordset;
};

exports.search = async ({ q, nhaCC, manv, fromDate, toDate, page, pageSize, includeFilterOptions = true }) => {
  const pool = await getPool();
  const shouldIncludeOptions = includeFilterOptions !== false;
  const result = await pool.request()
    .input('TuKhoa', sql.NVarChar(50), q || null)
    .input('NhaCC', sql.NVarChar(100), nhaCC || null)
    .input('MANV', sql.Int, manv || null)
    .input('TuNgay', sql.Date, fromDate || null)
    .input('DenNgay', sql.Date, toDate || null)
    .input('PageIndex', sql.Int, page || 1)
    .input('PageSize', sql.Int, pageSize || 10)
    .input('IncludeFilterOptions', sql.Bit, shouldIncludeOptions ? 1 : 0)
    .execute('sp_PhieuNhap_Search');

  const items = result.recordsets[0] || [];
  const summaryRow = (result.recordsets[1] && result.recordsets[1][0]) || {
    TotalRecords: 0,
    TotalValue: 0,
    UniqueOrders: 0
  };

  let filterOptions = null;
  if (shouldIncludeOptions) {
    const suppliers = (result.recordsets[2] || []).map(r => r.NhaCC).filter(Boolean);
    const employees = result.recordsets[3] || [];
    filterOptions = { suppliers, employees };
  }

  return {
    items,
    summary: {
      totalRecords: Number(summaryRow.TotalRecords) || 0,
      totalValue: Number(summaryRow.TotalValue) || 0,
      uniqueOrders: Number(summaryRow.UniqueOrders) || 0
    },
    filterOptions
  };
};

exports.getById = async (mapn) => {
  const pool = await getPool();
  const result = await pool.request()
    .input('MAPN', sql.NChar(8), mapn)
    .execute('sp_PhieuNhap_GetById');

  const master = result.recordsets[0][0] || null;
  const details = result.recordsets[1] || [];

  return master ? { ...master, details } : null;
};

exports.create = async ({ mapn, masoDDH, manv, details }) => {
  const pool = await getPool();

  // BẮT BUỘC THEO RULE 01: Ép mảng detail thành JSON string
  const detailJson = JSON.stringify(details);

  await pool.request()
    .input('MAPN', sql.NChar(8), mapn)
    .input('MasoDDH', sql.NVarChar(8), masoDDH)
    .input('MANV', sql.Int, manv)
    .input('ChiTietJSON', sql.NVarChar(sql.MAX), detailJson)
    .execute('sp_PhieuNhap_Create');

  return { mapn, masoDDH, manv };
};

exports.delete = async (mapn) => {
  const pool = await getPool();
  await pool.request()
    .input('MAPN', sql.NChar(8), mapn)
    .execute('sp_PhieuNhap_Delete');
  return true;
};

exports.getOrderItems = async (masoDDH) => {
  const pool = await getPool();
  const result = await pool.request()
    .input('MasoDDH', sql.NChar(8), masoDDH)
    .execute('sp_PhieuNhap_GetOrderItems');
  return result.recordset;
};

exports.getAvailableOrders = async () => {
  const pool = await getPool();
  const result = await pool.request().execute('sp_PhieuNhap_GetAvailableOrders');
  return result.recordset;
};

