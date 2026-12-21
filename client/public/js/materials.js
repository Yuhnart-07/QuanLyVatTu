/**
 * ====================================================================================
 * DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
 * CLIENT-SIDE JAVASCRIPT: QUẢN LÝ DANH MỤC VẬT TƯ (MỤC 1.2)
 * Phong cách: Sapo SaaS ERP
 * Ràng buộc: BR02 (Tên vật tư duy nhất), BR11 (Chặn xóa vật tư có giao dịch kho), Undo 1 bước
 * ====================================================================================
 */

// Biến lưu danh sách vật tư và trạng thái phân trang trên giao diện
const MAX_MATERIAL_STOCK = 2147483647;
let currentMaterials = [];
let filteredMaterials = [];
let currentPage = 1;
let pageSize = 10;

document.addEventListener('DOMContentLoaded', () => {
  // 1. Khởi tạo dữ liệu từ bảng ban đầu do server render
  initMaterialDataFromDOM();

  // 2. Gắn sự kiện tìm kiếm thời gian thực
  const searchInput = document.getElementById('materialSearch');
  if (searchInput) {
    searchInput.addEventListener('input', handleMaterialSearch);
  }

  // 3. Đọc pageSize từ select nếu có
  const pageSizeSelect = document.getElementById('pageSizeSelect');
  if (pageSizeSelect) {
    pageSize = parseInt(pageSizeSelect.value, 10) || 10;
  }

  // 4. Áp dụng phân trang ngay từ trang 1
  currentPage = 1;
  renderPaginatedTable();

  // 5. Cập nhật các thẻ thống kê tổng quan (dựa trên toàn bộ vật tư)
  updateStatistics(currentMaterials);

  // 6. Kiểm tra trạng thái nút Undo khi nạp trang
  checkUndoState();
});

/**
 * Trích xuất dữ liệu từ các dòng HTML table khi server render lần đầu
 */
function initMaterialDataFromDOM() {
  if (Array.isArray(window.INITIAL_MATERIALS) && window.INITIAL_MATERIALS.length > 0) {
    currentMaterials = [...window.INITIAL_MATERIALS];
  } else {
    const rows = document.querySelectorAll('#materialTableBody tr[data-mavt]');
    currentMaterials = [];
    rows.forEach(row => {
      const daGiaoDich = parseInt(row.getAttribute('data-da-phat-sinh-giao-dich'), 10) === 1;
      const coCtddh = parseInt(row.getAttribute('data-co-ctddh'), 10) === 1;
      const coCtpn = parseInt(row.getAttribute('data-co-ctpn'), 10) === 1;
      const coCtpx = parseInt(row.getAttribute('data-co-ctpx'), 10) === 1;
      const lyDo = row.getAttribute('data-ly-do-khoa-xoa') || '';
      currentMaterials.push({
        MAVT: (row.getAttribute('data-mavt') || '').trim(),
        TENVT: (row.getAttribute('data-tenvt') || '').trim(),
        DVT: (row.getAttribute('data-dvt') || '').trim(),
        Soluongton: parseInt(row.getAttribute('data-soluongton'), 10) || 0,
        DA_PHAT_SINH_GIAO_DICH: daGiaoDich,
        CO_CTDDH: coCtddh,
        CO_CTPN: coCtpn,
        CO_CTPX: coCtpx,
        LY_DO_KHOA_XOA: lyDo
      });
    });
  }

  filteredMaterials = [...currentMaterials];
}

/**
 * Trả về thông báo lý do chi tiết khi vật tư bị khóa xóa theo BR11
 */
