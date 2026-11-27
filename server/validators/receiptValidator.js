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
