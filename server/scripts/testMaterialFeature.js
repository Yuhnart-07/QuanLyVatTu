// ====================================================================================
// server/scripts/testMaterialFeature.js
// Script kiểm thử tự động toàn diện chức năng Quản lý Vật tư (Mục 1.2)
// Kiểm tra: BR02 (Tên vật tư duy nhất), BR11 (Chặn xóa vật tư có giao dịch), CRUD, Undo 1 bước
// ====================================================================================

require('dotenv').config();
const { getPool } = require('../config/database');
const materialService = require('../services/materialService');
const materialRepository = require('../repositories/materialRepository');
const { validateCreate, validateUpdate } = require('../validators/materialValidator');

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

async function runTests() {
  console.log('===============================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG CHỨC NĂNG QUẢN LÝ VẬT TƯ (MỤC 1.2)');
  console.log('===============================================================\n');

  try {
    const pool = await getPool();

    // -------------------------------------------------------------
    // TEST SUITE 1: TẦNG VALIDATOR (LỚP 2 VALIDATION)
    // -------------------------------------------------------------
    console.log('👉 [1/5] Kiểm thử Lớp 2: Validator Middleware (Ràng buộc đầu vào)...');

    // Test 1.1: validateCreate thiếu MAVT
    let errMavtMissing = null;
    validateCreate({ body: { mavt: '', tenvt: 'Gạch men', dvt: 'Thùng' } }, {
      status: (code) => ({ json: (data) => { errMavtMissing = { code, ...data }; } })
    }, () => {});
    assert(errMavtMissing && errMavtMissing.code === 400 && errMavtMissing.errorCode === 'INVALID_MAVT',
      'Validator chặn thêm mới khi Mã vật tư để trống');

    // Test 1.2: validateCreate MAVT dài quá 4 ký tự
    let errMavtLong = null;
    validateCreate({ body: { mavt: 'VT001', tenvt: 'Gạch men', dvt: 'Thùng' } }, {
      status: (code) => ({ json: (data) => { errMavtLong = { code, ...data }; } })
    }, () => {});
    assert(errMavtLong && errMavtLong.code === 400 && errMavtLong.errorCode === 'INVALID_MAVT',
      'Validator chặn thêm mới khi Mã vật tư > 4 ký tự');

    // Test 1.3: validateCreate thiếu TENVT
    let errTenvtMissing = null;
    validateCreate({ body: { mavt: 'VT99', tenvt: '   ', dvt: 'Thùng' } }, {
      status: (code) => ({ json: (data) => { errTenvtMissing = { code, ...data }; } })
    }, () => {});
    assert(errTenvtMissing && errTenvtMissing.code === 400 && errTenvtMissing.errorCode === 'INVALID_TENVT',
      'Validator chặn thêm mới khi Tên vật tư để trống');

    // Test 1.4: validateCreate thiếu DVT
    let errDvtMissing = null;
    validateCreate({ body: { mavt: 'VT99', tenvt: 'Gạch men', dvt: '' } }, {
      status: (code) => ({ json: (data) => { errDvtMissing = { code, ...data }; } })
    }, () => {});
    assert(errDvtMissing && errDvtMissing.code === 400 && errDvtMissing.errorCode === 'INVALID_DVT',
      'Validator chặn thêm mới khi Đơn vị tính để trống');

    // Test 1.5: validateCreate số lượng tồn âm
    let errStockNegative = null;
    validateCreate({ body: { mavt: 'VT99', tenvt: 'Gạch men', dvt: 'Thùng', soluongton: -10 } }, {
      status: (code) => ({ json: (data) => { errStockNegative = { code, ...data }; } })
    }, () => {});
    assert(errStockNegative && errStockNegative.code === 400 && errStockNegative.errorCode === 'INVALID_SOLUONGTON',
      'Validator chặn thêm mới khi Số lượng tồn < 0');

    // Test 1.6: validateUpdate thiếu TENVT
    let errUpdateTenvt = null;
    validateUpdate({ body: { tenvt: '', dvt: 'Thùng' } }, {
      status: (code) => ({ json: (data) => { errUpdateTenvt = { code, ...data }; } })
    }, () => {});
    assert(errUpdateTenvt && errUpdateTenvt.code === 400 && errUpdateTenvt.errorCode === 'INVALID_TENVT',
      'Validator chặn cập nhật khi Tên vật tư để trống');

    // Test 1.7: validateUpdate số lượng tồn âm
    let errUpdateStock = null;
    validateUpdate({ body: { tenvt: 'Gạch men', dvt: 'Thùng', soluongton: -5 } }, {
      status: (code) => ({ json: (data) => { errUpdateStock = { code, ...data }; } })
    }, () => {});
    assert(errUpdateStock && errUpdateStock.code === 400 && errUpdateStock.errorCode === 'INVALID_SOLUONGTON',
      'Validator chặn cập nhật khi Số lượng tồn < 0');

    // -------------------------------------------------------------
    // TEST SUITE 2: TẦNG STORED PROCEDURE & BR02 (TÊN VẬT TƯ DUY NHẤT)
    // -------------------------------------------------------------
    console.log('\n👉 [2/5] Kiểm thử Lớp 3: Stored Procedure & Ràng buộc BR02 (Tên duy nhất)...');

    // Dọn sạch bản ghi test tạm nếu còn
    try { await pool.request().query("DELETE FROM dbo.Vattu WHERE MAVT IN ('VT98', 'VT99')"); } catch (e) {}

    // Test 2.1: Chặn trùng khóa chính MAVT
    let pkDuplicateCaught = false;
    try {
      await materialRepository.create({
        mavt: 'VT01',
        tenvt: 'Xi măng mới hoàn toàn',
        dvt: 'Bao',
        soluongton: 10
      });
    } catch (err) {
      pkDuplicateCaught = err.number === 50001 || err.message.includes('Mã vật tư đã tồn tại');
    }
    assert(pkDuplicateCaught, 'sp_Vattu_Create chặn tạo vật tư khi trùng khóa chính MAVT (VT01)');

    // Test 2.2: Chặn trùng TENVT đã có trong hệ thống (BR02)
    let br02CreateCaught = false;
    try {
      await materialRepository.create({
        mavt: 'VT99',
        tenvt: 'Xi măng Hà Tiên', // Trùng tên của VT01
        dvt: 'Bao',
        soluongton: 10
      });
    } catch (err) {
      br02CreateCaught = err.number === 50001 || err.message.includes('BR02') || err.message.includes('Tên vật tư đã tồn tại');
    }
    assert(br02CreateCaught, 'sp_Vattu_Create chặn tạo vật tư khi trùng Tên vật tư (BR02)');

    // Test 2.3: Tạo vật tư hợp lệ thành công
    let createdVt = null;
    try {
      createdVt = await materialRepository.create({
        mavt: 'VT99',
        tenvt: 'Ống nhựa Tiền Phong D90',
        dvt: 'Cây',
        soluongton: 50
      });
    } catch (err) {
      console.error('Lỗi tạo VT99:', err.message);
    }
    assert(createdVt && (createdVt.MAVT || createdVt.mavt) === 'VT99',
      'sp_Vattu_Create tạo thành công vật tư hợp lệ VT99');

    // Test 2.4: Chặn cập nhật TENVT trùng với vật tư khác (BR02)
    let br02UpdateCaught = false;
    try {
      await materialRepository.update('VT99', {
        tenvt: 'Sắt phi 10', // Trùng tên của VT02
        dvt: 'Cây',
        soluongton: 50
      });
    } catch (err) {
      br02UpdateCaught = err.number === 50001 || err.message.includes('BR02') || err.message.includes('Tên vật tư đã tồn tại');
    }
    assert(br02UpdateCaught, 'sp_Vattu_Update chặn cập nhật khi Tên vật tư trùng với vật tư khác (BR02)');

    // Test 2.5: Cập nhật thành công thông tin hợp lệ
    let updatedVt = null;
    try {
      updatedVt = await materialRepository.update('VT99', {
        tenvt: 'Ống nhựa Tiền Phong D110',
        dvt: 'Ống',
        soluongton: 60
      });
    } catch (err) {
      console.error('Lỗi cập nhật VT99:', err.message);
    }
    assert(updatedVt && (updatedVt.TENVT || updatedVt.tenvt) === 'Ống nhựa Tiền Phong D110',
      'sp_Vattu_Update cập nhật thành công tên và ĐVT mới');

    // -------------------------------------------------------------
    // TEST SUITE 3: RÀNG BUỘC BR11 (CHẶN XÓA VẬT TƯ ĐÃ CÓ GIAO DỊCH)
    // -------------------------------------------------------------
    console.log('\n👉 [3/5] Kiểm thử Ràng buộc BR11: Chặn xóa vật tư đã có giao dịch kho...');

    // Test 3.1: Chặn xóa VT01 (đã có ở CTDDH, CTPN, CTPX)
    let br11VT01Caught = false;
    try {
      await materialRepository.delete('VT01');
    } catch (err) {
      br11VT01Caught = err.number === 50001 || err.message.includes('phát sinh trong chi tiết') || err.message.includes('giao dịch');
    }
    assert(br11VT01Caught, 'sp_Vattu_Delete chặn xóa VT01 vì đã có giao dịch kho');

    // Test 3.2: Chặn xóa VT02 (đã có ở CTDDH, CTPN, CTPX)
    let br11VT02Caught = false;
    try {
      await materialRepository.delete('VT02');
    } catch (err) {
      br11VT02Caught = err.number === 50001 || err.message.includes('phát sinh trong chi tiết') || err.message.includes('giao dịch');
    }
    assert(br11VT02Caught, 'sp_Vattu_Delete chặn xóa VT02 vì đã có giao dịch kho');

    // Test 3.3: Chặn xóa VT05 (đã có ở CTDDH, CTPN)
    let br11VT05Caught = false;
    try {
      await materialRepository.delete('VT05');
    } catch (err) {
      br11VT05Caught = err.number === 50001 || err.message.includes('phát sinh trong chi tiết') || err.message.includes('giao dịch');
    }
    assert(br11VT05Caught, 'sp_Vattu_Delete chặn xóa VT05 vì đã có giao dịch kho');

    // Test 3.4: Cho phép xóa VT99 vì chưa phát sinh bất kỳ giao dịch kho nào
    let deleteVT99Success = false;
    try {
      deleteVT99Success = await materialRepository.delete('VT99');
    } catch (err) {
      console.error('Lỗi xóa VT99:', err.message);
    }
    assert(deleteVT99Success, 'sp_Vattu_Delete cho phép xóa vật tư VT99 chưa phát sinh giao dịch');

    // -------------------------------------------------------------
    // TEST SUITE 4: LOGIC PHỤC HỒI (UNDO) 1 BƯỚC GẦN NHẤT
    // -------------------------------------------------------------
    console.log('\n👉 [4/5] Kiểm thử Logic Phục hồi (Undo) 1 bước gần nhất...');

    const mockSession = {};

    // Test 4.1: Undo thao tác CREATE
    await materialService.createMaterial({
      mavt: 'VT98',
      tenvt: 'Dây cáp điện Cadivi 2.5',
      dvt: 'Cuộn',
      soluongton: 20
    }, mockSession);

    assert(mockSession.materialUndoAction && mockSession.materialUndoAction.action === 'CREATE',
      'Lưu vết thao tác CREATE vào session');

    const undoCreateResult = await materialService.undoMaterial(mockSession);
    assert(undoCreateResult && undoCreateResult.action === 'CREATE',
      'Undo thao tác CREATE thành công: VT98 vừa thêm đã được tự động xóa');

    const checkVT98Deleted = await materialRepository.getById('VT98');
    assert(checkVT98Deleted === null, 'Xác nhận VT98 không còn trong CSDL sau khi Undo CREATE');
    assert(mockSession.materialUndoAction === null, 'Sau khi Undo, trạng thái session được xóa về null');

    // Test 4.2: Undo thao tác UPDATE
    // Tạo lại VT98
    await materialService.createMaterial({
      mavt: 'VT98',
      tenvt: 'Dây cáp điện Cadivi Gốc',
      dvt: 'Cuộn',
      soluongton: 15
    });

    // Cập nhật VT98 kèm session
    await materialService.updateMaterial('VT98', {
      tenvt: 'Dây cáp điện Cadivi Đã Sửa',
      dvt: 'Mét',
      soluongton: 100
    }, mockSession);

    assert(mockSession.materialUndoAction && mockSession.materialUndoAction.action === 'UPDATE',
      'Lưu vết thao tác UPDATE vào session');

    await materialService.undoMaterial(mockSession);
    const revertedVT98 = await materialRepository.getById('VT98');
    assert(revertedVT98 && revertedVT98.TENVT === 'Dây cáp điện Cadivi Gốc' && revertedVT98.DVT === 'Cuộn',
      'Undo thao tác UPDATE thành công: VT98 được khôi phục về tên "Gốc" và ĐVT "Cuộn"');

    // Test 4.3: Undo thao tác DELETE
    await materialService.deleteMaterial('VT98', mockSession);
    assert(mockSession.materialUndoAction && mockSession.materialUndoAction.action === 'DELETE',
      'Lưu vết thao tác DELETE vào session');

    const checkVT98AfterDelete = await materialRepository.getById('VT98');
    assert(checkVT98AfterDelete === null, 'VT98 đã bị xóa khỏi CSDL');

    await materialService.undoMaterial(mockSession);
    const restoredVT98 = await materialRepository.getById('VT98');
    assert(restoredVT98 && restoredVT98.MAVT === 'VT98' && restoredVT98.TENVT === 'Dây cáp điện Cadivi Gốc',
      'Undo thao tác DELETE thành công: VT98 được phục hồi nguyên vẹn vào CSDL');

    // Test 4.4: Chặn Undo lần 2 liên tiếp
    let doubleUndoCaught = false;
    try {
      await materialService.undoMaterial(mockSession);
    } catch (err) {
      doubleUndoCaught = err.status === 400 || err.message.includes('Không có thao tác');
    }
    assert(doubleUndoCaught, 'Chặn Undo lần 2 liên tiếp (đảm bảo đúng quy chuẩn phục hồi chính xác 1 bước)');

    // Dọn sạch VT98
    try { await pool.request().query("DELETE FROM dbo.Vattu WHERE MAVT = 'VT98'"); } catch (e) {}

    // -------------------------------------------------------------
    // TEST SUITE 5: TRUY VẤN DANH SÁCH VÀ CHI TIẾT
    // -------------------------------------------------------------
    console.log('\n👉 [5/5] Kiểm thử Truy vấn danh sách và chi tiết...');

    const allMaterials = await materialRepository.getAll();
    assert(Array.isArray(allMaterials) && allMaterials.length >= 6,
      `sp_Vattu_GetAll trả về danh sách đầy đủ (${allMaterials.length} loại vật tư)`);

    const vt01InList = allMaterials.find(m => m.MAVT === 'VT01');
    assert(vt01InList && vt01InList.DA_PHAT_SINH_GIAO_DICH === 1,
      'Cờ hiệu DA_PHAT_SINH_GIAO_DICH của VT01 chính xác bằng 1 (khóa xóa)');

    const vt01Detail = await materialRepository.getById('VT01');
    assert(vt01Detail && vt01Detail.MAVT === 'VT01' && vt01Detail.TENVT === 'Xi măng Hà Tiên',
      'sp_Vattu_GetById lấy chính xác thông tin VT01 (Xi măng Hà Tiên)');

    // Dọn dẹp dữ liệu kiểm thử tạm thời
    try {
      await pool.request().query("DELETE FROM dbo.Vattu WHERE MAVT IN ('VT98', 'VT99')");
    } catch (e) {}

    // -------------------------------------------------------------
    // TỔNG KẾT
    // -------------------------------------------------------------
    console.log('\n===============================================================');
    console.log(`🎉 TỔNG KẾT: ĐẠT ${passedTests}/${totalTests} KIỂM THỬ (${Math.round(passedTests / totalTests * 100)}% SUCCESS)`);
    console.log('===============================================================');

    if (passedTests === totalTests) {
      process.exit(0);
    } else {
      process.exit(1);
    }

  } catch (err) {
    console.error('\n❌ LỖI KHÔNG MONG MUỐN TRONG QUÁ TRÌNH TEST:', err);
    process.exit(1);
  }
}

runTests();
