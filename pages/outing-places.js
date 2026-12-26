// 「나들이」(event/index.html)의 뒤쪽 짝 — 장소(가본 곳·가보고 싶은 곳), 지도, 탭, 첫 실행.
// 2026-09-18 이벤트 목록과 가볼 곳을 한 쪽으로 합치면서 wish-index.js 에서 이름을 바꿨다.
// 싣는 순서 — supabase → compress → pixel → common → outing-trips.js → outing-map.js(그림 지도) → 이 파일.
//
// 한 곳의 일생을 한 줄에 담는다: 가고 싶다(want) → 다녀옴(done).
// 다녀온 뒤에만 별과 한마디가 붙는다. 읽기는 누구나, 쓰기는 부모만 (표의 RLS 와 같은 선).
//
// 지도는 두 벌이다. 처음에는 그림 지도(outing-map.js 의 PAPER)가 펴지고, 「진짜 지도로 보기」를 누르면
// 그때 카카오 지도를 불러 같은 자리에 바꿔 놓는다(realMap). 카카오에는 나들이 기록이 사진 핀, 장소가 글자 핀이다.

buildChrome('event');
buildBackdrop('event');   // 배경 픽셀 겹 (common.js)

/* ---------- 탭 ----------
   전체 · 나들이 기록 · 가본 곳 · 가보고 싶은 곳. 목록과 지도가 함께 바뀐다.
   주소 뒤의 #trips·#done·#want 로도 열린다 — 옛 /wish/ 주소는 #want 로 넘어온다. */
const TABS = [['전체','all'], ['나들이 기록','trips'], ['가본 곳','done'], ['가보고 싶은 곳','want']];
let tab = 'all';
function currentTab(){ return tab; }
function tabFromHash(){
  const h = location.hash.replace('#', '');
  return TABS.some(t => t[1] === h) ? h : 'all';
}
function tabCount(v){
  if (v === 'trips') return TRIP_COUNT;
  if (v === 'done') return PLACES.filter(p => p.status === 'done').length;
  if (v === 'want') return PLACES.filter(p => p.status !== 'done').length;
  return null;
}
function syncTabs(){
  const box = $('#tabs');
  box.innerHTML = '';
  TABS.forEach(([label, v]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip' + (v === tab ? ' on' : '');
    const n = tabCount(v);
    b.textContent = label + (n === null ? '' : ' ' + n);
    b.setAttribute('aria-pressed', v === tab ? 'true' : 'false');
    b.addEventListener('click', () => setTab(v));
    box.appendChild(b);
  });
  $('#tripsPane').hidden = (tab === 'done' || tab === 'want');
  $('#placesPane').hidden = (tab === 'trips');
  // 만들기·넣기 상자는 제 탭에서만 편다. 「전체」에서는 건너가는 단추만 둔다.
  $('#new-event-box').style.display = (isAdmin && tab === 'trips') ? 'block' : 'none';
  $('#addBox').hidden = !(isAdmin && (tab === 'done' || tab === 'want'));
  $('#quickAdd').hidden = !(isAdmin && tab === 'all');
  $('#placesHead').hidden = (tab !== 'all');
}
function setTab(v, keepHash){
  tab = v;
  fState = (v === 'done' || v === 'want') ? v : 'all';
  shownCount = PAGE;
  if (!keepHash) history.replaceState(null, '', v === 'all' ? location.pathname + location.search : '#' + v);
  if (v === 'done' || v === 'want') $('#status').value = v;
  syncAddMode();
  syncTabs();
  renderEvents();
  render();
  PAPER.home();                 // 탭이 바뀌면 그림 지도는 전국으로 돌아간다
  redrawPins();
  summary();
}
window.addEventListener('hashchange', () => { const t = tabFromHash(); if (t !== tab) setTab(t, true); });

const CATS = ['전체', '먹거리', '자연', '체험', '숙소'];
const SORTS = [['최근 순','recent'], ['별 높은 순','stars'], ['이름 순','name'],
               ['이번 철 먼저','season']];
const SEASONS = ['아무때나', '봄', '여름', '가을', '겨울'];
const CAT_ICON = { 먹거리:'🍜', 자연:'🌳', 체험:'🎨', 숙소:'🏨' };

let PLACES = [];
let EVENT_LIST = [];          // 다녀옴으로 바꿀 때 고를 이벤트 목록
let fCat = '전체', fState = 'all', fSort = 'recent';
// 지도에 보이는 자리만 남길지. 지도를 옮기면 그때마다 다시 추린다.
let fInView = false;
// 또 가고 싶다고 해 놓고 오래 안 간 곳으로 치는 기준
const AGAIN_MONTHS = 6;
let openId = null, editId = null;

// 한 번에 서른 장까지만 그린다. 스물여덟 곳인 지금은 한 화면이지만, 곳이 쌓이면
// 사진과 카드가 함께 늘어 첫 그림이 무거워진다. 나머지는 눌러서 마저 부른다.
const PAGE = 30;
let shownCount = PAGE;
let map = null, mapDrawn = false;   // map 은 카카오 지도(단추를 눌러야 생긴다), mapDrawn 은 그림 지도를 폈는가
let realMap = false;                // 지금 카카오 지도를 보고 있는가
const pinEls = {};
// 지금 고른 곳. 지도는 움직일 때마다 핀을 새로 만들므로, 어느 것을 골랐는지
// 여기에 적어 두지 않으면 확대하는 순간 표시가 사라진다.
let focusedId = null;
// 카드를 고르면 지도가 들어가는 깊이. 동네가 보이는 정도다 —
// 더 당기면 어디쯤인지 알 수 없고, 덜 당기면 핀이 다시 묶인다.
const FOCUS_LEVEL = 5;

// 별은 하나뿐이라 평균을 낼 것이 없다. 0 이나 null 이면 「아직 안 매김」이다.
function score(p){ return p.stars > 0 ? p.stars : null; }
function starText(n, max){ return '★'.repeat(n) + '☆'.repeat(max - n); }
// 상태는 둘뿐이다. 「계획 중」을 따로 두었더니 언제 옮겨야 하는지가 애매해
// 손이 안 갔다 — 날을 잡기 전까지는 다 「가보고 싶은 곳」이다.
function stateLabel(s){ return s === 'done' ? '다녀옴' : '가보고 싶은 곳'; }
function iconOf(p){ return CAT_ICON[p.category] || '📍'; }

// 지금이 어느 계절인지. 12·1·2 를 겨울로 묶는다.
function nowSeason(){
  const m = new Date().getMonth() + 1;
  if (m === 12 || m <= 2) return '겨울';
  if (m <= 5) return '봄';
  if (m <= 8) return '여름';
  return '가을';
}

// 거리 재기(metersBetween)는 common.js 에 있다 — 이벤트 지도도 같은 것을 쓴다.
/* 가볼 곳 전용 작은 사본.
   ------------------------------------------------------------------
   공통 썸네일(THUMB_DIM)은 400px 이다. 이벤트 격자는 그만큼 크게 보여 주니 제값을
   하지만, 여기 카드의 사진 칸은 안쪽 54px 뿐이다. 재 보니 한 장 24.8KB, 스물다섯
   장이면 621KB 가 나갔다 — 폭으로 3.7배, 픽셀 수로는 13.7배 넘치는 것을 받고 있었다.
   160px 로 줄이면 한 장 6.7KB, 스물다섯 장 168KB 다. 108px(54×2)이면 더 줄지만
   화면 배율이 3배인 기기가 있어 160px 로 둔다. */
const WISH_THUMB_DIM = 160;

function shrinkToBlob(img){
  const long = Math.max(img.naturalWidth, img.naturalHeight);
  if (!long || long <= WISH_THUMB_DIM) return null;   // 이미 작으면 그대로 쓴다
  const sc = WISH_THUMB_DIM / long;
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * sc);
  c.height = Math.round(img.naturalHeight * sc);
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.72));
}

async function makeSmallThumbBlob(file){
  const src = URL.createObjectURL(file);
  try { return await shrinkToBlob(await loadImage(src)); }
  finally { URL.revokeObjectURL(src); }
}

// 이미 올라가 있는 사진에서 작은 사본을 만든다. 남의 자리에서 받아 캔버스에 그리므로
// crossOrigin 을 붙여야 한다 — 안 붙이면 캔버스가 오염돼 toBlob 이 막힌다.
function loadCrossOrigin(url){
  return new Promise((res, rej) => {
    const im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('사진을 받지 못했습니다'));
    im.src = url;
  });
}

