// time.html 의 페이지 스크립트. 전에는 HTML 안에 인라인으로 있었다.
// 파일로 빼 둔 이유: 문법 검사(node --check / eslint)가 되고, 에디터가 참조를 따라갈 수 있다.
// 싣는 순서: supabase → common → time-art(도트 그림·벽시계) → 이 파일.

buildChrome('time');
buildBackdrop('time');

const DAYNAME = ['일','월','화','수','목','금','토'];
const WHONAME = Object.assign({}, HERO_NAMES, { together:'둘 다' });  // 정본은 common.js
const KINDNAME = { school:'학교', academy:'학원', other:'그 밖' };
const DEFAULT_LEN = 40;              // 끝 시각을 안 적었을 때 (초등 한 교시)

let all = [];                        // 시간표 전부
let loadFailed = false;              // 못 읽어 왔다 — '비어 있어요'와 구별한다
let who = 'sua';                     // 격자에 띄울 아이
let anchor = new Date();             // 보고 있는 주 안의 아무 날
let editing = null;                  // 고치는 중인 행 (없으면 새로 넣는 중)
let editingGroup = [];               // 그 행과 요일만 다른 형제 줄들

// ---------- 날짜·시간 잔손질 ----------
const toMin = t => { const p = String(t).split(':'); return (+p[0]) * 60 + (+p[1]); };
const hhmm  = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
const endOf = s => s.end_at ? toMin(s.end_at) : toMin(s.start_at) + DEFAULT_LEN;
// 시작만 적어 두면 언제 끝나는지 몰라 답답하다. 끝 시각이 있으면 같이 적는다.
const spanLabel = (s, sep) =>
  s.start_at.slice(0, 5) + (s.end_at ? (sep || '-') + s.end_at.slice(0, 5) : '');
const iso   = d => d.getFullYear() + '-' +
                   String(d.getMonth() + 1).padStart(2, '0') + '-' +
                   String(d.getDate()).padStart(2, '0');
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

// 주는 월요일에 시작한다
function weekStart(d){
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}

// 그 아이의, 그 날짜의 일정. 매주 오는 것과 그날 하루짜리를 한 줄로 섞어 돌려준다.
function itemsOn(date, whoKey){
  const ds = iso(date), wd = date.getDay();
  return all.filter(s => {
    if (s.who !== whoKey && s.who !== 'together') return false;
    if (s.on_date) return s.on_date === ds;
    if (s.weekday !== wd) return false;
    if (s.valid_from && ds < s.valid_from) return false;
    if (s.valid_to   && ds > s.valid_to)   return false;
    return true;
  }).sort((a, b) => toMin(a.start_at) - toMin(b.start_at) || a.title.localeCompare(b.title));
}

// 겹치는 것끼리 묶어 폭을 나눠 준다. 한 시간에 두 개가 잡혀도 서로 가리지 않는다.
function spread(items){
  const out = [];
  let group = [], groupEnd = -1;
  const flush = () => {
    group.forEach((it, i) => out.push({ it, slot:i, of:group.length }));
    group = []; groupEnd = -1;
  };
  items.forEach(it => {
    if (group.length && toMin(it.start_at) >= groupEnd) flush();
    group.push(it);
    groupEnd = Math.max(groupEnd, endOf(it));
  });
  flush();
  return out;
}

// ---------- 오늘 ----------
const minutesOf = d => d.getHours() * 60 + d.getMinutes();
const monthDay  = d => (d.getMonth() + 1) + '월\u00a0' + d.getDate() + '일';   // 월과 일이 두 줄로 안 갈라지게
// 130분 → '2시간 10분'. 안 끊기는 빈칸으로 묶어 줄이 바뀌어도 시간과 분이 안 갈라진다.
function lengthText(min){
  const h = Math.floor(min / 60), m = min % 60;
  return [h && h + '시간', (m || !h) && m + '분'].filter(Boolean).join('\u00a0');
}

