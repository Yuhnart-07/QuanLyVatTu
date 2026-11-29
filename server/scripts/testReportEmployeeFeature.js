// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/scripts/testReportEmployeeFeature.js
// Script kiểm thử tự động toàn diện Báo cáo 2.1: In danh sách nhân viên
// Kiểm tra: SP sp_Report_DanhSachNhanVien, sắp xếp tiếng Việt Tên + Họ,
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
  console.log('BẮT ĐẦU KIỂM THỬ TỰ ĐỘNG BÁO CÁO 2.1: IN DANH SÁCH NHÂN VIÊN');
  console.log('======================================================================\n');

  let pool;
  const tempManvs = [9991, 9992, 9993, 9994];

  try {
    pool = await getPool();

    // -------------------------------------------------------------
    // SUITE 1: STORED PROCEDURE & THỨ TỰ SẮP XẾP TIẾNG VIỆT (TEN + HO)
    // -------------------------------------------------------------
    console.log('👉 [1/3] Kiểm thử Stored Procedure sp_Report_DanhSachNhanVien & Sắp xếp Tên + Họ...');

    const countResult = await pool.request().query('SELECT COUNT(*) AS Total FROM dbo.Nhanvien');
    const expectedTotal = countResult.recordset[0].Total;

    const spResult = await pool.request().execute('sp_Report_DanhSachNhanVien');
    const spRows = spResult.recordset || [];

    assert(spRows.length === expectedTotal, `SP trả về đầy đủ toàn bộ nhân viên (${spRows.length}/${expectedTotal})`);

    const firstRow = spRows[0] || {};
    const hasRequiredCols = ['MANV', 'HO', 'TEN', 'DIACHI', 'NGAYSINH', 'LUONG', 'GHICHU']
      .every(col => Object.prototype.hasOwnProperty.call(firstRow, col));
    assert(hasRequiredCols, 'SP trả về đủ 7 cột dữ liệu chuẩn (MANV, HO, TEN, DIACHI, NGAYSINH, LUONG, GHICHU)');

    const noUntrimmedWhitespace = spRows.every(r =>
      r.HO === String(r.HO || '').trim() && r.TEN === String(r.TEN || '').trim()
    );
    assert(noUntrimmedWhitespace, 'Các cột HO và TEN được chuẩn hóa loại bỏ khoảng trắng thừa đầu/cuối');

    // Chèn dữ liệu nhân viên tạm để kiểm tra chuẩn Vietnamese_CI_AS (D vs Đ, trùng Tên khác Họ, khoảng trắng)
    await pool.request().query(`DELETE FROM dbo.Nhanvien WHERE MANV IN (${tempManvs.join(',')})`);
    await pool.request().query(`
      INSERT INTO dbo.Nhanvien (MANV, HO, TEN, DIACHI, NGAYSINH, LUONG, GHICHU)
      VALUES
        (9991, N'Trần Văn', N'Đạt', N'Q.1, TP.HCM', '1995-01-01', 6000000, N'Test sort 1'),
        (9992, N'Nguyễn Văn', N'Đạt', N'Q.3, TP.HCM', '1996-02-02', 7000000, N'Test sort 2'),
        (9993, N'Phạm Minh', N'Dũng', N'Q.5, TP.HCM', '1994-03-03', 8000000, N'Test sort 3'),
        (9994, N'  Lê Thị  ', N'  Đạt  ', N'Q.7, TP.HCM', '1997-04-04', 9000000, N'Test sort 4')
    `);

    const sortedWithTemp = (await pool.request().execute('sp_Report_DanhSachNhanVien')).recordset;
    const tempOnly = sortedWithTemp.filter(r => tempManvs.includes(r.MANV));

    assert(tempOnly.length === 4, 'Đọc lại đầy đủ 4 nhân viên kiểm thử sắp xếp tiếng Việt');
    assert(
      tempOnly[0]?.MANV === 9993,
      'Thứ tự tiếng Việt (Vietnamese_CI_AS): Tên "Dũng" đứng trước Tên "Đạt"'
    );
    assert(
      tempOnly[1]?.MANV === 9994 && tempOnly[2]?.MANV === 9992 && tempOnly[3]?.MANV === 9991,
      'Khi trùng Tên "Đạt": Sắp xếp tăng dần theo Họ ("Lê Thị" -> "Nguyễn Văn" -> "Trần Văn")'
    );
    assert(
      tempOnly[1]?.HO === 'Lê Thị' && tempOnly[1]?.TEN === 'Đạt',
      'Dữ liệu HO/TEN có khoảng trắng thừa vẫn được trim sạch khi truy vấn báo cáo'
    );

    // Xóa ngay 4 bản ghi tạm sau khi kiểm tra xong
    await pool.request().query(`DELETE FROM dbo.Nhanvien WHERE MANV IN (${tempManvs.join(',')})`);

    // -------------------------------------------------------------
    // SUITE 2: CLEAN MVC (REPOSITORY, SERVICE, CONTROLLER)
    // -------------------------------------------------------------
    console.log('\n👉 [2/3] Kiểm thử Clean MVC (Repository -> Service -> Controller)...');

    const repoRows = await reportRepository.getEmployeeListReport();
    assert(Array.isArray(repoRows) && repoRows.length === expectedTotal, 'reportRepository.getEmployeeListReport() trả về đúng số lượng nhân viên');

    const serviceRows = await reportService.getEmployeeListReport();
    assert(
      Array.isArray(serviceRows) && serviceRows.length === repoRows.length &&
      serviceRows[0]?.MANV === repoRows[0]?.MANV,
      'reportService.getEmployeeListReport() trả về dữ liệu khớp Repository'
    );

    let controllerPayload = null;
    let nextCalledWith = null;
    await reportController.getEmployeeListReport(
      {},
      { json: (data) => { controllerPayload = data; } },
      (err) => { nextCalledWith = err; }
    );
    assert(
      !nextCalledWith && controllerPayload && controllerPayload.success === true &&
      Array.isArray(controllerPayload.data) && controllerPayload.data.length === expectedTotal,
      'reportController.getEmployeeListReport() phản hồi JSON { success: true, data }'
    );

    // -------------------------------------------------------------
    // SUITE 3: XUẤT FILE EXCEL (.XLSX) CHO BÁO CÁO 2.1
    // -------------------------------------------------------------
    console.log('\n👉 [3/3] Kiểm thử Xuất Excel (.xlsx) cho Báo cáo 2.1...');

    const excelResult = await reportService.exportReportExcel({
      type: 'employees',
      exportedBy: 'Admin Kiểm Thử'
    });

    assert(
      excelResult && Buffer.isBuffer(excelResult.buffer) && excelResult.buffer.length > 0,
      'exportReportExcel({ type: "employees" }) sinh Buffer Excel hợp lệ'
    );
    assert(
      /^DanhSachNhanVien_\d{4}-\d{2}-\d{2}\.xlsx$/.test(excelResult.filename),
      `Tên file Excel đúng định dạng chuẩn (${excelResult.filename})`
    );

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(excelResult.buffer);
    const sheet = workbook.getWorksheet('Danh Sach Nhan Vien');
    assert(Boolean(sheet), 'Workbook có sheet "Danh Sach Nhan Vien"');

    const titleVal = sheet.getCell('A1').value;
    assert(titleVal === 'DANH SÁCH NHÂN VIÊN', 'Tiêu đề báo cáo dòng 1 là "DANH SÁCH NHÂN VIÊN" (đã bỏ "BÁO CÁO 2.1:" và bỏ Đơn vị/Người lập)');

    const headerValues = [];
    for (let c = 1; c <= 8; c++) {
      headerValues.push(sheet.getRow(4).getCell(c).value);
    }
    const expectedHeaders = ['STT', 'Mã NV', 'Họ', 'Tên', 'Địa Chỉ', 'Ngày Sinh', 'Lương (VNĐ)', 'Ghi Chú'];
    assert(
      JSON.stringify(headerValues) === JSON.stringify(expectedHeaders),
      'Bảng Excel tách 2 cột riêng "Họ" và "Tên" cùng đủ 8 cột chuẩn'
    );

    const firstExcelRow = sheet.getRow(5);
    const firstExcelManv = firstExcelRow.getCell(2).value;
    const firstExcelHo = firstExcelRow.getCell(3).value;
    const firstExcelTen = firstExcelRow.getCell(4).value;
    assert(
      firstExcelManv === serviceRows[0].MANV &&
      firstExcelHo === (serviceRows[0].HO || '').trim() &&
      firstExcelTen === (serviceRows[0].TEN || '').trim(),
      'Dòng dữ liệu đầu tiên trong Excel khớp bản ghi đầu tiên sau sắp xếp Tên + Họ'
    );
    assert(
      firstExcelRow.getCell(2).font?.bold === true &&
      firstExcelRow.getCell(4).font?.bold === true &&
      firstExcelRow.getCell(7).font?.bold === true,
      'Các cột Mã NV, Tên và Lương (VNĐ) trong Excel được in đậm (bold: true)'
    );

    const summaryRowIndex = 5 + serviceRows.length;
    const expectedTotalSalary = serviceRows.reduce((s, r) => s + (Number(r.LUONG) || 0), 0);
    assert(
      sheet.getRow(summaryRowIndex).getCell(1).value === 'TỔNG CỘNG' &&
      sheet.getCell(`B${summaryRowIndex}`).master.address === `A${summaryRowIndex}` &&
      sheet.getRow(summaryRowIndex).getCell(3).value === `${serviceRows.length} nhân viên` &&
      sheet.getCell(`F${summaryRowIndex}`).master.address === `C${summaryRowIndex}` &&
      sheet.getRow(summaryRowIndex).getCell(7).value === expectedTotalSalary,
      'Dòng tổng cộng cuối bảng Excel gộp cột A:B ("TỔNG CỘNG") và C:F ("N nhân viên") giống bản PDF'
    );

    // Kiểm tra reportController.exportExcel
    const headersSent = {};
    let sentBody = null;
    let exportErr = null;
    await reportController.exportExcel(
      { query: { type: 'employees' }, user: { hoTen: 'Admin Kiểm Thử' } },
      {
        setHeader: (k, v) => { headersSent[k] = v; },
        send: (body) => { sentBody = body; }
      },
      (err) => { exportErr = err; }
    );
    assert(
      !exportErr &&
      headersSent['Content-Type'] === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' &&
      String(headersSent['Content-Disposition'] || '').includes('DanhSachNhanVien_') &&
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
        await pool.request().query(`DELETE FROM dbo.Nhanvien WHERE MANV IN (${tempManvs.join(',')})`);
      } catch (_) {}
      try {
        await pool.close();
      } catch (_) {}
    }
    sql.close();
  }
}

runTests();
