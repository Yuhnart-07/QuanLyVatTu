// =======================================================
// server/services/reportService.js
// Nghiệp vụ cung cấp dữ liệu cho 7 Báo biểu
// Tham chiếu: De.md Mục II.2
// =======================================================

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

// Validate date-only values (YYYY-MM-DD) before passing them to SQL Server.
function validateDateRange(fromDate, toDate) {
  const isRealDate = (value) => {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year
      && date.getUTCMonth() === month - 1
      && date.getUTCDate() === day;
  };

  if (!isRealDate(fromDate) || !isRealDate(toDate)) {
    const error = new Error('Vui lòng chọn ngày bắt đầu và ngày kết thúc hợp lệ.');
    error.status = 400;
    throw error;
  }

  if (fromDate > toDate) {
    const error = new Error('Ngày bắt đầu không được lớn hơn ngày kết thúc.');
    error.status = 400;
    throw error;
  }
}

exports.getDetailInOutReport = async (fromDate, toDate) => {
  validateDateRange(fromDate, toDate);
  return await reportRepository.getDetailInOutReport(fromDate, toDate);
};

function validateReportYear(year) {
  if (!Number.isInteger(Number(year)) || Number(year) < 1753 || Number(year) > 9998) {
    const error = new Error('Năm thống kê phải là số nguyên hợp lệ từ 1753 đến 9998.');
    error.status = 400;
    throw error;
  }
  return Number(year);
}

exports.getReceiptStatsByYearReport = async (year) =>
  reportRepository.getReceiptStatsByYearReport(validateReportYear(year));

exports.getIssueStatsByYearReport = async (year) =>
  reportRepository.getIssueStatsByYearReport(validateReportYear(year));

exports.getSummaryInOutReport = async (fromDate, toDate) => {
  return await reportRepository.getSummaryInOutReport(fromDate, toDate);
};
