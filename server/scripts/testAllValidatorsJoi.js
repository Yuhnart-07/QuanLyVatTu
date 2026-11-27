// =======================================================
// server/scripts/testAllValidatorsJoi.js
// Script kiểm thử toàn bộ 6 file Joi Validator theo chuẩn { success: false, errorCode, message }
// =======================================================

const authValidator = require('../validators/auth.validator');
const employeeValidator = require('../validators/employeeValidator');
const materialValidator = require('../validators/materialValidator');
const issueValidator = require('../validators/issueValidator');
const orderValidator = require('../validators/orderValidator');
const receiptValidator = require('../validators/receiptValidator');

let totalTests = 0;
let passedTests = 0;

function mockRes() {
  const result = { statusCode: 200, data: null };
  const res = {
    status(code) {
      result.statusCode = code;
      return {
        json(data) {
          result.data = data;
        }
      };
    }
  };
  return { res, result };
}

function assert(condition, message) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ [PASS] ${message}`);
    passedTests++;
  } else {
    console.error(`  ❌ [FAIL] ${message}`);
  }
}

function runSuite() {
  console.log('====================================================');
  console.log('🧪 BẮT ĐẦU KIỂM THỬ TẤT CẢ JOI VALIDATOR (CHUẨN ERRORCODE)');
  console.log('====================================================\n');

  // 1. AUTH VALIDATOR
  console.log('👉 [1/6] Kiểm thử Auth Validator...');
  {
    const { res, result } = mockRes();
    authValidator.validateLogin({ body: { username: '', password: '123' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_USERNAME', 'Chặn login khi username rỗng');
  }
  {
    const { res, result } = mockRes();
    authValidator.validateLogin({ body: { username: 'NV_1', password: '' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_PASSWORD', 'Chặn login khi password rỗng');
  }
  {
    let nextCalled = false;
    const { res } = mockRes();
    authValidator.validateLogin({ body: { username: 'NV_1', password: '123' } }, res, () => { nextCalled = true; });
    assert(nextCalled, 'Login hợp lệ vượt qua validate');
  }
  {
    const { res, result } = mockRes();
    authValidator.validateChangePassword({ body: { oldPassword: '', newPassword: 'newPassword123', confirmPassword: 'newPassword123' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_OLD_PASSWORD', 'Chặn change-password khi thiếu mật khẩu cũ');
  }
  {
    const { res, result } = mockRes();
    authValidator.validateChangePassword({ body: { oldPassword: 'old', newPassword: '123', confirmPassword: '123' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_NEW_PASSWORD', 'Chặn change-password khi password < 6 ký tự');
  }
  {
    const { res, result } = mockRes();
    authValidator.validateChangePassword({ body: { oldPassword: 'old', newPassword: '123456', confirmPassword: 'different' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'PASSWORD_MISMATCH', 'Chặn change-password khi confirmPassword không khớp');
  }

  // 2. EMPLOYEE VALIDATOR
  console.log('\n👉 [2/6] Kiểm thử Employee Validator...');
  {
    const { res, result } = mockRes();
    employeeValidator.validateCreate({ body: { manv: -1, ho: 'Nguyen', ten: 'An', luong: 6000000 } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_MANV', 'Chặn tạo NV khi MANV <= 0');
  }
  {
    const { res, result } = mockRes();
    employeeValidator.validateCreate({ body: { manv: 1, ho: 'Nguyen', ten: 'An', luong: 4500000 } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_LUONG', 'Chặn tạo NV khi Lương < 5.000.000 (BR01)');
  }
  {
    const { res, result } = mockRes();
    employeeValidator.validateCreate({ body: { manv: 1, ho: 'A'.repeat(45), ten: 'An', luong: 6000000 } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_HO', 'Chặn tạo NV khi Họ > 40 ký tự');
  }
  {
    const { res, result } = mockRes();
    employeeValidator.validateCreate({ body: { manv: 1, ho: 'Nguyen', ten: 'An', luong: 6000000, ngaysinh: '2099-01-01' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_NGAYSINH', 'Chặn tạo NV khi Ngày sinh ở tương lai');
  }
  {
    let nextCalled = false;
    const { res } = mockRes();
    employeeValidator.validateCreate({ body: { manv: 1, ho: 'Nguyen', ten: 'An', luong: 6000000, ngaysinh: '1995-05-15', diachi: 'HN' } }, res, () => { nextCalled = true; });
    assert(nextCalled, 'Tạo NV hợp lệ vượt qua validate');
  }
  {
    const { res, result } = mockRes();
    employeeValidator.validateUpdate({ body: { ho: 'Nguyen', ten: 'An', luong: 3000000 } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_LUONG', 'Chặn cập nhật NV khi Lương < 5.000.000 (BR01)');
  }

  // 3. MATERIAL VALIDATOR
  console.log('\n👉 [3/6] Kiểm thử Material Validator...');
  {
    const { res, result } = mockRes();
    materialValidator.validateCreate({ body: { mavt: 'TOOLONG', tenvt: 'May In', dvt: 'Cai' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_MAVT', 'Chặn tạo Vật tư khi MAVT > 4 ký tự');
  }
  {
    const { res, result } = mockRes();
    materialValidator.validateCreate({ body: { mavt: 'VT01', tenvt: '', dvt: 'Cai' } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_TENVT', 'Chặn tạo Vật tư khi Tên vật tư rỗng');
  }
  {
    let nextCalled = false;
    const { res } = mockRes();
    materialValidator.validateCreate({ body: { mavt: 'VT01', tenvt: 'May In', dvt: 'Cai' } }, res, () => { nextCalled = true; });
    assert(nextCalled, 'Tạo Vật tư hợp lệ vượt qua validate');
  }

  // 4. ISSUE VALIDATOR
  console.log('\n👉 [4/6] Kiểm thử Issue Validator...');
  {
    const { res, result } = mockRes();
    issueValidator.validateCreate({ body: { mapx: '', hotenkh: 'Khach Hang A', details: [{ mavt: 'VT1', soluong: 1, dongia: 100 }] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_MAPX', 'Chặn tạo Phiếu xuất khi MAPX rỗng');
  }
  {
    const { res, result } = mockRes();
    issueValidator.validateCreate({ body: { mapx: 'PX01', hotenkh: 'Khach Hang A', details: [] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'EMPTY_DETAILS', 'Chặn tạo Phiếu xuất khi không có chi tiết');
  }
  {
    const { res, result } = mockRes();
    issueValidator.validateCreate({ body: { mapx: 'PX01', hotenkh: 'Khach Hang A', details: [{ mavt: 'VT1', soluong: -5, dongia: 100 }] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_DETAIL_SOLUONG', 'Chặn chi tiết khi Số lượng <= 0');
  }

  // 5. ORDER VALIDATOR
  console.log('\n👉 [5/6] Kiểm thử Order Validator...');
  {
    const { res, result } = mockRes();
    orderValidator.validateCreate({ body: { masoDDH: '', nhaCC: 'NCC A', details: [{ mavt: 'VT1', soluong: 1, dongia: 100 }] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_MASODDH', 'Chặn Đơn đặt hàng khi masoDDH rỗng');
  }
  {
    const { res, result } = mockRes();
    orderValidator.validateCreate({ body: { masoDDH: 'DDH01', nhaCC: '   ', details: [{ mavt: 'VT1', soluong: 1, dongia: 100 }] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_NHACC', 'Chặn Đơn đặt hàng khi nhaCC rỗng');
  }
  {
    const { res, result } = mockRes();
    orderValidator.validateCreate({
      body: {
        masoDDH: 'DDH01',
        nhaCC: 'NCC A',
        details: [
          { mavt: 'vt01', soluong: 10, dongia: 50000 },
          { mavt: 'VT01', soluong: 20, dongia: 55000 }
        ]
      }
    }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'DUPLICATE_DETAIL_MAVT', 'Chặn Đơn đặt hàng khi trùng mã vật tư (kể cả khác hoa/thường)');
  }
  {
    let nextCalled = false;
    const req = { body: { nhaCC: '  NCC B  ', ngay: '2026-11-26', manv: 99 } };
    const { res } = mockRes();
    orderValidator.validateUpdate(req, res, () => { nextCalled = true; });
    assert(nextCalled && req.body.manv === undefined && req.body.nhaCC === 'NCC B', 'validateUpdate cho phép bỏ qua details, xóa manv và trim nhaCC');
  }

  // 6. RECEIPT VALIDATOR
  console.log('\n👉 [6/6] Kiểm thử Receipt Validator...');
  {
    const { res, result } = mockRes();
    receiptValidator.validateCreate({ body: { mapn: '', masoDDH: 'DDH01', details: [{ mavt: 'VT1', soluong: 1, dongia: 100 }] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_MAPN', 'Chặn Phiếu nhập khi mapn rỗng');
  }
  {
    const { res, result } = mockRes();
    receiptValidator.validateCreate({ body: { mapn: 'PN01', masoDDH: 'DDH01', details: [{ mavt: 'VT1', soluong: 1, dongia: -10 }] } }, res, () => {});
    assert(result.statusCode === 400 && result.data.success === false && result.data.errorCode === 'INVALID_DETAIL_DONGIA', 'Chặn chi tiết Phiếu nhập khi đơn giá < 0');
  }

  console.log('\n====================================================');
  console.log(`🎉 KẾT QUẢ: Đã pass ${passedTests}/${totalTests} bài kiểm thử!`);
  console.log('====================================================');

  if (passedTests !== totalTests) {
    process.exit(1);
  }
}

runSuite();
