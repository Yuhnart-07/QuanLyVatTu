// ====================================================================================
// client/public/js/reports.js
// Xử lý Client-side cho Hệ thống Báo biểu & Thống kê
// Trọng tâm Thành viên 2: Báo cáo 2.3 (DDH chưa hoàn tất) & Báo cáo 2.5 (Nhập kho 12 tháng)
// ====================================================================================

/**
 * 1. TẢI VÀ HIỂN THỊ CÁC BÁO CÁO CƠ BẢN (KHÔNG CẦN CHỌN NGÀY)
 */
async function loadReport(type) {
  setSimpleReportPreview(type);

  const container = document.getElementById('reportResultContainer');
  const titleEl = document.getElementById('reportTitle');
  const contentEl = document.getElementById('reportContent');

  container.classList.remove('hidden');
  contentEl.innerHTML = '<div class="p-8 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin text-xl mr-2"></i> Đang tải dữ liệu báo cáo...</div>';

  // Cuộn trang xuống khu vực báo cáo
  container.scrollIntoView({ behavior: 'smooth' });

  try {
    if (type === 'pending-orders') {
      // BÁO CÁO 2.3 — ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT (THÀNH VIÊN 2)
      titleEl.innerHTML = '<i class="fa-solid fa-clock-rotate-left text-indigo-600 mr-2"></i> BÁO CÁO 2.3: ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT (CHƯA NHẬP ĐỦ)';
      
      const res = await apiRequest('/reports/pending-orders');
      const data = res.data || [];

      if (data.length === 0) {
        contentEl.innerHTML = `
          <div class="p-8 text-center text-emerald-600 bg-emerald-50/50 rounded-xl border border-emerald-100">
            <i class="fa-solid fa-circle-check text-4xl mb-2"></i>
            <div class="font-bold text-base">Tuyệt vời! Tất cả đơn đặt hàng đều đã được nhập đủ 100%.</div>
            <p class="text-xs text-slate-500 mt-1">Không có đơn đặt hàng nào bị tồn đọng chưa giao nhận.</p>
          </div>
        `;
        return;
      }

      let rowsHtml = '';
      let totalConLai = 0;

      data.forEach((r, idx) => {
        const slDat = Number(r.SoLuongDat) || 0;
        const daNhap = Number(r.SoLuongDaNhap) || 0;
        const conLai = Number(r.SoLuongConLai) || 0;
        totalConLai += conLai;

        const isChuaNhap = daNhap === 0;
        const badgeClass = isChuaNhap 
          ? 'bg-rose-50 text-rose-700 border-rose-200' 
          : 'bg-amber-50 text-amber-700 border-amber-200';

        rowsHtml += `
          <tr class="hover:bg-slate-50/80 transition text-xs">
            <td class="p-2.5 text-center text-slate-400 font-mono">${idx + 1}</td>
            <td class="p-2.5 font-mono font-bold text-indigo-600">${r.MasoDDH}</td>
            <td class="p-2.5 text-slate-600">${r.NgayDat ? new Date(r.NgayDat).toLocaleDateString('vi-VN') : '-'}</td>
            <td class="p-2.5 font-medium text-slate-800">${r.NhaCC || '-'}</td>
            <td class="p-2.5 text-slate-600">${r.NhanVienPhuTrach || '-'}</td>
            <td class="p-2.5 font-mono font-semibold text-slate-700">${r.MAVT}</td>
            <td class="p-2.5 font-medium text-slate-800">${r.TENVT}</td>
            <td class="p-2.5 text-center text-slate-500">${r.DVT || '-'}</td>
            <td class="p-2.5 text-right font-mono">${slDat.toLocaleString('vi-VN')}</td>
            <td class="p-2.5 text-right font-mono text-slate-500">${daNhap.toLocaleString('vi-VN')}</td>
            <td class="p-2.5 text-right font-mono font-bold text-rose-600">${conLai.toLocaleString('vi-VN')}</td>
            <td class="p-2.5 text-center">
              <span class="inline-block px-2 py-0.5 rounded text-[11px] font-semibold border ${badgeClass}">
                ${r.TrangThaiVatTu}
              </span>
            </td>
          </tr>
        `;
      });

      contentEl.innerHTML = `
        <div class="space-y-4">
          <div class="flex justify-between items-center text-xs p-3 bg-indigo-50/60 rounded-lg border border-indigo-100">
            <span class="text-slate-600">Tổng số dòng vật tư còn thiếu trong toàn hệ thống:</span>
            <span class="font-bold text-sm font-mono text-rose-600">${totalConLai.toLocaleString('vi-VN')} đơn vị</span>
          </div>

          <table class="w-full text-left border-collapse border border-slate-200 rounded-lg overflow-hidden">
            <thead class="bg-slate-100 text-slate-700 uppercase text-[11px] font-bold border-b border-slate-200">
              <tr>
                <th class="p-2.5 text-center w-10">#</th>
                <th class="p-2.5">Mã DDH</th>
                <th class="p-2.5">Ngày Đặt</th>
                <th class="p-2.5">Nhà Cung Cấp</th>
                <th class="p-2.5">NV Phụ Trách</th>
                <th class="p-2.5">Mã VT</th>
                <th class="p-2.5">Tên Vật Tư</th>
                <th class="p-2.5 text-center">ĐVT</th>
                <th class="p-2.5 text-right">SL Đặt</th>
                <th class="p-2.5 text-right">Đã Nhập</th>
                <th class="p-2.5 text-right text-rose-600">Còn Thiếu</th>
                <th class="p-2.5 text-center">Trạng Thái</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              ${rowsHtml}
            </tbody>
          </table>
        </div>
      `;

    } else if (type === 'employees') {
      // 2.1 Danh sách nhân viên
      titleEl.innerHTML = '<i class="fa-solid fa-users text-indigo-600 mr-2"></i> BÁO CÁO 2.1: DANH SÁCH NHÂN VIÊN';
      const res = await apiRequest('/reports/employees');
      const data = res.data || [];
      let rowsHtml = '';
      data.forEach((nv, idx) => {
        rowsHtml += `
          <tr class="hover:bg-slate-50 text-xs">
            <td class="p-2 text-center text-slate-400 font-mono">${idx + 1}</td>
            <td class="p-2 font-mono font-bold text-indigo-600">${nv.MANV}</td>
            <td class="p-2 font-medium text-slate-800">${nv.HO} ${nv.TEN}</td>
            <td class="p-2 text-slate-600">${nv.DIACHI || '-'}</td>
            <td class="p-2 text-slate-600">${nv.NGAYSINH ? new Date(nv.NGAYSINH).toLocaleDateString('vi-VN') : '-'}</td>
            <td class="p-2 text-right font-mono font-semibold">${Number(nv.LUONG || 0).toLocaleString('vi-VN')} VNĐ</td>
            <td class="p-2 text-slate-500">${nv.GHICHU || '-'}</td>
          </tr>
        `;
      });
      contentEl.innerHTML = `
        <table class="w-full text-left border-collapse border border-slate-200 text-xs">
          <thead class="bg-slate-100 font-bold uppercase text-[11px] border-b">
            <tr>
              <th class="p-2 text-center w-10">#</th>
              <th class="p-2">Mã NV</th>
              <th class="p-2">Họ và Tên</th>
              <th class="p-2">Địa Chỉ</th>
              <th class="p-2">Ngày Sinh</th>
              <th class="p-2 text-right">Lương</th>
              <th class="p-2">Ghi Chú</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
        </table>
      `;

    } else if (type === 'materials') {
      // 2.2 Danh mục vật tư
      titleEl.innerHTML = '<i class="fa-solid fa-boxes-stacked text-indigo-600 mr-2"></i> BÁO CÁO 2.2: DANH MỤC VẬT TƯ VÀ TỒN KHO';
      const res = await apiRequest('/reports/materials');
      const data = res.data || [];
      let rowsHtml = '';
      data.forEach((vt, idx) => {
        rowsHtml += `
          <tr class="hover:bg-slate-50 text-xs">
            <td class="p-2 text-center text-slate-400 font-mono">${idx + 1}</td>
            <td class="p-2 font-mono font-bold text-indigo-600">${vt.MAVT}</td>
            <td class="p-2 font-semibold text-slate-800">${vt.TENVT}</td>
            <td class="p-2 text-center text-slate-600">${vt.DVT || '-'}</td>
            <td class="p-2 text-right font-mono font-bold text-emerald-600">${Number(vt.Soluongton || 0).toLocaleString('vi-VN')}</td>
          </tr>
        `;
      });
      contentEl.innerHTML = `
        <table class="w-full text-left border-collapse border border-slate-200 text-xs">
          <thead class="bg-slate-100 font-bold uppercase text-[11px] border-b">
            <tr>
              <th class="p-2 text-center w-10">#</th>
              <th class="p-2">Mã VT</th>
              <th class="p-2">Tên Vật Tư</th>
              <th class="p-2 text-center">Đơn Vị Tính</th>
              <th class="p-2 text-right">Số Lượng Tồn Kho</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100">${rowsHtml}</tbody>
        </table>
      `;
    }
  } catch (err) {
    contentEl.innerHTML = `<div class="p-6 text-center text-rose-500 font-semibold">Lỗi khi tải báo cáo: ${err.message}</div>`;
  }
}

