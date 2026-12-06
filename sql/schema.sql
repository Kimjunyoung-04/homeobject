-- =====================================================================
--  우리 집 물건 기한 관리 시스템 (HomeObject) - DB 스키마
--  대상: AWS RDS MySQL 8.x
--  실행: MySQL Workbench에서 이 파일 전체를 열고 실행(번개 아이콘)
--  순서: schema.sql -> seed.sql
-- =====================================================================

DROP DATABASE IF EXISTS homeobject;
CREATE DATABASE homeobject DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE homeobject;

-- ---------------------------------------------------------------------
-- 1. 회원
-- ---------------------------------------------------------------------
CREATE TABLE users (
  user_id        INT AUTO_INCREMENT PRIMARY KEY,
  login_id       VARCHAR(100) NOT NULL UNIQUE COMMENT '로그인 ID(이메일)',
  password_hash  VARCHAR(200) NOT NULL COMMENT 'scrypt 해시 (salt:hash)',
  name           VARCHAR(50)  NOT NULL,
  nickname       VARCHAR(50)  NOT NULL,
  phone          VARCHAR(20)  NULL,
  alert_days     INT          NOT NULL DEFAULT 3 COMMENT '며칠 전에 알림을 받을지',
  role           ENUM('USER','ADMIN') NOT NULL DEFAULT 'USER',
  created_at     DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ---------------------------------------------------------------------
-- 2. 집(가족·룸메이트 공유 단위)과 구성원
-- ---------------------------------------------------------------------
CREATE TABLE households (
  household_id  INT AUTO_INCREMENT PRIMARY KEY,
  name          VARCHAR(50) NOT NULL,
  invite_code   CHAR(6)     NOT NULL UNIQUE COMMENT '초대 코드',
  owner_id      INT         NOT NULL,
  created_at    DATETIME    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (owner_id) REFERENCES users(user_id) ON DELETE CASCADE
);

CREATE TABLE household_members (
  household_id  INT NOT NULL,
  user_id       INT NOT NULL,
  member_role   ENUM('OWNER','MEMBER') NOT NULL DEFAULT 'MEMBER',
  joined_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (household_id, user_id),
  FOREIGN KEY (household_id) REFERENCES households(household_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id)      REFERENCES users(user_id)           ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 3. 카테고리와 제품(바코드) 정보
--    item_type   : FOOD(식재료) / HOUSEHOLD(생활용품) / MEDICINE(상비약)
--    manage_type : EXPIRY(기한형) / STOCK(재고형) / REPLACE(교체주기형)
-- ---------------------------------------------------------------------
-- 기본 이미지 목록: public/images/items/{image_key}.jpg 파일과 1:1로 연결
CREATE TABLE image_presets (
  image_key    VARCHAR(40) PRIMARY KEY COMMENT '파일 이름 (확장자 제외)',
  label        VARCHAR(50) NOT NULL COMMENT '화면에 보이는 이름',
  item_type    ENUM('FOOD','HOUSEHOLD','MEDICINE') NOT NULL,
  sort_order   INT NOT NULL DEFAULT 0
);

CREATE TABLE categories (
  category_id    INT AUTO_INCREMENT PRIMARY KEY,
  name           VARCHAR(50) NOT NULL,
  item_type      ENUM('FOOD','HOUSEHOLD','MEDICINE') NOT NULL,
  default_image  VARCHAR(40) NULL COMMENT '제품에 이미지가 없을 때 쓰는 카테고리 기본 이미지',
  FOREIGN KEY (default_image) REFERENCES image_presets(image_key) ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE TABLE products (
  product_id    INT AUTO_INCREMENT PRIMARY KEY,
  barcode       VARCHAR(20)  NULL UNIQUE COMMENT 'EAN-13 등',
  name          VARCHAR(100) NOT NULL,
  maker         VARCHAR(100) NULL,
  category_id   INT          NOT NULL,
  manage_type   ENUM('EXPIRY','STOCK','REPLACE') NOT NULL,
  default_days  INT          NOT NULL COMMENT '기한형: 소비기한 일수 / 재고형: 기본 소진 일수 / 교체형: 교체 주기 일수',
  opened_days   INT          NULL COMMENT '개봉 후 사용 가능 일수(없으면 NULL)',
  storage       ENUM('FRIDGE','FREEZER','ROOM') NOT NULL DEFAULT 'ROOM',
  efficacy      VARCHAR(200) NULL COMMENT '상비약 효능/증상(검색용)',
  image_key     VARCHAR(40)  NULL COMMENT '제품 이미지 (NULL 이면 카테고리 기본 이미지)',
  approved      TINYINT(1)   NOT NULL DEFAULT 1 COMMENT '사용자 등록 제품은 관리자 승인 전 0',
  created_by    INT          NULL,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(category_id),
  FOREIGN KEY (image_key)   REFERENCES image_presets(image_key) ON DELETE SET NULL ON UPDATE CASCADE,
  FOREIGN KEY (created_by)  REFERENCES users(user_id) ON DELETE SET NULL
);

-- ---------------------------------------------------------------------
-- 4. 우리 집에 실제로 있는 물건
--    due_date : 기한형=소비기한, 재고형=소진 예상일, 교체형=교체 예정일
-- ---------------------------------------------------------------------
CREATE TABLE items (
  item_id        INT AUTO_INCREMENT PRIMARY KEY,
  household_id   INT           NOT NULL,
  product_id     INT           NOT NULL,
  quantity       INT           NOT NULL DEFAULT 1,
  price          INT           NOT NULL DEFAULT 0 COMMENT '구매 가격(원)',
  location       ENUM('FRIDGE','FREEZER','ROOM') NOT NULL DEFAULT 'ROOM',
  purchase_date  DATE          NOT NULL,
  due_date       DATE          NOT NULL,
  is_opened      TINYINT(1)    NOT NULL DEFAULT 0,
  opened_date    DATE          NULL,
  status         ENUM('ACTIVE','USED','DISPOSED') NOT NULL DEFAULT 'ACTIVE',
  finished_date  DATE          NULL COMMENT '다 쓴 날 / 버린 날',
  memo           VARCHAR(200)  NULL,
  registered_by  INT           NULL,
  created_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (household_id)  REFERENCES households(household_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id)    REFERENCES products(product_id),
  FOREIGN KEY (registered_by) REFERENCES users(user_id) ON DELETE SET NULL,
  INDEX idx_items_due (household_id, status, due_date)
);

-- ---------------------------------------------------------------------
-- 5. 사용 이력 (등록/사용/개봉/다씀/폐기/교체)
-- ---------------------------------------------------------------------
CREATE TABLE item_logs (
  log_id     INT AUTO_INCREMENT PRIMARY KEY,
  item_id    INT NOT NULL,
  user_id    INT NULL,
  action     ENUM('ADD','USE','OPEN','FINISH','DISPOSE','REPLACE') NOT NULL,
  quantity   INT NOT NULL DEFAULT 0,
  log_date   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE SET NULL
);

-- ---------------------------------------------------------------------
-- 6. 알림
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
  noti_id     INT AUTO_INCREMENT PRIMARY KEY,
  user_id     INT NOT NULL,
  item_id     INT NOT NULL,
  noti_type   ENUM('DUE_SOON','EXPIRED') NOT NULL,
  message     VARCHAR(200) NOT NULL,
  noti_date   DATE NOT NULL,
  is_read     TINYINT(1) NOT NULL DEFAULT 0,
  created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_noti (user_id, item_id, noti_type, noti_date),  -- 같은 날 같은 알림 중복 방지
  FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
  FOREIGN KEY (item_id) REFERENCES items(item_id) ON DELETE CASCADE
);

-- ---------------------------------------------------------------------
-- 7. 장보기 목록
-- ---------------------------------------------------------------------
CREATE TABLE shopping_list (
  shop_id       INT AUTO_INCREMENT PRIMARY KEY,
  household_id  INT NOT NULL,
  product_id    INT NULL,
  name          VARCHAR(100) NOT NULL,
  quantity      INT NOT NULL DEFAULT 1,
  is_bought     TINYINT(1) NOT NULL DEFAULT 0,
  auto_added    TINYINT(1) NOT NULL DEFAULT 0 COMMENT '다 쓴 재고형 물건이 자동 추가되면 1',
  added_by      INT NULL,
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (household_id) REFERENCES households(household_id) ON DELETE CASCADE,
  FOREIGN KEY (product_id)   REFERENCES products(product_id) ON DELETE SET NULL,
  FOREIGN KEY (added_by)     REFERENCES users(user_id) ON DELETE SET NULL
);

-- ---------------------------------------------------------------------
-- 8. PC ↔ 휴대폰 연동 토큰 (PC 화면의 QR 코드를 휴대폰으로 찍으면 같은 계정으로 로그인)
-- ---------------------------------------------------------------------
CREATE TABLE pair_tokens (
  token         CHAR(32) PRIMARY KEY,
  user_id       INT NOT NULL,
  household_id  INT NOT NULL,
  expires_at    DATETIME NOT NULL COMMENT '발급 후 10분',
  used_at       DATETIME NULL COMMENT '휴대폰에서 사용한 시각 (한 번만 사용 가능)',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)      REFERENCES users(user_id)           ON DELETE CASCADE,
  FOREIGN KEY (household_id) REFERENCES households(household_id) ON DELETE CASCADE
);

-- =====================================================================
-- VIEW: 물건 상태 한눈에 보기 (D-day, 상태 라벨 계산)
-- =====================================================================
CREATE VIEW v_item_status AS
SELECT i.item_id, i.household_id, i.product_id, p.name AS product_name, p.maker, p.barcode,
       c.name AS category_name, COALESCE(p.image_key, c.default_image) AS image,
       c.item_type, p.manage_type, p.efficacy,
       i.quantity, i.price, i.location, i.purchase_date, i.due_date,
       i.is_opened, i.opened_date, i.status, i.finished_date, i.memo, i.registered_by,
       DATEDIFF(i.due_date, CURDATE()) AS d_day,
       CASE
         WHEN i.status <> 'ACTIVE'                   THEN 'DONE'
         WHEN DATEDIFF(i.due_date, CURDATE()) < 0    THEN 'EXPIRED'
         WHEN DATEDIFF(i.due_date, CURDATE()) <= 3   THEN 'SOON'
         ELSE 'OK'
       END AS state
FROM items i
JOIN products   p ON p.product_id  = i.product_id
JOIN categories c ON c.category_id = p.category_id;

-- =====================================================================
-- TRIGGER
--  ※ RDS에서 트리거 생성 시 오류(1419)가 나면 README의
--    "파라미터 그룹(log_bin_trust_function_creators=1)" 설정을 확인하세요.
-- =====================================================================
DELIMITER $$

-- (1) 개봉 처리하면: 개봉일 기록 + 개봉 후 사용기한으로 기한 자동 단축
CREATE TRIGGER trg_items_open
BEFORE UPDATE ON items
FOR EACH ROW
BEGIN
  DECLARE v_opened_days INT;
  IF NEW.is_opened = 1 AND OLD.is_opened = 0 THEN
    SET NEW.opened_date = CURDATE();
    SELECT opened_days INTO v_opened_days FROM products WHERE product_id = NEW.product_id;
    IF v_opened_days IS NOT NULL THEN
      SET NEW.due_date = LEAST(NEW.due_date, DATE_ADD(CURDATE(), INTERVAL v_opened_days DAY));
    END IF;
  END IF;
END$$

-- (2) 재고형 물건을 다 쓰면: 장보기 목록에 자동 추가 (이미 있으면 추가 안 함)
CREATE TRIGGER trg_items_finish_to_shopping
AFTER UPDATE ON items
FOR EACH ROW
BEGIN
  DECLARE v_type VARCHAR(10);
  DECLARE v_name VARCHAR(100);
  IF NEW.status = 'USED' AND OLD.status = 'ACTIVE' THEN
    SELECT manage_type, name INTO v_type, v_name FROM products WHERE product_id = NEW.product_id;
    IF v_type = 'STOCK' AND NOT EXISTS (
         SELECT 1 FROM shopping_list
         WHERE household_id = NEW.household_id AND product_id = NEW.product_id AND is_bought = 0) THEN
      INSERT INTO shopping_list (household_id, product_id, name, quantity, auto_added)
      VALUES (NEW.household_id, NEW.product_id, v_name, 1, 1);
    END IF;
  END IF;
END$$

-- =====================================================================
-- PROCEDURE: 알림 생성 (서버가 1시간마다 + 로그인할 때 호출, 이벤트로도 매일 실행)
--  - 각 구성원의 alert_days 이내로 남은 물건 -> DUE_SOON
--  - 기한 지난 물건                         -> EXPIRED
-- =====================================================================
CREATE PROCEDURE sp_generate_notifications()
BEGIN
  INSERT IGNORE INTO notifications (user_id, item_id, noti_type, message, noti_date)
  SELECT hm.user_id, v.item_id, 'DUE_SOON',
         CONCAT(v.product_name, ' ',
                CASE v.manage_type WHEN 'EXPIRY' THEN '기한' WHEN 'STOCK' THEN '소진 예상일' ELSE '교체일' END,
                ' D-', v.d_day),
         CURDATE()
  FROM v_item_status v
  JOIN household_members hm ON hm.household_id = v.household_id
  JOIN users u ON u.user_id = hm.user_id
  WHERE v.status = 'ACTIVE' AND v.d_day BETWEEN 0 AND u.alert_days;

  INSERT IGNORE INTO notifications (user_id, item_id, noti_type, message, noti_date)
  SELECT hm.user_id, v.item_id, 'EXPIRED',
         CONCAT(v.product_name, ' ',
                CASE v.manage_type WHEN 'EXPIRY' THEN '기한이 지났어요 (폐기 대상)'
                                   WHEN 'STOCK'  THEN '다 떨어졌을 수 있어요'
                                   ELSE '교체 시기가 지났어요' END),
         CURDATE()
  FROM v_item_status v
  JOIN household_members hm ON hm.household_id = v.household_id
  WHERE v.status = 'ACTIVE' AND v.d_day < 0;
END$$

-- =====================================================================
-- EVENT: 매일 0시 5분에 알림 생성 (RDS 파라미터 그룹 event_scheduler=ON 일 때 동작)
-- =====================================================================
CREATE EVENT ev_daily_notifications
ON SCHEDULE EVERY 1 DAY STARTS (TIMESTAMP(CURDATE()) + INTERVAL 1 DAY + INTERVAL 5 MINUTE)
DO CALL sp_generate_notifications()$$

DELIMITER ;