// 이 곳의 카드 사본이 아직 「가볼 곳 것」이 아니면 참.
// 경로만 보면 놓친다 — places 아래에도 공통 업로드가 만든 400px 사본(….thumb.jpg)이
// 섞여 있었다(카페숨도 한 장이 400x400 28KB, 다른 것은 160px 8KB 였다).
// 여기서 만든 작은 사본은 언제나 places/thumb-<번호>- 꼴이니 그 꼴이 아니면 다시 만든다.
function needsSmallThumb(p){
  if (!p.photo_url && !p.thumb_url) return false;
  return !/\/suayona\/places\/thumb-\d+-/.test(String(p.thumb_url || ''));
}

async function rebuildThumbs(){
  const btn = $('#reThumbBtn'), msg = $('#reThumbMsg');
  const 대상 = PLACES.filter(needsSmallThumb);
  if (!대상.length) { msg.textContent = '다시 만들 것이 없습니다.'; return; }
  btn.disabled = true;
  let 됨 = 0, 안됨 = 0;
  for (let i = 0; i < 대상.length; i++) {
    const p = 대상[i];
    msg.textContent = (i + 1) + '/' + 대상.length + ' — ' + p.name;
    try {
      const img = await loadCrossOrigin(p.photo_url || p.thumb_url);
      const blob = await shrinkToBlob(img);
      if (!blob) { 안됨++; continue; }               // 이미 작은 사진
      const path = 'suayona/places/thumb-' + p.id + '-' +
        Math.random().toString(36).slice(2, 8) + '.jpg';
      const file = new File([blob], path.split('/').pop(), { type: 'image/jpeg' });
      const { error: upErr } = await sb.storage.from(MEDIA_BUCKET).upload(path, file);
      if (upErr) throw upErr;
      const url = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
      const { data, error } = await sb.from('places')
        .update({ thumb_url: url }).eq('id', p.id).select();
      if (error || !data || !data.length) throw (error || new Error('저장되지 않았습니다'));
      p.thumb_url = url;
      됨++;
    } catch (e) {
      console.warn('사본 다시 만들기 실패:', p.name, e.message);
      안됨++;
    }
  }
  btn.disabled = false;
  msg.textContent = '다시 만든 곳 ' + 됨 + '군데' + (안됨 ? ' · 건너뛴 곳 ' + 안됨 + '군데' : '');
  render();
  syncToolBox();
}

/* ---------- 사진 없는 곳 채우기 ----------
   이벤트에서 옮겨 온 곳은 좌표와 이름만 있고 사진칸이 빈 카드가 많다. 그 이벤트가
   가진 사진 가운데 같은 장소에서 찍은 것을 먼저 찾아 넣는다. 원본은 그대로 두고
   카드에 쓸 작은 사본만 새로 만든다. */
function needsPhoto(p){
  return !p.photo_url && !p.thumb_url && !!p.event_id;
}

async function fillMissingPhotos(){
  const btn = $('#fillPicBtn'), msg = $('#fillPicMsg');
  const 대상 = PLACES.filter(needsPhoto);
  if (!대상.length) { msg.textContent = '사진을 채울 곳이 없습니다.'; return; }
  btn.disabled = true;
  msg.textContent = '나들이 사진을 찾는 중…';

  const ids = [...new Set(대상.map(p => p.event_id))];
  // 이벤트마다 따로 묻지 않고 한 번에 받아 온다
  const [{ data: evRows }, { data: galRows }] = await Promise.all([
    sb.from('events').select('event_id, place_name, image_url, thumb_url').in('event_id', ids),
    sb.from('gallery_media').select('event_id, media_url, thumb_url, media_type, location_name')
      .in('event_id', ids),
  ]);

  const 고르기 = (p) => {
    const ev = (evRows || []).filter(r => r.event_id === p.event_id && r.image_url);
    // 같은 장소에서 찍은 것이 있으면 그것부터
    const 같은곳 = ev.find(r => r.place_name && r.place_name === p.name);
    if (같은곳) return 같은곳.image_url;
    const gal = (galRows || []).filter(r => r.event_id === p.event_id &&
      (r.media_type || 'image') === 'image' && r.media_url);
    const 갤같은곳 = gal.find(r => r.location_name && r.location_name === p.name);
    if (갤같은곳) return 갤같은곳.media_url;
    if (ev.length) return ev[0].image_url;
    return gal.length ? gal[0].media_url : null;
  };

  let 됨 = 0, 안됨 = 0;
  for (let i = 0; i < 대상.length; i++) {
    const p = 대상[i];
    msg.textContent = (i + 1) + '/' + 대상.length + ' — ' + p.name;
    const src = 고르기(p);
    if (!src) { 안됨++; continue; }
    try {
      const patch = { photo_url: src };
      // 작은 사본을 만들 수 있으면 만들고, 안 되면 원본만 걸어 둔다
      try {
        const blob = await shrinkToBlob(await loadCrossOrigin(src));
        if (blob) {
          const path = 'suayona/places/thumb-' + p.id + '-' +
            Math.random().toString(36).slice(2, 8) + '.jpg';
          const file = new File([blob], path.split('/').pop(), { type: 'image/jpeg' });
          const { error: upErr } = await sb.storage.from(MEDIA_BUCKET).upload(path, file);
          if (upErr) throw upErr;
          patch.thumb_url = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
        }
      } catch (e) { console.warn('작은 사본 실패:', p.name, e.message); }

      const { data, error } = await sb.from('places').update(patch).eq('id', p.id).select();
      if (error || !data || !data.length) throw (error || new Error('저장되지 않았습니다'));
      Object.assign(p, patch);
      됨++;
    } catch (e) {
      console.warn('사진 채우기 실패:', p.name, e.message);
      안됨++;
    }
  }
  btn.disabled = false;
  msg.textContent = '채운 곳 ' + 됨 + '군데' + (안됨 ? ' · 못 찾은 곳 ' + 안됨 + '군데' : '');
  render();
  redrawPins();
}

function syncToolBox(){
  const box = $('#toolBox');
  if (!box) return;
  const n = PLACES.filter(needsSmallThumb).length;
  const m = PLACES.filter(needsPhoto).length;
  box.hidden = !isAdmin || (!n && !m);
  const th = $('#reThumbBtn'), fp = $('#fillPicBtn');
  th.hidden = !n;
  if (n) th.textContent = '사진 사본 다시 만들기 (' + n + '곳)';
  fp.hidden = !m;
  if (m) fp.textContent = '사진 없는 곳 채우기 (' + m + '곳)';
}
$('#reThumbBtn').addEventListener('click', rebuildThumbs);
$('#fillPicBtn').addEventListener('click', fillMissingPhotos);

// 사진 한 장을 올린다. 원본은 눌러서 크게 볼 때를 위해 그대로 두고, 카드에는 작은 사본만.
async function uploadPlacePhoto(file){
  const upFile = await compressImage(file, IMAGE_LIMIT, { capDim: PHOTO_CAP_DIM });
  const safe = upFile.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const path = 'suayona/places/' + Date.now() + '-' +
    Math.random().toString(36).slice(2, 8) + '-' + safe;
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, upFile);
  if (error) throw error;
  const url = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
  let thumbUrl = null;
  try {
    const blob = await makeSmallThumbBlob(upFile);
    if (blob) thumbUrl = await uploadThumbAt(MEDIA_BUCKET, path, blob);
  } catch (e) {
    console.warn('작은 사본을 못 만들었습니다:', e.message);   // 없으면 원본으로 물러난다
  }
  return { url, thumbUrl };
}

// 주소 줄. 누르면 카카오맵이 그 자리를 열어 준다 — 이벤트 상세의 장소 표와 같은 주소 꼴이다.
function addrHTML(p){
  const 자리 = (Number.isFinite(p.lat) && Number.isFinite(p.lng))
    ? 'https://map.kakao.com/link/map/' + encodeURIComponent(p.name) + ',' + p.lat + ',' + p.lng
    : 'https://map.kakao.com/link/search/' + encodeURIComponent(p.name);
  // 주소가 아직 없는 곳도 있다(이벤트에서 옮겨 올 때 좌표만 있었다). 그때는 이름으로 찾아 준다.
  const 글 = p.address || '지도에서 찾아보기';
  return '<a class="addr" href="' + escapeHTML(자리) + '" target="_blank" rel="noopener noreferrer">' +
    '📍 <span>' + escapeHTML(글) + '</span></a>';
}

