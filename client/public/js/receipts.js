// ====================================================================================
// client/public/js/receipts.js
// Xử lý Client-side cho Module Phiếu Nhập Kho (Thành viên 2)
// Tích hợp: Base UI Design System Sapo, Modal, Confirm, Toast, apiRequest, Phân trang & Tìm kiếm
// Tham chiếu: Rule.md, docs/01-SYSTEM_RULES.md, docs/03-BUSINESS_MODULES.md
// ====================================================================================

let currentReceipts = [];
let filteredReceipts = [];
let currentPage = 1;
let pageSize = 10;

document.addEventListener('DOMContentLoaded', () => {
  initReceiptDataFromDOM();
  populateReceiptFilterOptions();

  const searchInput = document.getElementById('receiptSearchInput');
  const searchFieldSelect = document.getElementById('receiptSearchField');
  const supplierSelect = document.getElementById('filterReceiptSupplier');
  const employeeSelect = document.getElementById('filterReceiptEmployee');
  const fromDateInput = document.getElementById('filterReceiptFromDate');
  const toDateInput = document.getElementById('filterReceiptToDate');

  if (searchInput) searchInput.addEventListener('input', applyReceiptFilters);
  if (searchFieldSelect) {
    searchFieldSelect.addEventListener('change', () => {
      updateReceiptSearchPlaceholder();
      applyReceiptFilters();
    });
  }
  if (supplierSelect) supplierSelect.addEventListener('change', applyReceiptFilters);
  if (employeeSelect) employeeSelect.addEventListener('change', applyReceiptFilters);
  if (fromDateInput) fromDateInput.addEventListener('change', applyReceiptFilters);
  if (toDateInput) toDateInput.addEventListener('change', applyReceiptFilters);

  const pageSizeSelect = document.getElementById('pageSizeSelect');
  if (pageSizeSelect) {
    pageSize = parseInt(pageSizeSelect.value, 10) || 10;
    pageSizeSelect.addEventListener('change', (e) => {
      changePageSize(e.target.value);
    });
  }

  updateReceiptSearchPlaceholder();
  applyReceiptFilters();
});

function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJs(str) {
  if (str === null || str === undefined) return '';
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Khởi tạo dữ liệu phiếu nhập từ server render
 */
function initReceiptDataFromDOM() {
  if (Array.isArray(window.INITIAL_RECEIPTS)) {
    currentReceipts = window.INITIAL_RECEIPTS.map(r => ({
      ...r,
      MAPN: (r.MAPN || '').trim(),
      MasoDDH: (r.MasoDDH || '').trim()
    }));
  } else {
    currentReceipts = [];
  }
  filteredReceipts = [...currentReceipts];
}

/**
 * Cập nhật 3 thẻ thống kê tổng quan (Quick Metrics)
 */
function updateReceiptStatistics(list) {
  const totalReceiptsEl = document.getElementById('statTotalReceipts');
  const totalValueEl = document.getElementById('statTotalReceiptValue');
  const uniqueOrdersEl = document.getElementById('statUniqueOrders');

  const count = list.length;
  let totalValue = 0;
  const uniqueOrders = new Set();

  list.forEach(r => {
    totalValue += Number(r.TongTien) || 0;
    const maso = (r.MasoDDH || '').trim();
    if (maso) uniqueOrders.add(maso);
  });

  if (totalReceiptsEl) totalReceiptsEl.innerText = count.toString();
  if (totalValueEl) totalValueEl.innerText = `${Number(totalValue).toLocaleString('vi-VN')} đ`;
  if (uniqueOrdersEl) uniqueOrdersEl.innerText = uniqueOrders.size.toString();
}

function normalizeSearchText(str) {
  if (str === null || str === undefined) return '';
  if (typeof window.removeVietnameseTones === 'function') {
    return window.removeVietnameseTones(str);
  }
  return String(str)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, m => (m === 'đ' ? 'd' : 'D'))
    .toLowerCase()
    .trim();
}

