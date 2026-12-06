// =====================================================================
// 집(가족·룸메이트) 공유: 새 집 만들기, 초대 코드로 참여, 집 전환, 구성원 보기
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError, makeInviteCode } = require('../lib/util');

async function isMember(userId, householdId) {
  const [rows] = await pool.query(
    'SELECT member_role FROM household_members WHERE user_id = ? AND household_id = ?',
    [userId, householdId]
  );
  return rows[0] || null;
}

// 새 집 만들기
router.post('/', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw httpError(400, '집 이름을 입력해 주세요.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    let householdId;
    for (let i = 0; i < 5 && !householdId; i++) {
      try {
        const [h] = await conn.query('INSERT INTO households (name, invite_code, owner_id) VALUES (?, ?, ?)',
          [name, makeInviteCode(), req.session.userId]);
        householdId = h.insertId;
      } catch (e) { if (e.code !== 'ER_DUP_ENTRY') throw e; }
    }
    await conn.query("INSERT INTO household_members (household_id, user_id, member_role) VALUES (?, ?, 'OWNER')",
      [householdId, req.session.userId]);
    await conn.commit();
    req.session.householdId = householdId;
    res.status(201).json({ householdId });
  } catch (e) {
    await conn.rollback(); throw e;
  } finally { conn.release(); }
}));

// 초대 코드로 참여
router.post('/join', wrap(async (req, res) => {
  const code = String(req.body.code || '').trim().toUpperCase();
  const [[house]] = await pool.query('SELECT household_id, name FROM households WHERE invite_code = ?', [code]);
  if (!house) throw httpError(404, '초대 코드를 찾을 수 없습니다.');
  if (await isMember(req.session.userId, house.household_id)) throw httpError(409, '이미 참여 중인 집입니다.');
  await pool.query('INSERT INTO household_members (household_id, user_id) VALUES (?, ?)', [house.household_id, req.session.userId]);
  req.session.householdId = house.household_id;
  await pool.query('CALL sp_generate_notifications()');
  res.json({ message: `'${house.name}'에 참여했습니다.` });
}));

// 현재 집 바꾸기
router.post('/switch', wrap(async (req, res) => {
  const id = Number(req.body.householdId);
  if (!(await isMember(req.session.userId, id))) throw httpError(403, '참여하지 않은 집입니다.');
  req.session.householdId = id;
  res.json({ message: '집을 변경했습니다.' });
}));

// 현재 집 구성원
router.get('/current/members', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.nickname, u.name, hm.member_role, hm.joined_at
     FROM household_members hm JOIN users u ON u.user_id = hm.user_id
     WHERE hm.household_id = ? ORDER BY hm.member_role = 'OWNER' DESC, hm.joined_at`,
    [req.session.householdId]
  );
  res.json(rows);
}));

// 현재 집 이름 변경 (집주인만)
router.put('/current', wrap(async (req, res) => {
  const m = await isMember(req.session.userId, req.session.householdId);
  if (!m || m.member_role !== 'OWNER') throw httpError(403, '집을 만든 사람만 변경할 수 있습니다.');
  const name = String(req.body.name || '').trim();
  if (!name) throw httpError(400, '집 이름을 입력해 주세요.');
  await pool.query('UPDATE households SET name = ? WHERE household_id = ?', [name, req.session.householdId]);
  res.json({ message: '변경되었습니다.' });
}));

// 현재 집 나가기 (집주인은 나갈 수 없음)
router.post('/current/leave', wrap(async (req, res) => {
  const m = await isMember(req.session.userId, req.session.householdId);
  if (!m) throw httpError(404, '참여 중인 집이 아닙니다.');
  if (m.member_role === 'OWNER') throw httpError(400, '집을 만든 사람은 나갈 수 없습니다.');
  const [[count]] = await pool.query('SELECT COUNT(*) AS n FROM household_members WHERE user_id = ?', [req.session.userId]);
  if (count.n <= 1) throw httpError(400, '마지막 남은 집은 나갈 수 없습니다.');
  await pool.query('DELETE FROM household_members WHERE household_id = ? AND user_id = ?', [req.session.householdId, req.session.userId]);
  const [[first]] = await pool.query('SELECT household_id FROM household_members WHERE user_id = ? ORDER BY joined_at LIMIT 1', [req.session.userId]);
  req.session.householdId = first.household_id;
  res.json({ message: '집에서 나왔습니다.' });
}));

module.exports = router;