function renderToday(){
  const now = new Date(), nowMin = minutesOf(now), hour = now.getHours();
  drawClock($('#clock'), now);
  $('#nowTime').textContent = (hour < 12 ? '오전 ' : '오후 ') + (hour % 12 || 12) + ':' + String(now.getMinutes()).padStart(2, '0');
  $('#nowDate').textContent = monthDay(now) + ' ' + DAYNAME[now.getDay()] + '요일';

  $('#today').innerHTML = ['sua', 'yona'].map(k => {
    const list = itemsOn(now, k);
    const card = (count, inner) => '<div class="tcard" data-k="' + k + '"><h3>' + WHONAME[k] + count + '</h3>' + inner + '</div>';
    if (!list.length) {
      return card('', '<div class="none">' + (loadFailed ? '일정을 불러오지 못했어요.' : '오늘은 잡힌 일정이 없어요.') + '</div>');
    }

    const rows = list.map(s => {
      const st = toMin(s.start_at), en = endOf(s);
      const cls = nowMin >= st && nowMin < en ? 'now' : (nowMin >= en ? 'past' : '');
      return '<li class="' + cls + '">' +
        '<b><i>' + s.start_at.slice(0, 5) + (s.end_at ? '부터' : '') + '</i>' +
          (s.end_at ? '<i>' + s.end_at.slice(0, 5) + '까지</i>' : '') + '</b>' +
        '<span><span class="nm">' + escapeHTML(s.title) + '</span>' +
          (s.place ? '<span class="pl">' + escapeHTML(s.place) + '</span>' : '') + '</span>' +
        (cls === 'now' ? '<span class="tag">지금</span>' : '') +
      '</li>';
    }).join('');

    // 쪽지 — 다음 일정이 있으면 그것, 없는데 아직 하는 중이면 언제 끝나는지, 둘 다 아니면 끝
    const next = list.find(s => toMin(s.start_at) > nowMin);
    const doing = list.filter(s => toMin(s.start_at) <= nowMin && endOf(s) > nowMin).sort((a, b) => endOf(a) - endOf(b)).pop();
    const memo = next ? '다음은 ' + escapeHTML(next.title) + ', ' + lengthText(toMin(next.start_at) - nowMin) + '\u00a0뒤'
      : doing ? escapeHTML(doing.title) + ' 끝나기까지 ' + lengthText(endOf(doing) - nowMin)
      : '오늘 일정은 다 끝났어요';
    return card('<small>오늘 ' + list.length + '개</small>', '<ul>' + rows + '</ul><div class="memo">' + memo + '</div>');
  }).join('');
}

