const Joi = require('joi');
const { validateWithSchema } = require('./joiHelper');

const MAX_STOCK = 2147483647;

const FIELD_ERROR_CODES = {
  mavt: 'INVALID_MAVT',
  tenvt: 'INVALID_TENVT',
  dvt: 'INVALID_DVT',
  soluongton: 'INVALID_SOLUONGTON'
};

module.exports.validateCreate = (req, res, next) => {
  const schema = Joi.object({
    mavt: Joi.string()
      .trim()
      .uppercase()
      .max(4)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập mã vật tư!',
        'string.max': 'Mã vật tư tối đa 4 ký tự!',
        'any.required': 'Vui lòng nhập mã vật tư!'
      }),
    tenvt: Joi.string()
      .trim()
      .max(30)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập tên vật tư!',
        'string.max': 'Tên vật tư tối đa 30 ký tự!',
        'any.required': 'Vui lòng nhập tên vật tư!'
      }),
    dvt: Joi.string()
      .trim()
      .max(15)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập đơn vị tính!',
        'string.max': 'Đơn vị tính tối đa 15 ký tự!',
        'any.required': 'Vui lòng nhập đơn vị tính!'
      }),
    soluongton: Joi.number()
      .integer()
      .min(0)
      .max(MAX_STOCK)
      .allow('', null)
      .messages({
        'number.base': 'Số lượng tồn kho phải là số nguyên không âm!',
        'number.integer': 'Số lượng tồn kho phải là số nguyên không âm!',
        'number.min': 'Số lượng tồn kho phải là số nguyên không âm!',
        'number.max': 'Số lượng tồn kho tối đa 2.147.483.647!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, FIELD_ERROR_CODES);
  if (!ok) return;

  req.body = value;
  next();
};

module.exports.validateUpdate = (req, res, next) => {
  const schema = Joi.object({
    tenvt: Joi.string()
      .trim()
      .max(30)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập tên vật tư!',
        'string.max': 'Tên vật tư tối đa 30 ký tự!',
        'any.required': 'Vui lòng nhập tên vật tư!'
      }),
    dvt: Joi.string()
      .trim()
      .max(15)
      .required()
      .messages({
        'string.empty': 'Vui lòng nhập đơn vị tính!',
        'string.max': 'Đơn vị tính tối đa 15 ký tự!',
        'any.required': 'Vui lòng nhập đơn vị tính!'
      }),
    soluongton: Joi.number()
      .integer()
      .min(0)
      .max(MAX_STOCK)
      .allow('', null)
      .messages({
        'number.base': 'Số lượng tồn kho phải là số nguyên không âm!',
        'number.integer': 'Số lượng tồn kho phải là số nguyên không âm!',
        'number.min': 'Số lượng tồn kho phải là số nguyên không âm!',
        'number.max': 'Số lượng tồn kho tối đa 2.147.483.647!'
      })
  }).unknown(true);

  const { ok, value } = validateWithSchema(schema, req.body, res, FIELD_ERROR_CODES);
  if (!ok) return;

  req.body = value;
  next();
};
