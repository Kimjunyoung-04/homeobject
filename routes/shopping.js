// =====================================================================
// 5-4. 장보기 목록 (다 쓴 재고형 물건은 트리거로 자동 추가됨)
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError } = require('../lib/util');

router.get('/', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.*, u.nickname AS added_by_name, COALESCE(p.image_key, c.default_image) AS image
     FROM shopping_list s
     LEFT JOIN users u ON u.user_id = s.added_by
     LEFT JOIN products p ON p.product_id = s.product_id
     LEFT JOIN categories c ON c.category_id = p.category_id
     WHERE s.household_id = ?
     ORDER BY s.is_bought, s.created_at DESC`,
    [req.session.householdId]
  );
  res.json(rows);
}));

router.post('/', wrap(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) throw httpError(400, '살 물건 이름을 입력해 주세요.');
  await pool.query(
    'INSERT INTO shopping_list (household_id, product_id, name, quantity, added_by) VALUES (?, ?, ?, ?, ?)',
    [req.session.householdId, req.body.productId || null, name, Math.max(1, Number(req.body.quantity) || 1), req.session.userId]
  );
  res.status(201).json({ message: '추가했습니다.' });
}));

router.post('/:id/toggle', wrap(async (req, res) => {
  await pool.query('UPDATE shopping_list SET is_bought = 1 - is_bought WHERE shop_id = ? AND household_id = ?', [req.params.id, req.session.householdId]);
  res.json({ message: 'ok' });
}));

router.delete('/bought', wrap(async (req, res) => {
  await pool.query('DELETE FROM shopping_list WHERE household_id = ? AND is_bought = 1', [req.session.householdId]);
  res.json({ message: '구매 완료 항목을 정리했습니다.' });
}));

router.delete('/:id', wrap(async (req, res) => {
  await pool.query('DELETE FROM shopping_list WHERE shop_id = ? AND household_id = ?', [req.params.id, req.session.householdId]);
  res.json({ message: '삭제했습니다.' });
}));

module.exports = router;
