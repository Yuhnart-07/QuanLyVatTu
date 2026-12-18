// =======================================================
// server/controllers/materialController.js
// Tiếp nhận Request / Response cho Danh mục Vật tư & Logic Undo
// Tham chiếu: Rule.md mục 7 & De.md Mục II.1.2
// =======================================================

const materialService = require('../services/materialService');

exports.getAll = async (req, res, next) => {
  try {
    const materials = await materialService.getAllMaterials();
    const undoState = materialService.getUndoState(req.session);

    if (req.xhr || req.headers.accept?.includes('application/json')) {
      return res.json({
        success: true,
        data: materials,
        undoState
      });
    }

    res.render('materials/index', {
      title: 'Quản lý Danh mục Vật tư - QLVT ERP',
      materials,
      undoState
    });
  } catch (err) {
    next(err);
  }
};

exports.getById = async (req, res, next) => {
  try {
    const material = await materialService.getMaterialById(req.params.id);
    res.json({ success: true, data: material });
  } catch (err) {
    next(err);
  }
};

exports.create = async (req, res, next) => {
  try {
    const result = await materialService.createMaterial(req.body, req.session);
    const mavt = result.MAVT || result.mavt;
    const tenvt = result.TENVT || result.tenvt;
    res.status(201).json({
      success: true,
      message: `Thêm vật tư ${tenvt} (Mã: ${mavt}) thành công.`,
      data: result,
      undoState: materialService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.update = async (req, res, next) => {
  try {
    const result = await materialService.updateMaterial(req.params.id, req.body, req.session);
    const mavt = result.MAVT || req.params.id;
    const tenvt = result.TENVT || result.tenvt;
    res.json({
      success: true,
      message: `Cập nhật thông tin vật tư ${tenvt} (Mã: ${mavt}) thành công.`,
      data: result,
      undoState: materialService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.delete = async (req, res, next) => {
  try {
    await materialService.deleteMaterial(req.params.id, req.session);
    res.json({
      success: true,
      message: `Đã xóa vật tư có mã ${req.params.id} thành công.`,
      undoState: materialService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.undo = async (req, res, next) => {
  try {
    const result = await materialService.undoMaterial(req.session);
    res.json({
      success: true,
      message: result.message,
      data: result,
      undoState: materialService.getUndoState(req.session)
    });
  } catch (err) {
    next(err);
  }
};

exports.getUndoState = async (req, res, next) => {
  try {
    const undoState = materialService.getUndoState(req.session);
    res.json({ success: true, data: undoState });
  } catch (err) {
    next(err);
  }
};
