(() => {
  const body = document.getElementById('backupListBody');
  const message = document.getElementById('backupMessage');
  const backupButton = document.getElementById('btnBackup');
  const restoreButton = document.getElementById('btnRestore');
  const refreshButton = document.getElementById('btnRefresh');

  if (!body || !backupButton || !restoreButton) return;

  function showMessage(text, success) {
    message.textContent = text;
    message.className = `rounded-lg px-4 py-3 text-sm ${success
      ? 'bg-green-50 text-green-800 border border-green-200'
      : 'bg-red-50 text-red-800 border border-red-200'}`;
    message.classList.remove('hidden');
  }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, ch => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    })[ch]);
  }
  function selectedFile() {
    return document.querySelector('input[name="selectedBackup"]:checked')?.value || '';
  }


  backupButton.addEventListener('click', async () => {
    if (!confirm('Tạo một bản sao lưu mới cho cơ sở dữ liệu QLVT?')) return;
    backupButton.disabled = true;
    try {
      const response = await fetch('/admin/backup', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}'
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Sao lưu thất bại.');
      showMessage(`${data.message} File: ${data.backup.fileName}`, true);
      window.location.reload();
    } catch (error) { showMessage(error.message, false); }
    finally { backupButton.disabled = false; }
  });

  restoreButton.addEventListener('click', async () => {
    const fileName = selectedFile();
    if (!fileName) return showMessage('Vui lòng chọn một bản backup trước.', false);
    const accepted = confirm(
      `CẢNH BÁO: Phục hồi từ "${fileName}" sẽ GHI ĐÈ dữ liệu QLVT hiện tại.\n` +
      'Các kết nối đang mở sẽ bị ngắt. Bạn chắc chắn muốn tiếp tục?'
    );
    if (!accepted) return;
    const secondConfirm = prompt('Để xác nhận, hãy nhập chính xác: RESTORE');
    if (secondConfirm !== 'RESTORE') return showMessage('Đã hủy thao tác phục hồi.', false);

    restoreButton.disabled = true;
    try {
      const response = await fetch('/admin/restore', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fileName })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Phục hồi thất bại.');
      showMessage(data.message, true);
      setTimeout(() => window.location.reload(), 1200);
    } catch (error) { showMessage(error.message, false); }
    finally { restoreButton.disabled = false; }
  });

  refreshButton?.addEventListener('click', () => window.location.reload());
})();
