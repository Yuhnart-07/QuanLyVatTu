/**
 * ====================================================================================
 * DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
 * CLIENT-SIDE JAVASCRIPT: FORM ĐỔI MẬT MÃ CÁ NHÂN (frmDoiPass) & HỘP ĐEN MINH BẠCH
 * Phong cách thiết kế: Sapo SaaS ERP
 * ====================================================================================
 */

/**
 * Bật / tắt ẩn hiện mật khẩu (Icon con mắt)
 * Chuẩn UX:
 * - Khi mật khẩu hiển thị rõ (text) -> Hiện icon con mắt mở (fa-eye) màu xanh
 * - Khi mật khẩu bị ẩn (password)  -> Hiện icon con mắt gạch chéo (fa-eye-slash)
 * @param {string} inputId 
 * @param {string} iconId 
 */
function togglePasswordVisibility(inputId, iconId) {
  const input = document.getElementById(inputId);
  const icon = document.getElementById(iconId);
  if (!input || !icon) return;

  if (input.type === 'password') {
    // Chuyển sang hiện mật khẩu -> Hiển thị con mắt mở màu xanh như Hình 1
    input.type = 'text';
    icon.classList.remove('fa-eye-slash');
    icon.classList.add('fa-eye', 'text-[#0088ff]');
  } else {
    // Chuyển về ẩn mật khẩu -> Hiển thị con mắt gạch chéo
    input.type = 'password';
    icon.classList.remove('fa-eye', 'text-[#0088ff]');
    icon.classList.add('fa-eye-slash');
  }
}

/**
 * Kiểm tra và hiển thị thanh đo độ mạnh của mật khẩu mới
 * @param {string} password 
 */
function checkPasswordStrength(password) {
  const bar = document.getElementById('strengthBar');
  const text = document.getElementById('strengthText');
  if (!bar || !text) return;

  if (!password || password.length === 0) {
    bar.style.width = '0%';
    bar.className = 'h-1.5 rounded-full transition-all duration-300 w-0 bg-slate-200';
    text.innerText = 'Chưa nhập';
    text.className = 'font-medium text-slate-400';
    return;
  }

  if (password.length < 6) {
    bar.style.width = '25%';
    bar.className = 'h-1.5 rounded-full transition-all duration-300 bg-rose-500';
    text.innerText = 'Quá ngắn (< 6 ký tự)';
    text.className = 'font-medium text-rose-500';
    return;
  }

  // Đánh giá độ mạnh
  let score = 0;
  if (password.length >= 8) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password)) score++;

  if (score <= 1) {
    bar.style.width = '50%';
    bar.className = 'h-1.5 rounded-full transition-all duration-300 bg-amber-500';
    text.innerText = 'Trung bình';
    text.className = 'font-medium text-amber-500';
  } else if (score === 2 || score === 3) {
    bar.style.width = '75%';
    bar.className = 'h-1.5 rounded-full transition-all duration-300 bg-blue-500';
    text.innerText = 'Khá mạnh';
    text.className = 'font-medium text-blue-500';
  } else {
    bar.style.width = '100%';
    bar.className = 'h-1.5 rounded-full transition-all duration-300 bg-emerald-500';
    text.innerText = 'Rất an toàn';
    text.className = 'font-medium text-emerald-600';
  }
}

/**
 * Xử lý sự kiện Submit Form Đổi Mật Mã Cá Nhân
 * @param {Event} e 
 */
