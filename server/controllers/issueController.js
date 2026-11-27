// =======================================================
// Controller Phiếu xuất kho.
// RULE 03: MANV luôn lấy từ req.user.manv, không lấy từ req.body.
// =======================================================
const issueService = require('../services/issueService');

exports.getAll = async (req, res, next) => {
  try {
    const issues = await issueService.getAllIssues();
    const undoState = issueService.getUndoState(req.session);
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ success: true, data: issues, undoState });
    }
    res.render('issues/index', { title: 'Quản lý Phiếu xuất', issues, undoState });
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const issue = await issueService.getIssueById(req.params.id);
    res.json({ success: true, data: issue });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { hotenkh, details } = req.body;
    const manv = req.user.manv;

    const result = await issueService.createIssue({ hotenkh, manv, details }, req.session);
    res.status(201).json({
      success: true,
      message: `Lập phiếu xuất ${result.mapx} thành công.`,
      data: result,
      undoState: issueService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await issueService.deleteIssue(req.params.id, req.session);
    res.json({ success: true, message: 'Xóa phiếu xuất thành công.', undoState: issueService.getUndoState(req.session) });
  } catch (err) {
    next(err);
  }
};

exports.undo = async (req, res, next) => {
  try { const result = await issueService.undoIssue(req.session); res.json({ success: true, message: result.message, undoState: issueService.getUndoState(req.session) }); } catch (err) { next(err); }
};

exports.getUndoState = (req, res) => res.json({ success: true, data: issueService.getUndoState(req.session) });

exports.update = async (req, res, next) => {
 try { const { hotenkh, details } = req.body; await issueService.updateIssue({ mapx: req.params.id, hotenkh, manv: req.user.manv, details }, req.session); res.json({ success: true, message: 'Hiệu chỉnh phiếu xuất thành công.', undoState: issueService.getUndoState(req.session) }); } catch (err) { next(err); }
};
