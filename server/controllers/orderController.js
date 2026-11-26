// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/controllers/orderController.js
// Tiếp nhận Request / Response cho Đơn đặt hàng (Master-Detail)
// Tham chiếu: RULE 01 (JSON Details) & RULE 03 (req.user.manv)
// ====================================================================================

const orderService = require('../services/orderService');
const materialService = require('../services/materialService');

exports.getAll = async (req, res, next) => {
  try {
    const orders = await orderService.getAllOrders();
    const undoState = orderService.getUndoState(req.session);

    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({ success: true, data: orders, undoState });
    }

    let materials = [];
    try {
      materials = await materialService.getAllMaterials();
    } catch (e) {
      console.warn('Không tải được danh mục vật tư cho form đơn hàng:', e.message);
    }

    res.render('orders/index', {
      title: 'Quản Lý Đơn Đặt Hàng',
      orders,
      materials,
      path: '/orders',
      user: req.user,
      undoState
    });
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const order = await orderService.getOrderById(req.params.id);
    res.json({ success: true, data: order });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const { masoDDH, ngay, nhaCC, details } = req.body;
    // BẮT BUỘC TUÂN THỦ RULE 03: Lấy MANV từ req.user.manv
    const manv = req.user ? req.user.manv : null;
    if (!manv) {
      return res.status(401).json({
        success: false,
        message: 'Phiên làm việc không hợp lệ, không xác định được nhân viên lập đơn.'
      });
    }

    const result = await orderService.createOrder({
      masoDDH,
      ngay: ngay || null,
      nhaCC,
      manv,
      details
    }, req.session);

    res.status(201).json({
      success: true,
      message: 'Lập đơn đặt hàng thành công.',
      data: result,
      undoState: orderService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const { ngay, nhaCC, details } = req.body;
    const result = await orderService.updateOrder(req.params.id, { ngay, nhaCC, details }, req.session);
    res.json({
      success: true,
      message: 'Cập nhật đơn đặt hàng thành công.',
      data: result,
      undoState: orderService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await orderService.deleteOrder(req.params.id, req.session);
    res.json({
      success: true,
      message: 'Xóa đơn đặt hàng thành công.',
      undoState: orderService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.undo = async (req, res, next) => {
  try {
    const result = await orderService.undoOrder(req.session);
    res.json({
      success: true,
      ...result,
      undoState: orderService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.getUndoState = (req, res) => {
  res.json({
    success: true,
    data: orderService.getUndoState(req.session)
  });
};
