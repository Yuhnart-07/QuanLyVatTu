/**
 * ====================================================================================
 * DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
 * CLIENT-SIDE JAVASCRIPT: QUẢN LÝ ĐƠN ĐẶT HÀNG (MỤC 1.3)
 * GIAO DIỆN 2 PHẦN (SPLIT-VIEW MASTER-DETAIL IN-PLACE)
 * Phong cách: Sapo SaaS ERP / Modern Inventory Management System
 * Tuân thủ: RULE 01 (JSON Details), RULE 02 (Transaction), RULE 03 (req.user.manv), BR03, BR11
 * ====================================================================================
 */

// Biến trạng thái toàn cục cho đơn đặt hàng và phân trang
let currentOrders = [];
let filteredOrders = [];
let currentPage = 1;
let pageSize = 10;
let availableMaterials = [];

// Trạng thái SubForm bên phải: 'CREATE' (Lập mới), 'EDIT' (Chỉnh sửa), 'VIEW_LOCKED' (Chỉ đọc vì đã có phiếu nhập)
let currentMode = 'CREATE';
let selectedOrderCode = null;
let currentOrderDetails = [];

document.addEventListener('DOMContentLoaded', () => {
  // 1. Khởi tạo dữ liệu từ biến server render
  initOrderData();

  // 2. Gắn sự kiện tìm kiếm thời gian thực
  const searchInput = document.getElementById('orderSearchInput');
  if (searchInput) {
    searchInput.addEventListener('input', handleOrderSearch);
  }

  // 3. Đọc pageSize từ select nếu có
  const pageSizeSelect = document.getElementById('pageSizeSelect');
  if (pageSizeSelect) {
    pageSize = parseInt(pageSizeSelect.value, 10) || 10;
  }

  // 4. Áp dụng phân trang ngay từ trang 1
  currentPage = 1;
  renderPaginatedTable();

  // 5. Cập nhật các thẻ thống kê tổng quan
  updateOrderStatistics(currentOrders);

  // 6. Khởi tạo trạng thái nút Phục hồi (Undo)
  if (window.INITIAL_UNDO_STATE) {
    updateOrderUndoButton(window.INITIAL_UNDO_STATE);
  }

  // 7. Mặc định: Nạp đơn hàng đầu tiên lên SubForm bên phải (nếu có), hoặc chuyển sang lập mới
  if (currentOrders.length > 0) {
    selectOrderRow(currentOrders[0].MasoDDH);
  } else {
    switchToCreateMode();
  }

  // 8. Tự động xóa viền đỏ báo lỗi trên các ô Master khi người dùng nhập/chọn lại
  ['orderMasoDDH', 'orderNgay', 'orderNhaCC'].forEach(id => {
    const el = document.getElementById(id);
    if (el) {
      el.addEventListener('input', () => el.classList.remove('border-rose-500'));
      el.addEventListener('change', () => el.classList.remove('border-rose-500'));
    }
  });

  // 9. Đóng tất cả dropdown chọn vật tư khi click ra ngoài hoặc bấm Escape
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.custom-mat-dropdown')) {
      closeAllMatDropdowns();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllMatDropdowns();
    }
  });
});

/**
 * Xóa trạng thái viền đỏ báo lỗi trên các ô Master
 */
function clearMasterValidationErrors() {
  ['orderMasoDDH', 'orderNgay', 'orderNhaCC'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('border-rose-500');
  });
}

/**
 * Khởi tạo dữ liệu đơn đặt hàng và danh mục vật tư
 */
function initOrderData() {
  if (Array.isArray(window.INITIAL_ORDERS) && window.INITIAL_ORDERS.length > 0) {
    currentOrders = [...window.INITIAL_ORDERS];
  } else {
    currentOrders = [];
    const rows = document.querySelectorAll('#orderTableBody tr[data-masoddh]');
    rows.forEach(row => {
      currentOrders.push({
        MasoDDH: (row.getAttribute('data-masoddh') || '').trim(),
        NGAY: row.getAttribute('data-ngay') || '',
        NhaCC: (row.getAttribute('data-nhacc') || '').trim(),
        MANV: parseInt(row.getAttribute('data-manv'), 10) || 0,
        HoTenNV: (row.getAttribute('data-hotennv') || '').trim(),
        TongTien: parseFloat(row.getAttribute('data-tongtien')) || 0,
        DA_CO_PHIEU_NHAP: parseInt(row.getAttribute('data-da-co-phieu-nhap'), 10) === 1,
        TRANG_THAI_NHAP: row.getAttribute('data-trang-thai-nhap') || (parseInt(row.getAttribute('data-da-co-phieu-nhap'), 10) === 1 ? 'DA_NHAP_DU' : 'CHUA_NHAP')
      });
    });
  }

  // Sắp xếp đơn đặt hàng theo thứ tự mới nhất -> cũ nhất (NGAY giảm dần, MasoDDH giảm dần)
  currentOrders.sort((a, b) => {
    const timeA = a.NGAY ? new Date(a.NGAY).getTime() : 0;
    const timeB = b.NGAY ? new Date(b.NGAY).getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return (b.MasoDDH || '').localeCompare(a.MasoDDH || '');
  });

  filteredOrders = [...currentOrders];

  if (Array.isArray(window.AVAILABLE_MATERIALS)) {
    availableMaterials = [...window.AVAILABLE_MATERIALS];
  }
}

/**
 * Cập nhật các thẻ thống kê nhanh trên đầu trang
 */
function updateOrderStatistics(list) {
  const totalCountEl = document.getElementById('statTotalOrders');
  const totalValueEl = document.getElementById('statTotalOrderValue');

  const count = list.length;
  const totalValue = list.reduce((sum, item) => sum + (Number(item.TongTien) || 0), 0);

  if (totalCountEl) totalCountEl.innerText = formatCurrency(count);
  if (totalValueEl) totalValueEl.innerText = `${formatCurrency(totalValue)} VNĐ`;
}

/**
 * Trích xuất các biến thể chuỗi ngày tháng để tìm kiếm linh hoạt (dd/mm/yyyy, d/m/yyyy, yyyy-mm-dd,...)
 */
function getDateSearchTerms(dateVal) {
  if (!dateVal) return [];
  const terms = new Set();
  const rawStr = String(dateVal).trim();
  if (rawStr) terms.add(rawStr);

  const isoMatch = rawStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const dayInt = parseInt(d, 10);
    const monthInt = parseInt(m, 10);
    terms.add(`${d}/${m}/${y}`);
    terms.add(`${dayInt}/${monthInt}/${y}`);
    terms.add(`${d}-${m}-${y}`);
    terms.add(`${dayInt}-${monthInt}-${y}`);
    terms.add(`${y}-${m}-${d}`);
    terms.add(`${d}/${m}`);
    terms.add(`${dayInt}/${monthInt}`);
    terms.add(`${m}/${y}`);
    terms.add(`${monthInt}/${y}`);
    terms.add(`${d}/${m}/${y.slice(-2)}`);
    terms.add(`ngay ${d}/${m}/${y}`);
    terms.add(`ngay ${dayInt}`);
    terms.add(`thang ${m}`);
    terms.add(`thang ${monthInt}`);
    terms.add(`nam ${y}`);
  }

  try {
    const dt = new Date(dateVal);
    if (!isNaN(dt.getTime())) {
      const d = dt.getDate();
      const m = dt.getMonth() + 1;
      const y = dt.getFullYear();
      const dd = String(d).padStart(2, '0');
      const mm = String(m).padStart(2, '0');
      const yyyy = String(y);

      terms.add(`${dd}/${mm}/${yyyy}`);
      terms.add(`${d}/${m}/${yyyy}`);
      terms.add(`${dd}-${mm}-${yyyy}`);
      terms.add(`${d}-${m}-${yyyy}`);
      terms.add(`${yyyy}-${mm}-${dd}`);
      terms.add(`${dd}/${mm}`);
      terms.add(`${d}/${m}`);
      terms.add(`${mm}/${yyyy}`);
      terms.add(`${m}/${yyyy}`);
      terms.add(`${dd}/${mm}/${yyyy.slice(-2)}`);
      terms.add(`ngay ${dd}/${mm}/${yyyy}`);
      terms.add(`ngay ${d}`);
      terms.add(`thang ${mm}`);
      terms.add(`thang ${m}`);
      terms.add(`nam ${yyyy}`);
      terms.add(dt.toLocaleDateString('vi-VN'));
    }
  } catch (e) {}

  return Array.from(terms);
}

