// ====================================================================================
// DỰ ÁN QUẢN LÝ NHẬP/XUẤT VẬT TƯ (QLVT)
// File: server/services/orderService.js
// Nghiệp vụ Đơn đặt hàng (Master-Detail) & Cơ chế Phục hồi (Undo) 1 bước
// Tham chiếu: Rule 01, 02, 03 & Rule.md mục 8 & De.md Mục II.1.3, PhanTichNghiepVu.md UC03
// ====================================================================================

const orderRepository = require('../repositories/orderRepository');

exports.getAllOrders = async () => {
  return await orderRepository.getAll();
};

exports.getOrderById = async (masoDDH) => {
  if (!masoDDH || !masoDDH.trim()) {
    const err = new Error('Mã số đơn đặt hàng không hợp lệ.');
    err.status = 400;
    throw err;
  }

  const order = await orderRepository.getById(masoDDH.trim());
  if (!order) {
    const error = new Error(`Không tìm thấy đơn đặt hàng "${masoDDH}".`);
    error.status = 404;
    throw error;
  }
  return order;
};

exports.createOrder = async ({ masoDDH, ngay, nhaCC, manv, details }, session = null) => {
  const cleanMasoDDH = masoDDH.trim().toUpperCase();
  await orderRepository.create({
    masoDDH: cleanMasoDDH,
    ngay: ngay || null,
    nhaCC: nhaCC.trim(),
    manv,
    details
  });

  // Lưu vết phục hồi (Undo) 1 bước gần nhất vào phiên làm việc
  if (session) {
    session.orderUndoAction = {
      action: 'CREATE',
      description: `Lập đơn đặt hàng ${cleanMasoDDH}`,
      data: { masoDDH: cleanMasoDDH }
    };
  }
};

function detailsChanged(previous, incoming) {
  if (incoming == null) return false;
  if (!incoming.length || incoming.length !== previous.length) return true;

  const byCode = new Map(previous.map(item => [item.mavt, item]));
  return incoming.some(item => {
    const code = item.mavt.trim().toUpperCase();
    const old = byCode.get(code);
    byCode.delete(code);
    return !old || old.soluong !== Number(item.soluong) || old.dongia !== Number(item.dongia);
  });
}

exports.updateOrder = async (masoDDH, { nhaCC, details }, session = null) => {
  const cleanMasoDDH = masoDDH.trim().toUpperCase();

  // Lấy dữ liệu đầy đủ hiện tại trước khi cập nhật để lưu vết Undo
  const oldOrder = await orderRepository.getById(cleanMasoDDH);
  if (!oldOrder) {
    const error = new Error(`Không tìm thấy đơn đặt hàng "${cleanMasoDDH}" cần cập nhật.`);
    error.status = 404;
    throw error;
  }

  const previous = oldOrder.details.map(d => ({
    mavt: d.MAVT.trim().toUpperCase(),
    soluong: Number(d.SOLUONG),
    dongia: Number(d.DONGIA)
  }));
  const replaceDetails = detailsChanged(previous, details);
  await orderRepository.update(cleanMasoDDH, {
    nhaCC: nhaCC.trim(),
    details: replaceDetails ? details : null
  });

  // Lưu vết phục hồi (Undo) 1 bước gần nhất vào phiên làm việc
  if (session) {
    session.orderUndoAction = {
      action: 'UPDATE',
      description: `Cập nhật đơn đặt hàng ${cleanMasoDDH}`,
      data: {
        masoDDH: cleanMasoDDH,
        nhaCC: oldOrder.NhaCC,
        details: replaceDetails ? previous : null
      }
    };
  }

};

function receivedOrderError() {
  const error = new Error('Không thể xóa đơn đặt hàng này vì đã phát sinh phiếu nhập kho.');
  error.status = 400;
  error.code = 'BUSINESS_RULE_VIOLATION';
  return error;
}

// Phiếu nhập có thể phát sinh sau khi đọc đơn hoặc trước khi hoàn tác tạo đơn.
async function deleteStoredOrder(masoDDH) {
  try {
    await orderRepository.delete(masoDDH);
  } catch (err) {
    if (err.number === 547 && err.message.includes('FK_PhieuNhap_DatHang')) {
      throw receivedOrderError();
    }
    throw err;
  }
}