function getDateIsoString(dateVal) {
  if (!dateVal) return '';
  const raw = String(dateVal).trim();
  const isoMatch = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (isoMatch) return isoMatch[1];

  const dt = new Date(dateVal);
  if (Number.isNaN(dt.getTime())) return '';
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDateSearchVariants(dateVal) {
  const iso = getDateIsoString(dateVal);
  if (!iso) return [];
  const [y, m, d] = iso.split('-');
  return [
    `${d}/${m}/${y}`,
    `${parseInt(d, 10)}/${parseInt(m, 10)}/${y}`,
    `${d}-${m}-${y}`,
    iso
  ];
}

function getFieldValuesForSearch(pn, searchField) {
  const hoTenNV = pn.HoTenNV || (`Mã NV: ${pn.MANV}`);
  switch (searchField) {
    case 'MAPN':
      return [pn.MAPN];
    case 'MasoDDH':
      return [pn.MasoDDH];
    case 'NhaCC':
      return [pn.NhaCC];
    case 'HoTenNV':
      return [hoTenNV, pn.MANV !== undefined && pn.MANV !== null ? String(pn.MANV) : ''];
    case 'NGAY':
      return getDateSearchVariants(pn.NGAY);
    default:
      return [
        pn.MAPN,
        pn.MasoDDH,
        pn.NhaCC,
        hoTenNV,
        pn.MANV !== undefined && pn.MANV !== null ? String(pn.MANV) : '',
        ...getDateSearchVariants(pn.NGAY)
      ];
  }
}

function compileSafeRegex(query) {
  try {
    const rawRegex = new RegExp(query, 'i');
    const normalizedPattern = normalizeSearchText(query);
    const normalizedRegex = normalizedPattern ? new RegExp(normalizedPattern, 'i') : rawRegex;
    return { valid: true, rawRegex, normalizedRegex };
  } catch (err) {
    return { valid: false };
  }
}

const RECEIPT_SEARCH_HINTS = {
  all: 'Tìm theo mã PN, mã DDH, nhà cung cấp, nhân viên, ngày...',
  MAPN: 'Nhập mã phiếu nhập cần tìm (VD: PN000001)...',
  MasoDDH: 'Nhập mã đơn đặt hàng cần tìm (VD: DDH00002)...',
  NhaCC: 'Nhập tên nhà cung cấp (hỗ trợ không dấu)...',
  HoTenNV: 'Nhập tên hoặc mã nhân viên nhận...',
  NGAY: 'Nhập ngày nhập cần tìm (VD: 15/03/2024 hoặc 2024-03)...'
};

function updateReceiptSearchPlaceholder() {
  const searchInput = document.getElementById('receiptSearchInput');
  const searchField = document.getElementById('receiptSearchField')?.value || 'all';
  if (searchInput) {
    searchInput.placeholder = RECEIPT_SEARCH_HINTS[searchField] || RECEIPT_SEARCH_HINTS.all;
  }
}

function matchesSearchQuery(values, query, compiledRegex) {
  if (!query) return true;

  const cleanValues = values
    .filter(v => v !== null && v !== undefined && String(v).trim() !== '')
    .map(v => String(v).trim());

  if (cleanValues.length === 0) return false;

  if (compiledRegex && compiledRegex.valid) {
    return cleanValues.some(val =>
      compiledRegex.rawRegex.test(val) ||
      compiledRegex.normalizedRegex.test(normalizeSearchText(val))
    );
  }

  if (typeof window.matchSearchTerms === 'function') {
    return window.matchSearchTerms(cleanValues, query);
  }

  const normalizedQuery = normalizeSearchText(query);
  return cleanValues.some(val => normalizeSearchText(val).includes(normalizedQuery));
}

/**
 * Cập nhật danh sách lựa chọn cho các dropdown bộ lọc theo field
 */
function populateReceiptFilterOptions() {
  const supplierSelect = document.getElementById('filterReceiptSupplier');
  const employeeSelect = document.getElementById('filterReceiptEmployee');

  if (supplierSelect) {
    const prevSupplier = supplierSelect.value;
    const suppliers = Array.from(new Set(
      currentReceipts.map(r => (r.NhaCC || '').trim()).filter(Boolean)
    )).sort((a, b) => a.localeCompare(b, 'vi'));

    supplierSelect.innerHTML = '<option value="">Tất cả nhà cung cấp</option>' +
      suppliers.map(s => `<option value="${escapeHtml(s)}">${escapeHtml(s)}</option>`).join('');
    if (prevSupplier && suppliers.includes(prevSupplier)) {
      supplierSelect.value = prevSupplier;
    }
  }

  if (employeeSelect) {
    const prevEmployee = employeeSelect.value;
    const employees = Array.from(new Set(
      currentReceipts.map(r => (r.HoTenNV || (`Mã NV: ${r.MANV}`)).trim()).filter(Boolean)
    )).sort((a, b) => a.localeCompare(b, 'vi'));

    employeeSelect.innerHTML = '<option value="">Tất cả nhân viên</option>' +
      employees.map(emp => `<option value="${escapeHtml(emp)}">${escapeHtml(emp)}</option>`).join('');
    if (prevEmployee && employees.includes(prevEmployee)) {
      employeeSelect.value = prevEmployee;
    }
  }
}

function hasActiveReceiptFilters() {
  const query = (document.getElementById('receiptSearchInput')?.value || '').trim();
  const supplier = document.getElementById('filterReceiptSupplier')?.value || '';
  const employee = document.getElementById('filterReceiptEmployee')?.value || '';
  const fromDate = document.getElementById('filterReceiptFromDate')?.value || '';
  const toDate = document.getElementById('filterReceiptToDate')?.value || '';
  return Boolean(query || supplier || employee || fromDate || toDate);
}

/**
 * Kết hợp Tìm kiếm Regex (theo field chọn) + Bộ lọc theo field -> cập nhật bảng, phân trang & Quick Metrics
 */
function applyReceiptFilters() {
  const query = (document.getElementById('receiptSearchInput')?.value || '').trim();
  const searchField = document.getElementById('receiptSearchField')?.value || 'all';
  const supplier = document.getElementById('filterReceiptSupplier')?.value || '';
  const employee = document.getElementById('filterReceiptEmployee')?.value || '';
  const fromDate = document.getElementById('filterReceiptFromDate')?.value || '';
  const toDate = document.getElementById('filterReceiptToDate')?.value || '';

  const compiledRegex = query ? compileSafeRegex(query) : { valid: true };

  filteredReceipts = currentReceipts.filter(pn => {
    if (supplier && (pn.NhaCC || '').trim() !== supplier) {
      return false;
    }

    const hoTenNV = (pn.HoTenNV || (`Mã NV: ${pn.MANV}`)).trim();
    if (employee && hoTenNV !== employee) {
      return false;
    }

    if (fromDate || toDate) {
      const ngayIso = getDateIsoString(pn.NGAY);
      if (!ngayIso) return false;
      if (fromDate && ngayIso < fromDate) return false;
      if (toDate && ngayIso > toDate) return false;
    }

    if (query) {
      const values = getFieldValuesForSearch(pn, searchField);
      if (!matchesSearchQuery(values, query, compiledRegex)) {
        return false;
      }
    }

    return true;
  });

  const btnReset = document.getElementById('btnResetReceiptFilters');
  if (btnReset) {
    btnReset.disabled = !hasActiveReceiptFilters();
  }

  currentPage = 1;
  renderPaginatedTable();
  updateReceiptStatistics(filteredReceipts);
}

function handleReceiptSearch() {
  applyReceiptFilters();
}

function resetReceiptFilters() {
  const searchInput = document.getElementById('receiptSearchInput');
  const searchFieldSelect = document.getElementById('receiptSearchField');
  const supplierSelect = document.getElementById('filterReceiptSupplier');
  const employeeSelect = document.getElementById('filterReceiptEmployee');
  const fromDateInput = document.getElementById('filterReceiptFromDate');
  const toDateInput = document.getElementById('filterReceiptToDate');

  if (searchInput) searchInput.value = '';
  if (searchFieldSelect) searchFieldSelect.value = 'all';
  if (supplierSelect) supplierSelect.value = '';
  if (employeeSelect) employeeSelect.value = '';
  if (fromDateInput) fromDateInput.value = '';
  if (toDateInput) toDateInput.value = '';

  updateReceiptSearchPlaceholder();
  applyReceiptFilters();
}

/**
 * Vẽ lại bảng phiếu nhập theo phân trang hiện tại
 */
function renderPaginatedTable() {
  const tbody = document.getElementById('receiptsTableBody');
  if (!tbody) return;

  const total = filteredReceipts.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  if (total === 0) {
    const isFiltering = hasActiveReceiptFilters();
    const emptyMessage = isFiltering
      ? 'Không tìm thấy phiếu nhập nào khớp với điều kiện tìm kiếm / bộ lọc hiện tại.'
      : 'Chưa có phiếu nhập kho nào trong hệ thống.';

    tbody.innerHTML = `
      <tr>
        <td colspan="8" class="px-4 py-12 text-center text-slate-400">
          <div class="flex flex-col items-center justify-center">
            <i class="fa-solid ${isFiltering ? 'fa-magnifying-glass' : 'fa-box-open'} text-4xl mb-3 text-slate-300"></i>
            <span class="text-sm font-medium">${emptyMessage}</span>
          </div>
        </td>
      </tr>
    `;
    updatePaginationControls(0, 0, 0, totalPages);
    return;
  }

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, total);
  const pageItems = filteredReceipts.slice(startIndex, endIndex);

  tbody.innerHTML = pageItems.map((pn, idx) => {
    const mapn = (pn.MAPN || '').trim();
    const masoDDH = (pn.MasoDDH || '').trim();
    const ngayFormatted = pn.NGAY ? new Date(pn.NGAY).toLocaleDateString('vi-VN') : '-';
    const hoTenNV = pn.HoTenNV || ('Mã NV: ' + pn.MANV);
    const tongTien = Number(pn.TongTien || 0).toLocaleString('vi-VN');

    return `
      <tr
        class="hover:bg-slate-50/80 transition cursor-pointer"
        onclick="viewReceiptDetails('${escapeJs(mapn)}')"
      >
        <td class="text-center text-slate-400 text-xs font-mono">${startIndex + idx + 1}</td>
        <td class="sapo-cell-code text-emerald-600 font-bold font-mono">${escapeHtml(mapn)}</td>
        <td class="text-xs text-slate-600">${ngayFormatted}</td>
        <td class="font-mono text-xs font-semibold text-indigo-600">${escapeHtml(masoDDH || '-')}</td>
        <td class="text-xs text-slate-800 font-medium">${escapeHtml(pn.NhaCC || '-')}</td>
        <td class="text-xs text-slate-600">${escapeHtml(hoTenNV)}</td>
        <td class="sapo-cell-amount text-right font-mono font-semibold text-emerald-700">
          ${tongTien} VNĐ
        </td>
        <td class="text-center space-x-1" onclick="event.stopPropagation()">
          <button
            onclick="viewReceiptDetails('${escapeJs(mapn)}')"
            class="sapo-btn-icon"
            title="Xem chi tiết phiếu nhập"
          >
            <i class="fa-solid fa-eye text-blue-600"></i>
          </button>
          <button
            onclick="handleDeleteReceipt('${escapeJs(mapn)}')"
            class="sapo-btn-icon delete"
            title="Xóa phiếu nhập và hoàn tác tồn kho"
          >
            <i class="fa-solid fa-trash-can text-rose-500"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  updatePaginationControls(startIndex + 1, endIndex, total, totalPages);
}

function updatePaginationControls(start, end, total, totalPages) {
  const pageRangeText = document.getElementById('pageRangeText');
  const totalRecordsText = document.getElementById('totalRecordsText');
  const pageSizeSelect = document.getElementById('pageSizeSelect');
  const btnPrev = document.getElementById('btnPrevPage');
  const btnNext = document.getElementById('btnNextPage');
  const pageContainer = document.getElementById('pageNumbersContainer');

  if (pageRangeText) pageRangeText.innerText = total > 0 ? `${start} - ${end}` : '0 - 0';
  if (totalRecordsText) totalRecordsText.innerText = total.toString();
  if (pageSizeSelect && String(pageSizeSelect.value) !== String(pageSize)) {
    pageSizeSelect.value = String(pageSize);
  }
  if (btnPrev) btnPrev.disabled = currentPage <= 1;
  if (btnNext) btnNext.disabled = currentPage >= totalPages || total === 0;

  if (pageContainer) {
    if (total === 0) {
      pageContainer.innerHTML = '';
      return;
    }

    const pages = getPaginationPageList(currentPage, totalPages);
    pageContainer.innerHTML = pages.map(p => {
      if (p === '...') {
        return '<span class="px-1 text-slate-400 font-medium text-xs">...</span>';
      }
      if (p === currentPage) {
        return `
          <button type="button"
            class="w-7 h-7 flex items-center justify-center rounded-lg bg-[#0088ff] text-white font-semibold text-xs shadow-sm"
            title="Trang ${p}">
            ${p}
          </button>
        `;
      }
      return `
        <button type="button" onclick="goToPage(${p})"
          class="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium text-xs transition"
          title="Đến trang ${p}">
          ${p}
        </button>
      `;
    }).join('');
  }
}

function getPaginationPageList(current, total) {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  const list = [1];
  if (current > 3) list.push('...');
  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);
  for (let i = start; i <= end; i++) list.push(i);
  if (current < total - 2) list.push('...');
  list.push(total);
  return list;
}

function changePageSize(newSize) {
  const size = parseInt(newSize, 10);
  if (!isNaN(size) && size > 0) {
    pageSize = size;
    currentPage = 1;
    renderPaginatedTable();
  }
}

function goToPage(page) {
  const p = parseInt(page, 10);
  const totalPages = Math.max(1, Math.ceil(filteredReceipts.length / pageSize));
  if (!isNaN(p) && p >= 1 && p <= totalPages) {
    currentPage = p;
    renderPaginatedTable();
  }
}

function goToPrevPage() {
  if (currentPage > 1) goToPage(currentPage - 1);
}

function goToNextPage() {
  const totalPages = Math.max(1, Math.ceil(filteredReceipts.length / pageSize));
  if (currentPage < totalPages) goToPage(currentPage + 1);
}

/**
 * Tải lại danh sách phiếu nhập từ Backend qua AJAX và cập nhật giao diện tức thì
 */
async function reloadReceiptsData() {
  try {
    const res = await apiRequest('/receipts');
    if (res && res.success && Array.isArray(res.data)) {
      currentReceipts = res.data.map(r => ({
        ...r,
        MAPN: (r.MAPN || '').trim(),
        MasoDDH: (r.MasoDDH || '').trim()
      }));

      populateReceiptFilterOptions();
      applyReceiptFilters();
    }
  } catch (err) {
    console.error('Lỗi khi tải lại danh sách phiếu nhập:', err);
  }
}

/**
 * 1. MỞ MODAL LẬP PHIẾU NHẬP KHO MỚI
 */
async function openCreateReceiptModal() {
  // Sinh mã phiếu nhập ngẫu nhiên dạng PN000xxx
  const randomSuffix = Math.floor(100000 + Math.random() * 900000);
  const defaultMapn = `PN${randomSuffix.toString().substring(0, 6)}`;

  let orders = [];
  try {
    const res = await apiRequest('/receipts/available-orders');
    if (res && res.data) {
      orders = res.data;
    }
  } catch (e) {
    console.warn('Không tải được danh sách đơn hàng còn cần nhập:', e.message);
  }

  const hasAvailableOrders = orders.length > 0;
  let orderOptions = hasAvailableOrders
    ? '<option value="">-- Chọn đơn đặt hàng căn cứ --</option>'
    : '<option value="">-- Không còn đơn đặt hàng nào cần nhập --</option>';

  orders.forEach(o => {
    const maso = (o.MasoDDH || '').trim();
    const ngayLabel = o.NGAY ? new Date(o.NGAY).toLocaleDateString('vi-VN') : '';
    orderOptions += `<option value="${escapeHtml(maso)}">${escapeHtml(maso)} - ${escapeHtml(o.NhaCC || 'Chưa rõ NCC')} (${ngayLabel})</option>`;
  });

  const emptyTableNotice = hasAvailableOrders
    ? 'Vui lòng chọn một Đơn đặt hàng ở trên để hiển thị danh mục vật tư còn cần nhập.'
    : 'Tất cả đơn đặt hàng đã nhập đủ 100% hoặc chưa có đơn đặt hàng nào cần nhập kho.';

  const formHtml = `
    <form id="createReceiptForm" onsubmit="handleCreateReceiptSubmit(event)" class="space-y-4">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Mã Phiếu Nhập <span class="text-rose-500">*</span></label>
          <input 
            type="text" 
            id="modalMapn" 
            name="mapn" 
            value="${defaultMapn}" 
            maxlength="8" 
            required 
            placeholder="Ví dụ: PN000001" 
            class="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none uppercase"
          >
          <p class="text-[11px] text-slate-400 mt-0.5">Tối đa 8 ký tự chữ hoặc số.</p>
        </div>

        <div>
          <label class="block text-xs font-semibold text-slate-700 mb-1">Đơn Đặt Hàng Căn Cứ <span class="text-rose-500">*</span></label>
          <select 
            id="modalMasoDDH" 
            name="masoDDH" 
            required 
            ${hasAvailableOrders ? '' : 'disabled'}
            onchange="handleSelectOrderChange(this.value)"
            class="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none font-mono ${hasAvailableOrders ? 'bg-white' : 'bg-slate-100 text-slate-500 cursor-not-allowed'}"
          >
            ${orderOptions}
          </select>
          <p class="text-[11px] text-slate-400 mt-0.5">Chỉ hiển thị các đơn hàng còn vật tư chưa nhập đủ.</p>
        </div>
      </div>

      <!-- Khu vực danh sách chi tiết vật tư của đơn hàng -->
      <div class="pt-2">
        <div class="flex justify-between items-center mb-2">
          <label class="block text-xs font-semibold text-slate-700">Chi Tiết Vật Tư Thực Nhận</label>
          <span id="orderItemSummary" class="text-xs text-slate-500 font-medium"></span>
        </div>

        <div class="border border-slate-200 rounded-lg overflow-hidden bg-slate-50/50">
          <div class="max-h-64 overflow-y-auto">
            <table class="w-full text-left text-xs border-collapse">
              <thead class="bg-slate-100 text-slate-600 font-semibold sticky top-0 border-b border-slate-200">
                <tr>
                  <th class="p-2.5">Vật tư</th>
                  <th class="p-2.5 text-center">ĐVT</th>
                  <th class="p-2.5 text-right">SL Đặt</th>
                  <th class="p-2.5 text-right">Đã Nhập</th>
                  <th class="p-2.5 text-right text-emerald-600">Còn Lại</th>
                  <th class="p-2.5 text-right w-24">SL Nhận</th>
                  <th class="p-2.5 text-right w-28">Đơn Giá (VNĐ)</th>
                  <th class="p-2.5 text-right w-28">Thành Tiền</th>
                </tr>
              </thead>
              <tbody id="receiptItemsTableBody" class="divide-y divide-slate-100 bg-white">
                <tr>
                  <td colspan="8" class="p-6 text-center ${hasAvailableOrders ? 'text-slate-400' : 'text-amber-600 font-medium'}">
                    ${emptyTableNotice}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <!-- Tổng kết thành tiền -->
      <div class="flex justify-between items-center p-3 bg-blue-50/60 rounded-lg border border-blue-100 text-xs">
        <span class="text-slate-600">Tổng giá trị phiếu nhập tạm tính:</span>
        <span id="receiptTotalAmount" class="font-bold font-mono text-sm text-[#0088ff]">0 VNĐ</span>
      </div>

      <!-- Footer nút bấm Modal -->
      <div class="flex justify-end space-x-2 pt-3 border-t border-slate-100">
        <button type="button" onclick="closeModal()" class="sapo-btn btn-sapo-cancel">
          <i class="fa-solid fa-xmark"></i>
          <span>Thoát</span>
        </button>
        <button type="submit" id="btnSubmitReceipt" ${hasAvailableOrders ? '' : 'disabled'} class="sapo-btn btn-sapo-save ${hasAvailableOrders ? '' : 'opacity-50 cursor-not-allowed'}">
          <i class="fa-solid fa-floppy-disk"></i>
          <span>Lưu Phiếu Nhập</span>
        </button>
      </div>
    </form>
  `;

  openModal('Lập Phiếu Nhập Kho Mới', formHtml, 'max-w-4xl');
}

/**
 * 2. KHI NGƯỜI DÙNG CHỌN ĐƠN ĐẶT HÀNG TRONG FORM
 */
async function handleSelectOrderChange(masoDDH) {
  const tbody = document.getElementById('receiptItemsTableBody');
  const summarySpan = document.getElementById('orderItemSummary');
  const btnSubmit = document.getElementById('btnSubmitReceipt');
  if (!masoDDH) {
    tbody.innerHTML = '<tr><td colspan="8" class="p-6 text-center text-slate-400">Vui lòng chọn một Đơn đặt hàng ở trên.</td></tr>';
    summarySpan.textContent = '';
    recalculateTotalReceiptAmount();
    return;
  }

  tbody.innerHTML = '<tr><td colspan="8" class="p-6 text-center text-slate-500"><i class="fa-solid fa-spinner fa-spin mr-1"></i> Đang tải dữ liệu vật tư của đơn hàng...</td></tr>';

  try {
    const res = await apiRequest(`/receipts/order-items/${encodeURIComponent(masoDDH)}`);
    const items = (res.data || []).filter(it => (Number(it.ConLai) || 0) > 0);

    if (items.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="p-6 text-center text-amber-600">Đơn hàng này không có chi tiết vật tư hoặc đã nhập đủ toàn bộ.</td></tr>';
      summarySpan.textContent = '0 mặt hàng';
      if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.classList.add('opacity-50', 'cursor-not-allowed');
      }
      recalculateTotalReceiptAmount();
      return;
    }

    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.classList.remove('opacity-50', 'cursor-not-allowed');
    }

    summarySpan.textContent = `${items.length} mặt hàng còn thiếu`;
    let html = '';

    items.forEach(it => {
      const mavt = (it.MAVT || '').trim();
      const conLai = Number(it.ConLai) || 0;
      const defaultSl = conLai; // Mặc định điền lượng còn lại để tiện thao tác

      html += `
        <tr class="hover:bg-slate-50/80 transition" data-mavt="${escapeHtml(mavt)}" data-tenvt="${escapeHtml(it.TENVT || mavt)}" data-conlai="${conLai}">
          <td class="p-2.5">
            <div class="font-semibold text-slate-800">${escapeHtml(it.TENVT)}</div>
            <div class="text-[11px] font-mono text-slate-400">${escapeHtml(mavt)}</div>
          </td>
          <td class="p-2.5 text-center text-slate-600">${escapeHtml(it.DVT || '-')}</td>
          <td class="p-2.5 text-right font-mono">${Number(it.SoLuongDat).toLocaleString('vi-VN')}</td>
          <td class="p-2.5 text-right font-mono text-slate-500">${Number(it.DaNhap).toLocaleString('vi-VN')}</td>
          <td class="p-2.5 text-right font-mono font-bold text-emerald-600">${conLai.toLocaleString('vi-VN')}</td>
          <td class="p-2.5 text-right">
            <input 
              type="number" 
              name="soluong_${escapeHtml(mavt)}"
              class="w-20 px-2 py-1 text-xs text-right font-mono border border-slate-200 rounded focus:border-[#0088ff] focus:outline-none input-receipt-qty"
              min="0" 
              max="${conLai}" 
              step="1"
              value="${defaultSl}"
              oninput="handleItemInputChange(this, ${conLai})"
            >
          </td>
          <td class="p-2.5 text-right">
            <input 
              type="number" 
              name="dongia_${escapeHtml(mavt)}"
              class="w-24 px-2 py-1 text-xs text-right font-mono border border-slate-200 rounded focus:border-[#0088ff] focus:outline-none input-receipt-price"
              min="0" 
              step="any"
              value="${it.DonGiaDat || 0}"
              oninput="handleItemInputChange(this, ${conLai})"
            >
          </td>
          <td class="p-2.5 text-right font-mono font-semibold text-slate-700 cell-item-subtotal">
            ${(defaultSl * (it.DonGiaDat || 0)).toLocaleString('vi-VN')} VNĐ
          </td>
        </tr>
      `;
    });

    tbody.innerHTML = html;
    recalculateTotalReceiptAmount();
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="8" class="p-6 text-center text-rose-500">Lỗi khi tải chi tiết đơn hàng: ${escapeHtml(err.message)}</td></tr>`;
  }
}

/**
 * 3. TÍNH LẠI THÀNH TIỀN KHI NGƯỜI DÙNG THAY ĐỔI SỐ LƯỢNG HOẶC ĐƠN GIÁ
 */
function handleItemInputChange(inputEl, maxConLai) {
  const row = inputEl.closest('tr');
  const qtyInput = row.querySelector('.input-receipt-qty');
  const priceInput = row.querySelector('.input-receipt-price');
  const subtotalCell = row.querySelector('.cell-item-subtotal');

  let qty = Number(qtyInput.value) || 0;
  let price = Number(priceInput.value) || 0;

  // Cảnh báo nếu nhập vượt quá số lượng còn lại của đơn hàng
  if (qty > maxConLai) {
    showToast('warning', `Số lượng nhập không được vượt quá ${maxConLai}!`);
    qty = maxConLai;
    qtyInput.value = maxConLai;
  }
  if (qty < 0) {
    qty = 0;
    qtyInput.value = 0;
  }
  if (price < 0) {
    price = 0;
    priceInput.value = 0;
  }

  const subtotal = qty * price;
  subtotalCell.textContent = `${subtotal.toLocaleString('vi-VN')} VNĐ`;

  recalculateTotalReceiptAmount();
}

/**
 * TÍNH TỔNG CỘNG TIỀN PHIẾU NHẬP
 */
function recalculateTotalReceiptAmount() {
  let total = 0;
  const rows = document.querySelectorAll('#receiptItemsTableBody tr');
  rows.forEach(r => {
    const qtyInput = r.querySelector('.input-receipt-qty');
    const priceInput = r.querySelector('.input-receipt-price');
    if (qtyInput && priceInput && !qtyInput.disabled) {
      const q = Number(qtyInput.value) || 0;
      const p = Number(priceInput.value) || 0;
      total += q * p;
    }
  });

  const totalEl = document.getElementById('receiptTotalAmount');
  if (totalEl) {
    totalEl.textContent = `${total.toLocaleString('vi-VN')} VNĐ`;
  }
}

/**
 * 4. SUBMIT FORM LẬP PHIẾU NHẬP
 */
async function handleCreateReceiptSubmit(e) {
  e.preventDefault();

  const mapnInput = document.getElementById('modalMapn');
  const masoDDHInput = document.getElementById('modalMasoDDH');
  const mapn = (mapnInput?.value || '').trim().toUpperCase();
  const masoDDH = (masoDDHInput?.value || '').trim().toUpperCase();

  if (!mapn) {
    showToast('error', 'Vui lòng nhập Mã phiếu nhập.');
    mapnInput?.focus();
    return;
  }
  if (mapn.length > 8) {
    showToast('error', 'Mã phiếu nhập tối đa 8 ký tự.');
    mapnInput?.focus();
    return;
  }
  if (currentReceipts.some(r => (r.MAPN || '').trim().toUpperCase() === mapn)) {
    showToast('error', `Mã phiếu nhập ${mapn} đã tồn tại trong danh sách.`);
    mapnInput?.focus();
    return;
  }
  if (!masoDDH) {
    showToast('error', 'Vui lòng chọn Đơn đặt hàng căn cứ.');
    masoDDHInput?.focus();
    return;
  }
  if (masoDDH.length > 8) {
    showToast('error', 'Mã số đơn đặt hàng tối đa 8 ký tự.');
    masoDDHInput?.focus();
    return;
  }

  // Thu thập danh sách details có số lượng > 0 và chặn mọi dữ liệu âm/không hợp lệ ở FE
  const details = [];
  const rows = document.querySelectorAll('#receiptItemsTableBody tr');

  for (const r of rows) {
    const mavt = (r.getAttribute('data-mavt') || '').trim();
    const tenvt = r.getAttribute('data-tenvt') || mavt;
    const maxConLai = Number(r.getAttribute('data-conlai')) || 0;
    const qtyInput = r.querySelector('.input-receipt-qty');
    const priceInput = r.querySelector('.input-receipt-price');

    if (mavt && qtyInput && priceInput && !qtyInput.disabled) {
      const rawQty = qtyInput.value.trim();
      const rawPrice = priceInput.value.trim();
      const soluong = rawQty === '' ? 0 : Number(rawQty);
      const dongia = rawPrice === '' ? 0 : Number(rawPrice);

      if (Number.isNaN(soluong) || soluong < 0) {
        showToast('error', `Số lượng thực nhận của ${tenvt} (${mavt}) không được âm.`);
        qtyInput.focus();
        return;
      }

      if (rawPrice !== '' && (Number.isNaN(dongia) || dongia < 0)) {
        showToast('error', `Đơn giá nhập của ${tenvt} (${mavt}) không được âm.`);
        priceInput.focus();
        return;
      }

      if (soluong > 0) {
        if (!Number.isInteger(soluong)) {
          showToast('error', `Số lượng thực nhận của ${tenvt} (${mavt}) phải là số nguyên.`);
          qtyInput.focus();
          return;
        }
        if (soluong > maxConLai) {
          showToast('error', `Số lượng thực nhận của ${tenvt} (${mavt}) không được vượt quá ${maxConLai}.`);
          qtyInput.focus();
          return;
        }
        details.push({
          mavt,
          soluong,
          dongia
        });
      }
    }
  }

  if (details.length === 0) {
    showToast('error', 'Vui lòng nhập số lượng thực nhận (> 0) cho ít nhất 01 mặt hàng.');
    return;
  }

  const btnSubmit = document.getElementById('btnSubmitReceipt');
  if (btnSubmit) {
    btnSubmit.disabled = true;
    btnSubmit.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Đang lưu...';
  }

  try {
    const payload = {
      mapn,
      masoDDH,
      details
    };

    const res = await apiRequest('/receipts', 'POST', payload);
    showToast('success', res.message || 'Lập phiếu nhập kho thành công!');
    closeModal();
    await reloadReceiptsData();
  } catch (err) {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      btnSubmit.innerHTML = '<i class="fa-solid fa-floppy-disk"></i> <span>Lưu Phiếu Nhập</span>';
    }
  }
}

