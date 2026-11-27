// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/validators/auth.validator.js
// Lớp 2: Backend Validator Middleware (Joi) cho Xác thực & Đổi mật khẩu
// ====================================================================================

const Joi = require('joi');
const { validateWithSchema } = require('./joiHelper');

const AUTH_ERROR_CODES = {
  username: 'INVALID_USERNAME',
  password: 'INVALID_PASSWORD',
  oldPassword: 'INVALID_OLD_PASSWORD',
  newPassword: 'INVALID_NEW_PASSWORD',
  confirmPassword: 'PASSWORD_MISMATCH'
};

module.exports.validateLogin = (req, res, next) => {
  const schema = Joi.object({
    username: Joi.string()
      .trim()
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập tên đăng nhập!',
        'any.required': 'Vui lòng nhập tên đăng nhập!'
      }),
    password: Joi.string()
      .trim()
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập mật khẩu!',
        'any.required': 'Vui lòng nhập mật khẩu!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, AUTH_ERROR_CODES);
  if (!ok) return;

  req.body = value;
  next();
};

module.exports.validateChangePassword = (req, res, next) => {
  const schema = Joi.object({
    oldPassword: Joi.string()
      .trim()
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập mật khẩu cũ!',
        'any.required': 'Vui lòng nhập mật khẩu cũ!'
      }),
    newPassword: Joi.string()
      .trim()
      .min(6)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập mật khẩu mới!',
        'string.min': 'Mật khẩu mới phải có ít nhất 6 ký tự!',
        'any.required': 'Vui lòng nhập mật khẩu mới!'
      }),
    confirmPassword: Joi.any()
      .valid(Joi.ref('newPassword'))
      .required()
      .messages({
        'any.only': 'Mật khẩu xác nhận không khớp với mật khẩu mới!',
        'any.required': 'Vui lòng xác nhận mật khẩu mới!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, AUTH_ERROR_CODES);
  if (!ok) return;

  req.body = value;
  next();
};
