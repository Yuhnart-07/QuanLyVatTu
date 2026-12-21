const assert = require('node:assert/strict');
const { randomBytes } = require('node:crypto');
const { once } = require('node:events');
const express = require('express');
const session = require('express-session');
const database = require('../config/database');
const repository = require('../repositories/materialRepository');
const service = require('../services/materialService');
const errorMiddleware = require('../middlewares/errorMiddleware');

const baseline = process.argv.includes('--baseline');
const originalProcedures = baseline || process.argv.includes('--original-sp');
const duplicateCode = 'Mã vật tư đã tồn tại trong hệ thống.';
const duplicateName = 'Tên vật tư đã tồn tại trong hệ thống.';
const token = randomBytes(2).toString('hex').slice(0, 3).toUpperCase();
const code = i => token + i.toString(16).toUpperCase();
const name = i => `Vật tư ${token} ${i}`;
const shipment = 'TK' + token;
const payload = (i, tenvt = name(i), extra = {}) => ({ mavt: code(i), tenvt, dvt: 'Cái', ...extra });
const ids = Array.from({ length: 16 }, (_, i) => code(i));
const marks = ids.map((_, i) => '@code' + i).join(', ');
const matrixCode = mask => 'X' + token.slice(0, 2) + mask;
const matrixOrder = 'VD' + token;
const matrixReceipt = 'VN' + token;
const matrixExtraOrder = 'VX' + token;

function forFixtures(pool) {
  const req = pool.request().input('shipment', shipment);
  ids.forEach((id, i) => req.input('code' + i, id));
  return req;
}

function assertDuplicate(response, message) {
  assert.equal(response.status, 400, JSON.stringify(response.body));
  assert.deepEqual(response.body, {
    success: false, errorCode: 'BUSINESS_RULE_VIOLATION', message
  });
}

function matrixFixtures(pool) {
  return pool.request().input('orderId', matrixOrder).input('extraOrderId', matrixExtraOrder)
    .input('receiptId', matrixReceipt).input('shipmentId', shipment).input('prefix', matrixCode('').slice(0, 3));
}

async function verifyLockCombinations(pool, client) {
  const { recordsets } = await matrixFixtures(pool).query(`
    SELECT 1 FROM dbo.Vattu WHERE MAVT LIKE @prefix + '[0-7]';
    SELECT 1 FROM dbo.DatHang WHERE MasoDDH IN (@orderId, @extraOrderId);
    SELECT 1 FROM dbo.PhieuNhap WHERE MAPN = @receiptId;
  `);
  assert.ok(recordsets.every(rows => rows.length === 0), 'Trùng mã dữ liệu kiểm tra BR11');
  try {
    await matrixFixtures(pool).query(`
      INSERT dbo.DatHang (MasoDDH, NhaCC) VALUES (@orderId, N'NCC test BR11'), (@extraOrderId, N'NCC test BR11');
      INSERT dbo.PhieuNhap (MAPN) VALUES (@receiptId);
    `);
    const types = ['đơn đặt hàng', 'phiếu nhập', 'phiếu xuất'];
    for (let mask = 0; mask < 8; mask++) {
      const call = client();
      const mavt = matrixCode(mask);
      assert.equal((await call('POST', '', { mavt, tenvt: name('BR11 ' + mask), dvt: 'Cái' })).status, 201);
      const undoBefore = await call('GET', '/undo-state');
      const fixtures = () => matrixFixtures(pool).input('mavt', mavt);
      if (mask & 1) await fixtures().query(`
        INSERT dbo.CTDDH VALUES (@orderId, @mavt, 1, 1), (@extraOrderId, @mavt, 1, 1);
      `);
      if (mask & 2) await fixtures().query('INSERT dbo.CTPN VALUES (@receiptId, @mavt, 1, 1);');
      if (mask & 4) await fixtures().query('INSERT dbo.CTPX VALUES (@shipmentId, @mavt, 1, 1);');

      const reasons = types.filter((_, index) => mask & (1 << index)).join(', ');
      const list = await call('GET', '');
      assert.equal(list.status, 200);
      const rows = list.body.data.filter(row => row.MAVT === mavt);
      assert.deepEqual(rows, [{
        MAVT: mavt, TENVT: name('BR11 ' + mask), DVT: 'Cái', Soluongton: 0,
        DA_PHAT_SINH_GIAO_DICH: Number(Boolean(mask)),
        CO_CTDDH: mask & 1, CO_CTPN: (mask >> 1) & 1, CO_CTPX: (mask >> 2) & 1,
        LY_DO_KHOA_XOA: reasons ? 'Không thể xóa do đã phát sinh trong ' + reasons : null
      }]);
      const detail = await call('GET', '/' + mavt);
      assert.equal(detail.status, 200);
      assert.deepEqual(detail.body.data, {
        MAVT: mavt, TENVT: name('BR11 ' + mask), DVT: 'Cái', Soluongton: 0,
        DA_PHAT_SINH_GIAO_DICH: Number(Boolean(mask))
      });
      if (reasons) {
        const message = 'Không thể xóa vật tư này vì đã phát sinh trong chi tiết ' + reasons + '.';
        assertDuplicate(await call('DELETE', '/' + mavt), message);
        assertDuplicate(await call('POST', '/undo'), message);
        assert.deepEqual(await call('GET', '/undo-state'), undoBefore);
        assert.deepEqual(await call('GET', '/' + mavt), detail);
      } else {
        assert.equal((await call('POST', '/undo')).status, 200);
        assert.equal((await call('GET', '/' + mavt)).status, 404);
      }
    }
  } finally {
    await matrixFixtures(pool).query(`
      DELETE dbo.CTDDH WHERE MasoDDH IN (@orderId, @extraOrderId);
      DELETE dbo.CTPN WHERE MAPN = @receiptId;
      DELETE dbo.CTPX WHERE MAPX = @shipmentId AND MAVT LIKE @prefix + '[0-7]';
      DELETE dbo.PhieuNhap WHERE MAPN = @receiptId;
      DELETE dbo.DatHang WHERE MasoDDH IN (@orderId, @extraOrderId);
      DELETE dbo.Vattu WHERE MAVT LIKE @prefix + '[0-7]';
    `);
  }
}