/**
 * Ánh xạ mã trạng thái nhập kho của đơn đặt hàng sang nhãn & style hiển thị
 */
function getOrderStatusMeta(order) {
  const status = (order && order.TRANG_THAI_NHAP)
    ? order.TRANG_THAI_NHAP
    : (order && order.DA_CO_PHIEU_NHAP ? 'DA_NHAP_DU' : 'CHUA_NHAP');

  switch (status) {
    case 'DA_NHAP_DU':
      return {
        code: 'DA_NHAP_DU',
        label: 'Đã nhập đủ',
        badgeClass: 'bg-emerald-50 text-emerald-700 border border-emerald-200'
      };
    case 'NHAP_MOT_PHAN':
      return {
        code: 'NHAP_MOT_PHAN',
        label: 'Nhập một phần',
        badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200'
      };
    default:
      return {
        code: 'CHUA_NHAP',
        label: 'Chưa nhập',
        badgeClass: 'bg-blue-50 text-[#0088ff] border border-blue-200'
      };
  }
}

/**
 * Sắp xếp danh sách đơn đặt hàng theo thứ tự mới nhất -> cũ nhất (NGAY giảm dần, MasoDDH giảm dần)
 */
function sortOrders(list) {
  list.sort((a, b) => {
    const timeA = a.NGAY ? new Date(a.NGAY).getTime() : 0;
    const timeB = b.NGAY ? new Date(b.NGAY).getTime() : 0;
    if (timeB !== timeA) return timeB - timeA;
    return (b.MasoDDH || '').localeCompare(a.MasoDDH || '');
  });
}

/**
 * Xử lý tìm kiếm thời gian thực (hỗ trợ tiếng Việt không dấu & ngày lập qua matchSearchTerms)
 */
function handleOrderSearch(e) {
  filterOrders(e.target.value);
  currentPage = 1;
  renderPaginatedTable();
}

function filterOrders(value) {
  const query = (value || '').trim();

  if (!query) {
    sortOrders(currentOrders);
    filteredOrders = [...currentOrders];
  } else {
    filteredOrders = currentOrders.filter(order => {
      const dateTerms = getDateSearchTerms(order.NGAY);
      const statusMeta = getOrderStatusMeta(order);
      const source = [
        order.MasoDDH,
        order.NhaCC,
        order.HoTenNV,
        order.MANV,
        statusMeta.label,
        ...dateTerms
      ];
      return matchSearchTerms(source, query);
    });
  }
}

/**
 * Tải lại danh sách đơn đặt hàng qua AJAX, giữ nguyên trang hiện tại và bộ lọc tìm kiếm
 */
async function reloadOrdersData({ keepSelectedCode = null } = {}) {
  try {
    const res = await apiRequest('/orders');
    currentOrders = Array.isArray(res.data) ? [...res.data] : [];
    sortOrders(currentOrders);

    const searchInput = document.getElementById('orderSearchInput');
    filterOrders(searchInput ? searchInput.value : '');
    renderPaginatedTable();
    updateOrderStatistics(currentOrders);
    updateOrderUndoButton(res.undoState);

    const targetCode = keepSelectedCode && currentOrders.some(o => o.MasoDDH === keepSelectedCode)
      ? keepSelectedCode
      : null;

    if (targetCode) {
      await selectOrderRow(targetCode);
    } else if (filteredOrders.length > 0) {
      const pageStart = (currentPage - 1) * pageSize;
      const fallbackOrder = filteredOrders[pageStart] || filteredOrders[0];
      await selectOrderRow(fallbackOrder.MasoDDH);
    } else if (currentOrders.length > 0) {
      await selectOrderRow(currentOrders[0].MasoDDH);
    } else {
      switchToCreateMode();
    }
  } catch (err) {
    console.error('Lỗi khi tải lại danh sách đơn đặt hàng:', err);
  }
}

/**
 * Vẽ lại bảng danh sách đơn đặt hàng cột bên trái theo phân trang
 */