/**
 * 2. MỞ MODAL CHỌN NĂM THỐNG KÊ (BÁO CÁO 2.5 NHẬP KHO HOẶC 2.6 XUẤT KHO)
 */
function openYearReportModal() {
  const currentYear = new Date().getFullYear();
  const formHtml = `
    <form id="yearReportForm" onsubmit="handleYearReportSubmit(event)" class="space-y-4">
      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Loại Báo Cáo Thống Kê</label>
        <select id="modalReportType" class="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none bg-white">
          <option value="receipt">2.5 Thống kê Phiếu Nhập & Trị giá nhập (Thành viên 2)</option>
          <option value="issue">2.6 Thống kê Phiếu Xuất & Trị giá xuất (Thành viên 3)</option>
        </select>
      </div>

      <div>
        <label class="block text-xs font-semibold text-slate-700 mb-1">Năm Tài Chính Khảo Sát</label>
        <input 
          type="number" 
          id="modalReportYear" 
          value="${currentYear}" 
          min="2000" 
          max="2100" 
          required 
          class="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none"
        >
      </div>

      <div class="flex justify-end space-x-2 pt-3 border-t border-slate-100">
        <button type="button" onclick="closeModal()" class="sapo-btn btn-sapo-cancel">Đóng</button>
        <button type="submit" class="sapo-btn btn-sapo-primary">Xem Thống Kê</button>
      </div>
    </form>
  `;

  openModal('Thống Kê Giao Dịch 12 Tháng Theo Năm', formHtml, 'max-w-md');
}

