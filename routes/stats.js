// =====================================================================
// 5. 통계: 월별 다 씀/폐기, 카테고리별 폐기, 재고형 실제 소진 주기
// =====================================================================
const router = require('express').Router();
const pool = require('../db');
const { wrap } = require('../lib/util');

// 최근 6개월 월별 다 쓴 것 vs 버린 것 (개수, 금액)
router.get('/monthly', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT DATE_FORMAT(finished_date, '%Y-%m') AS month,
            SUM(status = 'USED')                      AS used_count,
            SUM(status = 'DISPOSED')                  AS disposed_count,
            SUM(IF(status = 'USED', price, 0))        AS used_amount,
            SUM(IF(status = 'DISPOSED', price, 0))    AS disposed_amount
     FROM items
     WHERE household_id = ? AND status <> 'ACTIVE'
       AND finished_date >= DATE_SUB(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 5 MONTH)
     GROUP BY month ORDER BY month`,
    [req.session.householdId]
  );
  res.json(rows.map((r) => ({ ...r,
    used_count: Number(r.used_count), disposed_count: Number(r.disposed_count),
    used_amount: Number(r.used_amount), disposed_amount: Number(r.disposed_amount) })));
}));

// 카테고리별 폐기 순위 (자주 버리는 것 분석)
router.get('/waste', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT c.name AS category_name, c.default_image AS image, COUNT(*) AS cnt, SUM(i.price) AS amount
     FROM items i
     JOIN products p   ON p.product_id = i.product_id
     JOIN categories c ON c.category_id = p.category_id
     WHERE i.household_id = ? AND i.status = 'DISPOSED'
       AND i.finished_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
     GROUP BY c.category_id, c.name, c.default_image
     ORDER BY cnt DESC, amount DESC`,
    [req.session.householdId]
  );
  res.json(rows.map((r) => ({ ...r, cnt: Number(r.cnt), amount: Number(r.amount) })));
}));

// 재고형 제품의 실제 평균 소진 주기 vs 기본값
router.get('/cycles', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT p.name, COALESCE(p.image_key, c.default_image) AS image, p.default_days,
            ROUND(AVG(DATEDIFF(i.finished_date, i.purchase_date))) AS avg_days,
            COUNT(*) AS times
     FROM items i
     JOIN products p   ON p.product_id = i.product_id
     JOIN categories c ON c.category_id = p.category_id
     WHERE i.household_id = ? AND p.manage_type = 'STOCK' AND i.status = 'USED'
     GROUP BY p.product_id, p.name, p.image_key, c.default_image, p.default_days
     ORDER BY times DESC, p.name`,
    [req.session.householdId]
  );
  res.json(rows.map((r) => ({ ...r, avg_days: Number(r.avg_days), times: Number(r.times) })));
}));

// 종류별 현재 보관 현황
router.get('/by-type', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT item_type, state, COUNT(*) AS cnt
     FROM v_item_status WHERE household_id = ? AND status = 'ACTIVE'
     GROUP BY item_type, state`,
    [req.session.householdId]
  );
  res.json(rows.map((r) => ({ ...r, cnt: Number(r.cnt) })));
}));

module.exports = router;
