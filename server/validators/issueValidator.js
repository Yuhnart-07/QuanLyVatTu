const Joi = require('joi');
const { validateWithSchema } = require('./joiHelper');

function resolveIssueErrorCode(detail) {
  const path = detail.path || [];
  if (path[0] === 'mapx') return 'INVALID_MAPX';
  if (path[0] === 'hotenkh') return 'INVALID_HOTENKH';
  if (path[0] === 'details') {
    if (path.length === 1) return 'EMPTY_DETAILS';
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
      .required()
      .messages({
        'string.empty': 'Mã vật tư trong chi tiết không được để trống!',
        'any.required': 'Mã vật tư trong chi tiết không được để trống!'
      }),
    soluong: Joi.number()
      .positive()
      .required()
      .messages({
        'number.base': 'Số lượng xuất phải là số!',
        'number.positive': 'Số lượng xuất phải lớn hơn 0!',
        'any.required': 'Vui lòng nhập số lượng xuất!'
      }),
    dongia: Joi.number()
      .min(0)
      .required()
      .messages({
        'number.base': 'Đơn giá xuất phải là số!',
        'number.min': 'Đơn giá xuất phải lớn hơn hoặc bằng 0!',
        'any.required': 'Vui lòng nhập đơn giá xuất!'
      })
  }).unknown(true);

  const schema = Joi.object({
    mapx: Joi.string()
      .trim()
      .max(8)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập mã phiếu xuất!',
        'string.max': 'Mã phiếu xuất tối đa 8 ký tự!',
        'any.required': 'Vui lòng nhập mã phiếu xuất!'
      }),
    hotenkh: Joi.string()
      .trim()
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập họ tên khách hàng!',
        'any.required': 'Vui lòng nhập họ tên khách hàng!'
      }),
    details: Joi.array()
      .items(detailSchema)
      .min(1)
      .required()
      .messages({
        'array.min': 'Phiếu xuất phải có ít nhất 01 dòng chi tiết vật tư!',
        'any.required': 'Phiếu xuất phải có ít nhất 01 dòng chi tiết vật tư!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, resolveIssueErrorCode);
  if (!ok) return;

  req.body = value;
  next();
};
