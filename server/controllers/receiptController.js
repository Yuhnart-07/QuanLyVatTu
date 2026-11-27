// =======================================================
// server/controllers/receiptController.js
// Tiếp nhận Request / Response cho Phiếu nhập hàng (Master-Detail)
// Tham chiếu: Rule 01 (JSON Details) & Rule 03 (req.user.manv)
// =======================================================

const receiptService = require('../services/receiptService');

exports.getAll = async (req, res, next) => {
  try {
    const receipts = await receiptService.getAllReceipts();
    const undoState = receiptService.getUndoState(req.session);
    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ success: true, data: receipts, undoState });
    }
    res.render('receipts/index', { title: 'Quản lý Phiếu nhập', receipts, undoState });
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const receipt = await receiptService.getReceiptById(req.params.id);
    res.json({ success: true, data: receipt });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { mapn, masoDDH, details } = req.body;
    // BẮT BUỘC TUÂN THỦ RULE 03: Lấy MANV từ req.user.manv
    const manv = req.user.manv;

    const result = await receiptService.createReceipt({
      mapn,
      masoDDH,
      manv,
      details
    }, req.session);

    res.status(201).json({ success: true, message: 'Lập phiếu nhập thành công.', data: result, undoState: receiptService.getUndoState(req.session) });
  } catch (err) {
    next(err);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await receiptService.deleteReceipt(req.params.id, req.session);
    res.json({ success: true, message: 'Xóa phiếu nhập thành công.', undoState: receiptService.getUndoState(req.session) });
  } catch (err) {
    next(err);
  }
};

exports.getOrderItems = async (req, res, next) => {
  try {
    const items = await receiptService.getOrderItems(req.params.masoDDH);
    res.json({ success: true, data: items });
  } catch (err) {
    next(err);
  }
};


exports.undo = async (req, res, next) => {
  try { const result = await receiptService.undoReceipt(req.session); res.json({ success: true, message: result.message, undoState: receiptService.getUndoState(req.session) }); } catch (err) { next(err); }
};

exports.getUndoState = (req, res) => res.json({ success: true, data: receiptService.getUndoState(req.session) });


exports.update = async (req, res, next) => {
 try { const { masoDDH, details } = req.body; await receiptService.updateReceipt({ mapn: req.params.id, masoDDH, manv: req.user.manv, details }, req.session); res.json({ success: true, message: 'Hiệu chỉnh phiếu nhập thành công.', undoState: receiptService.getUndoState(req.session) }); } catch (err) { next(err); }
};
