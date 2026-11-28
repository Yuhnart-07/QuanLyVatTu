// =======================================================
// server/services/receiptService.js
// Nghiệp vụ Phiếu nhập hàng (Master-Detail)
// Tham chiếu: Rule 01, 02, 03 & Rule.md mục 8
// =======================================================

const receiptRepository = require('../repositories/receiptRepository');

exports.getAllReceipts = async () => {
  return await receiptRepository.getAll();
};

exports.searchReceipts = async (filters) => {
  const page = Math.max(1, Number(filters.page) || 1);
  const pageSize = [10, 20].includes(Number(filters.pageSize)) ? Number(filters.pageSize) : 10;

  const data = await receiptRepository.search({
    ...filters,
    page,
    pageSize
  });

  const totalRecords = data.summary.totalRecords;
  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  return {
    ...data,
    pagination: {
      page: Math.min(page, totalPages),
      pageSize,
      totalRecords,
      totalPages
    }
  };
};

exports.getReceiptById = async (mapn) => {
  const receipt = await receiptRepository.getById(mapn);
  if (!receipt) {
    const error = new Error('Không tìm thấy phiếu nhập.');
    error.status = 404;
    throw error;
  }
  return receipt;
};

exports.createReceipt = async ({ mapn, masoDDH, manv, details }) => {
  return await receiptRepository.create({ mapn, masoDDH, manv, details });
};

exports.deleteReceipt = async (mapn) => {
  return await receiptRepository.delete(mapn);
};

exports.getOrderItems = async (masoDDH) => {
  return await receiptRepository.getOrderItems(masoDDH);
};

exports.getAvailableOrders = async () => {
  return await receiptRepository.getAvailableOrders();
};

