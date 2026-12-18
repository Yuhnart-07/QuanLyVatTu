// =======================================================
// server/services/materialService.js
// Nghiệp vụ Danh mục Vật tư & Cơ chế Phục hồi (Undo) 1 bước
// Tham chiếu: Rule.md mục 8 & De.md Mục II.1.2, PhanTichNghiepVu.md UC02
// =======================================================

const materialRepository = require('../repositories/materialRepository');

exports.getAllMaterials = async () => {
  return await materialRepository.getAll();
};

exports.getMaterialById = async (mavt) => {
  const material = await materialRepository.getById(mavt);
  if (!material) {
    const error = new Error('Không tìm thấy vật tư.');
    error.status = 404;
    throw error;
  }
  return material;
};

exports.createMaterial = async (data, session = null) => {
  const result = await materialRepository.create(data);

  // Lưu vết phục hồi (Undo) 1 bước gần nhất vào phiên làm việc
  if (session) {
    const cleanMavt = data.mavt ? data.mavt.trim().toUpperCase() : '';
    session.materialUndoAction = {
      action: 'CREATE',
      description: `Thêm vật tư ${data.tenvt}, mã ${cleanMavt}`,
      data: { mavt: cleanMavt }
    };
  }

  return result;
};

exports.updateMaterial = async (mavt, data, session = null) => {
  // Lấy dữ liệu hiện tại trước khi cập nhật để lưu vết Undo
  const oldData = await materialRepository.getById(mavt);
  if (!oldData) {
    const error = new Error('Không tìm thấy vật tư cần cập nhật.');
    error.status = 404;
    throw error;
  }

  const result = await materialRepository.update(mavt, data);

  // Lưu vết phục hồi (Undo) 1 bước gần nhất vào phiên làm việc
  if (session) {
    const cleanMavt = mavt ? mavt.trim().toUpperCase() : '';
    session.materialUndoAction = {
      action: 'UPDATE',
      description: `Cập nhật vật tư ${oldData.TENVT}, mã ${cleanMavt}`,
      data: {
        mavt: cleanMavt,
        tenvt: oldData.TENVT,
        dvt: oldData.DVT,
        soluongton: oldData.Soluongton
      }
    };
  }

  return result;
};

exports.deleteMaterial = async (mavt, session = null) => {
  // Lấy thông tin đầy đủ trước khi xóa để hỗ trợ phục hồi
  const oldData = await materialRepository.getById(mavt);
  if (!oldData) {
    const error = new Error('Không tìm thấy vật tư cần xóa.');
    error.status = 404;
    throw error;
  }

  // Thực thi xóa (nếu vướng BR11, SP sẽ ném lỗi 50001 tại đây trước khi ghi nhận Undo)
  await materialRepository.delete(mavt);

  // Lưu vết phục hồi (Undo) 1 bước gần nhất vào phiên làm việc
  if (session) {
    const cleanMavt = oldData.MAVT ? oldData.MAVT.trim().toUpperCase() : '';
    session.materialUndoAction = {
      action: 'DELETE',
      description: `Xóa vật tư ${oldData.TENVT}, mã ${cleanMavt}`,
      data: {
        mavt: cleanMavt,
        tenvt: oldData.TENVT,
        dvt: oldData.DVT,
        soluongton: oldData.Soluongton
      }
    };
  }

  return true;
};

exports.undoMaterial = async (session) => {
  if (!session || !session.materialUndoAction) {
    const error = new Error('Không có thao tác nào để phục hồi.');
    error.status = 400;
    throw error;
  }

  const lastAction = session.materialUndoAction;
  let undoResult = null;

  switch (lastAction.action) {
    case 'CREATE':
      // Hoàn tác thao tác Thêm mới -> Xóa vật tư vừa thêm
      await materialRepository.delete(lastAction.data.mavt);
      undoResult = {
        action: 'CREATE',
        message: `Đã hoàn tác: Xóa vật tư vừa thêm, mã ${lastAction.data.mavt}.`
      };
      break;

    case 'UPDATE':
      // Hoàn tác thao tác Cập nhật -> Ghi đè lại dữ liệu cũ
      await materialRepository.update(lastAction.data.mavt, lastAction.data);
      undoResult = {
        action: 'UPDATE',
        message: `Đã hoàn tác: Khôi phục thông tin vật tư ${lastAction.data.tenvt}, mã ${lastAction.data.mavt}.`,
        data: lastAction.data
      };
      break;

    case 'DELETE':
      // Hoàn tác thao tác Xóa -> Tạo lại vật tư đã bị xóa
      await materialRepository.create(lastAction.data);
      undoResult = {
        action: 'DELETE',
        message: `Đã hoàn tác: Khôi phục lại vật tư đã xóa ${lastAction.data.tenvt}, mã ${lastAction.data.mavt}.`,
        data: lastAction.data
      };
      break;

    default: {
      const error = new Error('Hành động phục hồi không hợp lệ.');
      error.status = 400;
      throw error;
    }
  }

  // Xóa trạng thái Undo khỏi session sau khi hoàn tác thành công (đúng quy tắc 1 bước)
  session.materialUndoAction = null;

  return undoResult;
};

exports.getUndoState = (session) => {
  if (session && session.materialUndoAction) {
    return {
      canUndo: true,
      lastAction: {
        action: session.materialUndoAction.action,
        description: session.materialUndoAction.description
      }
    };
  }
  return {
    canUndo: false,
    lastAction: null
  };
};
