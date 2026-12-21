// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/scripts/testMaterialFeature.js
// Script kiểm thử tự động toàn diện chức năng Quản Lý Vật Tư (Mục 1.2)
// Kiểm tra: Validator, BR02, BR11, CRUD, Undo 1 bước (dữ liệu test cô lập, không phụ thuộc seed)
// ====================================================================================

require('dotenv').config();
const { getPool } = require('../config/database');
const { validateCreate, validateUpdate } = require('../validators/materialValidator');
const materialRepository = require('../repositories/materialRepository');
const materialService = require('../services/materialService');

const originalProcedures = process.argv.includes('--original-sp');

function isBlockedDelete(error, constraints) {
  return originalProcedures
    ? error.number === 50001 && error.message.includes('phát sinh trong chi tiết')
    : error.number === 547 && constraints.some(name => error.message.includes(`"${name}"`));
}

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
    DELETE FROM dbo.CTPN WHERE MAPN IN ('TM_PN01');
    DELETE FROM dbo.PhieuNhap WHERE MAPN IN ('TM_PN01');
    DELETE FROM dbo.CTDDH WHERE MasoDDH IN ('TM_DD01');
    DELETE FROM dbo.DatHang WHERE MasoDDH IN ('TM_DD01');
    DELETE FROM dbo.CTPX WHERE MAPX IN ('TM_PX01');
    DELETE FROM dbo.PhieuXuat WHERE MAPX IN ('TM_PX01');
    DELETE FROM dbo.Vattu WHERE MAVT IN ('TM01', 'TM02', 'TM03', 'VT98', 'VT99');
    DELETE FROM dbo.Nhanvien WHERE MANV = 9911;
  `);
}

async function runTests() {
  console.log('===============================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG CHỨC NĂNG QUẢN LÝ VẬT TƯ (MỤC 1.2)');
  console.log('===============================================================\n');

  let pool = null;

  try {
    pool = await getPool();
    await cleanupFixtures(pool);

    // Tạo dữ liệu test cô lập cho toàn bộ kịch bản
    await pool.request().query(`
      INSERT INTO dbo.Nhanvien (MANV, HO, TEN, LUONG) VALUES (9911, N'Test', N'VatTu', 7000000);
      INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton) VALUES
        ('TM01', N'Vật tư test sạch 01', N'Bao', 100),
        ('TM02', N'Vật tư test sạch 02', N'Cây', 100),
        ('TM03', N'Vật tư test sạch 03', N'Cái', 100);
      INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV) VALUES ('TM_DD01', '2026-11-01', N'NCC Test VT', 9911);
      INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA) VALUES
        ('TM_DD01', 'TM01', 20, 50000),
        ('TM_DD01', 'TM02', 20, 50000),
        ('TM_DD01', 'TM03', 20, 50000);
      INSERT INTO dbo.PhieuNhap (MAPN, NGAY, MasoDDH, MANV) VALUES ('TM_PN01', '2026-11-02', 'TM_DD01', 9911);
      INSERT INTO dbo.CTPN (MAPN, MAVT, SOLUONG, DONGIA) VALUES
        ('TM_PN01', 'TM01', 10, 50000),
        ('TM_PN01', 'TM02', 10, 50000),
        ('TM_PN01', 'TM03', 10, 50000);
      INSERT INTO dbo.PhieuXuat (MAPX, NGAY, HOTENKH, MANV) VALUES ('TM_PX01', '2026-11-03', N'KH Test VT', 9911);
      INSERT INTO dbo.CTPX (MAPX, MAVT, SOLUONG, DONGIA) VALUES
        ('TM_PX01', 'TM01', 5, 60000),
        ('TM_PX01', 'TM02', 5, 60000);
    `);

    // -------------------------------------------------------------
    // TEST SUITE 1: TẦNG VALIDATOR (LỚP 2 VALIDATION)
    // -------------------------------------------------------------
    console.log('👉 [1/5] Kiểm thử Lớp 2: Validator Middleware (Ràng buộc đầu vào)...');

    let errMavtMissing = null;
    validateCreate({ body: { mavt: '', tenvt: 'Gạch men', dvt: 'Thùng', soluongton: 10 } }, {
      status: (c) => ({ json: (d) => { errMavtMissing = { code: c, ...d }; } })
    }, () => {});
    assert(errMavtMissing && errMavtMissing.code === 400 && errMavtMissing.errorCode === 'INVALID_MAVT',
      'Validator chặn thêm mới khi Mã vật tư để trống');

    let errMavtLong = null;
    validateCreate({ body: { mavt: 'VT001', tenvt: 'Gạch men', dvt: 'Thùng' } }, {
      status: (c) => ({ json: (d) => { errMavtLong = { code: c, ...d }; } })
    }, () => {});
    assert(errMavtLong && errMavtLong.code === 400 && errMavtLong.errorCode === 'INVALID_MAVT',
      'Validator chặn thêm mới khi Mã vật tư > 4 ký tự');

    let errTenvtMissing = null;
    validateCreate({ body: { mavt: 'VT99', tenvt: '   ', dvt: 'Thùng' } }, {
      status: (c) => ({ json: (d) => { errTenvtMissing = { code: c, ...d }; } })
    }, () => {});
    assert(errTenvtMissing && errTenvtMissing.code === 400 && errTenvtMissing.errorCode === 'INVALID_TENVT',
      'Validator chặn thêm mới khi Tên vật tư để trống');

    let errDvtMissing = null;
    validateCreate({ body: { mavt: 'VT99', tenvt: 'Gạch men', dvt: '' } }, {
      status: (c) => ({ json: (d) => { errDvtMissing = { code: c, ...d }; } })
    }, () => {});
    assert(errDvtMissing && errDvtMissing.code === 400 && errDvtMissing.errorCode === 'INVALID_DVT',
      'Validator chặn thêm mới khi Đơn vị tính để trống');

    let errStockNegative = null;
    validateCreate({ body: { mavt: 'VT99', tenvt: 'Gạch men', dvt: 'Thùng', soluongton: -5 } }, {
      status: (c) => ({ json: (d) => { errStockNegative = { code: c, ...d }; } })
    }, () => {});
    assert(errStockNegative && errStockNegative.code === 400 && errStockNegative.errorCode === 'INVALID_SOLUONGTON',
      'Validator chặn thêm mới khi Số lượng tồn < 0');

    let errUpdateTenvt = null;
    validateUpdate({ body: { tenvt: '', dvt: 'Thùng', soluongton: 10 } }, {
      status: (c) => ({ json: (d) => { errUpdateTenvt = { code: c, ...d }; } })
    }, () => {});
    assert(errUpdateTenvt && errUpdateTenvt.code === 400 && errUpdateTenvt.errorCode === 'INVALID_TENVT',
      'Validator chặn cập nhật khi Tên vật tư để trống');

    let errUpdateStock = null;
    validateUpdate({ body: { tenvt: 'Gạch men', dvt: 'Thùng', soluongton: -1 } }, {
      status: (c) => ({ json: (d) => { errUpdateStock = { code: c, ...d }; } })
    }, () => {});
    assert(errUpdateStock && errUpdateStock.code === 400 && errUpdateStock.errorCode === 'INVALID_SOLUONGTON',
      'Validator chặn cập nhật khi Số lượng tồn < 0');

    // -------------------------------------------------------------
    // TEST SUITE 2: TẦNG STORED PROCEDURE & BR02 (TÊN VẬT TƯ DUY NHẤT)
    // -------------------------------------------------------------
    console.log('\n👉 [2/5] Kiểm thử Lớp 3: Stored Procedure & Ràng buộc BR02 (Tên duy nhất)...');

    // Test 2.1: Chặn trùng khóa chính MAVT (trên TM01)
    let pkDuplicateCaught = false;
    try {
      await materialRepository.create({
        mavt: 'TM01',
        tenvt: 'Vật tư hoàn toàn khác',
        dvt: 'Bao',
        soluongton: 10
      });
    } catch (err) {
      pkDuplicateCaught = err.number === 50001 || err.number === 2627 || err.message.includes('Mã vật tư đã tồn tại');
    }
    assert(pkDuplicateCaught, 'sp_Vattu_Create chặn tạo vật tư khi trùng khóa chính MAVT (TM01)');

    // Test 2.2: Chặn trùng TENVT đã có trong hệ thống (BR02 trên TM01)
    let br02CreateCaught = false;
    try {
      await materialRepository.create({
        mavt: 'VT99',
        tenvt: 'Vật tư test sạch 01',
        dvt: 'Bao',
        soluongton: 10
      });
    } catch (err) {
      br02CreateCaught = err.number === 50001 || err.number === 2627 || err.message.includes('BR02') || err.message.includes('Tên vật tư đã tồn tại');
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

    // Test 2.4: Chặn cập nhật TENVT trùng với vật tư khác (BR02 với TM02)
    let br02UpdateCaught = false;
    try {
      await materialRepository.update('VT99', {
        tenvt: 'Vật tư test sạch 02',
        dvt: 'Cây',
        soluongton: 50
      });
    } catch (err) {
      br02UpdateCaught = err.number === 50001 || err.number === 2627 || err.message.includes('BR02') || err.message.includes('Tên vật tư đã tồn tại');
    }
    assert(br02UpdateCaught, 'sp_Vattu_Update chặn cập nhật khi Tên vật tư trùng với vật tư khác (BR02)');

    // Test 2.5: Cập nhật thành công thông tin hợp lệ
    let updatedVt = null;
    try {
      await materialRepository.update('VT99', {
        tenvt: 'Ống nhựa Tiền Phong D110',
        dvt: 'Ống',
        soluongton: 60
      });
      updatedVt = await materialRepository.getById('VT99');
    } catch (err) {
      console.error('Lỗi cập nhật VT99:', err.message);
    }
    assert(updatedVt && (updatedVt.TENVT || updatedVt.tenvt) === 'Ống nhựa Tiền Phong D110',
      'sp_Vattu_Update cập nhật thành công tên và ĐVT mới');

    // -------------------------------------------------------------
    // TEST SUITE 3: RÀNG BUỘC BR11 (CHẶN XÓA VẬT TƯ ĐÃ CÓ GIAO DỊCH)
    // -------------------------------------------------------------
    console.log('\n👉 [3/5] Kiểm thử Ràng buộc BR11: Chặn xóa vật tư đã có giao dịch kho...');

    let br11TM01Caught = false;
    try {
      await materialRepository.delete('TM01');
    } catch (err) {
      br11TM01Caught = isBlockedDelete(err, ['FK_CTDDH_Vattu', 'FK_CTPN_Vattu', 'FK_CTPX_Vattu']);
    }
    assert(br11TM01Caught, 'sp_Vattu_Delete chặn xóa TM01 vì đã có giao dịch kho (CTDDH/CTPN/CTPX)');

    let br11TM02Caught = false;
    try {
      await materialRepository.delete('TM02');
    } catch (err) {
      br11TM02Caught = isBlockedDelete(err, ['FK_CTDDH_Vattu', 'FK_CTPN_Vattu', 'FK_CTPX_Vattu']);
    }
    assert(br11TM02Caught, 'sp_Vattu_Delete chặn xóa TM02 vì đã có giao dịch kho');

    let br11TM03Caught = false;
    try {
      await materialRepository.delete('TM03');
    } catch (err) {
      br11TM03Caught = isBlockedDelete(err, ['FK_CTDDH_Vattu', 'FK_CTPN_Vattu']);
    }
    assert(br11TM03Caught, 'sp_Vattu_Delete chặn xóa TM03 vì đã có giao dịch kho');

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

    await materialService.createMaterial({
      mavt: 'VT98',
      tenvt: 'Dây cáp điện Cadivi Gốc',
      dvt: 'Cuộn',
      soluongton: 15
    });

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

    await materialService.deleteMaterial('VT98', mockSession);
    assert(mockSession.materialUndoAction && mockSession.materialUndoAction.action === 'DELETE',
      'Lưu vết thao tác DELETE vào session');

    const checkVT98AfterDelete = await materialRepository.getById('VT98');
    assert(checkVT98AfterDelete === null, 'VT98 đã bị xóa khỏi CSDL');

    await materialService.undoMaterial(mockSession);
    const restoredVT98 = await materialRepository.getById('VT98');
    assert(restoredVT98 && restoredVT98.MAVT === 'VT98' && restoredVT98.TENVT === 'Dây cáp điện Cadivi Gốc',
      'Undo thao tác DELETE thành công: VT98 được phục hồi nguyên vẹn vào CSDL');

    let doubleUndoCaught = false;
    try {
      await materialService.undoMaterial(mockSession);
    } catch (err) {
      doubleUndoCaught = err.status === 400 || err.message.includes('Không có thao tác');
    }
    assert(doubleUndoCaught, 'Chặn Undo lần 2 liên tiếp (đảm bảo đúng quy chuẩn phục hồi chính xác 1 bước)');

    // -------------------------------------------------------------
    // TEST SUITE 5: TRUY VẤN DANH SÁCH VÀ CHI TIẾT
    // -------------------------------------------------------------
    console.log('\n👉 [5/5] Kiểm thử Truy vấn danh sách và chi tiết...');

    const allMaterials = await materialService.getAllMaterials();
    assert(Array.isArray(allMaterials) && allMaterials.length >= 3,
      `sp_Vattu_GetAll trả về danh sách đầy đủ (${allMaterials.length} loại vật tư)`);

    const tm01InList = allMaterials.find(m => m.MAVT === 'TM01');
    assert(tm01InList && tm01InList.DA_PHAT_SINH_GIAO_DICH === 1,
      'Cờ hiệu DA_PHAT_SINH_GIAO_DICH của TM01 chính xác bằng 1 (khóa xóa)');

    const tm01Detail = await materialRepository.getById('TM01');
    assert(tm01Detail && tm01Detail.MAVT === 'TM01' && tm01Detail.TENVT === 'Vật tư test sạch 01',
      'sp_Vattu_GetById lấy chính xác thông tin TM01');

    // -------------------------------------------------------------
    // TỔNG KẾT
    // -------------------------------------------------------------
    console.log('\n===============================================================');
    console.log(`🎉 TỔNG KẾT: ĐẠT ${passedTests}/${totalTests} KIỂM THỬ (${Math.round(passedTests / totalTests * 100)}% SUCCESS)`);
    console.log('===============================================================');

  } catch (err) {
    console.error('❌ Lỗi không mong muốn khi chạy kiểm thử:', err);
    process.exitCode = 1;
  } finally {
    if (pool) {
      try { await cleanupFixtures(pool); } catch (_) {}
    }
    process.exit(passedTests === totalTests && !process.exitCode ? 0 : 1);
  }
}

runTests();
