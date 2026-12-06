// =====================================================================
// PC ↔ 휴대폰 연동
//   1) PC: POST /api/pair            → 10분짜리 일회용 토큰 + QR에 넣을 주소 발급
//   2) 폰: POST /api/pair/claim      → QR 주소의 토큰으로 같은 계정·같은 집으로 로그인
//   3) PC: GET  /api/pair/:token     → 휴대폰이 연결됐는지 확인 (QR 화면 상태 표시용)
// =====================================================================
const crypto = require('crypto');
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError, requireLogin } = require('../lib/util');

// QR 코드에 넣을 주소: .env 의 PUBLIC_URL(EC2·터널 주소)이 있으면 그걸 쓰고, 없으면 지금 접속한 주소
function publicBase(req) {
  if (process.env.PUBLIC_URL) return process.env.PUBLIC_URL.replace(/\/$/, '');
  return `${req.protocol}://${req.get('host')}`;
}

router.post('/', requireLogin, wrap(async (req, res) => {
  if (!req.session.householdId) throw httpError(400, '참여 중인 집이 없습니다.');
  const token = crypto.randomBytes(16).toString('hex');
  await pool.query('DELETE FROM pair_tokens WHERE expires_at < NOW()');
  await pool.query(
    'INSERT INTO pair_tokens (token, user_id, household_id, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))',
    [token, req.session.userId, req.session.householdId]
  );
  const base = publicBase(req);
  const host = new URL(base).hostname;
  res.json({
    token,
    url: `${base}/pair.html?t=${token}`,
    expiresInSec: 600,
    // localhost 주소는 휴대폰에서 열 수 없으므로 화면에 안내를 띄움
    reachable: !['localhost', '127.0.0.1', '::1'].includes(host),
    secure: base.startsWith('https://'),
  });
}));

router.get('/:token', requireLogin, wrap(async (req, res) => {
  const [[t]] = await pool.query('SELECT used_at, expires_at < NOW() AS expired FROM pair_tokens WHERE token = ? AND user_id = ?',
    [req.params.token, req.session.userId]);
  if (!t) throw httpError(404, '토큰을 찾을 수 없습니다.');
  res.json({ connected: !!t.used_at, expired: !!t.expired });
}));

// 휴대폰에서 QR 주소로 들어오면 호출 (로그인 필요 없음, 토큰으로 인증)
router.post('/claim', wrap(async (req, res) => {
  const token = String(req.body.token || '');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[t]] = await conn.query(
      `SELECT p.*, p.expires_at < NOW() AS expired, u.role, u.nickname FROM pair_tokens p JOIN users u ON u.user_id = p.user_id
       WHERE p.token = ? FOR UPDATE`, [token]);
    if (!t) throw httpError(404, 'QR 코드가 올바르지 않습니다. PC 화면에서 QR을 다시 띄워 주세요.');
    if (t.used_at) throw httpError(410, '이미 사용한 QR 코드입니다. PC 화면에서 새 QR을 띄워 주세요.');
    if (t.expired) throw httpError(410, 'QR 코드 유효 시간(10분)이 지났습니다. PC 화면에서 새 QR을 띄워 주세요.');
    await conn.query('UPDATE pair_tokens SET used_at = NOW() WHERE token = ?', [token]);
    await conn.commit();
    req.session.userId = t.user_id;
    req.session.role = t.role;
    req.session.householdId = t.household_id;
    res.json({ message: `${t.nickname}님 계정으로 연결되었습니다.` });
  } catch (e) {
    await conn.rollback(); throw e;
  } finally { conn.release(); }
}));

module.exports = router;
