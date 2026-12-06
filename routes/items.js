// =====================================================================
// 3. 물건 관리: 등록, 조회, 수정, 개봉, 사용, 다 씀, 폐기, 교체, 삭제
//    due_date 의미 - 기한형(EXPIRY): 소비기한 / 재고형(STOCK): 소진 예상일 / 교체형(REPLACE): 교체 예정일
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap, httpError } = require('../lib/util');

const TYPES = ['FOOD', 'HOUSEHOLD', 'MEDICINE'];
const STORAGE = ['FRIDGE', 'FREEZER', 'ROOM'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// 'YYYY-MM-DD' + n일
function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function today() {
  // 한국 시간 기준 오늘
  return new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

// 우리 집 물건인지 확인하고 가져오기
async function getMyItem(req, itemId, conn = pool) {
  const [rows] = await conn.query(
    `SELECT i.*, p.manage_type, p.default_days, p.name AS product_name
     FROM items i JOIN products p ON p.product_id = i.product_id
     WHERE i.item_id = ? AND i.household_id = ?`,
    [itemId, req.session.householdId]
  );
  if (!rows.length) throw httpError(404, '물건을 찾을 수 없습니다.');
  return rows[0];
}

async function addLog(conn, itemId, userId, action, qty = 0) {
  await conn.query('INSERT INTO item_logs (item_id, user_id, action, quantity) VALUES (?, ?, ?, ?)', [itemId, userId, action, qty]);
}

// ★ 기한 예측: 재고형은 "우리 집이 실제로 다 쓰는 데 걸린 평균 일수"로 소진일을 예측
async function predictDue(householdId, productId, purchaseDate) {
  const [[p]] = await pool.query('SELECT product_id, name, manage_type, default_days, opened_days FROM products WHERE product_id = ?', [productId]);
  if (!p) throw httpError(404, '제품을 찾을 수 없습니다.');
  let days = p.default_days;
  let basis = 'default';
  let historyCount = 0;
  if (p.manage_type === 'STOCK') {
    const [[h]] = await pool.query(
      `SELECT ROUND(AVG(DATEDIFF(finished_date, purchase_date))) AS avg_days, COUNT(*) AS cnt
       FROM items
       WHERE household_id = ? AND product_id = ? AND status = 'USED' AND finished_date IS NOT NULL`,
      [householdId, productId]
    );
    historyCount = h.cnt;
    if (h.cnt > 0 && h.avg_days > 0) { days = Number(h.avg_days); basis = 'history'; }
  }
  return { product: p, days, basis, historyCount, dueDate: addDays(purchaseDate, days) };
}

// 등록 화면에서 예상 기한 미리 보기
router.get('/predict/:productId', wrap(async (req, res) => {
  const purchaseDate = DATE_RE.test(req.query.purchaseDate || '') ? req.query.purchaseDate : today();
  res.json(await predictDue(req.session.householdId, Number(req.params.productId), purchaseDate));
}));

// PC 연동 화면: 휴대폰에서 방금 등록한 물건 (after 보다 큰 item_id)
router.get('/recent', wrap(async (req, res) => {
  const after = Number(req.query.after) || 0;
  const [rows] = await pool.query(
    `SELECT v.*, u.nickname AS registered_name FROM v_item_status v
     LEFT JOIN users u ON u.user_id = v.registered_by
     WHERE v.household_id = ? AND v.item_id > ? ORDER BY v.item_id DESC LIMIT 20`,
    [req.session.householdId, after]
  );
  const [[m]] = await pool.query('SELECT COALESCE(MAX(item_id), 0) AS maxId FROM items WHERE household_id = ?', [req.session.householdId]);
  res.json({ items: rows, maxId: m.maxId });
}));

// 3.5 물건 목록 조회 (종류, 보관 위치, 상태, 검색어, 정렬)
router.get('/', wrap(async (req, res) => {
  const { type, location, state, q, sort, status } = req.query;
  const where = ['household_id = ?'];
  const params = [req.session.householdId];

  if (status === 'DONE') where.push("status <> 'ACTIVE'");
  else where.push("status = 'ACTIVE'");
  if (TYPES.includes(type)) { where.push('item_type = ?'); params.push(type); }
  if (STORAGE.includes(location)) { where.push('location = ?'); params.push(location); }
  if (['EXPIRED', 'SOON', 'OK'].includes(state)) { where.push('state = ?'); params.push(state); }
  if (q) { // 상비약은 증상(효능)으로도 검색: 예) "두통"
    where.push('(product_name LIKE ? OR category_name LIKE ? OR efficacy LIKE ? OR memo LIKE ?)');
    params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`);
  }
  const order = { name: 'product_name ASC', recent: 'purchase_date DESC, item_id DESC' }[sort] || 'due_date ASC, item_id';
  const [rows] = await pool.query(`SELECT * FROM v_item_status WHERE ${where.join(' AND ')} ORDER BY ${order}`, params);
  res.json(rows);
}));

// 물건 상세 + 사용 이력
router.get('/:id', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM v_item_status WHERE item_id = ? AND household_id = ?', [req.params.id, req.session.householdId]);
  if (!rows.length) throw httpError(404, '물건을 찾을 수 없습니다.');
  const [logs] = await pool.query(
    `SELECT l.action, l.quantity, l.log_date, u.nickname
     FROM item_logs l LEFT JOIN users u ON u.user_id = l.user_id
     WHERE l.item_id = ? ORDER BY l.log_date DESC, l.log_id DESC`,
    [req.params.id]
  );
  res.json({ ...rows[0], logs });
}));

// 3.2 물건 등록
router.post('/', wrap(async (req, res) => {
  const b = req.body;
  const productId = Number(b.productId);
  const quantity = Math.max(1, Number(b.quantity) || 1);
  const purchaseDate = DATE_RE.test(b.purchaseDate || '') ? b.purchaseDate : today();
  const pred = await predictDue(req.session.householdId, productId, purchaseDate);
  const dueDate = DATE_RE.test(b.dueDate || '') ? b.dueDate : pred.dueDate; // 사용자가 직접 고친 날짜가 우선
  const location = STORAGE.includes(b.location) ? b.location : 'ROOM';
  // 재고형·교체형은 '사용 시작'으로 보고 개봉 상태로 등록
  const isOpened = pred.product.manage_type === 'EXPIRY' ? (b.isOpened ? 1 : 0) : 1;

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(
      `INSERT INTO items (household_id, product_id, quantity, price, location, purchase_date, due_date, is_opened, opened_date, memo, registered_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.session.householdId, productId, quantity, Math.max(0, Number(b.price) || 0), location,
       purchaseDate, dueDate, isOpened, isOpened ? purchaseDate : null, b.memo || null, req.session.userId]
    );
    await addLog(conn, r.insertId, req.session.userId, 'ADD', quantity);
    // 장보기 목록에 같은 제품이 있으면 '구매 완료' 처리
    await conn.query('UPDATE shopping_list SET is_bought = 1 WHERE household_id = ? AND product_id = ? AND is_bought = 0',
      [req.session.householdId, productId]);
    await conn.commit();
    // 개봉 상태로 등록했고 개봉 후 기한이 더 짧으면 반영
    if (isOpened && pred.product.manage_type === 'EXPIRY' && pred.product.opened_days) {
      await pool.query('UPDATE items SET due_date = LEAST(due_date, DATE_ADD(?, INTERVAL ? DAY)) WHERE item_id = ?',
        [purchaseDate, pred.product.opened_days, r.insertId]);
    }
    await pool.query('CALL sp_generate_notifications()');
    res.status(201).json({ itemId: r.insertId, dueDate });
  } catch (e) {
    await conn.rollback(); throw e;
  } finally { conn.release(); }
}));

// 물건 정보 수정
router.put('/:id', wrap(async (req, res) => {
  const item = await getMyItem(req, req.params.id);
  const b = req.body;
  await pool.query(
    'UPDATE items SET quantity = ?, price = ?, location = ?, due_date = ?, memo = ? WHERE item_id = ?',
    [Math.max(0, Number(b.quantity ?? item.quantity)), Math.max(0, Number(b.price ?? item.price)),
     STORAGE.includes(b.location) ? b.location : item.location,
     DATE_RE.test(b.dueDate || '') ? b.dueDate : item.due_date, b.memo ?? item.memo, item.item_id]
  );
  res.json({ message: '수정되었습니다.' });
}));

// 3.3 개봉 처리 → 트리거(trg_items_open)가 개봉일 기록 + 기한 단축
router.post('/:id/open', wrap(async (req, res) => {
  const item = await getMyItem(req, req.params.id);
  if (item.is_opened) throw httpError(400, '이미 개봉한 물건입니다.');
  await pool.query('UPDATE items SET is_opened = 1 WHERE item_id = ?', [item.item_id]);
  await addLog(pool, item.item_id, req.session.userId, 'OPEN');
  const [[after]] = await pool.query('SELECT due_date FROM items WHERE item_id = ?', [item.item_id]);
  res.json({ message: '개봉 처리했습니다.', dueDate: after.due_date, before: item.due_date });
}));

// 3.4 일부 사용 (수량 차감, 0이 되면 '다 씀') - 트랜잭션
router.post('/:id/use', wrap(async (req, res) => {
  const qty = Math.max(1, Number(req.body.quantity) || 1);
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[row]] = await conn.query('SELECT * FROM items WHERE item_id = ? AND household_id = ? FOR UPDATE', [req.params.id, req.session.householdId]);
    if (!row) throw httpError(404, '물건을 찾을 수 없습니다.');
    if (row.status !== 'ACTIVE') throw httpError(400, '이미 정리된 물건입니다.');
    const left = row.quantity - qty;
    if (left <= 0) {
      await conn.query("UPDATE items SET quantity = 0, status = 'USED', finished_date = CURDATE() WHERE item_id = ?", [row.item_id]);
      await addLog(conn, row.item_id, req.session.userId, 'FINISH', row.quantity);
    } else {
      await conn.query('UPDATE items SET quantity = ? WHERE item_id = ?', [left, row.item_id]);
      await addLog(conn, row.item_id, req.session.userId, 'USE', qty);
    }
    await conn.commit();
    res.json({ message: left <= 0 ? '다 써서 정리했습니다.' : `${qty}개 사용했습니다.`, left: Math.max(0, left) });
  } catch (e) {
    await conn.rollback(); throw e;
  } finally { conn.release(); }
}));