function handleChangePassword(e) {
  e.preventDefault();

  const oldPasswordInput = document.getElementById('oldPassword');
  const newPasswordInput = document.getElementById('newPassword');
  const confirmPasswordInput = document.getElementById('confirmPassword');

  const oldPassword = oldPasswordInput.value.trim();
  const newPassword = newPasswordInput.value.trim();
  const confirmPassword = confirmPasswordInput.value.trim();

  // 1. Validation Lớp 1 (Phía Client - Tối ưu UX)
  if (!oldPassword) {
    showToast('error', 'Vui lòng nhập mật mã hiện tại của bạn.');
    oldPasswordInput.focus();
    return;
  }

  if (!newPassword) {
    showToast('error', 'Vui lòng nhập mật mã mới.');
    newPasswordInput.focus();
    return;
  }

  if (newPassword.length < 6) {
    showToast('error', 'Mật mã mới phải có độ dài tối thiểu từ 6 ký tự trở lên.');
    newPasswordInput.focus();
    return;
  }

  if (newPassword !== confirmPassword) {
    showToast('error', 'Mật mã xác nhận không trùng khớp với mật mã mới.');
    confirmPasswordInput.focus();
    return;
  }

  // 2. Hiển thị hộp thoại xác nhận người dùng có chắc chắn muốn đổi mật khẩu không
  showConfirm({
    title: 'Xác nhận đổi mật mã',
    message: 'Bạn có chắc chắn muốn đổi mật khẩu tài khoản cá nhân này không?',
    confirmText: 'Đồng ý',
    confirmClass: 'btn-sapo-primary',
    onConfirm: async () => {
      await executeChangePassword(oldPassword, newPassword, confirmPassword);
    }
  });
}

/**
 * Thực thi gửi API đổi mật mã sau khi đã xác nhận
 */
async function executeChangePassword(oldPassword, newPassword, confirmPassword) {
  const oldPasswordInput = document.getElementById('oldPassword');
  const newPasswordInput = document.getElementById('newPassword');
  const confirmPasswordInput = document.getElementById('confirmPassword');
  const submitBtn = document.getElementById('submitBtn');

  // Chuyển nút bấm sang trạng thái loading
  const originalBtnHtml = submitBtn.innerHTML;
  submitBtn.disabled = true;
  submitBtn.innerHTML = `
    <i class="fa-solid fa-spinner fa-spin mr-1.5"></i>
    <span>Đang xử lý...</span>
  `;

  try {
    const res = await fetch('/auth/change-password', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        oldPassword,
        newPassword,
        confirmPassword
      })
    });

    const data = await res.json();

    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Đổi mật mã thất bại. Vui lòng thử lại.');
    }

    // 3. Xử lý thành công
    showToast('success', data.message || 'Đổi mật mã thành công!');

    // Reset các ô nhập mật khẩu về password và icon mắt gạch chéo
    oldPasswordInput.value = '';
    newPasswordInput.value = '';
    confirmPasswordInput.value = '';
    oldPasswordInput.type = 'password';
    newPasswordInput.type = 'password';
    confirmPasswordInput.type = 'password';
    ['toggleOldEye', 'toggleNewEye', 'toggleConfirmEye'].forEach(id => {
      const ic = document.getElementById(id);
      if (ic) {
        ic.classList.remove('fa-eye', 'text-[#0088ff]');
        ic.classList.add('fa-eye-slash');
      }
    });
    checkPasswordStrength('');

    // Kiểm tra xem có đang ở chế độ cưỡng chế đổi mật khẩu (forced) không
    const urlParams = new URLSearchParams(window.location.search);
    const isForced = urlParams.get('forced') === 'true';

    if (isForced) {
      // Nếu vừa mở khóa sau khi Admin reset -> Chuyển hướng về trang làm việc chính sau 1.2s
      showToast('info', 'Hệ thống đã mở khóa toàn diện. Đang chuyển về trang làm việc...', 3000);
      setTimeout(() => {
        window.location.href = '/employees';
      }, 1200);
    } else {
      // Cập nhật lại danh sách Nhật ký biến động mật khẩu sau 800ms
      setTimeout(() => {
        window.location.reload();
      }, 800);
    }

  } catch (err) {
    showToast('error', err.message || 'Đã có lỗi xảy ra khi đổi mật mã.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = originalBtnHtml;
  }
}
