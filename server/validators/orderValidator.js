// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/validators/orderValidator.js
// Lớp 2: Backend Validator Middleware cho Đơn đặt hàng (Master-Detail)
// Tham chiếu: Rule.md mục 6, 10 & RULE 01, RULE 03, BR03
// ====================================================================================

function validateCreate(req, res, next) {
  const { masoDDH, nhaCC, details } = req.body;

  // RULE 03: Loại bỏ hoàn toàn manv từ client gửi lên để chống mạo danh
  delete req.body.manv;

  // 1. Kiểm tra Mã số Đơn đặt hàng (MasoDDH)
  if (!masoDDH || typeof masoDDH !== 'string' || !masoDDH.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_MASODDH',
      message: 'Mã số đơn đặt hàng không được để trống.'
    });
  }

  const cleanMasoDDH = masoDDH.trim().toUpperCase();
  if (cleanMasoDDH.length > 8) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_MASODDH',
      message: 'Mã số đơn đặt hàng không được vượt quá 8 ký tự.'
    });
  }
  req.body.masoDDH = cleanMasoDDH;

  // 2. Kiểm tra Nhà cung cấp (NhaCC)
  if (!nhaCC || typeof nhaCC !== 'string' || !nhaCC.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_NHACC',
      message: 'Tên nhà cung cấp không được để trống.'
    });
  }

  const cleanNhaCC = nhaCC.trim();
  if (cleanNhaCC.length > 100) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_NHACC',
      message: 'Tên nhà cung cấp không được vượt quá 100 ký tự.'
    });
  }
  req.body.nhaCC = cleanNhaCC;

  // 3. Kiểm tra mảng chi tiết (Master-Detail)
  if (!details || !Array.isArray(details) || details.length === 0) {
    return res.status(400).json({
      success: false,
      errorCode: 'EMPTY_DETAILS',
      message: 'Đơn đặt hàng phải có ít nhất 1 mặt hàng chi tiết.'
    });
  }

  const seenMavt = new Set();
  for (let i = 0; i < details.length; i++) {
    const item = details[i];
    if (!item || typeof item !== 'object') {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_ITEM',
        message: `Dòng chi tiết thứ ${i + 1}: Dữ liệu mặt hàng không hợp lệ.`
      });
    }

    const mavt = (item.mavt || '').toString().trim().toUpperCase();
    if (!mavt || mavt.length > 4) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_MAVT',
        message: `Dòng chi tiết thứ ${i + 1}: Mã vật tư không hợp lệ (tối đa 4 ký tự).`
      });
    }

    if (seenMavt.has(mavt)) {
      return res.status(400).json({
        success: false,
        errorCode: 'DUPLICATE_DETAIL_MAVT',
        message: `Dòng chi tiết thứ ${i + 1}: Mã vật tư "${mavt}" bị trùng lặp trong đơn đặt hàng.`
      });
    }
    seenMavt.add(mavt);
    item.mavt = mavt;

    const sl = Number(item.soluong);
    if (item.soluong === undefined || item.soluong === null || isNaN(sl) || !Number.isInteger(sl) || sl <= 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_SOLUONG',
        message: `Dòng chi tiết thứ ${i + 1}: Số lượng đặt phải là số nguyên lớn hơn 0.`
      });
    }
    item.soluong = sl;

    const dg = Number(item.dongia);
    if (item.dongia === undefined || item.dongia === null || isNaN(dg) || dg < 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'INVALID_DETAIL_DONGIA',
        message: `Dòng chi tiết thứ ${i + 1}: Đơn giá đặt phải là số không âm (>= 0).`
      });
    }
    item.dongia = dg;
  }

  next();
}

function validateUpdate(req, res, next) {
  const { nhaCC, details } = req.body;
  delete req.body.manv;

  if (!nhaCC || typeof nhaCC !== 'string' || !nhaCC.trim()) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_NHACC',
      message: 'Tên nhà cung cấp không được để trống.'
    });
  }

  const cleanNhaCC = nhaCC.trim();
  if (cleanNhaCC.length > 100) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_NHACC',
      message: 'Tên nhà cung cấp không được vượt quá 100 ký tự.'
    });
  }
  req.body.nhaCC = cleanNhaCC;

  if (details !== undefined && details !== null) {
    if (!Array.isArray(details) || details.length === 0) {
      return res.status(400).json({
        success: false,
        errorCode: 'EMPTY_DETAILS',
        message: 'Đơn đặt hàng phải có ít nhất 1 mặt hàng chi tiết.'
      });
    }

    const seenMavt = new Set();
    for (let i = 0; i < details.length; i++) {
      const item = details[i];
      const mavt = (item.mavt || '').toString().trim().toUpperCase();
      if (!mavt || mavt.length > 4) {
        return res.status(400).json({
          success: false,
          errorCode: 'INVALID_DETAIL_MAVT',
          message: `Dòng chi tiết thứ ${i + 1}: Mã vật tư không hợp lệ.`
        });
      }

      if (seenMavt.has(mavt)) {
        return res.status(400).json({
          success: false,
          errorCode: 'DUPLICATE_DETAIL_MAVT',
          message: `Dòng chi tiết thứ ${i + 1}: Mã vật tư "${mavt}" bị trùng lặp trong đơn đặt hàng.`
        });
      }
      seenMavt.add(mavt);
      item.mavt = mavt;

      const sl = Number(item.soluong);
      if (item.soluong === undefined || item.soluong === null || isNaN(sl) || !Number.isInteger(sl) || sl <= 0) {
        return res.status(400).json({
          success: false,
          errorCode: 'INVALID_DETAIL_SOLUONG',
          message: `Dòng chi tiết thứ ${i + 1}: Số lượng phải là số nguyên > 0.`
        });
      }
      item.soluong = sl;

      const dg = Number(item.dongia);
      if (item.dongia === undefined || item.dongia === null || isNaN(dg) || dg < 0) {
        return res.status(400).json({
          success: false,
          errorCode: 'INVALID_DETAIL_DONGIA',
          message: `Dòng chi tiết thứ ${i + 1}: Đơn giá phải >= 0.`
        });
      }
      item.dongia = dg;
    }
  }

  next();
}

module.exports = {
  validateCreate,
  validateUpdate
};