// 다 씀 → 재고형이면 트리거(trg_items_finish_to_shopping)가 장보기 목록에 자동 추가
router.post('/:id/finish', wrap(async (req, res) => {
  const item = await getMyItem(req, req.params.id);
  if (item.status !== 'ACTIVE') throw httpError(400, '이미 정리된 물건입니다.');
  await pool.query("UPDATE items SET status = 'USED', finished_date = CURDATE() WHERE item_id = ?", [item.item_id]);
  await addLog(pool, item.item_id, req.session.userId, 'FINISH', item.quantity);
  res.json({ message: item.manage_type === 'STOCK' ? '다 썼어요! 장보기 목록에 추가했습니다.' : '다 쓴 것으로 정리했습니다.' });
}));

// 폐기
router.post('/:id/dispose', wrap(async (req, res) => {
  const item = await getMyItem(req, req.params.id);
  if (item.status !== 'ACTIVE') throw httpError(400, '이미 정리된 물건입니다.');
  await pool.query("UPDATE items SET status = 'DISPOSED', finished_date = CURDATE() WHERE item_id = ?", [item.item_id]);
  await addLog(pool, item.item_id, req.session.userId, 'DISPOSE', item.quantity);
  res.json({ message: '폐기 처리했습니다.' });
}));

// 교체 (교체형: 기존 것은 정리하고 새 것으로 다시 시작) - 트랜잭션
router.post('/:id/replace', wrap(async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const item = await getMyItem(req, req.params.id, conn);
    if (item.status !== 'ACTIVE') throw httpError(400, '이미 정리된 물건입니다.');
    await conn.query("UPDATE items SET status = 'USED', finished_date = CURDATE() WHERE item_id = ?", [item.item_id]);
    await addLog(conn, item.item_id, req.session.userId, 'REPLACE', item.quantity);
    const start = today();
    const [r] = await conn.query(
      `INSERT INTO items (household_id, product_id, quantity, price, location, purchase_date, due_date, is_opened, opened_date, memo, registered_by)
       VALUES (?, ?, 1, ?, ?, ?, ?, 1, ?, ?, ?)`,
      [item.household_id, item.product_id, item.price, item.location, start, addDays(start, item.default_days), start, item.memo, req.session.userId]
    );
    await addLog(conn, r.insertId, req.session.userId, 'ADD', 1);
    await conn.commit();
    res.json({ message: `새 것으로 교체했습니다. 다음 교체일: ${addDays(start, item.default_days)}`, itemId: r.insertId });
  } catch (e) {
    await conn.rollback(); throw e;
  } finally { conn.release(); }
}));

// 잘못 등록한 물건 삭제
router.delete('/:id', wrap(async (req, res) => {
  const item = await getMyItem(req, req.params.id);
  await pool.query('DELETE FROM items WHERE item_id = ?', [item.item_id]);
  res.json({ message: '삭제되었습니다.' });
}));

module.exports = router;
