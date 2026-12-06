# 🏠 HomeObject - 우리 집 물건 기한 관리 시스템

식재료 · 생활용품 · 상비약의 **기한과 재고**를 한곳에서 관리하는 모바일 웹앱입니다.
바코드로 등록하고, 기한이 다가오면 알려주고, 다 쓴 생활용품은 장보기 목록에 자동으로 추가됩니다.

- **DB**: AWS RDS MySQL
- **서버**: Node.js (Express) - 로컬 또는 EC2에서 실행
- **화면**: HTML / CSS / JavaScript (휴대폰 "홈 화면에 추가" 가능한 PWA)

---

## 0. 설치할 프로그램

| 프로그램 | 용도 | 받는 곳 |
|---|---|---|
| Node.js (LTS) | 서버 실행 | nodejs.org |
| VS Code | 코드 편집 | code.visualstudio.com |
| MySQL Workbench | RDS 접속, SQL 실행, ERD 생성 | dev.mysql.com/downloads/workbench |

설치 확인: 터미널에서 `node -v` 를 입력해 버전이 나오면 성공입니다.

---

## 1. RDS 파라미터 그룹 만들기 (먼저 해야 함)

트리거·이벤트 생성과 한국 시간 설정을 위해 필요합니다. **RDS를 만들기 전에** 해 두세요.

1. AWS 콘솔 오른쪽 위 리전을 **아시아 태평양(서울) ap-northeast-2** 로 선택
2. **RDS → 파라미터 그룹 → 파라미터 그룹 생성**
   - 엔진 유형: MySQL Community
   - 파라미터 그룹 패밀리: 2번에서 고를 MySQL 버전과 같은 것 (예: `mysql8.0`, `mysql8.4`)
   - 유형: DB Parameter Group / 이름: `homeobject-params`
3. 만든 그룹을 열고 **편집** → 아래 값을 검색해서 바꾸고 저장

| 파라미터 | 값 | 이유 |
|---|---|---|
| `log_bin_trust_function_creators` | `1` | 트리거 생성 허용 (안 하면 오류 1419) |
| `event_scheduler` | `ON` | 매일 알림 생성 이벤트 실행 |
| `time_zone` | `Asia/Seoul` | CURDATE()가 한국 날짜가 되도록 |
| `character_set_server` | `utf8mb4` | 한글, 이모지 저장 |
| `collation_server` | `utf8mb4_unicode_ci` | 한글 정렬 |

---

## 2. RDS MySQL 만들기

**RDS → 데이터베이스 생성**

- 생성 방식: **표준 생성** / 엔진: **MySQL** / 버전: 기본값 (1번 파라미터 그룹 패밀리와 맞추기)
- 템플릿: **프리 티어**
- DB 인스턴스 식별자: `homeobject-db`
- 마스터 사용자 이름: `admin` / 마스터 암호: 직접 입력 (꼭 메모)
- 인스턴스: `db.t3.micro` 또는 `db.t4g.micro` / 스토리지: 20GB
- 연결
  - **퍼블릭 액세스: 예** ← 노트북에서 접속하려면 필수
  - VPC 보안 그룹: **새로 생성** (이름 `homeobject-sg`)
- **추가 구성 → DB 파라미터 그룹: `homeobject-params`** ← 1번에서 만든 것
- 생성 → 상태가 "사용 가능"이 될 때까지 5~10분 기다리기

### 보안 그룹에서 3306 포트 열기
RDS → 만든 DB 클릭 → **연결 및 보안** 탭 → VPC 보안 그룹 클릭 → **인바운드 규칙 편집**
- 유형: **MYSQL/Aurora** (포트 3306) / 소스: **내 IP**
- 팀원도 접속해야 하면 팀원 IP를 규칙으로 추가하세요.

### 엔드포인트 확인
**연결 및 보안** 탭의 **엔드포인트** (예: `homeobject-db.xxxx.ap-northeast-2.rds.amazonaws.com`)를 복사해 둡니다.

> 이미 RDS를 만들었는데 파라미터 그룹을 기본값으로 만들었다면: DB 선택 → **수정** → 추가 구성에서 파라미터 그룹을 `homeobject-params` 로 바꾸고 **즉시 적용** → 상태가 바뀌면 **작업 → 재부팅**.