/**
 * XỬ LÝ SUBMIT CHỌN NĂM BÁO CÁO 2.5
 */
async function handleYearReportSubmit(e) {
  e.preventDefault();
  const type = document.getElementById('modalReportType').value;
  const year = document.getElementById('modalReportYear').value || new Date().getFullYear();
  
  setYearReportPreview(type, year);
  
  closeModal();

  const container = document.getElementById('reportResultContainer');
  const titleEl = document.getElementById('reportTitle');
  const contentEl = document.getElementById('reportContent');

  container.classList.remove('hidden');
  contentEl.innerHTML = '<div class="p-8 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin text-xl mr-2"></i> Đang tổng hợp dữ liệu 12 tháng...</div>';
  container.scrollIntoView({ behavior: 'smooth' });

  try {
    const endpoint = type === 'receipt' ? `/reports/receipt-stats-year?year=${year}` : `/reports/issue-stats-year?year=${year}`;
    const res = await apiRequest(endpoint);
    const data = res.data || [];

    const isReceipt = type === 'receipt';
    titleEl.innerHTML = `<i class="fa-solid fa-calendar-days text-indigo-600 mr-2"></i> BÁO CÁO ${isReceipt ? '2.5: THỐNG KÊ PHIẾU NHẬP' : '2.6: THỐNG KÊ PHIẾU XUẤT'} NĂM ${year}`;

    let rowsHtml = '';
    let totalPhieu = 0;
    let totalTien = 0;

    data.forEach(m => {
      const soPhieu = Number(isReceipt ? m.SoPhieuNhap : m.SoPhieuXuat) || 0;
      const tongTien = Number(isReceipt ? m.TongGiaTriNhap : m.TongGiaTriXuat) || 0;
      totalPhieu += soPhieu;
      totalTien += tongTien;

      rowsHtml += `
        <tr class="hover:bg-slate-50 text-xs">
          <td class="p-2.5 text-center font-bold text-slate-700">Tháng ${m.Thang}</td>
          <td class="p-2.5 text-right font-mono font-semibold ${soPhieu > 0 ? 'text-[#0088ff]' : 'text-slate-400'}">
            ${soPhieu.toLocaleString('vi-VN')}
          </td>
          <td class="p-2.5 text-right font-mono font-semibold ${tongTien > 0 ? (isReceipt ? 'text-emerald-700' : 'text-amber-700') : 'text-slate-400'}">
            ${tongTien.toLocaleString('vi-VN')} VNĐ
          </td>
        </tr>
      `;
    });

    contentEl.innerHTML = `
      <div class="space-y-4">
        <!-- Thẻ tóm tắt cả năm -->
        <div class="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs">
          <div>
            <span class="block text-slate-500">Tổng số phiếu ${isReceipt ? 'nhập' : 'xuất'} trong năm:</span>
            <span class="font-bold text-sm font-mono text-[#0088ff]">${totalPhieu.toLocaleString('vi-VN')} phiếu</span>
          </div>
          <div>
            <span class="block text-slate-500">Tổng giá trị ${isReceipt ? 'nhập' : 'xuất'} cả năm ${year}:</span>
            <span class="font-bold text-sm font-mono ${isReceipt ? 'text-emerald-700' : 'text-amber-700'}">${totalTien.toLocaleString('vi-VN')} VNĐ</span>
          </div>
        </div>

        <!-- Bảng 12 tháng -->
        <table class="w-full text-left border-collapse border border-slate-200 rounded-lg overflow-hidden text-xs">
          <thead class="bg-slate-100 font-bold uppercase text-[11px] border-b border-slate-200">
            <tr>
              <th class="p-2.5 text-center w-24">Thời Gian</th>
              <th class="p-2.5 text-right w-44">Số Phiếu ${isReceipt ? 'Nhập' : 'Xuất'}</th>
              <th class="p-2.5 text-right">Tổng Trị Giá (VNĐ)</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-100 bg-white">
            ${rowsHtml}
          </tbody>
          <tfoot class="bg-slate-100 font-bold border-t border-slate-200">
            <tr>
              <td class="p-2.5 text-center">TỔNG CỘNG</td>
              <td class="p-2.5 text-right font-mono text-[#0088ff]">${totalPhieu.toLocaleString('vi-VN')}</td>
              <td class="p-2.5 text-right font-mono ${isReceipt ? 'text-emerald-700' : 'text-amber-700'}">${totalTien.toLocaleString('vi-VN')} VNĐ</td>
            </tr>
          </tfoot>
        </table>
      </div>
    `;
  } catch (err) {
    contentEl.innerHTML = `<div class="p-6 text-center text-rose-500">Lỗi khi tải thống kê: ${err.message}</div>`;
  }
}

