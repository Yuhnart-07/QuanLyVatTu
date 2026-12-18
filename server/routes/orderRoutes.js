// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/routes/orderRoutes.js
// Định tuyến Đơn đặt hàng (Master-Detail)
// Tham chiếu: De.md Mục II.1.3 & RULE 01, RULE 02, RULE 03
// ====================================================================================

const express = require('express');
const router = express.Router();
const orderController = require('../controllers/orderController');
const orderValidator = require('../validators/orderValidator');

// 1. Danh sách đơn đặt hàng
router.get('/', orderController.getAll);

// 2. Trạng thái và thực thi phục hồi (Undo) 1 bước gần nhất (phải đặt trước /:id)
router.get('/undo-state', orderController.getUndoState);
router.post('/undo', orderController.undo);

// 3. Chi tiết 1 đơn đặt hàng (Master-Detail)
router.get('/:id', orderController.getById);

// 4. Lập đơn đặt hàng mới
router.post('/', orderValidator.validateCreate, orderController.create);

// 5. Cập nhật đơn đặt hàng (chỉ khi chưa có phiếu nhập)
router.put('/:id', orderValidator.validateUpdate, orderController.update);

// 6. Xóa đơn đặt hàng (chỉ khi chưa có phiếu nhập)
router.delete('/:id', orderController.delete);

module.exports = router;