---

## 3. Workbench로 테이블과 샘플 데이터 만들기

1. Workbench 실행 → MySQL Connections 옆 **⊕**
   - Hostname: RDS 엔드포인트 / Port: 3306 / Username: admin
   - **Test Connection** → 비밀번호 입력 → 성공 확인 → OK
2. 접속 후 **File → Open SQL Script → `sql/schema.sql`** → 번개 아이콘(⚡ Execute)
3. 이어서 **`sql/seed.sql`** 도 열어서 ⚡ 실행
4. 왼쪽 SCHEMAS 새로고침 → `homeobject` 안에 테이블 8개, 뷰 1개가 보이면 성공

> **ERD 만들기 (보고서용)**: Workbench 메뉴 **Database → Reverse Engineer** → `homeobject` 선택 → 끝까지 Next → ERD가 자동으로 그려집니다. **File → Export → Export as PNG** 로 저장하세요.

---

## 4. 서버 실행

```bash
# 1) 프로젝트 폴더에서
npm install

# 2) .env.example 을 복사해서 .env 로 이름 바꾸고, RDS 정보 입력
#    DB_HOST=엔드포인트, DB_USER=admin, DB_PASSWORD=마스터 암호

# 3) RDS 연결 확인 (테이블, 트리거 목록이 나오면 성공)
npm run check-db

# 4) 서버 실행
npm start
```

브라우저에서 **http://localhost:3000** 접속

| 계정 | ID | 비밀번호 |
|---|---|---|
| 데모 (데이터 있음) | demo@homeobject.com | demo1234 |
| 가족 (데모네 집 구성원) | mom@homeobject.com | mom1234 |
| 관리자 | admin@homeobject.com | admin1234 |

---

## 5. 휴대폰으로 시연하기 (카메라 바코드 스캔)

휴대폰 카메라는 **HTTPS 주소에서만** 켜집니다. Cloudflare 무료 터널로 HTTPS 주소를 만듭니다. (계정 필요 없음)

1. cloudflared 설치
   - Windows: `winget install --id Cloudflare.cloudflared`
   - Mac: `brew install cloudflared`
2. 서버(`npm start`)를 켠 상태에서 새 터미널에
   ```bash
   cloudflared tunnel --url http://localhost:3000
   ```
3. 출력되는 `https://xxxx.trycloudflare.com` 주소를 휴대폰에서 열기
4. 휴대폰 브라우저 메뉴 → **홈 화면에 추가** → 앱처럼 실행됨
5. 노트북에서 `http://localhost:3000/barcodes.html` 을 열어 두고 휴대폰으로 바코드 스캔

> 터널 주소는 실행할 때마다 바뀝니다. 노트북 웹캠으로만 시연한다면 `localhost`에서도 카메라가 켜지니 터널 없이도 됩니다.

---

## 5-1. PC ↔ 휴대폰 연동 (QR)

PC에서 **물건 등록** 화면을 열면 오른쪽에 QR 코드가 나와요. 휴대폰 카메라로 찍으면 같은 계정으로 자동 로그인되고, 휴대폰이 바코드 스캐너가 돼요. 휴대폰에서 등록한 물건은 **PC 화면에 3초 안에 자동으로** 나타나요.

- 휴대폰이 열 수 있는 주소여야 해요. PC가 `localhost`로 접속 중이면 `.env` 에 `PUBLIC_URL=https://(EC2 또는 터널 주소)` 를 넣고 서버를 다시 켜세요. EC2 주소로 PC에서 접속하면 따로 설정할 필요 없어요.
- QR 코드는 10분 동안 한 번만 쓸 수 있어요 (`pair_tokens` 테이블).
- 이미 DB를 만들었다면 `sql/migrate_pair.sql` 만 Workbench에서 실행하면 돼요.

---

## 6. (선택) EC2에 배포하기

1. EC2 → 인스턴스 시작 → Amazon Linux 2023 / t2.micro 또는 t3.micro / 키 페어 생성
2. 보안 그룹 인바운드: SSH(22) 내 IP, 사용자 지정 TCP **3000** 위치 무관
3. RDS 보안 그룹 인바운드에 **EC2의 보안 그룹**을 소스로 3306 추가
4. 접속 후
   ```bash
   sudo dnf install -y nodejs git
   # 프로젝트 업로드 (git clone 또는 scp)
   cd homeobject && npm install
   nano .env        # RDS 정보 입력
   npm install -g pm2 && pm2 start server.js --name homeobject
   ```
