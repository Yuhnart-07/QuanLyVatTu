// =======================================================
// CLIENT Phiếu xuất kho.
// MAPX do SQL Server tạo tự động; client không gửi MAPX.
// =======================================================

document.addEventListener('DOMContentLoaded', () => {
  const searchInput = document.getElementById('issueSearchInput');
  const tableBody = document.getElementById('issuesTableBody');
  if (!searchInput || !tableBody) return;

  const filterRows = () => {
    const query = searchInput.value.trim();
    const rows = Array.from(tableBody.querySelectorAll('tr')).filter(row => !row.dataset.searchEmpty);
    let visibleCount = 0;

    rows.forEach(row => {
      const source = row.innerText || row.textContent || '';
      const matched = !query || (typeof window.matchSearchTerms === 'function'
        ? window.matchSearchTerms(source, query)
        : source.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi')));
      row.hidden = !matched;
      if (matched) visibleCount++;
    });

    let emptyRow = tableBody.querySelector('tr[data-search-empty]');
    if (!emptyRow) {
      emptyRow = document.createElement('tr');
      emptyRow.dataset.searchEmpty = 'true';
      emptyRow.innerHTML = '<td colspan="7" class="px-4 py-10 text-center text-slate-400">Không tìm thấy phiếu xuất phù hợp.</td>';
      tableBody.appendChild(emptyRow);
    }
    emptyRow.hidden = !(query && visibleCount === 0);
  };

  searchInput.addEventListener('input', filterRows);
  filterRows();
});

// Đồng bộ trạng thái Undo từ session hiện tại.
document.addEventListener('DOMContentLoaded', async () => {
  const button = document.getElementById('btnUndoIssue');
  if (!button) return;
  try {
    const response = await apiRequest('/issues/undo-state');
    const state = response.data || {};
    button.disabled = !state.canUndo;
    button.title = state.lastAction?.description || 'Chưa có thao tác để hoàn tác';
    button.setAttribute('aria-label', button.title);
  } catch (_) {
    button.disabled = true;
  }
});

// =======================================================
// CLIENT Phiếu xuất kho.
// MAPX do SQL Server tạo tự động; client không gửi MAPX.
// =======================================================

function issueEscape(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[ch]));
}

function issueMoney(value) {
  return (Number(value) || 0).toLocaleString('vi-VN');
}

