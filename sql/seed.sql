-- =====================================================================
--  샘플 데이터 (schema.sql 실행 후 실행)
--  날짜는 CURDATE() 기준으로 넣어서, 언제 실행해도 "임박/만료" 데이터가 생깁니다.
--  ※ 바코드 번호는 시연용 가짜 번호입니다. (public/barcodes.html 에서 화면에 띄워 스캔 가능)
--
--  샘플 계정
--   관리자 : admin@homeobject.com / admin1234
--   데모   : demo@homeobject.com  / demo1234   (데모네 집 - 초대코드 HOME01)
--   가족   : mom@homeobject.com   / mom1234    (데모네 집 구성원)
-- =====================================================================
USE homeobject;

-- 회원 (비밀번호는 Node.js crypto.scrypt 해시)
INSERT INTO users (user_id, login_id, password_hash, name, nickname, phone, alert_days, role) VALUES
(1, 'admin@homeobject.com', 'd31b6533d5cd45fc6298c683152c392c:5a5e88e301ecfe51b62c6e71c3295b5b0b17b892db53e81cb7d6bcc1d2d83484bf9cdc61654be392bc2beb2e0fa9b441d4e2d18a78346486a508332589bd586b', '관리자', '관리자', '010-0000-0000', 3, 'ADMIN'),
(2, 'demo@homeobject.com',  'a4079d9b8bb88e1ddf5dd84f4a5f03d9:7818bd09917f85e6634fc88f0fd7a5a82d59a0e4f9005081da79b26b992eb9512dbe20114d5505a88565c5f336fe06d19ed85f5186f66ad55f734fd47cda90cd', '김데모', '데모', '010-1234-5678', 3, 'USER'),
(3, 'mom@homeobject.com',   '5b5d8a6e2ea6915f857bc59dbc2db429:1fd420c2fa31052d4d7c8debe564021f4edc8b560ad1c09ef3ca46bd6dce7a5d2d32b37d23bcc272a392f9cac2ec353ed4af1f9b30b4d6697334416612687de1', '이엄마', '엄마', '010-8765-4321', 5, 'USER');

INSERT INTO households (household_id, name, invite_code, owner_id) VALUES
(1, '관리자의 집', 'ADMIN1', 1),
(2, '데모네 집',   'HOME01', 2);

INSERT INTO household_members (household_id, user_id, member_role) VALUES
(1, 1, 'OWNER'),
(2, 2, 'OWNER'),
(2, 3, 'MEMBER');

-- 기본 이미지 목록 (public/images/items/{image_key}.jpg)
INSERT INTO image_presets (image_key, label, item_type, sort_order) VALUES
('food_default', '식재료', 'FOOD', 1),
('vegetable', '채소', 'FOOD', 2),
('fruit', '과일', 'FOOD', 3),
('beef', '소고기', 'FOOD', 4),
('pork', '돼지고기', 'FOOD', 5),
('chicken', '닭고기', 'FOOD', 6),
('lamb', '양고기', 'FOOD', 7),
('fish', '생선', 'FOOD', 8),
('seafood', '해산물', 'FOOD', 9),
('milk', '우유', 'FOOD', 10),
('yogurt', '요거트', 'FOOD', 11),
('cheese', '치즈', 'FOOD', 12),
('egg', '계란', 'FOOD', 13),
('tofu', '두부', 'FOOD', 14),
('bread', '빵', 'FOOD', 15),
('kimchi', '김치·반찬', 'FOOD', 16),
('frozen', '냉동식품', 'FOOD', 17),
('noodle', '라면·면', 'FOOD', 18),
('rice', '쌀·곡물', 'FOOD', 19),
('juice', '주스', 'FOOD', 20),
('drink', '음료·생수', 'FOOD', 21),
('sauce', '소스·장류', 'FOOD', 22),
('onion', '양파·마늘', 'FOOD', 23),
('household_default', '생활용품', 'HOUSEHOLD', 1),
('tissue', '두루마리 휴지', 'HOUSEHOLD', 2),
('kitchen_towel', '키친타월', 'HOUSEHOLD', 3),
('wet_tissue', '물티슈', 'HOUSEHOLD', 4),
('shampoo', '샴푸', 'HOUSEHOLD', 5),
('bodywash', '바디워시', 'HOUSEHOLD', 6),
('toothpaste', '치약', 'HOUSEHOLD', 7),
('toothbrush', '칫솔', 'HOUSEHOLD', 8),
('dish_soap', '주방세제', 'HOUSEHOLD', 9),
('detergent', '세탁세제', 'HOUSEHOLD', 10),
('softener', '섬유유연제', 'HOUSEHOLD', 11),
('sponge', '수세미', 'HOUSEHOLD', 12),
('trash_bag', '종량제 봉투', 'HOUSEHOLD', 13),
('water_filter', '정수기 필터', 'HOUSEHOLD', 14),
('air_filter', '공기청정기 필터', 'HOUSEHOLD', 15),
('razor', '면도기', 'HOUSEHOLD', 16),
('cream', '화장품·크림', 'HOUSEHOLD', 17),
('sunscreen', '선크림', 'HOUSEHOLD', 18),
('lens_solution', '렌즈 세척액', 'HOUSEHOLD', 19),
('medicine_default', '상비약', 'MEDICINE', 1),
('painkiller', '해열진통제', 'MEDICINE', 2),
('cold_medicine', '감기약', 'MEDICINE', 3),
('digestive', '소화제', 'MEDICINE', 4),
('diarrhea', '지사제', 'MEDICINE', 5),
('syrup', '시럽약', 'MEDICINE', 6),
('allergy', '알레르기약', 'MEDICINE', 7),
('ointment', '상처 연고', 'MEDICINE', 8),
('bandage', '밴드', 'MEDICINE', 9),
('patch', '파스', 'MEDICINE', 10),
('disinfectant', '소독약', 'MEDICINE', 11);