function getMaterialLockReason(vt) {
  if (vt.LY_DO_KHOA_XOA) {
    return vt.LY_DO_KHOA_XOA;
  }
  const reasons = [];
  if (vt.CO_CTDDH) reasons.push('đơn đặt hàng');
  if (vt.CO_CTPN) reasons.push('phiếu nhập');
  if (vt.CO_CTPX) reasons.push('phiếu xuất');
  if (reasons.length > 0) {
    return `Không thể xóa do đã phát sinh trong ${reasons.join(', ')}`;
  }
  return 'Không thể xóa vật tư đã có giao dịch kho';
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Cập nhật các thẻ số liệu thống kê nhanh trên đầu trang
 */
function updateStatistics(list) {
  const totalCountEl = document.getElementById('statTotalMaterials');
  const totalStockEl = document.getElementById('statTotalStock');
  const outOfStockEl = document.getElementById('statOutOfStock');

  const count = list.length;
  const totalStock = list.reduce((sum, item) => sum + (Number(item.Soluongton) || 0), 0);
  const outOfStock = list.filter(item => (Number(item.Soluongton) || 0) <= 0).length;

  if (totalCountEl) totalCountEl.innerText = formatCurrency(count);
  if (totalStockEl) totalStockEl.innerText = formatCurrency(totalStock);
  if (outOfStockEl) outOfStockEl.innerText = formatCurrency(outOfStock);
}

/**
 * Vẽ lại bảng danh sách vật tư theo phân trang hiện tại
 */
function renderPaginatedTable() {
  const tbody = document.getElementById('materialTableBody');
  if (!tbody) return;

  const total = filteredMaterials.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Đảm bảo currentPage nằm trong khoảng hợp lệ
  if (currentPage > totalPages) currentPage = totalPages;
  if (currentPage < 1) currentPage = 1;

  // Trường hợp không có dữ liệu
  if (total === 0) {
    tbody.innerHTML = `
      <tr>
        <td colspan="5" class="px-4 py-12 text-center text-slate-400">
          <div class="flex flex-col items-center justify-center">
            <i class="fa-solid fa-boxes-packing text-4xl mb-3 text-slate-300"></i>
            <span class="text-sm font-medium">Không tìm thấy vật tư nào phù hợp với điều kiện lọc.</span>
          </div>
        </td>
      </tr>
    `;
    updatePaginationControls(0, 0, 0, totalPages);
    return;
  }

  // Cắt danh sách theo trang
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, total);
  const pageItems = filteredMaterials.slice(startIndex, endIndex);

  // Render các dòng dữ liệu
  let html = '';
  pageItems.forEach(vt => {
    const isLocked = Boolean(vt.DA_PHAT_SINH_GIAO_DICH);
    const slTon = Number(vt.Soluongton || 0);
    const stockClass = slTon > 0 ? 'text-emerald-600' : 'text-rose-500';
    const escapedTen = (vt.TENVT || '').replace(/'/g, "\\'");
    const lockTitle = getMaterialLockReason(vt);

    html += `
      <tr class="hover:bg-slate-50/80 transition" 
          data-mavt="${vt.MAVT}" 
          data-tenvt="${escapeHtml(vt.TENVT)}" 
          data-dvt="${escapeHtml(vt.DVT || '')}" 
          data-soluongton="${slTon}" 
          data-da-phat-sinh-giao-dich="${isLocked ? 1 : 0}"
          data-ly-do-khoa-xoa="${escapeHtml(lockTitle)}"
          data-co-ctddh="${vt.CO_CTDDH ? 1 : 0}"
          data-co-ctpn="${vt.CO_CTPN ? 1 : 0}"
          data-co-ctpx="${vt.CO_CTPX ? 1 : 0}">
        
        <!-- Mã VT -->
        <td class="sapo-cell-code font-bold text-[#0088ff]">
          ${vt.MAVT}
        </td>

        <!-- Tên vật tư -->
        <td>
          <div class="font-semibold text-slate-900">${escapeHtml(vt.TENVT)}</div>
        </td>

        <!-- Đơn vị tính -->
        <td class="text-slate-600 font-medium text-xs">
          <span class="inline-block px-2.5 py-1 rounded bg-slate-100 text-slate-700">
            ${escapeHtml(vt.DVT || '-')}
          </span>
        </td>

        <!-- Số lượng tồn (Căn phải) -->
        <td class="sapo-cell-amount font-semibold ${stockClass}">
          ${formatCurrency(slTon)}
        </td>

        <!-- Thao tác: Sửa, Xóa (Khóa xóa nếu đã có giao dịch kho - BR11) -->
        <td class="text-center">
          <div class="inline-flex items-center space-x-1">
            <button 
              type="button" 
              onclick="editMaterial('${vt.MAVT}')" 
              class="sapo-btn-icon" 
              title="Chỉnh sửa vật tư"
            >
              <i class="fa-regular fa-pen-to-square text-sm"></i>
            </button>
            ${isLocked ? `
              <span 
                class="sapo-btn-icon locked cursor-not-allowed inline-flex items-center justify-center text-slate-400 select-none" 
                title="${escapeHtml(lockTitle)}"
              >
                <i class="fa-solid fa-lock text-xs"></i>
              </span>
            ` : `
              <button 
                type="button" 
                onclick="deleteMaterial('${vt.MAVT}', '${escapedTen}')" 
                class="sapo-btn-icon delete" 
                title="Xóa vật tư"
              >
                <i class="fa-regular fa-trash-can text-sm"></i>
              </button>
            `}
          </div>
        </td>
      </tr>
    `;
  });

  tbody.innerHTML = html;

  // Cập nhật thanh điều hướng phân trang
  updatePaginationControls(startIndex + 1, endIndex, total, totalPages);
}

/**
 * Cập nhật số liệu hiển thị trên thanh phân trang Sapo ERP
 */
function updatePaginationControls(start, end, total, totalPages) {
  const pageRangeText = document.getElementById('pageRangeText');
  const totalRecordsText = document.getElementById('totalRecordsText');
  const btnPrev = document.getElementById('btnPrevPage');
  const btnNext = document.getElementById('btnNextPage');
  const pageContainer = document.getElementById('pageNumbersContainer');

  if (pageRangeText) {
    pageRangeText.innerText = total > 0 ? `${formatCurrency(start)} - ${formatCurrency(end)}` : '0 - 0';
  }
  if (totalRecordsText) {
    totalRecordsText.innerText = formatCurrency(total);
  }

  if (btnPrev) {
    btnPrev.disabled = (currentPage <= 1);
  }

  if (btnNext) {
    btnNext.disabled = (currentPage >= totalPages || total === 0);
  }

  if (pageContainer) {
    if (total === 0) {
      pageContainer.innerHTML = '';
      return;
    }

    const pages = getPaginationPageList(currentPage, totalPages);
    pageContainer.innerHTML = pages.map(p => {
      if (p === '...') {
        return `<span class="px-1 text-slate-400 font-medium text-xs">...</span>`;
      }
      const isActive = (p === currentPage);
      if (isActive) {
        return `
          <button type="button" 
            class="w-7 h-7 flex items-center justify-center rounded-lg bg-[#0088ff] text-white font-semibold text-xs shadow-sm"
            title="Trang ${formatCurrency(p)}">
            ${formatCurrency(p)}
          </button>
        `;
      }
      return `
        <button type="button" onclick="goToPage(${p})"
          class="w-7 h-7 flex items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 font-medium text-xs transition"
          title="Đến trang ${formatCurrency(p)}">
          ${formatCurrency(p)}
        </button>
      `;
    }).join('');
  }
}

/**
 * Sinh danh sách số trang rút gọn thông minh
 */
function getPaginationPageList(current, total) {
  if (total <= 7) {
    const list = [];
    for (let i = 1; i <= total; i++) list.push(i);
    return list;
  }

  const list = [1];
  if (current > 3) list.push('...');

  const start = Math.max(2, current - 1);
  const end = Math.min(total - 1, current + 1);

  for (let i = start; i <= end; i++) {
    list.push(i);
  }

  if (current < total - 2) list.push('...');
  list.push(total);

  return list;
}

/**
 * Thay đổi số bản ghi hiển thị trên mỗi trang
 */
function changePageSize(newSize) {
  const size = parseInt(newSize, 10);
  if (!isNaN(size) && size > 0) {
    pageSize = size;
    currentPage = 1;
    renderPaginatedTable();
  }
}

/**
 * Chuyển tới một trang cụ thể
 */
function goToPage(page) {
  const p = parseInt(page, 10);
  const totalPages = Math.max(1, Math.ceil(filteredMaterials.length / pageSize));
  if (!isNaN(p) && p >= 1 && p <= totalPages) {
    currentPage = p;
    renderPaginatedTable();
  }
}

/**
 * Lùi về trang trước
 */
function goToPrevPage() {
  if (currentPage > 1) {
    goToPage(currentPage - 1);
  }
}

/**
 * Tiến tới trang sau
 */
function goToNextPage() {
  const totalPages = Math.max(1, Math.ceil(filteredMaterials.length / pageSize));
  if (currentPage < totalPages) {
    goToPage(currentPage + 1);
  }
}

/**
 * Xử lý tìm kiếm thời gian thực thông minh trên giao diện
 */
function handleMaterialSearch(e) {
  filterMaterials(e.target.value);
  currentPage = 1;
  renderPaginatedTable();
}

function filterMaterials(value) {
  const query = (value || '').trim();
  const matcher = (typeof window.matchSearchTerms === 'function') 
    ? window.matchSearchTerms 
    : (typeof matchSearchTerms === 'function' ? matchSearchTerms : null);

  if (!query) {
    filteredMaterials = [...currentMaterials];
  } else {
    filteredMaterials = currentMaterials.filter(vt => {
      const mavt = vt.MAVT || '';
      const tenvt = vt.TENVT || '';
      const dvt = vt.DVT || '';

      const searchFields = [mavt, tenvt, dvt].filter(item => {
        if (item === null || item === undefined) return false;
        const s = String(item).trim();
        return s.length > 0;
      });

      if (matcher) {
        return matcher(searchFields, query);
      }
      return searchFields.join(' ').toLowerCase().includes(query.toLowerCase());
    });
  }
}

/**
 * Mở modal Thêm mới vật tư
 */
function openCreateMaterialModal() {
  const modalHtml = `
    <form id="materialForm" onsubmit="handleMaterialSubmit(event, 'CREATE')">
      <div class="space-y-4">
        
        <!-- Mã VT & ĐVT -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Mã Vật Tư <span class="text-rose-500">*</span>
            </label>
            <input 
              type="text" 
              id="inpMavt" 
              name="mavt" 
              placeholder="VD: VT07" 
              maxlength="4" 
              required
              class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
            >
            <span class="text-[11px] text-slate-400 mt-0.5 block">Tối đa 4 ký tự.</span>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Đơn Vị Tính <span class="text-rose-500">*</span>
            </label>
            <input 
              type="text" 
              id="inpDvt" 
              name="dvt" 
              placeholder="VD: Bao, Kg, Viên, M3..." 
              maxlength="15" 
              required
              class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
            >
            <span class="text-[11px] text-slate-400 mt-0.5 block">Tối đa 15 ký tự.</span>
          </div>
        </div>

        <!-- Tên vật tư -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
            Tên Vật Tư <span class="text-rose-500">*</span>
          </label>
          <input 
            type="text" 
            id="inpTenvt" 
            name="tenvt" 
            placeholder="VD: Xi măng Nghi Sơn PCB40" 
            maxlength="30" 
            required
            class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
          >
          <span class="text-[11px] text-amber-600 mt-0.5 block font-medium">
            <i class="fa-solid fa-triangle-exclamation mr-1"></i>Tên vật tư không được phép trùng.
          </span>
        </div>

        <!-- Số lượng tồn ban đầu -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
            Số Lượng Tồn Kho Ban Đầu
          </label>
          <input 
            type="text" inputmode="numeric" oninput="formatGroupedInput(this, event)"
            id="inpSoluongton" 
            name="soluongton" 
            value="0" 
            class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
          >
          <span class="text-[11px] text-slate-400 mt-0.5 block">Số nguyên không âm.</span>
        </div>

      </div>

      <!-- Footer Modal: Thoát & Ghi dữ liệu -->
      <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end space-x-2">
        <button 
          type="button" 
          onclick="closeModal()" 
          class="sapo-btn btn-sapo-cancel"
        >
          Thoát
        </button>
        <button 
          type="submit" 
          id="btnSaveMaterial" 
          class="sapo-btn btn-sapo-save"
        >
          <i class="fa-solid fa-floppy-disk mr-1.5"></i>
          <span>Ghi dữ liệu</span>
        </button>
      </div>
    </form>
  `;

  openModal('Thêm Mới Vật Tư Vào Danh Mục', modalHtml, 'max-w-xl');

  // Focus ô nhập mã
  setTimeout(() => {
    const inp = document.getElementById('inpMavt');
    if (inp) inp.focus();
  }, 100);
}

/**
 * Mở modal Chỉnh sửa vật tư
 */
function editMaterial(mavt) {
  const item = currentMaterials.find(m => m.MAVT === mavt);
  if (!item) {
    showToast('error', 'Không tìm thấy dữ liệu vật tư.');
    return;
  }

  const modalHtml = `
    <form id="materialForm" onsubmit="handleMaterialSubmit(event, 'UPDATE', '${item.MAVT}')">
      <div class="space-y-4">
        
        <!-- Mã VT (Readonly) & ĐVT -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Mã Vật Tư
            </label>
            <input 
              type="text" 
              value="${item.MAVT}" 
              readonly 
              disabled
              class="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-500 cursor-not-allowed select-none"
            >
            <span class="text-[11px] text-slate-400 mt-0.5 block">Khóa chính không thể chỉnh sửa.</span>
          </div>

          <div>
            <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
              Đơn Vị Tính <span class="text-rose-500">*</span>
            </label>
            <input 
              type="text" 
              id="inpDvt" 
              name="dvt" 
              value="${item.DVT || ''}" 
              maxlength="15" 
              required
              class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
            >
          </div>
        </div>

        <!-- Tên vật tư -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
            Tên Vật Tư <span class="text-rose-500">*</span>
          </label>
          <input 
            type="text" 
            id="inpTenvt" 
            name="tenvt" 
            value="${item.TENVT}" 
            maxlength="30" 
            required
            class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
          >
          <span class="text-[11px] text-amber-600 mt-0.5 block font-medium">
            <i class="fa-solid fa-triangle-exclamation mr-1"></i>Tên vật tư không được phép trùng.
          </span>
        </div>

        <!-- Số lượng tồn -->
        <div>
          <label class="block text-xs font-semibold text-slate-700 uppercase mb-1">
            Số Lượng Tồn Kho Hiện Tại
          </label>
          <input 
            type="text" inputmode="numeric" oninput="formatGroupedInput(this, event)"
            id="inpSoluongton" 
            name="soluongton" 
            value="${formatCurrency(item.Soluongton)}"
            class="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-emerald-600 font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0088ff]/20 focus:border-[#0088ff] transition"
          >
          <span class="text-[11px] text-slate-400 mt-0.5 block">Tồn kho biến động tự động qua các phiếu nhập và xuất kho.</span>
        </div>

      </div>

      <!-- Footer Modal: Thoát & Ghi dữ liệu -->
      <div class="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end space-x-2">
        <button 
          type="button" 
          onclick="closeModal()" 
          class="sapo-btn btn-sapo-cancel"
        >
          Thoát
        </button>
        <button 
          type="submit" 
          id="btnSaveMaterial" 
          class="sapo-btn btn-sapo-save"
        >
          <i class="fa-solid fa-floppy-disk mr-1.5"></i>
          <span>Ghi dữ liệu</span>
        </button>
      </div>
    </form>
  `;

  openModal(`Chỉnh Sửa Vật Tư: ${item.MAVT}`, modalHtml, 'max-w-xl');

  setTimeout(() => {
    const inp = document.getElementById('inpTenvt');
    if (inp) {
      inp.focus();
      inp.select();
    }
  }, 100);
}

/**
 * Xử lý submit form Thêm mới hoặc Cập nhật
 */
async function handleMaterialSubmit(e, action, mavt = null) {
  e.preventDefault();

  const form = e.target;
  const btnSave = document.getElementById('btnSaveMaterial');

  const tenvt = (form.tenvt ? form.tenvt.value : '').trim();
  const dvt = (form.dvt ? form.dvt.value : '').trim();
  const soluongton = parseGroupedNumber(form.soluongton.value);

  // Lớp 1: Frontend Validation
  if (!tenvt) {
    showToast('warning', 'Vui lòng nhập tên vật tư.');
    return;
  }
  if (tenvt.length > 30) {
    showToast('warning', 'Tên vật tư tối đa 30 ký tự.');
    return;
  }
  if (!dvt) {
    showToast('warning', 'Vui lòng nhập đơn vị tính.');
    return;
  }
  if (dvt.length > 15) {
    showToast('warning', 'Đơn vị tính tối đa 15 ký tự.');
    return;
  }

  if (!Number.isInteger(soluongton) || soluongton < 0) {
    showToast('warning', 'Số lượng tồn kho phải là số nguyên không âm.');
    return;
  }
  if (soluongton > MAX_MATERIAL_STOCK) {
    showToast('warning', 'Số lượng tồn kho tối đa 2.147.483.647.');
    return;
  }

  let payload = {
    tenvt,
    dvt,
    soluongton
  };

  let url = '/materials';
  let method = 'POST';

  if (action === 'CREATE') {
    const inpMavt = (form.mavt ? form.mavt.value : '').trim().toUpperCase();
    if (!inpMavt) {
      showToast('warning', 'Vui lòng nhập mã vật tư.');
      return;
    }
    if (inpMavt.length > 4) {
      showToast('warning', 'Mã vật tư tối đa 4 ký tự.');
      return;
    }
    payload.mavt = inpMavt;
  } else {
    url = `/materials/${encodeURIComponent(mavt)}`;
    method = 'PUT';
  }

  // Khóa nút trong khi chờ phản hồi
  if (btnSave) {
    btnSave.disabled = true;
    btnSave.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1.5"></i>Đang ghi...`;
  }

  try {
    const res = await fetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Thao tác không thành công.');
    }

    // Đóng modal và hiển thị thông báo
    closeModal();
    showToast('success', data.message || 'Ghi dữ liệu thành công.');

    // Cập nhật trạng thái nút Undo
    updateUndoButton(data.undoState);

    // Tải lại dữ liệu bảng
    await reloadMaterialsData();

  } catch (err) {
    showToast('error', err.message);
  } finally {
    if (btnSave) {
      btnSave.disabled = false;
      btnSave.innerHTML = `<i class="fa-solid fa-floppy-disk mr-1.5"></i>Ghi dữ liệu`;
    }
  }
}