/**
 * 3. HỖ TRỢ IN / XUẤT BÁO CÁO
 */
function printReport() {
  window.print();
}

// ====================================================================================
// BÁO CÁO 2.4 VÀ 2.7 — CHỌN KHOẢNG NGÀY, HIỂN THỊ CHI TIẾT VÀ TỔNG HỢP
// ====================================================================================

function reportEscapeHtml(value) {
  return String(value === null || value === undefined ? '' : value)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function reportFormatDate(value) {
  if (!value) return '-';
  // SQL DATE được trình duyệt trả về dạng YYYY-MM-DD hoặc ISO.
  const text = String(value).slice(0, 10);
  const parts = text.split('-');
  return parts.length === 3 ? `${parts[2]}/${parts[1]}/${parts[0]}` : text;
}

function reportMoney(value) {
  return (Number(value) || 0).toLocaleString('vi-VN', { maximumFractionDigits: 2 });
}

function openDateRangeReportModal(reportType) {
  if (!['detail-in-out', 'summary-in-out'].includes(reportType)) return;

  const today = new Date();
  const todayText = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const firstDay = `${today.getFullYear()}-01-01`;
  const reportName = reportType === 'detail-in-out' ? 'Báo cáo 2.4 — Chi tiết nhập / xuất' : 'Báo cáo 2.7 — Tổng hợp nhập / xuất';

  const formHtml = `
    <form id="dateRangeReportForm" onsubmit="handleDateRangeReportSubmit(event)" class="space-y-4">
      <input type="hidden" id="dateRangeReportType" value="${reportType}">
      <p class="text-xs text-slate-500">${reportName}. Chọn ngày bắt đầu và ngày kết thúc để truy vấn dữ liệu.</p>
      <div>
        <label for="reportFromDate" class="block text-xs font-semibold text-slate-700 mb-1">Từ ngày</label>
        <input type="date" id="reportFromDate" value="${firstDay}" max="${todayText}" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none">
      </div>
      <div>
        <label for="reportToDate" class="block text-xs font-semibold text-slate-700 mb-1">Đến ngày</label>
        <input type="date" id="reportToDate" value="${todayText}" max="${todayText}" required class="w-full px-3 py-2 text-sm border border-slate-200 rounded-lg focus:border-indigo-500 focus:outline-none">
      </div>
      <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
        <button type="button" onclick="closeModal()" class="sapo-btn btn-sapo-cancel">Hủy</button>
        <button type="submit" class="sapo-btn btn-sapo-save"><i class="fa-solid fa-magnifying-glass mr-1"></i> Lập báo cáo</button>
      </div>
    </form>`;

  openModal(reportName, formHtml, 'max-w-lg');
}

async function handleDateRangeReportSubmit(event) {
  event.preventDefault();
  const type = document.getElementById('dateRangeReportType').value;
  const fromDate = document.getElementById('reportFromDate').value;
  const toDate = document.getElementById('reportToDate').value;

  setDateRangeReportPreview(type, fromDate, toDate);

  if (!fromDate || !toDate) {
    showToast('error', 'Vui lòng chọn đầy đủ khoảng thời gian.');
    return;
  }
  if (fromDate > toDate) {
    showToast('error', 'Ngày bắt đầu không được lớn hơn ngày kết thúc.');
    return;
  }

  closeModal();
  const container = document.getElementById('reportResultContainer');
  const titleEl = document.getElementById('reportTitle');
  const contentEl = document.getElementById('reportContent');
  container.classList.remove('hidden');
  container.scrollIntoView({ behavior: 'smooth' });
  contentEl.innerHTML = '<div class="p-8 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-2"></i> Đang tổng hợp dữ liệu...</div>';

  try {
    const query = `fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`;
    if (type === 'detail-in-out') {
      titleEl.innerHTML = '<i class="fa-solid fa-table-list text-indigo-600 mr-2"></i> BÁO CÁO 2.4: BẢNG KÊ CHI TIẾT NHẬP / XUẤT';
      const response = await apiRequest(`/reports/detail-in-out?${query}`);
      renderDetailInOutReport(response.data || [], fromDate, toDate);
    } else if (type === 'summary-in-out') {
      titleEl.innerHTML = '<i class="fa-solid fa-file-invoice text-indigo-600 mr-2"></i> BÁO CÁO 2.7: TỔNG HỢP NHẬP XUẤT';
      const response = await apiRequest(`/reports/summary-in-out?${query}`);
      renderSummaryInOutReport(response.data || [], fromDate, toDate);
    }
  } catch (error) {
    contentEl.innerHTML = `<div class="p-6 text-center text-rose-600">Không thể lập báo cáo: ${reportEscapeHtml(error.message)}</div>`;
  }
}

function renderDetailInOutReport(data, fromDate, toDate) {
  const contentEl = document.getElementById('reportContent');
  const fromLabel = reportFormatDate(fromDate);
  const toLabel = reportFormatDate(toDate);

  if (!data.length) {
    contentEl.innerHTML = `<div class="p-8 text-center text-slate-500 border rounded-lg">Không có giao dịch nhập hoặc xuất từ ${fromLabel} đến ${toLabel}.</div>`;
    return;
  }

  const groups = new Map();
  data.forEach(row => {
    const key = `${row.Nam}-${String(row.Thang).padStart(2, '0')}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  });

  let grandImport = 0;
  let grandExport = 0;
  let sectionHtml = '';

  for (const [monthKey, rows] of groups.entries()) {
    let monthImport = 0;
    let monthExport = 0;
    const detailRows = rows.map((r, index) => {
      const amount = Number(r.TriGia) || 0;
      if (r.LoaiGiaoDich === 'NHẬP') monthImport += amount;
      else monthExport += amount;
      const typeClass = r.LoaiGiaoDich === 'NHẬP' ? 'text-emerald-700' : 'text-amber-700';
      return `<tr class="border-b border-slate-100 hover:bg-slate-50 text-xs">
        <td class="p-2 text-center text-slate-400">${index + 1}</td>
        <td class="p-2 text-center">${reportEscapeHtml(reportFormatDate(r.Ngay))}</td>
        <td class="p-2 font-semibold ${typeClass}">${reportEscapeHtml(r.LoaiGiaoDich)}</td>
        <td class="p-2 font-mono">${reportEscapeHtml(r.MaPhieu)}</td>
        <td class="p-2 font-mono">${reportEscapeHtml(r.MaVatTu)}</td>
        <td class="p-2">${reportEscapeHtml(r.TenVatTu)}</td>
        <td class="p-2 text-center">${reportEscapeHtml(r.DVT || '-')}</td>
        <td class="p-2 text-right font-mono">${(Number(r.SoLuong) || 0).toLocaleString('vi-VN')}</td>
        <td class="p-2 text-right font-mono">${reportMoney(r.DonGia)}</td>
        <td class="p-2 text-right font-mono font-semibold">${reportMoney(amount)}</td>
      </tr>`;
    }).join('');

    grandImport += monthImport;
    grandExport += monthExport;
    const [year, month] = monthKey.split('-');
    sectionHtml += `<section class="mb-6">
      <div class="flex flex-wrap justify-between gap-2 mb-2">
        <h4 class="font-bold text-sm text-slate-800">THÁNG ${Number(month)}/${year}</h4>
        <div class="text-xs flex gap-4"><span class="text-emerald-700">Nhập: <b>${reportMoney(monthImport)} VNĐ</b></span><span class="text-amber-700">Xuất: <b>${reportMoney(monthExport)} VNĐ</b></span></div>
      </div>
      <table class="w-full min-w-[900px] text-left border-collapse border border-slate-200">
        <thead class="bg-slate-100 text-slate-700 uppercase text-[10px]"><tr>
          <th class="p-2 text-center">#</th><th class="p-2 text-center">Ngày</th><th class="p-2">Loại</th><th class="p-2">Mã phiếu</th><th class="p-2">Mã VT</th><th class="p-2">Tên vật tư</th><th class="p-2 text-center">ĐVT</th><th class="p-2 text-right">Số lượng</th><th class="p-2 text-right">Đơn giá</th><th class="p-2 text-right">Trị giá</th>
        </tr></thead><tbody>${detailRows}</tbody>
      </table>
    </section>`;
  }

  contentEl.innerHTML = `<div class="space-y-4">
    <div class="text-xs text-slate-500">Khoảng thời gian: <b>${fromLabel}</b> đến <b>${toLabel}</b> · ${data.length.toLocaleString('vi-VN')} dòng chi tiết</div>
    <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
      <div class="p-3 rounded-lg bg-emerald-50 border border-emerald-100"><div class="text-xs text-emerald-700">Tổng trị giá nhập</div><div class="font-bold text-lg text-emerald-800">${reportMoney(grandImport)} VNĐ</div></div>
      <div class="p-3 rounded-lg bg-amber-50 border border-amber-100"><div class="text-xs text-amber-700">Tổng trị giá xuất</div><div class="font-bold text-lg text-amber-800">${reportMoney(grandExport)} VNĐ</div></div>
    </div>
    ${sectionHtml}
  </div>`;
}

function renderSummaryInOutReport(data, fromDate, toDate) {
  const contentEl = document.getElementById('reportContent');
  const totalImport = data.reduce((sum, row) => sum + (Number(row.TongNhap) || 0), 0);
  const totalExport = data.reduce((sum, row) => sum + (Number(row.TongXuat) || 0), 0);

  if (!data.length) {
    contentEl.innerHTML = '<div class="p-8 text-center text-slate-500 border rounded-lg">Không có ngày nào trong khoảng thời gian được chọn.</div>';
    return;
  }

  const rows = data.map(r => `<tr class="border-b border-slate-100 hover:bg-slate-50 text-xs">
    <td class="p-2.5 text-center font-medium">${reportEscapeHtml(reportFormatDate(r.Ngay))}</td>
    <td class="p-2.5 text-right font-mono text-emerald-700">${reportMoney(r.TongNhap)}</td>
    <td class="p-2.5 text-right font-mono">${(Number(r.TyLeNhap) || 0).toFixed(2)}%</td>
    <td class="p-2.5 text-right font-mono text-amber-700">${reportMoney(r.TongXuat)}</td>
    <td class="p-2.5 text-right font-mono">${(Number(r.TyLeXuat) || 0).toFixed(2)}%</td>
  </tr>`).join('');

  contentEl.innerHTML = `<div class="space-y-4">
    <div class="text-xs text-slate-500">TỔNG HỢP NHẬP XUẤT từ ngày <b>${reportFormatDate(fromDate)}</b> đến ngày <b>${reportFormatDate(toDate)}</b></div>
    <div class="overflow-x-auto"><table class="w-full min-w-[700px] text-left border-collapse border border-slate-200">
      <thead class="bg-slate-100 text-slate-700 uppercase text-[11px]"><tr>
        <th class="p-2.5 text-center">Ngày</th><th class="p-2.5 text-right">Nhập (VNĐ)</th><th class="p-2.5 text-right">Tỷ lệ</th><th class="p-2.5 text-right">Xuất (VNĐ)</th><th class="p-2.5 text-right">Tỷ lệ</th>
      </tr></thead>
      <tbody>${rows}</tbody>
      <tfoot class="bg-slate-100 font-bold border-t-2 border-slate-300"><tr>
        <td class="p-2.5 text-center">TỔNG CỘNG</td>
        <td class="p-2.5 text-right font-mono text-emerald-700">${reportMoney(totalImport)}</td>
        <td class="p-2.5 text-right">${totalImport > 0 ? '100.00%' : '0.00%'}</td>
        <td class="p-2.5 text-right font-mono text-amber-700">${reportMoney(totalExport)}</td>
        <td class="p-2.5 text-right">${totalExport > 0 ? '100.00%' : '0.00%'}</td>
      </tr></tfoot>
    </table></div>
    <p class="text-[11px] text-slate-500">Tỷ lệ nhập = trị giá nhập trong ngày / tổng trị giá nhập toàn kỳ × 100%. Tỷ lệ xuất được tính tương tự.</p>
  </div>`;
}
