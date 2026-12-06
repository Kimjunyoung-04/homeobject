// =====================================================================
// db.js - AWS RDS MySQL 연결 (커넥션 풀)
// =====================================================================
const mysql = require('mysql2/promise');

// RDS MySQL 8.4 는 암호화(TLS) 연결이 필요함 → mysql2 에 포함된 AWS RDS 인증서 묶음 사용
let ssl;
if (process.env.DB_SSL !== 'false') {
  try {
    ssl = { ca: require('aws-ssl-profiles').ca, rejectUnauthorized: true };
  } catch (e) {
    ssl = { rejectUnauthorized: false };
  }
}

const pool = mysql.createPool({
  ssl,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME || 'homeobject',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,   // DATE 컬럼을 'YYYY-MM-DD' 문자열로 받기
  charset: 'utf8mb4',
});

// RDS 기본 시간대는 UTC → 연결할 때마다 한국 시간으로 맞춤 (CURDATE()가 한국 날짜가 되도록)
pool.pool.on('connection', (conn) => {
  conn.query("SET time_zone = '+09:00'");
});

module.exports = pool;
