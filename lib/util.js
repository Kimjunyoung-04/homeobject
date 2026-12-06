// =====================================================================
// 공통 유틸: 비동기 에러 처리, 비밀번호 해시, 로그인 확인 미들웨어
// =====================================================================
const crypto = require('crypto');

// async 라우터에서 에러가 나면 Express 에러 처리기로 넘김
const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// 원하는 HTTP 상태코드와 메시지로 에러 만들기
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

// 비밀번호 해시: Node.js 기본 내장 scrypt 사용 (salt:hash 형태로 저장)
function hashPassword(password) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16).toString('hex');
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) return reject(err);
      resolve(`${salt}:${key.toString('hex')}`);
    });
  });
}

function verifyPassword(password, stored) {
  return new Promise((resolve, reject) => {
    const [salt, hash] = String(stored).split(':');
    if (!salt || !hash) return resolve(false);
    crypto.scrypt(password, salt, 64, (err, key) => {
      if (err) return reject(err);
      const a = Buffer.from(hash, 'hex');
      resolve(a.length === key.length && crypto.timingSafeEqual(a, key));
    });
  });
}

// 6자리 초대 코드 (헷갈리는 0/O, 1/I 제외)
function makeInviteCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += chars[crypto.randomInt(chars.length)];
  return code;
}

// 로그인한 사용자만 통과
function requireLogin(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ message: '로그인이 필요합니다.' });
  next();
}

// 관리자만 통과
function requireAdmin(req, res, next) {
  if (req.session.role !== 'ADMIN') return res.status(403).json({ message: '관리자 권한이 필요합니다.' });
  next();
}

module.exports = { wrap, httpError, hashPassword, verifyPassword, makeInviteCode, requireLogin, requireAdmin };
