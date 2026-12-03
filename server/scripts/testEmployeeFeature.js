// =======================================================
// server/scripts/testEmployeeFeature.js
// Script kiểm thử tự động toàn diện chức năng Quản lý Nhân viên (Mục 1.1)
// Kiểm tra: BR01, BR11, CRUD và logic Undo 1 bước gần nhất (dữ liệu test cô lập, không phụ thuộc seed)
// =======================================================

require('dotenv').config();
const { getPool, sql } = require('../config/database');
const employeeService = require('../services/employeeService');
const employeeRepository = require('../repositories/employeeRepository');
const { validateCreate, validateUpdate } = require('../validators/employeeValidator');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    passedTests++;
  } else {
    console.error(`  [FAIL] ${testName}`);
  }
}

async function cleanupFixtures(pool) {
  await pool.request().query(`
    DELETE FROM dbo.CTPN WHERE MAPN IN ('TE_PN01');
    DELETE FROM dbo.PhieuNhap WHERE MAPN IN ('TE_PN01');
    DELETE FROM dbo.CTDDH WHERE MasoDDH IN ('TE_DD01', 'TE_DD02');
    DELETE FROM dbo.DatHang WHERE MasoDDH IN ('TE_DD01', 'TE_DD02');
    DELETE FROM dbo.CTPX WHERE MAPX IN ('TE_PX01');
    DELETE FROM dbo.PhieuXuat WHERE MAPX IN ('TE_PX01');
    DELETE FROM dbo.Vattu WHERE MAVT = 'TE01';
    DELETE FROM dbo.Nhanvien WHERE MANV IN (99, 100, 9901, 9902, 9903);
  `);
}

