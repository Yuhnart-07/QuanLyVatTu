// =======================================================
// server/config/database.js
// Quản lý kết nối SQL Server động theo đúng tài khoản người dùng đăng nhập
// Tuyệt đối không dùng tài khoản sa hay 1 tài khoản cố định cho web app
// =======================================================

const { AsyncLocalStorage } = require('node:async_hooks');
const sql = require('mssql');
const env = require('./env');

const poolStorage = new AsyncLocalStorage();
const sessionPools = new Map();

let strictSessionMode = false;
let cliFallbackPool = null;

/**
 * Bật chế độ bắt buộc kết nối theo phiên người dùng (dùng cho Web Server).
 * Khi bật, getPool() tuyệt đối không kết nối bằng biến môi trường.
 */
function enableStrictSessionMode() {
  strictSessionMode = true;
}

/**
 * Tạo đối tượng cấu hình kết nối SQL Server gồm 4 thông số chính:
 * server, database, user, password (kèm port và options kết nối)
 */
function createConnectionConfig(username, password) {
  return {
    server: env.DB.SERVER,
    database: env.DB.NAME,
    user: username,
    password: password,
    port: env.DB.PORT,
    options: {
      encrypt: false, // Để false khi kết nối SQL Server local
      trustServerCertificate: true,
      enableArithAbort: true
    },
    pool: {
      max: 10,
      min: 0,
      idleTimeoutMillis: 30000
    }
  };
}

/**
 * Mở một Connection Pool mới tới SQL Server bằng đúng username và password người dùng nhập
 */
async function connectWithCredentials(username, password) {
  const userConfig = createConnectionConfig(username, password);
  const userPool = new sql.ConnectionPool(userConfig);
  await userPool.connect();
  return userPool;
}

/**
 * Lưu Connection Pool gắn với Session ID của người dùng
 */
async function setSessionPool(sessionId, newPool) {
  if (!sessionId || !newPool) return;
  const oldPool = sessionPools.get(sessionId);
  sessionPools.set(sessionId, newPool);
  if (oldPool && oldPool !== newPool) {
    try {
      await oldPool.close();
    } catch (_) {
      // Bỏ qua lỗi khi đóng pool cũ
    }
  }
}

/**
 * Lấy Connection Pool đang gắn với Session ID
 */
function getSessionPool(sessionId) {
  if (!sessionId) return null;
  const userPool = sessionPools.get(sessionId);
  if (!userPool || !userPool.connected) {
    return null;
  }
  return userPool;
}

/**
 * Đóng và gỡ Connection Pool khi đăng xuất hoặc hết phiên
 */
async function closeSessionPool(sessionId) {
  if (!sessionId) return;
  const userPool = sessionPools.get(sessionId);
  sessionPools.delete(sessionId);
  if (userPool) {
    try {
      await userPool.close();
    } catch (_) {
      // Bỏ qua lỗi khi đóng pool
    }
  }
}

/**
 * Gắn pool vào AsyncLocalStorage context cho suốt vòng đời 1 HTTP request
 */
function runWithPool(userPool, fn) {
  return poolStorage.run(userPool, fn);
}

/**
 * Lấy Connection Pool cho request hiện tại.
 * - Trong Web App: lấy đúng pool của tài khoản đang đăng nhập từ AsyncLocalStorage.
 * - Trong CLI test script (strictSessionMode = false): dùng biến môi trường CLI nếu chạy độc lập.
 */
async function getPool() {
  const scopedPool = poolStorage.getStore();
  if (scopedPool) {
    if (!scopedPool.connected) {
      const err = new Error('Kết nối cơ sở dữ liệu của phiên đăng nhập đã bị đóng. Vui lòng đăng nhập lại.');
      err.status = 401;
      throw err;
    }
    return scopedPool;
  }

  if (strictSessionMode) {
    const err = new Error('Chưa có kết nối cơ sở dữ liệu cho phiên làm việc hiện tại. Vui lòng đăng nhập.');
    err.status = 401;
    throw err;
  }

  // Chỉ dành cho các script CLI test chạy độc lập ngoài web server
  if (!cliFallbackPool) {
    const cliUser = process.env.DB_USER;
    const cliPassword = process.env.DB_PASSWORD;
    if (!cliUser || !cliPassword) {
      throw new Error('Thiếu DB_USER hoặc DB_PASSWORD để chạy script CLI.');
    }
    cliFallbackPool = await connectWithCredentials(cliUser, cliPassword);
  }
  return cliFallbackPool;
}

module.exports = {
  sql,
  getPool,
  createConnectionConfig,
  connectWithCredentials,
  setSessionPool,
  getSessionPool,
  closeSessionPool,
  runWithPool,
  enableStrictSessionMode
};