// ---------- 한 주 ----------
function renderWeek(){
  const mon = weekStart(anchor);
  const todayStr = iso(new Date());

  // 이레를 다 편다. 주말에도 학원과 나들이가 있어서, 비어 있는 칸이 보이는 편이
  // "그날은 아무것도 없다"를 알려 준다.
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(mon, i);
    days.push({ d, list: itemsOn(d, who) });
  }

  $('#printTitle').innerHTML = '<h1>' + escapeHTML(WHONAME[who]) + ' 시간표, ' + monthDay(mon) + ' 주</h1>';
  $('#chartT').textContent = WHONAME[who] + ' 시간표';
  $('#chart').dataset.k = who;
  $('#wkLabel').textContent = monthDay(mon) + ' ~ ' + monthDay(addDays(mon, 6));
  $$('#whoPick [data-who]').forEach(b => {
    b.classList.toggle('on', b.dataset.who === who);
    b.setAttribute('aria-pressed', b.dataset.who === who);
  });

  // 시간축 범위 — 기본 08~17시에서 일정이 삐져나온 만큼만 넓힌다
  let lo = 8 * 60, hi = 17 * 60;
  days.forEach(({ list }) => list.forEach(s => {
    lo = Math.min(lo, toMin(s.start_at));
    hi = Math.max(hi, endOf(s));
  }));
  lo = Math.floor(lo / 60) * 60;
  hi = Math.ceil(hi / 60) * 60;

  // 칸에 최소 너비를 두지 않아 어느 화면에서나 이레가 가로로 다 들어온다.
  // 옆으로 밀어야 토요일이 보이면 "한 주 보기"가 아니게 된다.
  const narrow = window.innerWidth <= 640;          // time.html 의 좁은 화면 규칙과 같은 경계
  const HOUR = narrow ? 46 : 58;
  const GUT  = narrow ? 20 : 56;
  const H = (hi - lo) / 60 * HOUR;
  const grid = $('#grid');
  const colW = (grid.parentElement.clientWidth - GUT) / 7;
  grid.style.gridTemplateColumns = GUT + 'px repeat(7, minmax(0, 1fr))';
  // 빈 칸을 눌렀을 때 시각을 되계산하고, 1분마다 실을 옮길 때 쓴다
  grid.dataset.lo = lo;
  grid.dataset.hi = hi;
  grid.dataset.hour = HOUR;
  grid.dataset.today = todayStr;

  let html = '<div class="hcell"></div>';
  days.forEach(({ d }) => {
    const cls = ['hcell'];
    if (d.getDay() === 6) cls.push('sat');
    if (d.getDay() === 0) cls.push('sun');
    if (iso(d) === todayStr) cls.push('today');
    html += '<div class="' + cls.join(' ') + '">' + DAYNAME[d.getDay()] +
      '<small>' + (d.getMonth() + 1) + '/' + d.getDate() + '</small></div>';
  });

  // 시간 눈금. 빨간 실이 같은 줄에 끼어드니 둘째 줄은 자리를 못 박아 둔다(grid-area).
  html += '<div class="gut" style="grid-area:2 / 1; height:' + H + 'px">';
  for (let m = lo; m < hi; m += 60) {          // 마지막 줄은 칸 밖으로 삐져나가서 뺀다
    const label = narrow ? String(m / 60) : hhmm(m);   // 좁으면 시(時)만
    html += '<span style="top:' + ((m - lo) / 60 * HOUR + 3) + 'px">' + label + '</span>';
  }
  html += '</div>';

  // 한 시간마다 줄, 30분마다 옅은 줄
  const lines = 'linear-gradient(to bottom,transparent ' + (HOUR - 1) + 'px,rgba(47,42,36,.2) ' + (HOUR - 1) + 'px),' +
    'linear-gradient(to bottom,transparent ' + (HOUR / 2 - 1) + 'px,rgba(47,42,36,.08) ' + (HOUR / 2 - 1) + 'px ' + (HOUR / 2) + 'px,transparent ' + (HOUR / 2) + 'px)';

  days.forEach(({ d, list }, i) => {
    const cls = ['col'];
    if (iso(d) === todayStr) cls.push('today');
    if (isAdmin) cls.push('hot');
    const placed = spread(list);
    html += '<div class="' + cls.join(' ') + '" data-date="' + iso(d) + '" data-wd="' + d.getDay() + '"' +
      ' style="grid-area:2 / ' + (i + 2) + '; height:' + H + 'px; background-image:' + lines + '; background-size:100% ' + HOUR + 'px">' +
      placed.map((p, n) => paperHTML(p, placed.slice(n - p.slot, n - p.slot + p.of), { lo, HOUR, narrow, colW })).join('') +
      '</div>';
  });

  const at = days.findIndex(({ d }) => iso(d) === todayStr);
  if (at >= 0) html += '<div class="thread" style="grid-area:2 / 2 / 3 / ' + (at + 3) + '" hidden></div>';
  if (!days.some(x => x.list.length)) {
    html += '<div class="memo empty">' + (loadFailed ? '시간표를 불러오지 못했어요.'
      : all.length ? '이번 주는 비어 있어요.'
      : isAdmin ? '아직 시간표가 비어 있어요.<br>빈 칸을 눌러 첫 수업부터 채워&nbsp;보세요.'
      : '아직 시간표가 없어요.') + '</div>';
  }
  grid.innerHTML = html;
  // 밤늦은 일정이 있으면 세로로 길어져 인쇄할 때 두 장이 된다. 가로로 놓은 A4 한 장에 맞게 줄일 비율.
  $('#chart').style.setProperty('--print-zoom', Math.min(1, 690 / (H + 150)).toFixed(3));
  fitPapers();
  markNow();
}