/** Mở form lập phiếu xuất mới. */
async function openCreateIssueModal() {
  let materials = [];

  try {
    const response = await apiRequest('/materials');
    materials = response.data || [];
  } catch (error) {
    // apiRequest đã hiển thị thông báo lỗi.
    return;
  }

  const availableMaterials = materials.filter(item => Number(item.Soluongton) > 0);

  let rowsHtml = '';
  availableMaterials.forEach(item => {
    const mavt = issueEscape((item.MAVT || '').trim());
    const tenvt = issueEscape(item.TENVT || '');
    const dvt = issueEscape(item.DVT || '-');
    const stock = Number(item.Soluongton) || 0;

    rowsHtml += `
      <tr class="border-b border-slate-100 hover:bg-slate-50" data-mavt="${mavt}" data-stock="${stock}">
        <td class="p-2.5">
          <div class="font-semibold text-slate-800">${tenvt}</div>
          <div class="text-[11px] font-mono text-slate-400">${mavt}</div>
        </td>
        <td class="p-2.5 text-center text-slate-600">${dvt}</td>
        <td class="p-2.5 text-right font-mono font-semibold text-emerald-600">${issueMoney(stock)}</td>
        <td class="p-2.5 text-right">
          <input type="number" class="issue-qty w-20 px-2 py-1 text-xs text-right border border-slate-200 rounded"
            min="0" max="${stock}" step="1" value="0" aria-label="Số lượng xuất ${tenvt}">
        </td>
        <td class="p-2.5 text-right">
          <input type="number" class="issue-price w-28 px-2 py-1 text-xs text-right border border-slate-200 rounded"
            min="0" step="any" value="0" aria-label="Đơn giá ${tenvt}">
        </td>
        <td class="p-2.5 text-right font-mono issue-line-total">0</td>
      </tr>`;
  });

  const formHtml = `
    <form id="createIssueForm" onsubmit="handleCreateIssueSubmit(event)" class="space-y-4 text-xs">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label class="block font-semibold text-slate-700 mb-1">Mã phiếu xuất</label>
          <input type="text" value="Tự động tạo khi lưu" readonly disabled
            class="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-slate-500 cursor-not-allowed">
          <p class="text-[11px] text-slate-400 mt-1">Hệ thống tự sinh mã dạng PX000001, PX000002, ...</p>
        </div>
        <div>
          <label for="issueCustomerName" class="block font-semibold text-slate-700 mb-1">Họ tên khách hàng <span class="text-rose-500">*</span></label>
          <input id="issueCustomerName" name="hotenkh" type="text" maxlength="100" required
            placeholder="Nhập họ tên khách hàng"
            class="w-full px-3 py-2 border border-slate-200 rounded-lg focus:border-[#0088ff] focus:outline-none">
        </div>
      </div>

      <div>
        <div class="flex justify-between items-center mb-2">
          <label class="font-semibold text-slate-700">Chi tiết vật tư xuất kho</label>
          <span class="text-slate-500">Chỉ nhập số lượng lớn hơn 0</span>
        </div>
        <div class="border border-slate-200 rounded-lg overflow-hidden">
          <div class="max-h-72 overflow-y-auto">
            <table class="w-full text-left border-collapse">
              <thead class="sticky top-0 bg-slate-100 text-slate-600">
                <tr>
                  <th class="p-2.5">Vật tư</th>
                  <th class="p-2.5 text-center">ĐVT</th>
                  <th class="p-2.5 text-right">Tồn kho</th>
                  <th class="p-2.5 text-right">SL xuất</th>
                  <th class="p-2.5 text-right">Đơn giá (VNĐ)</th>
                  <th class="p-2.5 text-right">Thành tiền</th>
                </tr>
              </thead>
              <tbody id="issueItemsTableBody" class="bg-white">
                ${rowsHtml || '<tr><td colspan="6" class="p-6 text-center text-slate-400">Không có vật tư nào còn tồn kho.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div class="flex justify-between items-center p-3 bg-amber-50 border border-amber-100 rounded-lg">
        <span class="font-semibold text-slate-700">Tổng giá trị phiếu xuất tạm tính</span>
        <span id="issueTotalAmount" class="font-bold text-sm text-amber-700">0 VNĐ</span>
      </div>

      <div class="flex justify-end gap-2 pt-3 border-t border-slate-100">
        <button type="button" onclick="closeModal()" class="sapo-btn btn-sapo-cancel">
          <i class="fa-solid fa-xmark"></i><span>Thoát</span>
        </button>
        <button type="submit" id="btnSubmitIssue" class="sapo-btn btn-sapo-save">
          <i class="fa-solid fa-floppy-disk"></i><span>Lưu Phiếu Xuất</span>
        </button>
      </div>
    </form>`;

  openModal('Lập Phiếu Xuất Kho Mới', formHtml, 'max-w-5xl');

  const tbody = document.getElementById('issueItemsTableBody');
  if (tbody) {
    tbody.addEventListener('input', event => {
      if (event.target.matches('.issue-qty, .issue-price')) {
        recalculateIssueTotal();
      }
    });
  }
}

/** Tính tổng tiền dựa trên các dòng người dùng chọn. */
function recalculateIssueTotal() {
  const tbody = document.getElementById('issueItemsTableBody');
  if (!tbody) return;

  let total = 0;
  tbody.querySelectorAll('tr[data-mavt]').forEach(row => {
    const qty = Number(row.querySelector('.issue-qty')?.value) || 0;
    const price = Number(row.querySelector('.issue-price')?.value) || 0;
    const lineTotal = qty * price;
    total += lineTotal;
    const lineEl = row.querySelector('.issue-line-total');
    if (lineEl) lineEl.textContent = `${issueMoney(lineTotal)} VNĐ`;
  });

  const totalEl = document.getElementById('issueTotalAmount');
  if (totalEl) totalEl.textContent = `${issueMoney(total)} VNĐ`;
}

