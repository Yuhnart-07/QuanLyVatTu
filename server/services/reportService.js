// =======================================================
// server/services/reportService.js
// Nghiệp vụ cung cấp dữ liệu & xuất Excel (.xlsx) cho các Báo biểu
// Tham chiếu: De.md Mục II.2
// =======================================================

const ExcelJS = require('exceljs');
const reportRepository = require('../repositories/reportRepository');

exports.getEmployeeListReport = async () => {
  return await reportRepository.getEmployeeListReport();
};

exports.getMaterialListReport = async () => {
  return await reportRepository.getMaterialListReport();
};

exports.getPendingOrdersReport = async () => {
  return await reportRepository.getPendingOrdersReport();
};

exports.getDetailInOutReport = async (fromDate, toDate) => {
  return await reportRepository.getDetailInOutReport(fromDate, toDate);
};

exports.getReceiptStatsByYearReport = async (year) => {
  return await reportRepository.getReceiptStatsByYearReport(year);
};

exports.getIssueStatsByYearReport = async (year) => {
  return await reportRepository.getIssueStatsByYearReport(year);
};

exports.getSummaryInOutReport = async (fromDate, toDate) => {
  return await reportRepository.getSummaryInOutReport(fromDate, toDate);
};

function formatDateVi(value) {
  if (!value) return '-';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString('vi-VN');
}