// 일정 하나 = 색종이 한 장. group 은 같은 시간에 겹친 것들(자기 포함)이다.
function paperHTML({ it, slot, of }, group, { lo, HOUR, narrow, colW }){
  const st = toMin(it.start_at), en = endOf(it);
  const h = Math.max(20, (en - st) / 60 * HOUR - 3);

  // 폭을 나누면 한 글자도 안 들어갈 만큼 좁을 때는 비스듬히 포갠다.
  // 시작이 25분 넘게 벌어져 있어야 뒤 종이의 이름이 앞 종이 위로 나온다.
  const lap = of > 1 && colW / of < 44 &&
    group.every((g, i) => !i || toMin(g.it.start_at) - toMin(group[i - 1].it.start_at) >= 25);
  const w = lap ? 100 : 100 / of, shift = lap ? slot * 7 : 0;

  // 높이를 보고 적을 만큼만 적는다. 이름이 길어 넘치는 것은 fitPapers 가 마저 덜어 낸다.
  const showTime = h >= (narrow ? 40 : 44);
  const showEnd  = it.end_at && !lap && h >= (narrow ? 52 : of > 1 ? 80 : 54);
  const roomy = of === 1 && colW >= 96;      // 시작과 끝을 한 줄에 쓸 만큼 넓다
  let when = '';
  if (showTime) {
    when = roomy ? '<span>' + spanLabel(it) + '</span>'
      : '<span class="t">' + it.start_at.slice(0, 5) + '</span>' + (showEnd ? '<span class="t e">~' + it.end_at.slice(0, 5) + '</span>' : '');
  }
  const place = it.place && roomy && h >= 76 ? '<span>' + escapeHTML(it.place) + '</span>' : '';

  const cls = ['it', 'k-' + escapeHTML(it.kind)];
  if (it.on_date) cls.push('once');
  else if (h >= (narrow ? 60 : of > 1 ? 72 : 54)) cls.push('tape');
  if (of > 1) cls.push('half');
  if (lap) cls.push('lap');
  if (isAdmin) cls.push('editable');

  return '<button type="button" class="' + cls.join(' ') + '" data-id="' + it.id + '"' + (isAdmin ? '' : ' tabindex="-1"') +
    ' title="' + escapeHTML(spanLabel(it) + ' ' + it.title + (it.place ? ', ' + it.place : '')) + '"' +
    ' style="top:' + ((st - lo) / 60 * HOUR + 1) + 'px; height:' + h + 'px;' +
    ' left:calc(' + (lap ? 0 : slot * w) + '% + ' + ((narrow ? 1 : 3) + shift) + 'px);' +
    ' width:calc(' + w + '% - ' + ((narrow ? 2 : 7) + shift) + 'px)">' +
    '<b>' + escapeHTML(it.title) + '</b>' + when + place + '</button>';
}

// 색종이보다 글이 클 때 — 여백과 테이프를 걷고(snug), 장소·시각을 덜어 내고(시각은 왼쪽 눈금으로도 읽힌다),
// 그래도 넘치면 이름을 줄인다(tiny). 끝내 안 들어가는 이름은 글자 가운데가 아니라 줄 사이에서 자른다.
function fitPapers(){
  $$('#grid .it').forEach(el => {
    const over = () => el.scrollHeight > el.clientHeight + 1;
    const name = el.firstElementChild;
    const times = [...el.querySelectorAll('.t')];
    if (times.some(t => t.scrollWidth > el.clientWidth)) times.forEach(t => t.remove());
    if (!over()) return;
    el.classList.add('snug');
    el.classList.remove('tape');
    while (over() && el.lastElementChild !== name) el.lastElementChild.remove();
    if (!over()) return;
    el.classList.add('tiny');
    if (!over()) return;
    const line = parseFloat(getComputedStyle(name).lineHeight);
    name.style.maxHeight = Math.max(1, Math.floor(el.clientHeight / line)) * line + 'px';
  });
}

// 지금 — 빨간 실을 지금 시각에 걸고, 하고 있는 일정에 테두리를 두른다.
function markNow(){
  const grid = $('#grid'), nowMin = minutesOf(new Date());
  const thread = $('#grid .thread');
  if (!thread) return;                       // 다른 주를 보고 있다
  const lo = +grid.dataset.lo;
  thread.hidden = nowMin < lo || nowMin > +grid.dataset.hi;
  thread.style.setProperty('--y', (nowMin - lo) / 60 * grid.dataset.hour + 'px');
  $$('#grid .col.today .it').forEach(b => {
    const s = all.find(x => String(x.id) === b.dataset.id);
    b.classList.toggle('on', nowMin >= toMin(s.start_at) && nowMin < endOf(s));
  });
}

function render(){ renderToday(); renderWeek(); }

// 벽시계와 '지금' 표시는 시간이 지나면 틀려진다. 자정을 넘기면 오늘 칸도 옮긴다.
function tick(){
  if ($('#app').hidden) return;
  renderToday();
  if ($('#grid').dataset.today === iso(new Date())) markNow(); else renderWeek();
}

// ---------- 창을 연 동안 뒤로가기 막기 ----------
// 휴대폰에서 창을 열어 둔 채 뒤로가기를 누르면 쓰던 내용째로 페이지를 벗어난다.
// 창을 열 때 히스토리에 한 칸을 밀어 넣어, 뒤로가기가 그 칸을 대신 먹게 한다.
let sheetPushed = false;

function holdBack(){
  if (sheetPushed) return;
  sheetPushed = true;
  history.pushState({ sheet: 1 }, '');
}
function releaseBack(){
  if (!sheetPushed) return;
  sheetPushed = false;
  history.back();                 // 우리가 넣어 둔 칸을 되돌린다
}
window.addEventListener('popstate', () => {
  if (!sheetPushed) return;
  sheetPushed = false;            // 칸은 이미 빠졌으니 back 을 또 부르지 않는다
  $('#sheet').hidden = true;
  $('#copySheet').hidden = true;
  editing = null;
});
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  if (!$('#sheet').hidden) closeSheet();
  else if (!$('#copySheet').hidden) closeCopy();
});