5. `http://EC2퍼블릭IP:3000` 접속. 휴대폰 카메라가 필요하면 EC2에서도 5번의 cloudflared를 쓰면 됩니다.

---

## 7. 문제 해결

| 증상 | 해결 |
|---|---|
| `ETIMEDOUT` / 연결 안 됨 | RDS **퍼블릭 액세스 = 예**인지, 보안 그룹 3306 인바운드에 **내 IP**가 있는지 확인 (와이파이가 바뀌면 IP도 바뀜) |
| `Access denied` | `.env` 의 DB_USER / DB_PASSWORD 확인 |
| `Unknown database 'homeobject'` | Workbench에서 schema.sql 을 실행했는지 확인 |
| 트리거 생성 시 `Error 1419` | 1번 파라미터 그룹(`log_bin_trust_function_creators=1`)이 DB에 적용됐는지 확인 → 재부팅 후 schema.sql 다시 실행 |
| 날짜가 하루씩 어긋남 | 파라미터 그룹 `time_zone=Asia/Seoul` 확인 (서버는 연결마다 +09:00 으로 설정함) |
| 한글이 ??? 로 저장됨 | 파라미터 그룹 문자셋(utf8mb4) 확인 후 schema.sql 다시 실행 |
| 휴대폰에서 카메라가 안 켜짐 | HTTPS 주소(5번 터널)로 접속했는지 확인. 안 되면 "사진으로 스캔" 또는 번호 직접 입력 |

---

## 8. 프로젝트 구조

```
homeobject/
├── server.js              # Express 서버 시작, 라우터 연결, 1시간마다 알림 생성
├── db.js                  # RDS MySQL 커넥션 풀 (한국 시간 설정)
├── lib/util.js            # 비밀번호 해시(scrypt), 로그인 확인 미들웨어
├── routes/
│   ├── auth.js            # 회원가입, ID 중복 체크, 로그인/로그아웃, 정보 수정, 탈퇴
│   ├── households.js      # 집 공유 (초대 코드 참여, 집 전환, 구성원)
│   ├── products.js        # 바코드 조회, 제품 검색, 새 제품 등록
│   ├── items.js           # 물건 등록/조회/수정/개봉/사용/다 씀/폐기/교체 + 소진일 예측
│   ├── notifications.js   # 홈 요약, 알림 목록, 읽음 처리
│   ├── shopping.js        # 장보기 목록
│   ├── stats.js           # 월별 통계, 폐기 분석, 소진 주기
│   └── admin.js           # 관리자: 제품 승인/수정/삭제, 회원 목록
├── public/                # HTML 화면 (login, signup, home, items, add, alerts, shopping, stats, mypage, admin, barcodes)
│   ├── css/style.css
│   ├── js/common.js       # API 호출, 하단 탭바, 공통 함수
│   ├── js/item-sheet.js   # 물건 상세 바텀시트
│   ├── manifest.json, sw.js, icons/   # 홈 화면에 추가(PWA)
├── sql/schema.sql         # 테이블, 뷰, 트리거, 프로시저, 이벤트
├── sql/seed.sql           # 샘플 데이터
└── scripts/check-db.js    # RDS 연결 확인
```

---

## 9. 기능 목록

**1. 사용자 관리**
- 1.1 회원가입 (이름, ID(이메일), 비밀번호, 닉네임, 전화번호) / ID 중복 체크
- 1.2 로그인 / 로그아웃 (세션)
- 1.3 사용자 역할 구분: 일반 회원, 관리자 / 집 단위 역할: 집주인, 구성원
- 1.4 회원 정보 수정, 비밀번호 변경, 알림 기준일 설정, 탈퇴

