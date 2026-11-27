/* Print preview độc lập. File này được nạp sau reports.js để thay thế printReport(). */
window.currentReportPreviewUrl = null;

function setSimpleReportPreview(type) {
  window.currentReportPreviewUrl = `/reports/preview?type=${encodeURIComponent(type)}`;
}

function setYearReportPreview(type, year) {
  window.currentReportPreviewUrl = `/reports/preview?type=${encodeURIComponent(type)}&year=${encodeURIComponent(year)}`;
}

function setDateRangeReportPreview(type, fromDate, toDate) {
  const query = new URLSearchParams({ type, fromDate, toDate });
  window.currentReportPreviewUrl = `/reports/preview?${query.toString()}`;
}

function printReport() {
  if (!window.currentReportPreviewUrl) {
    alert('Vui lòng tải báo cáo trước khi xem trước bản in.');
    return;
  }
  window.open(window.currentReportPreviewUrl, '_blank', 'noopener');
}