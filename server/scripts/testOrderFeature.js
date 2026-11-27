// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/scripts/testOrderFeature.js
// Script kiểm thử tự động toàn diện chức năng Đơn Đặt Hàng (Mục 1.3)
// Kiểm tra: RULE 01 (JSON OPENJSON), RULE 02 (Transaction), RULE 03 (req.user.manv), BR03, Chặn xóa có phiếu nhập
// ====================================================================================

require('dotenv').config();
const { getPool, sql } = require('../config/database');
const { validateCreate, validateUpdate } = require('../validators/orderValidator');
const orderRepository = require('../repositories/orderRepository');
const orderService = require('../services/orderService');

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
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG CHỨC NĂNG ĐƠN ĐẶT HÀNG (MỤC 1.3)');
  console.log('===============================================================\n');

  try {
    const pool = await getPool();

    // -------------------------------------------------------------
    // TEST SUITE 1: TẦNG VALIDATOR (LỚP 2 VALIDATION & RULE 03)
    // -------------------------------------------------------------
    console.log('👉 [1/6] Kiểm thử Lớp 2: Validator Middleware (Ràng buộc đầu vào & RULE 03)...');

    // Test 1.1: RULE 03 - Tự động loại bỏ manv từ client body để chống mạo danh
    const reqWithManv = {
      body: {
        masoDDH: 'DDH99999',
        nhaCC: 'NCC Test',
        manv: 9999, // Cố tình mạo danh
        details: [{ mavt: 'VT01', soluong: 10, dongia: 50000 }]
      }
    };
    let nextCalled = false;
    validateCreate(reqWithManv, {}, () => { nextCalled = true; });
    assert(reqWithManv.body.manv === undefined, 'RULE 03: Validator loại bỏ hoàn toàn req.body.manv để chống mạo danh');
    assert(nextCalled === true, 'Validator cho phép tiếp tục khi dữ liệu hợp lệ');

    // Test 1.2: Chặn khi masoDDH để trống
    let errNoMaso = null;
    validateCreate({ body: { masoDDH: '', nhaCC: 'NCC Test', details: [{ mavt: 'VT01', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNoMaso = { code, ...data }; } })
    }, () => {});
    assert(errNoMaso && errNoMaso.code === 400 && errNoMaso.errorCode === 'INVALID_MASODDH',
      'Validator chặn thêm mới khi Mã số đơn đặt hàng để trống');

    // Test 1.3: Chặn khi masoDDH dài hơn 8 ký tự
    let errLongMaso = null;
    validateCreate({ body: { masoDDH: 'DDH123456789', nhaCC: 'NCC Test', details: [{ mavt: 'VT01', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errLongMaso = { code, ...data }; } })
    }, () => {});
    assert(errLongMaso && errLongMaso.code === 400 && errLongMaso.errorCode === 'INVALID_MASODDH',
      'Validator chặn thêm mới khi Mã số đơn đặt hàng dài > 8 ký tự');

    // Test 1.4: Chặn khi nhaCC để trống
    let errNoNhaCC = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: '   ', details: [{ mavt: 'VT01', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNoNhaCC = { code, ...data }; } })
    }, () => {});
    assert(errNoNhaCC && errNoNhaCC.code === 400 && errNoNhaCC.errorCode === 'INVALID_NHACC',
      'Validator chặn thêm mới khi Tên nhà cung cấp để trống');

    // Test 1.5: Chặn khi mảng details rỗng
    let errEmptyDetails = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [] } }, {
      status: (code) => ({ json: (data) => { errEmptyDetails = { code, ...data }; } })
    }, () => {});
    assert(errEmptyDetails && errEmptyDetails.code === 400 && errEmptyDetails.errorCode === 'EMPTY_DETAILS',
      'Validator chặn thêm mới khi đơn đặt hàng không có dòng chi tiết nào');

    // Test 1.6: Chặn khi một dòng chi tiết thiếu mavt
    let errNoMavt = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [{ mavt: '', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNoMavt = { code, ...data }; } })
    }, () => {});
    assert(errNoMavt && errNoMavt.code === 400 && errNoMavt.errorCode === 'INVALID_DETAIL_MAVT',
      'Validator chặn khi dòng chi tiết để trống mã vật tư');

    // Test 1.7: Chặn khi số lượng <= 0 (BR03)
    let errNegativeQty = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [{ mavt: 'VT01', soluong: -5, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNegativeQty = { code, ...data }; } })
    }, () => {});
    assert(errNegativeQty && errNegativeQty.code === 400 && errNegativeQty.errorCode === 'INVALID_DETAIL_SOLUONG',
      'Validator chặn khi số lượng đặt <= 0 (BR03)');

    // Test 1.8: Chặn khi đơn giá < 0 (BR03)
    let errNegativePrice = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [{ mavt: 'VT01', soluong: 10, dongia: -100 }] } }, {
      status: (code) => ({ json: (data) => { errNegativePrice = { code, ...data }; } })
    }, () => {});
    assert(errNegativePrice && errNegativePrice.code === 400 && errNegativePrice.errorCode === 'INVALID_DETAIL_DONGIA',
      'Validator chặn khi đơn giá đặt < 0 (BR03)');

    // Test 1.9: Chặn khi trùng mã vật tư trong cùng một đơn
    let errDuplicateMavt = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [
      { mavt: 'VT01', soluong: 10, dongia: 50000 },
      { mavt: 'VT01', soluong: 20, dongia: 55000 }
    ] } }, {
      status: (code) => ({ json: (data) => { errDuplicateMavt = { code, ...data }; } })
    }, () => {});
    assert(errDuplicateMavt && errDuplicateMavt.code === 400 && errDuplicateMavt.errorCode === 'DUPLICATE_DETAIL_MAVT',
      'Validator chặn khi đơn hàng có 2 dòng chọn cùng 1 mã vật tư');

    // -------------------------------------------------------------
    // TEST SUITE 2: TẦNG STORED PROCEDURE (LỚP 3 DATABASE & RULE 01, 02)
    // -------------------------------------------------------------
    console.log('\n👉 [2/6] Kiểm thử Lớp 3: Stored Procedure & Transaction nguyên tử...');

    // Test 2.1: sp_DatHang_Create chặn khi trùng khóa chính MasoDDH
    let errDuplicatePK = null;
    try {
      await pool.request()
        .input('MasoDDH', sql.NChar(8), 'DDH00001') // Đã có trong seed data
        .input('NGAY', sql.Date, '2024-05-01')
        .input('NhaCC', sql.NVarChar(100), 'NCC Trùng')
        .input('MANV', sql.Int, 1)
        .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'VT01', soluong: 10, dongia: 50000 }]))
        .execute('dbo.sp_DatHang_Create');
    } catch (e) {
      errDuplicatePK = e;
    }
    assert(errDuplicatePK && (errDuplicatePK.number === 50001 || errDuplicatePK.message.includes('đã tồn tại')),
      'sp_DatHang_Create chặn tạo đơn khi trùng khóa chính MasoDDH (DDH00001)');

    // Test 2.2: sp_DatHang_Create chặn khi vật tư không tồn tại trong bảng Vattu
    let errNonExistVT = null;
    try {
      await pool.request()
        .input('MasoDDH', sql.NChar(8), 'TEST9999')
        .input('NGAY', sql.Date, '2024-05-01')
        .input('NhaCC', sql.NVarChar(100), 'NCC Test')
        .input('MANV', sql.Int, 1)
        .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'VTZZ', soluong: 10, dongia: 50000 }]))
        .execute('dbo.sp_DatHang_Create');
    } catch (e) {
      errNonExistVT = e;
    }
    assert(errNonExistVT && (errNonExistVT.number === 50001 || errNonExistVT.message.includes('không tồn tại')),
      'sp_DatHang_Create chặn tạo đơn khi vật tư không tồn tại trong danh mục (VTZZ)');

    // Dọn dẹp đơn TESTDD01 nếu còn sót từ lần chạy trước
    await pool.request().query("DELETE FROM dbo.CTDDH WHERE MasoDDH = 'TESTDD01'; DELETE FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01';");

    // Test 2.3: sp_DatHang_Create tạo thành công đơn đặt hàng Master-Detail qua chuỗi JSON
    let createSuccess = false;
    try {
      const detailsTest = [
        { mavt: 'VT01', soluong: 40, dongia: 85000 },
        { mavt: 'VT02', soluong: 60, dongia: 16000 }
      ];
      await orderRepository.create({
        masoDDH: 'TESTDD01',
        ngay: '2026-11-01',
        nhaCC: 'Công ty Xi Măng Sài Gòn',
        manv: 1,
        details: detailsTest
      });
      createSuccess = true;
    } catch (e) {
      console.error('Lỗi tạo đơn test:', e.message);
    }
    assert(createSuccess === true, 'sp_DatHang_Create tạo thành công đơn đặt hàng Master-Detail TESTDD01');

    // Test 2.4: Kiểm tra bản ghi đã được ghi nguyên tử vào cả DatHang và CTDDH
    const checkMaster = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01'");
    const checkDetails = await pool.request().query("SELECT * FROM dbo.CTDDH WHERE MasoDDH = 'TESTDD01'");
    assert(checkMaster.recordset.length === 1, 'Bản ghi Master TESTDD01 tồn tại chính xác trong DatHang');
    assert(checkDetails.recordset.length === 2, '2 bản ghi Detail của TESTDD01 được ghi đầy đủ vào CTDDH');

    // -------------------------------------------------------------
    // TEST SUITE 3: RÀNG BUỘC KHÓA NGOẠI & CHẶN XÓA ĐƠN HÀNG (BR11)
    // -------------------------------------------------------------
    console.log('\n👉 [3/6] Kiểm thử Ràng buộc Khóa ngoại & Chặn xóa đơn hàng...');

    // Test 3.1: sp_DatHang_Delete chặn xóa DDH00001 vì đã phát sinh phiếu nhập PN000001
    let errDeleteDDH1 = null;
    try {
      await orderRepository.delete('DDH00001');
    } catch (e) {
      errDeleteDDH1 = e;
    }
    assert(errDeleteDDH1 && (errDeleteDDH1.number === 50001 || errDeleteDDH1.message.includes('phiếu nhập kho')),
      'sp_DatHang_Delete chặn xóa DDH00001 vì đã phát sinh phiếu nhập kho (PN000001)');

    // Test 3.2: sp_DatHang_Delete chặn xóa DDH00002 vì đã phát sinh phiếu nhập PN000002
    let errDeleteDDH2 = null;
    try {
      await orderRepository.delete('DDH00002');
    } catch (e) {
      errDeleteDDH2 = e;
    }
    assert(errDeleteDDH2 && (errDeleteDDH2.number === 50001 || errDeleteDDH2.message.includes('phiếu nhập kho')),
      'sp_DatHang_Delete chặn xóa DDH00002 vì đã phát sinh phiếu nhập kho (PN000002)');

    // Test 3.3: Cho phép xóa đơn hàng TESTDD01 chưa có phiếu nhập kho
    let deleteTestSuccess = false;
    try {
      await orderRepository.delete('TESTDD01');
      deleteTestSuccess = true;
    } catch (e) {
      console.error('Lỗi xóa đơn test:', e.message);
    }
    assert(deleteTestSuccess === true, 'sp_DatHang_Delete cho phép xóa đơn hàng TESTDD01 chưa có phiếu nhập kho');

    // Test 3.4: Xác nhận xóa sạch cả Master và Details
    const checkAfterDeleteMaster = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01'");
    const checkAfterDeleteDetails = await pool.request().query("SELECT * FROM dbo.CTDDH WHERE MasoDDH = 'TESTDD01'");
    assert(checkAfterDeleteMaster.recordset.length === 0, 'Bản ghi Master TESTDD01 đã bị xóa khỏi DatHang');
    assert(checkAfterDeleteDetails.recordset.length === 0, 'Toàn bộ chi tiết CTDDH của TESTDD01 đã được dọn sạch');

    // -------------------------------------------------------------
    // TEST SUITE 4: TRUY VẤN DANH SÁCH & CHI TIẾT MASTER-DETAIL
    // -------------------------------------------------------------
    console.log('\n👉 [4/6] Kiểm thử Truy vấn danh sách và chi tiết Master-Detail...');

    // Test 4.1: sp_DatHang_GetAll trả về danh sách có đơn hàng
    const ordersList = await orderRepository.getAll();
    assert(Array.isArray(ordersList) && ordersList.length >= 3, `sp_DatHang_GetAll trả về ${ordersList.length} đơn đặt hàng`);

    // Test 4.2: Cờ hiệu DA_CO_PHIEU_NHAP và TRANG_THAI_NHAP 3 mức
    const ddh1 = ordersList.find(o => (o.MasoDDH || '').trim() === 'DDH00001');
    const ddh2 = ordersList.find(o => (o.MasoDDH || '').trim() === 'DDH00002');
    const ddh5 = ordersList.find(o => (o.MasoDDH || '').trim() === 'DDH00005');
    assert(ddh1 && ddh1.DA_CO_PHIEU_NHAP === 1, 'Cờ hiệu DA_CO_PHIEU_NHAP của DDH00001 chính xác bằng 1 (khóa xóa)');
    assert(ddh1 && ddh1.TRANG_THAI_NHAP === 'DA_NHAP_DU', 'sp_DatHang_GetAll: DDH00001 có TRANG_THAI_NHAP = DA_NHAP_DU');
    assert(ddh2 && ddh2.TRANG_THAI_NHAP === 'NHAP_MOT_PHAN', 'sp_DatHang_GetAll: DDH00002 có TRANG_THAI_NHAP = NHAP_MOT_PHAN');
    assert(ddh5 && ddh5.TRANG_THAI_NHAP === 'CHUA_NHAP', 'sp_DatHang_GetAll: DDH00005 có TRANG_THAI_NHAP = CHUA_NHAP');

    // Test 4.3: Tổng số lượng đặt và tổng tiền của DDH00001 được tính toán chính xác
    assert(ddh1 && Number(ddh1.TongTien) > 0 && Number(ddh1.SoMatHang) === 2, 'Tổng trị giá TongTien và SoMatHang của DDH00001 được tổng hợp chính xác');

    // Test 4.4: sp_DatHang_GetById trả về đúng 2 recordsets kèm TRANG_THAI_NHAP
    const ddh1Details = await orderRepository.getById('DDH00001');
    const ddh2Details = await orderRepository.getById('DDH00002');
    assert(ddh1Details !== null && (ddh1Details.MasoDDH || '').trim() === 'DDH00001', 'sp_DatHang_GetById trả về đúng Master đơn hàng DDH00001');
    assert(ddh1Details.TRANG_THAI_NHAP === 'DA_NHAP_DU' && ddh2Details.TRANG_THAI_NHAP === 'NHAP_MOT_PHAN',
      'sp_DatHang_GetById trả về chính xác TRANG_THAI_NHAP (DA_NHAP_DU / NHAP_MOT_PHAN)');
    assert(Array.isArray(ddh1Details.details) && ddh1Details.details.length === 2, 'sp_DatHang_GetById trả về đầy đủ 2 mặt hàng chi tiết trong details');

    // Test 4.5: orderService.getOrderById ném lỗi 404 khi không tìm thấy đơn
    let errNotFound = null;
    try {
      await orderService.getOrderById('DDH_FAKE');
    } catch (e) {
      errNotFound = e;
    }
    assert(errNotFound && errNotFound.status === 404, 'orderService.getOrderById ném lỗi 404 khi mã đơn không tồn tại');

    // -------------------------------------------------------------
    // TEST SUITE 5: CHỈNH SỬA ĐƠN ĐẶT HÀNG (UPDATE & BR11)
    // -------------------------------------------------------------
    console.log('\n👉 [5/6] Kiểm thử Chỉnh sửa Đơn đặt hàng (Update & BR11)...');

    // Test 5.1: validateUpdate - Loại bỏ manv và chặn khi nhà cung cấp trống
    const reqUpdateManv = { body: { nhaCC: '   ', manv: 9999, details: [{ mavt: 'VT01', soluong: 5, dongia: 20000 }] } };
    let errUpdateNhaCC = null;
    validateUpdate(reqUpdateManv, {
      status: (code) => ({ json: (data) => { errUpdateNhaCC = { code, ...data }; } })
    }, () => {});
    assert(reqUpdateManv.body.manv === undefined, 'validateUpdate: Loại bỏ hoàn toàn req.body.manv');
    assert(errUpdateNhaCC && errUpdateNhaCC.code === 400 && errUpdateNhaCC.errorCode === 'INVALID_NHACC',
      'validateUpdate: Chặn cập nhật khi tên nhà cung cấp để trống');

    // Test 5.2: validateUpdate - Chặn khi mảng chi tiết rỗng hoặc số lượng không hợp lệ
    let errUpdateDetails = null;
    validateUpdate({ body: { nhaCC: 'NCC Test', details: [] } }, {
      status: (code) => ({ json: (data) => { errUpdateDetails = { code, ...data }; } })
    }, () => {});
    assert(errUpdateDetails && errUpdateDetails.code === 400 && errUpdateDetails.errorCode === 'EMPTY_DETAILS',
      'validateUpdate: Chặn cập nhật khi danh sách chi tiết rỗng');

    // Test 5.3: sp_DatHang_Update chặn sửa đơn DDH00001 vì đã phát sinh phiếu nhập
    let errUpdateDDH1 = null;
    try {
      await orderRepository.update('DDH00001', {
        ngay: '2024-05-01',
        nhaCC: 'NCC Moi',
        details: [{ mavt: 'VT01', soluong: 10, dongia: 50000 }]
      });
    } catch (e) {
      errUpdateDDH1 = e;
    }
    assert(errUpdateDDH1 && (errUpdateDDH1.number === 50001 || errUpdateDDH1.message.includes('phiếu nhập kho')),
      'sp_DatHang_Update chặn cập nhật DDH00001 vì đã phát sinh phiếu nhập kho (BR11)');

    // Dọn dẹp đơn TESTDD02 nếu còn sót
    await pool.request().query("DELETE FROM dbo.CTDDH WHERE MasoDDH = 'TESTDD02'; DELETE FROM dbo.DatHang WHERE MasoDDH = 'TESTDD02';");

    // Tạo đơn TESTDD02 chưa có phiếu nhập
    await orderRepository.create({
      masoDDH: 'TESTDD02',
      ngay: '2026-11-01',
      nhaCC: 'Nhà Cung Cấp Ban Đầu',
      manv: 1,
      details: [{ mavt: 'VT01', soluong: 10, dongia: 85000 }]
    });

    // Test 5.4: sp_DatHang_Update cho phép sửa đơn TESTDD02 khi chưa có phiếu nhập
    let updateSuccess = false;
    try {
      await orderRepository.update('TESTDD02', {
        ngay: '2026-11-05',
        nhaCC: 'Nhà Cung Cấp Đã Cập Nhật',
        details: [
          { mavt: 'VT01', soluong: 25, dongia: 90000 },
          { mavt: 'VT02', soluong: 15, dongia: 20000 }
        ]
      });
      updateSuccess = true;
    } catch (e) {
      console.error('Lỗi cập nhật TESTDD02:', e.message);
    }
    assert(updateSuccess === true, 'sp_DatHang_Update cập nhật thành công đơn TESTDD02 (chưa có phiếu nhập)');

    // Test 5.5: Kiểm tra dữ liệu sau cập nhật trong DatHang và CTDDH
    const updatedOrder = await orderRepository.getById('TESTDD02');
    assert(updatedOrder && updatedOrder.NhaCC === 'Nhà Cung Cấp Đã Cập Nhật', 'Thông tin Master Nhà Cung Cấp đã được cập nhật chính xác');
    assert(updatedOrder && Array.isArray(updatedOrder.details) && updatedOrder.details.length === 2, '2 dòng chi tiết mới được ghi đè chính xác vào CTDDH');

    // Dọn dẹp TESTDD02 qua SP để hoàn tác tồn kho chính xác
    await orderRepository.delete('TESTDD02');

    // -------------------------------------------------------------
    // TEST SUITE 6: CƠ CHẾ PHỤC HỒI (UNDO) 1 BƯỚC GẦN NHẤT
    // -------------------------------------------------------------
    console.log('\n👉 [6/6] Kiểm thử Cơ chế Phục hồi (Undo) 1 bước gần nhất...');

    const mockSession = {};

    // Test 6.1: Phục hồi sau khi CREATE (Hoàn tác lập đơn -> Xóa đơn vừa tạo)
    await pool.request().query("DELETE FROM dbo.CTDDH WHERE MasoDDH = 'TESTUN01'; DELETE FROM dbo.DatHang WHERE MasoDDH = 'TESTUN01';");
    await orderService.createOrder({
      masoDDH: 'TESTUN01',
      ngay: '2026-11-01',
      nhaCC: 'NCC Undo Create',
      manv: 1,
      details: [{ mavt: 'VT01', soluong: 10, dongia: 50000 }]
    }, mockSession);

    assert(mockSession.orderUndoAction && mockSession.orderUndoAction.action === 'CREATE',
      'orderService.createOrder lưu vết Undo CREATE vào session thành công');

    const undoCreateResult = await orderService.undoOrder(mockSession);
    assert(undoCreateResult && undoCreateResult.action === 'CREATE', 'orderService.undoOrder thực thi hoàn tác CREATE thành công');
    const checkUndoCreateDB = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTUN01'");
    assert(checkUndoCreateDB.recordset.length === 0, 'Đơn hàng TESTUN01 đã bị xóa khỏi CSDL sau khi Undo CREATE');
    assert(mockSession.orderUndoAction === null, 'Trạng thái session.orderUndoAction được đặt về null để chống Undo lần 2');

    // Test 6.2: Phục hồi sau khi UPDATE (Hoàn tác cập nhật -> Khôi phục Master & Details cũ)
    await pool.request().query("DELETE FROM dbo.CTDDH WHERE MasoDDH = 'TESTUN02'; DELETE FROM dbo.DatHang WHERE MasoDDH = 'TESTUN02';");
    await orderService.createOrder({
      masoDDH: 'TESTUN02',
      ngay: '2026-11-01',
      nhaCC: 'Tên NCC Gốc',
      manv: 1,
      details: [{ mavt: 'VT01', soluong: 10, dongia: 50000 }]
    });

    // Thực hiện cập nhật có session
    await orderService.updateOrder('TESTUN02', {
      ngay: '2026-11-02',
      nhaCC: 'Tên NCC Đã Đổi',
      details: [
        { mavt: 'VT01', soluong: 99, dongia: 100000 },
        { mavt: 'VT02', soluong: 50, dongia: 20000 }
      ]
    }, mockSession);

    assert(mockSession.orderUndoAction && mockSession.orderUndoAction.action === 'UPDATE',
      'orderService.updateOrder lưu vết Undo UPDATE cùng chi tiết cũ vào session');

    const undoUpdateResult = await orderService.undoOrder(mockSession);
    assert(undoUpdateResult && undoUpdateResult.action === 'UPDATE', 'orderService.undoOrder thực thi hoàn tác UPDATE thành công');
    const checkUndoUpdateDB = await orderRepository.getById('TESTUN02');
    assert(checkUndoUpdateDB.NhaCC === 'Tên NCC Gốc', 'Nhà cung cấp đã được hoàn tác về giá trị gốc "Tên NCC Gốc"');
    assert(checkUndoUpdateDB.details.length === 1 && Number(checkUndoUpdateDB.details[0].SOLUONG) === 10,
      'Chi tiết CTDDH được hoàn tác về chính xác 1 dòng ban đầu (SL: 10)');

    // Test 6.3: Phục hồi sau khi DELETE (Hoàn tác xóa -> Tái tạo đơn và các chi tiết)
    await orderService.deleteOrder('TESTUN02', mockSession);
    assert(mockSession.orderUndoAction && mockSession.orderUndoAction.action === 'DELETE',
      'orderService.deleteOrder lưu vết Undo DELETE cùng snapshot đơn vào session');

    const checkDeletedDB = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTUN02'");
    assert(checkDeletedDB.recordset.length === 0, 'Đơn hàng TESTUN02 đã bị xóa tạm thời trước khi Undo');

    const undoDeleteResult = await orderService.undoOrder(mockSession);
    assert(undoDeleteResult && undoDeleteResult.action === 'DELETE', 'orderService.undoOrder thực thi hoàn tác DELETE thành công');
    const checkRestoredDB = await orderRepository.getById('TESTUN02');
    assert(checkRestoredDB !== null && checkRestoredDB.NhaCC === 'Tên NCC Gốc', 'Đơn hàng TESTUN02 đã được phục hồi đầy đủ sau khi Undo DELETE');
    assert(checkRestoredDB.details.length === 1, 'Chi tiết CTDDH được tái tạo đầy đủ sau khi Undo DELETE');

    // Dọn dẹp TESTUN02 qua SP để hoàn tác tồn kho chính xác
    await orderRepository.delete('TESTUN02');

    // Test 6.4: Chặn Undo lần 2 liên tiếp (ném lỗi 400)
    let errDoubleUndo = null;
    try {
      await orderService.undoOrder(mockSession);
    } catch (e) {
      errDoubleUndo = e;
    }
    assert(errDoubleUndo && errDoubleUndo.status === 400, 'orderService.undoOrder chặn và ném lỗi 400 khi không còn thao tác để phục hồi');

    // Test 6.5: getUndoState phản hồi chính xác trạng thái canUndo
    const stateEmpty = orderService.getUndoState(mockSession);
    assert(stateEmpty.canUndo === false && stateEmpty.lastAction === null, 'getUndoState trả về canUndo=false khi session rỗng');

    mockSession.orderUndoAction = { action: 'CREATE', description: 'Test action' };
    const stateActive = orderService.getUndoState(mockSession);
    assert(stateActive.canUndo === true && stateActive.lastAction.description === 'Test action',
      'getUndoState trả về canUndo=true khi session có thao tác lưu vết');

    // -------------------------------------------------------------
    // TEST SUITE 7: CẬP NHẬT TỒN KHO VẬT TƯ (Soluongton) & CHỐNG ÂM KHO
    // -------------------------------------------------------------
    console.log('\n👉 [7/7] Kiểm thử Cập nhật Tồn kho (Vattu.Soluongton) & Hướng 2 với Phiếu nhập...');

    const getStock = async (mavt) => {
      const res = await pool.request()
        .input('MAVT', sql.NChar(4), mavt)
        .query('SELECT Soluongton FROM dbo.Vattu WHERE MAVT = @MAVT');
      return Number(res.recordset[0].Soluongton);
    };

    // Dọn sạch nếu còn dữ liệu test cũ
    await pool.request().query(`
      DELETE FROM dbo.CTPN WHERE MAPN IN ('TESTPN98', 'TESTPN99');
      DELETE FROM dbo.PhieuNhap WHERE MAPN IN ('TESTPN98', 'TESTPN99');
      DELETE FROM dbo.CTDDH WHERE MasoDDH = 'TESTST01';
      DELETE FROM dbo.DatHang WHERE MasoDDH = 'TESTST01';
    `);

    const initVT01 = await getStock('VT01');
    const initVT02 = await getStock('VT02');

    // Test 7.1: Tạo đơn đặt hàng 10 VT01 -> Soluongton VT01 tăng +10
    await orderService.createOrder({
      masoDDH: 'TESTST01',
      ngay: '2026-11-27',
      nhaCC: 'NCC Kiểm Tra Tồn',
      manv: 1,
      details: [{ mavt: 'VT01', soluong: 10, dongia: 85000 }]
    }, mockSession);

    assert((await getStock('VT01')) === initVT01 + 10,
      `sp_DatHang_Create tăng tồn kho VT01 thêm +10 (${initVT01} -> ${initVT01 + 10})`);

    // Test 7.2: Lập Phiếu nhập một phần rồi nhập đủ kiểm tra chuyển đổi 3 trạng thái & không cộng trùng tồn kho (Hướng 2)
    await pool.request()
      .input('MAPN', sql.NChar(8), 'TESTPN99')
      .input('MasoDDH', sql.NVarChar(8), 'TESTST01')
      .input('MANV', sql.Int, 1)
      .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'VT01', soluong: 4, dongia: 85000 }]))
      .execute('dbo.sp_PhieuNhap_Create');

    const stPartial = await orderRepository.getById('TESTST01');
    assert(stPartial && stPartial.TRANG_THAI_NHAP === 'NHAP_MOT_PHAN' && (await getStock('VT01')) === initVT01 + 10,
      'Nhập 4/10 -> TRANG_THAI_NHAP = NHAP_MOT_PHAN và tồn kho VT01 không bị cộng trùng');

    await pool.request()
      .input('MAPN', sql.NChar(8), 'TESTPN98')
      .input('MasoDDH', sql.NVarChar(8), 'TESTST01')
      .input('MANV', sql.Int, 1)
      .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'VT01', soluong: 6, dongia: 85000 }]))
      .execute('dbo.sp_PhieuNhap_Create');

    const stFull = await orderRepository.getById('TESTST01');
    assert(stFull && stFull.TRANG_THAI_NHAP === 'DA_NHAP_DU' && (await getStock('VT01')) === initVT01 + 10,
      'Nhập tiếp 6/10 -> TRANG_THAI_NHAP = DA_NHAP_DU và tồn kho VT01 vẫn chuẩn +10');

    // Xóa 2 phiếu nhập test không trừ nhầm tồn kho
    await pool.request().input('MAPN', sql.NChar(8), 'TESTPN98').execute('dbo.sp_PhieuNhap_Delete');
    await pool.request().input('MAPN', sql.NChar(8), 'TESTPN99').execute('dbo.sp_PhieuNhap_Delete');

    const stBackToEmpty = await orderRepository.getById('TESTST01');
    assert(stBackToEmpty && stBackToEmpty.TRANG_THAI_NHAP === 'CHUA_NHAP' && (await getStock('VT01')) === initVT01 + 10,
      'Xóa phiếu nhập -> TRANG_THAI_NHAP quay về CHUA_NHAP và không trừ nhầm tồn kho');

    // Test 7.3: Cập nhật đơn TESTST01 (VT01: 10 -> 4, thêm VT02: 15) -> VT01 tăng +4, VT02 tăng +15 so với ban đầu
    await orderService.updateOrder('TESTST01', {
      ngay: '2026-11-27',
      nhaCC: 'NCC Kiểm Tra Tồn',
      details: [
        { mavt: 'VT01', soluong: 4, dongia: 85000 },
        { mavt: 'VT02', soluong: 15, dongia: 16000 }
      ]
    }, mockSession);

    assert((await getStock('VT01')) === initVT01 + 4 && (await getStock('VT02')) === initVT02 + 15,
      'sp_DatHang_Update điều chỉnh tồn kho chính xác theo chênh lệch ròng (VT01: +4, VT02: +15)');

    // Test 7.4: Undo UPDATE -> tồn kho quay về (+10 VT01, +0 VT02)
    await orderService.undoOrder(mockSession);
    assert((await getStock('VT01')) === initVT01 + 10 && (await getStock('VT02')) === initVT02,
      'Undo UPDATE khôi phục tồn kho chính xác về trạng thái trước sửa');

    // Test 7.5: Chặn UPDATE & DELETE khi tồn kho hiện tại không đủ hoàn tác (tránh âm kho)
    await pool.request()
      .input('MAVT', sql.NChar(4), 'VT01')
      .query('UPDATE dbo.Vattu SET Soluongton = 3 WHERE MAVT = @MAVT');

    let errUpdateNegativeStock = null;
    try {
      await orderRepository.update('TESTST01', {
        ngay: '2026-11-27',
        nhaCC: 'NCC Kiểm Tra Tồn',
        details: [{ mavt: 'VT01', soluong: 5, dongia: 85000 }] // Delta = -5, tồn hiện tại 3 -> 3 - 5 = -2 < 0
      });
    } catch (e) {
      errUpdateNegativeStock = e;
    }
    assert(errUpdateNegativeStock && errUpdateNegativeStock.number === 50001 && (await getStock('VT01')) === 3,
      'sp_DatHang_Update chặn điều chỉnh giảm gây âm kho và rollback nguyên vẹn');

    let errDeleteNegativeStock = null;
    try {
      await orderRepository.delete('TESTST01'); // Cần trừ 10 nhưng tồn chỉ còn 3
    } catch (e) {
      errDeleteNegativeStock = e;
    }
    assert(errDeleteNegativeStock && errDeleteNegativeStock.number === 50001 && (await getStock('VT01')) === 3,
      'sp_DatHang_Delete chặn xóa đơn khi tồn kho không đủ để hoàn tác');

    // Khôi phục lại tồn kho VT01 trước khi xóa sạch TESTST01
    await pool.request()
      .input('MAVT', sql.NChar(4), 'VT01')
      .input('SL', sql.Int, initVT01 + 10)
      .query('UPDATE dbo.Vattu SET Soluongton = @SL WHERE MAVT = @MAVT');

    // Test 7.6: Xóa đơn TESTST01 và Undo DELETE -> tồn kho trừ rồi cộng lại chính xác
    await orderService.deleteOrder('TESTST01', mockSession);
    assert((await getStock('VT01')) === initVT01,
      'sp_DatHang_Delete trừ hoàn tác tồn kho VT01 về đúng giá trị ban đầu');

    await orderService.undoOrder(mockSession);
    assert((await getStock('VT01')) === initVT01 + 10,
      'Undo DELETE cộng lại tồn kho VT01 chính xác');

    // Dọn sạch TESTST01 qua SP để trả lại tồn kho ban đầu
    await orderRepository.delete('TESTST01');
    assert((await getStock('VT01')) === initVT01 && (await getStock('VT02')) === initVT02,
      'Sau khi dọn dẹp TESTST01, tồn kho VT01 và VT02 trở về nguyên trạng ban đầu');

    console.log('\n===============================================================');
    console.log(`🎉 TỔNG KẾT: ĐẠT ${passedTests}/${totalTests} KIỂM THỬ (${Math.round(passedTests/totalTests*100)}% SUCCESS)`);
    console.log('===============================================================');

  } catch (err) {
    console.error('❌ Lỗi ngoại lệ trong quá trình chạy kiểm thử:', err);
    process.exit(1);
  } finally {
    process.exit(passedTests === totalTests ? 0 : 1);
  }
}

runTests();