// 사진이 있으면 사진을, 없으면 분류 아이콘을 보여 준다.
function thumbHTML(p){
  const src = p.thumb_url || p.photo_url;
  // 스토리지에서 파일이 사라지면 깨진 그림 자국만 남는다. 그때는 분류 아이콘으로 돌아간다.
  return src
    ? '<img alt="" loading="lazy" src="' + escapeHTML(src) + '" ' +
      'onerror="this.parentNode.textContent=' + "'" + iconOf(p) + "'" + '">'
    : iconOf(p);
}
function dateText(d){
  if (!d) return '';
  const k = isoToDateKey(d);
  return k ? k[0] + '. ' + (k[1] + 1) + '. ' + k[2] + '.' : '';
}

// ---------- 불러오기 ----------
async function load(){
  const { data, error } = await sb.from('places').select('*')
    .order('created_at', { ascending: false });
  window.outingPlacesFailed = !!error;      // 못 읽은 것과 없는 것을 가른다
  if (error) { console.error('가볼 곳 로딩 오류:', error); PLACES = []; return; }
  PLACES = data || [];
}

async function loadEventList(){
  if (!isAdmin || EVENT_LIST.length) return;
  const { data, error } = await sb.from('event_meta')
    .select('event_id, event_name, org_name, start_date')
    .order('start_date', { ascending: false });
  if (error) { console.error('이벤트 목록 오류:', error); return; }
  EVENT_LIST = data || [];
}

// ---------- 거르개 ----------
function shown(){
  let list = PLACES.filter(p =>
    (fCat === '전체' || p.category === fCat) &&
    (fState === 'all' || (fState === 'done' ? p.status === 'done' : p.status !== 'done')) &&
    (!fInView || inViewNow(p)));
  if (fSort === 'season') {
    // 이번 철에 맞는 곳을 위로, 그중에서도 아직 안 가 본 곳을 먼저.
    const 철 = nowSeason();
    const 점 = p => (p.season === 철 ? 2 : 0) + (p.status !== 'done' ? 1 : 0);
    list = list.slice().sort((a, b) => 점(b) - 점(a) ||
      String(a.name).localeCompare(String(b.name), 'ko'));
  } else if (fSort === 'stars') {
    list = list.slice().sort((a, b) => (score(b) || -1) - (score(a) || -1));
  } else if (fSort === 'name') {
    list = list.slice().sort((a, b) => String(a.name).localeCompare(String(b.name), 'ko'));
  } else {
    // 최근 순 — 다녀온 날이 있으면 그것이 앞, 없으면 넣은 차례
    list = list.slice().sort((a, b) =>
      String(b.visited_on || b.created_at || '').localeCompare(String(a.visited_on || a.created_at || '')));
  }
  return list;
}

function drawFilters(){
  const box = $('#filters');
  box.innerHTML = '';
  CATS.forEach(c => {
    const b = document.createElement('button');
    b.className = 'chip' + (c === fCat ? ' on' : '');
    b.textContent = c;
    b.addEventListener('click', () => { fCat = c; shownCount = PAGE; render(); });
    box.appendChild(b);
  });
  // 「가본 곳 / 가보고 싶은 곳」은 위의 탭이 맡는다 — 여기 또 두면 같은 거르개가 둘이 된다.

  const sbox = $('#sorts');
  sbox.innerHTML = '<span class="filter-label">차례</span>';
  SORTS.forEach(([label, v]) => {
    const b = document.createElement('button');
    b.className = 'chip sort' + (v === fSort ? ' on' : '');
    b.textContent = label;
    b.addEventListener('click', () => { fSort = v; shownCount = PAGE; render(); });
    sbox.appendChild(b);
  });
}

// ---------- 별 ----------
function rateRows(p){
  const cur = p.stars || 0;
  const stars = [1,2,3,4,5].map(n =>
    '<button type="button" class="' + (n <= cur ? 'on' : '') + '"' +
    (isAdmin ? ' data-rate="' + p.id + ':' + n + '"' : ' disabled') +
    ' aria-label="별 ' + n + '점">★</button>').join('');
  return '<div class="rate-list"><div class="rate-row">' +
    '<span class="rate-who">별점</span>' +
    '<span class="rate-stars">' + stars + '</span>' +
    '<span class="rate-note">' + (cur ? cur + '점' : '아직 안 매김') + '</span></div></div>';
}

// ---------- 고치기 폼 ----------
function editHTML(p){
  const opt = (list, cur) => list.map(v =>
    '<option' + (v === cur ? ' selected' : '') + '>' + escapeHTML(v) + '</option>').join('');
  const evOpt = ['<option value="">— 나들이 없음 —</option>'].concat(
    EVENT_LIST.map(e => '<option value="' + escapeHTML(e.event_id) + '"' +
      (e.event_id === p.event_id ? ' selected' : '') + '>' +
      escapeHTML((e.event_name || e.event_id) + (e.org_name ? ' · ' + e.org_name : '')) +
      '</option>')).join('');
  return '<div class="edit-box" data-edit="' + p.id + '">' +
    '<div class="edit-row">' +
      '<div><label>어디까지 왔나</label><select class="e-status">' +
        '<option value="want"' + (p.status !== 'done' ? ' selected' : '') + '>가보고 싶은 곳</option>' +
        '<option value="done"' + (p.status === 'done' ? ' selected' : '') + '>다녀옴</option>' +
      '</select></div>' +
      '<div><label>무엇</label><select class="e-cat">' + opt(CATS.slice(1), p.category) + '</select></div>' +
      '<div><label>언제쯤</label><select class="e-season">' + opt(SEASONS, p.season) + '</select></div>' +
    '</div>' +
    '<div class="edit-row">' +
      '<div><label>얼마나 가고 싶은지</label><select class="e-hope">' +
        [0,1,2,3].map(n => '<option value="' + n + '"' + ((p.hope || 0) === n ? ' selected' : '') + '>' +
          (n ? '★'.repeat(n) : '보통') + '</option>').join('') + '</select></div>' +
      '<div><label>다녀온 날</label><input class="e-visited" type="date" value="' +
        escapeHTML(p.visited_on || '') + '"></div>' +
    '</div>' +
    '<label>이어진 나들이</label><select class="e-event">' + evOpt + '</select>' +
    '<label>메모</label><textarea class="e-memo">' + escapeHTML(p.memo || '') + '</textarea>' +
    '<label>다녀온 뒤 한마디</label><textarea class="e-review">' + escapeHTML(p.review || '') + '</textarea>' +
    '<label>링크 (한 줄에 하나)</label><textarea class="e-links">' +
      escapeHTML((p.links || []).join('\n')) + '</textarea>' +
    '<label>사진</label>' +
    '<div class="edit-pic">' +
      '<div class="edit-pic-now">' + thumbHTML(p) + '</div>' +
      '<div class="edit-pic-ctl">' +
        '<input type="file" class="e-pic" accept="image/*">' +
        (p.photo_url || p.thumb_url
          ? '<label class="e-pic-off"><input type="checkbox" class="e-pic-del">사진 빼기</label>'
          : '') +
      '</div>' +
    '</div>' +
    '<label><input class="e-again" type="checkbox" style="width:auto; margin-right:6px;"' +
      (p.again ? ' checked' : '') + '>또 가고 싶다</label>' +
    '<div class="act-row" style="margin-top:12px;">' +
      '<button class="act primary" type="button" data-save="' + p.id + '">저장</button>' +
      '<button class="act ghost" type="button" data-cancel="' + p.id + '">그만두기</button>' +
      '<span class="msg" data-msg="' + p.id + '"></span>' +
    '</div>' +
  '</div>';
}