/**
 * 5. XEM CHI TIẾT PHIẾU NHẬP KHO
 */
async function viewReceiptDetails(mapn) {
  try {
    const res = await apiRequest(`/receipts/${encodeURIComponent(mapn.trim())}`);
    const data = res.data;

    if (!data) {
      showToast('error', 'Không tìm thấy thông tin phiếu nhập.');
      return;
    }

    const mapnClean = (data.MAPN || '').trim();
    const masoDDHClean = (data.MasoDDH || '').trim();

    let detailsHtml = '';
    let total = 0;

    (data.details || []).forEach((d, idx) => {
      const sl = Number(d.SOLUONG) || 0;
      const dg = Number(d.DONGIA) || 0;
      const tt = sl * dg;
      total += tt;

      detailsHtml += `
        <tr class="hover:bg-slate-50">
          <td class="p-2.5 text-center text-slate-400">${idx + 1}</td>
          <td class="p-2.5 font-mono font-semibold text-slate-700">${escapeHtml((d.MAVT || '').trim())}</td>
          <td class="p-2.5 font-medium text-slate-800">${escapeHtml(d.TENVT)}</td>
          <td class="p-2.5 text-center text-slate-500">${escapeHtml(d.DVT || '-')}</td>
          <td class="p-2.5 text-right font-mono font-bold text-emerald-600">${sl.toLocaleString('vi-VN')}</td>
          <td class="p-2.5 text-right font-mono">${dg.toLocaleString('vi-VN')}</td>
          <td class="p-2.5 text-right font-mono font-semibold text-slate-800">${tt.toLocaleString('vi-VN')} VNĐ</td>
        </tr>
      `;
    });

    const modalHtml = `
      <div class="space-y-4 text-xs">
        <!-- Thông tin Master -->
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-100">
          <div>
            <span class="block text-slate-400 text-[11px]">Mã Phiếu Nhập</span>
            <span class="font-bold font-mono text-sm text-emerald-600">${escapeHtml(mapnClean)}</span>
          </div>
          <div>
            <span class="block text-slate-400 text-[11px]">Ngày Nhập</span>
            <span class="font-semibold text-slate-700">${data.NGAY ? new Date(data.NGAY).toLocaleDateString('vi-VN') : '-'}</span>
          </div>
          <div>
            <span class="block text-slate-400 text-[11px]">Đơn Đặt Hàng</span>
            <span class="font-semibold font-mono text-indigo-600">${escapeHtml(masoDDHClean || '-')}</span>
          </div>
          <div>
            <span class="block text-slate-400 text-[11px]">Nhân Viên Nhận</span>
            <span class="font-semibold text-slate-700">${escapeHtml(data.HoTenNV || ('Mã NV: ' + data.MANV))}</span>
          </div>
        </div>

        <div>
          <span class="block text-slate-400 text-[11px]">Nhà Cung Cấp</span>
          <span class="font-semibold text-slate-800 text-sm">${escapeHtml(data.NhaCC || '-')}</span>
        </div>

        <!-- Bảng chi tiết CTPN -->
        <div class="border border-slate-200 rounded-lg overflow-hidden">
          <table class="w-full text-left text-xs border-collapse">
            <thead class="bg-slate-100 text-slate-600 font-semibold border-b border-slate-200">
              <tr>
                <th class="p-2.5 text-center w-10">#</th>
                <th class="p-2.5 w-20">Mã VT</th>
                <th class="p-2.5">Tên Vật Tư</th>
                <th class="p-2.5 text-center w-16">ĐVT</th>
                <th class="p-2.5 text-right w-24">Số Lượng</th>
                <th class="p-2.5 text-right w-28">Đơn Giá (VNĐ)</th>
                <th class="p-2.5 text-right w-32">Thành Tiền</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-100">
              ${detailsHtml || '<tr><td colspan="7" class="p-4 text-center text-slate-400">Không có dòng chi tiết nào.</td></tr>'}
            </tbody>
          </table>
        </div>

        <!-- Tổng tiền -->
        <div class="flex justify-between items-center p-3 bg-emerald-50/60 rounded-lg border border-emerald-100">
          <span class="font-semibold text-slate-700">TỔNG GIÁ TRỊ PHIẾU NHẬP:</span>
          <span class="font-bold font-mono text-base text-emerald-700">${total.toLocaleString('vi-VN')} VNĐ</span>
        </div>

        <!-- Nút bấm -->
        <div class="flex justify-between items-center pt-2 border-t border-slate-100">
          <button onclick="handleDeleteReceipt('${escapeJs(mapnClean)}')" class="sapo-btn btn-sapo-delete text-xs">
            <i class="fa-solid fa-trash-can"></i>
            <span>Hủy / Xóa Phiếu</span>
          </button>
          <button onclick="closeModal()" class="sapo-btn btn-sapo-cancel">
            <i class="fa-solid fa-xmark"></i>
            <span>Đóng</span>
          </button>
        </div>
      </div>
    `;

    openModal(`Chi Tiết Phiếu Nhập: ${mapnClean}`, modalHtml, 'max-w-3xl');
  } catch (err) {
    // apiRequest đã hiển thị toast lỗi
  }
}

