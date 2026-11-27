// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/validators/orderValidator.js
// Lớp 2: Backend Validator Middleware (Joi) cho Đơn đặt hàng (Master-Detail)
// Tham chiếu: Rule.md mục 6, 10 & RULE 01, RULE 03, BR03
// ====================================================================================

const Joi = require('joi');
const { validateWithSchema } = require('./joiHelper');

const detailSchema = Joi.object({
  mavt: Joi.string()
    .trim()
    .uppercase()
    .max(4)
    .required()
    .messages({
      'string.base': 'Mã vật tư trong chi tiết không hợp lệ!',
      'string.empty': 'Mã vật tư trong chi tiết không được để trống!',
      'string.max': 'Mã vật tư tối đa 4 ký tự!',
      'any.required': 'Mã vật tư trong chi tiết không được để trống!'
    }),
  soluong: Joi.number()
    .integer()
    .positive()
    .required()
    .messages({
      'number.base': 'Số lượng đặt phải là số nguyên!',
      'number.integer': 'Số lượng đặt phải là số nguyên!',
      'number.positive': 'Số lượng đặt phải lớn hơn 0!',
      'any.required': 'Vui lòng nhập số lượng đặt!'
    }),
  dongia: Joi.number()
    .min(0)
    .required()
    .messages({
      'number.base': 'Đơn giá đặt phải là số!',
      'number.min': 'Đơn giá đặt phải lớn hơn hoặc bằng 0!',
      'any.required': 'Vui lòng nhập đơn giá đặt!'
    })
})
  .unknown(true)
  .messages({
    'object.base': 'Dữ liệu mặt hàng trong chi tiết đơn đặt hàng không hợp lệ!'
  });

const detailsArraySchema = Joi.array()
  .items(detailSchema)
  .min(1)
  .unique((a, b) => String(a?.mavt || '').trim().toUpperCase() === String(b?.mavt || '').trim().toUpperCase())
  .messages({
    'array.base': 'Danh sách chi tiết đơn đặt hàng không hợp lệ!',
    'array.min': 'Đơn đặt hàng phải có ít nhất 01 mặt hàng chi tiết!',
    'array.unique': 'Danh sách chi tiết có mã vật tư bị trùng lặp trong đơn đặt hàng!',
    'any.required': 'Đơn đặt hàng phải có ít nhất 01 mặt hàng chi tiết!'
  });

function resolveOrderErrorCode(detail) {
  const path = detail.path || [];
  if (path[0] === 'masoDDH') return 'INVALID_MASODDH';
  if (path[0] === 'nhaCC') return 'INVALID_NHACC';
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

module.exports.validateCreate = (req, res, next) => {
  // RULE 03: Loại bỏ hoàn toàn manv từ client gửi lên để chống mạo danh
  delete req.body.manv;

  const schema = Joi.object({
    masoDDH: Joi.string()
      .trim()
      .uppercase()
      .max(8)
      .required()
      .messages({
        'string.base': 'Mã số đơn đặt hàng không hợp lệ!',
        'string.empty': 'Vui lòng nhập mã đơn đặt hàng!',
        'string.max': 'Mã đơn đặt hàng tối đa 8 ký tự!',
        'any.required': 'Vui lòng nhập mã đơn đặt hàng!'
      }),
    nhaCC: Joi.string()
      .trim()
      .max(100)
      .required()
      .messages({
        'string.base': 'Tên nhà cung cấp không hợp lệ!',
        'string.empty': 'Vui lòng nhập tên nhà cung cấp!',
        'string.max': 'Tên nhà cung cấp không được vượt quá 100 ký tự!',
        'any.required': 'Vui lòng nhập tên nhà cung cấp!'
      }),
    ngay: Joi.any().optional(),
    details: detailsArraySchema.required()
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, resolveOrderErrorCode);
  if (!ok) return;

  req.body = value;
  next();
};

module.exports.validateUpdate = (req, res, next) => {
  // RULE 03: Loại bỏ hoàn toàn manv từ client gửi lên để chống mạo danh
  delete req.body.manv;

  const schema = Joi.object({
    nhaCC: Joi.string()
      .trim()
      .max(100)
      .required()
      .messages({
        'string.base': 'Tên nhà cung cấp không hợp lệ!',
        'string.empty': 'Vui lòng nhập tên nhà cung cấp!',
        'string.max': 'Tên nhà cung cấp không được vượt quá 100 ký tự!',
        'any.required': 'Vui lòng nhập tên nhà cung cấp!'
      }),
    ngay: Joi.any().optional(),
    details: detailsArraySchema.allow(null).optional()
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, resolveOrderErrorCode);
  if (!ok) return;

  req.body = value;
  next();
};