-- 카테고리 (default_image: 제품 이미지가 없을 때 보여줄 기본 이미지)
INSERT INTO categories (category_id, name, item_type, default_image) VALUES
(1,  '유제품',       'FOOD',      'milk'),
(2,  '육류·생선',    'FOOD',      'pork'),
(3,  '채소·과일',    'FOOD',      'vegetable'),
(4,  '음료',         'FOOD',      'drink'),
(5,  '소스·양념',    'FOOD',      'sauce'),
(6,  '가공식품',     'FOOD',      'food_default'),
(7,  '욕실용품',     'HOUSEHOLD', 'shampoo'),
(8,  '주방용품',     'HOUSEHOLD', 'dish_soap'),
(9,  '세탁·청소',    'HOUSEHOLD', 'detergent'),
(10, '위생·건강',    'HOUSEHOLD', 'tissue'),
(11, '화장품',       'HOUSEHOLD', 'cream'),
(12, '해열·진통',    'MEDICINE',  'painkiller'),
(13, '소화·위장',    'MEDICINE',  'digestive'),
(14, '감기·알레르기','MEDICINE',  'cold_medicine'),
(15, '상처·외용',    'MEDICINE',  'ointment');

-- 제품 (barcode, name, maker, category, manage_type, default_days, opened_days, storage, efficacy, image_key)
INSERT INTO products (product_id, barcode, name, maker, category_id, manage_type, default_days, opened_days, storage, efficacy, image_key) VALUES
-- 식재료 (기한형)
(1,  '8809990000012', '흰우유 900ml',         '샘플유업',   1, 'EXPIRY', 10,  3,    'FRIDGE',  NULL, 'milk'),
(2,  '8809990000029', '플레인 요거트 4입',    '샘플유업',   1, 'EXPIRY', 14,  2,    'FRIDGE',  NULL, 'yogurt'),
(3,  '8809990000036', '슬라이스 치즈 10매',   '샘플유업',   1, 'EXPIRY', 60,  7,    'FRIDGE',  NULL, 'cheese'),
(4,  '8809990000043', '돼지고기 앞다리 500g', '샘플정육',   2, 'EXPIRY', 4,   NULL, 'FRIDGE',  NULL, 'pork'),
(5,  '8809990000050', '냉동 닭가슴살 1kg',    '샘플푸드',   2, 'EXPIRY', 180, NULL, 'FREEZER', NULL, 'chicken'),
(6,  '8809990000067', '두부 300g',            '샘플식품',   6, 'EXPIRY', 10,  2,    'FRIDGE',  NULL, 'tofu'),
(7,  '8809990000074', '계란 15구',            '샘플농장',   3, 'EXPIRY', 21,  NULL, 'FRIDGE',  NULL, 'egg'),
(8,  '8809990000081', '양파 1.5kg',           '샘플농산',   3, 'EXPIRY', 30,  NULL, 'ROOM',    NULL, 'onion'),
(9,  '8809990000098', '오렌지주스 1L',        '샘플음료',   4, 'EXPIRY', 30,  5,    'FRIDGE',  NULL, 'juice'),
(10, '8809990000104', '고추장 500g',          '샘플장류',   5, 'EXPIRY', 365, 90,   'FRIDGE',  NULL, 'sauce'),
(11, '8809990000111', '식빵',                 '샘플베이커리',6,'EXPIRY', 5,   NULL, 'ROOM',    NULL, 'bread'),
(12, '8809990000128', '냉동 만두 1kg',        '샘플푸드',   6, 'EXPIRY', 270, NULL, 'FREEZER', NULL, 'frozen'),
(13, '8809990000135', '김치 1kg',             '샘플식품',   6, 'EXPIRY', 60,  NULL, 'FRIDGE',  NULL, 'kimchi'),
-- 생활용품 (재고형)
(14, '8809990000142', '두루마리 휴지 30롤',   '샘플제지',   10, 'STOCK',  60,  NULL, 'ROOM', NULL, 'tissue'),
(15, '8809990000159', '샴푸 1000ml',          '샘플코스',   7,  'STOCK',  60,  NULL, 'ROOM', NULL, 'shampoo'),
(16, '8809990000166', '치약 3입',             '샘플코스',   7,  'STOCK',  45,  NULL, 'ROOM', NULL, 'toothpaste'),
(17, '8809990000173', '바디워시 900ml',       '샘플코스',   7,  'STOCK',  60,  NULL, 'ROOM', NULL, 'bodywash'),
(18, '8809990000180', '주방세제 1L',          '샘플리빙',   8,  'STOCK',  30,  NULL, 'ROOM', NULL, 'dish_soap'),
(19, '8809990000197', '키친타월 4롤',         '샘플제지',   8,  'STOCK',  28,  NULL, 'ROOM', NULL, 'kitchen_towel'),
(20, '8809990000203', '세탁세제 3L',          '샘플리빙',   9,  'STOCK',  50,  NULL, 'ROOM', NULL, 'detergent'),
(21, '8809990000210', '섬유유연제 2L',        '샘플리빙',   9,  'STOCK',  45,  NULL, 'ROOM', NULL, 'softener'),
(22, '8809990000227', '물티슈 100매',         '샘플제지',   10, 'STOCK',  7,   NULL, 'ROOM', NULL, 'wet_tissue'),
(23, '8809990000234', '종량제 봉투 20L 10매', '샘플구청',   9,  'STOCK',  14,  NULL, 'ROOM', NULL, 'trash_bag'),
-- 생활용품 (교체주기형)
(24, '8809990000241', '칫솔',                 '샘플코스',   7,  'REPLACE', 90,  NULL, 'ROOM', NULL, 'toothbrush'),
(25, '8809990000258', '수세미',               '샘플리빙',   8,  'REPLACE', 21,  NULL, 'ROOM', NULL, 'sponge'),
(26, '8809990000265', '정수기 필터',          '샘플워터',   8,  'REPLACE', 60,  NULL, 'ROOM', NULL, 'water_filter'),
(27, '8809990000272', '공기청정기 필터',      '샘플에어',   9,  'REPLACE', 180, NULL, 'ROOM', NULL, 'air_filter'),
(28, '8809990000289', '면도날 4입',           '샘플코스',   7,  'REPLACE', 21,  NULL, 'ROOM', NULL, 'razor'),
-- 생활용품 (기한형 - 화장품)
(29, '8809990000296', '선크림 50ml',          '샘플뷰티',   11, 'EXPIRY', 730, 180,  'ROOM', NULL, 'sunscreen'),
(30, '8809990000302', '수분 크림 50ml',       '샘플뷰티',   11, 'EXPIRY', 730, 365,  'ROOM', NULL, 'cream'),
(31, '8809990000319', '렌즈 세척액 360ml',    '샘플아이',   10, 'EXPIRY', 730, 90,   'ROOM', NULL, 'lens_solution'),
-- 상비약 (기한형)
(32, '8809990000326', '해열진통제 10정',      '샘플제약',   12, 'EXPIRY', 1095, NULL, 'ROOM', '두통, 치통, 생리통, 발열, 근육통', 'painkiller'),
(33, '8809990000333', '어린이 해열시럽',      '샘플제약',   12, 'EXPIRY', 730,  30,   'ROOM', '발열, 감기 몸살', 'syrup'),
(34, '8809990000340', '종합 소화제 10정',     '샘플제약',   13, 'EXPIRY', 1095, NULL, 'ROOM', '소화불량, 더부룩함, 과식', 'digestive'),
(35, '8809990000357', '지사제 6캡슐',         '샘플제약',   13, 'EXPIRY', 1095, NULL, 'ROOM', '설사, 장염', 'diarrhea'),
(36, '8809990000364', '종합 감기약 10정',     '샘플제약',   14, 'EXPIRY', 1095, NULL, 'ROOM', '감기, 콧물, 코막힘, 기침, 인후통', 'cold_medicine'),
(37, '8809990000371', '알레르기약 10정',      '샘플제약',   14, 'EXPIRY', 1095, NULL, 'ROOM', '비염, 두드러기, 가려움, 알레르기', 'allergy'),
(38, '8809990000388', '상처 연고 10g',        '샘플제약',   15, 'EXPIRY', 1095, 180,  'ROOM', '상처, 화상, 찰과상, 2차 감염 예방', 'ointment'),
(39, '8809990000395', '일회용 밴드 30매',     '샘플제약',   15, 'EXPIRY', 1825, NULL, 'ROOM', '상처, 찰과상', 'bandage'),
(40, '8809990000401', '파스 5매',             '샘플제약',   15, 'EXPIRY', 1095, NULL, 'ROOM', '근육통, 타박상, 어깨결림, 삠', 'patch'),
-- 이미지 시연용 추가 제품
(41, '8809990000418', '한우 등심 300g', '샘플정육', 2, 'EXPIRY', 4, NULL, 'FRIDGE', NULL, 'beef'),
(42, '8809990000425', '양갈비 500g', '샘플정육', 2, 'EXPIRY', 5, NULL, 'FRIDGE', NULL, 'lamb'),
(43, '8809990000432', '손질 고등어 2마리', '샘플수산', 2, 'EXPIRY', 3, NULL, 'FRIDGE', NULL, 'fish'),
(44, '8809990000449', '냉동 새우 500g', '샘플수산', 2, 'EXPIRY', 180, NULL, 'FREEZER', NULL, 'seafood'),
(45, '8809990000456', '사과 5입', '샘플농산', 3, 'EXPIRY', 21, NULL, 'FRIDGE', NULL, 'fruit'),
(46, '8809990000463', '봉지라면 5입', '샘플식품', 6, 'EXPIRY', 150, NULL, 'ROOM', NULL, 'noodle'),
(47, '8809990000470', '백미 4kg', '샘플농산', 6, 'EXPIRY', 365, 90, 'ROOM', NULL, 'rice'),
(48, '8809990000487', '생수 2L 6입', '샘플음료', 4, 'EXPIRY', 365, 7, 'ROOM', NULL, 'drink'),
(49, '8809990000494', '상처 소독약 100ml', '샘플제약', 15, 'EXPIRY', 1095, 180, 'ROOM', '상처 소독, 찰과상', 'disinfectant');