// ---------- 넣고 고치기 (부모만) ----------
function openSheet(row, preset){
  editing = row || null;
  const s = row || {};
  $('#shTitle').textContent = row ? '일정 고치기' : '일정 넣기';
  $('#fWho').value   = s.who   || (preset && preset.who)   || who;
  $('#fKind').value  = s.kind  || (preset && preset.kind)  || 'school';
  $('#fTitle').value = s.title || '';
  $('#fPlace').value = s.place || '';
  $('#fNote').value  = s.note  || '';
  $('#fFrom').value  = s.valid_from || '';
  $('#fTo').value    = s.valid_to   || '';

  const mode = s.on_date ? 'd' : (row ? 'w' : (preset && preset.mode) || 'w');
  $('#fMode').value = mode;

  // 같은 일정이 요일만 달리해 여러 줄로 들어가 있으면 한 덩어리로 다룬다.
  // '학교'를 열면 월~금이 다 켜진 채로 뜨고, 끝 시각을 고치면 다섯 줄이 함께 바뀐다.
  editingGroup = row && row.weekday != null ? siblingsOf(row) : [];
  const on = editingGroup.length ? editingGroup.map(r => r.weekday)
           : (s.weekday != null ? [s.weekday]
           : (preset && preset.weekday != null ? [preset.weekday] : [1]));
  setWeekdays(on);

  $('#fDate').value = s.on_date || (preset && preset.date) || iso(new Date());
  syncMode();

  const start = s.start_at ? s.start_at.slice(0, 5) : (preset && preset.start) || '09:00';
  $('#fStart').value = start;
  // 새로 넣을 때는 끝 시각을 비워 둔다. 아래 길이 단추가 시작 시각에서부터
  // 쌓이도록 하려면 미리 채워 두면 안 된다.
  $('#fEnd').value = s.end_at ? s.end_at.slice(0, 5) : '';

  $('#fDel').hidden = !row;
  $('#fMsg').className = 'msg'; $('#fMsg').textContent = '';
  $('#sheet').hidden = false;
  holdBack();
  $('#fTitle').focus();
}
function closeSheet(){ $('#sheet').hidden = true; editing = null; editingGroup = []; releaseBack(); }
function closeCopy(){ $('#copySheet').hidden = true; releaseBack(); }

// 같은 일정인데 요일만 다른 줄들. 이름·장소·시각·학기가 모두 같아야 한 덩어리로 본다.
function siblingsOf(row){
  const same = r =>
    r.weekday != null && r.who === row.who && r.kind === row.kind &&
    r.title === row.title && (r.place || '') === (row.place || '') &&
    r.start_at === row.start_at && (r.end_at || '') === (row.end_at || '') &&
    (r.valid_from || '') === (row.valid_from || '') &&
    (r.valid_to || '') === (row.valid_to || '');
  return all.filter(same).sort((a, b) => a.weekday - b.weekday);
}

function pickedWeekdays(){
  return $$('#fWeekdays button.on').map(b => +b.dataset.wd).sort((a, b) => a - b);
}
function setWeekdays(list){
  const set = new Set(list);
  $$('#fWeekdays button').forEach(b => b.classList.toggle('on', set.has(+b.dataset.wd)));
  syncWeekdayNote();
}

// 저장을 누르면 무슨 일이 벌어지는지 미리 적어 준다.
// 특히 요일을 껐을 때 그 줄이 지워진다는 걸 누르기 전에 알아야 한다.
function syncWeekdayNote(){
  const note = $('#fWdNote');
  const picked = pickedWeekdays();
  if (!picked.length) {
    note.className = 'wd-note warn';
    note.textContent = '요일을 하나 이상 골라주세요.';
    return;
  }
  const names = picked.map(w => DAYNAME[w]).join('·');
  const had = new Set(editingGroup.map(r => r.weekday));
  const gone = [...had].filter(w => !picked.includes(w));
  note.className = 'wd-note' + (gone.length ? ' warn' : '');
  note.textContent = names + ' ' + picked.length + '개 요일에 저장돼요.' +
    (gone.length ? '  ' + gone.map(w => DAYNAME[w]).join('·') + '요일은 지워집니다.' : '');
}