async function verifySqlDuplicates(pool) {
  const exec = (operation, data) => {
    const { sql } = database;
    return pool.request().input('MAVT', sql.NChar(4), data.mavt)
      .input('TENVT', sql.NVarChar(30), data.tenvt)
      .input('DVT', sql.NVarChar(15), data.dvt)
      .execute('dbo.sp_Vattu_' + operation);
  };
  for (const [operation, data, constraint, message] of [
    ['Create', payload(0, name('unused')), 'PK_Vattu', duplicateCode],
    ['Create', payload(2, name(1)), 'UQ_Vattu_TenVT', duplicateName],
    ['Update', payload(0, name(1)), 'UQ_Vattu_TenVT', duplicateName]
  ]) {
    await assert.rejects(exec(operation, data), error => baseline
      ? error.number === 50001 && error.message === message
      : error.number === 2627 && error.message.includes("'" + constraint + "'"));
  }
  if (originalProcedures) {
    await assert.rejects(exec('Update', payload(2, name(1))), {
      number: 50001, message: duplicateName
    });
    assert.deepEqual((await exec('Update', payload(2))).recordset, []);
  } else {
    assert.equal((await exec('Update', payload(2, name(1)))).recordset, undefined);
    assert.equal((await exec('Update', payload(2))).recordset, undefined);
  }
}