/**
 * Xử lý Xóa vật tư
 */
function deleteMaterial(mavt, tenvt) {
  showConfirm({
    title: 'Xác nhận xóa vật tư',
    message: `Bạn có chắc chắn muốn xóa vật tư <span class="font-bold text-slate-900">${tenvt}</span>, mã <span class="text-[#0088ff] font-bold">${mavt}</span> khỏi danh mục không?<br><span class="text-xs text-slate-500 mt-1 block">Thao tác này có thể hoàn tác ngay bằng nút Phục hồi.</span>`,
    confirmText: 'Xóa vật tư',
    confirmClass: 'btn-sapo-delete',
    onConfirm: async () => {
      try {
        const res = await fetch(`/materials/${encodeURIComponent(mavt)}`, {
          method: 'DELETE',
          headers: {
            'Accept': 'application/json'
          }
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.message || 'Xóa vật tư thất bại.');
        }

        showToast('success', data.message || `Đã xóa vật tư ${mavt} thành công.`);

        // Cập nhật trạng thái nút Undo
        updateUndoButton(data.undoState);

        // Tải lại bảng dữ liệu
        await reloadMaterialsData();

      } catch (err) {
        showToast('error', err.message);
      }
    }
  });
}

/**
 * Xử lý bấm nút Phục hồi (Undo) 1 bước gần nhất
 */