/** Thu thập details và gửi API; không gửi MAPX hay MANV. */
async function handleCreateIssueSubmit(event) {
  event.preventDefault();

  const customerInput = document.getElementById('issueCustomerName');
  const hotenkh = customerInput?.value.trim() || '';
  if (!hotenkh) {
    showToast('error', 'Vui lòng nhập họ tên khách hàng.');
    return;
  }

  const details = [];
  const rows = document.querySelectorAll('#issueItemsTableBody tr[data-mavt]');
  let invalid = false;

  rows.forEach(row => {
    const mavt = (row.dataset.mavt || '').trim();
    const stock = Number(row.dataset.stock) || 0;
    const qtyInput = row.querySelector('.issue-qty');
    const priceInput = row.querySelector('.issue-price');
    const soluong = Number(qtyInput?.value) || 0;
    const dongia = Number(priceInput?.value);

    if (soluong > 0) {
      if (!Number.isInteger(soluong) || soluong > stock || !Number.isFinite(dongia) || dongia < 0) {
        invalid = true;
        return;
      }
      details.push({ mavt, soluong, dongia });
    }
  });

  if (invalid) {
    showToast('error', 'Vui lòng kiểm tra số lượng xuất (không vượt tồn kho) và đơn giá.');
    return;
  }
  if (details.length === 0) {
    showToast('error', 'Vui lòng nhập số lượng xuất cho ít nhất một vật tư.');
    return;
  }

  const submitButton = document.getElementById('btnSubmitIssue');
  if (submitButton) {
    submitButton.disabled = true;
    submitButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i><span>Đang lưu...</span>';
  }

  try {
    const response = await apiRequest('/issues', 'POST', { hotenkh, details });
    showToast('success', response.message || `Lập phiếu xuất ${response.data?.mapx || ''} thành công.`);
    closeModal();
    setTimeout(() => window.location.reload(), 900);
  } catch (error) {
    // apiRequest đã hiển thị Toast lỗi.
    if (submitButton) {
      submitButton.disabled = false;
      submitButton.innerHTML = '<i class="fa-solid fa-floppy-disk"></i><span>Lưu Phiếu Xuất</span>';
    }
  }
}

/** Mở form hiệu chỉnh phiếu xuất. Tồn khả dụng = tồn hiện tại + SL của phiếu cũ. */
async function editIssue(mapx) {
  try {
    const [issueResponse, materialResponse] = await Promise.all([
      apiRequest(`/issues/${encodeURIComponent(mapx)}`),
      apiRequest('/materials')
    ]);
    const issue = issueResponse.data;
    if (!issue) throw new Error('Không tìm thấy phiếu xuất.');
    const oldByCode = new Map((issue.details || []).map(d => [String(d.MAVT || '').trim(), d]));
    const materials = materialResponse.data || [];
    const rows = materials.map(item => {
      const code = String(item.MAVT || '').trim();
      const old = oldByCode.get(code);
      const stock = Number(item.Soluongton) || 0;
      const available = stock + (Number(old?.SOLUONG) || 0);
      return `<tr class="border-b border-slate-100" data-mavt="${issueEscape(code)}" data-stock="${available}">
        <td class="p-2.5"><div class="font-semibold">${issueEscape(item.TENVT || '')}</div><div class="text-[11px] font-mono text-slate-400">${issueEscape(code)}</div></td>
        <td class="p-2.5 text-center">${issueEscape(item.DVT || '-')}</td>
        <td class="p-2.5 text-right">${issueMoney(available)}</td>
        <td class="p-2.5 text-right"><input type="number" class="issue-qty w-20 px-2 py-1 text-xs text-right border rounded" min="0" max="${available}" step="1" value="${Number(old?.SOLUONG) || 0}"></td>
        <td class="p-2.5 text-right"><input type="number" class="issue-price w-28 px-2 py-1 text-xs text-right border rounded" min="0" step="any" value="${Number(old?.DONGIA) || 0}"></td>
        <td class="p-2.5 text-right font-mono issue-line-total">${issueMoney((Number(old?.SOLUONG)||0)*(Number(old?.DONGIA)||0))}</td>
      </tr>`;
    }).join('');
    const safeMapx = issueEscape(String(issue.MAPX || mapx).trim());
    const html = `<form id="editIssueForm" onsubmit="handleEditIssueSubmit(event, '${safeMapx}')" class="space-y-4 text-xs">
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div><label class="block font-semibold mb-1">Mã phiếu xuất</label><input value="${safeMapx}" readonly class="w-full px-3 py-2 border rounded bg-slate-100"></div>
        <div><label for="editIssueCustomerName" class="block font-semibold mb-1">Họ tên khách hàng</label><input id="editIssueCustomerName" maxlength="100" required value="${issueEscape(issue.HOTENKH || '')}" class="w-full px-3 py-2 border rounded"></div>
      </div>
      <div class="border rounded-lg overflow-x-auto"><table class="w-full text-left"><thead class="bg-slate-100"><tr><th class="p-2">Vật tư</th><th class="p-2">ĐVT</th><th class="p-2 text-right">Tồn khả dụng</th><th class="p-2 text-right">SL xuất</th><th class="p-2 text-right">Đơn giá</th><th class="p-2 text-right">Thành tiền</th></tr></thead><tbody id="issueItemsTableBody">${rows}</tbody></table></div>
      <div class="flex justify-between p-3 bg-amber-50 rounded"><strong>Tổng giá trị</strong><strong id="issueTotalAmount">${issueMoney((issue.details||[]).reduce((a,d)=>a+Number(d.SOLUONG)*Number(d.DONGIA),0))} VNĐ</strong></div>
      <div class="flex justify-end gap-2"><button type="button" onclick="closeModal()" class="sapo-btn btn-sapo-cancel">Hủy</button><button type="submit" id="btnSubmitIssue" class="sapo-btn btn-sapo-save">Lưu thay đổi</button></div>
    </form>`;
    openModal(`Hiệu chỉnh phiếu xuất ${safeMapx}`, html, 'max-w-5xl');
    document.getElementById('issueItemsTableBody')?.addEventListener('input', e => {
      if (e.target.matches('.issue-qty, .issue-price')) recalculateIssueTotal();
    });
    recalculateIssueTotal();
  } catch (error) { showToast('error', error.message || 'Không thể mở phiếu xuất.'); }
}

