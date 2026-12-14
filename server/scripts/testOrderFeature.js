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

    const rolledBack = await pool.request().query("SELECT 1 FROM dbo.DatHang WHERE MasoDDH = 'TEST9999'");
    assert(rolledBack.recordset.length === 0, 'Lỗi vật tư không để lại đơn TEST9999');

    const validItem = { mavt: 'TO01', soluong: 1, dongia: 0 };
    const createDirect = items => pool.request()
      .input('MasoDDH', sql.NChar(8), 'TESTDD01')
      .input('NhaCC', sql.NVarChar(100), 'NCC Test')
      .input('MANV', sql.Int, 9901)
      .input('ChiTietJSON', sql.NVarChar(sql.MAX), JSON.stringify(items))
      .execute('dbo.sp_DatHang_Create');

    for (const [item, constraint] of [
      [validItem, 'PK_CTDDH'],
      [{ mavt: 'TO02', soluong: 0, dongia: 1 }, 'CK_CTDDH_SoLuong'],
      [{ mavt: 'TO02', soluong: 1, dongia: -1 }, 'CK_CTDDH_DonGia']
    ]) {
      let error;
      try { await createDirect([validItem, item]); } catch (e) { error = e; }
      assert(error?.message.includes(constraint), `Bảng CTDDH chặn dữ liệu sai qua ${constraint}`);
      const remaining = await pool.request().query("SELECT 1 FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01'");
      assert(remaining.recordset.length === 0, `Hoàn tác toàn bộ đơn khi vi phạm ${constraint}`);
    }

    const created = await createDirect([validItem]);
    assert(created.recordsets.length === 0, 'SP tạo đơn không trả recordset');
    const dated = await pool.request().query("SELECT 1 FROM dbo.DatHang WHERE MasoDDH = 'TESTDD01' AND NGAY = CAST(GETDATE() AS DATE)");
    assert(dated.recordset.length === 1, 'Mặc định ngày lập theo SQL Server khi bỏ qua NGAY');
    await orderRepository.delete('TESTDD01');

    let createSuccess = false;
    try {
      const result = await orderRepository.create({
        masoDDH: 'TESTDD01',
        ngay: '2026-11-01',
        nhaCC: 'Công ty Xi Măng Sài Gòn',
        manv: 9901,
        details: [
          { mavt: 'TO01', soluong: 40, dongia: 85000 },
          { mavt: 'TO02', soluong: 60, dongia: 16000 }
        ]
      });
      assert(result === undefined, 'Repository tạo đơn không dựng dữ liệu trả về');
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

    const deleteDirect = id => pool.request()
      .input('MasoDDH', sql.NChar(8), id)
      .execute('dbo.sp_DatHang_Delete');

    for (const id of ['TESTORDF', 'TESTORDP']) {
      const before = await orderRepository.getById(id);
      let fkError;
      try { await deleteDirect(id); } catch (e) { fkError = e; }
      assert(fkError?.number === 547 && fkError.message.includes('FK_PhieuNhap_DatHang'),
        'Khóa ngoại chặn xóa ' + id);
      const after = await orderRepository.getById(id);
      assert(before.details.length > 0 && JSON.stringify(after) === JSON.stringify(before),
        'Rollback giữ nguyên đơn và toàn bộ chi tiết ' + id);

      const action = { action: 'CREATE', data: { masoDDH: id } };
      const session = { orderUndoAction: action };
      for (const undo of [false, true]) {
        let error;
        try {
          if (undo) await orderService.undoOrder(session);
          else await orderService.deleteOrder(id, session);
        } catch (e) { error = e; }
        assert(error?.status === 400 && error.code === 'BUSINESS_RULE_VIOLATION' &&
          error.message.includes('đã phát sinh phiếu nhập kho') && session.orderUndoAction === action,
          (undo ? 'Undo CREATE' : 'DELETE') + ' bị chặn, giữ nguyên Undo và thông báo BR11 cho ' + id);
      }
    }

    const deleted = await deleteDirect('TESTDD01');
    assert(deleted.recordsets.length === 0, 'Xóa thành công không trả recordset');

    let missingError;
    try { await deleteDirect('TESTDD01'); } catch (e) { missingError = e; }
    assert(missingError?.number === 50001 && missingError.message.includes('không tồn tại'),
      'Xóa lần hai không được báo thành công khi không còn đơn');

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
    const listFields = ['MasoDDH', 'NGAY', 'NhaCC', 'MANV', 'HoTenNV', 'TongTien',
      'SoMatHang', 'TongSoLuongDat', 'DA_CO_PHIEU_NHAP', 'TRANG_THAI_NHAP'];
    assert(JSON.stringify(Object.keys(ordersList[0])) === JSON.stringify(listFields),
      'GetAll giữ nguyên tên và thứ tự 10 cột');
    assert(ordersList.filter(o => ['TESTORDF', 'TESTORDP', 'TESTORDE'].includes(o.MasoDDH))
      .map(o => o.MasoDDH).join(',') === 'TESTORDP,TESTORDF,TESTORDE',
      'GetAll trả đúng một dòng mỗi đơn và giảm dần theo mã khi trùng ngày');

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

    // Mô phỏng phiếu thứ hai trong giao dịch riêng, không thay đổi dữ liệu cho các test sau.
    const receiptTx = new sql.Transaction(pool);
    await receiptTx.begin();
    try {
      const receipt = require('node:crypto').randomBytes(4).toString('hex');
      await receiptTx.request().input('id', sql.NChar(8), receipt).query(`
        INSERT INTO dbo.PhieuNhap (MAPN, NGAY, MasoDDH, MANV)
        VALUES (@id, '2026-11-03', 'TESTORDP', 9901);
        INSERT INTO dbo.CTPN (MAPN, MAVT, SOLUONG, DONGIA) VALUES (@id, 'TO01', 6, 50000);
      `);
      const splitOrder = (await receiptTx.request().execute('dbo.sp_DatHang_GetAll'))
        .recordset.filter(o => o.MasoDDH === 'TESTORDP');
      assert(splitOrder.length === 1 && splitOrder[0].TongSoLuongDat === 10 &&
        splitOrder[0].TongTien === 500000 && splitOrder[0].SoMatHang === 1 &&
        splitOrder[0].TRANG_THAI_NHAP === 'DA_NHAP_DU' && splitOrder[0].DA_CO_PHIEU_NHAP === 1,
        'Hai phiếu nhập cùng vật tư (4 + 6) không nhân đôi số lượng, tiền hoặc số mặt hàng');
      const splitDetail = await receiptTx.request().input('MasoDDH', sql.NChar(8), 'TESTORDP')
        .execute('dbo.sp_DatHang_GetById');
      const [master, lines] = splitDetail.recordsets;
      assert(master[0].TRANG_THAI_NHAP === 'DA_NHAP_DU' && master[0].DA_CO_PHIEU_NHAP === 1 &&
        master[0].TongTien === 500000 && master[0].TongSoLuongDat === 10 &&
        master[0].SoMatHang === 1 && lines.length === 1 && lines[0].ThanhTien === 500000,
        'GetById cộng đủ hai lần nhập mà không nhân đôi chi tiết đặt');

      await receiptTx.request().input('id', sql.NChar(8), receipt).query(`
        DELETE FROM dbo.CTPN WHERE MAPN = @id;
        UPDATE dbo.PhieuNhap SET MasoDDH = 'TESTORDE' WHERE MAPN = @id;
      `);
      const headerOnly = await receiptTx.request().input('MasoDDH', sql.NChar(8), 'TESTORDE')
        .execute('dbo.sp_DatHang_GetById');
      assert(headerOnly.recordset[0].DA_CO_PHIEU_NHAP === 1 &&
        headerOnly.recordset[0].TRANG_THAI_NHAP === 'NHAP_MOT_PHAN',
        'GetById khóa đơn đã có phiếu nhập kể cả khi phiếu chưa có chi tiết');
    } finally {
      await receiptTx.rollback();
    }

    const ddhFullDetails = await orderRepository.getById('TESTORDF');
    const detailFields = ['MasoDDH', 'MAVT', 'TENVT', 'DVT', 'SOLUONG', 'DONGIA', 'ThanhTien'];
    for (const id of ['TESTORDF', 'DDH_FAKE']) {
      const { recordsets } = await pool.request().input('MasoDDH', sql.NChar(8), id)
        .execute('dbo.sp_DatHang_GetById');
      assert(recordsets.length === 2 &&
        Object.keys(recordsets[0].columns).join() === listFields.join() &&
        Object.keys(recordsets[1].columns).join() === detailFields.join() &&
        (id === 'TESTORDF' ? recordsets[0].length === 1 &&
          recordsets[1].map(d => d.MAVT).join() === 'TO01,TO02' :
          recordsets.every(set => set.length === 0)),
        'GetById giữ hai tập kết quả đúng thứ tự, đủ 10 và 7 cột cho ' + id);
    }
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

    const updateDirect = (id, json) => pool.request()
      .input('MasoDDH', sql.NChar(8), id)
      .input('NhaCC', sql.NVarChar(100), json === null ? 'NCC Direct' : 'NCC Invalid')
      .input('ChiTietJSON', sql.NVarChar(sql.MAX), json)
      .execute('dbo.sp_DatHang_Update');
    assert(updatedOrder.NGAY.toISOString().startsWith('2026-11-01') && updatedOrder.MANV === 9901,
      'Cập nhật giữ nguyên ngày lập và nhân viên kể cả khi truyền ngày khác');
    const direct = await updateDirect('TESTDD02', null);
    assert(direct.recordsets.length === 0, 'SP cập nhật không trả recordset');
    const beforeErrors = await orderRepository.getById('TESTDD02');
    assert(beforeErrors.NhaCC === 'NCC Direct' && beforeErrors.details.length === 2,
      'Chi tiết NULL chỉ đổi nhà cung cấp');

    const item = { mavt: 'TO01', soluong: 9, dongia: 0 };
    for (const [id, json, number, label] of [
      ['TESTDD01', null, 50001, 'Đơn không tồn tại'],
      ['TESTORDP', null, 50001, 'Đơn nhập một phần'],
      ['TESTDD02', JSON.stringify([item, { ...item, mavt: 'VTZZ' }]), 547, 'Vật tư không tồn tại'],
      ['TESTDD02', JSON.stringify([item, item]), 2627, 'Trùng mã vật tư'],
      ['TESTDD02', JSON.stringify([{ ...item, soluong: 0 }]), 547, 'Số lượng bằng 0'],
      ['TESTDD02', '{', 13609, 'JSON sai cú pháp'],
      ['TESTDD02', '[]', 50001, 'Mảng rỗng']
    ]) {
      let error;
      try { await updateDirect(id, json); } catch (e) { error = e; }
      assert(error?.number === number, `Update chặn lỗi: ${label}`);
    }
    const afterErrors = await orderRepository.getById('TESTDD02');
    assert(afterErrors.NhaCC === beforeErrors.NhaCC &&
      JSON.stringify(afterErrors.details) === JSON.stringify(beforeErrors.details),
      'Cập nhật lỗi không làm mất chi tiết cũ');

    const supplierSession = {};
    const supplierResult = await orderService.updateOrder('TESTDD02', {
      nhaCC: 'NCC Only',
      details: [{ mavt: 'TO02', soluong: 15, dongia: 20000 }, { mavt: 'TO01', soluong: 25, dongia: 90000 }]
    }, supplierSession);
    assert(supplierResult === undefined && supplierSession.orderUndoAction.data.details === null,
      'Đảo thứ tự vật tư không làm ghi lại chi tiết khi sửa nhà cung cấp và Undo');
    await orderService.undoOrder(supplierSession);
    const restored = await orderRepository.getById('TESTDD02');
    assert(restored.NhaCC === 'NCC Direct' && restored.details.length === 2, 'Undo riêng nhà cung cấp');

    const repositoryDelete = await orderRepository.delete('TESTDD02');
    assert(repositoryDelete === undefined, 'Repository xóa không trả cờ thành công dư thừa');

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

    const deleteResult = await orderService.deleteOrder('TESTUN02', mockSession);
    assert(deleteResult === undefined, 'Service xóa không trả cờ thành công dư thừa');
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
