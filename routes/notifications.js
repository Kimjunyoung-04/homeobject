// =====================================================================
// 4. 알림: 홈 요약, 알림 목록, 읽음 처리
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap } = require('../lib/util');

// 홈 화면 요약 (임박/만료 개수, 종류별 개수, 임박 목록)
router.get('/summary', wrap(async (req, res) => {
  const hid = req.session.householdId;
  const [[me]] = await pool.query('SELECT alert_days, nickname FROM users WHERE user_id = ?', [req.session.userId]);

  const [[counts]] = await pool.query(
    `SELECT
       SUM(d_day < 0)                       AS expired,
       SUM(d_day BETWEEN 0 AND ?)           AS soon,
       COUNT(*)                             AS total,
       SUM(item_type = 'FOOD')              AS food,
       SUM(item_type = 'HOUSEHOLD')         AS household,
       SUM(item_type = 'MEDICINE')          AS medicine
     FROM v_item_status WHERE household_id = ? AND status = 'ACTIVE'`,
    [me.alert_days, hid]
  );
  const [[unread]] = await pool.query(
    `SELECT COUNT(*) AS n FROM notifications n JOIN items i ON i.item_id = n.item_id
     WHERE n.user_id = ? AND n.is_read = 0 AND i.household_id = ?`,
    [req.session.userId, hid]
  );
  const [urgent] = await pool.query(
    `SELECT * FROM v_item_status
     WHERE household_id = ? AND status = 'ACTIVE' AND d_day <= ?
     ORDER BY due_date, item_id LIMIT 20`,
    [hid, me.alert_days]
  );
  const [[month]] = await pool.query(
    `SELECT COALESCE(SUM(status = 'DISPOSED'), 0) AS disposed_count,
            COALESCE(SUM(IF(status = 'DISPOSED', price, 0)), 0) AS disposed_amount
     FROM items WHERE household_id = ? AND finished_date >= DATE_FORMAT(CURDATE(), '%Y-%m-01')`,
    [hid]
  );
  const toNum = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Number(v || 0)]));
  res.json({ alertDays: me.alert_days, nickname: me.nickname, counts: toNum(counts), unread: unread.n, urgent, month: toNum(month) });
}));

// 알림 목록 (현재 집 물건만, 최근 30일)
router.get('/', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT n.noti_id, n.noti_type, n.message, n.noti_date, n.is_read, n.item_id,
            v.status, v.image, v.item_type, v.d_day
     FROM notifications n JOIN v_item_status v ON v.item_id = n.item_id
     WHERE n.user_id = ? AND v.household_id = ? AND n.noti_date >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
     ORDER BY n.noti_date DESC, n.is_read, n.noti_id DESC
     LIMIT 100`,
    [req.session.userId, req.session.householdId]
  );
  res.json(rows);
}));

router.post('/read-all', wrap(async (req, res) => {
  await pool.query(
    `UPDATE notifications n JOIN items i ON i.item_id = n.item_id
     SET n.is_read = 1 WHERE n.user_id = ? AND i.household_id = ?`,
    [req.session.userId, req.session.householdId]
  );
  res.json({ message: '모두 읽음 처리했습니다.' });
}));

router.post('/:id/read', wrap(async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = 1 WHERE noti_id = ? AND user_id = ?', [req.params.id, req.session.userId]);
  res.json({ message: 'ok' });
}));

// 알림 지금 다시 만들기
router.post('/refresh', wrap(async (req, res) => {
  await pool.query('CALL sp_generate_notifications()');
  res.json({ message: '알림을 새로 확인했습니다.' });
}));

module.exports = router;