exports.deleteOrder = async (masoDDH, session = null) => {
  if (!masoDDH || !masoDDH.trim()) {
    const err = new Error('Mã số đơn đặt hàng không hợp lệ.');
    err.status = 400;
    throw err;
  }

  const cleanMasoDDH = masoDDH.trim().toUpperCase();

  // Lấy dữ liệu đầy đủ trước khi xóa để hỗ trợ phục hồi
  const oldOrder = await orderRepository.getById(cleanMasoDDH);
  if (!oldOrder) {
    const error = new Error(`Không tìm thấy đơn đặt hàng "${cleanMasoDDH}" cần xóa.`);
    error.status = 404;
    throw error;
  }

  if (oldOrder.DA_CO_PHIEU_NHAP) throw receivedOrderError();
  await deleteStoredOrder(cleanMasoDDH);

  // Lưu vết phục hồi (Undo) 1 bước gần nhất vào phiên làm việc
  if (session) {
    session.orderUndoAction = {
      action: 'DELETE',
      description: `Xóa đơn đặt hàng ${cleanMasoDDH}`,
      data: {
        masoDDH: cleanMasoDDH,
        ngay: oldOrder.NGAY ? new Date(oldOrder.NGAY).toISOString().split('T')[0] : null,
        nhaCC: oldOrder.NhaCC,
        manv: oldOrder.MANV,
        details: (oldOrder.details || []).map(d => ({
          mavt: (d.MAVT || '').trim().toUpperCase(),
          soluong: Number(d.SOLUONG),
          dongia: Number(d.DONGIA)
        }))
      }
    };
  }

};

exports.undoOrder = async (session) => {
  if (!session || !session.orderUndoAction) {
    const error = new Error('Không có thao tác nào để phục hồi.');
    error.status = 400;
    throw error;
  }

  const lastAction = session.orderUndoAction;
  let undoResult = null;

  switch (lastAction.action) {
    case 'CREATE':
      // Hoàn tác thao tác Lập đơn mới -> Xóa đơn vừa tạo
      await deleteStoredOrder(lastAction.data.masoDDH);
      undoResult = {
        action: 'CREATE',
        message: `Đã hoàn tác: Xóa đơn đặt hàng vừa lập ${lastAction.data.masoDDH}.`
      };
      break;

    case 'UPDATE':
      // Chi tiết NULL giữ nguyên vật tư khi chỉ hoàn tác nhà cung cấp.
      await orderRepository.update(lastAction.data.masoDDH, {
        nhaCC: lastAction.data.nhaCC,
        details: lastAction.data.details
      });
      undoResult = {
        action: 'UPDATE',
        message: `Đã hoàn tác: Khôi phục lại thông tin và chi tiết đơn đặt hàng ${lastAction.data.masoDDH}.`,
        data: lastAction.data
      };
      break;

    case 'DELETE':
      // Hoàn tác thao tác Xóa -> Tạo lại đơn đặt hàng và chi tiết đã bị xóa
      await orderRepository.create({
        masoDDH: lastAction.data.masoDDH,
        ngay: lastAction.data.ngay,
        nhaCC: lastAction.data.nhaCC,
        manv: lastAction.data.manv,
        details: lastAction.data.details
      });
      undoResult = {
        action: 'DELETE',
        message: `Đã hoàn tác: Khôi phục lại đơn đặt hàng đã xóa ${lastAction.data.masoDDH}.`,
        data: lastAction.data
      };
      break;

    default: {
      const error = new Error('Hành động phục hồi không hợp lệ.');
      error.status = 400;
      throw error;
    }
  }

  // Xóa trạng thái Undo về null để chống Undo lần 2 liên tiếp
  session.orderUndoAction = null;
  return undoResult;
};

exports.getUndoState = (session) => {
  if (!session || !session.orderUndoAction) {
    return { canUndo: false, lastAction: null };
  }
  return {
    canUndo: true,
    lastAction: session.orderUndoAction
  };
};