$('#fWeekdays').addEventListener('click', e => {
  const b = e.target.closest('[data-wd]');
  if (!b) return;
  b.classList.toggle('on');
  syncWeekdayNote();
});
$('#fWdQuick').addEventListener('click', e => {
  const b = e.target.closest('[data-preset]');
  if (!b) return;
  const p = b.dataset.preset;
  setWeekdays(p === 'weekday' ? [1,2,3,4,5] : p === 'weekend' ? [0,6] : [0,1,2,3,4,5,6]);
});

// '매주'냐 '그날 하루만'이냐에 따라 고르개를 바꿔 끼운다
function syncMode(){
  const daily = $('#fMode').value === 'd';
  $('#fWeekBox').hidden = daily;
  $('#fDateBox').hidden = !daily;
  // 하루짜리에는 학기가 없다
  $('#fFrom').disabled = $('#fTo').disabled = daily;
}
$('#fMode').addEventListener('change', syncMode);

// 끝 시각을 손으로 계산하지 않도록. 누를 때마다 그만큼 뒤로 밀린다 —
// 9시에서 30분을 세 번 누르면 10시 30분. 지우고 다시 하려면 '비우기'.
$('#fQuick').innerHTML =
  [30, 60, 120].map(n =>
    '<button type="button" data-len="' + n + '">' +
    (n < 60 ? n + '분' : (n / 60) + '시간') + '</button>').join('') +
  '<button type="button" data-clear="1">비우기</button>';

$('#fQuick').addEventListener('click', e => {
  const clear = e.target.closest('[data-clear]');
  if (clear) { $('#fEnd').value = ''; return; }
  const b = e.target.closest('[data-len]');
  const st = $('#fStart').value;
  if (!b || !st) return;
  const end = $('#fEnd').value;
  // 이미 적힌 끝 시각이 있으면 거기서 이어 붙이고, 없으면 시작 시각에서 출발한다
  const from = (end && toMin(end) > toMin(st)) ? toMin(end) : toMin(st);
  $('#fEnd').value = hhmm(Math.min(23 * 60 + 59, from + (+b.dataset.len)));
});

// 저장이 도는 동안 단추를 잠근다 — 두 번 누르면 같은 줄이 두 개 들어갔다.
function lockWhile(btn, fn){
  return async function(ev){
    if (btn.disabled) return;
    btn.disabled = true;
    try { await fn.call(this, ev); } finally { btn.disabled = false; }
  };
}

$('#fSave').addEventListener('click', lockWhile($('#fSave'), async () => {
  const msg = $('#fMsg');
  const title = $('#fTitle').value.trim();
  if (!title) { msg.className = 'msg err'; msg.textContent = '이름을 적어주세요.'; return; }
  if (!$('#fStart').value) { msg.className = 'msg err'; msg.textContent = '시작 시각을 골라주세요.'; return; }

  const daily = $('#fMode').value === 'd';
  const endV = $('#fEnd').value;
  if (endV && toMin(endV) <= toMin($('#fStart').value)) {
    msg.className = 'msg err'; msg.textContent = '끝나는 시각이 시작보다 빨라요.'; return;
  }

  const picked = daily ? [] : pickedWeekdays();
  if (!daily && !picked.length) {
    msg.className = 'msg err'; msg.textContent = '요일을 하나 이상 골라주세요.'; return;
  }

  const base = {
    who: $('#fWho').value,
    kind: $('#fKind').value,
    title,
    place: $('#fPlace').value.trim() || null,
    on_date: daily ? $('#fDate').value : null,
    start_at: $('#fStart').value,
    end_at: endV || null,
    valid_from: daily ? null : ($('#fFrom').value || null),
    valid_to:   daily ? null : ($('#fTo').value   || null),
    note: $('#fNote').value.trim() || null,
  };

  msg.className = 'msg'; msg.textContent = '저장 중...';

  // 하루짜리는 예전과 같다 — 한 줄이면 한 줄.
  if (daily) {
    const row = Object.assign({ weekday: null }, base);
    const { error } = editing
      ? await sb.from('schedules').update(row).eq('id', editing.id)
      : await sb.from('schedules').insert(row);
    if (error) { msg.className = 'msg err'; msg.textContent = '저장 실패: ' + error.message; return; }
    closeSheet();
    await load();
    return;
  }

  // 매주 반복은 고른 요일의 수만큼 줄이 있어야 한다.
  // 이미 있던 줄은 고쳐 쓰고, 새로 고른 요일은 만들고, 끈 요일은 지운다.
  // 요일을 하나씩 다섯 번 넣지 않아도 되게 하려고 이렇게 둔다.
  const keep = editingGroup.filter(r => picked.includes(r.weekday));
  const drop = editingGroup.filter(r => !picked.includes(r.weekday));
  const fresh = picked.filter(w => !editingGroup.some(r => r.weekday === w));

  try {
    for (const r of keep) {
      const { error } = await sb.from('schedules')
        .update(Object.assign({ weekday: r.weekday }, base)).eq('id', r.id);
      if (error) throw error;
    }
    if (fresh.length) {
      const { error } = await sb.from('schedules')
        .insert(fresh.map(w => Object.assign({ weekday: w }, base)));
      if (error) throw error;
    }
    if (drop.length) {
      const { error } = await sb.from('schedules').delete().in('id', drop.map(r => r.id));
      if (error) throw error;
    }
  } catch (e) {
    msg.className = 'msg err'; msg.textContent = '저장 실패: ' + ((e && e.message) || e);
    return;
  }

  closeSheet();
  await load();
}));