/**
 * 6. XÓA / HỦY PHIẾU NHẬP KHO
 */
function handleDeleteReceipt(mapn) {
  const mapnClean = (mapn || '').trim();
  showConfirm({
    title: `Xác nhận xóa phiếu nhập ${mapnClean}?`,
    message: 'Hệ thống sẽ hoàn tác trừ lại số lượng tồn kho tương ứng. Thao tác này sẽ bị từ chối nếu số lượng tồn kho hiện tại không đủ để trừ.',
    confirmText: 'Đồng ý xóa',
    confirmClass: 'btn-sapo-delete',
    onConfirm: async () => {
      try {
        await apiRequest(`/receipts/${encodeURIComponent(mapnClean)}`, 'DELETE');
        showToast('success', 'Xóa phiếu nhập và hoàn tác tồn kho thành công!');
        closeModal();
        await reloadReceiptsData();
      } catch (err) {
        // apiRequest đã hiển thị toast lỗi
      }
    }
  });
}

// Gắn các hàm phân trang lên window để inline events hoạt động ổn định
if (typeof window !== 'undefined') {
  window.changePageSize = changePageSize;
  window.goToPage = goToPage;
  window.goToPrevPage = goToPrevPage;
  window.goToNextPage = goToNextPage;
  window.renderPaginatedTable = renderPaginatedTable;
}
