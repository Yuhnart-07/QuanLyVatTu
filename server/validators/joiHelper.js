// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/validators/joiHelper.js
// Helper dùng chung cho tầng Lớp 2 Joi Validator Middleware
// Chuẩn phản hồi HTTP 400: { success: false, errorCode, message }
// ====================================================================================

/**
 * Thực thi Joi schema.validate và trả về HTTP 400 nếu có lỗi.
 * @param {import('joi').Schema} schema - Joi schema kiểm tra req.body
 * @param {Object} payload - Dữ liệu đầu vào (thường là req.body)
 * @param {import('express').Response} res - Express response
 * @param {Object|Function} resolveErrorCode - Bảng ánh xạ field -> errorCode hoặc hàm (detail) => string
 * @returns {{ ok: boolean, value: Object|null }}
 */
function validateWithSchema(schema, payload, res, resolveErrorCode) {
  const { error, value } = schema.validate(payload);
  if (error) {
    const detail = error.details[0];
    const lastKey = detail.path && detail.path.length > 0
      ? detail.path[detail.path.length - 1]
      : null;

    const errorCode = typeof resolveErrorCode === 'function'
      ? resolveErrorCode(detail)
      : (resolveErrorCode && lastKey !== null && resolveErrorCode[lastKey]) || 'VALIDATION_ERROR';

    res.status(400).json({
      success: false,
      errorCode,
      message: detail.message
    });
    return { ok: false, value: null };
  }

  return { ok: true, value };
}

module.exports = {
  validateWithSchema
};