function renderPaginatedTable() {
  const tbody = document.getElementById('orderTableBody');
  if (!tbody) return;

  const total = filteredOrders.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-4 py-12 text-center text-slate-400">
          <div class="flex flex-col items-center justify-center">
            <i class="fa-solid fa-magnifying-glass text-3xl mb-2 text-slate-300"></i>
            <span class="text-xs font-medium">Không tìm thấy đơn đặt hàng nào phù hợp với từ khóa.</span>
          </div>
        </td>
      </tr>
    `;
    updatePaginationControls(0, 0, 0, 1, 1);
    return;
  }

  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, total);
  const pageItems = filteredOrders.slice(startIndex, endIndex);

  let html = '';
  pageItems.forEach((order, index) => {
    const ngayStr = order.NGAY ? formatDate(order.NGAY) : '-';
    const tongTienStr = formatCurrency(order.TongTien || 0);
    const isSelected = (selectedOrderCode && selectedOrderCode === order.MasoDDH);

    // Nhãn Trạng Thái nhập kho (3 mức: Chưa nhập / Nhập một phần / Đã nhập đủ)
    const statusMeta = getOrderStatusMeta(order);
    const statusHtml = `<span class="inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full ${statusMeta.badgeClass}">${statusMeta.label}</span>`;

    html += `
      <tr 
        id="orderRow_${order.MasoDDH}"
        onclick="selectOrderRow('${order.MasoDDH}')"
        class="hover:bg-blue-50/50 cursor-pointer transition select-none ${isSelected ? 'selected-order-row bg-blue-50/80 border-l-4 border-[#0088ff]' : ''}" 
        data-masoddh="${order.MasoDDH}"
      >
        <td class="pl-2.5 pr-1 py-2 whitespace-nowrap">
          <span class="font-bold text-[#0088ff] text-xs font-mono">${order.MasoDDH}</span>
        </td>
        <td class="px-1 py-2 whitespace-nowrap text-xs text-slate-600 font-mono">${ngayStr}</td>
        <td class="px-1.5 py-2">
          <div class="font-medium text-slate-800 text-xs leading-snug break-words">
            ${order.NhaCC || '-'}
          </div>
        </td>
        <td class="px-1 py-2 text-center whitespace-nowrap">${statusHtml}</td>
        <td class="pl-1 pr-2.5 py-2 text-right whitespace-nowrap font-semibold text-emerald-600 text-xs font-mono">${tongTienStr} đ</td>
      </tr>
    `;
  });

  tbody.innerHTML = html;
  updatePaginationControls(startIndex + 1, endIndex, total, currentPage, totalPages);
}

/**
 * Cập nhật thanh phân trang tinh gọn chuẩn ERP Master (< 1 / 1 >)
 */
function updatePaginationControls(start, end, total, page, totalPages) {
  const orderTotalCount = document.getElementById('orderTotalCount');
  const currentPageNum = document.getElementById('currentPageNum');
  const totalPageNum = document.getElementById('totalPageNum');
  const btnPrevPage = document.getElementById('btnPrevPage');
  const btnNextPage = document.getElementById('btnNextPage');

  // Cập nhật text Tổng X đơn
  if (orderTotalCount) {
    orderTotalCount.innerText = formatCurrency(total);
  }
  // Cập nhật số trang hiện tại & tổng trang
  if (currentPageNum) {
    currentPageNum.innerText = total === 0 ? '0' : formatCurrency(page);
  }
  if (totalPageNum) {
    totalPageNum.innerText = formatCurrency(Math.max(1, totalPages));
  }

  // Fallback nếu còn component pagination cũ
  const pageRangeText = document.getElementById('pageRangeText');
  const totalRecordsText = document.getElementById('totalRecordsText');
  if (pageRangeText) {
    pageRangeText.innerText = total === 0 ? '0 - 0' : `${formatCurrency(start)} - ${formatCurrency(end)}`;
  }
  if (totalRecordsText) {
    totalRecordsText.innerText = formatCurrency(total);
  }

  // Cập nhật trạng thái nút Trước / Sau (giữ cursor-default, không dùng cursor-not-allowed theo yêu cầu)
  if (btnPrevPage) {
    btnPrevPage.disabled = page <= 1;
    btnPrevPage.classList.toggle('opacity-30', page <= 1);
    btnPrevPage.classList.remove('cursor-not-allowed');
    btnPrevPage.classList.toggle('cursor-default', page <= 1);
  }
  if (btnNextPage) {
    btnNextPage.disabled = page >= totalPages;
    btnNextPage.classList.toggle('opacity-30', page >= totalPages);
    btnNextPage.classList.remove('cursor-not-allowed');
    btnNextPage.classList.toggle('cursor-default', page >= totalPages);
  }
}

function getPaginationPageList(current, total) {
  if (total <= 5) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, 4, '...', total];
  }
  if (current >= total - 2) {
    return [1, '...', total - 3, total - 2, total - 1, total];
  }
  return [1, '...', current - 1, current, current + 1, '...', total];
}

function goToPage(page) {
  currentPage = page;
  renderPaginatedTable();
}

function goToPrevPage() {
  if (currentPage > 1) {
    currentPage--;
    renderPaginatedTable();
  }
}

function goToNextPage() {
  const totalPages = Math.ceil(filteredOrders.length / pageSize);
  if (currentPage < totalPages) {
    currentPage++;
    renderPaginatedTable();
  }
}

function changePageSize(newSize) {
  pageSize = parseInt(newSize, 10) || 10;
  currentPage = 1;
  renderPaginatedTable();
}

// ====================================================================================
// ĐIỀU PHỐI SUBFORM MASTER-DETAIL BÊN PHẢI (IN-PLACE FORM CONTROLLER)
// ====================================================================================

/**
 * Tự động sinh mã đơn đặt hàng kế tiếp gợi ý
 */
function generateNextOrderCode() {
  if (Array.isArray(currentOrders) && currentOrders.length > 0) {
    let maxNum = 0;
    currentOrders.forEach(o => {
      const match = (o.MasoDDH || '').match(/\d+/);
      if (match) {
        const num = parseInt(match[0], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    const nextNum = maxNum + 1;
    return `DDH${nextNum.toString().padStart(5, '0')}`;
  }
  return 'DDH00001';
}

/**
 * Chuyển SubForm bên phải sang chế độ LẬP ĐƠN ĐẶT HÀNG MỚI
 */
function switchToCreateMode() {
  currentMode = 'CREATE';
  selectedOrderCode = null;
  clearMasterValidationErrors();

  // 1. Cập nhật giao diện bảng bên trái: bỏ highlight dòng đang chọn
  document.querySelectorAll('#orderTableBody tr').forEach(row => {
    row.classList.remove('selected-order-row', 'bg-blue-50/80', 'border-l-4', 'border-[#0088ff]');
  });

  // 2. Cập nhật tiêu đề và badge của SubForm bên phải
  const titleEl = document.getElementById('rightFormTitle');
  const badgeEl = document.getElementById('rightFormModeBadge');
  const thDelete = document.getElementById('thDeleteDetailCol');
  const actionFooter = document.getElementById('subformActionFooter');

  if (titleEl) titleEl.innerText = 'Lập Đơn Đặt Hàng Mới';
  if (badgeEl) {
    badgeEl.className = 'text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200';
    badgeEl.innerText = 'Đang lập mới';
    badgeEl.removeAttribute('title');
  }
  if (thDelete) thDelete.classList.remove('hidden');
  if (actionFooter) actionFooter.classList.remove('hidden');

  // 3. Chuẩn bị giá trị Master mặc định
  const defaultMasoDDH = generateNextOrderCode();
  const todayStr = new Date().toISOString().split('T')[0];
  const currentUser = window.CURRENT_USER || {};
  const currentManv = currentUser.manv || '-';
  const currentHoTen = currentUser.hoTen || (currentManv !== '-' ? `Nhân viên #${currentManv}` : 'Người dùng hệ thống');

  const masoEl = document.getElementById('orderMasoDDH');
  const ngayEl = document.getElementById('orderNgay');
  const nvEl = document.getElementById('orderNhanVien');
  const nhaCCEl = document.getElementById('orderNhaCC');

  if (masoEl) {
    masoEl.value = defaultMasoDDH;
    masoEl.disabled = false;
    masoEl.classList.remove('bg-slate-100', 'cursor-not-allowed');
    masoEl.classList.add('bg-white');
  }
  if (ngayEl) {
    ngayEl.value = todayStr;
    ngayEl.disabled = false;
    ngayEl.removeAttribute('tabindex');
    ngayEl.classList.remove('bg-slate-100', 'cursor-not-allowed', 'select-none');
    ngayEl.classList.add('bg-white');
    ngayEl.removeAttribute('title');
  }
  if (nvEl) {
    nvEl.value = `${currentHoTen} (Mã NV: ${currentManv})`;
    nvEl.disabled = true;
    nvEl.classList.add('bg-slate-100', 'cursor-not-allowed');
  }
  if (nhaCCEl) {
    nhaCCEl.value = '';
    nhaCCEl.disabled = false;
    nhaCCEl.classList.remove('bg-slate-100', 'cursor-not-allowed');
    nhaCCEl.classList.add('bg-white');
  }

  // 4. Khởi tạo bảng chi tiết: 1 dòng trống (để trống Số lượng & Đơn giá, chỉ hiện placeholder gợi ý)
  currentOrderDetails = [
    { id: 1, mavt: '', tenvt: '', dvt: '', soluong: '', dongia: '' }
  ];

  // 5. Nút bấm thao tác dưới chân SubForm
  const btnAddRow = document.getElementById('btnAddSubFormRow');
  const btnSubmit = document.getElementById('btnSubmitOrder');
  const btnSubmitText = document.getElementById('btnSubmitOrderText');
  const btnDeleteCurrent = document.getElementById('btnDeleteCurrentOrder');

  if (btnAddRow) btnAddRow.classList.remove('hidden');
  if (btnSubmit) {
    btnSubmit.classList.remove('hidden');
    btnSubmit.disabled = false;
  }
  if (btnSubmitText) btnSubmitText.innerText = 'Lưu Đơn Đặt Hàng';
  if (btnDeleteCurrent) btnDeleteCurrent.classList.add('hidden');

  renderSubFormRows();
  recalculateSubFormSummary();
}

/**
 * Khi người dùng click chọn 1 dòng đơn hàng trên bảng bên trái
 */
