document.addEventListener('DOMContentLoaded', () => {
  const input = document.getElementById('orderSearchInput');
  const tbody = document.getElementById('ordersTableBody');
  if (!input || !tbody) return;

  input.addEventListener('input', () => {
    const query = input.value.trim();
    const rows = Array.from(tbody.querySelectorAll('tr')).filter(row => !row.dataset.searchEmpty);
    let count = 0;
    rows.forEach(row => {
      const text = row.innerText || row.textContent || '';
      const matched = typeof window.matchSearchTerms === 'function'
        ? window.matchSearchTerms(text, query)
        : text.toLocaleLowerCase('vi').includes(query.toLocaleLowerCase('vi'));
      row.hidden = !matched;
      if (matched) count++;
    });

    let empty = tbody.querySelector('tr[data-search-empty]');
    if (!empty) {
      empty = document.createElement('tr');
      empty.dataset.searchEmpty = 'true';
      empty.innerHTML = '<td colspan="5" class="px-4 py-8 text-center text-gray-400">Không tìm thấy đơn đặt hàng phù hợp.</td>';
      tbody.appendChild(empty);
    }
    empty.hidden = !(query && count === 0);
  });
});