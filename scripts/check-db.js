// npm run check-db : RDS 연결과 테이블 생성 여부를 확인
require('dotenv').config();
const pool = require('../db');

(async () => {
  try {
    const [[now]] = await pool.query('SELECT NOW() AS now, CURDATE() AS today, VERSION() AS version');
    console.log('✅ 연결 성공', now);
    const [tables] = await pool.query('SHOW FULL TABLES');
    console.log('테이블/뷰:', tables.map((t) => Object.values(t)[0]).join(', '));
    const [[c]] = await pool.query('SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM products) AS products, (SELECT COUNT(*) FROM items) AS items');
    console.log('데이터 개수:', c);
    const [trg] = await pool.query('SHOW TRIGGERS');
    console.log('트리거:', trg.map((t) => t.Trigger).join(', ') || '(없음 - README의 트리거 오류 해결 참고)');
  } catch (e) {
    console.error('❌ 실패:', e.message);
  } finally {
    await pool.end();
  }
})();
