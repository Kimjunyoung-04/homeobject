// =====================================================================
// 모든 화면에서 같이 쓰는 함수들
// =====================================================================

// ---------- 서버 API 호출 ----------
async function api(url, options = {}) {
  const opt = { method: options.method || 'GET', headers: {}, credentials: 'same-origin' };
  if (options.body !== undefined) {
    opt.headers['Content-Type'] = 'application/json';
    opt.body = JSON.stringify(options.body);
  }
  const res = await fetch(url, opt);
  let data = null;
  try { data = await res.json(); } catch (e) { /* 응답 본문 없음 */ }
  if (res.status === 401 && !location.pathname.endsWith('login.html') && !location.pathname.endsWith('signup.html')) {
    location.href = '/login.html';
    throw new Error('로그인이 필요합니다.');
  }
  if (!res.ok) {
    const err = new Error((data && data.message) || '요청에 실패했습니다.');
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}
const post = (url, body = {}) => api(url, { method: 'POST', body });
const put = (url, body = {}) => api(url, { method: 'PUT', body });
const del = (url, body) => api(url, { method: 'DELETE', body });

// ---------- 화면 도우미 ----------
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function toast(msg) {
  let t = $('#toast');
  if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(t._timer);
  t._timer = setTimeout(() => t.classList.remove('show'), 2200);
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function addDaysStr(dateStr, n) {
  const d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function won(n) { return Number(n || 0).toLocaleString('ko-KR') + '원'; }
function shortDate(s) { if (!s) return '-'; const [y, m, d] = String(s).slice(0, 10).split('-'); return `${Number(m)}.${Number(d)}`; }

// ---------- 라벨 ----------
const TYPE_LABEL = { FOOD: '식재료', HOUSEHOLD: '생활용품', MEDICINE: '상비약' };
const TYPE_DEFAULT_IMAGE = { FOOD: 'food_default', HOUSEHOLD: 'household_default', MEDICINE: 'medicine_default' };

// ---------- 제품 이미지 ----------
// public/images/items/{image_key}.jpg 를 보여주고, 파일이 없으면 종류별 기본 이미지로 대체
function productImg(imageKey, itemType, cls = 'thumb') {
  const fallback = `/images/items/${TYPE_DEFAULT_IMAGE[itemType] || 'food_default'}.jpg`;
  const src = imageKey ? `/images/items/${encodeURIComponent(imageKey)}.jpg` : fallback;
  return `<div class="${cls}"><img src="${src}" alt="" loading="lazy" onerror="this.onerror=null;this.src='${fallback}'"></div>`;
}

// ---------- 선 아이콘 (SVG) ----------
const ICON_PATHS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  box: '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.7 12.3a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.2L21 7H6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  bell: '<path d="M6 9a6 6 0 1 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9"/><path d="M10 20a2 2 0 0 0 4 0"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.8"/><path d="m21 16-5-5-9 9"/>',
  barcode: '<path d="M4 6v12M7 6v12M10 6v12M14 6v12M17 6v12M20 6v12"/>',
  chevron: '<path d="m9 6 6 6-6 6"/>',
};
function icon(name, size = 22) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}
const MANAGE_LABEL = { EXPIRY: '기한형', STOCK: '재고형', REPLACE: '교체형' };
const DUE_LABEL = { EXPIRY: '소비기한', STOCK: '소진 예상일', REPLACE: '교체 예정일' };
const LOC_LABEL = { FRIDGE: '냉장', FREEZER: '냉동', ROOM: '실온' };
const ACTION_LABEL = { ADD: '등록', USE: '사용', OPEN: '개봉', FINISH: '다 씀', DISPOSE: '폐기', REPLACE: '교체' };

// D-day 뱃지
function ddayBadge(item, alertDays = 3) {
  if (item.status && item.status !== 'ACTIVE') {
    return `<span class="dday done">${item.status === 'USED' ? '다 씀' : '폐기'}</span>`;
  }
  const d = Number(item.d_day);
  if (d < 0) return `<span class="dday over">${item.manage_type === 'EXPIRY' ? `${-d}일 지남` : `D+${-d}`}</span>`;
  if (d === 0) return '<span class="dday over">D-day</span>';
  if (d <= alertDays) return `<span class="dday soon">D-${d}</span>`;
  return `<span class="dday ok">D-${d}</span>`;
}

// 물건 한 줄
function itemRow(it, alertDays) {
  const extra = it.manage_type === 'EXPIRY' && it.is_opened ? '<span class="tag blue">개봉</span>' : '';
  return `
    <button class="item ${it.status && it.status !== 'ACTIVE' ? 'done' : ''}" data-id="${it.item_id}">
      ${productImg(it.image, it.item_type)}
      <div class="info">
        <div class="name">${esc(it.product_name)}</div>
        <div class="meta">${extra}<span class="tag">${LOC_LABEL[it.location]}</span>${esc(DUE_LABEL[it.manage_type])} ${shortDate(it.due_date)} · ${it.quantity}개</div>
      </div>
      ${ddayBadge(it, alertDays)}
    </button>`;
}

// ---------- 상단 메뉴바(PC) + 하단 탭바(휴대폰) ----------
function renderNav(active) {
  const tabs = [
    ['home', '/home.html', 'home', '홈'],
    ['items', '/items.html', 'box', '물건'],
    ['add', '/add.html', 'plus', '등록', 'plus'],
    ['shopping', '/shopping.html', 'cart', '장보기'],
    ['my', '/mypage.html', 'user', 'MY'],
  ];
  // 휴대폰: 하단 탭바
  const nav = document.createElement('nav');
  nav.className = 'bottom-nav';
  nav.innerHTML = tabs.map(([key, href, ico, label, cls]) =>
    `<a href="${href}" class="${key === active ? 'active' : ''} ${cls || ''}" aria-label="${label}"><span class="ico">${icon(ico, cls ? 26 : 22)}</span>${cls ? '' : label}</a>`
  ).join('');
  document.body.appendChild(nav);

  // PC: 상단 메뉴바
  const menus = [['home', '/home.html', '홈'], ['items', '/items.html', '우리 집 물건'], ['shopping', '/shopping.html', '장보기'], ['stats', '/stats.html', '통계']];
  const header = document.createElement('header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="inner">
      <a class="brand" href="/home.html"><img src="/icons/icon-192.png" alt="">HomeObject</a>
      <nav>${menus.map(([key, href, label]) => `<a href="${href}" class="${key === active ? 'active' : ''}">${label}</a>`).join('')}</nav>
      <div class="right">
        <a class="btn small" href="/add.html">${icon('plus', 16)} 물건 등록</a>
        <a class="icon-btn" href="/alerts.html" aria-label="알림">${icon('bell', 20)}<span class="badge-dot bell-badge" style="display:none"></span></a>
        <a class="icon-btn" href="/mypage.html" aria-label="마이페이지">${icon('user', 20)}</a>
      </div>
    </div>`;
  const app = document.querySelector('.app');
  app.parentNode.insertBefore(header, app);
  loadBellBadge();
}

// 상단 알림 버튼에 종 아이콘 넣기
document.addEventListener('DOMContentLoaded', () => {
  $$('.icon-btn[data-icon]').forEach((el) => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon, 21)));
});

async function loadBellBadge() {
  const els = $$('#bellBadge, .bell-badge');
  if (!els.length) return;
  try {
    const s = await api('/api/notifications/summary');
    els.forEach((el) => {
      if (s.unread > 0) { el.textContent = s.unread > 99 ? '99+' : s.unread; el.style.display = 'grid'; }
      else el.style.display = 'none';
    });
  } catch (e) { els.forEach((el) => { el.style.display = 'none'; }); }
}

// ---------- 바텀시트 ----------
function openSheet(html) {
  let bd = $('#sheetBackdrop');
  let sh = $('#sheet');
  if (!bd) {
    bd = document.createElement('div'); bd.id = 'sheetBackdrop'; bd.className = 'sheet-backdrop';
    sh = document.createElement('div'); sh.id = 'sheet'; sh.className = 'sheet';
    document.body.append(bd, sh);
    bd.addEventListener('click', closeSheet);
  }
  sh.innerHTML = `<div class="grabber"></div>${html}`;
  bd.classList.add('show');
  requestAnimationFrame(() => sh.classList.add('show'));
  return sh;
}
function closeSheet() {
  $('#sheet')?.classList.remove('show');
  $('#sheetBackdrop')?.classList.remove('show');
}

// ---------- PWA (홈 화면에 추가) ----------
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