async function verifyServiceFallbacks() {
  const create = repository.create;
  const remove = repository.delete;
  const getById = repository.getById;
  try {
    for (const error of [Object.assign(new Error('Lỗi FK'), { number: 547 }),
      Object.assign(new Error('Mất kết nối'), { code: 'ESOCKET' }),
      Object.assign(new Error("Violation of PRIMARY KEY constraint 'PK_Nhanvien'. Cannot insert duplicate key in object 'dbo.Nhanvien'."), { number: 2627 })]) {
      repository.create = async () => { throw error; };
      await assert.rejects(service.createMaterial(payload(0)), actual => actual === error);
    }
    if (!baseline || process.argv.includes('--backend-with-old-sql')) {
      const error = Object.assign(new Error("Cannot insert duplicate key row in object 'dbo.Vattu' with unique index 'UQ_Vattu_TenVT'. The duplicate key value is (PK_Vattu)."),
        { originalError: { info: { number: 2601 } } });
      repository.create = async () => { throw error; };
      repository.getById = async () => null;
      await assert.rejects(service.createMaterial(payload(0)), actual =>
        actual.status === 400 && actual.code === 'BUSINESS_RULE_VIOLATION' &&
        actual.message === duplicateName && actual.cause === error);
      repository.getById = async () => { throw new Error('Mất kết nối lúc tra mã'); };
      await assert.rejects(service.createMaterial(payload(0)), actual => actual === error);
    }
    repository.getById = async () => ({ MAVT: code(0) });
    const otherConstraint = Object.assign(new Error(
      'The DELETE statement conflicted with the REFERENCE constraint "FK_Nhanvien".'
    ), { number: 547 });
    repository.delete = async () => { throw otherConstraint; };
    await assert.rejects(service.deleteMaterial(code(0)), error => error === otherConstraint);
    if (!originalProcedures) {
      const localized = Object.assign(new Error('Conflit avec la contrainte "FK_CTPN_Vattu".'), { number: 547 });
      repository.delete = async () => { throw localized; };
      await assert.rejects(service.deleteMaterial(code(0)), error =>
        error.status === 400 && error.code === 'BUSINESS_RULE_VIOLATION' && error.cause === localized &&
        error.message === 'Không thể xóa vật tư này vì đã phát sinh trong chi tiết phiếu nhập.');
    }
  } finally {
    repository.create = create;
    repository.delete = remove;
    repository.getById = getById;
  }
}

