// =====================================================================
// 물건 상세 바텀시트 (홈, 물건 목록에서 같이 사용)
//   showItemDetail(itemId, onChanged)
// =====================================================================
async function showItemDetail(itemId, onChanged, alertDays = 3) {
  let it;
  try { it = await api(`/api/items/${itemId}`); } catch (e) { return toast(e.message); }
  const active = it.status === 'ACTIVE';
  const t = it.manage_type;

  // 관리 방식에 따라 버튼이 달라짐
  let actions = '';
  if (active) {
    if (t === 'EXPIRY') {
      if (!it.is_opened) actions += `<button class="btn light" data-act="open">개봉했어요</button>`;
      actions += it.quantity > 1
        ? `<button class="btn light" data-act="use">1개 사용</button>`
        : `<button class="btn light" data-act="finish">다 먹었어요</button>`;
      if (it.quantity > 1) actions += `<button class="btn light" data-act="finish">전부 사용</button>`;
      actions += `<button class="btn red" data-act="dispose">버렸어요</button>`;
    } else if (t === 'STOCK') {
      if (it.quantity > 1) actions += `<button class="btn light" data-act="use">1개 사용</button>`;
      actions += `<button class="btn light" data-act="finish">다 썼어요 (장보기 추가)</button>`;
      actions += `<button class="btn red" data-act="dispose">버렸어요</button>`;
    } else {
      actions += `<button class="btn light" data-act="replace">새 것으로 교체했어요</button>`;
      actions += `<button class="btn red" data-act="dispose">버렸어요</button>`;
    }
    actions += `<button class="btn gray" data-act="edit">수정</button>`;
  }
  actions += `<button class="btn gray" data-act="delete">삭제</button>`;

  const logs = it.logs.map((l) =>
    `<li><span><b>${ACTION_LABEL[l.action]}</b>${l.quantity ? ` ${l.quantity}개` : ''} · ${esc(l.nickname || '-')}</span><span>${String(l.log_date).slice(0, 16)}</span></li>`
  ).join('') || '<li>기록 없음</li>';

  const sheet = openSheet(`
    <div style="display:flex;gap:12px;align-items:center;margin-bottom:14px">
      ${productImg(it.image, it.item_type, 'thumb lg')}
      <div style="flex:1">
        <h3>${esc(it.product_name)}</h3>
        <div class="muted"><span class="tag green">${TYPE_LABEL[it.item_type]}</span><span class="tag">${esc(it.category_name)}</span><span class="tag">${MANAGE_LABEL[t]}</span></div>
      </div>
      ${ddayBadge(it, alertDays)}
    </div>
    <div class="card">
      <dl class="kv">
        <dt>${DUE_LABEL[t]}</dt><dd>${it.due_date}</dd>
        <dt>${t === 'EXPIRY' ? '구매일' : '사용 시작일'}</dt><dd>${it.purchase_date}</dd>
        ${t === 'EXPIRY' ? `<dt>개봉</dt><dd>${it.is_opened ? `개봉함 (${it.opened_date || '-'})` : '미개봉'}</dd>` : ''}
        <dt>수량</dt><dd>${it.quantity}개</dd>
        <dt>보관 위치</dt><dd>${LOC_LABEL[it.location]}</dd>
        <dt>가격</dt><dd>${won(it.price)}</dd>
        ${it.efficacy ? `<dt>효능</dt><dd>${esc(it.efficacy)}</dd>` : ''}
        ${it.memo ? `<dt>메모</dt><dd>${esc(it.memo)}</dd>` : ''}
      </dl>
    </div>
    <div class="btn-grid mt12" id="sheetActions">${actions}</div>
    <div class="section-title"><h2>사용 이력</h2></div>
    <div class="card"><ul class="timeline">${logs}</ul></div>
  `);

  const done = (msg) => { toast(msg); closeSheet(); onChanged && onChanged(); };

  sheet.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', async () => {
    const act = b.dataset.act;
    try {
      if (act === 'open') {
        const r = await post(`/api/items/${itemId}/open`);
        done(r.dueDate !== r.before ? `개봉 처리! 기한이 ${r.dueDate}로 바뀌었어요.` : '개봉 처리했어요.');
      } else if (act === 'use') {
        done((await post(`/api/items/${itemId}/use`, { quantity: 1 })).message);
      } else if (act === 'finish') {
        done((await post(`/api/items/${itemId}/finish`)).message);
      } else if (act === 'dispose') {
        if (confirm('버린 것으로 처리할까요? (통계에 폐기로 기록돼요)')) done((await post(`/api/items/${itemId}/dispose`)).message);
      } else if (act === 'replace') {
        done((await post(`/api/items/${itemId}/replace`)).message);
      } else if (act === 'delete') {
        if (confirm('잘못 등록한 물건인가요? 기록까지 완전히 삭제돼요.')) done((await del(`/api/items/${itemId}`)).message);
      } else if (act === 'edit') {
        showEditForm(it, done);
      }
    } catch (e) { toast(e.message); }
  }));
}

function showEditForm(it, done) {
  const sheet = openSheet(`
    <h3>${esc(it.product_name)} 수정</h3>
    <form id="editForm" class="card mt12">
      <div class="field"><label>${DUE_LABEL[it.manage_type]}</label><input class="input" type="date" name="dueDate" value="${it.due_date}"></div>
      <div class="row">
        <div class="field"><label>수량</label><input class="input" type="number" min="0" name="quantity" value="${it.quantity}"></div>
        <div class="field"><label>가격(원)</label><input class="input" type="number" min="0" name="price" value="${it.price}"></div>
      </div>
      <div class="field"><label>보관 위치</label>
        <select class="select" name="location">
          ${Object.entries(LOC_LABEL).map(([k, v]) => `<option value="${k}" ${k === it.location ? 'selected' : ''}>${v}</option>`).join('')}
        </select>
      </div>
      <div class="field"><label>메모</label><input class="input" name="memo" value="${esc(it.memo || '')}"></div>
      <button class="btn">저장</button>
    </form>`);
  sheet.querySelector('#editForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try { done((await put(`/api/items/${it.item_id}`, f)).message); } catch (err) { toast(err.message); }
  });
}
