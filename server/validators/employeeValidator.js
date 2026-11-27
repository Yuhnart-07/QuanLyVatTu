const Joi = require('joi');
const { validateWithSchema } = require('./joiHelper');

const EMPLOYEE_ERROR_CODES = {
  manv: 'INVALID_MANV',
  ho: 'INVALID_HO',
  ten: 'INVALID_TEN',
  luong: 'INVALID_LUONG',
  diachi: 'INVALID_DIACHI',
  ngaysinh: 'INVALID_NGAYSINH',
  ghichu: 'INVALID_GHICHU'
};

const baseFields = {
  ho: Joi.string().trim().max(40).required().messages({
    'string.empty': 'Họ nhân viên không được để trống!',
    'string.max': 'Họ nhân viên không được vượt quá 40 ký tự!',
    'any.required': 'Họ nhân viên không được để trống!'
  }),
  ten: Joi.string().trim().max(10).required().messages({
    'string.empty': 'Tên nhân viên không được để trống!',
    'string.max': 'Tên nhân viên không được vượt quá 10 ký tự!',
    'any.required': 'Tên nhân viên không được để trống!'
  }),
  luong: Joi.number().min(5000000).required().messages({
    'number.base': 'Lương nhân viên phải là số!',
    'number.min': 'Lương nhân viên tối thiểu từ 5,000,000 VNĐ (BR01)!',
    'any.required': 'Lương nhân viên là bắt buộc!'
  }),
  diachi: Joi.string().max(100).allow('', null).messages({
    'string.max': 'Địa chỉ không được vượt quá 100 ký tự!'
  }),
  ngaysinh: Joi.date().max('now').allow('', null).messages({
    'date.base': 'Ngày sinh không đúng định dạng!',
    'date.max': 'Ngày sinh không thể lớn hơn ngày hiện tại!'
  }),
  ghichu: Joi.string().allow('', null)
};

module.exports.validateCreate = (req, res, next) => {
  const schema = Joi.object({
    manv: Joi.number().integer().positive().required().messages({
      'number.base': 'Mã nhân viên (MANV) là bắt buộc và phải là số nguyên dương!',
      'number.integer': 'Mã nhân viên (MANV) phải là số nguyên dương!',
      'number.positive': 'Mã nhân viên (MANV) phải là số nguyên dương!',
      'any.required': 'Mã nhân viên (MANV) là bắt buộc!'
    }),
    ...baseFields
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, EMPLOYEE_ERROR_CODES);
  if (!ok) return;

  req.body = value;
  next();
};

module.exports.validateUpdate = (req, res, next) => {
  const schema = Joi.object(baseFields).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, EMPLOYEE_ERROR_CODES);
  if (!ok) return;

  req.body = value;
  next();
};
