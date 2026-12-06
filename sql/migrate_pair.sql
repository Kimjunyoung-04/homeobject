-- 이미 DB를 만든 경우: PC↔휴대폰 연동 테이블만 추가 (데이터는 그대로 유지)
USE homeobject;
CREATE TABLE IF NOT EXISTS pair_tokens (
  token         CHAR(32) PRIMARY KEY,
  user_id       INT NOT NULL,
  household_id  INT NOT NULL,
  expires_at    DATETIME NOT NULL COMMENT '발급 후 10분',
  used_at       DATETIME NULL COMMENT '휴대폰에서 사용한 시각 (한 번만 사용 가능)',
  created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)      REFERENCES users(user_id)           ON DELETE CASCADE,
  FOREIGN KEY (household_id) REFERENCES households(household_id) ON DELETE CASCADE
);
