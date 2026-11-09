// =======================================================
// server/validators/materialValidator.js
// Lớp 2: Backend Validator Middleware cho Vật tư
// Tham chiếu: Rule.md mục 6 & De.md Phần I.2
// =======================================================

function validateCreate(req, res, next) {
  const { mavt, tenvt, dvt, soluongton } = req.body;

  if (!mavt || !mavt.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_MAVT',
      message: 'Mã vật tư không được để trống.'
    });
  }

  const cleanMavt = mavt.trim();
  if (cleanMavt.length > 4) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_MAVT',
      message: 'Mã vật tư tối đa 4 ký tự.'
    });
  }

  if (!tenvt || !tenvt.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_TENVT',
      message: 'Tên vật tư không được để trống.'
    });
  }

  if (tenvt.trim().length > 30) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_TENVT',
      message: 'Tên vật tư tối đa 30 ký tự.'
    });
  }

  if (!dvt || !dvt.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_DVT',
      message: 'Đơn vị tính không được để trống.'
    });
  }

  if (dvt.trim().length > 15) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_DVT',
      message: 'Đơn vị tính tối đa 15 ký tự.'
    });
  }

  if (soluongton !== undefined && soluongton !== null && soluongton !== '') {
    const sl = parseInt(soluongton, 10);
    if (isNaN(sl) || sl < 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_SOLUONGTON',
        message: 'Số lượng tồn kho phải là số nguyên không âm.'
      });
    }
  }

  next();
}

function validateUpdate(req, res, next) {
  const { tenvt, dvt, soluongton } = req.body;

  if (!tenvt || !tenvt.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_TENVT',
      message: 'Tên vật tư không được để trống.'
    });
  }

  if (tenvt.trim().length > 30) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_TENVT',
      message: 'Tên vật tư tối đa 30 ký tự.'
    });
  }

  if (!dvt || !dvt.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_DVT',
      message: 'Đơn vị tính không được để trống.'
    });
  }

  if (dvt.trim().length > 15) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_DVT',
      message: 'Đơn vị tính tối đa 15 ký tự.'
    });
  }

  if (soluongton !== undefined && soluongton !== null && soluongton !== '') {
    const sl = parseInt(soluongton, 10);
    if (isNaN(sl) || sl < 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_SOLUONGTON',
        message: 'Số lượng tồn kho phải là số nguyên không âm.'
      });
    }
  }

  next();
}

module.exports = {
  validateCreate,
  validateUpdate
};