async function verifyHttp(pool, peer) {
  const app = express();
  app.use(express.json());
  app.use(session({ secret: randomBytes(32).toString('hex'), resave: false, saveUninitialized: false }));
  app.use('/materials', (req, res, next) => {
    const connection = req.headers['x-test-peer'] === '1' ? peer : pool;
    req.session.user ??= { manv: 1, username: 'material-test', role: 'Admin' };
    database.setSessionPool(req.sessionID, connection).then(() => next(), next);
  }, require('../middlewares/authMiddleware'), require('../routes/materialRoutes'));
  const raised = [];
  app.use((err, req, res, next) => {
    raised.push(err);
    const original = console.error;
    console.error = () => {};
    try { return errorMiddleware(err, req, res, next); }
    finally { console.error = original; }
  });
  const host = app.listen(0, '127.0.0.1');
  await once(host, 'listening');
  function client(usePeer = false) {
    let cookie = '';
    return async (method, suffix = '', data = undefined) => {
      const response = await fetch(`http://127.0.0.1:${host.address().port}/materials${suffix}`, {
        method,
        headers: { accept: 'application/json', 'content-type': 'application/json',
          cookie, 'x-test-peer': usePeer ? '1' : '0' },
        body: data === undefined ? undefined : JSON.stringify(data)
      });
      cookie = response.headers.get('set-cookie')?.split(';')[0] ?? cookie;
      return { status: response.status, body: await response.json() };
    };
  }
  const call = client();
  const other = client(true);
  const add = data => call('POST', '', data);
  const edit = (i, data) => call('PUT', '/' + code(i), data);
  const byId = i => call('GET', '/' + code(i));
  const undo = () => call('POST', '/undo');
  const state = () => call('GET', '/undo-state');
  try {
    const created = await add(payload(0));
    assert.equal(created.status, 201);
    assert.deepEqual(created.body.data, {
      MAVT: code(0), TENVT: name(0), DVT: 'Cái', Soluongton: 0, DA_PHAT_SINH_GIAO_DICH: 0
    });
    assert.equal((await add(payload(1, name(1), { soluongton: 9 }))).status, 201);
    const undoBeforeConflicts = await state();
    assertDuplicate(await add(payload(0, name('unused'))), duplicateCode);
    assertDuplicate(await add(payload(2, name(1))), duplicateName);
    assertDuplicate(await add(payload(0, name(0))), duplicateCode);
    assertDuplicate(await add(payload(0, name(1))), duplicateCode);
    assertDuplicate(await edit(0, payload(0, name(1))), duplicateName);
    assert.deepEqual(await state(), undoBeforeConflicts);
    assert.equal((await byId(2)).status, 404);
    assert.equal((await byId(0)).body.data.TENVT, name(0));
    assert.equal((await edit(2, payload(2, name(1)))).status, 404);
    await verifySqlDuplicates(pool);
    const allRows = (await pool.request().execute('sp_Vattu_GetAll')).recordset;
    const basicRows = (await pool.request().input('MAVT', database.sql.NChar(4), code(0))
      .execute('sp_Vattu_GetById')).recordset;
    const baseColumns = ['MAVT', 'TENVT', 'DVT', 'Soluongton'];
    assert.deepEqual(Object.keys(allRows.columns), originalProcedures ? [
      ...baseColumns, 'DA_PHAT_SINH_GIAO_DICH', 'CO_CTDDH', 'CO_CTPN', 'CO_CTPX', 'LY_DO_KHOA_XOA'
    ] : [...baseColumns, 'LY_DO_KHOA_XOA']);
    assert.deepEqual(Object.keys(basicRows.columns), originalProcedures ?
      [...baseColumns, 'DA_PHAT_SINH_GIAO_DICH'] : baseColumns);

    assert.equal((await edit(1, payload(1, name(1), { soluongton: null }))).body.data.Soluongton, 9);
    assert.equal((await edit(1, payload(1, name(1), { soluongton: '' }))).body.data.Soluongton, 9);
    assert.equal((await edit(1, payload(1))).body.data.Soluongton, 9);
    assert.equal((await edit(1, payload(1, name(1), { soluongton: 0 }))).body.data.Soluongton, 0);
    assert.equal((await edit(1, payload(1, name(1), { soluongton: 2147483647 }))).body.data.Soluongton, 2147483647);
    for (const soluongton of [-1, 1.5, 2147483648]) {
      const rejected = await edit(1, payload(1, name(1), { soluongton }));
      assert.equal(rejected.status, 400);
      assert.equal(rejected.body.errorCode, 'INVALID_SOLUONGTON');
      assert.equal((await byId(1)).body.data.Soluongton, 2147483647);
    }

    if (!originalProcedures) {
      const getAll = repository.getAll;
      const oldDetail = await byId(1);
      const oldUndo = await state();
      repository.getAll = async () => { throw new Error('Không đọc được kết quả sau khi ghi'); };
      try {
        assert.equal((await edit(1, payload(1, name('rollback'), { soluongton: 1 }))).status, 500);
      } finally {
        repository.getAll = getAll;
      }
      assert.deepEqual(await byId(1), oldDetail);
      assert.deepEqual(await state(), oldUndo);
    }
    assert.equal((await add(payload(3, '  ' + name('PK_Vattu') + '  ', { mavt: code(3).toLowerCase(), soluongton: null }))).body.data.TENVT, name('PK_Vattu'));
    assertDuplicate(await add(payload(2, name('PK_Vattu'))), duplicateName);
    assert.equal((await add(payload(6, name('động')))).status, 201);
    for (const variant of [name('ĐỘNG'), name('đông')]) {
      const existing = await pool.request().input('name', variant).input('id', code(6))
        .query('SELECT 1 AS found FROM dbo.Vattu WHERE MAVT = @id AND TENVT = @name');
      if (existing.recordset.length) assertDuplicate(await add(payload(2, variant)), duplicateName);
      else {
        assert.equal((await add(payload(2, variant))).status, 201);
        assert.equal((await call('DELETE', '/' + code(2))).status, 200);
      }
    }
    assert.equal((await add(payload(2, name(2), { soluongton: -1 }))).status, 400);
    assert.equal((await add({ mavt: code(2), dvt: 'Cái' })).status, 400);
    assert.equal((await byId(2)).status, 404);

    assert.equal((await call('DELETE', '/' + code(3))).status, 200);
    const beforeDeleteUndo = await state();
    assert.equal((await other('POST', '', payload(3, name('mã lại')))).status, 201);
    assertDuplicate(await undo(), duplicateCode);
    assert.equal((await other('DELETE', '/' + code(3))).status, 200);
    assert.equal((await other('POST', '', payload(4, name('PK_Vattu')))).status, 201);
    assertDuplicate(await undo(), duplicateName);
    assert.deepEqual(await state(), beforeDeleteUndo);
    assert.equal((await other('DELETE', '/' + code(4))).status, 200);
    assert.equal((await undo()).status, 200);
    assert.equal((await undo()).status, 400);

    assert.equal((await edit(0, payload(0, name('tên mới')))).status, 200);
    const beforeUpdateUndo = await state();
    assert.equal((await other('POST', '', payload(4, name(0)))).status, 201);
    assertDuplicate(await undo(), duplicateName);
    assert.equal((await byId(0)).body.data.TENVT, name('tên mới'));
    assert.deepEqual(await state(), beforeUpdateUndo);
    assert.equal((await other('DELETE', '/' + code(4))).status, 200);
    assert.equal((await undo()).status, 200);
    assert.equal((await byId(0)).body.data.TENVT, name(0));

    assert.equal((await add(payload(5))).status, 201);
    const linkedUndo = await state();
    await pool.request().input('id', code(5)).input('shipment', shipment).batch(`
      INSERT dbo.PhieuXuat (MAPX, HOTENKH) VALUES (@shipment, N'Kiểm thử Vật tư');
      INSERT dbo.CTPX (MAPX, MAVT, SOLUONG, DONGIA) VALUES (@shipment, @id, 1, 1);
    `);
    const blocked = await undo();
    assertDuplicate(blocked, 'Không thể xóa vật tư này vì đã phát sinh trong chi tiết phiếu xuất.');
    assert.deepEqual(await state(), linkedUndo);
    const linked = await edit(5, payload(5));
    assert.equal(linked.status, 200);
    assert.equal(linked.body.data.DA_PHAT_SINH_GIAO_DICH, 1);

    if (!baseline) {
      const races = [
        ['POST', '', payload(10, name('cùng mã A')), '', payload(10, name('cùng mã B')), 201, duplicateCode],
        ['POST', '', payload(11, name('cùng tên')), '', payload(12, name('cùng tên')), 201, duplicateName],
        ['PUT', '/' + code(1), payload(1, name('cùng sửa')), '/' + code(5), payload(5, name('cùng sửa')), 200, duplicateName]
      ];
      for (const [method, urlA, dataA, urlB, dataB, status, message] of races) {
        const results = await Promise.all([client()(method, urlA, dataA), client(true)(method, urlB, dataB)]);
        assert.equal(results.filter(result => result.status === status).length, 1);
        assertDuplicate(results.find(result => result.status !== status), message);
      }
      assert.ok(raised.some(error => error.status === 400 && error.cause?.number === 2627));
    }
    await verifyLockCombinations(pool, client);
  } finally {
    await new Promise((resolve, reject) => host.close(error => error ? reject(error) : resolve()));
  }
}