async function selectOrderRow(masoDDH) {
  if (!masoDDH) return;

  selectedOrderCode = masoDDH;
  clearMasterValidationErrors();

  // 1. Highlight dòng đang chọn trên bảng bên trái
  document.querySelectorAll('#orderTableBody tr').forEach(row => {
    row.classList.remove('selected-order-row', 'bg-blue-50/80', 'border-l-4', 'border-[#0088ff]');
  });
  const targetRow = document.getElementById(`orderRow_${masoDDH}`);
  if (targetRow) {
    targetRow.classList.add('selected-order-row', 'bg-blue-50/80', 'border-l-4', 'border-[#0088ff]');
  }

  // 2. Tải toàn bộ thông tin chi tiết Master-Detail của đơn hàng từ API
  try {
    const res = await apiRequest(`/orders/${encodeURIComponent(masoDDH)}`);
    const order = res.data;
    if (!order) {
      showToast('error', 'Không tìm thấy thông tin đơn đặt hàng.');
      return;
    }

    const isLocked = !!order.DA_CO_PHIEU_NHAP;
    currentMode = isLocked ? 'VIEW_LOCKED' : 'EDIT';

    // 3. Cập nhật tiêu đề & Badge trạng thái SubForm bên phải
    const titleEl = document.getElementById('rightFormTitle');
    const badgeEl = document.getElementById('rightFormModeBadge');
    const thDelete = document.getElementById('thDeleteDetailCol');
    const actionFooter = document.getElementById('subformActionFooter');

    if (titleEl) {
      titleEl.innerText = isLocked 
        ? `Chi Tiết Đơn Đặt Hàng: ${order.MasoDDH}` 
        : `Chỉnh Sửa Đơn Đặt Hàng: ${order.MasoDDH}`;
    }

    if (badgeEl) {
      if (isLocked) {
        const statusMeta = getOrderStatusMeta(order);
        if (statusMeta.code === 'NHAP_MOT_PHAN') {
          badgeEl.className = 'text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 cursor-not-allowed select-none';
          badgeEl.innerText = '🔒 Khóa sửa (Nhập một phần)';
          badgeEl.title = 'Đơn đặt hàng này đã phát sinh phiếu nhập kho (vẫn còn vật tư chưa nhập đủ), không được phép chỉnh sửa hoặc xóa đơn để bảo toàn dữ liệu liên kết.';
        } else {
          badgeEl.className = 'text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-not-allowed select-none';
          badgeEl.innerText = '🔒 Khóa sửa (Đã nhập đủ)';
          badgeEl.title = 'Đơn đặt hàng này đã nhập đủ toàn bộ vật tư theo phiếu nhập kho, không được phép chỉnh sửa hoặc xóa đơn.';
        }
      } else {
        badgeEl.className = 'text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-blue-50 text-[#0088ff] border border-blue-200';
        badgeEl.innerText = 'Chỉnh sửa (Chưa nhập)';
        badgeEl.removeAttribute('title');
      }
    }

    if (thDelete) {
      if (isLocked) thDelete.classList.add('hidden');
      else thDelete.classList.remove('hidden');
    }

    // 4. Đổ dữ liệu Master vào các ô input
    const masoEl = document.getElementById('orderMasoDDH');
    const ngayEl = document.getElementById('orderNgay');
    const nvEl = document.getElementById('orderNhanVien');
    const nhaCCEl = document.getElementById('orderNhaCC');

    if (masoEl) {
      masoEl.value = order.MasoDDH;
      masoEl.disabled = true; // Khóa Primary Key không cho sửa
      masoEl.classList.add('bg-slate-100', 'cursor-not-allowed');
      masoEl.classList.remove('bg-white');
    }

    const ngayFormatted = order.NGAY ? new Date(order.NGAY).toISOString().split('T')[0] : '';
    if (ngayEl) {
      ngayEl.value = ngayFormatted;
      ngayEl.disabled = true; // Khóa cố định ngày lập khi xem hoặc chỉnh sửa đơn hàng
      ngayEl.tabIndex = -1;
      ngayEl.classList.add('bg-slate-100', 'cursor-not-allowed', 'select-none');
      ngayEl.classList.remove('bg-white');
      ngayEl.title = 'Ngày lập đơn đặt hàng được khóa cố định, không được phép chỉnh sửa.';
    }

    if (nvEl) {
      nvEl.value = `${order.HoTenNV || 'Nhân viên'} (Mã NV: ${order.MANV})`;
      nvEl.disabled = true;
      nvEl.classList.add('bg-slate-100', 'cursor-not-allowed');
    }

    if (nhaCCEl) {
      nhaCCEl.value = order.NhaCC || '';
      nhaCCEl.disabled = isLocked;
      nhaCCEl.classList.toggle('bg-slate-100', isLocked);
      nhaCCEl.classList.toggle('cursor-not-allowed', isLocked);
      nhaCCEl.classList.toggle('bg-white', !isLocked);
    }

    // 5. Đổ danh sách chi tiết Detail SubForm
    const existingDetails = order.details || [];
    currentOrderDetails = existingDetails.map((d, idx) => {
      const mavt = (d.MAVT || '').trim().toUpperCase();
      const mat = availableMaterials.find(m => m.MAVT === mavt);
      return {
        id: idx + 1,
        mavt: mavt,
        tenvt: d.TENVT || (mat ? mat.TENVT : ''),
        dvt: d.DVT || (mat ? mat.DVT : ''),
        soluong: (d.SOLUONG !== undefined && d.SOLUONG !== null && d.SOLUONG !== '' && Number(d.SOLUONG) > 0) ? Number(d.SOLUONG) : '',
        dongia: (d.DONGIA !== undefined && d.DONGIA !== null && d.DONGIA !== '' && Number(d.DONGIA) > 0) ? Number(d.DONGIA) : ''
      };
    });

    if (currentOrderDetails.length === 0) {
      currentOrderDetails = [
        { id: 1, mavt: '', tenvt: '', dvt: '', soluong: '', dongia: '' }
      ];
    }

    // 6. Cập nhật nút bấm dưới chân SubForm
    const btnAddRow = document.getElementById('btnAddSubFormRow');
    const btnSubmit = document.getElementById('btnSubmitOrder');
    const btnSubmitText = document.getElementById('btnSubmitOrderText');
    const btnDeleteCurrent = document.getElementById('btnDeleteCurrentOrder');

    if (btnAddRow) btnAddRow.classList.toggle('hidden', isLocked);

    // Khi đơn đã khóa (đã lập phiếu nhập), ẩn hoàn toàn footer nút bấm
    if (actionFooter) {
      if (isLocked) {
        actionFooter.classList.add('hidden');
      } else {
        actionFooter.classList.remove('hidden');
      }
    }

    if (btnSubmit) {
      if (isLocked) {
        btnSubmit.classList.add('hidden');
      } else {
        btnSubmit.classList.remove('hidden');
        btnSubmit.disabled = false;
        if (btnSubmitText) btnSubmitText.innerText = 'Cập Nhật Đơn Hàng';
      }
    }

    if (btnDeleteCurrent) {
      if (isLocked) btnDeleteCurrent.classList.add('hidden');
      else btnDeleteCurrent.classList.remove('hidden');
    }

    renderSubFormRows();
    recalculateSubFormSummary();

  } catch (err) {
    showToast('error', err.message || 'Lỗi khi tải chi tiết đơn đặt hàng.');
  }
}

/**
 * Xây dựng danh sách tùy biến chọn vật tư cho 1 dòng SubForm
 * Tên VT bên trái, ĐVT bên phải trong badge xám mặc định (bg-slate-100 text-slate-500 border border-slate-200)
 * Tự động loại trừ các vật tư đã được chọn ở các dòng khác
 */