// ---------- 카드 ----------
// 다녀온 날 도장. 안 간 곳은 끊긴 테만 있는 빈 자리 — 다녀오면 채워진다.
// 도장 테 그림 셋(r0~r2)은 잉크가 빠진 자리가 다르다. 곳마다 늘 같은 것을 쓴다.
function stampHTML(p){
  if (p.status !== 'done') return '<span class="st want"><i>' + iconOf(p) + '</i><span>가 볼 곳</span></span>';
  const d = isoToDateKey(p.visited_on || ''), cat = escapeHTML(p.category || '');
  return '<span class="st r' + (p.id % 3) + ' st-' + cat + '" role="img" aria-label="' + (d ? dateText(p.visited_on) + ' ' : '') + '다녀옴, ' + cat + '">' +
    (d ? '<span>' + d[0] + '</span><b>' + (d[1] + 1) + '.' + d[2] + '</b>' : '<span>다녀옴</span>') + '<span>' + cat + '</span></span>';
}
function cardHTML(p){
  const sc = score(p);
  const links = (p.links || []).filter(Boolean).map(u => {
    const safe = /^https?:\/\//i.test(u) ? u : 'https://' + u;
    let label = safe;
    try { label = new URL(safe).hostname.replace(/^www\./, ''); }
    catch (e) { /* 주소가 아니면 적어 둔 글자를 그대로 보여 준다 */ }
    return '<a href="' + escapeHTML(safe) + '" target="_blank" rel="noopener noreferrer">🔗 ' +
      escapeHTML(label) + '</a>';
  }).join('');

  const adminActs = isAdmin
    ? (p.status !== 'done'
        ? '<button class="act primary" type="button" data-went="' + p.id + '">📷 다녀왔어요 — 기록 만들기</button>'
        : '') +
      '<button class="act" type="button" data-edit-open="' + p.id + '">✏️ 고치기</button>' +
      '<button class="act ghost" type="button" data-del="' + p.id + '">🗑 지우기</button>'
    : '';
  // 그 나들이가 지금 이 사람에게 보일 때만 건너가는 단추를 둔다. 비공개 나들이에 이어 둔 곳이면
  // 손님은 눌러 봐야 막힌 쪽으로 갈 뿐이고, 주소(날짜)만 괜히 내보이게 된다.
  const tripSeen = (TRIPS_CACHE || []).some(ev => ev.slug === p.event_id);
  const eventAct = (p.status === 'done' && p.event_id && tripSeen)
    ? '<a class="act ghost" href="/event/e/?slug=' + encodeURIComponent(p.event_id) + '">📖 나들이 기록 보기</a>'
    : '';

  return '<div class="wcard' + (p.status === 'done' ? ' done' : '') +
      (p.id === openId ? ' open' : '') + '" data-card="' + p.id + '">' +
    '<div class="wcard-top" role="button" tabindex="0" aria-expanded="' +
        (p.id === openId ? 'true' : 'false') + '">' +
      '<div class="wcard-thumb">' + thumbHTML(p) + '</div>' +
      '<div class="wcard-body">' +
        '<p class="wcard-name">' + escapeHTML(p.name) + '</p>' +
        (sc ? '<div class="score"><span class="stars">' + starText(sc, 5) + '</span>' +
              '<span class="num">' + sc + '점</span></div>' : '') +
        (p.status !== 'done' && p.hope ? '<div class="wcard-meta"><span class="hope">가고 싶은 정도 ' + starText(p.hope, 3) + '</span></div>' : '') +
        (p.again === true ? '<div class="wcard-meta"><span class="again">또 가고 싶다</span></div>' : '') +
        (p.status !== 'done' && p.season && p.season !== '아무때나'
          ? '<div class="wcard-meta">' + escapeHTML(p.season) + '에 가면 좋아요</div>' : '') +
      '</div>' + stampHTML(p) +
    '</div>' +
    '<div class="wcard-more">' +
      (p.id === editId ? editHTML(p) : '') +
      addrHTML(p) +
      (p.review ? '<p class="review">“' + escapeHTML(p.review) + '”</p>' : '') +
      (p.memo ? '<p>' + escapeHTML(p.memo) + '</p>' : '') +
      (p.status === 'done' ? rateRows(p) : '') +
      (links ? '<div class="link-row">' + links + '</div>' : '') +
      '<div class="act-row">' + eventAct + adminActs + '</div>' +
    '</div>' +
  '</div>';
}

function drawCards(){
  const box = $('#cards');
  const list = shown();
  if (!list.length){
    box.innerHTML = '<p class="empty-msg">' +
      (window.outingPlacesFailed ? '장소를 불러오지 못했어요 — 인터넷을 확인하고 새로 고쳐 주세요'
        : PLACES.length ? '고른 조건에 맞는 곳이 없습니다' : '아직 적어 둔 곳이 없습니다') + '</p>';
    $('#moreBox').hidden = true;
    return;
  }
  // 펴 놓은 카드가 아직 안 그린 자리에 있으면 거기까지는 그린다 — 지도 핀이나 계절 띠에서
  // 건너뛰어 왔는데 카드가 없으면 아무 일도 안 일어난 것처럼 보인다.
  const 펴진자리 = list.findIndex(p => p.id === openId);
  const 끝 = Math.max(shownCount, 펴진자리 >= 0 ? 펴진자리 + 1 : 0);
  box.innerHTML = list.slice(0, 끝).map(cardHTML).join('');

  const 남음 = list.length - 끝;
  const moreBox = $('#moreBox');
  moreBox.hidden = 남음 <= 0;
  if (남음 > 0) {
    $('#moreBtn').textContent = '더 불러오기 (' + 남음 + '곳 남음)';
    shownCount = 끝;
  }
}

// 이번 계절과 맞는, 아직 안 간 곳
function drawSeasonTip(){
  const box = $('#seasonTip');
  const 계절 = nowSeason();
  const list = PLACES.filter(p => p.status !== 'done' && p.season === 계절);
  if (!list.length || tab === 'done'){ box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = '<b>🍂 지금은 ' + 계절 + ' — 이때 가면 좋을 곳 ' + list.length + '군데</b>';
  list.slice(0, 6).forEach(p => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = iconOf(p) + ' ' + p.name;
    b.addEventListener('click', () => {
      // 거르개가 걸려 있으면 그 카드가 안 보일 수 있다. 풀고 나서 편다.
      fCat = '전체'; openId = p.id; editId = null;
      if (fState !== 'all' && (fState === 'done') !== (p.status === 'done')) setTab('all');
      shownCount = PAGE;
      render();
      const card = document.querySelector('[data-card="' + p.id + '"]');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (Number.isFinite(p.lat)) { focusPin(p); focusOnMap(p); }
    });
    box.appendChild(b);
  });
}

/* ---------- 또 가고 싶다 해 놓고 오래 안 간 곳 ----------
   다녀온 곳은 한 번 적고 나면 목록 아래로 밀려 다시 안 보게 된다.
   「또 가고 싶다」에 표시해 둔 곳 가운데 반년이 지난 것을 위로 끌어올린다. */
function monthsSince(d){
  if (!d) return null;
  const t = new Date(d + 'T00:00:00');
  if (isNaN(t)) return null;
  const now = new Date();
  return (now.getFullYear() - t.getFullYear()) * 12 + (now.getMonth() - t.getMonth());
}

function drawAgainTip(){
  const box = $('#againTip');
  const list = PLACES
    .filter(p => p.again && p.status === 'done')
    .map(p => ({ p, m: monthsSince(p.visited_on) }))
    .filter(x => x.m !== null && x.m >= AGAIN_MONTHS)
    .sort((a, b) => b.m - a.m);
  if (!list.length || tab === 'want') { box.hidden = true; return; }
  box.hidden = false;
  box.innerHTML = '<b>🔁 또 가고 싶다 해 놓고 오래된 곳 ' + list.length + '군데</b>';
  list.slice(0, 6).forEach(({ p, m }) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = iconOf(p) + ' ' + p.name + ' · ' +
      (m >= 12 ? Math.floor(m / 12) + '년' : m + '달') + ' 전';
    b.addEventListener('click', () => {
      fCat = '전체'; openId = p.id; editId = null;
      if (fState !== 'all' && (fState === 'done') !== (p.status === 'done')) setTab('all');
      shownCount = PAGE;
      render();
      const card = document.querySelector('[data-card="' + p.id + '"]');
      if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (Number.isFinite(p.lat)) { focusPin(p); focusOnMap(p); }
    });
    box.appendChild(b);
  });
}

function drawBest(){
  const done = PLACES.filter(p => p.status === 'done' && score(p));
  const top = done.slice().sort((a, b) => score(b) - score(a)).slice(0, 5);
  const box = $('#best');
  if (top.length < 2 || tab === 'want'){ box.hidden = true; return; }
  box.hidden = false;

  // 분류별로 몇 군데를 갔고 별이 몇 점이었는지. 「어디를 좋아했나」가 한눈에 보인다.
  const 묶음 = {};
  done.forEach(p => {
    const c = p.category || '그 밖';
    (묶음[c] = 묶음[c] || []).push(score(p));
  });
  const 줄 = Object.entries(묶음)
    .map(([c, arr]) => ({
      c, n: arr.length,
      avg: arr.reduce((a, b) => a + b, 0) / arr.length,
    }))
    .sort((a, b) => b.avg - a.avg || b.n - a.n);

  const 또 = PLACES.filter(p => p.again && p.status === 'done');

  box.innerHTML = '<h2>🏆 별이 높았던 곳</h2>' +
    '<p class="sub">별을 매긴 차례입니다 · 다녀온 곳 ' + done.length + '군데</p>' +
    '<ol>' + top.map(p => '<li>' + escapeHTML(p.name) +
      '<span class="s">' + score(p) + '점</span></li>').join('') + '</ol>' +
    '<h3>분류별</h3>' +
    '<table class="cat-tab"><thead><tr><th>분류</th><th>다녀온 곳</th><th>별 평균</th></tr></thead><tbody>' +
    줄.map(r => '<tr><td>' + (CAT_ICON[r.c] || '📍') + ' ' + escapeHTML(r.c) + '</td>' +
      '<td class="n">' + r.n + '군데</td>' +
      '<td class="n">' + r.avg.toFixed(1) + '점</td></tr>').join('') +
    '</tbody></table>' +
    (또.length
      ? '<h3>또 가고 싶은 곳 ' + 또.length + '군데</h3>' +
        '<ol>' + 또.slice(0, 5).map(p => '<li>' + escapeHTML(p.name) +
          (p.visited_on ? '<span class="s">' + dateText(p.visited_on) + '</span>' : '') +
          '</li>').join('') + '</ol>'
      : '');
}

