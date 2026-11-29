// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/scripts/testReportMaterialFeature.js
// Script kiểm thử tự động toàn diện Báo cáo 2.2: In danh mục vật tư
// Kiểm tra: SP sp_Report_DanhMucVatTu, sắp xếp tiếng Việt TENVT tăng dần,
//           Clean MVC (Repository/Service/Controller), và xuất Excel (.xlsx)
// ====================================================================================

require('dotenv').config();
const ExcelJS = require('exceljs');
const { getPool, sql } = require('../config/database');
const reportRepository = require('../repositories/reportRepository');
const reportService = require('../services/reportService');
const reportController = require('../controllers/reportController');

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
  console.log('======================================================================');
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG BÁO CÁO 2.2: IN DANH MỤC VẬT TƯ');
  console.log('======================================================================\n');

  let pool;
  const tempMavts = ['ZZ91', 'ZZ92', 'ZZ93'];

  try {
    pool = await getPool();

    // -------------------------------------------------------------
    // SUITE 1: STORED PROCEDURE & THỨ TỰ SẮP XẾP TIẾNG VIỆT (TENVT ASC)
    // -------------------------------------------------------------
    console.log('👉 [1/3] Kiểm thử Stored Procedure sp_Report_DanhMucVatTu & Sắp xếp Tên vật tư...');

    const countResult = await pool.request().query('SELECT COUNT(*) AS Total FROM dbo.Vattu');
    const expectedTotal = countResult.recordset[0].Total;

    const spResult = await pool.request().execute('sp_Report_DanhMucVatTu');
    const spRows = spResult.recordset || [];

    assert(spRows.length === expectedTotal, `SP trả về đầy đủ toàn bộ vật tư (${spRows.length}/${expectedTotal})`);

    const firstRow = spRows[0] || {};
    const hasRequiredCols = ['MAVT', 'TENVT', 'DVT', 'Soluongton']
      .every(col => Object.prototype.hasOwnProperty.call(firstRow, col));
    assert(hasRequiredCols, 'SP trả về đủ 4 cột dữ liệu chuẩn (MAVT, TENVT, DVT, Soluongton)');

    const noUntrimmedWhitespace = spRows.every(r =>
      r.MAVT === String(r.MAVT || '').trim() && r.TENVT === String(r.TENVT || '').trim()
    );
    assert(noUntrimmedWhitespace, 'Các cột MAVT (NCHAR) và TENVT được trim sạch khoảng trắng thừa');

    // Chèn tạm 3 vật tư kiểm tra thứ tự tiếng Việt (D vs Đ, Ă vs Â) và dọn dẹp sau khi kiểm tra
    await pool.request().query(`DELETE FROM dbo.Vattu WHERE MAVT IN (${tempMavts.map(m => `'${m}'`).join(',')})`);
    await pool.request().query(`
      INSERT INTO dbo.Vattu (MAVT, TENVT, DVT, Soluongton)
      VALUES
        (N'ZZ91', N'Đá hộc xây dựng (Test)', N'M3', 15),
        (N'ZZ92', N'Dây thép buộc (Test)', N'Kg', 25),
        (N'ZZ93', N'  Đinh bê tông (Test)  ', N'Hộp', 10)
    `);

    const sortedWithTemp = (await pool.request().execute('sp_Report_DanhMucVatTu')).recordset;
    const tempOnly = sortedWithTemp.filter(r => tempMavts.includes(r.MAVT));

    assert(tempOnly.length === 3, 'Đọc lại đầy đủ 3 vật tư kiểm thử sắp xếp tiếng Việt');
    assert(
      tempOnly[0]?.MAVT === 'ZZ92' && tempOnly[1]?.MAVT === 'ZZ91' && tempOnly[2]?.MAVT === 'ZZ93',
      'Thứ tự tiếng Việt (Vietnamese_CI_AS): "Dây thép..." -> "Đá hộc..." -> "Đinh bê tông..."'
    );
    assert(
      tempOnly[2]?.TENVT === 'Đinh bê tông (Test)',
      'Dữ liệu TENVT có khoảng trắng thừa vẫn được trim sạch khi truy vấn báo cáo'
    );

    await pool.request().query(`DELETE FROM dbo.Vattu WHERE MAVT IN (${tempMavts.map(m => `'${m}'`).join(',')})`);

    // -------------------------------------------------------------
    // SUITE 2: CLEAN MVC (REPOSITORY, SERVICE, CONTROLLER)
    // -------------------------------------------------------------
    console.log('\n👉 [2/3] Kiểm thử Clean MVC (Repository -> Service -> Controller)...');

    const repoRows = await reportRepository.getMaterialListReport();
    assert(Array.isArray(repoRows) && repoRows.length === expectedTotal, 'reportRepository.getMaterialListReport() trả về đúng số lượng vật tư');

    const serviceRows = await reportService.getMaterialListReport();
    assert(
      Array.isArray(serviceRows) && serviceRows.length === repoRows.length &&
      serviceRows[0]?.MAVT === repoRows[0]?.MAVT,
      'reportService.getMaterialListReport() trả về dữ liệu khớp Repository'
    );

    let controllerPayload = null;
    let nextCalledWith = null;
    await reportController.getMaterialListReport(
      {},
      { json: (data) => { controllerPayload = data; } },
      (err) => { nextCalledWith = err; }
    );
    assert(
      !nextCalledWith && controllerPayload && controllerPayload.success === true &&
      Array.isArray(controllerPayload.data) && controllerPayload.data.length === expectedTotal,
      'reportController.getMaterialListReport() phản hồi JSON { success: true, data }'
    );

    // -------------------------------------------------------------
    // SUITE 3: XUẤT FILE EXCEL (.XLSX) CHO BÁO CÁO 2.2
    // -------------------------------------------------------------
    console.log('\n👉 [3/3] Kiểm thử Xuất Excel (.xlsx) cho Báo cáo 2.2...');

    const excelResult = await reportService.exportReportExcel({
      type: 'materials',
      exportedBy: 'Admin Kiểm Thử'
    });

    assert(
      excelResult && Buffer.isBuffer(excelResult.buffer) && excelResult.buffer.length > 0,
      'exportReportExcel({ type: "materials" }) sinh Buffer Excel hợp lệ'
    );
    assert(
      /^DanhMucVatTu_\d{4}-\d{2}-\d{2}\.xlsx$/.test(excelResult.filename),
      `Tên file Excel đúng định dạng chuẩn (${excelResult.filename})`
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(excelResult.buffer);
    const sheet = workbook.getWorksheet('Danh Muc Vat Tu');
    assert(Boolean(sheet), 'Workbook có sheet "Danh Muc Vat Tu"');

    const titleVal = sheet.getCell('A1').value;
    assert(titleVal === 'DANH MỤC VẬT TƯ', 'Tiêu đề báo cáo dòng 1 là "DANH MỤC VẬT TƯ" (đã bỏ Đơn vị/Người lập)');

    const headerValues = [];
    for (let c = 1; c <= 5; c++) {
      headerValues.push(sheet.getRow(4).getCell(c).value);
    }
    const expectedHeaders = ['STT', 'Mã VT', 'Tên Vật Tư', 'Đơn Vị Tính', 'Số Lượng Tồn Kho'];
    assert(
      JSON.stringify(headerValues) === JSON.stringify(expectedHeaders),
      'Bảng Excel có đủ 5 cột chuẩn (STT, Mã VT, Tên Vật Tư, Đơn Vị Tính, Số Lượng Tồn Kho)'
    );

    const firstExcelRow = sheet.getRow(5);
    assert(
      firstExcelRow.getCell(2).value === (serviceRows[0].MAVT || '').trim() &&
      firstExcelRow.getCell(3).value === (serviceRows[0].TENVT || '').trim() &&
      firstExcelRow.getCell(5).value === Number(serviceRows[0].Soluongton || 0),
      'Dòng dữ liệu đầu tiên trong Excel khớp bản ghi đầu tiên sau sắp xếp Tên vật tư'
    );
    assert(
      firstExcelRow.getCell(2).font?.bold === true &&
      firstExcelRow.getCell(3).font?.bold === true &&
      firstExcelRow.getCell(5).font?.bold === true,
      'Các cột Mã VT, Tên Vật Tư và Số Lượng Tồn Kho trong Excel được in đậm (bold: true)'
    );

    const summaryRowIndex = 5 + serviceRows.length;
    const expectedTotalStock = serviceRows.reduce((s, r) => s + (Number(r.Soluongton) || 0), 0);
    assert(
      sheet.getRow(summaryRowIndex).getCell(1).value === 'TỔNG CỘNG' &&
      sheet.getCell(`B${summaryRowIndex}`).master.address === `A${summaryRowIndex}` &&
      sheet.getRow(summaryRowIndex).getCell(3).value === `${serviceRows.length} vật tư` &&
      sheet.getCell(`D${summaryRowIndex}`).master.address === `C${summaryRowIndex}` &&
      sheet.getRow(summaryRowIndex).getCell(5).value === expectedTotalStock,
      'Dòng tổng cộng cuối bảng Excel gộp cột A:B ("TỔNG CỘNG") và C:D ("N vật tư") giống bản PDF'
    );

    // Kiểm tra reportController.exportExcel
    const headersSent = {};
    let sentBody = null;
    let exportErr = null;
    await reportController.exportExcel(
      { query: { type: 'materials' }, user: { hoTen: 'Admin Kiểm Thử' } },
      {
        setHeader: (k, v) => { headersSent[k] = v; },
        send: (body) => { sentBody = body; }
      },
      (err) => { exportErr = err; }
    );
    assert(
      !exportErr &&
      headersSent['Content-Type'] === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' &&
      String(headersSent['Content-Disposition'] || '').includes('DanhMucVatTu_') &&
      Buffer.isBuffer(sentBody) && sentBody.length > 0,
      'reportController.exportExcel() thiết lập header tải file .xlsx và trả Buffer thành công'
    );

    console.log('\n======================================================================');
    console.log(`🎉 TỔNG KẾT: ĐẠT ${passedTests}/${totalTests} KIỂM THỬ (${Math.round((passedTests / totalTests) * 100)}% SUCCESS)`);
    console.log('======================================================================');

    if (passedTests !== totalTests) {
      process.exitCode = 1;
    }
  } catch (err) {
    console.error('❌ Lỗi nghiêm trọng trong quá trình kiểm thử:', err);
    process.exitCode = 1;
  } finally {
    if (pool) {
      try {
        await pool.request().query(`DELETE FROM dbo.Vattu WHERE MAVT IN (${tempMavts.map(m => `'${m}'`).join(',')})`);
      } catch (_) {}
      try {
        await pool.close();
      } catch (_) {}
    }
    sql.close();
  }
}

runTests();
