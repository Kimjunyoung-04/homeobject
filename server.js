// =====================================================================
// server.js - HomeObject (우리 집 물건 기한 관리 시스템) 웹 서버
//   실행: npm install  →  npm start  →  http://localhost:3000
// =====================================================================
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const pool = require('./db');
const { requireLogin, requireAdmin } = require('./lib/util');

const app = express();
app.set('trust proxy', 1); // Cloudflare 터널 / EC2 프록시 뒤에서도 정상 동작

app.use(express.json());
app.use(session({
  secret: process.env.SESSION_SECRET || 'homeobject-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 24 * 7 }, // 7일 로그인 유지
}));

// 로그인 + 집 선택이 되어 있어야 하는 API
function requireHouse(req, res, next) {
  if (!req.session.householdId) return res.status(400).json({ message: '참여 중인 집이 없습니다.' });
  next();
}

// ---------------- API ----------------
app.use('/api/auth', require('./routes/auth'));
app.use('/api/pair', require('./routes/pair'));
app.use('/api/households', requireLogin, require('./routes/households'));
app.use('/api/products', requireLogin, require('./routes/products'));
app.use('/api/items', requireLogin, requireHouse, require('./routes/items'));
app.use('/api/notifications', requireLogin, requireHouse, require('./routes/notifications'));
app.use('/api/shopping', requireLogin, requireHouse, require('./routes/shopping'));
app.use('/api/stats', requireLogin, requireHouse, require('./routes/stats'));
app.use('/api/admin', requireLogin, requireAdmin, require('./routes/admin'));

app.use('/api', (req, res) => res.status(404).json({ message: '없는 API입니다.' }));

// ---------------- HTML 화면 ----------------
app.use(express.static(path.join(__dirname, 'public')));

// ---------------- 에러 처리 ----------------
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ message: err.status ? err.message : '서버 오류가 발생했습니다.' });
});

// 1시간마다 알림 생성 (RDS 이벤트 스케줄러가 꺼져 있어도 알림이 만들어지도록)
async function generateNotifications() {
  try { await pool.query('CALL sp_generate_notifications()'); }
  catch (e) { console.error('알림 생성 실패:', e.message); }
}

const PORT = Number(process.env.PORT || 3000);
app.listen(PORT, async () => {
  console.log(`\n🏠 HomeObject 실행 중 → http://localhost:${PORT}\n`);
  try {
    await pool.query('SELECT 1');
    console.log('✅ RDS MySQL 연결 성공');
    generateNotifications();
    setInterval(generateNotifications, 60 * 60 * 1000);
  } catch (e) {
    console.error('❌ RDS 연결 실패:', e.message);
    console.error('   .env 의 DB_HOST / DB_USER / DB_PASSWORD 와 RDS 보안그룹(3306 포트)을 확인하세요.');
  }
});