function formatDateFileSuffix(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Định nghĩa cấu trúc bảng Excel cho từng loại báo cáo
 */
const REPORT_EXCEL_CONFIGS = {
  'pending-orders': {
    sheetName: 'DDH Chua Hoan Tat',
    filePrefix: 'BaoCao_2_3_DDHChuaHoanTat',
    title: 'BÁO CÁO ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT',
    fetch: () => reportRepository.getPendingOrdersReport(),
    columns: [
      { header: 'STT', key: 'stt', width: 7, align: 'center' },
      { header: 'Mã DDH', key: 'MasoDDH', width: 14, align: 'left' },
      { header: 'Ngày Đặt', key: 'NgayDat', width: 14, align: 'center' },
      { header: 'Nhà Cung Cấp', key: 'NhaCC', width: 30, align: 'left' },
      { header: 'NV Phụ Trách', key: 'NhanVienPhuTrach', width: 22, align: 'left' },
      { header: 'Mã VT', key: 'MAVT', width: 10, align: 'center' },
      { header: 'Tên Vật Tư', key: 'TENVT', width: 26, align: 'left' },
      { header: 'ĐVT', key: 'DVT', width: 10, align: 'center' },
      { header: 'SL Đặt', key: 'SoLuongDat', width: 12, align: 'right', numFmt: '#,##0' },
      { header: 'Đã Nhập', key: 'SoLuongDaNhap', width: 12, align: 'right', numFmt: '#,##0' },
      { header: 'Còn Thiếu', key: 'SoLuongConLai', width: 13, align: 'right', numFmt: '#,##0', bold: true },
      { header: 'Trạng Thái', key: 'TrangThaiVatTu', width: 18, align: 'center' }
    ],
    mapRow: (r, idx) => ({
      stt: idx + 1,
      MasoDDH: (r.MasoDDH || '').trim(),
      NgayDat: formatDateVi(r.NgayDat),
      NhaCC: r.NhaCC || '-',
      NhanVienPhuTrach: r.NhanVienPhuTrach || '-',
      MAVT: (r.MAVT || '').trim(),
      TENVT: r.TENVT || '-',
      DVT: r.DVT || '-',
      SoLuongDat: Number(r.SoLuongDat) || 0,
      SoLuongDaNhap: Number(r.SoLuongDaNhap) || 0,
      SoLuongConLai: Number(r.SoLuongConLai) || 0,
      TrangThaiVatTu: r.TrangThaiVatTu || '-'
    }),
    buildSummaryRow: (rows) => ({
      stt: '',
      MasoDDH: 'TỔNG CỘNG',
      SoLuongDat: rows.reduce((s, r) => s + (Number(r.SoLuongDat) || 0), 0),
      SoLuongDaNhap: rows.reduce((s, r) => s + (Number(r.SoLuongDaNhap) || 0), 0),
      SoLuongConLai: rows.reduce((s, r) => s + (Number(r.SoLuongConLai) || 0), 0)
    })
  },
  'receipt-stats-year': {
    sheetName: 'Thong Ke Nhap Kho',
    filePrefix: 'BaoCao_2_5_ThongKePhieuNhap',
    getTitle: ({ year }) => `BÁO CÁO 2.5: THỐNG KÊ PHIẾU NHẬP KHO NĂM ${year}`,
    fetch: ({ year }) => reportRepository.getReceiptStatsByYearReport(year),
    columns: [
      { header: 'Tháng', key: 'ThangLabel', width: 14, align: 'center' },
      { header: 'Năm', key: 'Nam', width: 10, align: 'center' },
      { header: 'Số Phiếu Nhập', key: 'SoPhieuNhap', width: 18, align: 'right', numFmt: '#,##0' },
      { header: 'Tổng Trị Giá Nhập (VNĐ)', key: 'TongGiaTriNhap', width: 26, align: 'right', numFmt: '#,##0', bold: true }
    ],
    mapRow: (r) => ({
      ThangLabel: `Tháng ${r.Thang}`,
      Nam: Number(r.Nam) || '',
      SoPhieuNhap: Number(r.SoPhieuNhap) || 0,
      TongGiaTriNhap: Number(r.TongGiaTriNhap) || 0
    }),
    buildSummaryRow: (rows) => ({
      ThangLabel: 'TỔNG CỘNG',
      Nam: '',
      SoPhieuNhap: rows.reduce((s, r) => s + (Number(r.SoPhieuNhap) || 0), 0),
      TongGiaTriNhap: rows.reduce((s, r) => s + (Number(r.TongGiaTriNhap) || 0), 0)
    })
  },
  'issue-stats-year': {
    sheetName: 'Thong Ke Xuat Kho',
    filePrefix: 'BaoCao_2_6_ThongKePhieuXuat',
    getTitle: ({ year }) => `BÁO CÁO 2.6: THỐNG KÊ PHIẾU XUẤT KHO NĂM ${year}`,
    fetch: ({ year }) => reportRepository.getIssueStatsByYearReport(year),
    columns: [
      { header: 'Tháng', key: 'ThangLabel', width: 14, align: 'center' },
      { header: 'Năm', key: 'Nam', width: 10, align: 'center' },
      { header: 'Số Phiếu Xuất', key: 'SoPhieuXuat', width: 18, align: 'right', numFmt: '#,##0' },
      { header: 'Tổng Trị Giá Xuất (VNĐ)', key: 'TongGiaTriXuat', width: 26, align: 'right', numFmt: '#,##0', bold: true }
    ],
    mapRow: (r) => ({
      ThangLabel: `Tháng ${r.Thang}`,
      Nam: Number(r.Nam) || '',
      SoPhieuXuat: Number(r.SoPhieuXuat) || 0,
      TongGiaTriXuat: Number(r.TongGiaTriXuat) || 0
    }),
    buildSummaryRow: (rows) => ({
      ThangLabel: 'TỔNG CỘNG',
      Nam: '',
      SoPhieuXuat: rows.reduce((s, r) => s + (Number(r.SoPhieuXuat) || 0), 0),
      TongGiaTriXuat: rows.reduce((s, r) => s + (Number(r.TongGiaTriXuat) || 0), 0)
    })
  },
  employees: {
    sheetName: 'Danh Sach Nhan Vien',
    filePrefix: 'DanhSachNhanVien',
    title: 'DANH SÁCH NHÂN VIÊN',
    hideOrgAndAuthor: true,
    fetch: () => reportRepository.getEmployeeListReport(),
    columns: [
      { header: 'STT', key: 'stt', width: 7, align: 'center' },
      { header: 'Mã NV', key: 'MANV', width: 10, align: 'center', bold: true },
      { header: 'Họ', key: 'HO', width: 22, align: 'left' },
      { header: 'Tên', key: 'TEN', width: 14, align: 'left', bold: true },
      { header: 'Địa Chỉ', key: 'DIACHI', width: 32, align: 'left' },
      { header: 'Ngày Sinh', key: 'NGAYSINH', width: 14, align: 'center' },
      { header: 'Lương (VNĐ)', key: 'LUONG', width: 18, align: 'right', numFmt: '#,##0', bold: true },
      { header: 'Ghi Chú', key: 'GHICHU', width: 26, align: 'left' }
    ],
    mapRow: (r, idx) => ({
      stt: idx + 1,
      MANV: r.MANV,
      HO: (r.HO || '').trim() || '-',
      TEN: (r.TEN || '').trim() || '-',
      DIACHI: (r.DIACHI || '').trim() || '-',
      NGAYSINH: formatDateVi(r.NGAYSINH),
      LUONG: Number(r.LUONG) || 0,
      GHICHU: (r.GHICHU || '').trim() || '-'
    }),
    summaryMerges: [['A', 'B', 'center'], ['C', 'F', 'left']],
    buildSummaryRow: (rows) => ({
      stt: 'TỔNG CỘNG',
      MANV: '',
      HO: `${rows.length} nhân viên`,
      TEN: '',
      DIACHI: '',
      NGAYSINH: '',
      LUONG: rows.reduce((s, r) => s + (Number(r.LUONG) || 0), 0),
      GHICHU: ''
    })
  },
  materials: {
    sheetName: 'Danh Muc Vat Tu',
    filePrefix: 'DanhMucVatTu',
    title: 'DANH MỤC VẬT TƯ',
    hideOrgAndAuthor: true,
    fetch: () => reportRepository.getMaterialListReport(),
    columns: [
      { header: 'STT', key: 'stt', width: 7, align: 'center' },
      { header: 'Mã VT', key: 'MAVT', width: 12, align: 'center', bold: true },
      { header: 'Tên Vật Tư', key: 'TENVT', width: 32, align: 'left', bold: true },
      { header: 'Đơn Vị Tính', key: 'DVT', width: 14, align: 'center' },
      { header: 'Số Lượng Tồn Kho', key: 'Soluongton', width: 20, align: 'right', numFmt: '#,##0', bold: true }
    ],
    mapRow: (r, idx) => ({
      stt: idx + 1,
      MAVT: (r.MAVT || '').trim(),
      TENVT: (r.TENVT || '').trim() || '-',
      DVT: (r.DVT || '').trim() || '-',
      Soluongton: Number(r.Soluongton) || 0
    }),
    summaryMerges: [['A', 'B', 'center'], ['C', 'D', 'left']],
    buildSummaryRow: (rows) => ({
      stt: 'TỔNG CỘNG',
      MAVT: '',
      TENVT: `${rows.length} vật tư`,
      DVT: '',
      Soluongton: rows.reduce((s, r) => s + (Number(r.Soluongton) || 0), 0)
    })
  },
  'detail-in-out': {
    sheetName: 'Chi Tiet Nhap Xuat',
    filePrefix: 'BaoCao_2_4_ChiTietNhapXuat',
    title: 'BÁO CÁO 2.4: BẢNG KÊ CHI TIẾT NHẬP / XUẤT',
    fetch: ({ fromDate, toDate }) => reportRepository.getDetailInOutReport(fromDate, toDate),
    columns: [
      { header: 'STT', key: 'stt', width: 7, align: 'center' },
      { header: 'Tháng/Năm', key: 'ThangNam', width: 12, align: 'center' },
      { header: 'Ngày', key: 'Ngay', width: 13, align: 'center' },
      { header: 'Loại', key: 'LoaiGiaoDich', width: 10, align: 'center' },
      { header: 'Mã Phiếu', key: 'MaPhieu', width: 13, align: 'left', bold: true },
      { header: 'Mã VT', key: 'MaVatTu', width: 10, align: 'center' },
      { header: 'Tên Vật Tư', key: 'TenVatTu', width: 28, align: 'left' },
      { header: 'ĐVT', key: 'DVT', width: 10, align: 'center' },
      { header: 'Số Lượng', key: 'SoLuong', width: 12, align: 'right', numFmt: '#,##0' },
      { header: 'Đơn Giá (VNĐ)', key: 'DonGia', width: 16, align: 'right', numFmt: '#,##0' },
      { header: 'Trị Giá (VNĐ)', key: 'TriGia', width: 18, align: 'right', numFmt: '#,##0', bold: true }
    ],
    mapRow: (r, idx) => ({
      stt: idx + 1,
      ThangNam: `${String(r.Thang).padStart(2, '0')}/${r.Nam}`,
      Ngay: formatDateVi(r.Ngay),
      LoaiGiaoDich: r.LoaiGiaoDich || '-',
      MaPhieu: (r.MaPhieu || '').trim(),
      MaVatTu: (r.MaVatTu || '').trim(),
      TenVatTu: r.TenVatTu || '-',
      DVT: r.DVT || '-',
      SoLuong: Number(r.SoLuong) || 0,
      DonGia: Number(r.DonGia) || 0,
      TriGia: Number(r.TriGia) || 0
    }),
    summaryMerges: [['A', 'J', 'center']],
    buildSummaryRow: (rows) => ({
      stt: 'TỔNG TRỊ GIÁ GIAO DỊCH',
      TriGia: rows.reduce((s, r) => s + (Number(r.TriGia) || 0), 0)
    })
  },
  'summary-in-out': {
    sheetName: 'Tong Hop Nhap Xuat',
    filePrefix: 'BaoCao_2_7_TongHopNhapXuat',
    title: 'BÁO CÁO 2.7: BẢNG TỔNG HỢP NHẬP XUẤT',
    fetch: ({ fromDate, toDate }) => reportRepository.getSummaryInOutReport(fromDate, toDate),
    columns: [
      { header: 'Ngày', key: 'Ngay', width: 15, align: 'center', bold: true },
      { header: 'Nhập (VNĐ)', key: 'TongNhap', width: 22, align: 'right', numFmt: '#,##0' },
      { header: 'Tỷ Lệ Nhập (%)', key: 'TyLeNhap', width: 16, align: 'right', numFmt: '0.00' },
      { header: 'Xuất (VNĐ)', key: 'TongXuat', width: 22, align: 'right', numFmt: '#,##0' },
      { header: 'Tỷ Lệ Xuất (%)', key: 'TyLeXuat', width: 16, align: 'right', numFmt: '0.00' }
    ],
    mapRow: (r) => ({
      Ngay: formatDateVi(r.Ngay),
      TongNhap: Number(r.TongNhap) || 0,
      TyLeNhap: Number(r.TyLeNhap) || 0,
      TongXuat: Number(r.TongXuat) || 0,
      TyLeXuat: Number(r.TyLeXuat) || 0
    }),
    buildSummaryRow: (rows) => {
      const totalIn = rows.reduce((s, r) => s + (Number(r.TongNhap) || 0), 0);
      const totalOut = rows.reduce((s, r) => s + (Number(r.TongXuat) || 0), 0);
      return {
        Ngay: 'TỔNG CỘNG',
        TongNhap: totalIn,
        TyLeNhap: totalIn > 0 ? 100 : 0,
        TongXuat: totalOut,
        TyLeXuat: totalOut > 0 ? 100 : 0
      };
    }
  }
};

function applyBorderToRow(row, colCount) {
  for (let i = 1; i <= colCount; i++) {
    row.getCell(i).border = {
      top: { style: 'thin', color: { argb: 'FF334155' } },
      left: { style: 'thin', color: { argb: 'FF334155' } },
      bottom: { style: 'thin', color: { argb: 'FF334155' } },
      right: { style: 'thin', color: { argb: 'FF334155' } }
    };
  }
}

/**
 * Tạo file Excel (.xlsx) theo mẫu báo cáo hành chính chuẩn cho báo cáo đang xem
 * @param {Object} params - { type, year, fromDate, toDate, exportedBy }
 * @returns {Promise<{ buffer: Buffer, filename: string }>}
 */
exports.exportReportExcel = async ({ type, year, fromDate, toDate, exportedBy }) => {
  const config = REPORT_EXCEL_CONFIGS[type];
  if (!config) {
    const err = new Error('Loại báo cáo không hợp lệ hoặc chưa hỗ trợ xuất Excel.');
    err.status = 400;
    throw err;
  }

  const parsedYear = parseInt(year, 10) || new Date().getFullYear();
  const rawRows = await config.fetch({ year: parsedYear, fromDate, toDate });
  const rows = Array.isArray(rawRows) ? rawRows : [];

  const workbook = new ExcelJS.Workbook();
  workbook.creator = exportedBy || 'QLVT ERP';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet(config.sheetName, {
    pageSetup: { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0 }
  });

  const colCount = config.columns.length;
  const lastColLetter = sheet.getColumn(colCount).letter;
  const reportTitle = typeof config.getTitle === 'function' ? config.getTitle({ year: parsedYear }) : config.title;
  const now = new Date();

  // Thiết lập độ rộng cột
  config.columns.forEach((col, idx) => {
    sheet.getColumn(idx + 1).width = col.width || 16;
  });

  const titleRowNum = config.hideOrgAndAuthor ? 1 : 4;
  const metaRowNum = config.hideOrgAndAuthor ? 2 : 5;
  const headerRowNum = config.hideOrgAndAuthor ? 4 : 7;

  if (!config.hideOrgAndAuthor) {
    // Dòng 1: Tên đơn vị
    sheet.mergeCells(`A1:${lastColLetter}1`);
    const orgCell = sheet.getCell('A1');
    orgCell.value = 'Đơn vị: Hệ thống quản lý vật tư';
    orgCell.font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    orgCell.alignment = { horizontal: 'left', vertical: 'middle' };

    // Dòng 2: Người lập
    sheet.mergeCells(`A2:${lastColLetter}2`);
    const authorCell = sheet.getCell('A2');
    authorCell.value = `Người lập: ${exportedBy || 'Hệ thống'}`;
    authorCell.font = { name: 'Times New Roman', size: 10, color: { argb: 'FF334155' } };
    authorCell.alignment = { horizontal: 'left', vertical: 'middle' };
  }

  // Tên báo cáo
  sheet.mergeCells(`A${titleRowNum}:${lastColLetter}${titleRowNum}`);
  const titleCell = sheet.getCell(`A${titleRowNum}`);
  titleCell.value = reportTitle;
  titleCell.font = { name: 'Times New Roman', size: 14, bold: true, color: { argb: 'FF0F172A' } };
  titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
  sheet.getRow(titleRowNum).height = 26;

  // Kỳ báo cáo
  sheet.mergeCells(`A${metaRowNum}:${lastColLetter}${metaRowNum}`);
  const metaCell = sheet.getCell(`A${metaRowNum}`);
  if (type === 'receipt-stats-year' || type === 'issue-stats-year') {
    metaCell.value = `Kỳ báo cáo: Năm ${parsedYear}  |  Thời điểm xuất: ${now.toLocaleString('vi-VN')}`;
  } else if (fromDate && toDate) {
    metaCell.value = `Kỳ báo cáo: từ ngày ${fromDate} đến ngày ${toDate}`;
  } else {
    metaCell.value = `Kỳ báo cáo: Tính đến ngày ${now.toLocaleDateString('vi-VN')} (${now.toLocaleTimeString('vi-VN')})`;
  }
  metaCell.font = { name: 'Times New Roman', size: 11, italic: true, color: { argb: 'FF334155' } };
  metaCell.alignment = { horizontal: 'center', vertical: 'middle' };

  // Header bảng dữ liệu
  const headerRow = sheet.getRow(headerRowNum);
  headerRow.height = 26;
  config.columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.header;
    cell.font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FF0F172A' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });
  applyBorderToRow(headerRow, colCount);

  // Các dòng dữ liệu
  const mappedRows = rows.map((r, idx) => config.mapRow(r, idx));
  let currentRowNum = headerRowNum + 1;

  if (mappedRows.length === 0) {
    sheet.mergeCells(`A${currentRowNum}:${lastColLetter}${currentRowNum}`);
    const emptyCell = sheet.getCell(`A${currentRowNum}`);
    emptyCell.value = 'Không có dữ liệu phát sinh cho báo cáo này.';
    emptyCell.font = { name: 'Times New Roman', size: 11, italic: true, color: { argb: 'FF64748B' } };
    emptyCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(currentRowNum).height = 22;
    applyBorderToRow(sheet.getRow(currentRowNum), colCount);
    currentRowNum++;
  } else {
    mappedRows.forEach((item) => {
      const row = sheet.getRow(currentRowNum);
      row.height = 20;
      config.columns.forEach((col, idx) => {
        const cell = row.getCell(idx + 1);
        cell.value = item[col.key];
        cell.font = { name: 'Times New Roman', size: 11, bold: Boolean(col.bold), color: { argb: 'FF0F172A' } };
        cell.alignment = { horizontal: col.align || 'left', vertical: 'middle' };
        if (col.numFmt) {
          cell.numFmt = col.numFmt;
        }
      });
      applyBorderToRow(row, colCount);
      currentRowNum++;
    });

    if (typeof config.buildSummaryRow === 'function') {
      const summaryData = config.buildSummaryRow(rows);
      const summaryRow = sheet.getRow(currentRowNum);
      summaryRow.height = 22;
      config.columns.forEach((col, idx) => {
        const cell = summaryRow.getCell(idx + 1);
        cell.value = summaryData[col.key] !== undefined ? summaryData[col.key] : '';
        cell.font = { name: 'Times New Roman', size: 11, bold: true, color: { argb: 'FF0F172A' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        cell.alignment = { horizontal: col.align || 'left', vertical: 'middle' };
        if (col.numFmt && cell.value !== '') {
          cell.numFmt = col.numFmt;
        }
      });
      applyBorderToRow(summaryRow, colCount);
      if (Array.isArray(config.summaryMerges)) {
        config.summaryMerges.forEach(([startCol, endCol, align = 'center']) => {
          sheet.mergeCells(`${startCol}${currentRowNum}:${endCol}${currentRowNum}`);
          sheet.getCell(`${startCol}${currentRowNum}`).alignment = { horizontal: align, vertical: 'middle' };
        });
      }
      currentRowNum++;
    }
  }

  const yearSuffix = (type === 'receipt-stats-year' || type === 'issue-stats-year') ? `_${parsedYear}` : '';
  const filename = `${config.filePrefix}${yearSuffix}_${formatDateFileSuffix()}.xlsx`;
  const buffer = await workbook.xlsx.writeBuffer();

  return { buffer: Buffer.from(buffer), filename };
};