async function handleUndoClick() {
  const btnUndo = document.getElementById('btnUndo');
  if (btnUndo) {
    btnUndo.disabled = true;
    btnUndo.innerHTML = `<i class="fa-solid fa-spinner fa-spin mr-1"></i><span>Đang phục hồi...</span>`;
  }

  try {
    const res = await fetch('/materials/undo', {
      method: 'POST',
      headers: {
        'Accept': 'application/json'
      }
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Phục hồi thao tác thất bại.');
    }

    showToast('success', data.message || 'Đã phục hồi thao tác thành công.');

    // Cập nhật trạng thái nút Undo
    updateUndoButton(data.undoState);

    // Tải lại dữ liệu danh mục
    await reloadMaterialsData();

  } catch (err) {
    showToast('error', err.message);
  } finally {
    if (btnUndo) {
      btnUndo.innerHTML = `<i class="fa-solid fa-rotate-left mr-1"></i><span>Phục hồi</span>`;
    }
  }
}

/**
 * Kiểm tra trạng thái Undo từ server khi nạp trang
 */
async function checkUndoState() {
  try {
    const res = await fetch('/materials/undo-state', {
      headers: { 'Accept': 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      if (data.success) {
        updateUndoButton(data.data);
      }
    }
  } catch (e) {
    // Không gián đoạn nếu kiểm tra undo-state lỗi
  }
}

/**
 * Bật/tắt nút Undo và cập nhật tooltip hướng dẫn
 */
function updateUndoButton(undoState) {
  const btnUndo = document.getElementById('btnUndo');
  if (!btnUndo) return;

  if (undoState && undoState.canUndo) {
    btnUndo.disabled = false;
    btnUndo.classList.remove('opacity-50', 'cursor-not-allowed');
    btnUndo.title = undoState.lastAction?.description 
      ? `Phục hồi thao tác: ${undoState.lastAction.description}`
      : 'Phục hồi thao tác vừa thực hiện';
  } else {
    btnUndo.disabled = true;
    btnUndo.classList.add('opacity-50', 'cursor-not-allowed');
    btnUndo.title = 'Chưa có thao tác nào để phục hồi';
  }
}

/**
 * Tải lại toàn bộ dữ liệu vật tư qua AJAX và cập nhật UI
 */
async function reloadMaterialsData() {
  try {
    const res = await fetch('/materials', {
      headers: {
        'Accept': 'application/json',
        'X-Requested-With': 'XMLHttpRequest'
      }
    });

    if (!res.ok) return;

    const json = await res.json();
    if (json.success && Array.isArray(json.data)) {
      currentMaterials = [...json.data];
      
      // Duy trì bộ lọc hiện tại và trang hiện tại (không reset về trang 1)
      const searchInput = document.getElementById('materialSearch');
      filterMaterials(searchInput ? searchInput.value : '');
      renderPaginatedTable();

      updateStatistics(currentMaterials);
      updateUndoButton(json.undoState);
    }
  } catch (err) {
    console.error('Lỗi khi tải lại dữ liệu vật tư:', err);
  }
}