async function handleEditIssueSubmit(event, mapx) {
  event.preventDefault();
  const hotenkh = document.getElementById('editIssueCustomerName')?.value.trim() || '';
  const details = [];
  let invalid = false;
  document.querySelectorAll('#issueItemsTableBody tr[data-mavt]').forEach(row => {
    const soluong = Number(row.querySelector('.issue-qty')?.value) || 0;
    const dongia = Number(row.querySelector('.issue-price')?.value);
    const stock = Number(row.dataset.stock) || 0;
    if (soluong > 0) {
      if (!Number.isInteger(soluong) || soluong > stock || !Number.isFinite(dongia) || dongia < 0) invalid = true;
      else details.push({ mavt: row.dataset.mavt, soluong, dongia });
    }
  });
  if (!hotenkh || !details.length || invalid) {
    showToast('error', 'Kiểm tra tên khách hàng, số lượng tồn khả dụng, đơn giá và ít nhất một dòng vật tư.');
    return;
  }
  const button = document.getElementById('btnSubmitIssue');
  if (button) button.disabled = true;
  try {
    const result = await apiRequest(`/issues/${encodeURIComponent(mapx)}`, 'PUT', { hotenkh, details });
    showToast('success', result.message || 'Hiệu chỉnh phiếu xuất thành công.');
    closeModal();
    setTimeout(() => window.location.reload(), 800);
  } catch (error) { if (button) button.disabled = false; }
}

