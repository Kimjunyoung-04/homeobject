// =====================================================================
// 관리자: 제품 승인/수정/삭제, 회원 목록, 전체 현황
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError } = require('../lib/util');

const MANAGE = ['EXPIRY', 'STOCK', 'REPLACE'];
const STORAGE = ['FRIDGE', 'FREEZER', 'ROOM'];

router.get('/overview', wrap(async (req, res) => {
  const [[o]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM users)                       AS users,
            (SELECT COUNT(*) FROM households)                  AS households,
            (SELECT COUNT(*) FROM products)                    AS products,
            (SELECT COUNT(*) FROM products WHERE approved = 0) AS pending,
            (SELECT COUNT(*) FROM items WHERE status = 'ACTIVE') AS active_items`
  );
  res.json(o);
}));

// 제품 목록 (pending=1 이면 승인 대기만)
router.get('/products', wrap(async (req, res) => {
  const where = [];
  const params = [];
  if (req.query.pending === '1') where.push('p.approved = 0');
  if (req.query.q) { where.push('(p.name LIKE ? OR p.barcode = ?)'); params.push(`%${req.query.q}%`, req.query.q); }
  const [rows] = await pool.query(
    `SELECT p.*, c.name AS category_name, COALESCE(p.image_key, c.default_image) AS image, c.item_type, u.nickname AS creator,
            (SELECT COUNT(*) FROM items i WHERE i.product_id = p.product_id) AS used_count
     FROM products p JOIN categories c ON c.category_id = p.category_id
     LEFT JOIN users u ON u.user_id = p.created_by
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''}
     ORDER BY p.approved, p.product_id DESC LIMIT 200`,
    params
  );
  res.json(rows);
}));

router.post('/products/:id/approve', wrap(async (req, res) => {
  await pool.query('UPDATE products SET approved = 1 WHERE product_id = ?', [req.params.id]);
  res.json({ message: '승인했습니다.' });
}));

// 2.1 제품 정보 수정 (관리자)
router.put('/products/:id', wrap(async (req, res) => {
  const b = req.body;
  if (!b.name || !MANAGE.includes(b.manageType)) throw httpError(400, '제품명과 관리 방식을 확인해 주세요.');
  try {
    await pool.query(
      `UPDATE products SET barcode = ?, name = ?, maker = ?, category_id = ?, manage_type = ?, default_days = ?,
              opened_days = ?, storage = ?, efficacy = ?, image_key = ? WHERE product_id = ?`,
      [b.barcode || null, b.name, b.maker || null, Number(b.categoryId), b.manageType, Number(b.defaultDays),
       b.openedDays === '' || b.openedDays == null ? null : Number(b.openedDays),
       STORAGE.includes(b.storage) ? b.storage : 'ROOM', b.efficacy || null, b.imageKey || null, req.params.id]
    );
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw httpError(409, '이미 등록된 바코드입니다.');
    throw e;
  }
  res.json({ message: '수정했습니다.' });
}));

// 2.1 제품 삭제 (이미 물건으로 등록된 제품은 삭제 불가)
router.delete('/products/:id', wrap(async (req, res) => {
  try {
    await pool.query('DELETE FROM products WHERE product_id = ?', [req.params.id]);
  } catch (e) {
    if (e.code === 'ER_ROW_IS_REFERENCED_2') throw httpError(400, '이미 물건으로 등록되어 있어 삭제할 수 없습니다.');
    throw e;
  }
  res.json({ message: '삭제했습니다.' });
}));

router.get('/users', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT u.user_id, u.login_id, u.name, u.nickname, u.role, u.created_at,
            (SELECT COUNT(*) FROM household_members hm WHERE hm.user_id = u.user_id) AS house_count
     FROM users u ORDER BY u.user_id`
  );
  res.json(rows);
}));

module.exports = router;