// ---------- 지도 ----------
function withCoords(){ return PLACES.filter(p => Number.isFinite(p.lat) && Number.isFinite(p.lng)); }

/* 핀 그리기.
   ------------------------------------------------------------------
   한 곳에 하나씩 그대로 얹으면 안 된다. 이벤트에서 옮겨 온 27곳 가운데 스무 곳이
   제주에 있어, 전국이 보이는 레벨에서는 34px 짜리 핀들이 171쌍이나 겹쳤다.
   그래서 화면에서 가까운 것끼리 묶어 「N곳」 하나로 그리고, 누르면 그 자리를
   확대한다. 묶는 기준은 위경도가 아니라 화면 픽셀이다 — 같은 거리라도 확대하면
   멀어지므로, 지도가 멈출 때(idle)마다 다시 센다. */
const CLUSTER_PX = 46;
let overlays = [];

function pinFace(p){
  const sc = score(p);
  if (p.status !== 'done') return iconOf(p);
  return sc ? '★' + sc : '✓';
}

/* 나들이 사진 핀과 장소 핀을 한 지도에.
   ------------------------------------------------------------------
   「전체」에서 둘을 그대로 겹치면 같은 자리에 두 번 찍힌다 — 제주 나들이의 사진 핀 밑에
   그때 다닌 스무 곳이 깔린다. 그래서 멀리서 볼 때(FOLD_LEVEL 이상)는 나들이에 이어 둔
   장소를 그 사진 핀 하나로 접고, 당겨 들어가면 사진 핀을 거두고 장소를 펼친다.
   이어 둔 장소가 없는 나들이는 접을 것이 없으니 사진 핀이 끝까지 남는다. */
const FOLD_LEVEL = 11;
let focusedTrip = null;
const tripEls = {};

function tripsOnMap(){
  if (tab === 'done' || tab === 'want') return [];
  if (tab === 'trips') return TRIP_PINS;
  const far = map.getLevel() >= FOLD_LEVEL;
  return TRIP_PINS.filter(t => far || !hasLinkedSpots(t.ev.slug));
}
function hasLinkedSpots(slug){
  return PLACES.some(p => p.event_id === slug && Number.isFinite(p.lat) && Number.isFinite(p.lng));
}
function placesOnMap(){
  if (tab === 'trips') return [];
  const fold = tab === 'all' && map.getLevel() >= FOLD_LEVEL;
  const pinned = new Set(TRIP_PINS.map(t => t.ev.slug));
  return withCoords().filter(p =>
    (fState === 'all' || (fState === 'done' ? p.status === 'done' : p.status !== 'done')) &&
    !(fold && p.event_id && pinned.has(p.event_id)));
}

function focusTrip(t){
  focusedTrip = t.ev.slug; focusedId = null;
  Object.values(pinEls).forEach(el => el.classList.remove('on'));
  Object.entries(tripEls).forEach(([k, el]) => el.classList.toggle('on', k === t.ev.slug));
  const n = PLACES.filter(p => p.event_id === t.ev.slug).length;
  $('#stripText').innerHTML = escapeHTML(t.ev.eventName || t.ev.orgName) +
    '<span class="sub">' + escapeHTML(t.label || t.ev.dateRangeText) +
    (n && tab === 'all' ? ' · 지도를 당기면 장소 ' + n + '곳' : '') + '</span>';
  $('#stripLink').href = t.ev.href;
  $('#stripLink').textContent = '나들이 기록 보기';
  $('#stripLink').onclick = null;
  $('#stripLink').hidden = false;
}

function drawTripPins(){
  Object.keys(tripEls).forEach(k => delete tripEls[k]);
  tripsOnMap().forEach(t => {
    const pin = document.createElement('div');
    pin.className = 'pin-photo' + (t.ev.slug === focusedTrip ? ' on' : '');
    pin.title = t.ev.eventName || t.ev.orgName;
    pin.innerHTML = t.shot ? '<img alt="" src="' + escapeHTML(t.shot) + '">' : escapeHTML(t.ev.icon || '📍');
    pin.addEventListener('click', () => focusTrip(t));
    tripEls[t.ev.slug] = pin;
    overlays.push(new kakao.maps.CustomOverlay({
      map, position: new kakao.maps.LatLng(t.lat, t.lng), content: pin,
      xAnchor: 0.5, yAnchor: 0.5, clickable: true, zIndex: 3,
    }));
  });
}

