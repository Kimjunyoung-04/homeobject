// =====================================================================
// 1. 사용자 관리: 회원가입, ID 중복 체크, 로그인/로그아웃, 정보 수정, 탈퇴
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError, hashPassword, verifyPassword, makeInviteCode, requireLogin } = require('../lib/util');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// 로그인 성공 시 세션에 저장
async function startSession(req, user) {
  const [houses] = await pool.query(
    'SELECT household_id FROM household_members WHERE user_id = ? ORDER BY joined_at LIMIT 1',
    [user.user_id]
  );
  req.session.userId = user.user_id;
  req.session.role = user.role;
  req.session.householdId = houses.length ? houses[0].household_id : null;
  // 로그인할 때마다 오늘 알림을 새로 만든다
  await pool.query('CALL sp_generate_notifications()');
}

// 1.1 ID 중복 체크
router.post('/check-id', wrap(async (req, res) => {
  const loginId = String(req.body.loginId || '').trim();
  if (!EMAIL_RE.test(loginId)) throw httpError(400, '이메일 형식으로 입력해 주세요.');
  const [rows] = await pool.query('SELECT 1 FROM users WHERE login_id = ?', [loginId]);
  res.json({ available: rows.length === 0 });
}));

// 1.1 회원가입 (가입하면 '내 집'이 자동으로 하나 만들어짐) - 트랜잭션
router.post('/signup', wrap(async (req, res) => {
  const { loginId, password, name, nickname, phone } = req.body;
  if (!EMAIL_RE.test(loginId || '')) throw httpError(400, '이메일 형식으로 입력해 주세요.');
  if (!password || password.length < 6) throw httpError(400, '비밀번호는 6자 이상이어야 합니다.');
  if (!name || !nickname) throw httpError(400, '이름과 닉네임을 입력해 주세요.');

  const hash = await hashPassword(password);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [dup] = await conn.query('SELECT 1 FROM users WHERE login_id = ?', [loginId]);
    if (dup.length) throw httpError(409, '이미 사용 중인 ID입니다.');

    const [u] = await conn.query(
      'INSERT INTO users (login_id, password_hash, name, nickname, phone) VALUES (?, ?, ?, ?, ?)',
      [loginId.trim(), hash, name.trim(), nickname.trim(), phone || null]
    );
    const userId = u.insertId;

    // 초대 코드가 겹치면 다시 생성
    let householdId;
    for (let i = 0; i < 5 && !householdId; i++) {
      try {
        const [h] = await conn.query(
          'INSERT INTO households (name, invite_code, owner_id) VALUES (?, ?, ?)',
          [`${nickname.trim()}네 집`, makeInviteCode(), userId]
        );
        householdId = h.insertId;
      } catch (e) {
        if (e.code !== 'ER_DUP_ENTRY') throw e;
      }
    }
    await conn.query(
      "INSERT INTO household_members (household_id, user_id, member_role) VALUES (?, ?, 'OWNER')",
      [householdId, userId]
    );
    await conn.commit();

    await startSession(req, { user_id: userId, role: 'USER' });
    res.status(201).json({ message: '회원가입 완료' });
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}));

// 1.2 로그인
router.post('/login', wrap(async (req, res) => {
  const { loginId, password } = req.body;
  const [rows] = await pool.query('SELECT * FROM users WHERE login_id = ?', [String(loginId || '').trim()]);
  if (!rows.length || !(await verifyPassword(password || '', rows[0].password_hash))) {
    throw httpError(401, 'ID 또는 비밀번호가 올바르지 않습니다.');
  }
  await startSession(req, rows[0]);
  res.json({ message: '로그인 성공', role: rows[0].role });
}));

// 1.2 로그아웃
router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ message: '로그아웃 되었습니다.' }));
});

// 내 정보 + 현재 집 + 참여 중인 집 목록
router.get('/me', requireLogin, wrap(async (req, res) => {
  const [[user]] = await pool.query(
    'SELECT user_id, login_id, name, nickname, phone, alert_days, role, created_at FROM users WHERE user_id = ?',
    [req.session.userId]
  );
  if (!user) {
    req.session.destroy(() => {});
    throw httpError(401, '로그인이 필요합니다.');
  }
  const [households] = await pool.query(
    `SELECT h.household_id, h.name, h.invite_code, hm.member_role,
            (SELECT COUNT(*) FROM household_members x WHERE x.household_id = h.household_id) AS member_count
     FROM household_members hm JOIN households h ON h.household_id = hm.household_id
     WHERE hm.user_id = ? ORDER BY hm.joined_at`,
    [req.session.userId]
  );
  const current = households.find((h) => h.household_id === req.session.householdId) || null;
  res.json({ user, households, current });
}));

// 1.4 회원 정보 수정
router.put('/me', requireLogin, wrap(async (req, res) => {
  const { name, nickname, phone, alertDays } = req.body;
  const days = Number(alertDays);
  if (!name || !nickname) throw httpError(400, '이름과 닉네임을 입력해 주세요.');
  if (!Number.isInteger(days) || days < 0 || days > 30) throw httpError(400, '알림 기준일은 0~30일 사이로 입력해 주세요.');
  await pool.query(
    'UPDATE users SET name = ?, nickname = ?, phone = ?, alert_days = ? WHERE user_id = ?',
    [name, nickname, phone || null, days, req.session.userId]
  );
  res.json({ message: '저장되었습니다.' });
}));

// 1.4 비밀번호 변경
router.put('/me/password', requireLogin, wrap(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!newPassword || newPassword.length < 6) throw httpError(400, '새 비밀번호는 6자 이상이어야 합니다.');
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE user_id = ?', [req.session.userId]);
  if (!(await verifyPassword(currentPassword || '', u.password_hash))) throw httpError(400, '현재 비밀번호가 올바르지 않습니다.');
  await pool.query('UPDATE users SET password_hash = ? WHERE user_id = ?', [await hashPassword(newPassword), req.session.userId]);
  res.json({ message: '비밀번호가 변경되었습니다.' });
}));

// 1.4 회원 탈퇴 (내가 만든 집과 그 안의 물건도 함께 삭제됨 - ON DELETE CASCADE)
router.delete('/me', requireLogin, wrap(async (req, res) => {
  const [[u]] = await pool.query('SELECT password_hash FROM users WHERE user_id = ?', [req.session.userId]);
  if (!(await verifyPassword(req.body.password || '', u.password_hash))) throw httpError(400, '비밀번호가 올바르지 않습니다.');
  await pool.query('DELETE FROM users WHERE user_id = ?', [req.session.userId]);
  req.session.destroy(() => res.json({ message: '탈퇴되었습니다.' }));
}));

module.exports = router;