function buildMaterialOptionsHtml(currentRowId, selectedMavt) {
  const otherSelectedMavts = new Set(
    currentOrderDetails
      .filter(r => r.id !== currentRowId && r.mavt)
      .map(r => r.mavt)
  );

  const availableList = availableMaterials.filter(m => {
    const mavt = (m.MAVT || '').trim().toUpperCase();
    return !otherSelectedMavts.has(mavt);
  });

  if (availableList.length === 0) {
    return `
      <div class="px-3.5 py-3 text-center text-xs text-slate-400 italic select-none">
        Đã chọn hết vật tư trong danh mục
      </div>
    `;
  }

  let html = '';
  availableList.forEach(m => {
    const mavt = (m.MAVT || '').trim().toUpperCase();
    const isSelected = (mavt === selectedMavt);
    html += `
      <div 
        class="custom-mat-option flex items-center justify-between px-4 py-2.5 hover:bg-blue-50/70 cursor-pointer transition select-none text-xs ${isSelected ? 'bg-blue-50/80 font-bold' : ''}"
        data-mavt="${mavt}"
        onclick="selectMatOption(${currentRowId}, '${mavt}')"
      >
        <span class="font-medium text-slate-800 truncate pr-3">
          ${m.TENVT}
        </span>
        <span class="shrink-0 text-[10.5px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200">
          ${m.DVT || '-'}
        </span>
      </div>
    `;
  });

  return html;
}

/**
 * Cập nhật lại dropdown của toàn bộ các dòng SubForm khi có dòng thay đổi vật tư
 */
function updateAllSubFormMaterialDropdowns() {
  currentOrderDetails.forEach(row => {
    const itemsContainer = document.getElementById(`matSelectItems_${row.id}`);
    if (itemsContainer) {
      const currentVal = (row.mavt || '').trim().toUpperCase();
      itemsContainer.innerHTML = buildMaterialOptionsHtml(row.id, currentVal);
    }
  });
}

/**
 * Đóng mở menu dropdown chọn vật tư cho 1 dòng SubForm
 */
function toggleMatDropdown(rowId, event) {
  if (event) {
    event.stopPropagation();
  }
  if (currentMode === 'VIEW_LOCKED') return;

  const menuEl = document.getElementById(`matSelectMenu_${rowId}`);
  const chevronEl = document.getElementById(`matSelectChevron_${rowId}`);
  if (!menuEl) return;

  const isCurrentlyOpen = !menuEl.classList.contains('hidden');

  // Đóng toàn bộ dropdown đang mở trước
  closeAllMatDropdowns();

  if (!isCurrentlyOpen) {
    // Tăng z-index của container cha để đè lên thead và các thành phần phía trên
    const parentContainer = menuEl.closest('.custom-mat-dropdown');
    if (parentContainer) {
      parentContainer.classList.add('z-50');
    }

    // Làm mới danh sách option trước khi mở
    const itemsContainer = document.getElementById(`matSelectItems_${rowId}`);
    const row = currentOrderDetails.find(r => r.id === rowId);
    if (itemsContainer && row) {
      itemsContainer.innerHTML = buildMaterialOptionsHtml(rowId, (row.mavt || '').trim().toUpperCase());
    }

    menuEl.classList.remove('hidden');
    if (chevronEl) {
      chevronEl.classList.add('rotate-180');
    }
  }
}

/**
 * Đóng tất cả dropdown chọn vật tư đang mở trên trang
 */
function closeAllMatDropdowns() {
  document.querySelectorAll('[id^="matSelectMenu_"]').forEach(menu => {
    menu.classList.add('hidden');
    const parent = menu.closest('.custom-mat-dropdown');
    if (parent) parent.classList.remove('z-50');
  });
  document.querySelectorAll('[id^="matSelectChevron_"]').forEach(chev => {
    chev.classList.remove('rotate-180');
  });
}

/**
 * Khi người dùng chọn 1 vật tư từ dropdown tùy biến
 */
function selectMatOption(rowId, selectedMavt) {
  const row = currentOrderDetails.find(r => r.id === rowId);
  if (!row) return;

  const mat = availableMaterials.find(m => (m.MAVT || '').trim().toUpperCase() === selectedMavt);
  if (!mat) return;

  row.mavt = selectedMavt;
  row.tenvt = mat.TENVT;
  row.dvt = mat.DVT || '';

  // 1. Cập nhật hidden input
  const hiddenInput = document.getElementById(`subformMatInput_${rowId}`);
  if (hiddenInput) {
    hiddenInput.value = selectedMavt;
  }

  // 2. Cập nhật label hiển thị trên trigger button
  const labelEl = document.getElementById(`matSelectLabel_${rowId}`);
  if (labelEl) {
    labelEl.innerText = mat.TENVT;
    labelEl.classList.remove('text-slate-400', 'italic');
    labelEl.classList.add('text-slate-800', 'font-medium');
  }

  // 3. Xóa cảnh báo viền đỏ trên nút trigger nếu có
  const btnEl = document.getElementById(`matSelectBtn_${rowId}`);
  if (btnEl) {
    btnEl.classList.remove('border-rose-500', 'bg-rose-50/50');
  }

  // 4. Cập nhật cột ĐVT hiển thị trên bảng
  const rowTr = document.querySelector(`tr[data-row-id="${rowId}"]`);
  if (rowTr) {
    const dvtCell = rowTr.querySelector('.subform-dvt-cell');
    if (dvtCell) dvtCell.innerText = row.dvt || '-';
  }

  // 5. Đóng dropdown
  closeAllMatDropdowns();

  // 6. Cập nhật lại danh sách vật tư còn lại cho các dòng khác
  updateAllSubFormMaterialDropdowns();
  recalculateSubFormSummary();
}

/**
 * Vẽ lại các dòng trong bảng Detail SubForm bên phải
 */