// 자료가 바뀌면 부른다. 두 지도 가운데 지금 보이는 쪽만 다시 그린다 — 다른 쪽은 바꿔 볼 때 그린다.
function redrawPins(){ if (realMap) redrawKakao(); else PAPER.refresh(); }
function redrawKakao(){
  if (!map) return;
  overlays.forEach(o => o.setMap(null));
  overlays = [];
  Object.keys(pinEls).forEach(k => delete pinEls[k]);
  drawTripPins();

  const proj = map.getProjection();
  const spots = placesOnMap();
  const cells = new Map();
  spots.forEach(p => {
    const pt = proj.containerPointFromCoords(new kakao.maps.LatLng(p.lat, p.lng));
    const key = Math.round(pt.x / CLUSTER_PX) + ':' + Math.round(pt.y / CLUSTER_PX);
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(p);
  });

  cells.forEach(group => {
    const lat = group.reduce((a, p) => a + p.lat, 0) / group.length;
    const lng = group.reduce((a, p) => a + p.lng, 0) / group.length;
    const here = new kakao.maps.LatLng(lat, lng);
    const el = document.createElement('div');

    if (group.length === 1) {
      const p = group[0];
      el.className = 'wish-pin' + (p.status === 'done' ? ' done' : '') +
        (p.id === focusedId ? ' on' : '');
      el.textContent = pinFace(p);
      el.title = p.name;
      pinEls[p.id] = el;
      el.addEventListener('click', () => {
        openId = p.id; editId = null; render(); focusPin(p);
        const card = document.querySelector('[data-card="' + p.id + '"]');
        if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    } else {
      const done = group.filter(p => p.status === 'done').length;
      el.className = 'wish-pin cluster' + (done === group.length ? ' done' : '') +
        (group.some(p => p.id === focusedId) ? ' on' : '');
      el.textContent = group.length + '곳';
      el.title = group.map(p => p.name).join(', ');
      el.addEventListener('click', () => {
        // 한 칸 더 들어가도 안 갈라지는 자리가 있어 두 칸씩 당긴다
        map.setLevel(Math.max(1, map.getLevel() - 2), { anchor: here });
      });
    }

    overlays.push(new kakao.maps.CustomOverlay({
      map, position: here, content: el,
      xAnchor: 0.5, yAnchor: 0.5, clickable: true, zIndex: 2,
    }));
  });
}



// 지도를 그 자리로 데려간다. 옮기고 나면 지도가 멈추면서(idle) 핀을 다시 그리는데,
// focusedId 를 먼저 적어 두었으므로 새로 그려진 핀에도 고른 표시가 남는다.
function focusOnMap(p){
  if (!realMap) { PAPER.focus(p); return; }
  if (!map || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return;
  // 순서가 중요하다. 중심을 먼저 옮기고 확대하면 핀이 가운데에서 54px 벗어났고,
  // animate 를 붙이면 애니메이션이 끝나기 전에 중심을 덮어써 아예 왼쪽 끝으로 갔다.
  // 확대를 끝낸 뒤 중심을 옮기면 재 보니 어긋남이 0px 이다.
  map.setLevel(FOCUS_LEVEL);
  map.setCenter(new kakao.maps.LatLng(p.lat, p.lng));
  redrawKakao();
}

function focusPin(p){
  focusedId = p.id; focusedTrip = null;
  if (!realMap) { PAPER.point(p); return; }
  $('#stripLink').hidden = true;
  Object.values(tripEls).forEach(el => el.classList.remove('on'));
  Object.values(pinEls).forEach(el => el.classList.remove('on'));
  if (pinEls[p.id]) pinEls[p.id].classList.add('on');
  const sc = score(p);
  $('#stripText').innerHTML = escapeHTML(p.name) +
    '<span class="sub">' + escapeHTML((p.category || '') + ' · ' + stateLabel(p.status) +
      (sc ? ' · 별 ' + sc + '점' : (p.season ? ' · ' + p.season : ''))) + '</span>';
}

function summary(){
  focusedId = null; focusedTrip = null;
  if (!realMap) { PAPER.tell(); return; }
  const want = PLACES.filter(p => p.status !== 'done').length;
  const done = PLACES.filter(p => p.status === 'done');
  const scored = done.map(score).filter(Boolean);
  const 평균 = scored.length ? (scored.reduce((a, b) => a + b, 0) / scored.length).toFixed(1) : null;
  const 글 = tab === 'trips'
    ? '나들이 기록 ' + TRIP_COUNT + '개 · 사진을 눌러보세요'
    : (tab === 'all' ? '나들이 ' + TRIP_COUNT + '번 · ' : '') +
      (tab !== 'want' ? '가본 곳 ' + done.length + '군데' : '') +
      (tab === 'all' ? ' · ' : '') +
      (tab !== 'done' ? '가보고 싶은 곳 ' + want + '군데' : '') +
      (평균 && tab !== 'want' ? ' · 별\u00a0평균\u00a0' + 평균 : '') + ' · 핀을 눌러보세요';
  $('#stripText').innerHTML = '🧺 나들이<span class="sub">' + 글 + '</span>';
  $('#stripLink').hidden = true;
  Object.values(pinEls).forEach(el => el.classList.remove('on'));
  Object.values(tripEls).forEach(el => el.classList.remove('on'));
}

// 핀이 다 들어오게 맞춘다. 카카오는 레벨 14 보다 물러날 수 없어, 그래도 안 들어오면
// 한가운데에 놓는 쪽으로 물러선다 (이벤트 목록과 같은 규칙).
function mapFit(only){
  // 나들이 사진 핀까지 함께 담는다. 핀 반지름이 22px 이라 여백도 그만큼이다.
  // only 를 주면 그곳들만 — 그림 지도에서 펴 둔 고장을 그대로 이어서 보여 줄 때.
  const spots = only || withCoords().concat(TRIP_PINS.map(t => ({ lat: t.lat, lng: t.lng })));
  if (!map || !spots.length) return;
  if (spots.length === 1) {
    map.setCenter(new kakao.maps.LatLng(spots[0].lat, spots[0].lng));
    map.setLevel(6);
    return;
  }
  const bounds = new kakao.maps.LatLngBounds();
  spots.forEach(p => bounds.extend(new kakao.maps.LatLng(p.lat, p.lng)));
  map.setBounds(bounds, 22, 22, 22, 22);
  const view = map.getBounds();
  if (!spots.every(p => view.contain(new kakao.maps.LatLng(p.lat, p.lng)))) {
    const sw = bounds.getSouthWest(), ne = bounds.getNorthEast();
    map.setLevel(14);
    map.setCenter(new kakao.maps.LatLng((sw.getLat() + ne.getLat()) / 2, (sw.getLng() + ne.getLng()) / 2));
  }
}

/* ---------- 지도에 보이는 곳만 ----------
   네모를 손으로 그리게 하려면 카카오 drawing 라이브러리를 더 받아야 한다. 지도를
   옮기고 당기는 것만으로 같은 일이 되므로, 지금 보이는 자리를 그대로 범위로 쓴다. */
function inViewNow(p){
  if (!realMap) return PAPER.holds(p);
  if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
  return map.getBounds().contain(new kakao.maps.LatLng(p.lat, p.lng));
}

function syncMapTools(){
  $('#mapTools').hidden = !mapDrawn;
  const real = $('#realMapBtn');
  real.textContent = realMap ? '🗺️ 그림 지도로 보기' : '📍 진짜 지도로 보기';
  // 그림 지도가 전국을 펴고 있을 때는 모두 보이니 거를 것이 없다
  const btn = $('#inViewBtn');
  btn.hidden = tab === 'trips' || (!realMap && !PAPER.zoomed());
  btn.classList.toggle('on', fInView);
  btn.setAttribute('aria-pressed', fInView ? 'true' : 'false');
  $('#mapToolsHint').textContent = fInView ? '지도를 옮기면 목록도 따라 바뀝니다' : '';
}
// 그림 지도를 펴거나 접을 때마다 outing-map.js 가 부른다
function mapMoved(){
  const was = fInView;
  if (!realMap && !PAPER.zoomed()) fInView = false;
  syncMapTools();
  if (was) render();
}
// 지도에서 고른 곳의 카드로 내려간다. 거르개에 걸려 안 보일 수 있으니 풀고 나서 편다
function showCard(p){
  if (tab === 'trips' || (fState !== 'all' && (fState === 'done') !== (p.status === 'done'))) setTab('all');
  fCat = '전체'; openId = p.id; editId = null;
  render();
  const card = document.querySelector('[data-card="' + p.id + '"]');
  if (card) card.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

async function drawMap(){
  if (mapDrawn) return;
  if (!withCoords().length && !TRIP_PINS.length) return;
  mapDrawn = true;
  // 땅 자료를 못 받으면 조용히 접는다. 지도 하나 때문에 목록이 안 보이면 안 되므로.
  if (await PAPER.start()) { syncMapTools(); return; }
  mapDrawn = false;
  console.warn('지도 자료를 못 받아 지도를 건너뜁니다');
}

/* ---------- 진짜 지도 ----------
   골목까지 당겨 보거나 길을 찾는 일은 그림 지도로 안 된다. 누를 때 처음 부른다 —
   안 누르는 사람은 카카오 SDK 를 받지 않는다. */
function drawKakao(){
  map = new kakao.maps.Map($('#outMap'), {
    center: new kakao.maps.LatLng(36.5, 127.9), level: 13, scrollwheel: false,
  });
  enablePinchZoom(map, $('#outMap'));

  mapFit();

  // 자리가 정해진 뒤에 그려야 화면 좌표가 맞는다. 그 뒤로는 지도가 멈출 때마다.
  redrawKakao();
  kakao.maps.event.addListener(map, 'idle', redrawKakao);

  const zbox = $('#zoomCtl'), zin = $('#zoomIn'), zout = $('#zoomOut');
  function sync(){ const lv = map.getLevel(); zin.disabled = lv <= 1; zout.disabled = lv >= 14; }
  zin.addEventListener('click', () => { map.setLevel(map.getLevel() - 1); sync(); });
  zout.addEventListener('click', () => { map.setLevel(map.getLevel() + 1); sync(); });
  kakao.maps.event.addListener(map, 'zoom_changed', sync);
  kakao.maps.event.addListener(map, 'click', summary);
  zbox.hidden = false; sync();

  // 지도를 옮기면, 「보이는 곳만」이 켜져 있을 때 목록도 따라 바뀐다
  kakao.maps.event.addListener(map, 'idle', () => { if (fInView && realMap) render(); });
}

$('#realMapBtn').addEventListener('click', async () => {
  const btn = $('#realMapBtn');
  if (!realMap) {
    btn.disabled = true; btn.textContent = '지도를 부르는 중…';
    let failed = null;
    try { await loadKakaoMaps(); } catch (e) { failed = e; }
    btn.disabled = false;
    if (failed) {
      console.warn('카카오 지도:', failed.message);
      syncMapTools();
      $('#mapToolsHint').textContent = '지도를 불러오지 못했어요 — 새로 고친 뒤 다시 눌러 주세요';
      return;
    }
  }
  realMap = !realMap;
  $('#outMap').style.height = PAPER.height() + 'px';      // 바꿔 볼 때 아래 목록이 출렁이지 않게 같은 키로
  $('#sheet').hidden = realMap; $('#outMap').hidden = !realMap; $('#zoomCtl').hidden = !realMap;
  if (realMap) {
    if (map) map.relayout(); else drawKakao();
    mapFit(PAPER.spots());
  }
  redrawPins();
  if (realMap || !focusedId) summary();
  syncMapTools();
  if (fInView) render();
});

$('#inViewBtn').addEventListener('click', () => {
  fInView = !fInView;
  shownCount = PAGE;
  syncMapTools();
  render();
});

// 핀은 여기서 다시 그리지 않는다. 카드를 펴고 접을 때마다 오버레이를 통째로 새로
// 만들던 것을 재 보니 한 번 누를 때 다섯 개(펼쳐 놓으면 스물일곱 개)를 버리고 다시
// 만들고 있었다. 핀이 달라지는 때 — 별점을 매길 때와 지울 때 — 만 redrawPins() 를 부른다.
function render(){ drawSeasonTip(); drawAgainTip(); drawFilters(); drawCards(); drawBest(); syncTabs(); syncMapTools(); }

$('#moreBtn').addEventListener('click', () => {
  shownCount += PAGE;
  render();
});

// 손가락뿐 아니라 자판으로도 펼 수 있어야 한다. 카드 머리에 role="button" 을 주었으니
// 엔터와 사이띄개가 누름과 같아야 한다 — div 는 그것을 저절로 해 주지 않는다.
$('#cards').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const head = e.target.closest('.wcard-top');
  if (!head) return;
  e.preventDefault();
  head.click();
});

// ---------- 카드 안의 누름은 한 자리에서 받는다 (카드를 다시 그려도 살아 있게) ----------
$('#cards').addEventListener('click', async (e) => {
  const t = e.target.closest('button, a');

  // 별 매기기
  if (t && t.dataset.rate) {
    e.stopPropagation();
    const [id, n] = t.dataset.rate.split(':');
    const p = PLACES.find(x => String(x.id) === id);
    if (!p) return;
    // 같은 별을 다시 누르면 지운다 — 잘못 누른 것을 되돌릴 길이 있어야 한다
    const next = (p.stars === +n) ? null : +n;
    const before = p.stars;
    p.stars = next; render(); redrawPins();
    // select() 를 붙여야 한다. RLS 에 막힌 update 는 오류 없이 0행이라, error 만 보면
    // 저장되지 않은 것을 저장된 것으로 읽는다 — 화면만 바뀌고 새로고침하면 되돌아간다.
    const { data, error } = await sb.from('places').update({ stars: next }).eq('id', p.id).select();
    if (error || !data || !data.length) {
      p.stars = before; render(); redrawPins();
      alert('별을 저장하지 못했습니다' + (error ? ': ' + error.message : ' (로그인이 풀렸는지 확인해 주세요)'));
    }
    return;
  }

  if (t && t.dataset.went) {
    e.stopPropagation();
    const p = PLACES.find(x => String(x.id) === t.dataset.went);
    if (p) startTripFromPlace(p);
    return;
  }

  if (t && t.dataset.editOpen) {
    e.stopPropagation();
    await loadEventList();
    editId = +t.dataset.editOpen; openId = editId; render();
    return;
  }
  if (t && t.dataset.cancel) { e.stopPropagation(); editId = null; render(); return; }

  if (t && t.dataset.save) {
    e.stopPropagation();
    const id = +t.dataset.save;
    const box = document.querySelector('[data-edit="' + id + '"]');
    const msg = box.querySelector('[data-msg]');
    const status = box.querySelector('.e-status').value;
    const patch = {
      status,
      category: box.querySelector('.e-cat').value,
      season: box.querySelector('.e-season').value,
      hope: +box.querySelector('.e-hope').value,
      visited_on: box.querySelector('.e-visited').value || null,
      event_id: box.querySelector('.e-event').value || null,
      memo: box.querySelector('.e-memo').value.trim() || null,
      review: box.querySelector('.e-review').value.trim() || null,
      again: box.querySelector('.e-again').checked,
      links: box.querySelector('.e-links').value.split('\n').map(s => s.trim()).filter(Boolean),
    };
    // 사진: 새로 고른 것이 있으면 바꾸고, 「빼기」에 표시했으면 링크만 지운다.
    //
    // 스토리지의 파일 자체는 건드리지 않는다. 옮겨 온 27곳의 사진은 이벤트가 쓰고 있는
    // 바로 그 파일이라, 여기서 지우면 이벤트 쪽 사진까지 사라진다. 링크를 끊는 것으로 족하다.
    const 새사진 = box.querySelector('.e-pic').files[0];
    const 빼기 = box.querySelector('.e-pic-del');
    if (새사진) {
      msg.className = 'msg'; msg.textContent = '사진 올리는 중...';
      try {
        const up = await uploadPlacePhoto(새사진);
        patch.photo_url = up.url;
        patch.thumb_url = up.thumbUrl;
      } catch (err) {
        msg.className = 'msg err'; msg.textContent = '사진을 올리지 못했습니다: ' + err.message;
        return;
      }
    } else if (빼기 && 빼기.checked) {
      patch.photo_url = null;
      patch.thumb_url = null;
    }

    msg.className = 'msg'; msg.textContent = '저장 중...';
    const { data, error } = await sb.from('places').update(patch).eq('id', id).select().maybeSingle();
    if (error) { msg.className = 'msg err'; msg.textContent = '저장 실패: ' + error.message; return; }
    // RLS 에 막히면 오류 없이 0행이 온다 — 그때를 성공으로 읽으면 안 된다
    if (!data) { msg.className = 'msg err'; msg.textContent = '저장되지 않았습니다 (권한 확인)'; return; }
    Object.assign(PLACES.find(x => x.id === id), data);
    editId = null; render();
    return;
  }

  if (t && t.dataset.del) {
    e.stopPropagation();
    const id = +t.dataset.del;
    const p = PLACES.find(x => x.id === id);
    if (!confirm('「' + p.name + '」을 지웁니다. 되돌릴 수 없습니다.')) return;
    // 여기도 select() 가 필요하다. 막힌 delete 는 오류 없이 0행이라, 화면에서만
    // 사라지고 표에는 그대로 남는다.
    const { data, error } = await sb.from('places').delete().eq('id', id).select();
    if (error) { alert('지우지 못했습니다: ' + error.message); return; }
    if (!data || !data.length) { alert('지워지지 않았습니다 (로그인이 풀렸는지 확인해 주세요)'); return; }
    PLACES = PLACES.filter(x => x.id !== id);
    openId = editId = null; render(); redrawPins(); summary();
    return;
  }

  if (t) return;   // 링크·다른 단추는 그대로 둔다

  // 접고 펴는 것은 카드 「머리」를 눌렀을 때만이다.
  //
  // 예전에는 카드 어디를 눌러도 접혔다. 그래서 고치기 폼의 칸을 누르는 순간 카드가
  // 접혀 폼이 통째로 사라졌다 — 사진 고르기 단추를 누를 수조차 없었다. 펼친 안쪽은
  // 읽고 적는 자리이지 접는 자리가 아니다.
  const head = e.target.closest('.wcard-top');
  if (!head) return;
  const card = head.closest('[data-card]');
  if (!card) return;
  const id = +card.dataset.card;
  openId = (openId === id) ? null : id;
  if (openId !== id) editId = null;
  render();
  const p = PLACES.find(x => x.id === id);
  if (!p) return;
  if (openId === id && Number.isFinite(p.lat)) {
    // 카드를 폈으면 지도도 그 자리로. 순서가 중요하다 — focusPin 이 먼저 고른 곳을
    // 적어 두어야, 지도가 움직이며 핀을 다시 그릴 때 표시가 따라간다.
    focusPin(p);
    focusOnMap(p);
  } else if (openId === null) {
    // 접었으면 고른 표시를 풀고 띠를 전체 요약으로 되돌린다. 지도는 그대로 둔다 —
    // 접었다고 화면이 갑자기 뒤로 물러나면 어지럽다.
    summary();
    redrawPins();
  }
});

// ---------- 장소 찾기 ----------
let picked = null;
let searchTimer = null;
$('#q').addEventListener('input', (e) => {
  const kw = e.target.value.trim();
  const out = $('#searchOut');
  picked = null;
  clearTimeout(searchTimer);
  if (kw.length < 2) { out.hidden = true; return; }
  // 글자마다 물어보면 한 번 적는 동안 열 번 넘게 부른다. 잠깐 기다렸다 한 번만 부른다.
  searchTimer = setTimeout(async () => {
    try { await loadKakaoMaps(); } catch (err) { return; }
    new kakao.maps.services.Places().keywordSearch(kw, (data, status) => {
      if (status !== kakao.maps.services.Status.OK) { out.hidden = true; return; }
      out.innerHTML = '';
      data.slice(0, 6).forEach(r => {
        const b = document.createElement('button');
        b.type = 'button';
        b.innerHTML = '<b>' + escapeHTML(r.place_name) + '</b><span>' +
          escapeHTML(r.road_address_name || r.address_name || '') + '</span>';
        b.addEventListener('click', () => {
          picked = { name: r.place_name, lat: +r.y, lng: +r.x,
                     address: r.road_address_name || r.address_name || null };
          $('#q').value = r.place_name;
          out.hidden = true;
        });
        out.appendChild(b);
      });
      out.hidden = false;
    });
  }, 280);
});

// 「가본 곳」을 고르면 다녀온 날·별점·이벤트·한마디 칸이 나온다.
function syncAddMode(){
  const done = $('#status').value === 'done';
  $('#doneFields').hidden = !done;
  $('#hopeWrap').hidden = done;
}
$('#status').addEventListener('change', () => { syncAddMode(); fillEventSelect(); });

// 이벤트 목록은 관리자에게만, 그것도 처음 필요할 때 한 번만 떠 온다.
async function fillEventSelect(){
  const sel = $('#eventSel');
  if (!sel || sel.dataset.filled) return;
  await loadEventList();
  if (!EVENT_LIST.length) return;
  sel.innerHTML = '<option value="">— 나들이 없음 —</option>' +
    EVENT_LIST.map(e => '<option value="' + escapeHTML(e.event_id) + '">' +
      escapeHTML((e.event_name || e.event_id) + (e.org_name ? ' · ' + e.org_name : '')) +
      '</option>').join('');
  sel.dataset.filled = '1';
}

// 이벤트를 고르면 다녀온 날을 그 이벤트 시작일로 채워 준다 — 비어 있을 때만.
// 이미 적어 둔 날짜를 말없이 덮으면 안 된다.
$('#eventSel').addEventListener('change', (e) => {
  if ($('#visited').value) return;
  const ev = EVENT_LIST.find(x => x.event_id === e.target.value);
  if (ev && ev.start_date) $('#visited').value = ev.start_date;
  syncSeasonFromDate();
});

// 다녀온 날을 넣으면 계절도 그 달에 맞춘다. 사람이 다시 고칠 수 있다.
function syncSeasonFromDate(){
  const v = $('#visited').value;
  if (!v) return;
  const m = Number(v.split('-')[1]);
  if (!m) return;
  $('#season').value = (m === 12 || m <= 2) ? '겨울' : m <= 5 ? '봄' : m <= 8 ? '여름' : '가을';
}
$('#visited').addEventListener('change', syncSeasonFromDate);

// 고른 사진을 미리 보여 준다. 올리는 것은 「넣기」를 누를 때다.
let pickedPic = null;
$('#pic').addEventListener('change', (e) => {
  const f = e.target.files && e.target.files[0];
  pickedPic = f || null;
  const box = $('#picPreview');
  if (!f) { box.hidden = true; return; }
  const url = URL.createObjectURL(f);
  $('#picImg').src = url;
  // 미리보기용 주소는 곧 쓸모가 없어진다. 그림이 뜨고 나면 바로 놓아 준다.
  $('#picImg').onload = () => URL.revokeObjectURL(url);
  box.hidden = false;
});

$('#addBtn').addEventListener('click', async () => {
  const msg = $('#addMsg');
  const name = $('#q').value.trim();
  if (!name) { msg.className = 'msg err'; msg.textContent = '장소 이름을 적어 주세요.'; return; }
  const status = $('#status').value;
  const row = {
    name: picked ? picked.name : name,
    category: $('#cat').value,
    season: $('#season').value,
    memo: $('#memo').value.trim() || null,
    links: $('#link').value.split('\n').map(s => s.trim()).filter(Boolean),
    status,
  };
  if (status === 'done') {
    // 다녀온 곳은 기대를 적을 자리가 아니다. 별과 한마디, 그리고 언제 어느 이벤트였는지.
    row.hope = 0;
    row.visited_on = $('#visited').value || null;
    row.event_id = $('#eventSel').value || null;
    row.stars = $('#stars').value ? +$('#stars').value : null;
    row.review = $('#review').value.trim() || null;
    row.again = $('#again').checked;
  } else {
    row.hope = +$('#hope').value;
  }
  // 찾아서 고른 자리가 있으면 좌표까지 넣는다. 손으로만 적었으면 지도에는 안 찍힌다.
  if (picked) { row.lat = picked.lat; row.lng = picked.lng; row.address = picked.address; }

  // 이미 있는 곳인지 먼저 본다. 이벤트에서 옮겨 올 때 씨앤하우스가 두 번 들어가
  // 있던 것과 같은 일이 여기서도 생긴다. 이름이 같거나, 걸어서 갈 만한 거리(300m)
  // 안에 다른 곳이 이미 있으면 물어본다.
  const 같은이름 = PLACES.find(x => x.name === row.name);
  const 가까운곳 = row.lat
    ? PLACES.find(x => Number.isFinite(x.lat) && metersBetween(row, x) <= 300)
    : null;
  if (같은이름 || 가까운곳) {
    const 겹친것 = 같은이름 || 가까운곳;
    const 이유 = 같은이름
      ? '「' + 겹친것.name + '」은 이미 목록에 있습니다.'
      : '「' + 겹친것.name + '」이(가) ' + metersBetween(row, 겹친것) + 'm 거리에 이미 있습니다.';
    if (!confirm(이유 + '\n그래도 넣을까요?')) {
      msg.className = 'msg'; msg.textContent = '넣지 않았습니다.';
      return;
    }
  }

  msg.className = 'msg'; msg.textContent = '넣는 중...';

  // 사진이 있으면 먼저 올린다. 여기서 실패하면 줄 자체를 만들지 않는다 —
  // 사진 없는 줄이 남고 사람은 넣었다고 생각하는 편이 더 나쁘다.
  if (pickedPic) {
    try {
      msg.textContent = '사진 올리는 중...';
      const up = await uploadPlacePhoto(pickedPic);
      row.photo_url = up.url;
      row.thumb_url = up.thumbUrl;
    } catch (err) {
      msg.className = 'msg err'; msg.textContent = '사진을 올리지 못했습니다: ' + err.message;
      return;
    }
    msg.textContent = '넣는 중...';
  }

  const { data, error } = await sb.from('places').insert(row).select().maybeSingle();
  if (error) { msg.className = 'msg err'; msg.textContent = '넣지 못했습니다: ' + error.message; return; }
  if (!data) { msg.className = 'msg err'; msg.textContent = '넣어지지 않았습니다 (권한 확인)'; return; }

  PLACES.unshift(data);
  picked = null; pickedPic = null;
  $('#q').value = ''; $('#memo').value = ''; $('#link').value = '';
  $('#pic').value = ''; $('#picPreview').hidden = true;
  $('#visited').value = ''; $('#stars').value = ''; $('#review').value = '';
  $('#again').checked = false; $('#eventSel').value = '';
  msg.className = 'msg ok'; msg.textContent = '넣었습니다.';
  render();
  // 좌표가 있는 첫 곳이면 이제야 지도를 그릴 수 있다. 이미 그렸으면 핀만 다시 얹는다
  // (예전에는 쪽을 통째로 새로고침했다 — 스크롤과 거르개가 다 날아갔다).
  if (!mapDrawn) drawMap();
  else if (data.lat) { if (realMap) mapFit(); redrawPins(); }
});

// ---------- 목록은 누구나, 만들기·넣기·고치기·별점은 부모만 ----------
// 아이 계정은 나들이 기록을 만들거나 지울 수 없어야 한다 — isAdmin 은 부모일 때만 참이다.
async function refreshAuthUI(){
  await refreshAuth();
  await paintForRole();
}
async function paintForRole(){
  if (isAdmin) { syncAddMode(); fillEventSelect(); }
  syncToolBox();
  $('#headNote').textContent = isAdmin
    ? '다녀온 나들이를 남기고, 가보고 싶은 곳을 적어 둬요'
    : '다녀온 나들이와 가보고 싶은 곳을 한\u00a0지도에\u00a0모았어요';
  await renderEvents(true);
  render();
  if (!mapDrawn) await drawMap();
  else { redrawPins(); if (!focusedId) summary(); }
}

$('#goNewTrip').addEventListener('click', () => {
  setTab('trips');
  $('#new-event-box').scrollIntoView({ behavior: 'smooth', block: 'center' });
});
$('#goNewPlace').addEventListener('click', () => {
  setTab('want');
  $('#addBox').scrollIntoView({ behavior: 'smooth', block: 'center' });
});

(async () => {
  tab = tabFromHash();
  fState = (tab === 'done' || tab === 'want') ? tab : 'all';
  await load();
  await refreshAuthUI();
})();

// 로그인 상태가 바뀌면 관리 단추도, 보이는 나들이(비공개)도 따라 바뀌어야 한다 (common.js 가 알려 준다)
document.addEventListener('suayona:auth', () => { paintForRole(); });
