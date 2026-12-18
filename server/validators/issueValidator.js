// =======================================================
// Validator tạo Phiếu xuất kho.
// MAPX không còn do client cung cấp; MANV bị loại khỏi body.
// =======================================================
function validateCreate(req, res, next) {
  const { hotenkh, details } = req.body;
  delete req.body.manv;
  delete req.body.MANV;

  if (!hotenkh || typeof hotenkh !== 'string' || !hotenkh.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_HOTENKH',
      message: 'Họ tên khách hàng không được để trống.'
    });
  }

  if (hotenkh.trim().length > 100) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_HOTENKH',
      message: 'Họ tên khách hàng không được vượt quá 100 ký tự.'
    });
  }

  if (!Array.isArray(details) || details.length === 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'EMPTY_DETAILS',
      message: 'Phiếu xuất phải có ít nhất 01 dòng chi tiết vật tư.'
    });
  }

  for (let i = 0; i < details.length; i++) {
    const item = details[i] || {};
    if (!item.mavt || typeof item.mavt !== 'string' || !item.mavt.trim()) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_MAVT',
        message: `Dòng chi tiết thứ ${i + 1}: Mã vật tư không hợp lệ.`
      });
    }
    if (!Number.isInteger(Number(item.soluong)) || Number(item.soluong) <= 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_SOLUONG',
        message: `Dòng chi tiết thứ ${i + 1}: Số lượng xuất phải là số nguyên > 0.`
      });
    }
    if (item.dongia === undefined || !Number.isFinite(Number(item.dongia)) || Number(item.dongia) < 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_DONGIA',
        message: `Dòng chi tiết thứ ${i + 1}: Đơn giá xuất phải >= 0.`
      });
    }
  }

  next();
}

module.exports = { validateCreate };
