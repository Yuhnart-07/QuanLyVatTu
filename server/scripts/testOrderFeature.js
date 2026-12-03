// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/scripts/testOrderFeature.js
// Script kiểm thử tự động toàn diện chức năng Đơn Đặt Hàng (Mục 1.3)
// Kiểm tra: RULE 01, RULE 02, RULE 03, BR03, BR07 (tồn kho ở Phiếu nhập), BR11
// Hoàn toàn cô lập bằng dữ liệu test tạm (không phụ thuộc seed data cứng)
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

async function cleanupFixtures(pool) {
  await pool.request().query(`
    DELETE FROM dbo.CTPN WHERE MAPN IN ('TESTPNF1', 'TESTPNP1', 'TESTPN98', 'TESTPN99');
    DELETE FROM dbo.PhieuNhap WHERE MAPN IN ('TESTPNF1', 'TESTPNP1', 'TESTPN98', 'TESTPN99');
    DELETE FROM dbo.CTDDH WHERE MasoDDH IN ('TESTORDF', 'TESTORDP', 'TESTORDE', 'TESTDD01', 'TESTDD02', 'TESTUN01', 'TESTUN02', 'TESTST01');
    DELETE FROM dbo.DatHang WHERE MasoDDH IN ('TESTORDF', 'TESTORDP', 'TESTORDE', 'TESTDD01', 'TESTDD02', 'TESTUN01', 'TESTUN02', 'TESTST01');
    DELETE FROM dbo.Vattu WHERE MAVT IN ('TO01', 'TO02');
    DELETE FROM dbo.Nhanvien WHERE MANV = 9901;
  `);
}

