// ====================================================================================
// client/public/js/reports.js
// Xử lý Client-side cho Hệ thống Báo biểu & Thống kê
// Trọng tâm Thành viên 2: Báo cáo 2.3 (DDH chưa hoàn tất) & Báo cáo 2.5 (Nhập kho 12 tháng)
// ====================================================================================

// Trạng thái báo cáo đang hiển thị để phục vụ In / Lưu PDF và Xuất Excel (.xlsx)
let currentReportState = {
  type: null,
  title: '',
  year: null,
  fromDate: null,
  toDate: null
};

function escapeReportHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * 1. TẢI VÀ HIỂN THỊ CÁC BÁO CÁO CƠ BẢN (KHÔNG CẦN CHỌN NGÀY)
 */
async function loadReport(type) {
  const container = document.getElementById('reportResultContainer');
  const titleEl = document.getElementById('reportTitle');
  const contentEl = document.getElementById('reportContent');

  currentReportState = {
    type,
    title: '',
    year: null,
    fromDate: null,
    toDate: null
  };

  container.classList.remove('hidden');
  contentEl.innerHTML = '<div class="p-8 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin text-xl mr-2"></i> Đang tải dữ liệu báo cáo...</div>';

  // Cuộn trang xuống khu vực báo cáo
  container.scrollIntoView({ behavior: 'smooth' });

  try {
    if (type === 'pending-orders') {
      // BÁO CÁO ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT (THÀNH VIÊN 2)
      currentReportState.title = 'BÁO CÁO ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT';
      titleEl.innerHTML = '<i class="fa-solid fa-clock-rotate-left text-indigo-600 mr-2"></i> BÁO CÁO ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT';
      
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
        const statusTextClass = isChuaNhap ? 'text-rose-600' : 'text-amber-700';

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
            <td class="p-2.5 text-center font-medium ${statusTextClass}">${r.TrangThaiVatTu}</td>
          </tr>
        `;
      });

      contentEl.innerHTML = `
        <div class="space-y-4">
          <div class="flex justify-between items-center text-xs p-3 bg-indigo-50/60 rounded-lg border border-indigo-100 no-print">
            <span class="text-slate-600">Tổng số dòng vật tư còn thiếu trong toàn hệ thống:</span>
            <span class="font-bold text-sm font-mono text-rose-600">${totalConLai.toLocaleString('vi-VN')} đơn vị</span>
          </div>

          <table class="w-full text-left border-collapse border border-slate-200 rounded-lg overflow-hidden">
            <thead class="bg-slate-100 text-slate-700 uppercase text-[11px] font-bold border-b border-slate-200">
              <tr>
                <th class="p-2.5 text-center w-10">STT</th>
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
            <tfoot class="bg-slate-100 font-bold border-t border-slate-200 text-xs">
              <tr>
                <td colspan="10" class="p-2.5 text-right uppercase">Tổng cộng số lượng còn thiếu:</td>
                <td class="p-2.5 text-right font-mono text-rose-600">${totalConLai.toLocaleString('vi-VN')}</td>
                <td class="p-2.5"></td>
              </tr>
            </tfoot>
          </table>
        </div>
      `;

    } else if (type === 'employees') {
      // 2.1 Danh sách nhân viên (Sắp xếp tăng dần theo Tên + Họ)
      currentReportState.title = 'DANH SÁCH NHÂN VIÊN';
      titleEl.innerHTML = '<i class="fa-solid fa-users text-indigo-600 mr-2"></i> DANH SÁCH NHÂN VIÊN';
      const res = await apiRequest('/reports/employees');
      const data = res.data || [];

      if (data.length === 0) {
        contentEl.innerHTML = `
          <div class="p-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            <i class="fa-solid fa-users-slash text-3xl mb-2 text-slate-400"></i>
            <div class="font-bold text-base text-slate-700">Chưa có dữ liệu nhân viên</div>
            <p class="text-xs text-slate-500 mt-1">Hiện chưa có bản ghi nhân viên nào trong hệ thống.</p>
          </div>
        `;
        return;
      }

      let rowsHtml = '';
      let totalLuong = 0;
      data.forEach((nv, idx) => {
        const luong = Number(nv.LUONG) || 0;
        totalLuong += luong;
        const ho = escapeReportHtml((nv.HO || '').trim() || '-');
        const ten = escapeReportHtml((nv.TEN || '').trim() || '-');
        const diachi = escapeReportHtml((nv.DIACHI || '').trim() || '-');
        const ghichu = escapeReportHtml((nv.GHICHU || '').trim() || '-');
        const ngaysinh = nv.NGAYSINH ? new Date(nv.NGAYSINH).toLocaleDateString('vi-VN') : '-';

        rowsHtml += `
          <tr class="hover:bg-slate-50 text-xs">
            <td class="p-2.5 text-center text-slate-400 font-mono">${idx + 1}</td>
            <td class="p-2.5 text-center font-mono font-bold text-indigo-600">${escapeReportHtml(nv.MANV)}</td>
            <td class="p-2.5 font-medium text-slate-700">${ho}</td>
            <td class="p-2.5 font-bold text-slate-900">${ten}</td>
            <td class="p-2.5 text-slate-600">${diachi}</td>
            <td class="p-2.5 text-center text-slate-600">${ngaysinh}</td>
            <td class="p-2.5 text-right font-mono font-semibold text-slate-800">${luong.toLocaleString('vi-VN')} VNĐ</td>
            <td class="p-2.5 text-slate-500">${ghichu}</td>
          </tr>
        `;
      });

      contentEl.innerHTML = `
        <div class="space-y-4">
          <table class="w-full text-left border-collapse border border-slate-200 rounded-lg overflow-hidden text-xs">
            <thead class="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th class="p-2.5 text-center w-12">STT</th>
                <th class="p-2.5 text-center w-20">Mã NV</th>
                <th class="p-2.5">Họ</th>
                <th class="p-2.5">Tên</th>
                <th class="p-2.5">Địa Chỉ</th>
                <th class="p-2.5 text-center w-28">Ngày Sinh</th>
                <th class="p-2.5 text-right w-36">Lương</th>
                <th class="p-2.5">Ghi Chú</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              ${rowsHtml}
              <tr class="bg-slate-100 font-bold border-t border-slate-200 text-xs">
                <td colspan="2" class="p-2.5 text-center uppercase">Tổng cộng</td>
                <td colspan="4" class="p-2.5 text-slate-700">${data.length.toLocaleString('vi-VN')} nhân viên</td>
                <td class="p-2.5 text-right font-mono text-indigo-700">${totalLuong.toLocaleString('vi-VN')} VNĐ</td>
                <td class="p-2.5"></td>
              </tr>
            </tbody>
          </table>
        </div>
      `;

    } else if (type === 'materials') {
      // 2.2 Danh mục vật tư (Sắp xếp tăng dần theo Tên vật tư)
      currentReportState.title = 'DANH MỤC VẬT TƯ';
      titleEl.innerHTML = '<i class="fa-solid fa-boxes-stacked text-indigo-600 mr-2"></i> DANH MỤC VẬT TƯ';
      const res = await apiRequest('/reports/materials');
      const data = res.data || [];

      if (data.length === 0) {
        contentEl.innerHTML = `
          <div class="p-8 text-center text-slate-500 bg-slate-50 rounded-xl border border-slate-200">
            <i class="fa-solid fa-box-open text-3xl mb-2 text-slate-400"></i>
            <div class="font-bold text-base text-slate-700">Chưa có dữ liệu vật tư</div>
            <p class="text-xs text-slate-500 mt-1">Hiện chưa có bản ghi vật tư nào trong hệ thống.</p>
          </div>
        `;
        return;
      }

      let rowsHtml = '';
      let totalTonKho = 0;
      data.forEach((vt, idx) => {
        const ton = Number(vt.Soluongton) || 0;
        totalTonKho += ton;
        const mavt = escapeReportHtml((vt.MAVT || '').trim() || '-');
        const tenvt = escapeReportHtml((vt.TENVT || '').trim() || '-');
        const dvt = escapeReportHtml((vt.DVT || '').trim() || '-');
        const stockClass = ton > 0 ? 'text-emerald-600' : 'text-rose-600';

        rowsHtml += `
          <tr class="hover:bg-slate-50 text-xs">
            <td class="p-2.5 text-center text-slate-400 font-mono">${idx + 1}</td>
            <td class="p-2.5 text-center font-mono font-bold text-indigo-600">${mavt}</td>
            <td class="p-2.5 font-bold text-slate-900">${tenvt}</td>
            <td class="p-2.5 text-center text-slate-600">${dvt}</td>
            <td class="p-2.5 text-right font-mono font-bold ${stockClass}">${ton.toLocaleString('vi-VN')}</td>
          </tr>
        `;
      });

      contentEl.innerHTML = `
        <div class="space-y-4 max-w-3xl mx-auto">
          <table class="w-full text-left border-collapse border border-slate-200 rounded-lg overflow-hidden text-xs">
            <thead class="bg-slate-100 text-slate-700 font-bold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th class="p-2.5 text-center w-12">STT</th>
                <th class="p-2.5 text-center w-24">Mã VT</th>
                <th class="p-2.5">Tên Vật Tư</th>
                <th class="p-2.5 text-center w-32">Đơn Vị Tính</th>
                <th class="p-2.5 text-right w-40">Số Lượng Tồn Kho</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100 bg-white">
              ${rowsHtml}
              <tr class="bg-slate-100 font-bold border-t border-slate-200 text-xs">
                <td colspan="2" class="p-2.5 text-center uppercase">Tổng cộng</td>
                <td colspan="2" class="p-2.5 text-slate-700">${data.length.toLocaleString('vi-VN')} vật tư</td>
                <td class="p-2.5 text-right font-mono text-indigo-700">${totalTonKho.toLocaleString('vi-VN')}</td>
              </tr>
            </tbody>
          </table>
        </div>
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
    const reportTypeKey = isReceipt ? 'receipt-stats-year' : 'issue-stats-year';
    const plainTitle = `BÁO CÁO ${isReceipt ? '2.5: THỐNG KÊ PHIẾU NHẬP' : '2.6: THỐNG KÊ PHIẾU XUẤT'} NĂM ${year}`;
    currentReportState = {
      type: reportTypeKey,
      title: plainTitle,
      year,
      fromDate: null,
      toDate: null
    };
    titleEl.innerHTML = `<i class="fa-solid fa-calendar-days text-indigo-600 mr-2"></i> ${plainTitle}`;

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
        <div class="grid grid-cols-2 gap-4 p-3 bg-slate-50 rounded-lg border border-slate-200 text-xs no-print">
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
 * 3. HỖ TRỢ IN / LƯU PDF CHUẨN A4 (PHƯƠNG ÁN A)
 */
function printReport() {
  if (!currentReportState.type) {
    showToast('warning', 'Vui lòng chọn và tải một báo cáo trước khi in hoặc lưu PDF.');
    return;
  }

  const printHeaderRowEl = document.getElementById('printHeaderRow');
  const printHeaderLeftEl = document.getElementById('printHeaderLeft');
  const printTitleEl = document.getElementById('printReportTitle');
  const printMetaEl = document.getElementById('printReportMeta');
  const printDateLineEl = document.getElementById('printDateLine');
  const now = new Date();

  if (printHeaderRowEl && printHeaderLeftEl) {
    if (currentReportState.type === 'employees' || currentReportState.type === 'materials') {
      // Riêng Báo cáo 2.1 & 2.2: ẩn Đơn vị + Người lập, căn giữa Quốc hiệu Tiêu ngữ và tăng cỡ chữ lên text-sm (14px)
      printHeaderLeftEl.classList.add('hidden');
      printHeaderRowEl.classList.remove('grid-cols-2', 'text-xs', 'mb-3');
      printHeaderRowEl.classList.add('grid-cols-1', 'text-sm', 'leading-snug', 'mb-4');
    } else {
      // Các báo cáo khác giữ nguyên bố cục 2 cột mặc định (text-xs)
      printHeaderLeftEl.classList.remove('hidden');
      printHeaderRowEl.classList.remove('grid-cols-1', 'text-sm', 'leading-snug', 'mb-4');
      printHeaderRowEl.classList.add('grid-cols-2', 'text-xs', 'mb-3');
    }
  }

  if (printTitleEl) {
    printTitleEl.textContent = currentReportState.title || document.getElementById('reportTitle')?.innerText || 'BÁO CÁO HỆ THỐNG';
  }
  if (printMetaEl) {
    if (
      currentReportState.type === 'detail-in-out' ||
      currentReportState.type === 'summary-in-out'
    ) {
      printMetaEl.classList.add('hidden');
      printMetaEl.textContent = '';
    } else {
      printMetaEl.classList.remove('hidden');

      if (currentReportState.year) {
        printMetaEl.textContent = `Kỳ báo cáo: Năm ${currentReportState.year}  |  Thời điểm xuất: ${now.toLocaleString('vi-VN')}`;
      } else if (currentReportState.fromDate && currentReportState.toDate) {
        printMetaEl.textContent = `Kỳ báo cáo: từ ngày ${currentReportState.fromDate} đến ngày ${currentReportState.toDate}`;
      } else {
        printMetaEl.textContent = `Kỳ báo cáo: Tính đến ngày ${now.toLocaleDateString('vi-VN')} (${now.toLocaleTimeString('vi-VN')})`;
      }
    }
  }
  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();

  if (printDateLineEl) {
    printDateLineEl.textContent = `Ngày ${day} tháng ${month} năm ${year}`;
  }

  const PDF_FILE_PREFIXES = {
    employees: 'DanhSachNhanVien',
    materials: 'DanhMucVatTu'
  };
  const originalTitle = document.title;
  const pdfPrefix = PDF_FILE_PREFIXES[currentReportState.type];
  if (pdfPrefix) {
    document.title = `${pdfPrefix}_${year}-${month}-${day}`;
  }

  const restoreTitle = () => {
    document.title = originalTitle;
    window.removeEventListener('afterprint', restoreTitle);
  };
  window.addEventListener('afterprint', restoreTitle);

  window.print();
  setTimeout(restoreTitle, 1000);
}

/**
 * 4. XUẤT FILE EXCEL (.xlsx) THỰC TẾ TỪ BACKEND (PHƯƠNG ÁN A)
 */
async function exportCurrentReportExcel() {
  if (!currentReportState.type) {
    showToast('warning', 'Vui lòng chọn và tải một báo cáo trước khi xuất Excel.');
    return;
  }

  const btn = document.getElementById('btnExportExcel');
  const originalHtml = btn ? btn.innerHTML : '';
  if (btn) {
    btn.disabled = true;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Đang xuất...</span>';
  }

  try {
    const params = new URLSearchParams({ type: currentReportState.type });
    if (currentReportState.year) params.set('year', String(currentReportState.year));
    if (currentReportState.fromDate) params.set('fromDate', currentReportState.fromDate);
    if (currentReportState.toDate) params.set('toDate', currentReportState.toDate);

    const res = await fetch(`/reports/export-excel?${params.toString()}`, {
      headers: { 'Accept': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/json' }
    });

    if (!res.ok) {
      let errMsg = 'Không thể xuất file Excel cho báo cáo này.';
      try {
        const errJson = await res.json();
        if (errJson && errJson.message) errMsg = errJson.message;
      } catch (_) {}
      throw new Error(errMsg);
    }

    const blob = await res.blob();
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match ? match[1] : `BaoCao_${currentReportState.type}.xlsx`;

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);

    showToast('success', `Đã xuất file Excel ${filename}`);
  } catch (err) {
    showToast('error', err.message || 'Lỗi khi xuất file Excel.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = originalHtml;
    }
  }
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
  const reportName = reportType === 'detail-in-out'
    ? 'Báo cáo 2.4 — Chi tiết nhập / xuất'
    : 'Báo cáo 2.7 — Tổng hợp nhập / xuất';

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

  const plainTitle = type === 'detail-in-out'
    ? 'BÁO CÁO 2.4: BẢNG KÊ CHI TIẾT NHẬP / XUẤT'
    : 'BÁO CÁO 2.7: BẢNG TỔNG HỢP NHẬP XUẤT';

  currentReportState = {
    type,
    title: plainTitle,
    year: null,
    fromDate,
    toDate
  };

  try {
    const query = `fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`;
    if (type === 'detail-in-out') {
      titleEl.innerHTML = `<i class="fa-solid fa-table-list text-indigo-600 mr-2"></i> ${plainTitle}`;
      const response = await apiRequest(`/reports/detail-in-out?${query}`);
      renderDetailInOutReport(response.data || [], fromDate, toDate);
    } else if (type === 'summary-in-out') {
      titleEl.innerHTML = `<i class="fa-solid fa-file-invoice text-indigo-600 mr-2"></i> ${plainTitle}`;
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
    contentEl.innerHTML = `
      <div class="p-8 text-center text-slate-500 border rounded-lg">
        Không có giao dịch nhập hoặc xuất từ ${fromLabel} đến ${toLabel}.
      </div>`;
    return;
  }

  // Nhóm dữ liệu theo tháng và năm
  const groups = new Map();

  data.forEach(row => {
    const key = `${row.Nam}-${String(row.Thang).padStart(2, '0')}`;

    if (!groups.has(key)) {
      groups.set(key, []);
    }

    groups.get(key).push(row);
  });

  let grandImport = 0;
  let grandExport = 0;
  let sectionHtml = '';

  // Tạo bảng chi tiết cho từng tháng
  for (const [monthKey, rows] of groups.entries()) {
    let monthImport = 0;
    let monthExport = 0;

    let voucherNumber = 0;
    let previousVoucherKey = null;

    const detailRows = rows.map((r, index) => {
      const amount = Number(r.TriGia) || 0;

      const isImport = String(r.LoaiGiaoDich || '')
        .toUpperCase()
        .includes('NHẬP');

      // Tính tổng trị giá nhập / xuất
      if (isImport) {
        monthImport += amount;
      } else {
        monthExport += amount;
      }

      // Xác định các vật tư thuộc cùng một phiếu
      const voucherKey = [
        r.LoaiGiaoDich,
        r.Ngay,
        r.MaPhieu
      ].join('|');

      // Chỉ hiển thị thông tin phiếu ở dòng đầu tiên
      const isFirstRow = voucherKey !== previousVoucherKey;

      if (isFirstRow) {
        voucherNumber++;
      }

      previousVoucherKey = voucherKey;

      return `
        <tr class="border-b border-slate-100 hover:bg-slate-50 text-xs">

          <td class="p-2 text-center text-slate-400">
            ${isFirstRow ? voucherNumber : ''}
          </td>

          <td class="p-2 text-center">
            ${isFirstRow
              ? reportEscapeHtml(reportFormatDate(r.Ngay))
              : ''}
          </td>

          <td class="p-2 font-semibold ${
            isImport ? 'text-emerald-700' : 'text-amber-700'
          }">
            ${isFirstRow
              ? reportEscapeHtml(r.LoaiGiaoDich)
              : ''}
          </td>

          <td class="p-2 font-mono">
            ${isFirstRow
              ? reportEscapeHtml(r.MaPhieu)
              : ''}
          </td>

          <td class="p-2 font-mono">
            ${reportEscapeHtml(r.MaVatTu)}
          </td>

          <td class="p-2">
            ${reportEscapeHtml(r.TenVatTu)}
          </td>

          <td class="p-2 text-center">
            ${reportEscapeHtml(r.DVT || '-')}
          </td>

          <td class="p-2 text-right font-mono">
            ${(Number(r.SoLuong) || 0).toLocaleString('vi-VN')}
          </td>

          <td class="p-2 text-right font-mono">
            ${reportMoney(r.DonGia)}
          </td>

          <td class="p-2 text-right font-mono font-semibold">
            ${reportMoney(amount)}
          </td>

        </tr>`;
    }).join('');

    // Cộng tổng trị giá toàn bộ khoảng thời gian
    grandImport += monthImport;
    grandExport += monthExport;

    const [year, month] = monthKey.split('-');

    // Tạo khu vực báo cáo của từng tháng
    sectionHtml += `
      <section class="mb-6">

        <!-- Tiêu đề tháng -->
        <div class="mb-2">
          <h4 class="font-bold text-sm text-slate-800">
            THÁNG ${Number(month)}/${year}
          </h4>
        </div>

        <!-- Bảng chi tiết nhập xuất -->
        <div class="overflow-x-auto">
          <table class="w-full min-w-[900px] text-left border-collapse border border-slate-200">

            <thead class="bg-slate-100 text-slate-700 uppercase text-[10px]">
              <tr>
                <th class="p-2 text-center">#</th>
                <th class="p-2 text-center">Ngày</th>
                <th class="p-2">Loại</th>
                <th class="p-2">Mã phiếu</th>
                <th class="p-2">Mã VT</th>
                <th class="p-2">Tên vật tư</th>
                <th class="p-2 text-center">ĐVT</th>
                <th class="p-2 text-right">Số lượng</th>
                <th class="p-2 text-right">Đơn giá</th>
                <th class="p-2 text-right">Trị giá</th>
              </tr>
            </thead>

            <tbody>
              ${detailRows}
            </tbody>

          </table>
        </div>

        <!-- Tổng trị giá nhập / xuất của tháng -->
        <div class="flex flex-wrap justify-end gap-5 mt-3 p-3 bg-slate-50 rounded-lg border border-slate-200 text-sm">

          <span class="text-emerald-700">
            Tổng nhập:
            <b>${reportMoney(monthImport)} VNĐ</b>
          </span>

          <span class="text-amber-700">
            Tổng xuất:
            <b>${reportMoney(monthExport)} VNĐ</b>
          </span>

        </div>

      </section>`;
  }

  // Hiển thị toàn bộ báo cáo
  contentEl.innerHTML = `
    <div class="space-y-4">

      <!-- Khoảng thời gian báo cáo -->
      <div class="text-xs text-slate-500 pdf-hide">
        Khoảng thời gian:
        <b>${fromLabel}</b> đến <b>${toLabel}</b>
        · ${data.length.toLocaleString('vi-VN')} dòng chi tiết
      </div>

      <!-- Tổng trị giá toàn bộ khoảng thời gian -->
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">

        <div class="p-3 rounded-lg bg-emerald-50 border border-emerald-100">
          <div class="text-xs text-emerald-700">
            Tổng trị giá nhập
          </div>

          <div class="font-bold text-lg text-emerald-800">
            ${reportMoney(grandImport)} VNĐ
          </div>
        </div>

        <div class="p-3 rounded-lg bg-amber-50 border border-amber-100">
          <div class="text-xs text-amber-700">
            Tổng trị giá xuất
          </div>

          <div class="font-bold text-lg text-amber-800">
            ${reportMoney(grandExport)} VNĐ
          </div>
        </div>

      </div>

      <!-- Chi tiết từng tháng -->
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
    <div class="text-xs text-slate-500 pdf-hide">TỔNG HỢP NHẬP XUẤT từ ngày <b>${reportFormatDate(fromDate)}</b> đến ngày <b>${reportFormatDate(toDate)}</b></div>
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
