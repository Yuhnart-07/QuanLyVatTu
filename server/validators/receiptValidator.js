const Joi = require('joi');
const { validateWithSchema } = require('./joiHelper');

function resolveReceiptErrorCode(detail) {
  const path = detail.path || [];
  if (path[0] === 'mapn') return 'INVALID_MAPN';
  if (path[0] === 'masoDDH') return 'INVALID_MASODDH';
  if (path[0] === 'details') {
    if (detail.type === 'array.unique') return 'DUPLICATE_DETAIL_MAVT';
    if (path.length === 1) return 'EMPTY_DETAILS';
    if (path.length === 2) return 'INVALID_DETAIL_ITEM';
    const subField = path[2];
    if (subField === 'mavt') return 'INVALID_DETAIL_MAVT';
    if (subField === 'soluong') return 'INVALID_DETAIL_SOLUONG';
    if (subField === 'dongia') return 'INVALID_DETAIL_DONGIA';
  }
  return 'VALIDATION_ERROR';
}

function resolveSearchErrorCode(detail) {
  const path = detail.path || [];
  if (path[0] === 'searchField') return 'INVALID_SEARCH_FIELD';
  if (path[0] === 'q') return 'INVALID_SEARCH_QUERY';
  if (path[0] === 'manv') return 'INVALID_MANV';
  if (path[0] === 'fromDate' || path[0] === 'toDate') return 'INVALID_DATE_FILTER';
  if (path[0] === 'page') return 'INVALID_PAGE';
  if (path[0] === 'pageSize') return 'INVALID_PAGE_SIZE';
  return 'VALIDATION_ERROR';
}

module.exports.validateCreate = (req, res, next) => {
  // RULE 03: Loại bỏ hoàn toàn manv từ client
  delete req.body.manv;

  const detailSchema = Joi.object({
    mavt: Joi.string()
      .trim()
      .uppercase()
      .max(4)
      .required()
      .messages({
        'string.base': 'Mã vật tư trong chi tiết không hợp lệ!',
        'string.empty': 'Mã vật tư trong chi tiết không được để trống!',
        'string.max': 'Mã vật tư trong chi tiết tối đa 4 ký tự!',
        'any.required': 'Mã vật tư trong chi tiết không được để trống!'
      }),
    soluong: Joi.number()
      .integer()
      .positive()
      .required()
      .messages({
        'number.base': 'Số lượng thực nhập phải là số nguyên!',
        'number.integer': 'Số lượng thực nhập phải là số nguyên!',
        'number.positive': 'Số lượng thực nhập phải lớn hơn 0!',
        'any.required': 'Vui lòng nhập số lượng thực nhập!'
      }),
    dongia: Joi.number()
      .min(0)
      .required()
      .messages({
        'number.base': 'Đơn giá nhập phải là số!',
        'number.min': 'Đơn giá nhập phải lớn hơn hoặc bằng 0!',
        'any.required': 'Vui lòng nhập đơn giá nhập!'
      })
  }).unknown(true);

  const schema = Joi.object({
    mapn: Joi.string()
      .trim()
      .uppercase()
      .max(8)
      .required()
      .messages({
        'string.base': 'Mã phiếu nhập không hợp lệ!',
        'string.empty': 'Vui lòng nhập mã phiếu nhập!',
        'string.max': 'Mã phiếu nhập tối đa 8 ký tự!',
        'any.required': 'Vui lòng nhập mã phiếu nhập!'
      }),
    masoDDH: Joi.string()
      .trim()
      .uppercase()
      .max(8)
      .required()
      .messages({
        'string.base': 'Mã số đơn đặt hàng không hợp lệ!',
        'string.empty': 'Vui lòng nhập mã số đơn đặt hàng!',
        'string.max': 'Mã số đơn đặt hàng tối đa 8 ký tự!',
        'any.required': 'Vui lòng nhập mã số đơn đặt hàng!'
      }),
    details: Joi.array()
      .items(detailSchema)
      .min(1)
      .unique((a, b) => String(a?.mavt || '').trim().toUpperCase() === String(b?.mavt || '').trim().toUpperCase())
      .required()
      .messages({
        'array.base': 'Danh sách chi tiết phiếu nhập không hợp lệ!',
        'array.min': 'Phiếu nhập phải có ít nhất 01 dòng chi tiết vật tư!',
        'array.unique': 'Danh sách chi tiết có mã vật tư bị trùng lặp trong phiếu nhập!',
        'any.required': 'Phiếu nhập phải có ít nhất 01 dòng chi tiết vật tư!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, resolveReceiptErrorCode);
  if (!ok) return;

  req.body = value;
  next();
};

module.exports.validateSearchQuery = (req, res, next) => {
  const schema = Joi.object({
    searchField: Joi.string()
      .trim()
      .valid('all', 'MAPN', 'MasoDDH', 'NhaCC', 'HoTenNV', 'NGAY')
      .default('all')
      .messages({
        'any.only': 'Phạm vi trường tìm kiếm không hợp lệ!'
      }),
    q: Joi.string()
      .trim()
      .max(100)
      .allow('')
      .default('')
      .messages({
        'string.max': 'Từ khóa tìm kiếm tối đa 100 ký tự!'
      }),
    nhaCC: Joi.string()
      .trim()
      .max(100)
      .allow('')
      .default('')
      .messages({
        'string.max': 'Tên nhà cung cấp tối đa 100 ký tự!'
      }),
    manv: Joi.alternatives()
      .try(
        Joi.number().integer().positive(),
        Joi.string().trim().valid('')
      )
      .default('')
      .messages({
        'alternatives.match': 'Mã nhân viên lọc không hợp lệ!'
      }),
    fromDate: Joi.string()
      .trim()
      .pattern(/^\d{4}-\d{2}-\d{2}$/)
      .allow('')
      .default('')
      .messages({
        'string.pattern.base': 'Từ ngày nhập không đúng định dạng YYYY-MM-DD!'
      }),
    toDate: Joi.string()
      .trim()
      .pattern(/^\d{4}-\d{2}-\d{2}$/)
      .allow('')
      .default('')
      .messages({
        'string.pattern.base': 'Đến ngày nhập không đúng định dạng YYYY-MM-DD!'
      }),
    page: Joi.number()
      .integer()
      .min(1)
      .default(1)
      .messages({
        'number.base': 'Số trang phải là số nguyên!',
        'number.min': 'Số trang phải lớn hơn hoặc bằng 1!'
      }),
    pageSize: Joi.number()
      .integer()
      .valid(10, 20)
      .default(10)
      .messages({
        'any.only': 'Số kết quả mỗi trang chỉ hỗ trợ 10 hoặc 20!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.query, res, resolveSearchErrorCode);
  if (!ok) return;

  if (value.fromDate && value.toDate && value.fromDate > value.toDate) {
    return res.status(400).json({
      success: false,
      errorCode: 'INVALID_DATE_RANGE',
      message: 'Từ ngày nhập không được lớn hơn đến ngày nhập!'
    });
  }

  req.query = {
    ...value,
    manv: value.manv === '' ? null : Number(value.manv)
  };
  next();
};