async function runTests() {
  console.log('===============================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG CHỨC NĂNG ĐƠN ĐẶT HÀNG (MỤC 1.3)');
  console.log('===============================================================\n');

  let pool = null;

  try {
    pool = await getPool();
    await cleanupFixtures(pool);

    // Tạo dữ liệu test nền cô lập hoàn toàn khỏi seed DB
    await pool.request().query(`
      INSERT INTO dbo.Nhanvien (MANV, HO, TEN, LUONG) VALUES (9901, N'Test', N'DatHang', 7000000);
      INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton) VALUES
        ('TO01', N'Vật tư test đơn hàng 01', N'Bao', 150),
        ('TO02', N'Vật tư test đơn hàng 02', N'Cây', 150);

      -- 1) Đơn TESTORDF: đã nhập đủ (2 mặt hàng)
      INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV) VALUES ('TESTORDF', '2026-11-01', N'NCC Test Đủ', 9901);
      INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA) VALUES
        ('TESTORDF', 'TO01', 10, 50000),
        ('TESTORDF', 'TO02', 20, 25000);
      INSERT INTO dbo.PhieuNhap (MAPN, NGAY, MasoDDH, MANV) VALUES ('TESTPNF1', '2026-11-02', 'TESTORDF', 9901);
      INSERT INTO dbo.CTPN (MAPN, MAVT, SOLUONG, DONGIA) VALUES
        ('TESTPNF1', 'TO01', 10, 50000),
        ('TESTPNF1', 'TO02', 20, 25000);

      -- 2) Đơn TESTORDP: nhập một phần
      INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV) VALUES ('TESTORDP', '2026-11-01', N'NCC Test Một Phần', 9901);
      INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA) VALUES ('TESTORDP', 'TO01', 10, 50000);
      INSERT INTO dbo.PhieuNhap (MAPN, NGAY, MasoDDH, MANV) VALUES ('TESTPNP1', '2026-11-02', 'TESTORDP', 9901);
      INSERT INTO dbo.CTPN (MAPN, MAVT, SOLUONG, DONGIA) VALUES ('TESTPNP1', 'TO01', 4, 50000);

      -- 3) Đơn TESTORDE: chưa nhập
      INSERT INTO dbo.DatHang (MasoDDH, NGAY, NhaCC, MANV) VALUES ('TESTORDE', '2026-11-01', N'NCC Test Chưa Nhập', 9901);
      INSERT INTO dbo.CTDDH (MasoDDH, MAVT, SOLUONG, DONGIA) VALUES ('TESTORDE', 'TO01', 8, 50000);
    `);

    // -------------------------------------------------------------
    // TEST SUITE 1: TẦNG VALIDATOR (LỚP 2 VALIDATION & RULE 03)
    // -------------------------------------------------------------
    console.log('👉 [1/7] Kiểm thử Lớp 2: Validator Middleware (Ràng buộc đầu vào & RULE 03)...');

    const reqWithManv = {
      body: {
        masoDDH: 'DDH99999',
        nhaCC: 'NCC Test',
        manv: 9999,
        details: [{ mavt: 'TO01', soluong: 10, dongia: 50000 }]
      }
    };
    let nextCalled = false;
    validateCreate(reqWithManv, {}, () => { nextCalled = true; });
    assert(reqWithManv.body.manv === undefined, 'RULE 03: Validator loại bỏ hoàn toàn req.body.manv để chống mạo danh');
    assert(nextCalled === true, 'Validator cho phép tiếp tục khi dữ liệu hợp lệ');

    let errNoMaso = null;
    validateCreate({ body: { masoDDH: '', nhaCC: 'NCC Test', details: [{ mavt: 'TO01', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNoMaso = { code, ...data }; } })
    }, () => {});
    assert(errNoMaso && errNoMaso.code === 400 && errNoMaso.errorCode === 'INVALID_MASODDH',
      'Validator chặn thêm mới khi Mã số đơn đặt hàng để trống');

    let errLongMaso = null;
    validateCreate({ body: { masoDDH: 'DDH123456789', nhaCC: 'NCC Test', details: [{ mavt: 'TO01', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errLongMaso = { code, ...data }; } })
    }, () => {});
    assert(errLongMaso && errLongMaso.code === 400 && errLongMaso.errorCode === 'INVALID_MASODDH',
      'Validator chặn thêm mới khi Mã số đơn đặt hàng dài > 8 ký tự');

    let errNoNhaCC = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: '   ', details: [{ mavt: 'TO01', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNoNhaCC = { code, ...data }; } })
    }, () => {});
    assert(errNoNhaCC && errNoNhaCC.code === 400 && errNoNhaCC.errorCode === 'INVALID_NHACC',
      'Validator chặn thêm mới khi Tên nhà cung cấp để trống');

    let errEmptyDetails = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [] } }, {
      status: (code) => ({ json: (data) => { errEmptyDetails = { code, ...data }; } })
    }, () => {});
    assert(errEmptyDetails && errEmptyDetails.code === 400 && errEmptyDetails.errorCode === 'EMPTY_DETAILS',
      'Validator chặn thêm mới khi đơn đặt hàng không có dòng chi tiết nào');

    let errNoMavt = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [{ mavt: '', soluong: 10, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNoMavt = { code, ...data }; } })
    }, () => {});
    assert(errNoMavt && errNoMavt.code === 400 && errNoMavt.errorCode === 'INVALID_DETAIL_MAVT',
      'Validator chặn khi dòng chi tiết để trống mã vật tư');

    let errNegativeQty = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [{ mavt: 'TO01', soluong: -5, dongia: 1000 }] } }, {
      status: (code) => ({ json: (data) => { errNegativeQty = { code, ...data }; } })
    }, () => {});
    assert(errNegativeQty && errNegativeQty.code === 400 && errNegativeQty.errorCode === 'INVALID_DETAIL_SOLUONG',
      'Validator chặn khi số lượng đặt <= 0 (BR03)');

    let errNegativePrice = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [{ mavt: 'TO01', soluong: 10, dongia: -100 }] } }, {
      status: (code) => ({ json: (data) => { errNegativePrice = { code, ...data }; } })
    }, () => {});
    assert(errNegativePrice && errNegativePrice.code === 400 && errNegativePrice.errorCode === 'INVALID_DETAIL_DONGIA',
      'Validator chặn khi đơn giá đặt < 0 (BR03)');

    let errDuplicateMavt = null;
    validateCreate({ body: { masoDDH: 'DDH99999', nhaCC: 'NCC Test', details: [
      { mavt: 'TO01', soluong: 10, dongia: 50000 },
      { mavt: 'TO01', soluong: 20, dongia: 55000 }
    ] } }, {
      status: (code) => ({ json: (data) => { errDuplicateMavt = { code, ...data }; } })
    }, () => {});
    assert(errDuplicateMavt && errDuplicateMavt.code === 400 && errDuplicateMavt.errorCode === 'DUPLICATE_DETAIL_MAVT',
      'Validator chặn khi đơn hàng có 2 dòng chọn cùng 1 mã vật tư');

    // -------------------------------------------------------------
    // TEST SUITE 2: TẦNG STORED PROCEDURE (LỚP 3 DATABASE & RULE 01, 02)
    // -------------------------------------------------------------
    console.log('\n👉 [2/7] Kiểm thử Lớp 3: Stored Procedure & Transaction nguyên tử...');

    let errDuplicatePK = null;
    try {
      await pool.request()
        .input('MasoDDH', sql.NChar(8), 'TESTORDF')
        .input('NGAY', sql.Date, '2026-11-01')
        .input('NhaCC', sql.NVarChar(100), 'NCC Trùng')
        .input('MANV', sql.Int, 9901)
        .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'TO01', soluong: 10, dongia: 50000 }]))
        .execute('dbo.sp_DatHang_Create');
    } catch (e) {
      errDuplicatePK = e;
    }
    assert(errDuplicatePK && (errDuplicatePK.number === 2627 || errDuplicatePK.number === 50001 || errDuplicatePK.message.includes('đã tồn tại')),
      'sp_DatHang_Create chặn tạo đơn khi trùng khóa chính MasoDDH (TESTORDF)');

    let errNonExistVT = null;
    try {
      await pool.request()
        .input('MasoDDH', sql.NChar(8), 'TEST9999')
        .input('NGAY', sql.Date, '2026-11-01')
        .input('NhaCC', sql.NVarChar(100), 'NCC Test')
        .input('MANV', sql.Int, 9901)
        .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'VTZZ', soluong: 10, dongia: 50000 }]))
        .execute('dbo.sp_DatHang_Create');
    } catch (e) {
      errNonExistVT = e;
    }
    assert(errNonExistVT && (errNonExistVT.number === 547 || errNonExistVT.number === 50001),
      'sp_DatHang_Create chặn tạo đơn (lỗi FK 547) khi vật tư không tồn tại trong danh mục (VTZZ)');

    let createSuccess = false;
    try {
      await orderRepository.create({
        masoDDH: 'TESTDD01',
        ngay: '2026-11-01',
        nhaCC: 'Công ty Xi Măng Sài Gòn',
        manv: 9901,
        details: [
          { mavt: 'TO01', soluong: 40, dongia: 85000 },
          { mavt: 'TO02', soluong: 60, dongia: 16000 }
        ]
      });
      createSuccess = true;
    } catch (e) {
      console.error('Lỗi tạo đơn test:', e.message);
    }
    assert(createSuccess === true, 'sp_DatHang_Create tạo thành công đơn đặt hàng Master-Detail TESTDD01');

    const checkMaster = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01'");
    const checkDetails = await pool.request().query("SELECT * FROM dbo.CTDDH WHERE MasoDDH = 'TESTDD01'");
    assert(checkMaster.recordset.length === 1, 'Bản ghi Master TESTDD01 tồn tại chính xác trong DatHang');
    assert(checkDetails.recordset.length === 2, '2 bản ghi Detail của TESTDD01 được ghi đầy đủ vào CTDDH');

    // -------------------------------------------------------------
    // TEST SUITE 3: RÀNG BUỘC KHÓA NGOẠI & CHẶN XÓA ĐƠN HÀNG (BR11)
    // -------------------------------------------------------------
    console.log('\n👉 [3/7] Kiểm thử Ràng buộc Khóa ngoại & Chặn xóa đơn hàng...');

    let errDeleteFull = null;
    try {
      await orderRepository.delete('TESTORDF');
    } catch (e) {
      errDeleteFull = e;
    }
    assert(errDeleteFull && (errDeleteFull.number === 50001 || errDeleteFull.message.includes('phiếu nhập kho')),
      'sp_DatHang_Delete chặn xóa TESTORDF vì đã phát sinh phiếu nhập kho (TESTPNF1)');

    let errDeletePartial = null;
    try {
      await orderRepository.delete('TESTORDP');
    } catch (e) {
      errDeletePartial = e;
    }
    assert(errDeletePartial && (errDeletePartial.number === 50001 || errDeletePartial.message.includes('phiếu nhập kho')),
      'sp_DatHang_Delete chặn xóa TESTORDP vì đã phát sinh phiếu nhập kho (TESTPNP1)');

    let deleteTestSuccess = false;
    try {
      await orderRepository.delete('TESTDD01');
      deleteTestSuccess = true;
    } catch (e) {
      console.error('Lỗi xóa đơn test:', e.message);
    }
    assert(deleteTestSuccess === true, 'sp_DatHang_Delete cho phép xóa đơn hàng TESTDD01 chưa có phiếu nhập kho');

    const checkAfterDeleteMaster = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01'");
    const checkAfterDeleteDetails = await pool.request().query("SELECT * FROM dbo.CTDDH WHERE MasoDDH = 'TESTDD01'");
    assert(checkAfterDeleteMaster.recordset.length === 0, 'Bản ghi Master TESTDD01 đã bị xóa khỏi DatHang');
    assert(checkAfterDeleteDetails.recordset.length === 0, 'Toàn bộ chi tiết CTDDH của TESTDD01 đã được dọn sạch');

    // -------------------------------------------------------------
    // TEST SUITE 4: TRUY VẤN DANH SÁCH & CHI TIẾT MASTER-DETAIL
    // -------------------------------------------------------------
    console.log('\n👉 [4/7] Kiểm thử Truy vấn danh sách và chi tiết Master-Detail...');

    const ordersList = await orderRepository.getAll();
    assert(Array.isArray(ordersList) && ordersList.length >= 3, `sp_DatHang_GetAll trả về ${ordersList.length} đơn đặt hàng`);

    const ddhFull = ordersList.find(o => (o.MasoDDH || '').trim() === 'TESTORDF');
    const ddhPartial = ordersList.find(o => (o.MasoDDH || '').trim() === 'TESTORDP');
    const ddhEmpty = ordersList.find(o => (o.MasoDDH || '').trim() === 'TESTORDE');
    assert(ddhFull && ddhFull.DA_CO_PHIEU_NHAP === 1, 'Cờ hiệu DA_CO_PHIEU_NHAP của TESTORDF chính xác bằng 1 (khóa xóa)');
    assert(ddhFull && ddhFull.TRANG_THAI_NHAP === 'DA_NHAP_DU', 'sp_DatHang_GetAll: TESTORDF có TRANG_THAI_NHAP = DA_NHAP_DU');
    assert(ddhPartial && ddhPartial.TRANG_THAI_NHAP === 'NHAP_MOT_PHAN', 'sp_DatHang_GetAll: TESTORDP có TRANG_THAI_NHAP = NHAP_MOT_PHAN');
    assert(ddhEmpty && ddhEmpty.DA_CO_PHIEU_NHAP === 0 && ddhEmpty.TRANG_THAI_NHAP === 'CHUA_NHAP',
      'sp_DatHang_GetAll: TESTORDE có DA_CO_PHIEU_NHAP = 0 và TRANG_THAI_NHAP = CHUA_NHAP');

    assert(ddhFull && Number(ddhFull.TongTien) === 1000000 && Number(ddhFull.SoMatHang) === 2,
      'Tổng trị giá TongTien (1,000,000) và SoMatHang (2) của TESTORDF được tổng hợp chính xác');

    const ddhFullDetails = await orderRepository.getById('TESTORDF');
    const ddhPartialDetails = await orderRepository.getById('TESTORDP');
    assert(ddhFullDetails !== null && (ddhFullDetails.MasoDDH || '').trim() === 'TESTORDF',
      'sp_DatHang_GetById trả về đúng Master đơn hàng TESTORDF');
    assert(ddhFullDetails.TRANG_THAI_NHAP === 'DA_NHAP_DU' && ddhPartialDetails.TRANG_THAI_NHAP === 'NHAP_MOT_PHAN',
      'sp_DatHang_GetById trả về chính xác TRANG_THAI_NHAP (DA_NHAP_DU / NHAP_MOT_PHAN)');
    assert(Array.isArray(ddhFullDetails.details) && ddhFullDetails.details.length === 2,
      'sp_DatHang_GetById trả về đầy đủ 2 mặt hàng chi tiết trong details');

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
    console.log('\n👉 [5/7] Kiểm thử Chỉnh sửa Đơn đặt hàng (Update & BR11)...');

    const reqUpdateManv = { body: { nhaCC: '   ', manv: 9999, details: [{ mavt: 'TO01', soluong: 5, dongia: 20000 }] } };
    let errUpdateNhaCC = null;
    validateUpdate(reqUpdateManv, {
      status: (code) => ({ json: (data) => { errUpdateNhaCC = { code, ...data }; } })
    }, () => {});
    assert(reqUpdateManv.body.manv === undefined, 'validateUpdate: Loại bỏ hoàn toàn req.body.manv');
    assert(errUpdateNhaCC && errUpdateNhaCC.code === 400 && errUpdateNhaCC.errorCode === 'INVALID_NHACC',
      'validateUpdate: Chặn cập nhật khi tên nhà cung cấp để trống');

    let errUpdateDetails = null;
    validateUpdate({ body: { nhaCC: 'NCC Test', details: [] } }, {
      status: (code) => ({ json: (data) => { errUpdateDetails = { code, ...data }; } })
    }, () => {});
    assert(errUpdateDetails && errUpdateDetails.code === 400 && errUpdateDetails.errorCode === 'EMPTY_DETAILS',
      'validateUpdate: Chặn cập nhật khi danh sách chi tiết rỗng');

    let errUpdateDDHFull = null;
    try {
      await orderRepository.update('TESTORDF', {
        ngay: '2026-11-01',
        nhaCC: 'NCC Moi',
        details: [{ mavt: 'TO01', soluong: 10, dongia: 50000 }]
      });
    } catch (e) {
      errUpdateDDHFull = e;
    }
    assert(errUpdateDDHFull && (errUpdateDDHFull.number === 50001 || errUpdateDDHFull.message.includes('phiếu nhập kho')),
      'sp_DatHang_Update chặn cập nhật TESTORDF vì đã phát sinh phiếu nhập kho (BR11)');

    await orderRepository.create({
      masoDDH: 'TESTDD02',
      ngay: '2026-11-01',
      nhaCC: 'Nhà Cung Cấp Ban Đầu',
      manv: 9901,
      details: [{ mavt: 'TO01', soluong: 10, dongia: 85000 }]
    });

    let updateSuccess = false;
    try {
      await orderRepository.update('TESTDD02', {
        ngay: '2026-11-05',
        nhaCC: 'Nhà Cung Cấp Đã Cập Nhật',
        details: [
          { mavt: 'TO01', soluong: 25, dongia: 90000 },
          { mavt: 'TO02', soluong: 15, dongia: 20000 }
        ]
      });
      updateSuccess = true;
    } catch (e) {
      console.error('Lỗi cập nhật TESTDD02:', e.message);
    }
    assert(updateSuccess === true, 'sp_DatHang_Update cập nhật thành công đơn TESTDD02 (chưa có phiếu nhập)');

    const updatedOrder = await orderRepository.getById('TESTDD02');
    assert(updatedOrder && updatedOrder.NhaCC === 'Nhà Cung Cấp Đã Cập Nhật', 'Thông tin Master Nhà Cung Cấp đã được cập nhật chính xác');
    assert(updatedOrder && Array.isArray(updatedOrder.details) && updatedOrder.details.length === 2, '2 dòng chi tiết mới được ghi đè chính xác vào CTDDH');

    await orderRepository.delete('TESTDD02');

    // -------------------------------------------------------------
    // TEST SUITE 6: CƠ CHẾ PHỤC HỒI (UNDO) 1 BƯỚC GẦN NHẤT
    // -------------------------------------------------------------
    console.log('\n👉 [6/7] Kiểm thử Cơ chế Phục hồi (Undo) 1 bước gần nhất...');

    const mockSession = {};

    await orderService.createOrder({
      masoDDH: 'TESTUN01',
      ngay: '2026-11-01',
      nhaCC: 'NCC Undo Create',
      manv: 9901,
      details: [{ mavt: 'TO01', soluong: 10, dongia: 50000 }]
    }, mockSession);

    assert(mockSession.orderUndoAction && mockSession.orderUndoAction.action === 'CREATE',
      'orderService.createOrder lưu vết Undo CREATE vào session thành công');

    const undoCreateResult = await orderService.undoOrder(mockSession);
    assert(undoCreateResult && undoCreateResult.action === 'CREATE', 'orderService.undoOrder thực thi hoàn tác CREATE thành công');
    const checkUndoCreateDB = await pool.request().query("SELECT * FROM dbo.DatHang WHERE MasoDDH = 'TESTUN01'");
    assert(checkUndoCreateDB.recordset.length === 0, 'Đơn hàng TESTUN01 đã bị xóa khỏi CSDL sau khi Undo CREATE');
    assert(mockSession.orderUndoAction === null, 'Trạng thái session.orderUndoAction được đặt về null để chống Undo lần 2');

    await orderService.createOrder({
      masoDDH: 'TESTUN02',
      ngay: '2026-11-01',
      nhaCC: 'Tên NCC Gốc',
      manv: 9901,
      details: [{ mavt: 'TO01', soluong: 10, dongia: 50000 }]
    });

    await orderService.updateOrder('TESTUN02', {
      ngay: '2026-11-02',
      nhaCC: 'Tên NCC Đã Đổi',
      details: [
        { mavt: 'TO01', soluong: 99, dongia: 100000 },
        { mavt: 'TO02', soluong: 50, dongia: 20000 }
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

    await orderRepository.delete('TESTUN02');

    let errDoubleUndo = null;
    try {
      await orderService.undoOrder(mockSession);
    } catch (e) {
      errDoubleUndo = e;
    }
    assert(errDoubleUndo && errDoubleUndo.status === 400, 'orderService.undoOrder chặn và ném lỗi 400 khi không còn thao tác để phục hồi');

    const stateEmpty = orderService.getUndoState(mockSession);
    assert(stateEmpty.canUndo === false && stateEmpty.lastAction === null, 'getUndoState trả về canUndo=false khi session rỗng');

    mockSession.orderUndoAction = { action: 'CREATE', description: 'Test action' };
    const stateActive = orderService.getUndoState(mockSession);
    assert(stateActive.canUndo === true && stateActive.lastAction.description === 'Test action',
      'getUndoState trả về canUndo=true khi session có thao tác lưu vết');

    // -------------------------------------------------------------
    // TEST SUITE 7: TỒN KHO CHỈ CẬP NHẬT TẠI PHIẾU NHẬP (CHUẨN BR07)
    // -------------------------------------------------------------
    console.log('\n👉 [7/7] Kiểm thử Tồn kho (Vattu.Soluongton) chuẩn tài liệu gốc (BR07)...');

    const getStock = async (mavt) => {
      const res = await pool.request()
        .input('MAVT', sql.NChar(4), mavt)
        .query('SELECT Soluongton FROM dbo.Vattu WHERE MAVT = @MAVT');
      return Number(res.recordset[0].Soluongton);
    };

    const initTO01 = await getStock('TO01');
    const initTO02 = await getStock('TO02');

    await orderService.createOrder({
      masoDDH: 'TESTST01',
      ngay: '2026-11-27',
      nhaCC: 'NCC Kiểm Tra Tồn',
      manv: 9901,
      details: [{ mavt: 'TO01', soluong: 10, dongia: 85000 }]
    }, mockSession);

    assert((await getStock('TO01')) === initTO01,
      `sp_DatHang_Create KHÔNG làm thay đổi tồn kho TO01 (giữ nguyên ${initTO01})`);

    await orderService.updateOrder('TESTST01', {
      ngay: '2026-11-27',
      nhaCC: 'NCC Kiểm Tra Tồn',
      details: [
        { mavt: 'TO01', soluong: 25, dongia: 85000 },
        { mavt: 'TO02', soluong: 15, dongia: 16000 }
      ]
    }, mockSession);
    assert((await getStock('TO01')) === initTO01 && (await getStock('TO02')) === initTO02,
      'sp_DatHang_Update KHÔNG làm thay đổi tồn kho TO01 & TO02');

    await orderService.undoOrder(mockSession);
    assert((await getStock('TO01')) === initTO01 && (await getStock('TO02')) === initTO02,
      'Undo UPDATE Đơn đặt hàng giữ nguyên tồn kho');

    await orderService.deleteOrder('TESTST01', mockSession);
    assert((await getStock('TO01')) === initTO01,
      'sp_DatHang_Delete KHÔNG làm thay đổi tồn kho TO01');

    await orderService.undoOrder(mockSession);
    assert((await getStock('TO01')) === initTO01,
      'Undo DELETE Đơn đặt hàng giữ nguyên tồn kho TO01');

    await pool.request()
      .input('MAPN', sql.NChar(8), 'TESTPN99')
      .input('MasoDDH', sql.NVarChar(8), 'TESTST01')
      .input('MANV', sql.Int, 9901)
      .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'TO01', soluong: 4, dongia: 85000 }]))
      .execute('dbo.sp_PhieuNhap_Create');

    const stPartial = await orderRepository.getById('TESTST01');
    assert(stPartial && stPartial.TRANG_THAI_NHAP === 'NHAP_MOT_PHAN' && (await getStock('TO01')) === initTO01 + 4,
      `sp_PhieuNhap_Create (4/10) tăng tồn kho TO01 lên +4 (${initTO01} -> ${initTO01 + 4}) & trạng thái NHAP_MOT_PHAN`);

    await pool.request()
      .input('MAPN', sql.NChar(8), 'TESTPN98')
      .input('MasoDDH', sql.NVarChar(8), 'TESTST01')
      .input('MANV', sql.Int, 9901)
      .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify([{ mavt: 'TO01', soluong: 6, dongia: 85000 }]))
      .execute('dbo.sp_PhieuNhap_Create');

    const stFull = await orderRepository.getById('TESTST01');
    assert(stFull && stFull.TRANG_THAI_NHAP === 'DA_NHAP_DU' && (await getStock('TO01')) === initTO01 + 10,
      `sp_PhieuNhap_Create (6/10) tăng tồn kho TO01 lên tổng +10 (${initTO01} -> ${initTO01 + 10}) & trạng thái DA_NHAP_DU`);

    await pool.request()
      .input('MAVT', sql.NChar(4), 'TO01')
      .query('UPDATE dbo.Vattu SET Soluongton = 2 WHERE MAVT = @MAVT');

    let errDeletePN = null;
    try {
      await pool.request().input('MAPN', sql.NChar(8), 'TESTPN98').execute('dbo.sp_PhieuNhap_Delete');
    } catch (e) {
      errDeletePN = e;
    }
    assert(errDeletePN && errDeletePN.number === 50001 && (await getStock('TO01')) === 2,
      'sp_PhieuNhap_Delete chặn xóa phiếu nhập khi tồn kho không đủ hoàn tác (tránh âm kho)');

    await pool.request()
      .input('MAVT', sql.NChar(4), 'TO01')
      .input('SL', sql.Int, initTO01 + 10)
      .query('UPDATE dbo.Vattu SET Soluongton = @SL WHERE MAVT = @MAVT');

    await pool.request().input('MAPN', sql.NChar(8), 'TESTPN98').execute('dbo.sp_PhieuNhap_Delete');
    await pool.request().input('MAPN', sql.NChar(8), 'TESTPN99').execute('dbo.sp_PhieuNhap_Delete');

    const stBackToEmpty = await orderRepository.getById('TESTST01');
    assert(stBackToEmpty && stBackToEmpty.TRANG_THAI_NHAP === 'CHUA_NHAP' && (await getStock('TO01')) === initTO01,
      `sp_PhieuNhap_Delete trừ hoàn tác tồn kho TO01 về đúng ${initTO01} & trạng thái quay về CHUA_NHAP`);

    await orderRepository.delete('TESTST01');
    assert((await getStock('TO01')) === initTO01 && (await getStock('TO02')) === initTO02,
      'Sau khi dọn dẹp TESTST01, tồn kho TO01 và TO02 giữ nguyên trạng ban đầu');

    console.log('\n===============================================================');
    console.log(`🎉 TỔNG KẾT: ĐẠT ${passedTests}/${totalTests} KIỂM THỬ (${Math.round(passedTests/totalTests*100)}% SUCCESS)`);
    console.log('===============================================================');

  } catch (err) {
    console.error('❌ Lỗi ngoại lệ trong quá trình chạy kiểm thử:', err);
    process.exitCode = 1;
  } finally {
    if (pool) {
      try { await cleanupFixtures(pool); } catch (_) {}
    }
    process.exit(passedTests === totalTests && !process.exitCode ? 0 : 1);
  }
}

runTests();
