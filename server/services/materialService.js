// =======================================================
// server/services/materialService.js
// Nghiệp vụ Danh mục Vật tư & Cơ chế Phục hồi (Undo) 1 bước
// Tham chiếu: Rule.md mục 8 & De.md Mục II.1.2, PhanTichNghiepVu.md UC02
// =======================================================

const materialRepository = require('../repositories/materialRepository');

const documents = [
  { constraint: 'FK_CTDDH_Vattu', label: 'đơn đặt hàng' },
  { constraint: 'FK_CTPN_Vattu', label: 'phiếu nhập' },
  { constraint: 'FK_CTPX_Vattu', label: 'phiếu xuất' }
];
const lockReasons = new Map([[null, 0]]);
for (let mask = 1; mask < 8; mask++) {
  const labels = documents.filter((_, index) => mask & (1 << index)).map(doc => doc.label);
  lockReasons.set(`Không thể xóa do đã phát sinh trong ${labels.join(', ')}`, mask);
}

function readLockFlags(reason) {
  const mask = lockReasons.get(reason);
  if (mask === undefined) throw new Error('Lý do khóa xóa vật tư không hợp lệ.');
  return {
    DA_PHAT_SINH_GIAO_DICH: Number(mask !== 0),
    CO_CTDDH: mask & 1,
    CO_CTPN: (mask >> 1) & 1,
    CO_CTPX: (mask >> 2) & 1
  };
}

function asMaterialDetail({ MAVT, TENVT, DVT, Soluongton, LY_DO_KHOA_XOA }) {
  const { DA_PHAT_SINH_GIAO_DICH } = readLockFlags(LY_DO_KHOA_XOA);
  return { MAVT, TENVT, DVT, Soluongton, DA_PHAT_SINH_GIAO_DICH };
}

function getDuplicateConstraint(error) {
  const number = error.number ?? error.originalError?.number ?? error.originalError?.info?.number;
  const message = error.originalError?.info?.message ?? error.message ?? '';

  if (number === 2627) {
    return /^Violation of (?:PRIMARY KEY|UNIQUE KEY) constraint '([^']+)'\. Cannot insert duplicate key in object 'dbo\.Vattu'\./i.exec(message)?.[1];
  }
  if (number === 2601) {
    return /^Cannot insert duplicate key row in object 'dbo\.Vattu' with unique index '([^']+)'\./i.exec(message)?.[1];
  }
}

async function writeMaterial(operation, mavt, data, tx) {
  const creating = operation === 'create';
  try {
    return creating
      ? await materialRepository.create(data)
      : await materialRepository.update(mavt, data, tx);
  } catch (error) {
    const constraint = getDuplicateConstraint(error);
    let duplicateCode = creating && constraint === 'PK_Vattu';
    if (!duplicateCode && constraint !== 'UQ_Vattu_TenVT') throw error;

    if (creating && !duplicateCode) {
      // Ưu tiên mã khi cả hai giá trị đã có. Chỉ tra cứu khi ghi bị từ chối.
      try {
        duplicateCode = Boolean(await materialRepository.getById(mavt));
      } catch {
        throw error;
      }
    }

    const businessError = new Error(duplicateCode
      ? 'Mã vật tư đã tồn tại trong hệ thống.'
      : 'Tên vật tư đã tồn tại trong hệ thống.', { cause: error });
    businessError.status = 400;
    businessError.code = 'BUSINESS_RULE_VIOLATION';
    throw businessError;
  }
}

exports.getAllMaterials = async () => {
  const materials = await materialRepository.getAll();
  return materials.map(({ LY_DO_KHOA_XOA, ...material }) => ({
    ...material,
    ...readLockFlags(LY_DO_KHOA_XOA),
    LY_DO_KHOA_XOA
  }));
};

exports.getMaterialById = async (mavt) => {
  const basic = await materialRepository.getById(mavt);
  const material = basic && (await materialRepository.getAll()).find(row => row.MAVT === basic.MAVT);
  if (!material) {
    const error = new Error('Không tìm thấy vật tư.');
    error.status = 404;
    throw error;
  }
  return asMaterialDetail(material);
};

exports.createMaterial = async (data, session = null) => {
  const result = await writeMaterial('create', data.mavt, data);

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
  const { oldData, result } = await materialRepository.withTransaction(async tx => {
    const oldData = await materialRepository.getById(mavt, tx);
    if (!oldData) {
      const error = new Error('Không tìm thấy vật tư cần cập nhật.');
      error.status = 404;
      throw error;
    }
    await writeMaterial('update', mavt, data, tx);
    const updated = (await materialRepository.getAll(tx)).find(row => row.MAVT === oldData.MAVT);
    if (!updated) throw new Error('Không đọc được vật tư sau khi cập nhật.');
    return { oldData, result: asMaterialDetail(updated) };
  });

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

async function deleteMaterial(mavt, saveUndoData) {
  let oldData;
  try {
    await materialRepository.withTransaction(async tx => {
      if (saveUndoData) {
        oldData = await materialRepository.getById(mavt, tx);
        if (!oldData) {
          const error = new Error('Không tìm thấy vật tư cần xóa.');
          error.status = 404;
          throw error;
        }
      }
      await materialRepository.delete(mavt, tx);
    });
  } catch (error) {
    const number = error.number ?? error.originalError?.number ?? error.originalError?.info?.number;
    const message = error.originalError?.info?.message ?? error.message ?? '';
    const blockedBy = number === 547 && documents.find(({ constraint }) =>
      message.includes(`"${constraint}"`) || message.includes(`'${constraint}'`));
    if (!blockedBy) throw error;

    let reasons = [blockedBy.label];
    try {
      const material = oldData || await materialRepository.getById(mavt);
      const listed = material && (await materialRepository.getAll()).find(row => row.MAVT === material.MAVT);
      if (listed) {
        const { CO_CTDDH, CO_CTPN, CO_CTPX } = readLockFlags(listed.LY_DO_KHOA_XOA);
        const flags = [CO_CTDDH, CO_CTPN, CO_CTPX];
        reasons = documents.filter((doc, index) => doc === blockedBy || flags[index]).map(doc => doc.label);
      }
    } catch {
      // Vẫn báo loại chứng từ đã được khóa ngoại xác nhận nếu không đọc lại được.
    }
    const businessError = new Error(
      `Không thể xóa vật tư này vì đã phát sinh trong chi tiết ${reasons.join(', ')}.`, { cause: error }
    );
    businessError.status = 400;
    businessError.code = 'BUSINESS_RULE_VIOLATION';
    throw businessError;
  }
  return oldData;
}

exports.deleteMaterial = async (mavt, session = null) => {
  const oldData = await deleteMaterial(mavt, true);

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
      await deleteMaterial(lastAction.data.mavt, false);
      undoResult = {
        action: 'CREATE',
        message: `Đã hoàn tác: Xóa vật tư vừa thêm, mã ${lastAction.data.mavt}.`
      };
      break;

    case 'UPDATE':
      // Hoàn tác thao tác Cập nhật -> Ghi đè lại dữ liệu cũ
      await materialRepository.withTransaction(tx => writeMaterial('update', lastAction.data.mavt, lastAction.data, tx));
      undoResult = {
        action: 'UPDATE',
        message: `Đã hoàn tác: Khôi phục thông tin vật tư ${lastAction.data.tenvt}, mã ${lastAction.data.mavt}.`,
        data: lastAction.data
      };
      break;

    case 'DELETE':
      // Hoàn tác thao tác Xóa -> Tạo lại vật tư đã bị xóa
      await writeMaterial('create', lastAction.data.mavt, lastAction.data);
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