function renderSubFormRows() {
  const tbody = document.getElementById('orderSubFormTableBody');
  if (!tbody) return;

  const isReadOnly = (currentMode === 'VIEW_LOCKED');

  if (!currentOrderDetails || currentOrderDetails.length === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="${isReadOnly ? '6' : '7'}" class="p-6 text-center text-slate-400">
          Chưa có mặt hàng nào. Vui lòng bấm "+ Thêm Mặt Hàng".
        </td>
      </tr>
    `;
    return;
  }

  let html = '';
  currentOrderDetails.forEach((row, index) => {
    const stt = index + 1;
    const qty = Number(row.soluong) || 0;
    const price = (row.dongia !== undefined && row.dongia !== '' && !isNaN(Number(row.dongia))) ? Number(row.dongia) : 0;
    const lineTotal = qty * price;

    if (isReadOnly) {
      // Chế độ xem chỉ đọc (đơn đã có phiếu nhập)
      html += `
        <tr class="hover:bg-slate-50/70 cursor-not-allowed select-none" data-row-id="${row.id}" title="Đơn đặt hàng này đã phát sinh phiếu nhập kho, không được phép chỉnh sửa.">
          <td class="p-2 text-center text-slate-400 font-mono cursor-not-allowed">${stt}</td>
          <td class="p-2 font-medium text-slate-900 cursor-not-allowed">
            ${row.tenvt || '-'}
          </td>
          <td class="p-2 text-center text-slate-600 font-mono cursor-not-allowed">${row.dvt || '-'}</td>
          <td class="p-2 text-right font-mono font-semibold text-slate-800 cursor-not-allowed">${formatCurrency(qty)}</td>
          <td class="p-2 text-right font-mono text-slate-600 cursor-not-allowed">${formatCurrency(price)} đ</td>
          <td class="p-2 text-right font-mono font-bold text-emerald-600 cursor-not-allowed">${formatCurrency(lineTotal)} đ</td>
        </tr>
      `;
    } else {
      // Chế độ chỉnh sửa hoặc lập mới
      const optionsHtml = buildMaterialOptionsHtml(row.id, row.mavt);
      const isSingleRow = currentOrderDetails.length === 1;

      html += `
        <tr class="hover:bg-slate-50/70" data-row-id="${row.id}">
          <td class="p-2 text-center text-slate-400 font-mono text-xs">${stt}</td>
          
          <!-- Dropdown chọn vật tư tùy biến -->
          <td class="p-2">
            <div class="relative custom-mat-dropdown" data-row-id="${row.id}">
              <!-- Hidden input lưu MAVT cho form validation và đọc dữ liệu -->
              <input 
                type="hidden" 
                class="select-subform-material" 
                id="subformMatInput_${row.id}" 
                value="${row.mavt || ''}"
              >
              
              <!-- Nút trigger hiển thị Tên vật tư đã chọn hoặc placeholder -->
              <button 
                type="button" 
                id="matSelectBtn_${row.id}" 
                onclick="toggleMatDropdown(${row.id}, event)"
                class="w-full flex items-center justify-between px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-left hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition shadow-sm"
              >
                <span id="matSelectLabel_${row.id}" class="${row.mavt ? 'text-slate-800 font-medium' : 'text-slate-400 italic'} truncate pr-1">
                  ${row.tenvt || '-- Chọn vật tư --'}
                </span>
                <i id="matSelectChevron_${row.id}" class="fa-solid fa-chevron-down text-[10px] text-slate-400 ml-1 shrink-0 transition-transform duration-200"></i>
              </button>

              <!-- Menu xổ lên trên (Dropup tiêu chuẩn kéo dài) -->
              <div 
                id="matSelectMenu_${row.id}" 
                class="hidden absolute z-50 left-0 bottom-full mb-1.5 w-full min-w-[380px] max-h-[360px] overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-2xl divide-y divide-slate-100"
              >
                <!-- Dòng gợi ý đầu danh sách -->
                <div class="px-4 py-2 text-[11px] text-slate-400 italic bg-slate-50/80 select-none flex items-center justify-between">
                  <span>-- Chọn vật tư cần đặt mua --</span>
                </div>
                
                <!-- Danh sách vật tư render động -->
                <div id="matSelectItems_${row.id}">
                  ${optionsHtml}
                </div>
              </div>
            </div>
          </td>

          <!-- Đơn vị tính (Hiển thị tự động) -->
          <td class="p-2 text-center text-xs font-mono text-slate-600 subform-dvt-cell">
            ${row.dvt || '-'}
          </td>

          <!-- Số lượng đặt -->
          <td class="p-2 text-right">
            <div class="relative inline-flex items-center">
              <input 
                type="text" 
                inputmode="numeric"
                value="${(row.soluong !== undefined && row.soluong !== '' && Number(row.soluong) > 0) ? formatCurrency(row.soluong) : ''}" 
                placeholder="VD: 10"
                oninput="handleSubFormQtyPriceChange(${row.id}, 'soluong', this)"
                onkeydown="handleSubFormInputKeydown(event, ${row.id}, 'soluong')"
                class="subform-input-soluong w-20 pl-2 pr-4 py-1 text-xs text-right font-mono font-semibold border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none bg-white shadow-sm"
              >
              <div class="absolute right-0.5 inset-y-0.5 flex flex-col justify-center border-l border-slate-200/80 px-0.5 bg-slate-50/50 rounded-r-lg">
                <button 
                  type="button" 
                  tabindex="-1"
                  onclick="stepSubFormValue(${row.id}, 'soluong', 1)"
                  class="flex-1 flex items-center justify-center text-slate-400 hover:text-[#0088ff] hover:bg-slate-200/50 rounded px-0.5 transition text-[7.5px] leading-none select-none"
                  title="Tăng 1"
                >
                  <i class="fa-solid fa-chevron-up"></i>
                </button>
                <button 
                  type="button" 
                  tabindex="-1"
                  onclick="stepSubFormValue(${row.id}, 'soluong', -1)"
                  class="flex-1 flex items-center justify-center text-slate-400 hover:text-[#0088ff] hover:bg-slate-200/50 rounded px-0.5 transition text-[7.5px] leading-none select-none"
                  title="Giảm 1"
                >
                  <i class="fa-solid fa-chevron-down"></i>
                </button>
              </div>
            </div>
          </td>

          <!-- Đơn giá đặt -->
          <td class="p-2 text-right">
            <div class="relative inline-flex items-center">
              <input 
                type="text" 
                inputmode="numeric"
                value="${(row.dongia !== undefined && row.dongia !== '' && Number(row.dongia) > 0) ? formatCurrency(row.dongia) : ''}" 
                placeholder="VD: 50.000"
                oninput="handleSubFormQtyPriceChange(${row.id}, 'dongia', this)"
                onkeydown="handleSubFormInputKeydown(event, ${row.id}, 'dongia')"
                class="subform-input-dongia w-28 pl-2 pr-4 py-1 text-xs text-right font-mono border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none bg-white shadow-sm"
              >
              <div class="absolute right-0.5 inset-y-0.5 flex flex-col justify-center border-l border-slate-200/80 px-0.5 bg-slate-50/50 rounded-r-lg">
                <button 
                  type="button" 
                  tabindex="-1"
                  onclick="stepSubFormValue(${row.id}, 'dongia', 1000)"
                  class="flex-1 flex items-center justify-center text-slate-400 hover:text-[#0088ff] hover:bg-slate-200/50 rounded px-0.5 transition text-[7.5px] leading-none select-none"
                  title="Tăng 1.000 đ"
                >
                  <i class="fa-solid fa-chevron-up"></i>
                </button>
                <button 
                  type="button" 
                  tabindex="-1"
                  onclick="stepSubFormValue(${row.id}, 'dongia', -1000)"
                  class="flex-1 flex items-center justify-center text-slate-400 hover:text-[#0088ff] hover:bg-slate-200/50 rounded px-0.5 transition text-[7.5px] leading-none select-none"
                  title="Giảm 1.000 đ"
                >
                  <i class="fa-solid fa-chevron-down"></i>
                </button>
              </div>
            </div>
          </td>

          <!-- Thành tiền (Tự động tính) -->
          <td class="p-2 text-right font-mono font-bold text-emerald-600 text-xs subform-linetotal-cell">
            ${formatCurrency(lineTotal)} đ
          </td>

          <!-- Nút xóa dòng -->
          <td class="p-2 text-center">
            <button 
              type="button" 
              onclick="removeDetailSubFormRow(${row.id})"
              class="sapo-btn-icon delete ${isSingleRow ? 'opacity-30 cursor-not-allowed' : ''}"
              ${isSingleRow ? 'disabled title="Đơn đặt hàng phải có tối thiểu 1 mặt hàng"' : 'title="Xóa mặt hàng này khỏi đơn"'}
            >
              <i class="fa-regular fa-trash-can text-xs"></i>
            </button>
          </td>
        </tr>
      `;
    }
  });

  tbody.innerHTML = html;
}

/**
 * Thêm 1 dòng mặt hàng mới vào SubForm
 */
function addDetailSubFormRow() {
  if (currentMode === 'VIEW_LOCKED') return;

  const nextId = currentOrderDetails.length > 0 
    ? Math.max(...currentOrderDetails.map(r => r.id)) + 1 
    : 1;

  currentOrderDetails.push({
    id: nextId,
    mavt: '',
    tenvt: '',
    dvt: '',
    soluong: '',
    dongia: ''
  });

  renderSubFormRows();
  recalculateSubFormSummary();
}

/**
 * Xóa 1 dòng mặt hàng khỏi SubForm
 */
function removeDetailSubFormRow(id) {
  if (currentMode === 'VIEW_LOCKED') return;
  if (currentOrderDetails.length <= 1) {
    showToast('warning', 'Đơn đặt hàng phải có tối thiểu 1 mặt hàng chi tiết.');
    return;
  }

  currentOrderDetails = currentOrderDetails.filter(r => r.id !== id);
  renderSubFormRows();
  updateAllSubFormMaterialDropdowns();
  recalculateSubFormSummary();
}

/**
 * Tương thích ngược: Khi người dùng chọn vật tư trên 1 dòng SubForm
 */
function handleSubFormMaterialChange(rowId, selectEl) {
  if (!selectEl) return;
  selectMatOption(rowId, selectEl.value);
}

/**
 * Tăng / Giảm giá trị Số lượng hoặc Đơn giá khi người dùng bấm nút mũi tên hoặc phím mũi tên
 */
function stepSubFormValue(rowId, field, delta) {
  if (currentMode === 'VIEW_LOCKED') return;
  const row = currentOrderDetails.find(r => r.id === rowId);
  if (!row) return;

  const minVal = (field === 'soluong') ? 1 : 0;
  let nextVal;
  if (row[field] === '' || row[field] === undefined || row[field] === null) {
    nextVal = (field === 'soluong') ? (delta > 0 ? 1 : 1) : (delta > 0 ? delta : 0);
  } else {
    const currentVal = Number(row[field]) || 0;
    nextVal = currentVal + delta;
  }
  if (nextVal < minVal) nextVal = minVal;

  row[field] = nextVal;

  // Cập nhật ô input hiển thị
  const rowTr = document.querySelector(`tr[data-row-id="${rowId}"]`);
  if (rowTr) {
    const inputClass = (field === 'soluong') ? '.subform-input-soluong' : '.subform-input-dongia';
    const inputEl = rowTr.querySelector(inputClass);
    if (inputEl) {
      inputEl.value = formatCurrency(nextVal);
      inputEl.classList.remove('border-rose-500', 'bg-rose-50/50');
    }

    // Cập nhật thành tiền
    const lineTotalCell = rowTr.querySelector('.subform-linetotal-cell');
    const q = Number(row.soluong) || 0;
    const p = (row.dongia !== undefined && row.dongia !== '' && !isNaN(Number(row.dongia))) ? Number(row.dongia) : 0;
    const lineTotal = q * p;
    if (lineTotalCell) {
      lineTotalCell.innerText = `${formatCurrency(lineTotal)} đ`;
    }
  }

  recalculateSubFormSummary();
}

/**
 * Xử lý phím mũi tên lên / xuống khi con trỏ đang ở trong ô input
 */
function handleSubFormInputKeydown(event, rowId, field) {
  if (currentMode === 'VIEW_LOCKED') return;
  const step = (field === 'soluong') ? 1 : 1000;
  if (event.key === 'ArrowUp') {
    event.preventDefault();
    stepSubFormValue(rowId, field, step);
  } else if (event.key === 'ArrowDown') {
    event.preventDefault();
    stepSubFormValue(rowId, field, -step);
  }
}

/**
 * Khi người dùng thay đổi Số lượng hoặc Đơn giá trên SubForm (Tự động định dạng dấu chấm hàng nghìn)
 */
function handleSubFormQtyPriceChange(rowId, field, inputEl) {
  const row = currentOrderDetails.find(r => r.id === rowId);
  if (!row) return;

  inputEl.classList.remove('border-rose-500', 'bg-rose-50/50');

  // Lấy các chữ số thuần túy (loại bỏ dấu chấm và ký tự chữ)
  const rawDigits = inputEl.value.replace(/\D/g, '');
  if (rawDigits === '') {
    row[field] = '';
    inputEl.value = '';
  } else {
    const numVal = parseInt(rawDigits, 10) || 0;
    row[field] = numVal;
    setGroupedValue(inputEl, formatCurrency(numVal));
  }

  // Cập nhật lại thành tiền của dòng hiện tại
  const rowTr = document.querySelector(`tr[data-row-id="${rowId}"]`);
  if (rowTr) {
    const lineTotalCell = rowTr.querySelector('.subform-linetotal-cell');
    const q = Number(row.soluong) || 0;
    const p = (row.dongia !== undefined && row.dongia !== '' && !isNaN(Number(row.dongia))) ? Number(row.dongia) : 0;
    const lineTotal = q * p;
    if (lineTotalCell) {
      lineTotalCell.innerText = `${formatCurrency(lineTotal)} đ`;
    }
  }

  recalculateSubFormSummary();
}

/**
 * Tính toán tổng kết thành tiền của SubForm thời gian thực
 */
function recalculateSubFormSummary() {
  const itemCountEl = document.getElementById('subformItemCount');
  const totalQtyEl = document.getElementById('subformTotalQty');
  const grandTotalEl = document.getElementById('subformGrandTotal');

  const validItems = currentOrderDetails.filter(r => r.mavt);
  const itemCount = validItems.length;
  const totalQty = validItems.reduce((sum, r) => sum + (Number(r.soluong) || 0), 0);
  const grandTotal = validItems.reduce((sum, r) => {
    const q = Number(r.soluong) || 0;
    const p = (r.dongia !== undefined && r.dongia !== '' && !isNaN(Number(r.dongia))) ? Number(r.dongia) : 0;
    return sum + (q * p);
  }, 0);

  if (itemCountEl) itemCountEl.innerText = formatCurrency(itemCount);
  if (totalQtyEl) totalQtyEl.innerText = formatCurrency(totalQty);
  if (grandTotalEl) grandTotalEl.innerText = `${formatCurrency(grandTotal)} VNĐ`;
}

/**
 * Tiếp nhận submit form SubForm (tự động phân nhánh CREATE hoặc EDIT)
 */
async function handleOrderFormSubmit(event) {
  event.preventDefault();

  if (currentMode === 'VIEW_LOCKED') {
    showToast('warning', 'Đơn đặt hàng này đã phát sinh phiếu nhập kho, không được phép chỉnh sửa.');
    return;
  }

  clearMasterValidationErrors();

  // 1. Kiểm tra Mã số Đơn đặt hàng (chỉ khi Lập mới)
  const masoEl = document.getElementById('orderMasoDDH');
  const masoDDH = (masoEl?.value || '').trim().toUpperCase();
  if (currentMode === 'CREATE') {
    if (!masoDDH) {
      showToast('warning', 'Vui lòng nhập Mã số đơn đặt hàng.');
      masoEl?.focus();
      masoEl?.classList.add('border-rose-500');
      return;
    }
    if (masoDDH.length > 8) {
      showToast('warning', 'Mã số đơn đặt hàng không được vượt quá 8 ký tự.');
      masoEl?.focus();
      masoEl?.classList.add('border-rose-500');
      return;
    }
  }

  // 2. Kiểm tra Ngày lập đơn
  const ngayEl = document.getElementById('orderNgay');
  const ngay = ngayEl?.value || '';
  if (currentMode === 'CREATE' && !ngay) {
    showToast('warning', 'Vui lòng chọn Ngày lập đơn đặt hàng.');
    ngayEl?.focus();
    ngayEl?.classList.add('border-rose-500');
    return;
  }

  // 3. Kiểm tra Tên nhà cung cấp
  const nhaCCEl = document.getElementById('orderNhaCC');
  const nhaCC = (nhaCCEl?.value || '').trim();
  if (!nhaCC) {
    showToast('warning', 'Vui lòng nhập Tên nhà cung cấp hàng hóa.');
    nhaCCEl?.focus();
    nhaCCEl?.classList.add('border-rose-500');
    return;
  }
  if (nhaCC.length > 100) {
    showToast('warning', 'Tên nhà cung cấp không được vượt quá 100 ký tự.');
    nhaCCEl?.focus();
    nhaCCEl?.classList.add('border-rose-500');
    return;
  }

  // 4. Kiểm tra danh sách chi tiết Detail SubForm
  if (!currentOrderDetails || currentOrderDetails.length === 0) {
    showToast('warning', 'Đơn đặt hàng phải có ít nhất 1 dòng chi tiết mặt hàng.');
    return;
  }

  const validDetails = [];
  for (let i = 0; i < currentOrderDetails.length; i++) {
    const row = currentOrderDetails[i];
    const rowTr = document.querySelector(`tr[data-row-id="${row.id}"]`);
    const selectEl = rowTr?.querySelector('.select-subform-material');
    const slEl = rowTr?.querySelector('.subform-input-soluong');
    const dgEl = rowTr?.querySelector('.subform-input-dongia');

    const mavt = (row.mavt || '').trim().toUpperCase();
    if (!mavt) {
      showToast('warning', `Dòng ${i + 1}: Vui lòng chọn vật tư từ danh mục.`);
      const btnEl = document.getElementById(`matSelectBtn_${row.id}`);
      if (btnEl) {
        btnEl.focus();
        btnEl.classList.add('border-rose-500', 'bg-rose-50/50');
      }
      return;
    }

    const slRaw = slEl ? slEl.value.trim().replace(/\./g, '') : String(row.soluong).replace(/\./g, '');
    const slNum = Number(slRaw);
    if (!slRaw || isNaN(slNum) || !Number.isInteger(slNum) || slNum < 1) {
      showToast('warning', `Dòng ${i + 1}: Số lượng đặt phải là số nguyên lớn hơn hoặc bằng 1.`);
      slEl?.focus();
      slEl?.classList.add('border-rose-500', 'bg-rose-50/50');
      return;
    }

    const dgRaw = dgEl ? dgEl.value.trim().replace(/\./g, '') : String(row.dongia).replace(/\./g, '');
    if (dgRaw === '') {
      showToast('warning', `Dòng ${i + 1}: Vui lòng nhập Đơn giá đặt mua (>= 0 đ).`);
      dgEl?.focus();
      dgEl?.classList.add('border-rose-500', 'bg-rose-50/50');
      return;
    }
    const dgNum = Number(dgRaw);
    if (isNaN(dgNum) || dgNum < 0) {
      showToast('warning', `Dòng ${i + 1}: Đơn giá đặt phải lớn hơn hoặc bằng 0 VNĐ.`);
      dgEl?.focus();
      dgEl?.classList.add('border-rose-500', 'bg-rose-50/50');
      return;
    }

    validDetails.push({
      mavt,
      soluong: slNum,
      dongia: dgNum
    });
  }

  // 5. Khóa nút submit chống double click
  const btnSubmit = document.getElementById('btnSubmitOrder');
  const btnSubmitText = document.getElementById('btnSubmitOrderText');
  if (btnSubmit) {
    btnSubmit.disabled = true;
    if (btnSubmitText) btnSubmitText.innerText = 'Đang xử lý...';
  }

  try {
    if (currentMode === 'CREATE') {
      // Gọi API Lập đơn đặt hàng mới (POST)
      const payload = {
        masoDDH,
        ngay,
        nhaCC,
        details: validDetails
      };
      const res = await apiRequest('/orders', 'POST', payload);
      showToast('success', res.message || 'Lập đơn đặt hàng thành công!');
      updateOrderUndoButton(res.undoState);
      await reloadOrdersData({ keepSelectedCode: masoDDH });
    } else if (currentMode === 'EDIT') {
      // Gọi API Cập nhật đơn đặt hàng (PUT)
      const targetMasoDDH = selectedOrderCode || masoDDH;
      const payload = {
        nhaCC,
        details: validDetails
      };
      const res = await apiRequest(`/orders/${encodeURIComponent(targetMasoDDH)}`, 'PUT', payload);
      showToast('success', res.message || 'Cập nhật đơn đặt hàng thành công!');
      updateOrderUndoButton(res.undoState);
      await reloadOrdersData({ keepSelectedCode: targetMasoDDH });
    }
  } catch (err) {
    if (btnSubmit) {
      btnSubmit.disabled = false;
      if (btnSubmitText) {
        btnSubmitText.innerText = currentMode === 'CREATE' ? 'Lưu Đơn Đặt Hàng' : 'Cập Nhật Đơn Hàng';
      }
    }
  }
}

/**
 * Xóa đơn hàng đang được chọn trên SubForm
 */
function handleDeleteSelectedOrder() {
  if (!selectedOrderCode) return;
  handleDeleteOrder(selectedOrderCode);
}

/**
 * Xóa đơn đặt hàng (có kiểm tra ràng buộc phiếu nhập kho)
 */
function handleDeleteOrder(masoDDH) {
  showConfirm({
    title: 'Xác nhận xóa đơn đặt hàng',
    message: `Bạn có chắc chắn muốn xóa đơn đặt hàng <strong>${masoDDH}</strong>?<br><span class="text-xs text-slate-500 mt-1 block">Toàn bộ chi tiết mặt hàng liên quan trong đơn cũng sẽ được xóa khỏi hệ thống.</span>`,
    confirmText: 'Xóa đơn hàng',
    confirmClass: 'btn-sapo-delete',
    onConfirm: async () => {
      try {
        const res = await apiRequest(`/orders/${encodeURIComponent(masoDDH)}`, 'DELETE');
        showToast('success', res.message || 'Xóa đơn đặt hàng thành công!');
        updateOrderUndoButton(res.undoState);
        await reloadOrdersData({ keepSelectedCode: null });
      } catch (err) {
        // Lỗi đã được apiRequest hiển thị qua showToast
      }
    }
  });
}

// ====================================================================================
// CƠ CHẾ PHỤC HỒI (UNDO) 1 BƯỚC GẦN NHẤT
// ====================================================================================

/**
 * Cập nhật giao diện nút Phục hồi (Undo) đơn đặt hàng
 */
function updateOrderUndoButton(undoState) {
  const btn = document.getElementById('btnUndoOrder');
  if (!btn) return;

  if (undoState && undoState.canUndo) {
    btn.disabled = false;
    btn.classList.remove('opacity-50', 'cursor-not-allowed');
    btn.title = undoState.lastAction?.description 
      ? `Phục hồi thao tác: ${undoState.lastAction.description}` 
      : 'Phục hồi thao tác trước đó';
  } else {
    btn.disabled = true;
    btn.classList.add('opacity-50', 'cursor-not-allowed');
    btn.title = 'Chưa có thao tác nào để phục hồi';
  }
}

/**
 * Xử lý khi người dùng nhấn nút Phục hồi (Undo)
 */
async function handleUndoOrderClick() {
  const btn = document.getElementById('btnUndoOrder');
  if (btn && btn.disabled) return;

  try {
    if (btn) btn.disabled = true;
    const res = await apiRequest('/orders/undo', 'POST');
    showToast('success', res.message || 'Phục hồi thao tác thành công!');
    updateOrderUndoButton(res.undoState);
    const keepCode = res.masoDDH || res.data?.masoDDH || selectedOrderCode;
    await reloadOrdersData({ keepSelectedCode: keepCode });
  } catch (err) {
    if (btn) btn.disabled = false;
  }
}