**2. 제품(바코드) 정보 관리**
- 2.1 제품 등록·수정·삭제 (관리자) - 바코드, 제품명, 제조사, 카테고리, 관리 방식, 기본 일수, 개봉 후 일수, 보관 방법, 효능
- 2.2 바코드 스캔(카메라 / 사진) 또는 번호 입력으로 제품 조회
- 2.3 처음 보는 바코드는 사용자가 등록 → 관리자 승인 후 공용 제품으로 반영
- 2.4 제품 검색 (이름, 제조사, 효능)
- 2.5 제품 이미지: 기본 이미지 목록(`image_presets`)에서 골라 연결, 바코드로 인식하면 그 제품 사진이 자동 표시 (사진 파일 목록은 `IMAGE_LIST.md`)

**3. 우리 집 물건 관리** (식재료 · 생활용품 · 상비약)
- 3.1 집 만들기, 초대 코드로 가족·룸메이트와 공유
- 3.2 물건 등록 - 기한을 자동으로 미리 채워 주고, 사용자가 포장 날짜를 보고 확인·수정
- 3.3 관리 방식 3가지: **기한형**(소비기한) / **재고형**(소진 예상일) / **교체형**(교체 예정일)
- 3.4 개봉 처리 → 개봉 후 사용기한으로 기한 자동 단축 (트리거)
- 3.5 사용 처리 (일부 사용 시 수량 차감, 다 씀, 폐기, 교체)
- 3.6 목록 조회 - 종류별, 보관 위치별, 상태별(지남/임박/여유), 정렬, 상비약은 **증상으로 검색**
- 3.7 물건별 사용 이력 (누가 언제 등록/사용/개봉/폐기했는지)

**4. 기한 알림**
- 4.1 각 회원이 정한 기준일(예: 3일 전) 이내 물건 알림, 기한 지난 물건은 폐기 대상 알림
- 4.2 홈 화면 요약 (기한 지남 / 임박 / 보관 중 개수, 지금 챙겨야 할 물건)
- 4.3 알림함, 읽음 처리, 안 읽은 알림 뱃지
- 4.4 알림 자동 생성 (MySQL 이벤트 매일 + 서버 1시간마다 + 로그인 시)

**5. 통계 및 장보기**
- 5.1 월별 다 쓴 물건 vs 버린 물건 (개수, 금액, 폐기율)
- 5.2 자주 버리는 카테고리 분석
- 5.3 재고형 물건의 **실제 평균 소진 주기** 계산 → 다음 소진일 예측에 사용
- 5.4 장보기 목록 (다 쓴 재고형 물건 자동 추가 - 트리거, 가족 공유)

---

## 10. 보고서에 쓸 주요 SQL

| SQL | 위치 | 설명 |
|---|---|---|
| 이미지 대체 | schema.sql 뷰 | `COALESCE(p.image_key, c.default_image)` 로 제품 이미지가 없으면 카테고리 기본 이미지 사용 |
| `v_item_status` 뷰 | schema.sql | `DATEDIFF(due_date, CURDATE())` 로 D-day 와 상태(지남/임박/여유) 계산 |
| `trg_items_open` 트리거 | schema.sql | 개봉하면 `LEAST(기존 기한, 오늘 + 개봉 후 일수)` 로 기한 단축 |
| `trg_items_finish_to_shopping` 트리거 | schema.sql | 재고형 물건이 '다 씀'이 되면 장보기 목록에 자동 추가 (중복 방지 `NOT EXISTS`) |
| `sp_generate_notifications` 프로시저 | schema.sql | 집 구성원 × 물건을 JOIN 해 회원별 기준일로 알림 생성, `INSERT IGNORE` + UNIQUE 키로 하루 1번만 |
| `ev_daily_notifications` 이벤트 | schema.sql | 매일 0시 5분 프로시저 자동 실행 |
| 소진일 예측 | routes/items.js `predictDue` | `AVG(DATEDIFF(finished_date, purchase_date))` 로 우리 집 평균 사용 기간 계산 |
| 사용 처리 트랜잭션 | routes/items.js `/use` | `SELECT ... FOR UPDATE` 로 동시에 사용해도 수량이 꼬이지 않게 처리 |
| 회원가입 트랜잭션 | routes/auth.js `/signup` | 회원 + 집 + 구성원을 한 번에 저장, 실패하면 전부 취소 |
| 월별 통계 | routes/stats.js | `DATE_FORMAT` + `GROUP BY` + 조건부 `SUM(IF(...))` |