$('#fDel').addEventListener('click', async () => {
  if (!editing) return;
  // 요일만 다른 형제 줄이 있으면 몇 개가 사라지는지 먼저 알려준다
  const ids = editingGroup.length ? editingGroup.map(r => r.id) : [editing.id];
  const j = typeof josa === 'function' ? josa(editing.title, '을', '를') : '을(를)';
  const what = ids.length > 1
    ? '"' + editing.title + '" ' + j + ' ' + editingGroup.map(r => DAYNAME[r.weekday]).join('·') +
      ' 요일에서 모두 지울까요? (' + ids.length + '개)'
    : '"' + editing.title + '" ' + j + ' 지울까요?';
  if (!confirm(what)) return;
  const { error } = await sb.from('schedules').delete().in('id', ids);
  if (error) {
    $('#fMsg').className = 'msg err'; $('#fMsg').textContent = '지우지 못했어요: ' + error.message; return;
  }
  closeSheet();
  await load();
});

$('#fCancel').addEventListener('click', closeSheet);
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') closeSheet(); });

// 격자를 눌러서 넣기 — 빈 칸을 누르면 그 요일 그 시각이 미리 채워진다
$('#grid').addEventListener('click', e => {
  if (!isAdmin) return;

  const it = e.target.closest('.it');
  if (it) {
    const row = all.find(s => String(s.id) === it.dataset.id);
    if (row) openSheet(row);
    return;
  }

  const col = e.target.closest('.col');
  if (!col) return;
  // 한 시간의 높이는 그릴 때 적어 둔 것을 쓴다. 따로 적었더니 폰에서 42 로 그리고 46 으로 재서 시각이 어긋났다.
  const HOUR = +$('#grid').dataset.hour;
  const lo = +$('#grid').dataset.lo;
  const y = e.clientY - col.getBoundingClientRect().top;
  const raw = lo + (y / HOUR) * 60;
  const start = Math.max(0, Math.min(23 * 60 + 30, Math.round(raw / 10) * 10));   // 10분 단위로 맞춤
  openSheet(null, {
    who,
    mode: 'w',
    weekday: +col.dataset.wd,
    date: col.dataset.date,
    start: hhmm(start),
  });
});

// ---------- 학기 넘기기 ----------
function openCopy(){
  $('#cpWho').value = who;
  $('#cpFrom').value = ''; $('#cpTo').value = '';
  $('#cpMsg').className = 'msg'; $('#cpMsg').textContent = '';
  const n = all.filter(s => s.weekday != null && (s.who === who || s.who === 'together')).length;
  $('#cpWhat').textContent = '매주 반복하는 일정 ' + n + '개가 대상이에요.';
  $('#copySheet').hidden = false;
  holdBack();
}
$('#cpWho').addEventListener('change', () => {
  const k = $('#cpWho').value;
  const n = all.filter(s => s.weekday != null && (s.who === k || s.who === 'together')).length;
  $('#cpWhat').textContent = '매주 반복하는 일정 ' + n + '개가 대상이에요.';
});
$('#cpCancel').addEventListener('click', closeCopy);
$('#copySheet').addEventListener('click', e => { if (e.target.id === 'copySheet') closeCopy(); });