async function main() {
  const settings = database.createConnectionConfig(process.env.DB_USER, process.env.DB_PASSWORD);
  assert.match(settings.server, /^(localhost|127\.0\.0\.1)$/i, 'Chỉ chạy kiểm thử trên SQL Server local');
  assert.match(settings.database, /^QLVT_(?:test|vattu_v02)_[a-z0-9_]+$/i, 'Đặt DB_NAME thành CSDL kiểm thử riêng');
  const pool = await database.connectWithCredentials(process.env.DB_USER, process.env.DB_PASSWORD);
  let peer;
  let cleanup = false;
  try {
    const target = await pool.request().query('SELECT DB_NAME() AS name');
    assert.equal(target.recordset[0].name, settings.database);
    const collisions = await forFixtures(pool).query(`
      SELECT 1 FROM dbo.Vattu WHERE MAVT IN (${marks})
      UNION ALL SELECT 1 FROM dbo.PhieuXuat WHERE MAPX = @shipment;
    `);
    assert.equal(collisions.recordset.length, 0, 'Mã dùng cho kiểm thử đã có dữ liệu');
    cleanup = true;
    peer = await database.connectWithCredentials(process.env.DB_USER, process.env.DB_PASSWORD);
    await database.runWithPool(pool, verifyServiceFallbacks);
    await verifyHttp(pool, peer);
    console.log(`PASS ${baseline ? 'trước tối ưu' : 'sau tối ưu'} – lỗi SQL, hợp đồng HTTP, tồn kho, BR11, Undo${baseline ? '' : ' và ghi đồng thời'}`);
  } finally {
    try {
      if (cleanup) await forFixtures(pool).query(`
        DELETE FROM dbo.CTPX WHERE MAPX = @shipment;
        DELETE FROM dbo.PhieuXuat WHERE MAPX = @shipment;
        DELETE FROM dbo.Vattu WHERE MAVT IN (${marks});
      `);
    } finally {
      await Promise.all([pool.close(), peer?.close()]);
    }
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
