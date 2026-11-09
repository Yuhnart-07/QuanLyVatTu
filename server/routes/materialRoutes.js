// =======================================================
// server/routes/materialRoutes.js
// Định tuyến danh mục Vật tư (Thêm, Xóa, Ghi, Tìm kiếm, Phục hồi Undo)
// Tham chiếu: De.md Mục II.1.2, Rule.md mục 5
// =======================================================

const express = require('express');
const router = express.Router();
const materialController = require('../controllers/materialController');
const materialValidator = require('../validators/materialValidator');

// 1. Route danh sách & trạng thái Undo
router.get('/', materialController.getAll);
router.get('/undo-state', materialController.getUndoState);
router.post('/undo', materialController.undo);

// 2. Route chi tiết theo mã MAVT
router.get('/:id', materialController.getById);

// 3. Route Thêm mới (qua Validator Lớp 2)
router.post('/', materialValidator.validateCreate, materialController.create);

// 4. Route Cập nhật (qua Validator Lớp 2)
router.put('/:id', materialValidator.validateUpdate, materialController.update);

// 5. Route Xóa vật tư
router.delete('/:id', materialController.delete);

module.exports = router;
