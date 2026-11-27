// =======================================================
// server/services/receiptService.js
// Nghiệp vụ Phiếu nhập hàng (Master-Detail)
// Tham chiếu: Rule 01, 02, 03 & Rule.md mục 8
// =======================================================

const receiptRepository = require('../repositories/receiptRepository');

exports.getAllReceipts = async () => {
  return await receiptRepository.getAll();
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

exports.createReceipt = async ({ mapn, masoDDH, manv, details }, session = null) => {
  const result = await receiptRepository.create({ mapn, masoDDH, manv, details });
  if (session) session.receiptUndoAction = {
    action: 'CREATE', description: `Lập phiếu nhập ${mapn}`,
    data: { mapn }
  };
  return result;
};

exports.deleteReceipt = async (mapn, session = null) => {
  const old = await receiptRepository.getById(mapn);
  if (!old) { const e = new Error('Không tìm thấy phiếu nhập cần xóa.'); e.status = 404; throw e; }
  const snapshot = {
    mapn: (old.MAPN || mapn).trim(), masoDDH: old.MasoDDH,
    manv: old.MANV, ngay: old.NGAY,
    details: (old.details || []).map(d => ({ mavt: (d.MAVT || '').trim(), soluong: Number(d.SOLUONG), dongia: Number(d.DONGIA) }))
  };
  await receiptRepository.delete(mapn);
  if (session) session.receiptUndoAction = {
    action: 'DELETE', description: `Xóa phiếu nhập ${mapn}`, data: snapshot
  };
  return true;
};

exports.undoReceipt = async (session) => {
  const action = session?.receiptUndoAction;
  if (!action) { const e = new Error('Không có thao tác phiếu nhập nào để hoàn tác.'); e.status = 400; throw e; }
  if (action.action === 'CREATE') await receiptRepository.delete(action.data.mapn);
  else if (action.action === 'DELETE') await receiptRepository.create(action.data);
  else if (action.action === 'UPDATE') await receiptRepository.update(action.data.before);
  else { const e = new Error('Thao tác hoàn tác phiếu nhập không hợp lệ.'); e.status = 400; throw e; }
  session.receiptUndoAction = null;
  return { message: action.action === 'CREATE' ? `Đã hoàn tác việc lập phiếu nhập ${action.data.mapn}.` : action.action === 'DELETE' ? `Đã khôi phục phiếu nhập ${action.data.mapn}.` : `Đã khôi phục nội dung trước khi chỉnh sửa phiếu nhập ${action.data.before.mapn}.` };
};

exports.getUndoState = (session) => ({
  canUndo: !!session?.receiptUndoAction,
  lastAction: session?.receiptUndoAction ? { action: session.receiptUndoAction.action, description: session.receiptUndoAction.description } : null
});

exports.getOrderItems = async (masoDDH) => {
  return await receiptRepository.getOrderItems(masoDDH);
};


exports.updateReceipt = async ({ mapn, masoDDH, manv, details }, session = null) => {
  const old = await receiptRepository.getById(mapn);
  if (!old) { const e = new Error('Không tìm thấy phiếu nhập.'); e.status = 404; throw e; }
  const before = { mapn: (old.MAPN || mapn).trim(), masoDDH: old.MasoDDH, manv: old.MANV, details: (old.details || []).map(d => ({ mavt: (d.MAVT || '').trim(), soluong: Number(d.SOLUONG), dongia: Number(d.DONGIA) })) };
  const after = { mapn, masoDDH, manv, details };
  await receiptRepository.update(after);
  if (session) session.receiptUndoAction = { action: 'UPDATE', description: `Hiệu chỉnh phiếu nhập ${mapn}`, data: { before } };
  return true;
};