async function runTests() {
  console.log('===============================================================');
  console.log('BAT DAU KIEM THU TU DONG CHUC NANG QUAN LY NHAN VIEN (1.1)');
  console.log('===============================================================\n');

  let pool = null;

  try {
    pool = await getPool();
    await cleanupFixtures(pool);

    // -------------------------------------------------------------
    // TEST SUITE 1: TẦNG VALIDATOR (LỚP 2 VALIDATION)
    // -------------------------------------------------------------
    console.log('[1/5] Kiem thu Lop 2: Validator Middleware (BR01 & Input constraints)...');

    // Test 1.1: validateCreate với Lương < 5.000.000 VNĐ
    let validatorError = null;
    const reqInvalidLuong = {
      body: { manv: 99, ho: 'Nguyễn Văn', ten: 'Test', luong: 4500000 }
    };
    const resMock1 = {
      status: (code) => ({
        json: (data) => { validatorError = { code, ...data }; }
      })
    };
    validateCreate(reqInvalidLuong, resMock1, () => {});
    assert(validatorError && (validatorError.code === 400 || validatorError.code === 'error') && (validatorError.errorCode === 'INVALID_LUONG' || validatorError.message),
      'Validator chặn thêm mới khi Lương < 5,000,000 VNĐ (BR01)');

    // Test 1.2: validateCreate với MANV không hợp lệ
    let manvError = null;
    const reqInvalidManv = {
      body: { manv: -5, ho: 'Nguyễn Văn', ten: 'Test', luong: 6000000 }
    };
    validateCreate(reqInvalidManv, {
      status: (code) => ({ json: (data) => { manvError = { httpStatus: code, ...data }; } })
    }, () => {});
    assert(manvError && (manvError.httpStatus === 400 || manvError.code === 'error') && (manvError.errorCode === 'INVALID_MANV' || manvError.message),
      'Validator chặn thêm mới khi MANV <= 0');

    // Test 1.3: validateUpdate với Lương < 5.000.000 VNĐ
    let updateLuongError = null;
    const reqUpdateInvalid = {
      body: { ho: 'Nguyễn Văn', ten: 'Test', luong: 3000000 }
    };
    validateUpdate(reqUpdateInvalid, {
      status: (code) => ({ json: (data) => { updateLuongError = { httpStatus: code, ...data }; } })
    }, () => {});
    assert(updateLuongError && (updateLuongError.httpStatus === 400 || updateLuongError.code === 'error') && (updateLuongError.errorCode === 'INVALID_LUONG' || updateLuongError.message),
      'Validator chặn cập nhật khi Lương < 5,000,000 VNĐ (BR01)');

    // -------------------------------------------------------------
    // TEST SUITE 2: TẦNG STORED PROCEDURE (LỚP 3 - BR01 TẠI DATABASE)
    // -------------------------------------------------------------
    console.log('\n[2/5] Kiem thu Lop 3: Stored Procedure & Rang buoc BR01...');

    const isLuongConstraintError = (err) => Boolean(
      err && (
        err.number === 50001 ||
        (err.number === 547 && err.message.includes('CK_Nhanvien_Luong')) ||
        err.message.includes('5,000,000') ||
        err.message.includes('BR01')
      )
    );

    // Test 2.1: Gọi sp_NhanVien_Create với Lương = 4,000,000 -> Phải bị chặn (50001 hoặc CK_Nhanvien_Luong 547)
    let spCreateBR01Caught = false;
    try {
      await employeeRepository.create({
        manv: 99,
        ho: 'Đặng Quốc',
        ten: 'Dũng',
        luong: 4000000
      });
    } catch (err) {
      spCreateBR01Caught = isLuongConstraintError(err);
    }
    assert(spCreateBR01Caught, 'Stored Procedure sp_NhanVien_Create chặn tạo nhân viên có Lương < 5,000,000 (BR01 / CK_Nhanvien_Luong)');

    // Test 2.2: Tạo nhân viên hợp lệ (Lương = 8,000,000)
    let createdEmp = null;
    try {
      createdEmp = await employeeRepository.create({
        manv: 99,
        ho: 'Đặng Quốc',
        ten: 'Dũng',
        diachi: '123 Cách Mạng Tháng 8, Q.3',
        ngaysinh: '1995-10-10',
        luong: 8000000,
        ghichu: 'Nhân viên kiểm thử'
      });
    } catch (err) {
      console.error(err);
    }
    assert(createdEmp && createdEmp.manv === 99, 'Tạo nhân viên hợp lệ thành công với Lương = 8,000,000 VNĐ');

    // Test 2.3: sp_NhanVien_Update với Lương = 2,000,000 -> Phải bị chặn (50001 hoặc CK_Nhanvien_Luong 547)
    let spUpdateBR01Caught = false;
    try {
      await employeeRepository.update(99, {
        ho: 'Đặng Quốc',
        ten: 'Dũng',
        luong: 2000000
      });
    } catch (err) {
      spUpdateBR01Caught = isLuongConstraintError(err);
    }
    assert(spUpdateBR01Caught, 'Stored Procedure sp_NhanVien_Update chặn cập nhật Lương < 5,000,000 (BR01 / CK_Nhanvien_Luong)');

    // -------------------------------------------------------------
    // TEST SUITE 3: STORED PROCEDURE CHẶN XÓA THEO BR11 (DỮ LIỆU CÔ LẬP)
    // -------------------------------------------------------------
    console.log('\n[3/5] Kiem thu Rang buoc BR11: Chan xoa nhan vien da lap phieu...');

    await pool.request().query(`
      INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton) VALUES ('TE01', N'Vật tư test NV TE01', N'Cái', 100);
      INSERT INTO dbo.Nhanvien (MANV, HO, TEN, LUONG) VALUES
        (9901, N'Test NV', N'DatHang', 7000000),
        (9902, N'Test NV', N'PhieuNhap', 7000000),
        (9903, N'Test NV', N'PhieuXuat', 7000000);
      INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV) VALUES ('TE_DD01', '2026-11-01', N'NCC Test NV', 9901);
      INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA) VALUES ('TE_DD01', 'TE01', 10, 10000);
      INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV) VALUES ('TE_DD02', '2026-11-01', N'NCC Test NV', 9901);
      INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA) VALUES ('TE_DD02', 'TE01', 10, 10000);
      INSERT INTO dbo.PhieuNhap (MAPN, NGAY, MasoDDH, MANV) VALUES ('TE_PN01', '2026-11-02', 'TE_DD02', 9902);
      INSERT INTO dbo.CTPN (MAPN, MAVT, SOLUONG, DONGIA) VALUES ('TE_PN01', 'TE01', 5, 10000);
      INSERT INTO dbo.PhieuXuat (MAPX, NGAY, HOTENKH, MANV) VALUES ('TE_PX01', '2026-11-03', N'KH Test NV', 9903);
      INSERT INTO dbo.CTPX (MAPX, MAVT, SOLUONG, DONGIA) VALUES ('TE_PX01', 'TE01', 2, 12000);
    `);

    // Test 3.1: Xóa NV 9901 (Đã lập Đơn đặt hàng TE_DD01) -> Phải bị chặn
    let deleteNV1Caught = false;
    let deleteNV1Msg = '';
    try {
      await employeeRepository.delete(9901);
    } catch (err) {
      deleteNV1Caught = true;
      deleteNV1Msg = err.message;
    }
    assert(deleteNV1Caught && (deleteNV1Msg.includes('BR11') || deleteNV1Msg.includes('Đơn đặt hàng')),
      'sp_NhanVien_Delete chặn xóa MANV test 9901 vì đã lập Đơn đặt hàng (BR11)');

    // Test 3.2: Xóa NV 9902 (Đã lập Phiếu nhập TE_PN01) -> Phải bị chặn
    let deleteNV2Caught = false;
    try {
      await employeeRepository.delete(9902);
    } catch (err) {
      deleteNV2Caught = true;
    }
    assert(deleteNV2Caught, 'sp_NhanVien_Delete chặn xóa MANV test 9902 vì đã lập Phiếu nhập (BR11)');

    // Test 3.3: Xóa NV 9903 (Đã lập Phiếu xuất TE_PX01) -> Phải bị chặn
    let deleteNV3Caught = false;
    try {
      await employeeRepository.delete(9903);
    } catch (err) {
      deleteNV3Caught = true;
    }
    assert(deleteNV3Caught, 'sp_NhanVien_Delete chặn xóa MANV test 9903 vì đã lập Phiếu xuất (BR11)');

    // Test 3.4: Xóa NV 99 (Chưa lập phiếu nào) -> Phải xóa thành công
    let deleteNV99Success = false;
    try {
      deleteNV99Success = await employeeRepository.delete(99);
    } catch (err) {
      console.error(err);
    }
    assert(deleteNV99Success, 'sp_NhanVien_Delete cho phép xóa NV 99 vì chưa từng lập đơn/phiếu');

    // -------------------------------------------------------------
    // TEST SUITE 4: CƠ CHẾ PHỤC HỒI (UNDO) 1 BƯỚC GẦN NHẤT
    // -------------------------------------------------------------
    console.log('\n[4/5] Kiem thu Logic Phuc hoi (Undo) 1 buoc gan nhat...');

    const fakeSession = {};

    // Test 4.1: Undo thao tác CREATE (Tạo NV 100 -> Undo -> NV 100 bị xóa)
    await employeeService.createEmployee({
      manv: 100,
      ho: 'Lê Văn',
      ten: 'Hoàn Tác',
      luong: 6000000
    }, fakeSession);

    assert(fakeSession.employeeUndoAction?.action === 'CREATE', 'Lưu vết thao tác CREATE vào session');

    const undoCreateRes = await employeeService.undoEmployee(fakeSession);
    const check100 = await employeeRepository.getById(100);
    assert(check100 === null && undoCreateRes.action === 'CREATE',
      'Undo thao tác CREATE thành công: NV 100 vừa thêm đã được tự động xóa');
    assert(fakeSession.employeeUndoAction === null,
      'Sau khi Undo, trạng thái session được xóa về null (quy tắc 1 bước gần nhất)');

    // Test 4.2: Undo thao tác UPDATE
    await employeeService.createEmployee({
      manv: 99,
      ho: 'Ngô Văn',
      ten: 'Gốc',
      luong: 7000000
    }, fakeSession);

    await employeeService.updateEmployee(99, {
      ho: 'Ngô Văn',
      ten: 'Đã Sửa',
      luong: 9000000
    }, fakeSession);

    assert(fakeSession.employeeUndoAction?.action === 'UPDATE', 'Lưu vết thao tác UPDATE vào session');

    await employeeService.undoEmployee(fakeSession);
    const empAfterUndoUpdate = await employeeRepository.getById(99);
    assert(empAfterUndoUpdate.TEN === 'Gốc' && empAfterUndoUpdate.LUONG === 7000000,
      'Undo thao tác UPDATE thành công: NV 99 được khôi phục về tên "Gốc" và lương 7,000,000');

    // Test 4.3: Undo thao tác DELETE
    await employeeService.deleteEmployee(99, fakeSession);
    assert(fakeSession.employeeUndoAction?.action === 'DELETE', 'Lưu vết thao tác DELETE vào session');
    const checkDeleted99 = await employeeRepository.getById(99);
    assert(checkDeleted99 === null, 'NV 99 đã bị xóa khỏi CSDL');

    await employeeService.undoEmployee(fakeSession);
    const empRestored = await employeeRepository.getById(99);
    assert(empRestored !== null && empRestored.MANV === 99 && empRestored.TEN === 'Gốc',
      'Undo thao tác DELETE thành công: NV 99 được phục hồi nguyên vẹn vào CSDL');

    // Test 4.4: Thử Undo lần thứ 2 liên tiếp (khi session đã null) -> Phải bị từ chối
    let secondUndoCaught = false;
    try {
      await employeeService.undoEmployee(fakeSession);
    } catch (err) {
      secondUndoCaught = true;
    }
    assert(secondUndoCaught, 'Chặn Undo lần 2 liên tiếp (đảm bảo đúng quy chuẩn phục hồi chính xác 1 bước)');

    // -------------------------------------------------------------
    // TEST SUITE 5: TRUY VẤN DANH SÁCH & CHI TIẾT
    // -------------------------------------------------------------
    console.log('\n[5/5] Kiem thu Truy van danh sach va chi tiet...');
    const allEmployees = await employeeService.getAllEmployees();
    assert(Array.isArray(allEmployees) && allEmployees.some(e => e.MANV === 99),
      `sp_NhanVien_GetAll trả về đầy đủ ${allEmployees.length} nhân viên (bao gồm bản ghi test 99)`);

    const emp99 = await employeeService.getEmployeeById(99);
    assert(emp99 && emp99.MANV === 99 && emp99.TEN === 'Gốc',
      'sp_NhanVien_GetById lấy chính xác thông tin nhân viên kiểm thử 99');

    // -------------------------------------------------------------
    // TỔNG KẾT KẾT QUẢ
    // -------------------------------------------------------------
    const pct = totalTests > 0 ? Math.round((passedTests / totalTests) * 100) : 0;
    console.log('\n===============================================================');
    console.log(`TONG KET: DAT ${passedTests}/${totalTests} KIEM THU (${pct}% SUCCESS)`);
    console.log('===============================================================');

  } catch (error) {
    console.error('\n❌ LỖI TRONG QUÁ TRÌNH KIỂM THỬ:', error);
    process.exitCode = 1;
  } finally {
    if (pool) {
      try { await cleanupFixtures(pool); } catch (_) {}
    }
    process.exit(passedTests === totalTests && !process.exitCode ? 0 : 1);
  }
}

runTests();