/** Hiển thị thông tin phiếu xuất và các dòng chi tiết. */
async function viewIssueDetails(mapx) {
  try {
    const response = await apiRequest(`/issues/${encodeURIComponent(mapx)}`);
    const data = response.data;
    if (!data) {
      showToast('error', 'Không tìm thấy thông tin phiếu xuất.');
      return;
    }

    let total = 0;
    const detailRows = (data.details || []).map((item, index) => {
      const qty = Number(item.SOLUONG) || 0;
      const price = Number(item.DONGIA) || 0;
      const amount = qty * price;
      total += amount;
      return `
        <tr class="border-b border-slate-100">
          <td class="p-2.5 text-center text-slate-400">${index + 1}</td>
          <td class="p-2.5 font-mono">${issueEscape((item.MAVT || '').trim())}</td>
          <td class="p-2.5 font-medium">${issueEscape(item.TENVT || '')}</td>
          <td class="p-2.5 text-center">${issueEscape(item.DVT || '-')}</td>
          <td class="p-2.5 text-right font-mono">${issueMoney(qty)}</td>
          <td class="p-2.5 text-right font-mono">${issueMoney(price)}</td>
          <td class="p-2.5 text-right font-mono font-semibold">${issueMoney(amount)} VNĐ</td>
        </tr>`;
    }).join('');

    const mapxSafe = issueEscape((data.MAPX || mapx).trim());
    const html = `
      <div class="space-y-4 text-xs">
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3.5 bg-slate-50 rounded-lg border border-slate-100">
          <div><span class="block text-slate-400">Mã phiếu xuất</span><strong class="font-mono text-amber-600 text-sm">${mapxSafe}</strong></div>
          <div><span class="block text-slate-400">Ngày xuất</span><strong>${data.NGAY ? new Date(data.NGAY).toLocaleDateString('vi-VN') : '-'}</strong></div>
          <div><span class="block text-slate-400">Nhân viên xuất</span><strong>${issueEscape(data.HoTenNV || (data.MANV ? `Mã NV: ${data.MANV}` : '-'))}</strong></div>
          <div class="sm:col-span-3"><span class="block text-slate-400">Khách hàng</span><strong>${issueEscape(data.HOTENKH || '-')}</strong></div>
        </div>

        <div class="border border-slate-200 rounded-lg overflow-x-auto">
          <table class="w-full text-left border-collapse">
            <thead class="bg-slate-100 text-slate-600"><tr>
              <th class="p-2.5">#</th><th class="p-2.5">Mã VT</th><th class="p-2.5">Tên vật tư</th>
              <th class="p-2.5">ĐVT</th><th class="p-2.5 text-right">Số lượng</th>
              <th class="p-2.5 text-right">Đơn giá</th><th class="p-2.5 text-right">Thành tiền</th>
            </tr></thead>
            <tbody>${detailRows || '<tr><td colspan="7" class="p-5 text-center text-slate-400">Không có chi tiết phiếu xuất.</td></tr>'}</tbody>
          </table>
        </div>

        <div class="flex justify-between p-3 bg-amber-50 border border-amber-100 rounded-lg">
          <strong>TỔNG GIÁ TRỊ PHIẾU XUẤT</strong>
          <strong class="text-amber-700">${issueMoney(total)} VNĐ</strong>
        </div>
        <div class="flex justify-between pt-2 border-t border-slate-100">
          <button type="button" onclick="handleDeleteIssue('${mapxSafe}')" class="sapo-btn btn-sapo-delete">
            <i class="fa-solid fa-trash-can"></i><span>Xóa phiếu</span>
          </button>
          <button type="button" onclick="closeModal()" class="sapo-btn btn-sapo-cancel">
            <i class="fa-solid fa-xmark"></i><span>Đóng</span>
          </button>
        </div>
      </div>`;

    openModal(`Chi tiết Phiếu Xuất: ${mapxSafe}`, html, 'max-w-4xl');
  } catch (error) {
    // apiRequest đã hiển thị lỗi.
  }
}

/** Xóa phiếu; Stored Procedure xóa cần hoàn trả tồn kho trong transaction. */
function handleDeleteIssue(mapx) {
  showConfirm({
    title: `Xác nhận xóa phiếu xuất ${mapx}?`,
    message: `Bạn có chắc chắn muốn xóa phiếu xuất <strong>${issueEscape(mapx)}</strong>? Hệ thống sẽ xóa chi tiết và hoàn trả số lượng vật tư vào kho. Bạn có thể dùng nút Hoàn tác ngay sau khi xóa.`,
    confirmText: 'Đồng ý xóa',
    confirmClass: 'btn-sapo-delete',
    onConfirm: async () => {
      try {
        await apiRequest(`/issues/${encodeURIComponent(mapx)}`, 'DELETE');
        closeModal();
        showToast('success', `Đã xóa phiếu xuất ${mapx} và hoàn trả tồn kho.`);
        setTimeout(() => window.location.reload(), 900);
      } catch (error) {
        // apiRequest đã hiển thị Toast lỗi.
      }
    }
  });
}


/** Hoàn tác thao tác lập/xóa phiếu xuất gần nhất trong phiên hiện tại. */
async function undoIssueAction() {
  const button = document.getElementById('btnUndoIssue');
  if (button?.disabled) return;
  showConfirm({
    title: 'Hoàn tác phiếu xuất?',
    message: 'Hệ thống sẽ đảo ngược thao tác lập, sửa hoặc xóa phiếu xuất gần nhất và cập nhật tồn kho tương ứng.',
    confirmText: 'Hoàn tác', confirmClass: 'btn-sapo-undo',
    onConfirm: async () => {
      try {
        const result = await apiRequest('/issues/undo', 'POST');
        showToast('success', result.message || 'Đã hoàn tác phiếu xuất.');
        setTimeout(() => window.location.reload(), 700);
      } catch (error) { showToast('error', error.message || 'Không thể hoàn tác phiếu xuất.'); }
    }
  });
}
