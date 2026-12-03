// =======================================================
// Nghiệp vụ Phiếu xuất kho (Master-Detail).
// =======================================================
const issueRepository = require('../repositories/issueRepository');

exports.getAllIssues = async () => issueRepository.getAll();

exports.getIssueById = async (mapx) => {
  const issue = await issueRepository.getById(mapx);
  if (!issue) {
    const error = new Error('Không tìm thấy phiếu xuất.');
    error.status = 404;
    throw error;
  }
  return issue;
};

exports.createIssue = async ({ hotenkh, manv, details }, session = null) => {
  const result = await issueRepository.create({ hotenkh, manv, details });
  if (session) session.issueUndoAction = {
    action: 'CREATE', description: `Lập phiếu xuất ${result.mapx}`,
    data: { mapx: result.mapx }
  };
  return result;
};

exports.deleteIssue = async (mapx, session = null) => {
  const old = await issueRepository.getById(mapx);
  if (!old) { const e = new Error('Không tìm thấy phiếu xuất cần xóa.'); e.status = 404; throw e; }
  const snapshot = {
    mapx: (old.MAPX || mapx).trim(), hotenkh: old.HOTENKH,
    manv: old.MANV, ngay: old.NGAY,
    details: (old.details || []).map(d => ({ mavt: (d.MAVT || '').trim(), soluong: Number(d.SOLUONG), dongia: Number(d.DONGIA) }))
  };
  await issueRepository.delete(mapx);
  if (session) session.issueUndoAction = {
    action: 'DELETE', description: `Xóa phiếu xuất ${mapx}`, data: snapshot
  };
  return true;
};

exports.undoIssue = async (session) => {
  const action = session?.issueUndoAction;
  if (!action) { const e = new Error('Không có thao tác phiếu xuất nào để hoàn tác.'); e.status = 400; throw e; }
  if (action.action === 'CREATE') await issueRepository.delete(action.data.mapx);
  else if (action.action === 'DELETE') await issueRepository.restore(action.data);
  else if (action.action === 'UPDATE') await issueRepository.update(action.data.before);
  else { const e = new Error('Thao tác hoàn tác phiếu xuất không hợp lệ.'); e.status = 400; throw e; }
  session.issueUndoAction = null;
  return { message: action.action === 'CREATE' ? `Đã hoàn tác việc lập phiếu xuất ${action.data.mapx}.` : action.action === 'DELETE' ? `Đã khôi phục phiếu xuất ${action.data.mapx}.` : `Đã khôi phục nội dung trước khi chỉnh sửa phiếu xuất ${action.data.before.mapx}.` };
};

exports.getUndoState = (session) => ({
  canUndo: !!session?.issueUndoAction,
  lastAction: session?.issueUndoAction ? { action: session.issueUndoAction.action, description: session.issueUndoAction.description } : null
});

exports.updateIssue = async ({ mapx, hotenkh, manv, details }, session = null) => {
  const old = await issueRepository.getById(mapx);
  if (!old) { const e = new Error('Không tìm thấy phiếu xuất.'); e.status = 404; throw e; }
  const before = { mapx: (old.MAPX || mapx).trim(), hotenkh: old.HOTENKH, manv: old.MANV, details: (old.details || []).map(d => ({ mavt: (d.MAVT || '').trim(), soluong: Number(d.SOLUONG), dongia: Number(d.DONGIA) })) };
  await issueRepository.update({ mapx, hotenkh, manv, details });
  if (session) session.issueUndoAction = { action: 'UPDATE', description: `Hiệu chỉnh phiếu xuất ${mapx}`, data: { before } };
  return true;
};
