// =====================================================================
// 2. 제품 정보 관리: 카테고리, 바코드 조회, 제품 검색, 새 제품 등록
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError } = require('../lib/util');

const TYPES = ['FOOD', 'HOUSEHOLD', 'MEDICINE'];
const MANAGE = ['EXPIRY', 'STOCK', 'REPLACE'];
const STORAGE = ['FRIDGE', 'FREEZER', 'ROOM'];

const PRODUCT_SELECT = `
  SELECT p.*, c.name AS category_name, c.item_type, COALESCE(p.image_key, c.default_image) AS image
  FROM products p JOIN categories c ON c.category_id = p.category_id`;

// 카테고리 목록
router.get('/categories', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM categories ORDER BY category_id');
  res.json(rows);
}));

// 기본 이미지 목록 (새 제품 등록 시 선택)
router.get('/images', wrap(async (req, res) => {
  const params = [];
  let where = '';
  if (TYPES.includes(req.query.type)) { where = 'WHERE item_type = ?'; params.push(req.query.type); }
  const [rows] = await pool.query(`SELECT * FROM image_presets ${where} ORDER BY item_type, sort_order`, params);
  res.json(rows);
}));

// 2.2 바코드로 제품 조회 (승인된 제품 + 내가 등록한 제품)
router.get('/barcode/:code', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `${PRODUCT_SELECT} WHERE p.barcode = ? AND (p.approved = 1 OR p.created_by = ?)`,
    [req.params.code.trim(), req.session.userId]
  );
  if (!rows.length) return res.status(404).json({ message: '등록되지 않은 바코드입니다.', barcode: req.params.code });
  res.json(rows[0]);
}));

// 2.4 제품 검색 (이름, 제조사, 효능 키워드 / 종류 / 카테고리)
router.get('/', wrap(async (req, res) => {
  const { q, type, categoryId } = req.query;
  const where = ['(p.approved = 1 OR p.created_by = ?)'];
  const params = [req.session.userId];
  if (q) {
    where.push('(p.name LIKE ? OR p.maker LIKE ? OR p.efficacy LIKE ? OR p.barcode = ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, q);
  }
  if (TYPES.includes(type)) { where.push('c.item_type = ?'); params.push(type); }
  if (categoryId) { where.push('p.category_id = ?'); params.push(Number(categoryId)); }
  const [rows] = await pool.query(`${PRODUCT_SELECT} WHERE ${where.join(' AND ')} ORDER BY p.name LIMIT 50`, params);
  res.json(rows);
}));

// 2.3 새 제품 등록 (일반 회원은 관리자 승인 전까지 본인만 사용 가능)
router.post('/', wrap(async (req, res) => {
  const b = req.body;
  const name = String(b.name || '').trim();
  if (!name) throw httpError(400, '제품명을 입력해 주세요.');
  if (!MANAGE.includes(b.manageType)) throw httpError(400, '관리 방식을 선택해 주세요.');
  const days = Number(b.defaultDays);
  if (!Number.isInteger(days) || days <= 0) throw httpError(400, '기본 일수는 1 이상의 숫자로 입력해 주세요.');
  const openedDays = b.openedDays === '' || b.openedDays == null ? null : Number(b.openedDays);
  const barcode = b.barcode ? String(b.barcode).trim() : null;
  const approved = req.session.role === 'ADMIN' ? 1 : 0;

  try {
    const [r] = await pool.query(
      `INSERT INTO products (barcode, name, maker, category_id, manage_type, default_days, opened_days, storage, efficacy, image_key, approved, created_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [barcode, name, b.maker || null, Number(b.categoryId), b.manageType, days, openedDays,
       STORAGE.includes(b.storage) ? b.storage : 'ROOM', b.efficacy || null, b.imageKey || null, approved, req.session.userId]
    );
    const [[p]] = await pool.query(`${PRODUCT_SELECT} WHERE p.product_id = ?`, [r.insertId]);
    res.status(201).json(p);
  } catch (e) {
    if (e.code === 'ER_DUP_ENTRY') throw httpError(409, '이미 등록된 바코드입니다.');
    if (e.code === 'ER_NO_REFERENCED_ROW_2') throw httpError(400, '카테고리를 선택해 주세요.');
    throw e;
  }
}));

module.exports = router;