$('#cpGo').addEventListener('click', async () => {
  const msg = $('#cpMsg');
  const from = $('#cpFrom').value, to = $('#cpTo').value;
  if (!from) { msg.className = 'msg err'; msg.textContent = '새 학기 시작일을 골라주세요.'; return; }
  if (to && to < from) { msg.className = 'msg err'; msg.textContent = '끝나는 날이 시작보다 빨라요.'; return; }

  const k = $('#cpWho').value;
  // 새 학기 시작일에 아직 살아 있는 반복 일정만 옮긴다
  const src = all.filter(s =>
    s.weekday != null && (s.who === k || s.who === 'together') &&
    (!s.valid_to || s.valid_to >= from));
  if (!src.length) { msg.className = 'msg err'; msg.textContent = '넘길 일정이 없어요.'; return; }

  msg.className = 'msg'; msg.textContent = '넘기는 중...';

  const copies = src.map(s => ({
    who:s.who, kind:s.kind, title:s.title, place:s.place, weekday:s.weekday,
    start_at:s.start_at, end_at:s.end_at, note:s.note,
    valid_from: from, valid_to: to || null,
  }));
  const ins = await sb.from('schedules').insert(copies);
  if (ins.error) { msg.className = 'msg err'; msg.textContent = '복사 실패: ' + ins.error.message; return; }

  // 원래 것은 새 학기 하루 전까지만 — 안 그러면 둘이 겹쳐 나온다
  const cut = iso(addDays(new Date(from + 'T00:00:00'), -1));
  const upd = await sb.from('schedules').update({ valid_to: cut }).in('id', src.map(s => s.id));
  if (upd.error) {
    msg.className = 'msg err';
    msg.textContent = '복사는 됐는데 예전 것 정리에 실패했어요: ' + upd.error.message;
    return;
  }

  closeCopy();
  await load();
});

// ---------- 화면 조립 ----------
$('#whoPick').addEventListener('click', e => {
  const b = e.target.closest('[data-who]');
  if (!b) return;
  who = b.dataset.who;
  renderWeek();
});
$('#printBtn').addEventListener('click', () => window.print());
$('#prevWk').addEventListener('click', () => { anchor = addDays(weekStart(anchor), -7); renderWeek(); });
$('#nextWk').addEventListener('click', () => { anchor = addDays(weekStart(anchor),  7); renderWeek(); });
$('#thisWk').addEventListener('click', () => { anchor = new Date(); renderWeek(); });

let resizeT;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { if (!$('#app').hidden) renderWeek(); }, 160);
});

async function load(){
  const { data, error } = await sb.from('schedules').select('*');
  loadFailed = !!error;
  all = error ? [] : (data || []);
  render();
  // 못 읽은 것을 「비어 있어요, 채워보세요」로 보여 주면 부모가 있는 시간표를 다시 넣게 된다.
  if (error) {
    console.error('시간표 로딩 오류:', error);
    $('#tools').innerHTML = '';
    $('#hint').textContent = '시간표를 불러오지 못했어요 — 인터넷을 확인하고 새로 고쳐 주세요.';
    return;
  }

  $('#tools').innerHTML = isAdmin
    ? '<button class="dot-btn primary small" id="addBtn">＋ 일정 넣기</button>' +
      '<button class="dot-btn small" id="copyBtn">학기 넘기기</button>'
    : '';
  // 비어 있을 때의 안내는 시간표 한가운데 쪽지가 한다(renderWeek)
  $('#hint').textContent = isAdmin && all.length
    ? '빈 칸을 누르면 그 시간에 바로 넣을 수 있어요. 이미 있는 일정을 누르면 고칩니다.'
    : '';

  if (isAdmin) {
    $('#addBtn').addEventListener('click', () => openSheet(null, { who, mode:'w', weekday:1, start:'09:00' }));
    $('#copyBtn').addEventListener('click', openCopy);
  }
}

function showGate(){
  const gate = $('#gate');
  gate.innerHTML = '';
  if (isLoggedIn) {
    $('#app').hidden = false;
    return true;
  }
  $('#app').hidden = true;
  gate.innerHTML =
    '<div class="cork"><div class="pinned notice"><span class="lock"></span>' +
    '<p class="why">시간표에는 아이가 몇 시에 어디 있는지가 그대로&nbsp;담겨&nbsp;있어요.<br>' +
    '그래서 이 쪽은 가족만 볼 수 있게 잠가&nbsp;두었습니다.</p></div></div>';
  mountLoginBox($('#gate .notice'), reboot);
  revealNow(gate);
  return false;
}

async function reboot(){
  await refreshAuth();
  if (showGate()) await load();
}

(async () => {
  await refreshAuth();
  if (showGate()) await load();
  initReveal();
  // 분이 바뀌는 때에 맞춰 1분마다. 덮어 둔 폰을 다시 켰을 때는 기다리지 않고 바로.
  (function next(){ setTimeout(() => { tick(); next(); }, 60050 - Date.now() % 60000); })();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
})();
