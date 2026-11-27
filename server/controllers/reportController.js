// Controller cho các báo cáo 2.1 đến 2.7.
const reportService = require('../services/reportService');

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function validateDateRange(req, res) {
  const { fromDate, toDate } = req.query;
  if (!isValidIsoDate(fromDate) || !isValidIsoDate(toDate)) {
    res.status(400).json({ success: false, message: 'Vui lòng chọn ngày bắt đầu và ngày kết thúc hợp lệ.' });
    return null;
  }
  if (fromDate > toDate) {
    res.status(400).json({ success: false, message: 'Ngày bắt đầu không được lớn hơn ngày kết thúc.' });
    return null;
  }
  return { fromDate, toDate };
}

exports.index = (req, res) => {
  res.render('reports/index', { title: 'Hệ thống Báo biểu & Thống kê' });
};

exports.getEmployeeListReport = async (req, res, next) => {
  try { res.json({ success: true, data: await reportService.getEmployeeListReport() }); }
  catch (err) { next(err); }
};

exports.getMaterialListReport = async (req, res, next) => {
  try { res.json({ success: true, data: await reportService.getMaterialListReport() }); }
  catch (err) { next(err); }
};

exports.getPendingOrdersReport = async (req, res, next) => {
  try { res.json({ success: true, data: await reportService.getPendingOrdersReport() }); }
  catch (err) { next(err); }
};

// 2.4: Chi tiết từng dòng vật tư của phiếu nhập và phiếu xuất.
exports.getDetailInOutReport = async (req, res, next) => {
  const range = validateDateRange(req, res);
  if (!range) return;
  try {
    const data = await reportService.getDetailInOutReport(range.fromDate, range.toDate);
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// 2.5: Thống kê phiếu nhập theo 12 tháng.
exports.getReceiptStatsByYearReport = async (req, res, next) => {
  const rawYear = req.query.year || req.query.nam || String(new Date().getFullYear());
  const year = Number(rawYear);
  if (!Number.isInteger(year) || year < 1753 || year > 9998) {
    return res.status(400).json({ success: false, message: 'Năm thống kê phải là số nguyên hợp lệ từ 1753 đến 9998.' });
  }
  try {
    const data = await reportService.getReceiptStatsByYearReport(year);
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// 2.6: Thống kê phiếu xuất theo 12 tháng.
exports.getIssueStatsByYearReport = async (req, res, next) => {
  const rawYear = req.query.year || req.query.nam || String(new Date().getFullYear());
  const year = Number(rawYear);
  if (!Number.isInteger(year) || year < 1753 || year > 9998) {
    return res.status(400).json({ success: false, message: 'Năm thống kê phải là số nguyên hợp lệ từ 1753 đến 9998.' });
  }
  try {
    const data = await reportService.getIssueStatsByYearReport(year);
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// 2.7: Tổng tiền nhập/xuất theo từng ngày và tỷ lệ trong toàn kỳ.
exports.getSummaryInOutReport = async (req, res, next) => {
  const range = validateDateRange(req, res);
  if (!range) return;
  try {
    const data = await reportService.getSummaryInOutReport(range.fromDate, range.toDate);
    res.json({ success: true, data });
  } catch (err) { next(err); }
};

// Xem trước bản in riêng
exports.preview = async (req, res, next) => {
    try {
        const { type, fromDate, toDate } = req.query;
        const year = Number(req.query.year || req.query.nam);

        const configs = {
            employees: {
                title: 'DANH SÁCH NHÂN VIÊN',
                subtitle: 'Báo cáo 2.1'
            },
            materials: {
                title: 'DANH MỤC VẬT TƯ',
                subtitle: 'Báo cáo 2.2'
            },
            'pending-orders': {
                title: 'ĐƠN ĐẶT HÀNG CHƯA HOÀN TẤT',
                subtitle: 'Báo cáo 2.3'
            },
            'detail-in-out': {
                title: 'BẢNG KÊ CHI TIẾT NHẬP / XUẤT',
                subtitle: 'Báo cáo 2.4'
            },
            receipt: {
                title: 'THỐNG KÊ PHIẾU NHẬP THEO THÁNG',
                subtitle: 'Báo cáo 2.5'
            },
            issue: {
                title: 'THỐNG KÊ PHIẾU XUẤT THEO THÁNG',
                subtitle: 'Báo cáo 2.6'
            },
            'summary-in-out': {
                title: 'BẢNG TỔNG HỢP NHẬP XUẤT',
                subtitle: 'Báo cáo 2.7'
            }
        };

        if (!configs[type]) {
            return res.status(400).send('Loại báo cáo không hợp lệ.');
        }

        let data = [];
        let period = '';

        switch (type) {
            case 'employees':
                data = await reportService.getEmployeeListReport();
                break;

            case 'materials':
                data = await reportService.getMaterialListReport();
                break;

            case 'pending-orders':
                data = await reportService.getPendingOrdersReport();
                break;

            case 'detail-in-out':
            case 'summary-in-out':
                if (
                    !/^\d{4}-\d{2}-\d{2}$/.test(fromDate || '') ||
                    !/^\d{4}-\d{2}-\d{2}$/.test(toDate || '') ||
                    fromDate > toDate
                ) {
                    return res.status(400).send('Khoảng ngày không hợp lệ.');
                }

                data = type === 'detail-in-out'
                    ? await reportService.getDetailInOutReport(fromDate, toDate)
                    : await reportService.getSummaryInOutReport(fromDate, toDate);

                period = `Từ ngày ${fromDate.split('-').reverse().join('/')} đến ngày ${toDate.split('-').reverse().join('/')}`;
                break;

            case 'receipt':
            case 'issue':
                if (!Number.isInteger(year) || year < 2000 || year > 2100) {
                    return res.status(400).send('Năm báo cáo không hợp lệ.');
                }

                data = type === 'receipt'
                    ? await reportService.getReceiptStatsByYearReport(year)
                    : await reportService.getIssueStatsByYearReport(year);

                period = `Năm ${year}`;
                break;
        }

        res.render('reports/preview', {
            title: configs[type].title,
            reportType: type,
            reportTitle: configs[type].title,
            reportSubtitle: configs[type].subtitle,
            period,
            data: data || [],
            generatedAt: new Date(),
            layout: false
        });

    } catch (err) {
        next(err);
    }
};