-- ---------------------------------------------------------------------
-- 데모네 집(household 2) 현재 보관 중인 물건 (ACTIVE)
-- ---------------------------------------------------------------------
INSERT INTO items (household_id, product_id, quantity, price, location, purchase_date, due_date, is_opened, opened_date, registered_by, memo) VALUES
-- 식재료
(2, 1,  1, 2900,  'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 6 DAY),  DATE_ADD(CURDATE(), INTERVAL 1 DAY),  1, DATE_SUB(CURDATE(), INTERVAL 2 DAY), 2, '아침용'),
(2, 2,  2, 3500,  'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 4 DAY),  0, NULL, 2, NULL),
(2, 4,  1, 8900,  'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 3 DAY),  CURDATE(),                           0, NULL, 3, '김치찌개용'),
(2, 5,  1, 12900, 'FREEZER', DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 150 DAY),0, NULL, 2, NULL),
(2, 6,  1, 1800,  'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 12 DAY), DATE_SUB(CURDATE(), INTERVAL 2 DAY), 0, NULL, 3, NULL),
(2, 7,  10,6900,  'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 8 DAY),  DATE_ADD(CURDATE(), INTERVAL 13 DAY), 0, NULL, 3, NULL),
(2, 8,  1, 4900,  'ROOM',    DATE_SUB(CURDATE(), INTERVAL 5 DAY),  DATE_ADD(CURDATE(), INTERVAL 25 DAY), 0, NULL, 3, NULL),
(2, 10, 1, 7800,  'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 40 DAY), DATE_ADD(CURDATE(), INTERVAL 50 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 40 DAY), 3, NULL),
(2, 11, 1, 3200,  'ROOM',    DATE_SUB(CURDATE(), INTERVAL 3 DAY),  DATE_ADD(CURDATE(), INTERVAL 2 DAY),  1, DATE_SUB(CURDATE(), INTERVAL 3 DAY), 2, NULL),
(2, 12, 1, 9900,  'FREEZER', DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 250 DAY),0, NULL, 2, NULL),
(2, 13, 1, 11000, 'FRIDGE',  DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_ADD(CURDATE(), INTERVAL 45 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 15 DAY), 3, NULL),
-- 생활용품 (재고형: due_date = 소진 예상일)
(2, 14, 1, 15900, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 52 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY),  1, DATE_SUB(CURDATE(), INTERVAL 52 DAY), 2, NULL),
(2, 15, 1, 9900,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 40 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 20 DAY), 2, NULL),
(2, 16, 1, 5900,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 43 DAY), DATE_ADD(CURDATE(), INTERVAL 3 DAY),  1, DATE_SUB(CURDATE(), INTERVAL 43 DAY), 2, NULL),
(2, 18, 1, 4500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_ADD(CURDATE(), INTERVAL 20 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 10 DAY), 3, NULL),
(2, 20, 1, 13900, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 20 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 30 DAY), 3, NULL),
(2, 22, 3, 3000,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 6 DAY),  DATE_ADD(CURDATE(), INTERVAL 15 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 6 DAY), 2, NULL),
-- 생활용품 (교체형: due_date = 교체 예정일)
(2, 24, 1, 2500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 88 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY),  1, DATE_SUB(CURDATE(), INTERVAL 88 DAY), 2, '내 칫솔'),
(2, 25, 1, 1500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 25 DAY), DATE_SUB(CURDATE(), INTERVAL 4 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 25 DAY), 3, NULL),
(2, 26, 1, 19000, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_ADD(CURDATE(), INTERVAL 40 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 20 DAY), 2, NULL),
(2, 27, 1, 35000, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 100 DAY),DATE_ADD(CURDATE(), INTERVAL 80 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 100 DAY), 2, NULL),
-- 화장품
(2, 29, 1, 18000, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 170 DAY),DATE_ADD(CURDATE(), INTERVAL 10 DAY), 1, DATE_SUB(CURDATE(), INTERVAL 170 DAY), 2, NULL),
(2, 31, 1, 9800,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 88 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY),  1, DATE_SUB(CURDATE(), INTERVAL 88 DAY), 2, NULL),
-- 상비약
(2, 32, 8, 3000,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 400 DAY),DATE_ADD(CURDATE(), INTERVAL 600 DAY),1, DATE_SUB(CURDATE(), INTERVAL 300 DAY), 3, '거실 서랍'),
(2, 33, 1, 5500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 700 DAY),DATE_SUB(CURDATE(), INTERVAL 10 DAY),1, DATE_SUB(CURDATE(), INTERVAL 50 DAY), 3, '폐의약품 수거함에 버리기'),
(2, 34, 10,4000,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 200 DAY),DATE_ADD(CURDATE(), INTERVAL 800 DAY),0, NULL, 3, NULL),
(2, 36, 6, 4500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 1000 DAY),DATE_ADD(CURDATE(), INTERVAL 20 DAY),1, DATE_SUB(CURDATE(), INTERVAL 100 DAY), 3, NULL),
(2, 38, 1, 6000,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 300 DAY),DATE_ADD(CURDATE(), INTERVAL 500 DAY),1, DATE_SUB(CURDATE(), INTERVAL 30 DAY), 3, NULL),
(2, 39, 20,3500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 100 DAY),DATE_ADD(CURDATE(), INTERVAL 1700 DAY),1, DATE_SUB(CURDATE(), INTERVAL 100 DAY), 3, NULL);

-- ---------------------------------------------------------------------
-- 지난 3개월 동안 다 쓴(USED) / 버린(DISPOSED) 기록 → 통계, 소진 주기 예측용
-- ---------------------------------------------------------------------
INSERT INTO items (household_id, product_id, quantity, price, location, purchase_date, due_date, is_opened, status, finished_date, registered_by) VALUES
-- 휴지: 실제로는 약 50일마다 다 씀 (기본값 60일보다 빠름 → 예측이 50일로 바뀜)
(2, 14, 0, 15900, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 152 DAY), DATE_SUB(CURDATE(), INTERVAL 92 DAY),  1, 'USED', DATE_SUB(CURDATE(), INTERVAL 102 DAY), 2),
(2, 14, 0, 15900, 'ROOM', DATE_SUB(CURDATE(), INTERVAL 102 DAY), DATE_SUB(CURDATE(), INTERVAL 42 DAY),  1, 'USED', DATE_SUB(CURDATE(), INTERVAL 52 DAY),  2),
-- 치약: 약 40일
(2, 16, 0, 5900,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 123 DAY), DATE_SUB(CURDATE(), INTERVAL 78 DAY),  1, 'USED', DATE_SUB(CURDATE(), INTERVAL 83 DAY),  2),
(2, 16, 0, 5900,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 83 DAY),  DATE_SUB(CURDATE(), INTERVAL 38 DAY),  1, 'USED', DATE_SUB(CURDATE(), INTERVAL 43 DAY),  2),
-- 주방세제: 약 25일
(2, 18, 0, 4500,  'ROOM', DATE_SUB(CURDATE(), INTERVAL 60 DAY),  DATE_SUB(CURDATE(), INTERVAL 30 DAY),  1, 'USED', DATE_SUB(CURDATE(), INTERVAL 35 DAY),  3),
-- 식재료 다 먹은 것
(2, 1,  0, 2900,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 70 DAY), DATE_SUB(CURDATE(), INTERVAL 60 DAY), 1, 'USED', DATE_SUB(CURDATE(), INTERVAL 63 DAY), 2),
(2, 1,  0, 2900,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 40 DAY), DATE_SUB(CURDATE(), INTERVAL 30 DAY), 1, 'USED', DATE_SUB(CURDATE(), INTERVAL 33 DAY), 2),
(2, 7,  0, 6900,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 50 DAY), DATE_SUB(CURDATE(), INTERVAL 29 DAY), 0, 'USED', DATE_SUB(CURDATE(), INTERVAL 31 DAY), 3),
(2, 12, 0, 9900,  'FREEZER',DATE_SUB(CURDATE(), INTERVAL 80 DAY), DATE_ADD(CURDATE(), INTERVAL 190 DAY),0, 'USED', DATE_SUB(CURDATE(), INTERVAL 20 DAY), 2),
-- 버린 것 (기한 지나서 폐기)
(2, 3,  0, 4900,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 75 DAY), DATE_SUB(CURDATE(), INTERVAL 15 DAY), 1, 'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 14 DAY), 2),
(2, 6,  0, 1800,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 45 DAY), DATE_SUB(CURDATE(), INTERVAL 35 DAY), 0, 'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 33 DAY), 3),
(2, 11, 0, 3200,  'ROOM',   DATE_SUB(CURDATE(), INTERVAL 20 DAY), DATE_SUB(CURDATE(), INTERVAL 15 DAY), 1, 'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 13 DAY), 2),
(2, 9,  0, 3900,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 65 DAY), DATE_SUB(CURDATE(), INTERVAL 35 DAY), 1, 'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 34 DAY), 2),
(2, 4,  0, 8900,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 15 DAY), DATE_SUB(CURDATE(), INTERVAL 11 DAY), 0, 'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 9 DAY),  3),
(2, 2,  0, 3500,  'FRIDGE', DATE_SUB(CURDATE(), INTERVAL 95 DAY), DATE_SUB(CURDATE(), INTERVAL 81 DAY), 0, 'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 80 DAY), 2),
(2, 37, 0, 5000,  'ROOM',   DATE_SUB(CURDATE(), INTERVAL 1200 DAY),DATE_SUB(CURDATE(), INTERVAL 105 DAY),1,'DISPOSED', DATE_SUB(CURDATE(), INTERVAL 60 DAY), 3);

-- 사용 이력: 모든 물건에 '등록(ADD)' 이력 + 끝난 물건에 'FINISH/DISPOSE' 이력
INSERT INTO item_logs (item_id, user_id, action, quantity, log_date)
SELECT item_id, registered_by, 'ADD', GREATEST(quantity,1), purchase_date FROM items;

INSERT INTO item_logs (item_id, user_id, action, quantity, log_date)
SELECT item_id, registered_by, IF(status='USED','FINISH','DISPOSE'), 0, finished_date
FROM items WHERE status <> 'ACTIVE';

-- 장보기 목록
INSERT INTO shopping_list (household_id, product_id, name, quantity, auto_added, added_by) VALUES
(2, 21,   '섬유유연제 2L', 1, 0, 3),
(2, NULL, '대파',          1, 0, 3),
(2, 9,    '오렌지주스 1L', 2, 0, 2);

-- 알림 생성
CALL sp_generate_notifications();
