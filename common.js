// 모든 페이지가 함께 쓰는 공통 코드 — 헤더/푸터, 로그인, 이미지 업로드, 스크롤 효과.

// 들어올 때 주소 뒤에 붙어 있던 것을 그대로 적어 둔다.
// supabase-js 는 클라이언트를 만드는 순간 주소 뒤(#access_token=... 또는 #error=...)를
// 읽고 지워 버린다. 그래서 그 뒤에 보면 이미 없다 — 지워지기 전에 챙겨 둬야 한다.
const INITIAL_HASH = location.hash;

// 비밀번호 재설정 메일의 링크는 Supabase 에 적어 둔 Site URL 로 떨어진다.
// 그게 어느 페이지든(대개 첫 화면) 비밀번호 바꾸는 화면으로 옮겨 준다.
if (/[#&]type=recovery/.test(INITIAL_HASH) && !/\/reset\.html$/.test(location.pathname)) {
  location.replace('/reset.html' + INITIAL_HASH);
}

const SB_URL = 'https://ifiemaypzjwdrljmmkgb.supabase.co';
const SB_KEY = 'sb_publishable_uhn46d4RFI5DeIUjtz3IRA_U9X8iPZj';
// 인터넷이 없으면 supabase-js(CDN) 자체가 안 내려온다. 예전에는 여기서 곧바로
// 오류가 나면서 common.js 가 통째로 멈췄고, 그러면 헤더도 소리도 그리기도 다 죽었다.
// 대신 「무엇을 물어봐도 못 닿았다고 답하는」 껍데기를 세운다 — 화면은 그대로 돌고,
// 서버가 필요한 일만 평소의 실패 경로로 흘러간다.
function offlineSb(){
  const error = { message: '지금은 인터넷에 닿지 않아요', offline: true };
  const res = { data: null, error, count: null };
  const chain = new Proxy(function(){}, {
    get(t, prop){
      if (prop === 'then') return (ok, no) => Promise.resolve(res).then(ok, no);
      if (prop === 'catch') return () => chain;
      if (prop === 'finally') return fn => { try { fn(); } catch (e) { /* 오프라인 대역 — finally 안의 오류까지 흉내 낼 이유가 없다 */ } return chain; };
      return () => chain;
    },
    apply(){ return chain; },
  });
  return {
    offline: true,
    from: () => chain,
    rpc: () => chain,
    storage: { from: () => chain },
    auth: {
      getSession: async () => ({ data: { session: null }, error: null }),
      getUser: async () => ({ data: { user: null }, error: null }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe(){} } } }),
      signInWithPassword: async () => ({ data: null, error }),
      signOut: async () => ({ error: null }),
      resetPasswordForEmail: async () => ({ data: null, error }),
      updateUser: async () => ({ data: null, error }),
    },
  };
}

const sb = (typeof supabase !== 'undefined' && supabase && supabase.createClient)
  ? supabase.createClient(SB_URL, SB_KEY)
  : offlineSb();

// 어디서도 잡지 않은 약속 거부는 조용히 사라진다 — 그러면 「가끔 안 되는」 버그가
// 흔적 없이 남는다. 화면은 건드리지 않고 콘솔에만 남겨서, 나중에 열어 보면 알 수 있게 한다.
// 빈 catch 68곳이 있는 코드베이스라 더욱 그렇다: 빈 catch 는 의도, 여기 걸리는 것은 실수다.
window.addEventListener('unhandledrejection', e => {
  const r = e.reason;
  console.warn('[suayona] 잡히지 않은 약속 거부:', (r && r.message) || r);
});

// 사진은 이 버킷에 올라감 (부모로 로그인했을 때만 쓸 수 있도록 정책이 걸려 있음)
const MEDIA_BUCKET = 'event-images';        // 작품·일기·일정 사진, 목소리
const GALLERY_BUCKET = 'gallery-uploads';   // 이벤트 갤러리에 올린 사진·영상
// 사진은 이 용량을 넘을 때만 압축함 (넘지 않으면 원본 그대로 올라감).
// 3MB 로 잡아 두면 요즘 휴대폰 사진(보통 4~5MB)이 거의 다 걸려서 긴 변 2400px 로
// 줄어든다. 화면에서는 차이가 안 보이는데 무료 저장공간(1GB)은 두 배 넘게 간다.
const IMAGE_LIMIT = 3 * 1024 * 1024;         // 갤러리 사진 (일기장은 아래 POST_IMAGE_LIMIT)
/* 사진의 긴 변 상한. 용량이 작아도 이 크기로 맞춘다 — 요즘 폰 사진은 4000px 이 넘는데
   화면에서 가장 크게 보는 자리(라이트박스)도 2400px 이면 넉넉하다.
   작품(포트폴리오)에는 안 쓴다. */
const PHOTO_CAP_DIM = 2400;
/* 일기장은 더 낮게 잡는다. 일기 사진은 눌러서 크게 볼 때 **원본이 그대로** 내려가는데,
   3MB 짜리가 붙으면 밖에서 일기 한 장 보는 데 3MB 를 쓴다. 긴 변은 그대로 2400px 이고
   굽는 질만 낮아지므로 화면에서는 차이가 안 보인다. */
const POST_IMAGE_LIMIT = 1.5 * 1024 * 1024;      // 일기장 첨부 — 눌러서 보는 원본도 이 안
const PORTFOLIO_IMAGE_LIMIT = 10 * 1024 * 1024;  // 작품은 화질이 중요해서 10MB
const VIDEO_LIMIT = 100 * 1024 * 1024;

// ---------------------------------------------------------------------------
// 카카오 지도 불러오기
//
// 이 열쇠는 숨기는 값이 아니다. 카카오의 JavaScript 키는 페이지 소스에 그대로
// 들어가라고 만든 것이고, 등록해 둔 도메인(www.suayona.com)이 아니면 동작하지 않는다.
// 밖으로 나가면 안 되는 것은 REST API 키와 Admin 키 쪽이다 — 그 둘은 여기 없다.
//
// 꾸러미가 무거워서 미리 받지 않는다. 지도를 실제로 그릴 때(이벤트 목록의 지도 띠),
// 장소를 실제로 물어볼 때(관리 화면) 그때 한 번만 받아 온다.
// 서비스가 꺼져 있거나 도메인이 안 맞으면 여기서 실패하고, 부른 쪽이 조용히 접는다.
// ---------------------------------------------------------------------------
const KAKAO_JS_KEY = '4d0e9436c2a93d4222d355d33ce5045d';

let _kakaoReady = null;
function loadKakaoMaps(){
  if (_kakaoReady) return _kakaoReady;
  _kakaoReady = new Promise((resolve, reject) => {
    if (window.kakao && window.kakao.maps && window.kakao.maps.services) return resolve(true);
    const sc = document.createElement('script');
    // 부르는 곳마다 꾸러미 목록이 다르면 주소가 갈려 두 번 받게 된다 — 늘 같은 주소로 부른다.
    sc.src = 'https://dapi.kakao.com/v2/maps/sdk.js?appkey=' + KAKAO_JS_KEY +
             '&libraries=services&autoload=false';
    sc.onload = () => window.kakao.maps.load(() => resolve(true));
    sc.onerror = () => reject(new Error('카카오 지도를 불러오지 못했습니다'));
    document.head.appendChild(sc);
  });
  return _kakaoReady;
}

// ---------- 전국 시·군 지도 자료 ----------
// 첫 화면의 「다녀온 곳」과 나들이의 종이 지도가 같이 쓴다. 자료를 고치면 KOREA_SIG_V 를 올린다(늦게 받는 파일이라 배포 때 꼬리표가 안 붙는다).
const KOREA_SIG_V = '1';
function loadKoreaSig(){
  if (typeof KOREA_SIG !== 'undefined') return Promise.resolve(true);
  return new Promise(res => {
    const el = document.createElement('script');
    el.src = '/map/korea-sig.js?v=' + KOREA_SIG_V;
    el.onload = () => res(typeof KOREA_SIG !== 'undefined');
    el.onerror = () => res(false);
    document.head.appendChild(el);
  });
}

// 경계선을 풀어 시·군마다 선분 목록과 상자를 만든다. 선은 구글 폴리라인 부호다.
function koreaSigShapes(K){
  const arcs = K.arcs.map(str => {
    const pts = []; let i = 0, x = 0, y = 0;
    const next = () => {
      let r = 0, sh = 0, b;
      do { b = str.charCodeAt(i++) - 63; r |= (b & 31) << sh; sh += 5; } while (b >= 32);
      return (r & 1) ? ~(r >> 1) : (r >> 1);
    };
    while (i < str.length) { x += next(); y += next(); pts.push(x * K.quant, y * K.quant); }
    return pts;                                          // [경도, 위도, 경도, 위도 …]
  });
  return K.units.map(list => {
    let x0 = 999, y0 = 999, x1 = -999, y1 = -999;
    list.forEach(a => {
      const p = arcs[a];
      for (let j = 0; j < p.length; j += 2) {
        if (p[j] < x0) x0 = p[j]; if (p[j] > x1) x1 = p[j];
        if (p[j + 1] < y0) y0 = p[j + 1]; if (p[j + 1] > y1) y1 = p[j + 1];
      }
    });
    return { arcs: list.map(a => arcs[a]), box: [x0, y0, x1, y1] };
  });
}

// 위경도 한 점 → 시·군 번호(1부터), 모르면 0.
// 선을 오른쪽으로 긋는 반직선이 몇 번 건너는지 홀짝으로 본다. 한 시·군 안의 구 사이
// 선은 자료를 만들 때 이미 지웠다. 어느 선 안에도 안 드는 점(해변, 자료에서 뺀 작은 섬)은
// 8 km 안에서 가장 가까운 선의 시·군으로 붙인다 — 함덕 해변 일정이 그렇게 제주시가 된다.
// exact 를 켜면 붙이지 않고 선 안에 든 것만 본다.
function koreaSigAt(K, shapes, lat, lng, exact){
  if (!(lat > 0) || !(lng > 0)) return 0;
  for (let u = 0; u < shapes.length; u++) {
    const b = shapes[u].box;
    if (lng < b[0] || lng > b[2] || lat < b[1] || lat > b[3]) continue;
    let inside = false;
    shapes[u].arcs.forEach(p => {
      for (let j = 0; j + 3 < p.length; j += 2) {
        const ya = p[j + 1], yb = p[j + 3];
        if ((ya > lat) !== (yb > lat) &&
            lng < (p[j + 2] - p[j]) * (lat - ya) / (yb - ya) + p[j]) inside = !inside;
      }
    });
    if (inside) return u + 1;
  }
  if (exact) return 0;
  const m = K.nearKm / 111, kx = K.kx;
  let best = 0, bestD = m;
  for (let u = 0; u < shapes.length; u++) {
    const b = shapes[u].box;
    if (lng < b[0] - m / kx || lng > b[2] + m / kx || lat < b[1] - m || lat > b[3] + m) continue;
    shapes[u].arcs.forEach(p => {
      for (let j = 0; j + 3 < p.length; j += 2) {
        const ax = p[j] * kx, ay = p[j + 1], dx = p[j + 2] * kx - ax, dy = p[j + 3] - ay;
        const px = lng * kx;
        const t = (dx || dy) ? Math.max(0, Math.min(1, ((px - ax) * dx + (lat - ay) * dy) / (dx * dx + dy * dy))) : 0;
        const d = Math.hypot(px - ax - t * dx, lat - ay - t * dy);
        if (d < bestD) { bestD = d; best = u + 1; }
      }
    });
  }
  return best;
}

// 트랙패드에서 두 손가락을 오므리면 브라우저는 그것을 「ctrl 을 누른 채 굴린 휠」로
// 보낸다. 그런데 페이지 한가운데 띠로 놓인 지도는 scrollwheel:false 로 휠을 꺼 둔다 —
// 안 그러면 지도 위에서 페이지를 못 넘기고 지도만 확대돼 버리기 때문이다.
// 그 설정이 확대 몸짓까지 같이 꺼 버렸다. 더블클릭 확대는 다른 길이라 살아 있어서
// "핀치만 안 되는" 것처럼 보였다.
//
// 손전화는 원래 잘 된다 — 카카오가 지도 안쪽 칸에 touch-action:none 을 걸어 두어
// 손가락 몸짓을 브라우저 대신 지도가 받는다. 그래서 여기서는 휠만 손본다.
function enablePinchZoom(map, el){
  let acc = 0;
  el.addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;            // 그냥 휠은 페이지 넘기기로 그대로 둔다
    e.preventDefault();
    // 한 번 오므리면 휠 알림이 여러 번 온다. 조금 모았다가 한 칸씩 움직인다 —
    // 알림마다 한 칸씩 바꾸면 손을 대자마자 끝까지 튀어 버린다.
    acc += e.deltaY;
    if (Math.abs(acc) < 18) return;
    const step = acc > 0 ? 1 : -1;
    acc = 0;
    // 손가락이 놓인 자리를 붙잡고 확대한다(못 구하면 가운데 기준).
    let anchor = null;
    try {
      const r = el.getBoundingClientRect();
      anchor = map.getProjection().coordsFromContainerPoint(
        new kakao.maps.Point(e.clientX - r.left, e.clientY - r.top));
    } catch (err) { /* 지도가 아직 안 떴으면 기준점 없이 확대한다 */ }
    map.setLevel(map.getLevel() + step, anchor ? { anchor } : undefined);
  }, { passive:false });
}

const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));

// 모아보기(year.html)는 여기 없다. 포트폴리오의 연도 버튼 옆에서 들어간다 —
// "2026년 작품"과 "2026년 모아보기"가 메뉴에 나란히 있으면 무엇이 다른지 알기 어렵고,
// 연도를 이미 고른 자리에서 넘어가면 저쪽에서 다시 고를 필요도 없다.
// 소개는 메뉴에서 뺐다 — 첫 화면에서 아이들을 눌러 이름을 보는 쪽이 더 재미있어서.
// about.html 은 그대로 남아 있으니 주소를 아는 사람은 계속 볼 수 있다.
// 서비스 워커 등록. 신호가 끊긴 곳에서 한 번 본 쪽을 다시 여는 용도이고,
// 캐시는 네트워크가 실패했을 때만 쓴다(sw.js 에 이유를 적어 두었다).
// updateViaCache:'none' — 워커 파일까지 10분 캐시에 걸리면 고쳐도 안 바뀐다.
// isSecureContext 로 재는 이유: https 와 localhost 둘 다 걸러야 시험해 볼 수 있고,
// file:// 로 열었을 때는 등록 자체가 예외를 던진다.
if ('serviceWorker' in navigator && window.isSecureContext) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {});
  });
}

const MENU = [
  { href: '/',              label: '홈',        key: 'home' },
  // 인생 퀘스트 — 현실의 기록이 경험치가 되어 아바타가 자란다 (2026-09-17). 2026-09-18 부모 요청으로 메뉴 이름을 「수아연아」로, 자리를 홈 다음으로
  { href: '/life.html',     label: '수아연아',  key: 'life' },
  { href: '/portfolio.html',label: '작품전시실', key: 'portfolio' },   // 2026-09-15 포트폴리오 → 작품전시실(부모 요청). 주소는 그대로
  // 현실의 상장·급수·처음 해낸 것 (2026-09-14)   // 2026-09-18 부모 요청으로 작품전시실 바로 다음 자리로
  { href: '/honors.html',   label: '업적전시실', key: 'honors' },
  // 2026-09-18 「이벤트」와 「가볼 곳」을 한 쪽으로 합쳐 「나들이」가 됐다(부모 요청). 주소는 /event/ 그대로,
  // 옛 /wish/ 는 /event/#want 로 넘긴다. 이벤트 상세(/event/e/)도 같은 key 라 이 칸에 불이 들어온다.
  { href: '/event/',        label: '나들이',    key: 'event' },
  { href: '/board.html',    label: '일기장',    key: 'board' },
  // 그리기는 메뉴에 두지 않는다 — 첫 화면의 「그리러 가기」로 충분하고, 항목이
  // 일곱이면 좁은 화면에서 한 줄이 넘친다.
  // 놀이는 한 자리에 모았다 — 한 번 눌러 뛰기·지뢰찾기·모험단 (2026-09-12)
  // 2026-10-05 부모 요청: 메뉴가 많아 「게임」을 빼고 그 자리에 공부 계획. 게임은 첫 화면 마을 광장의 파란 가게로 들어간다
  { href: '/study.html',    label: '공부 계획', key: 'study' },
  { href: '/farm.html',     label: '수아연아 농장',   key: 'farm' },
];

// 로그인한 가족에게만 보이는 곳. 메뉴 목록에 섞지 않고 헤더에 아이콘 단추로 따로 둔다 —
// 공개 메뉴와 성격이 다르고, 자주 여는 곳이라 햄버거 안에 숨기면 매번 두 번 눌러야 한다.
// 하나였다가 둘이 됐다(시간표, 자매 우체통). 목록으로 바꿔 두면 세 번째가 생겨도
// 여기 한 줄만 늘리면 된다.
const PRIVATE_LINKS = [
  { href: '/time.html',  icon: '🗓️', label: '시간표',     key: 'time',  who: 'any'   },
  { href: '/notes.html', icon: '💌',  label: '자매 우체통', key: 'notes', who: 'child' },
  { href: '/settings.html', icon: '🔒', label: '공개 설정', key: 'settings', who: 'parent' },
];

let ACTIVE_KEY = null;

// ---------- 헤더 로고 · 푸터 아이콘 도트 ----------
/* 이 두 그림만 있으면 되는 쪽이 일곱(포트폴리오·일기장·우체통·시간표·한 해·공개 설정·
   비밀번호)인데, 아이콘 두 개 때문에 pixel.js 54KB 를 통째로 받고 있었다.
   원본은 pixel.js 의 SPRITES.fox / SPRITES.youtube 이고 아래는 그 사본이다.
   도트를 고칠 일이 생기면 pixel.js 와 여기를 같이 본다. */
const CHROME_PAL = { E:'#ffffff', F:'#3a3226', P:'#ffb0c4', R:'#e03e30' };
const CHROME_DOTS = {
  // 레샤 얼굴 14x12 — fox 에서 왼쪽 네 칸(꼬리)을 뗀 모습. 파비콘과 같다.
  fox: [
    '..FF......FF..',
    '.FPPF....FPPF.',
    '.FPPPFFFFPPPF.',
    'FPPPPPPPPPPPPF',
    'FEEEPPPPPPEEEF',
    'FEEFEEPPEEFEEF',
    'FEEEEEFFEEEEEF',
    'FEEEEEEEEEEEEF',
    '.FEEEEEEEEEEF.',
    '..FFPPF..FPPFF',
    '..FPPF...FPPF.',
    '..FFFF...FFFF.',
  ],
  // 유튜브 14x11
  youtube: [
    '..FFFFFFFFFF..',
    '.FRRRRRRRRRRF.',
    'FRRRRERRRRRRRF',
    'FRRRREERRRRRRF',
    'FRRRREEERRRRRF',
    'FRRRREEEERRRRF',
    'FRRRREEERRRRRF',
    'FRRRREERRRRRRF',
    'FRRRRERRRRRRRF',
    '.FRRRRRRRRRRF.',
    '..FFFFFFFFFF..',
  ],
};

function drawChromeDots(ctx, dots, s){
  for (let y = 0; y < dots.length; y++){
    const line = dots[y];
    for (let x = 0; x < line.length; x++){
      const color = CHROME_PAL[line[x]];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * s, y * s, s, s);
    }
  }
}

// ---------- 헤더 / 푸터 ----------
/* 헤더 실제 높이를 --header-h 에 넣는다.
   61px 으로 박아 뒀더니 실제 높이(69px = 위아래 여백 12px + 로고줄 + 아래 테두리 4px)와
   8px 어긋나, 그 변수를 쓰는 모든 페이지에서 초록 배지가 헤더에 가렸다. */
function syncHeaderHeight(header){
  const apply = () => {
    const h = Math.round(header.getBoundingClientRect().height);
    if (h > 0) document.documentElement.style.setProperty('--header-h', h + 'px');
  };
  apply();
  if (window.ResizeObserver) new ResizeObserver(apply).observe(header);
  else window.addEventListener('resize', apply);
  window.addEventListener('load', apply);   // 웹폰트가 늦게 오면 높이가 바뀐다
}

// 지금 철과 때를 <html> 에 달아 둔다 — 바탕색과 카드 위 눈·꽃잎이 이것을 따른다(style.css '계절과 시간').
// 눈이 쌓일 일이 없는 쪽: 첫화면(카드가 땅속에 있다), 실내인 두 전시실과 시간표 알림판과 공부 계획 교실과 오락실.
const INDOOR = ['home', 'portfolio', 'honors', 'time', 'study', 'games'];
function dressPage(){
  const d = document.documentElement.dataset;
  d.season = d.snow !== undefined ? 'winter' : seasonNow(); d.phase = phaseNow();     // 눈 온 날은 11월이나 3월이어도 겨울 차림
}
// ---------- 진짜 눈 온 날 ----------
// 서울에 지난 24시간 동안 눈이 0.5cm 넘게 왔는가. 밤새 온 눈도 아침에 쌓여 있어야 하니 지금 날씨가 아니라 하루치를 더한다.
// 11월~3월에만, 한 시간에 한 번만 묻는다. 좌표는 board.js·index.js 와 같은 구 단위 값. ?weather=snow 면 묻지 않고 눈 온 날로 본다.
let snowAsked = null;
function snowDay(){
  if (snowAsked) return snowAsked;
  const forced = new URLSearchParams(location.search).get('weather');
  if (forced) return (snowAsked = Promise.resolve(forced === 'snow'));
  if ((new Date().getMonth() + 2) % 12 > 4) return (snowAsked = Promise.resolve(false));      // 11월 → 0, 3월 → 4
  let had = null;
  try { had = JSON.parse(localStorage.getItem('sy.snowday')); } catch (e) { /* 저장이 막힌 브라우저 — 매번 묻는다 */ }
  if (had && Date.now() - had.at < 3600000) return (snowAsked = Promise.resolve(!!had.on));
  return (snowAsked = fetch('https://api.open-meteo.com/v1/forecast?latitude=37.53&longitude=127.08&hourly=snowfall&past_days=1&forecast_days=1&timezone=Asia%2FSeoul')
    .then(r => r.json()).then(j => {
      const h = j.hourly || {}, now = new Date(Date.now() + 9 * 3600000).toISOString().slice(0, 13), at = (h.time || []).findIndex(t => t.slice(0, 13) === now);
      if (at < 0) return false;
      const on = h.snowfall.slice(Math.max(0, at - 23), at + 1).reduce((a, v) => a + (v || 0), 0) >= .5;
      try { localStorage.setItem('sy.snowday', JSON.stringify({ at: Date.now(), on })); } catch (e) { /* 위와 같다 */ }
      return on;
    }).catch(() => false));                                               // 날씨는 덤이다 — 못 받으면 보통 겨울
}

// 홈으로 돌아갈 때 어느 쪽에서 나왔는지 적어 둔다 — 첫화면이 그 집 문 앞에서 시작한다(pages/index.js '문으로 나오기').
// 이 탭에서만, 첫화면이 읽으면 지운다. 새 탭으로 열거나 움직임 줄이기면 안 적는다.
const HAS_DOOR = ['portfolio', 'event', 'honors', 'quest', 'farm', 'draw', 'friends', 'games', 'run', 'mine', 'andere'];   // 마을에 제 집이 있는 쪽(village.js 의 labels)
function leaveByDoor(e){
  const a = e.target.closest && e.target.closest('a[href]');
  if (!a || a.origin !== location.origin || a.pathname !== '/' || a.hash || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  if (!HAS_DOOR.includes(location.pathname.split('/')[1].replace(/\.html$/, ''))) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try { sessionStorage.setItem('sy.from', JSON.stringify({ p: location.pathname, t: Date.now() })); } catch (err) { /* 저장이 막힌 브라우저 — 그냥 첫화면으로 간다 */ }
}

function buildChrome(activeKey){
  ACTIVE_KEY = activeKey;
  if (INDOOR.includes(activeKey)) document.documentElement.dataset.indoor = '';
  dressPage();
  setInterval(dressPage, 300000);                  // 켜 둔 채 저녁이 되어도 물든다
  snowDay().then(on => { if (on) { document.documentElement.dataset.snow = ''; dressPage(); } });
  const header = document.createElement('header');
  header.className = 'site';
  header.id = 'siteHeader';
  header.innerHTML =
    '<a class="logo" href="/">' +
      '<canvas id="logoCanvas" width="42" height="36"></canvas>' +
      '<span class="logo-text pixel">수아랑 연아랑</span>' +
    '</a>' +
    '<div class="hdr-right">' +
      '<nav id="nav">' +
        MENU.map(m =>
          '<a href="' + m.href + '"' +
          (m.external ? ' target="_blank" rel="noopener"' : '') +
          (m.key === activeKey ? ' class="active"' : '') +
          '>' + m.label + '</a>'
        ).join('') +
      '</nav>' +
      // 찾기 — 누구에게나 보인다. 작품·일기·자랑·나들이·장소를 한 칸에서(find.html).
      '<a class="hdr-icon hdr-find' + (activeKey === 'find' ? ' active' : '') + '" href="/find.html" title="찾기" aria-label="찾기">🔍</a>' +
      '<button class="hdr-auth" id="hdrAuth" aria-label="로그인">로그인</button>' +
      PRIVATE_LINKS.map(L =>
        '<a class="hdr-icon' + (L.key === activeKey ? ' active' : '') + '"' +
        ' data-private="' + L.key + '" href="' + L.href + '" hidden' +
        ' title="' + L.label + '" aria-label="' + L.label + '">' +
        L.icon + '</a>').join('') +
      '<button class="menu-toggle pixel" id="menuToggle" aria-label="메뉴 열기" aria-expanded="false" aria-controls="nav">☰</button>' +
    '</div>';
  document.body.prepend(header);
  if (activeKey !== 'home') document.addEventListener('click', leaveByDoor);
  syncHeaderHeight(header);
  buildAuthModal();
  markNewHonors();

  const footer = document.createElement('footer');
  footer.className = 'site';
  footer.innerHTML =
    '<a class="foot-link" href="https://www.youtube.com/@sooayeonatv" target="_blank" rel="noopener"' +
      ' aria-label="수아연아TV 유튜브 채널" title="수아연아TV 유튜브 채널">' +
      '<canvas id="footYoutube" width="42" height="33"></canvas>' +
    '</a>' +
    '<div class="pixel" style="margin-top:8px;">수아연아TV</div>' +
    '<div>© 2026 suayona.com</div>';
  document.body.appendChild(footer);

  // 홈·소개처럼 로그인 확인을 하지 않는 페이지에서도 비공개 메뉴는 나와야 한다.
  // getSession 은 저장된 토큰만 읽으므로 서버를 부르지 않는다.
  sb.auth.getSession().then(({ data: { session } }) => {
    if (!session) return;
    isLoggedIn = true;
    syncPrivateMenu();
    syncAuthButton();
  }).catch(() => {});

  // 로고 레샤 · 푸터 유튜브 아이콘 도트 찍기 (pixel.js 없이도 그린다)
  {
    const lc = $('#logoCanvas').getContext('2d');
    lc.imageSmoothingEnabled = false;
    drawChromeDots(lc, CHROME_DOTS.fox, 3);        // 14x12 도트 * 3 = 42x36
    const yc = $('#footYoutube').getContext('2d');
    yc.imageSmoothingEnabled = false;
    drawChromeDots(yc, CHROME_DOTS.youtube, 3);    // 14x11 * 3 = 42x33
  }

  // 모바일 메뉴
  const nav = $('#nav');
  const toggle = $('#menuToggle');
  // 열림 상태는 한 곳에서만 바꾼다 — 스크린리더가 ☰ 의 펼침 여부를 알 수 있게 aria-expanded 도 같이 맞춘다.
  const setNav = open => { nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', e => { e.stopPropagation(); setNav(!nav.classList.contains('open')); });
  nav.addEventListener('click', e => { if (e.target.tagName === 'A') setNav(false); });

  // 메뉴 밖 아무 곳이나 누르면 닫히도록 (ESC 로도 닫힘)
  document.addEventListener('click', e => {
    if (!nav.classList.contains('open')) return;
    if (nav.contains(e.target) || toggle.contains(e.target)) return;
    setNav(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') setNav(false);
  });

  // 아래로 스크롤하면 헤더 숨김.
  // 헤더 아래에 따라붙는 것(이벤트 페이지의 날짜 탭 등)이 있어서, 숨은 사실을 body 에도 남긴다.
  // 안 그러면 그것들이 헤더가 있던 자리에 그대로 떠 있어 그 틈으로 내용이 지나간다.
  let last = 0;
  window.addEventListener('scroll', () => {
    const y = window.scrollY;
    const hide = y > 200 && y > last;
    header.classList.toggle('hidden', hide);
    document.body.classList.toggle('header-hidden', hide);
    last = y;
  }, {passive:true});
}

// ---------- 스크롤 등장 ----------
function initReveal(){
  const items = $$('.reveal');
  // 여기서부터는 안전망(style.css 의 reveal-safe)을 걷는다. 안전망 덕에 이미 보이던 것이 깜빡 사라지지 않게,
  // 지금 화면에 든 것은 먼저 보인 것으로 친다(숨은 구역은 크기가 0 이라 빠진다).
  items.forEach(i => { const r = i.getBoundingClientRect(); if (r.height && r.top < innerHeight) i.classList.add('in'); });
  document.documentElement.classList.add('reveal-on');
  if (!('IntersectionObserver' in window)) { items.forEach(i => i.classList.add('in')); return; }
  const io = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (!en.isIntersecting) return;
      const delay = (Array.from(items).indexOf(en.target) % 3) * 90;
      setTimeout(() => en.target.classList.add('in'), delay);
      io.unobserve(en.target);
    });
  }, { threshold:0.12, rootMargin:'0px 0px -60px 0px' });
  items.forEach(i => io.observe(i));
}
// 나중에 만들어진 요소도 등장 효과를 받도록
function revealNow(el){ requestAnimationFrame(() => el.classList.add('in')); }

// ---------- 로그인 ----------
// ---------- 그때 몇 살 ----------
// 생일은 kids 표에 있고 가족만 읽는다. 손님 화면에서는 나이가 아예 계산되지 않는다.
const KO_NUM = ['영','한','두','세','네','다섯','여섯','일곱','여덟','아홉','열',
  '열한','열두','열세','열네','열다섯','열여섯','열일곱','열여덟','열아홉','스무'];

function koNum(n){ return KO_NUM[n] || String(n); }

// 태어난 날과 어떤 날 사이를 「여덟 살 네 달」처럼 적는다. 만 나이다.
function ageLabel(born, on){
  if (!born) return '';
  const b = new Date(born), d = new Date(on || Date.now());
  if (isNaN(b.getTime()) || isNaN(d.getTime())) return '';
  let m = (d.getFullYear() - b.getFullYear()) * 12 + (d.getMonth() - b.getMonth());
  if (d.getDate() < b.getDate()) m--;          // 생일이 아직 안 지난 달은 빼 준다
  if (m < 0) return '';                        // 태어나기 전 날짜면 아무것도 안 적는다
  const y = Math.floor(m / 12), mm = m % 12;
  if (y === 0) return mm === 0 ? '갓 태어난' : koNum(mm) + ' 달';
  return koNum(y) + ' 살' + (mm ? ' ' + koNum(mm) + ' 달' : '');
}

// 생일은 한 번 받아서 들고 있는다. 로그인 안 했으면 부르지도 않는다.
let kidsBorn = null;
async function loadKids(){
  if (kidsBorn) return kidsBorn;
  if (!isLoggedIn) return (kidsBorn = {});
  const { data } = await sb.from('kids').select('author_key, born_on');
  kidsBorn = {};
  (data || []).forEach(k => { kidsBorn[k.author_key] = k.born_on; });
  return kidsBorn;
}

// 로그인한 상태에서 「누가 · 언제」를 주면 그때 나이를 돌려준다. 없으면 빈 문자열.
function ageAt(authorKey, on){
  if (!kidsBorn || !on) return '';
  return ageLabel(kidsBorn[authorKey], on);
}

// 로그인한 사람이 부모인지 아이인지. 예전에는 "로그인했으면 관리자"였는데,
// 아이 계정이 생기면서 둘을 갈라야 했다. isAdmin 은 이제 "부모"라는 뜻이다.
let isAdmin = false;     // 부모 (작품·모든 글을 다룰 수 있음)
let isChild = false;     // 아이 (일기는 바로 실리고, 그림은 부모가 보고 건다)
let isLoggedIn = false;  // 프로필이 없어도 계정으로 들어와 있으면 참
let me = null;           // { user_id, role, display, author_key }

// 쪽 스크립트와 onAuthStateChange 가 거의 같은 순간에 부르곤 해서 profiles 를 두 번 읽었다
// (2026-09-15 로그에 46ms 간격으로 똑같은 요청 한 쌍). 이미 묻는 중이면 그 답을 같이 기다린다.
let authAsk = null;
function refreshAuth(){
  if (!authAsk) authAsk = readAuth().finally(() => { authAsk = null; });
  return authAsk;
}
async function readAuth(){
  const { data: { session } } = await sb.auth.getSession();
  me = null; isAdmin = false; isChild = false;
  isLoggedIn = !!session;
  if (!session) { syncPrivateMenu(); syncAuthButton(); return null; }

  const { data } = await sb.from('profiles')
    .select('user_id, role, display, author_key')
    .eq('user_id', session.user.id).maybeSingle();
  me = data || null;
  // 프로필이 없으면 아무 권한도 주지 않는다.
  // 예전엔 "프로필 없으면 부모"로 뒀는데, 그러면 새로 만든 계정이 전부 부모가 된다.
  // 서버 정책은 이미 막고 있어서 실제로 쓰이지는 않지만, 화면에 관리 버튼이 뜬 뒤
  // 눌러야 거절당하는 건 고장난 것과 같다.
  isAdmin = !!me && me.role === 'parent';
  isChild = !!me && me.role === 'child';
  syncPrivateMenu();
  syncAuthButton();
  return session;
}

// 다른 탭에서 로그아웃하거나 토큰이 갱신되면 이 탭의 me 도 낡는다. 세션이 바뀔 때마다
// 다시 읽어 머리(메뉴·로그인 단추)를 맞추고, 쪽 스크립트가 원하면 받을 수 있게 알림을 띄운다.
// 쪽마다의 관리 화면까지 여기서 다시 그리지는 않는다 — 그건 각 쪽이 `suayona:auth` 를 듣고 정한다.
sb.auth.onAuthStateChange((event, session) => {
  if (event !== 'SIGNED_IN' && event !== 'SIGNED_OUT' && event !== 'TOKEN_REFRESHED') return;
  // supabase-js 는 탭으로 돌아올 때마다(visibilitychange → _recoverAndRefresh) 같은 세션으로 SIGNED_IN 을
  // 다시 쏜다. 그때마다 profiles 를 새로 읽어, 2026-09-15 하루 로그에서 한 가족 계정의 요청 1229번 중
  // 317번이 profiles 였다. 사람이 그대로면(토큰만 새로 받은 것도) 다시 읽을 것이 없다.
  if (event !== 'SIGNED_OUT' && me && session && session.user && session.user.id === me.user_id) return;
  refreshAuth().then(() => document.dispatchEvent(new CustomEvent('suayona:auth', { detail: { event, me } })))
    .catch(() => { /* 세션 확인 실패는 다음 refreshAuth 에서 다시 본다 */ });
});

// 로그인/로그아웃에 맞춰 시간표 단추를 보이고 감춘다.
// 헤더는 로그인 확인보다 먼저 그려지므로, 여기서 뒤늦게 켜는 편이 깜빡임이 없다.
function syncPrivateMenu(){
  PRIVATE_LINKS.forEach(L => {
    const btn = document.querySelector('[data-private="' + L.key + '"]');
    if (!btn) return;
    // 우체통은 아이들 것이다. 부모에게는 보이지 않게 둔다 — 정책도 못 읽게 막아 두었다.
    btn.hidden = !(isLoggedIn && (L.who === 'any' ||
      (L.who === 'child' && isChild) || (L.who === 'parent' && isAdmin)));
    btn.classList.toggle('active', L.key === ACTIVE_KEY);
  });
  markUnreadNotes();
  markParentWaiting();
  markLifeQuests();
}

// 자물쇠(공개 설정) 아이콘에 「부모가 볼 것」 개수를 붙인다.
// 아이가 낸 일기·그림과 새로 온 편지가 여기서 묻히곤 했다.
// 자매 우체통은 세지 않는다 — 그건 아이들끼리의 것이라 부모에게 열지 않기로 한 자리다.
let waitingAsked = false;
function markParentWaiting(){
  const btn = document.querySelector('[data-private="settings"]');
  if (!btn || waitingAsked || !isAdmin || ACTIVE_KEY === 'settings') return;
  waitingAsked = true;
  sb.rpc('parent_digest').then(({ data }) => {
    if (!data) return;
    const n = (data.posts || 0) + (data.works || 0);
    if (!n) return;
    const b = document.createElement('span');
    b.className = 'hdr-new pixel';
    b.textContent = n > 9 ? '9+' : String(n);
    b.setAttribute('aria-label', '확인할 것 ' + n + '개');
    btn.appendChild(b);
  }, () => {});
}

// 메뉴 「수아연아」(인생 퀘스트)에 점 — 부모에겐 「확인 기다리는 퀘스트」, 아이에겐 「아직 안 본 새 퀘스트」가 있을 때.
// 가족만 묻고(손님은 표를 못 읽는다) 개수만 세며, 한 세션에 10분에 한 번. 아이가 본 시각은 life.js 가 localStorage life_seen 에 적는다.
let lifeAsked = false;
function markLifeQuests(){
  const a = document.querySelector('#nav a[href="/life.html"]');
  if (!a || lifeAsked || !me || !(isAdmin || isChild) || ACTIVE_KEY === 'life') return;
  lifeAsked = true;
  const show = n => {
    if (!n || a.querySelector('.nav-new')) return;
    const dot = document.createElement('span'); dot.className = 'nav-new'; dot.title = isAdmin ? '확인을 기다리는 퀘스트가 있어요' : '새 퀘스트가 왔어요'; dot.setAttribute('aria-label', dot.title);
    a.appendChild(dot);
    const t = document.getElementById('menuToggle');
    if (t && !t.querySelector('.nav-new')){ const d2 = dot.cloneNode(true); d2.classList.add('on-toggle'); t.appendChild(d2); }
  };
  let cached = null, seen = '';
  try { cached = JSON.parse(sessionStorage.getItem('life_wait') || 'null'); seen = localStorage.getItem('life_seen') || ''; } catch (e) { /* 저장이 막힌 브라우저 — 매번 묻는다 */ }
  if (cached && cached.who === me.user_id && Date.now() - cached.at < 10 * 60 * 1000) return show(cached.n);
  let ask = sb.from('life_quests').select('id', { count: 'exact', head: true });
  ask = isAdmin ? ask.eq('status', 'claimed') : ask.eq('status', 'open').in('who', [me.author_key, 'both', 'family']);
  if (isChild && seen) ask = ask.gt('created_at', seen);
  ask.then(({ count, error }) => {
    if (error) return;
    try { sessionStorage.setItem('life_wait', JSON.stringify({ at: Date.now(), who: me.user_id, n: count || 0 })); } catch (e) { /* 위와 같다 */ }
    show(count || 0);
  }, () => {});
}

// 메뉴 「업적전시실」에 새 자랑 점을 붙인다 — 자랑이 올라온 걸 들어가 봐야만 알 수 있었다.
// 마지막으로 본 자랑의 시각을 이 브라우저에 적어 두고(honors.js), 그보다 새것이 있으면 점.
// 표 한 줄(created_at 하나)만 읽고, 한 세션에 10분에 한 번만 묻는다. 첫 화면 그리기를 늦추지 않게 한가할 때 부른다.
function markNewHonors(){
  if (ACTIVE_KEY === 'honors') return;
  const a = document.querySelector('#nav a[href="/honors.html"]');
  if (!a) return;
  let seen = null, cached = null;
  try { seen = localStorage.getItem('honors_seen'); cached = JSON.parse(sessionStorage.getItem('honors_latest') || 'null'); } catch (e) { /* 저장이 막힌 브라우저 — 점은 안 붙인다 */ return; }
  const show = latest => {
    if (!latest || (seen && latest <= seen)) return;
    const dot = document.createElement('span'); dot.className = 'nav-new'; dot.setAttribute('aria-label', '새 자랑'); dot.title = '새 자랑이 올라왔어요';
    a.appendChild(dot);
    const t = document.getElementById('menuToggle');
    if (t){ const d2 = dot.cloneNode(true); d2.classList.add('on-toggle'); t.appendChild(d2); }   // 좁은 화면은 메뉴가 접혀 있으니 ☰ 에도
  };
  if (cached && cached.at && Date.now() - cached.at < 10 * 60 * 1000) return show(cached.latest);
  const go = () => sb.from('honors').select('created_at').order('created_at', { ascending: false }).limit(1)
    .then(({ data }) => {
      const latest = data && data[0] ? data[0].created_at : '';
      try { sessionStorage.setItem('honors_latest', JSON.stringify({ at: Date.now(), latest })); } catch (e) { /* 위와 같다 */ }
      show(latest);
    }).catch(() => {});
  if (window.requestIdleCallback) requestIdleCallback(go, { timeout: 4000 }); else setTimeout(go, 1500);
}

// 우체통 아이콘에 안 읽은 쪽지 수를 붙인다. 열어 봐야 새 쪽지가 있는지 알 수 있어서
// 답장이 며칠씩 묻히곤 했다. 헤더 개수만 세므로 본문은 가져오지 않는다.
let unreadAsked = false;
function markUnreadNotes(){
  const btn = document.querySelector('[data-private="notes"]');
  // 우체통 페이지에서는 어차피 바로 읽음이 되므로 세지 않는다.
  if (!btn || unreadAsked || !isChild || !me || ACTIVE_KEY === 'notes') return;
  unreadAsked = true;
  sb.from('sister_notes').select('id', { count: 'exact', head: true })
    .eq('to_who', me.author_key).is('read_at', null)
    .then(({ count }) => {
      if (!count) return;
      const b = document.createElement('span');
      b.className = 'hdr-new pixel';
      b.textContent = count > 9 ? '9+' : String(count);
      b.setAttribute('aria-label', '안 읽은 쪽지 ' + count + '개');
      btn.appendChild(b);
    }, () => {});
}

// ---------- 헤더의 로그인 단추와 창 ----------
// 로그인 상자는 페이지마다 따로 있었는데, 첫 페이지처럼 상자가 없는 곳에서는
// 들어갈 방법이 아예 없었다. 헤더에 두면 어느 페이지에서든 같은 자리다.
function buildAuthModal(){
  if (document.getElementById('authModal')) return;
  const m = document.createElement('div');
  m.className = 'auth-modal';
  m.id = 'authModal';
  m.hidden = true;
  m.innerHTML =
    '<div class="auth-in dot-card" role="dialog" aria-modal="true" aria-labelledby="authTitle">' +
      '<button class="auth-x" id="authClose" aria-label="닫기">✕</button>' +
      '<h4 id="authTitle">로그인</h4>' +
      '<div id="authBody"></div>' +
    '</div>';
  document.body.appendChild(m);

  document.getElementById('hdrAuth').addEventListener('click', openAuthModal);
  document.getElementById('authClose').addEventListener('click', closeAuthModal);
  m.addEventListener('click', e => { if (e.target === m) closeAuthModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !m.hidden) closeAuthModal();
  });
}

function syncAuthButton(){
  const b = document.getElementById('hdrAuth');
  if (!b) return;
  b.textContent = isLoggedIn ? (me ? me.display : '내 계정') : '로그인';
  b.classList.toggle('in', isLoggedIn);
  b.setAttribute('aria-label', isLoggedIn ? '내 계정' : '로그인');
}

async function openAuthModal(){
  // 첫 페이지처럼 로그인 확인을 미룬 곳에서는 여기서 한 번만 확인한다
  if (isLoggedIn && !me) { await refreshAuth(); }

  const body = document.getElementById('authBody');
  body.innerHTML = '';
  if (isLoggedIn) {
    document.getElementById('authTitle').textContent = '내 계정';
    const name = me ? me.display + (isChild ? ' (아이)' : '') : '이 계정';
    body.innerHTML =
      '<p class="auth-who">' + escapeHTML(name) + '(으)로 들어와 있어요.</p>' +
      '<button class="dot-btn primary" id="authOut" style="width:100%;">로그아웃</button>';
    document.getElementById('authOut').addEventListener('click', async () => {
      await sb.auth.signOut();
      location.reload();      // 페이지마다 로그인 여부에 따라 보이는 게 달라서 새로 그린다
    });
  } else {
    document.getElementById('authTitle').textContent = '로그인';
    mountLoginBox(body, () => location.reload());
  }

  document.getElementById('authModal').hidden = false;
  const first = body.querySelector('input');
  if (first) setTimeout(() => first.focus(), 40);
}

function closeAuthModal(){
  const m = document.getElementById('authModal');
  if (m) m.hidden = true;
}

// 관리자 로그인 상자를 만들어 지정한 위치에 넣음.
// onChange(isAdmin) 는 로그인/로그아웃 직후에 호출됨.
function mountLoginBox(container, onChange){
  const box = document.createElement('div');
  box.className = 'login-box dot-card';
  box.innerHTML =
    '<div class="inner">' +
      '<label class="field">이메일</label><input type="email" class="lgEmail" aria-label="이메일" autocomplete="username">' +
      '<label class="field">비밀번호</label><input type="password" class="lgPw" aria-label="비밀번호" autocomplete="current-password">' +
      '<button class="dot-btn primary lgBtn" style="width:100%; margin-top:16px;">로그인</button>' +
      '<div class="msg lgMsg"></div>' +
    '</div>';
  container.appendChild(box);

  // 비밀번호 칸에서 엔터를 치면 그대로 들어가지도록 (모바일 자판의 '완료' 도 이걸 탄다)
  box.querySelectorAll('input').forEach(inp =>
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); box.querySelector('.lgBtn').click(); }
    }));

  // 이 자리를 매번 다시 찾지 않는다. className 을 통째로 갈아끼우면서 lgMsg 라는
  // 표식까지 지워 버렸던 탓에, 한 번 실패하면 다음 누름부터 단추가 먹통이 됐다.
  const msg = box.querySelector('.lgMsg');

  box.querySelector('.lgBtn').addEventListener('click', async () => {
    msg.className = 'msg lgMsg'; msg.textContent = '로그인 중...';
    const { error } = await sb.auth.signInWithPassword({
      email: box.querySelector('.lgEmail').value.trim(),
      password: box.querySelector('.lgPw').value,
    });
    if (error) { msg.className = 'msg lgMsg err'; msg.textContent = '로그인 실패: ' + error.message; return; }
    msg.textContent = '';
    await refreshAuth();
    onChange(isAdmin);
  });
  return box;
}

// ---------- 이미지 압축 + 업로드 ----------
/* opts.capDim 을 주면 **용량이 작아도** 긴 변을 그 크기로 맞춘다.
   재 보니 저장소 400MB 중 394.9MB 가 원본 사진이고 한 장 평균이 1.68MB 였다 —
   3MB 아래는 손대지 않는 규칙 때문에 요즘 폰 사진이 거의 다 원본으로 올라간 것이다.
   작품(포트폴리오)은 화질이 중요해서 capDim 을 안 준다 — 예전 그대로 10MB 넘을 때만 줄인다. */
// ---------- 사진 속 찍은 곳(GPS) 지우기 ----------
// 휴대폰 사진의 Exif 에는 찍은 곳 좌표가 들어 있고, 저장소는 공개라 주소만 알면 누구나 받는다.
// 2026-09-15 점검: 공개 작품 사진 23장 중 11장이 같은 좌표 한 점을 달고 있었다 — 용량이 한도 아래면
// 원본을 그대로 올리는 규칙 때문이다(작품은 10MB). 다시 구우면 화질을 잃으니, 좌표 칸만 0 으로 덮는다.
// 파일 길이·오프셋이 그대로라 방향(Orientation)·찍은 날짜 같은 다른 태그와 그림 바이트는 한 개도 안 바뀐다.
// 사진 안에 든 작은 사진(MPF)에도 Exif 가 따로 있을 수 있어 끝까지 찾는다. bytes 는 그 자리에서 고친다.
// 돌려주는 wiped 는 비운 GPS 목록 수, located 는 그중 위도·경도 값이 0 이 아니던 수다.
// 안드로이드가 브라우저에 넘기며 값만 0 으로 지운 사진(갤러리 45장 등)은 wiped 1 · located 0 이다.
function scrubGpsBytes(bytes){
  const b = bytes;
  let wiped = 0, located = 0;
  if (!(b.length > 4 && b[0] === 0xFF && b[1] === 0xD8)) return { bytes: b, wiped, located };   // JPEG 가 아니다
  const SIZE = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };                   // Exif 값 종류별 바이트 수
  for (let i = 2; i + 10 < b.length; i++){
    // FF E1 [길이] 'Exif\0\0' — 그림 데이터 안의 FF 뒤에는 00 이나 RST 만 오므로 헛짚을 일이 없다
    if (b[i] !== 0xFF || b[i + 1] !== 0xE1 || b[i + 4] !== 0x45 || b[i + 5] !== 0x78 || b[i + 6] !== 0x69 ||
        b[i + 7] !== 0x66 || b[i + 8] !== 0 || b[i + 9] !== 0) continue;
    const segEnd = Math.min(b.length, i + 2 + ((b[i + 2] << 8) | b[i + 3]));
    const t = i + 10;                                              // TIFF 머리
    const le = b[t] === 0x49;
    const u16 = o => le ? b[t + o] | (b[t + o + 1] << 8) : (b[t + o] << 8) | b[t + o + 1];
    const u32 = o => (le ? b[t + o] | (b[t + o + 1] << 8) | (b[t + o + 2] << 16) | (b[t + o + 3] << 24)
                         : (b[t + o] << 24) | (b[t + o + 1] << 16) | (b[t + o + 2] << 8) | b[t + o + 3]) >>> 0;
    const inSeg = (o, n) => o >= 8 && t + o + n <= segEnd;
    const ifd0 = u32(4);
    if (inSeg(ifd0, 2)) {
      for (let k = 0, n0 = u16(ifd0); k < n0; k++){
        const e = ifd0 + 2 + 12 * k;
        if (!inSeg(e, 12) || u16(e) !== 0x8825) continue;          // 0x8825 = GPS 목록을 가리키는 칸
        const g = u32(e + 8), ng = inSeg(g, 2) ? u16(g) : 0;
        if (!ng || !inSeg(g + 2, 12 * ng)) break;
        let real = false;
        for (let j = 0; j < ng; j++){
          const ge = g + 2 + 12 * j, tag = u16(ge), len = (SIZE[u16(ge + 2)] || 1) * u32(ge + 4);
          if (len <= 4) continue;
          const off = u32(ge + 8);
          if (!inSeg(off, len)) continue;
          // 2 = 위도, 4 = 경도. 분수 여섯 개(도·분·초) 중 분자가 하나라도 0 이 아니면 진짜 좌표
          if ((tag === 2 || tag === 4) && b.subarray(t + off, t + off + len).some(x => x)) real = true;
          b.fill(0, t + off, t + off + len);                       // 칸 밖에 적힌 값(좌표 분수)
        }
        b.fill(0, t + g, t + g + 2 + 12 * ng);                     // 칸 수 0, 칸들도 0
        wiped++;
        if (real) located++;
        break;
      }
    }
    i = segEnd - 1;
  }
  return { bytes: b, wiped, located };
}

// 올리기 직전의 사진 파일에서 좌표를 지운 File 을 돌려준다. 좌표가 없던 파일은 그대로 돌려준다.
async function scrubPhotoLocation(file){
  if (!file || !file.type || !file.type.startsWith('image/')) return file;
  try {
    const r = scrubGpsBytes(new Uint8Array(await file.arrayBuffer()));
    return r.wiped ? new File([r.bytes], file.name, { type: file.type, lastModified: file.lastModified }) : file;
  } catch (e) { /* 파일을 못 읽는 브라우저 — 압축한 그대로 올린다 */ return file; }
}

// 원본을 그대로 돌려주는 길이 여럿이라, 좌표는 끝에서 한 번에 지운다.
async function compressImage(file, maxBytes, opts){
  return scrubPhotoLocation(await compressImageRaw(file, maxBytes, opts));
}
async function compressImageRaw(file, maxBytes, opts){
  opts = opts || {};
  const capDim = opts.capDim || 0;
  const maxDim = capDim || 2400;
  if (!file.type || !file.type.startsWith('image/')) return file;
  if (file.size <= maxBytes && !capDim) return file;

  const url = URL.createObjectURL(file);
  let img;
  try {
    img = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im); im.onerror = rej; im.src = url;
    });
  } catch (e) { URL.revokeObjectURL(url); return file; }

  let w = img.naturalWidth, h = img.naturalHeight;
  // 용량도 안 넘고 크기도 안 넘으면 손대지 않는다 — 다시 구우면 화질만 잃는다(찍은 곳 좌표는 compressImage 가 지운다)
  if (file.size <= maxBytes && Math.max(w, h) <= capDim) { URL.revokeObjectURL(url); return file; }
  if (Math.max(w, h) > maxDim) {
    const sc = maxDim / Math.max(w, h);
    w = Math.round(w * sc); h = Math.round(h * sc);
  }
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const draw = () => { canvas.width = w; canvas.height = h; ctx.drawImage(img, 0, 0, w, h); };

  let q = 0.9;
  draw();
  let blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', q));
  // 크기만 맞추려고 구운 것이 원본보다 커지면 원본이 낫다
  if (blob && file.size <= maxBytes && blob.size >= file.size) { URL.revokeObjectURL(url); return file; }
  while (blob && blob.size > maxBytes && q > 0.4) {
    q -= 0.1;
    blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', q));
  }
  while (blob && blob.size > maxBytes && Math.min(w, h) > 500) {
    w = Math.round(w * 0.85); h = Math.round(h * 0.85);
    draw();
    blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', q));
  }
  URL.revokeObjectURL(url);
  if (!blob) return file;
  return new File([blob], file.name.replace(/\.\w+$/, '') + '.jpg', { type:'image/jpeg' });
}

// ---------- 작은 사본(썸네일) ----------
// 격자는 손톱만 한 칸인데 원본을 통째로 받고 있었다. 1855px 짜리 사진을 264px 칸에
// 그리느라 사진 한 장에 1~2MB 가 나갔다. 올릴 때 긴 변 400px 사본을 같이 만들어 두고,
// 격자는 그것만 쓴다. 원본은 눌러서 크게 볼 때만 받는다.
const THUMB_DIM = 400;
const THUMB_Q = 0.72;

function loadImage(src){
  return new Promise((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('사진을 읽지 못했어요'));
    im.src = src;
  });
}

// 남의 출처에 있는 사진을 canvas 로 다루는 방법.
//
// <img crossOrigin="anonymous"> 로 바로 읽는 길이 짧지만, 그 사진이 이미 평범한
// <img> 로 화면에 떠서 브라우저 캐시에 들어가 있으면 브라우저(특히 사파리)가
// 캐시에 든 CORS 표시 없는 응답을 그대로 돌려준다. 그러면 캔버스가 오염되고
// toBlob 이 통째로 막힌다 — 한 장이 아니라 전부 실패한다.
//
// 그래서 fetch 로 바이트를 먼저 받아 온다. 내 손에 든 blob 에서 만든 주소는
// 같은 출처라, 캐시가 어떻든 오염될 일이 없다.
async function loadImageFromUrl(url){
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error('내려받기 실패 (HTTP ' + res.status + ')');
  const src = URL.createObjectURL(await res.blob());
  try {
    const img = await loadImage(src);
    return { img, done: () => URL.revokeObjectURL(src) };
  } catch (e) {
    URL.revokeObjectURL(src);
    throw e;
  }
}

// 원본이 이미 400px 보다 작으면 사본을 만들지 않는다 (null 을 돌려줌)
async function makeThumbBlob(img){
  const long = Math.max(img.naturalWidth, img.naturalHeight);
  if (!long || long <= THUMB_DIM) return null;
  const sc = THUMB_DIM / long;
  const w = Math.round(img.naturalWidth * sc), h = Math.round(img.naturalHeight * sc);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  c.getContext('2d').drawImage(img, 0, 0, w, h);
  return await new Promise(r => c.toBlob(r, 'image/jpeg', THUMB_Q));
}

// 원본 옆에 나란히 올린다: ".../abc.jpg" -> ".../abc.thumb.jpg"
async function uploadThumbAt(bucket, path, blob){
  const tp = path.replace(/\.\w+$/, '') + '.thumb.jpg';

  // 잘 되고 있는 '작품 올리기'와 똑같은 모양으로 부른다.
  // 원래는 upsert:true 에 맨 blob 을 넘겼는데, 그 둘 다 여기서만 쓰던 방식이었다.
  // upsert 는 파일이 이미 있는지 보려고 덮어쓰기 경로를 타는데, 이 저장소에는
  // 읽기 정책이 따로 없어서 그 길에서 걸린다.
  const file = new File([blob], tp.split('/').pop(), { type: 'image/jpeg' });
  const { error } = await sb.storage.from(bucket).upload(tp, file);

  if (error && !/exists|duplicate/i.test(error.message)) {
    throw new Error('사본 올리기 실패: ' + error.message);
  }
  // 이미 있다면 앞선 시도에서 파일만 올라가고 주소를 못 적은 것이다. 실패가 아니다.
  return sb.storage.from(bucket).getPublicUrl(tp).data.publicUrl;
}

// 서버가 돌려주는 영어 원문은 무슨 말인지 알 수 없다. 실제로 마주칠 만한 것만 옮긴다.
// 앞말의 받침을 보고 조사를 고른다. 「발 크기을(를) 잰 적이 없어요」처럼
// 괄호가 그대로 나오는 문장이 여기저기 있었다. 한글 음절과 숫자만 판단하고,
// 그 밖의 글자는 알 수 없으니 예전처럼 두 가지를 다 적는다.
// 표의 열쇠(sua/yona)를 이름으로. 그리기·이어그리기 알림이 「sua › 이어 그리기」처럼
// 열쇠를 그대로 찍고 있었다. 표는 이제 전부 sua/yona 를 쓴다(growth 는 2026-09-04 에
// 옮겼고 CHECK 로 못 박았다). 이름은 여기 한 곳에만 두고, 보여 줄 때만 바꾼다.
const HERO_NAMES = { sua: '수아', yona: '연아', together: '둘이 함께' };
function heroName(k){ return HERO_NAMES[k] || k; }

function josa(word, withJong, withoutJong){
  const s = String(word == null ? '' : word).replace(/[)\]}"'\s]+$/, '');
  const ch = s.charCodeAt(s.length - 1);
  let jong;
  if (ch >= 0xAC00 && ch <= 0xD7A3) jong = (ch - 0xAC00) % 28 !== 0;
  // 숫자는 읽는 소리로 본다 — 0 영, 1 일, 3 삼, 6 육, 7 칠, 8 팔에 받침이 있다.
  else if (ch >= 48 && ch <= 57) jong = [1,1,0,1,0,0,1,1,1,0][ch - 48] === 1;
  else return withJong + '(' + withoutJong + ')';
  return jong ? withJong : withoutJong;
}

function readableError(e){
  const m = (e && e.message) || String(e);
  if (/row-level security|permission|not authorized/i.test(m))
    return '권한이 없어요 (로그인이 풀렸는지 확인해 주세요) — ' + m;
  if (/Failed to fetch|NetworkError|HTTP 4|HTTP 5/i.test(m))
    return '사진을 내려받지 못했어요 (' + m + ')';
  if (/tainted|SecurityError/i.test(m))
    return '브라우저가 사진 읽기를 막았어요. 새로고침한 뒤 다시 눌러주세요.';
  // 서버가 값의 범위를 막았을 때. 원문은 영어라 아이가 읽을 수 없다.
  if (/check constraint/i.test(m)){
    // 따옴표가 두 번 나온다 — 앞은 표 이름, 뒤가 규칙 이름이다.
    // 그냥 첫 따옴표를 집었더니 늘 표 이름만 잡혀 아무것도 안 걸렸다.
    const c = (m.match(/check constraint "([^"]+)"/i) || [])[1] || '';
    const SAY = {
      growth_cm:            '키는 50~200cm 사이로 적어주세요.',
      growth_cm_ok:         '적을 수 있는 범위를 벗어났어요. (키 50~200cm, 발 10~35cm, 몸무게 5~120kg)',
      growth_kind_ok:       '키·발 크기·몸무게 중에서 골라주세요.',
      run_scores_name_len:  '이름은 1~8글자로 적어주세요.',
      run_scores_score_ok:  '점수가 저장할 수 있는 범위를 넘었어요.',
      doodles_theme_len:    '주제가 너무 길어요.',
    };
    return SAY[c] || ('적어주신 값이 규칙에 안 맞아요 (' + (c || m) + ')');
  }
  return m;
}

// 공개 주소에서 버킷 안 경로만 되돌림
//   ".../object/public/<버킷>/<경로>" -> "<경로>"
function pathFromPublicUrl(bucket, url){
  const tail = String(url).split('/object/public/' + bucket + '/')[1];
  return tail ? decodeURIComponent(tail.split('?')[0]) : null;
}

// ---------------------------------------------------------------------------
// 지운 뒤 저장소 치우기
//
// 지금까지는 줄만 지우고 사진 파일은 저장소에 그대로 남겨 왔다. 화면에서는 사라지니
// 눈치채기 어려운데, 무료 용량이 1GB뿐이라 지울수록 자리만 잃는 셈이었다.
// (점검해 보니 아무도 안 쓰는 파일이 39개 79MB 쌓여 있었다.)
//
// 반드시 줄을 먼저 지우고 파일을 나중에 치운다. 순서를 바꾸면 줄 지우기가 실패했을 때
// 사진 없는 줄이 남아 화면이 깨진다. 이쪽이 실패하면 파일만 남을 뿐 화면은 멀쩡하다.
// ---------------------------------------------------------------------------
async function removeStored(bucket, urls){
  const paths = [];
  for (const u of (Array.isArray(urls) ? urls : [urls])) {
    if (!u) continue;
    const path = pathFromPublicUrl(bucket, u);      // 다른 버킷 주소면 null 이라 걸러진다
    if (path && !paths.includes(path)) paths.push(path);
  }
  if (!paths.length) return 0;
  const { error } = await sb.storage.from(bucket).remove(paths);
  if (error) { console.warn('저장소 정리 실패:', error.message, paths); return 0; }
  return paths.length;
}

// ---------------------------------------------------------------------------
// 아무도 안 쓰는 파일 찾기
//
// 예전 삭제들이 줄만 지우고 파일을 남겨 둔 탓에 쌓인 것들을 치우기 위한 도구.
// 파일을 지우는 일이라 되돌릴 수 없다. 그래서 확실하지 않으면 무조건 남기는 쪽으로 만들었다:
//   · 「쓰이는지」는 DB 가 답한다(storage_file_usage) — public 의 모든 표를 통째로 훑어
//     파일 이름이 어디에든 적혀 있으면 쓰이는 것으로 친다. 전에는 여기서 「주소가 든 칸」
//     목록을 들고 있었는데, 그 목록이 새 표(honors·places)와 목소리 일기를 따라가지 못해
//     살아 있는 사진 115개를 안 쓰는 파일로 내밀었다(2026-09-19). 목록은 낡는다.
//   · 그 답을 못 받으면 아예 그만둔다 (반만 알고 지우면 멀쩡한 사진이 날아간다)
//   · 올린 지 한 시간이 안 된 파일은 건드리지 않는다 (올리는 중일 수 있다)
// ---------------------------------------------------------------------------
const CLEANUP_BUCKETS = ['event-images', 'gallery-uploads'];
const CLEANUP_MIN_AGE_MS = 60 * 60 * 1000;

// 안 쓰는 파일 목록. 지우지는 않는다 — 먼저 보여주고 확인을 받기 위해.
async function findUnusedFiles(){
  // 부모가 아니면 DB 가 거절한다. 여기서도 먼저 막아 헛걸음을 줄인다.
  if (!isAdmin) throw new Error('부모로 로그인했을 때만 쓸 수 있어요.');
  const { data, error } = await sb.rpc('storage_file_usage');
  if (error) throw new Error('파일 쓰임새를 읽지 못했어요: ' + error.message);
  const all = data || [];
  const cutoff = Date.now() - CLEANUP_MIN_AGE_MS;
  const found = [];
  let bytes = 0, tooNew = 0;
  for (const bucket of CLEANUP_BUCKETS) {
    const mine = all.filter(f => f.bucket === bucket);
    // 버킷이 통째로 비어 보이면 무언가 잘못 읽은 것이다. "파일이 없다"로 읽으면 안 된다.
    if (!mine.length) throw new Error(bucket + ' 의 파일 목록이 비어 있어요. 권한을 확인해 주세요.');
    for (const f of mine) {
      if (f.used !== false) continue;                 // true 가 아니라 「false 가 아니면」 남긴다
      if (!f.created_at || new Date(f.created_at).getTime() > cutoff) { tooNew++; continue; }
      found.push({ bucket, path: f.name, size: Number(f.size) || 0 });
      bytes += Number(f.size) || 0;
    }
  }
  return { found, bytes, tooNew };
}

async function removeUnusedFiles(found, onStep){
  let gone = 0;
  for (const bucket of CLEANUP_BUCKETS) {
    const paths = found.filter(f => f.bucket === bucket).map(f => f.path);
    for (let i = 0; i < paths.length; i += 50) {          // 한 번에 너무 많이 보내지 않는다
      const chunk = paths.slice(i, i + 50);
      const { error } = await sb.storage.from(bucket).remove(chunk);
      if (error) throw new Error('치우지 못했어요: ' + error.message);
      gone += chunk.length;
      if (onStep) onStep(gone, found.length);
    }
  }
  return gone;
}

function mbLabel(bytes){ return (bytes / 1048576).toFixed(1) + ' MB'; }

// {url, thumb} 를 담은 목록(extra_images 등)에서 주소만 한 줄로 뽑음
function urlsIn(list){
  return (Array.isArray(list) ? list : [])
    .flatMap(x => x ? [x.url, x.thumb] : [])
    .filter(Boolean);
}

// 파일 하나에서 사본을 만들어 올림. 실패해도 던지지 않는다 —
// 사본이 없으면 화면이 원본으로 물러날 뿐이라, 업로드 자체를 막을 이유가 없다.
async function makeAndUploadThumb(bucket, path, file){
  const src = URL.createObjectURL(file);
  try {
    const blob = await makeThumbBlob(await loadImage(src));
    if (!blob) return null;
    return await uploadThumbAt(bucket, path, blob);
  } catch (e) {
    console.error('썸네일 만들기 실패:', e);
    return null;                      // 사본이 없으면 화면은 원본으로 물러난다
  } finally { URL.revokeObjectURL(src); }
}

// ---------------------------------------------------------------------------
// 유튜브 영상
//
// 영상은 유튜브가 들고 있고 우리는 주소만 적어 둔다 — 저장공간을 한 칸도 안 쓴다.
// 사진이 벌써 무료 한도(1GB)의 4분의 1을 먹은 걸 생각하면 이게 작지 않다.
//
// 열쇠(API 키)도 필요 없다. 미리보기 그림은 주소만으로 받고, 제목과 채널 이름은
// oEmbed 로 물어본다. 열쇠를 쓰면 그 열쇠가 페이지 소스에 그대로 실려야 해서
// 애초에 못 쓸 길이기도 하다.
// ---------------------------------------------------------------------------

// 붙여넣은 주소에서 영상 번호(11글자)만 꺼낸다.
// 일반 주소 · youtu.be 짧은 주소 · Shorts · embed 를 다 받는다.
// 유튜브가 아닌 곳은 빈 값을 돌려준다 — evil-youtube.com 같은 흉내에 안 속게
// 점 앞까지 맞춰서 본다.
function youtubeId(raw){
  const s = String(raw || '').trim();
  if (!s) return '';
  if (/^[\w-]{11}$/.test(s)) return s;               // 번호만 붙여넣은 경우
  let u;
  try { u = new URL(s.startsWith('http') ? s : 'https://' + s); } catch (e) { return ''; }
  if (!/(^|\.)youtube\.com$|(^|\.)youtu\.be$/.test(u.hostname)) return '';
  const pick = v => (/^[\w-]{11}$/.test(v || '') ? v : '');
  if (u.hostname.endsWith('youtu.be')) return pick(u.pathname.slice(1, 12));
  const v = pick((u.searchParams.get('v') || '').slice(0, 11));
  if (v) return v;
  const m = u.pathname.match(/\/(shorts|embed|v|live)\/([\w-]{11})/);
  return m ? m[2] : '';
}

// 저장할 때는 늘 같은 모양으로 — 나중에 같은 영상인지 견주기 쉽게
function youtubeUrl(id){ return 'https://www.youtube.com/watch?v=' + id; }

// 미리보기 그림. 유튜브가 주는 것 중 골라야 한다:
//   maxresdefault  1280x720  16:9 — 높은 화질로 찍은 영상에만 있다
//   mqdefault       320x180  16:9 — 늘 있다
// hqdefault(480x360)는 늘 있지만 4:3 이라 위아래에 검은 띠가 들어 있다.
// 네모 칸에 맞춰 자르면 그 띠가 그대로 보여서 안 쓴다.
//
// 없는 그림을 물으면 유튜브는 404 를 주지 않는다. 200 과 함께 120x90 짜리
// 회색 판을 준다. 그래서 onerror 만 걸어 두면 아무 일도 안 일어나고, 그 회색 판이
// 칸에 늘어난 채로 남는다. 실제로 그렇게 됐다 — 크기를 보고 갈아 끼운다.
//
// 같은 그림을 webp 로도 준다(i.ytimg.com/vi_webp/…). 크기가 같고 잘린 자리도 같은데
// 바이트만 절반이다 — 재어 보니 222KB→100KB, 140KB→54KB 였다. 그래서 webp 로 받는다.
//
// 16:9 로 주는 크기는 두 가지뿐이다 — 320x180(mq) 과 1280x720(maxres).
// hq/sd 는 4:3 이라 위아래에 검은 띠가 들어 있어서 네모로 자르면 그 띠가 보인다.
// 그래서 그 둘만 srcset 에 얹고, 칸이 실제로 얼마나 넓은지(sizes)를 불러 주는 쪽에서 알려 준다.
// 108px 짜리 작은 칸은 브라우저가 320px 짜리를 골라 100KB 대신 15KB 만 받는다.
function youtubeThumbHTML(id, alt, cls, sizes){
  const base = 'https://i.ytimg.com/vi_webp/' + id + '/';
  const small = base + 'mqdefault.webp';
  // 큰 그림이 없으면 유튜브는 404 대신 120x90 회색 판을 준다 — 모양을 보고 갈아 끼운다.
  // srcset 이 걸려 있으면 src 만 바꿔도 안 먹으므로 srcset 을 먼저 떼어 낸다.
  // 너비(naturalWidth<200)로 재면 안 된다: srcset 의 w 후보가 골라지면 naturalWidth 는 「원본 ÷ 밀도」라
  // 폰에서는 320 짜리도 130 으로 읽혀 늘 갈아 끼웠다(2026-09-15 마무리작업에서 잰 것). 회색 판은 4:3, 진짜는 16:9 라 비율로 가른다.
  const swap = "this.onload=null; this.onerror=null; this.removeAttribute('srcset'); this.src='" + small + "';";
  return '<img' + (cls ? ' class="' + cls + '"' : '') +
    ' src="' + base + 'maxresdefault.webp"' +
    ' srcset="' + small + ' 320w, ' + base + 'maxresdefault.webp 1280w"' +
    ' sizes="' + (sizes || '100vw') + '"' +
    ' loading="lazy" decoding="async"' +
    ' onload="if(this.naturalHeight/this.naturalWidth>0.7){' + swap + '}"' +
    ' onerror="' + swap + '"' +
    ' alt="' + escapeHTML(alt || '') + '">';
}

// 재생기. 쿠키를 안 심는 주소로 띄우고, 목록에서는 안 부른다 —
// 영상마다 재생기를 미리 얹으면 페이지가 눈에 띄게 무거워진다.
function youtubeEmbedHTML(id, title, autoplay){
  return '<iframe src="https://www.youtube-nocookie.com/embed/' + id + '?rel=0' +
    (autoplay ? '&autoplay=1' : '') + '"' +
    ' title="' + escapeHTML(title || '영상') + '" loading="lazy" allowfullscreen' +
    ' allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"' +
    ' referrerpolicy="strict-origin-when-cross-origin"></iframe>';
}

// 글 안에 홀로 놓인 유튜브 주소를 찾아낸다.
// 한 줄을 통째로 차지하고 있을 때만 "이걸 보여 달라"는 뜻으로 읽는다.
// 문장 속에 섞인 주소는 그냥 둔다 — "이 주소 참고하세요" 같은 줄이
// 갑자기 커다란 영상 칸으로 부풀면 곤란하다.
function pullYoutubeLines(text){
  const ids = [], rest = [];
  String(text || '').replace(/\r\n/g, '\n').split('\n').forEach(line => {
    const one = line.trim();
    const id = (one && !/\s/.test(one)) ? youtubeId(one) : '';
    if (id) { if (!ids.includes(id)) ids.push(id); }
    else rest.push(line);
  });
  return { ids, text: rest.join('\n').replace(/\n{3,}/g, '\n\n').trim() };
}

// 미리보기 그림만 놓고, 누르면 그 자리에서 재생기로 바뀐다.
// 하루에 영상이 여럿 붙는 날도 있어서, 미리 다 얹어 두면 그 날짜 탭이 눈에 띄게 무겁다.
function youtubeCardHTML(id, label){
  return '<button type="button" class="yt-card" data-yt="' + escapeHTML(id) + '" aria-label="영상 재생">' +
    youtubeThumbHTML(id, label || '영상', '', '(max-width:640px) 92vw, 600px') +
    '<span class="yt-play"></span><span class="yt-mark">▶ 영상</span>' +
    '</button>';
}

// 재생기를 다시 그림 카드로 되돌린다.
// 유튜브 재생기는 담긴 상자를 display:none 으로 숨겨도 소리가 계속 나온다 —
// 화면에서 사라지게만 하면 배경에서 노래만 남는다. 실제로 그렇게 됐다.
// 그래서 가리는 쪽이 아니라 떼어 내는 쪽으로 멈춘다. 카드로 되돌려 두면
// 다시 돌아왔을 때 누르는 것으로 이어 볼 수 있다.
function stopYoutubeIn(root){
  if (!root) return;
  root.querySelectorAll('.yt-frame').forEach(frame => {
    const f = frame.querySelector('iframe');
    const m = f && String(f.src).match(/\/embed\/([\w-]{11})/);
    if (m) frame.outerHTML = youtubeCardHTML(m[1]);
    else frame.remove();
  });
}

// 영상 칸은 어느 페이지에서 나오든 같은 방식으로 열린다.
// 페이지마다 따로 걸면 새 자리를 만들 때 빼먹기 쉬워서 문서에 한 번만 건다.
document.addEventListener('click', e => {
  const card = e.target.closest && e.target.closest('.yt-card');
  if (!card || !card.dataset.yt) return;
  e.preventDefault();
  const box = document.createElement('div');
  box.className = 'yt-frame';
  box.innerHTML = youtubeEmbedHTML(card.dataset.yt, '영상', true);
  card.replaceWith(box);
});

// 제목과 채널 이름을 물어본다. 없는 영상·비공개 영상이면 400 을 주므로
// 저장하기 전에 걸러낼 수 있다. 그물이 끊겨 못 물어본 것과 구분해서 돌려준다.
async function youtubeInfo(id){
  try {
    const res = await fetch('https://www.youtube.com/oembed?format=json&url=' +
      encodeURIComponent(youtubeUrl(id)));
    if (res.status === 400 || res.status === 404) return { ok:false, gone:true };
    if (!res.ok) return { ok:false, gone:false };
    const j = await res.json();
    return { ok:true, title: j.title || '', channel: j.author_name || '' };
  } catch (e) { return { ok:false, gone:false }; }
}

// ---------------------------------------------------------------------------
// 이벤트 갤러리에 파일 넣기
//
// 사진을 받는 자리가 두 군데다 — 이벤트 안의 갤러리, 그리고 이벤트 목록의
// "사진 골라서 바로 만들기". 넣는 절차(압축 → 저장 → 작은 사본 → 줄 추가)는
// 똑같아서 한 벌만 둔다. 버킷 이름이나 압축 기준이 바뀔 때 한 군데만 고치면 된다.
//
// EXIF 는 부르는 쪽이 이미 읽어 둔 것을 넘겨받는다 — 한쪽은 중복을 거르려고,
// 한쪽은 날짜 범위를 정하려고 어차피 먼저 읽기 때문에 여기서 또 읽을 이유가 없다.
// compressImageToLimit 은 event/compress.js 에 있다(갤러리를 쓰는 두 페이지가 함께 부름).
// ---------------------------------------------------------------------------
function validateGalleryFile(file){
  const isVideo = file.type.startsWith('video/');
  const isImage = file.type.startsWith('image/');
  if (!isVideo && !isImage) return { ok:false, reason: file.name + ' — 사진/영상 파일만 올릴 수 있어요.' };
  // 사진은 크기 제한 없이 받고 5MB로 자동 압축함. 영상만 100MB 상한을 그대로 둠.
  if (isVideo && file.size > VIDEO_LIMIT) {
    return { ok:false, reason: file.name + ' — 영상 파일은 ' + (VIDEO_LIMIT/1024/1024) + 'MB를 넘을 수 없어요.' };
  }
  return { ok:true, isVideo };
}

// meta: { isVideo, taken_at, location_name } — 부르는 쪽이 읽어 둔 EXIF
async function putGalleryFile(eventSlug, file, meta){
  const isVideo = !!(meta && meta.isVideo);
  const uploadFile = isVideo ? file : await compressImageToLimit(file, IMAGE_LIMIT, { capDim: PHOTO_CAP_DIM });
  const path = eventSlug + '/' + Date.now() + '-' + Math.random().toString(36).slice(2,8) + '-' +
    uploadFile.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const { error: upErr } = await sb.storage.from(GALLERY_BUCKET).upload(path, uploadFile);
  if (upErr) throw upErr;
  const { data: pub } = sb.storage.from(GALLERY_BUCKET).getPublicUrl(path);
  // 격자에 쓸 작은 사본. 없어도 화면은 원본으로 물러나므로 실패해도 넘어간다.
  const thumb_url = isVideo ? null : await makeAndUploadThumb(GALLERY_BUCKET, path, uploadFile);
  const { error: insErr } = await sb.from('gallery_media').insert({
    event_id: eventSlug, media_url: pub.publicUrl, media_type: isVideo ? 'video' : 'image',
    taken_at: (meta && meta.taken_at) || null,
    location_name: (meta && meta.location_name) || null,
    thumb_url,
  });
  if (insErr) throw insErr;
}

// 이미 올라가 있는 사진들의 사본을 뒤늦게 만들어 준다.
// rows: [{id, url}] · save(id, thumbUrl) 로 각 줄을 갱신
//
// 실패를 세기만 하면 무엇이 잘못됐는지 알 길이 없다. 첫 번째 이유를 들고 나온다.
async function backfillThumbs(bucket, rows, save, onStep){
  let made = 0, skipped = 0, failed = 0, why = '';
  for (let i = 0; i < rows.length; i++) {
    if (onStep) onStep(i + 1, rows.length, made, failed);
    let handle = null;
    try {
      const path = pathFromPublicUrl(bucket, rows[i].url);
      if (!path) throw new Error('주소에서 파일 경로를 못 찾았어요');

      handle = await loadImageFromUrl(rows[i].url);
      const blob = await makeThumbBlob(handle.img);
      if (!blob) { skipped++; continue; }        // 원본이 이미 작음

      const tu = await uploadThumbAt(bucket, path, blob);
      const { error } = await save(rows[i].id, tu) || {};
      if (error) throw new Error('자리 표시 저장 실패: ' + error.message);
      made++;
    } catch (e) {
      failed++;
      if (!why) why = readableError(e);
      console.error('사본 만들기 실패', rows[i].url, e);
    } finally {
      if (handle) handle.done();
    }
  }
  return { made, skipped, failed, why };
}

// ---------------------------------------------------------------------------
// 소리
//
// 소리 파일을 하나도 받지 않는다. 브라우저가 그 자리에서 만들어 내는 소리라 0바이트다.
// 파일이었다면 짧은 것 열 개만 해도 100KB 는 됐을 자리.
//
// 소리 장치는 화면을 한 번 누르기 전에는 못 켠다(브라우저 규칙). 어차피 누를 때만
// 소리를 내므로, 처음 누르는 그 순간에 만든다.
//
// 첫 화면에만 있던 것을 여기로 옮겼다 — 전시실의 작품 효과음, 그리기의 붓 소리도
// 같은 소리통을 쓰고, 끄고 켠 것(sy.mute)도 한 곳에서 기억한다.
// ---------------------------------------------------------------------------
let _ac = null;
let SFX_MUTED = false;
try { SFX_MUTED = localStorage.getItem('sy.mute') === '1'; } catch (e) { /* 저장이 막힌 브라우저(사생활 모드·용량 초과) — 없이도 돌아간다 */ }

function sfxMuted(){ return SFX_MUTED; }
function sfxSetMuted(v){
  SFX_MUTED = !!v;
  try { localStorage.setItem('sy.mute', SFX_MUTED ? '1' : '0'); } catch (e) { /* 저장이 막힌 브라우저(사생활 모드·용량 초과) — 없이도 돌아간다 */ }
}

function tone(freq, dur, type, vol, delay){
  if (SFX_MUTED) return;
  try {
    if (!_ac) _ac = new (window.AudioContext || window.webkitAudioContext)();
    if (_ac.state === 'suspended') _ac.resume();
    const t0 = _ac.currentTime + (delay || 0);
    const o = _ac.createOscillator(), g = _ac.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t0);
    // 뚝 끊으면 「딱」 하는 잡음이 난다. 끝을 아주 짧게 흘려 보낸다.
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol == null ? 0.06 : vol, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(_ac.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* 소리는 덤이다 — 안 나도 그만 */ }
}

/* 2026-10-09 로키즈 「효과음도 좀 추가」 — 미끄러지는 소리(동물 울음), 흩뿌린 소리(비·천둥·파도·망치), 천천히 피는 소리(하늘 음성).
   모두 그 자리에서 만들어 파일이 없다. 소리를 끈 사람에게는 아무것도 안 만든다 */
function _sfxCtx(){
  if (SFX_MUTED) return null;
  try { if (!_ac) _ac = new (window.AudioContext || window.webkitAudioContext)(); if (_ac.state === 'suspended') _ac.resume(); return _ac; }
  catch (e) { return null; }
}
function slide(f0, f1, dur, type, vol, delay){
  const ac = _sfxCtx(); if (!ac) return;
  try {
    const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol == null ? 0.05 : vol, t0 + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* 소리는 덤이다 */ }
}
let _noiseBuf = null;
// 흩뿌린 소리 — kind 'lowpass'|'bandpass'|'highpass', freq → freq1 로 거름이 옮겨 간다(파도가 밀려오듯)
function noise(dur, vol, delay, freq, kind, freq1){
  const ac = _sfxCtx(); if (!ac) return;
  try {
    if (!_noiseBuf){ _noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate); const d = _noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const t0 = ac.currentTime + (delay || 0), src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), att = Math.min(0.25, dur * 0.3);
    src.buffer = _noiseBuf; src.loop = true;
    f.type = kind || 'lowpass'; f.frequency.setValueAtTime(freq || 1000, t0); if (freq1) f.frequency.exponentialRampToValueAtTime(freq1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol == null ? 0.06 : vol, t0 + att); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(ac.destination); src.start(t0); src.stop(t0 + dur + 0.05);
  } catch (e) { /* 소리는 덤이다 */ }
}
// 천천히 피었다 지는 소리 — 하늘에서 들리는 화음
function pad(freq, dur, vol, delay){
  const ac = _sfxCtx(); if (!ac) return;
  try {
    const t0 = ac.currentTime + (delay || 0), o = ac.createOscillator(), g = ac.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol == null ? 0.03 : vol, t0 + dur * 0.35); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(ac.destination); o.start(t0); o.stop(t0 + dur + 0.02);
  } catch (e) { /* 소리는 덤이다 */ }
}

// 첫 화면에서 무엇을 눌렀느냐에 따라 다른 소리
const SOUND = {
  char:    () => { tone(660, .09, 'square', .05); tone(880, .10, 'square', .05, .07); },
  secret:  () => { tone(523, .08, 'triangle', .07); tone(784, .08, 'triangle', .07, .06);
                   tone(1046, .16, 'triangle', .07, .12); },
  star:    () => tone(1320, .18, 'sine', .05),
  house:   () => tone(220, .16, 'sawtooth', .04),
  sun:     () => tone(392, .12, 'triangle', .05),
  moon:    () => tone(294, .18, 'sine', .05),
  easel:   () => tone(523, .12, 'triangle', .06),
  plant:   () => { tone(784, .07, 'sine', .05); tone(1046, .09, 'sine', .05, .05); },
  key:     () => { tone(523,.09,'square',.06); tone(659,.09,'square',.06,.08);
                   tone(784,.09,'square',.06,.16); tone(1046,.22,'square',.06,.24); },
  prop:    () => tone(440, .07, 'square', .045),
  splash:  () => { tone(320, .06, 'sine', .06); tone(180, .14, 'sine', .05, .05); },
  brush:   () => tone(1200 + Math.random() * 400, .03, 'square', .025),
  /* 농장 소리. 전에는 낚시도 반딧불이도 스프링클러도 다 「반짝」이나 「뽕」을 돌려 썼다 —
     귀로는 다 같은 일로 들렸다. 하는 일마다 결이 다르게 지었다.
     소리는 파일이 아니라 그 자리에서 만드는 것이라 여기 늘어도 0바이트다. */
  bite:    () => { tone(300, .05, 'sine', .06); tone(700, .06, 'sine', .055, .05); },        // 찌가 톡
  reel:    () => { for (let i = 0; i < 6; i++) tone(980 + i * 70, .025, 'square', .03, i * .045); },  // 줄 감기
  sprinkle:() => { for (let i = 0; i < 8; i++) tone(1500 + Math.random() * 900, .02, 'sine', .022, i * .03); },
  firefly: () => { tone(1568, .05, 'triangle', .05); tone(1976, .05, 'triangle', .05, .05); tone(2349, .12, 'triangle', .045, .10); },
  cart:    () => { tone(1318, .18, 'sine', .05); tone(1760, .24, 'sine', .045, .09); },      // 수레 방울
  chick:   () => { tone(1500, .05, 'square', .04); tone(1900, .05, 'square', .04, .06); tone(1700, .08, 'square', .04, .12); },
  medal:   () => { tone(659, .10, 'triangle', .06); tone(988, .10, 'triangle', .06, .10); tone(1318, .30, 'triangle', .06, .20); },
  fire:    () => { for (let i = 0; i < 5; i++) tone(90 + Math.random() * 70, .05, 'sawtooth', .03, i * .085); },
  // ---- 방주·대홍수·새 땅(2026-10-09) ----
  hammer:  () => { [0, .16, .32].forEach(d => { noise(.07, .09, d, 1800, 'bandpass'); tone(150, .08, 'triangle', .06, d); }); },   // 내 몫 — 망치 셋
  build:   () => { SOUND.hammer(); [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, .2, 'triangle', .05, .5 + i * .09)); },    // 한 단계가 올라갔다
  heaven:  () => { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => pad(f, 2.6, .035, i * .14)); tone(2093, .7, 'sine', .02, .7); },   // 하늘이 열린다
  chime:   () => { tone(1568, .5, 'sine', .03); tone(2093, .6, 'sine', .022, .06); },                                                  // 음성 한 줄
  rain:    () => noise(3.2, .07, 0, 1500, 'lowpass'),
  thunder: () => { noise(2.4, .15, 0, 200, 'lowpass', 60); noise(.3, .08, 0, 1100, 'lowpass'); },
  doorshut:() => { tone(68, .4, 'sawtooth', .08); noise(.35, .1, 0, 420, 'lowpass'); },
  waves:   () => { noise(1.8, .07, 0, 380, 'bandpass', 1300); noise(1.4, .05, .9, 900, 'bandpass', 300); },                        // 한 달이 흘러간다
  dove:    () => { slide(520, 430, .28, 'sine', .05); slide(545, 420, .38, 'sine', .05, .38); },
  creak:   () => slide(230, 130, .55, 'sawtooth', .03),
  rainbow: () => [523, 587, 659, 784, 880, 1046, 1318].forEach((f, i) => tone(f, .28, 'triangle', .045, i * .08)),
  card:    () => { noise(.12, .05, 0, 2600, 'highpass'); tone(1318, .18, 'triangle', .045, .1); tone(1760, .3, 'triangle', .04, .2); },   // 노아 이야기 카드 한 장 — 종이 넘김 + 방울
  // ---- 단풍·밀림·사바나 ----
  glug:    () => { slide(420, 250, .08, 'sine', .06); slide(380, 220, .09, 'sine', .06, .1); tone(1568, .1, 'triangle', .03, .2); },     // 메이플 시럽 양동이
  fruit:   () => { tone(210, .06, 'sine', .07); tone(900, .06, 'triangle', .04, .05); tone(1320, .1, 'triangle', .035, .1); },          // 망고·바오밥·올리브 줍기
  harvest: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, .12, 'square', .04, i * .07)),                                        // 풍년 — 하나 더!
  // 동물 울음 — 쓰다듬어 마음이 자랄 때, 데려올 때(call_종류)
  call_cow:     () => slide(190, 150, .6, 'sawtooth', .045),
  call_sheep:   () => { for (let i = 0; i < 6; i++) tone(330 + (i % 2) * 22, .06, 'square', .035, i * .05); },
  call_goat:    () => { for (let i = 0; i < 6; i++) tone(430 + (i % 2) * 26, .05, 'square', .033, i * .045); },
  call_pig:     () => { slide(300, 200, .12, 'square', .04); slide(320, 210, .12, 'square', .04, .15); },
  call_chicken: () => SOUND.chick(),
  call_duck:    () => { slide(700, 480, .12, 'sawtooth', .035); slide(700, 480, .12, 'sawtooth', .035, .16); },
  call_dog:     () => { slide(520, 300, .09, 'square', .045); slide(540, 300, .1, 'square', .045, .15); },
  call_cat:     () => { slide(500, 820, .16, 'sine', .04); slide(820, 480, .26, 'sine', .04, .16); },
  call_rabbit:  () => { tone(1800, .04, 'sine', .03); tone(2100, .04, 'sine', .03, .06); },
  call_gull:    () => { slide(1400, 900, .18, 'triangle', .04); slide(1400, 900, .18, 'triangle', .04, .22); },
  call_crane:   () => { slide(900, 1300, .2, 'triangle', .04); slide(950, 1350, .22, 'triangle', .04, .25); },
  call_reindeer:() => slide(240, 170, .38, 'sawtooth', .04),
  call_camel:   () => slide(160, 105, .5, 'sawtooth', .05),
  call_deer:    () => slide(920, 680, .22, 'sine', .045),
  call_squirrel:() => { for (let i = 0; i < 7; i++) tone(2400 - i * 70, .025, 'square', .025, i * .04); },
  call_monkey:  () => { slide(400, 900, .18, 'triangle', .05); slide(900, 480, .22, 'triangle', .05, .2); slide(500, 1000, .12, 'triangle', .04, .45); },
  call_parrot:  () => { slide(1200, 1800, .08, 'sawtooth', .03); slide(1700, 1100, .12, 'sawtooth', .03, .1); },
  call_giraffe: () => slide(130, 100, .45, 'sine', .06),
  call_elephant:() => { slide(380, 720, .35, 'sawtooth', .05); slide(720, 600, .3, 'sawtooth', .04, .32); },
  call_zebra:   () => { for (let i = 0; i < 5; i++) slide(720 - i * 40, 520 - i * 40, .08, 'sawtooth', .035, i * .09); },
};

// 작품에 붙이는 소리. 아이가 그림마다 하나씩 고른다 (works.sfx).
// 이름은 데이터베이스의 check 제약과 같아야 한다.
const WORK_SFX = {
  chirp:   { label:'짹짹',   play: () => { tone(1400,.06,'square',.05); tone(1800,.06,'square',.05,.07); tone(1600,.08,'square',.05,.14); } },
  boing:   { label:'통통',   play: () => { tone(300,.10,'sine',.07); tone(500,.10,'sine',.06,.09); tone(760,.14,'sine',.05,.18); } },
  sparkle: { label:'반짝',   play: () => { tone(1046,.05,'triangle',.05); tone(1318,.05,'triangle',.05,.05); tone(1568,.05,'triangle',.05,.10); tone(2093,.14,'triangle',.05,.15); } },
  drip:    { label:'또옥',   play: () => { tone(900,.05,'sine',.06); tone(420,.16,'sine',.05,.05); } },
  thud:    { label:'쿵',     play: () => tone(90,.20,'sawtooth',.07) },
  fanfare: { label:'짜잔',   play: () => { tone(523,.10,'square',.055); tone(659,.10,'square',.055,.10); tone(784,.10,'square',.055,.20); tone(1046,.26,'square',.06,.30); } },
  purr:    { label:'그르릉', play: () => { for (let i = 0; i < 6; i++) tone(120 + i % 2 * 18, .07, 'sawtooth', .045, i * .07); } },
  pop:     { label:'뽕',     play: () => { tone(700,.04,'square',.06); tone(1100,.07,'square',.05,.04); } },
};

function sfx(name){
  const f = (SOUND[name] || (WORK_SFX[name] && WORK_SFX[name].play));
  if (f) f();
}

// 오른쪽 아래 소리 끄기 단추. 첫 화면 말고 다른 쪽에서도 쓸 수 있게 여기 둔다.
function wireSoundButton(btn){
  if (!btn) return;
  const sync = () => {
    btn.textContent = sfxMuted() ? '🔇' : '🔊';
    btn.classList.toggle('off', sfxMuted());
  };
  btn.addEventListener('click', () => {
    sfxSetMuted(!sfxMuted());
    sync();
    if (!sfxMuted()) sfx('star');       // 다시 켰다는 걸 귀로 알려 준다
  });
  sync();
}

// ---------- 목소리 녹음 ----------
// 브라우저마다 받아 주는 소리 형식이 다르다. 사파리는 webm 을 못 만들고 mp4 로 준다.
// 그래서 물어보고 되는 것을 쓴다. 확장자도 거기 맞춰야 나중에 재생이 된다.
const AUDIO_TYPES = [
  { mime: 'audio/webm;codecs=opus', ext: 'webm' },
  { mime: 'audio/webm',             ext: 'webm' },
  { mime: 'audio/mp4',              ext: 'm4a'  },
  { mime: 'audio/mpeg',             ext: 'mp3'  },
];
const VOICE_MAX_SECS = 60;

function pickAudioType(){
  if (typeof MediaRecorder === 'undefined') return null;
  for (const t of AUDIO_TYPES) {
    try { if (MediaRecorder.isTypeSupported(t.mime)) return t; } catch (e) { /* 옛 브라우저는 이 호출 자체가 던진다 — 다음 형식을 본다 */ }
  }
  return { mime: '', ext: 'webm' };     // 브라우저 기본값에 맡김
}

function canRecordVoice(){
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) &&
         typeof MediaRecorder !== 'undefined';
}

// 녹음기 하나를 만들어 돌려준다. stop() 을 부르면 blob 을 준다.
// 마이크는 반드시 꺼야 한다 — 안 끄면 브라우저 탭에 녹음 표시가 계속 남는다.
async function startVoiceRecorder(onTick){
  const type = pickAudioType();
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream, type.mime ? { mimeType: type.mime } : undefined);
  const chunks = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };

  let secs = 0;
  const timer = setInterval(() => {
    secs++;
    if (onTick) onTick(secs);
    if (secs >= VOICE_MAX_SECS) stop();      // 너무 길어지지 않게 저절로 멈춤
  }, 1000);

  const done = new Promise(res => { rec.onstop = () => res(); });
  function stop(){
    if (rec.state !== 'inactive') rec.stop();
    clearInterval(timer);
    stream.getTracks().forEach(t => t.stop());   // 마이크 끄기
  }

  rec.start();
  return {
    ext: type.ext,
    stop: async () => {
      stop();
      await done;
      return { blob: new Blob(chunks, { type: chunks[0] ? chunks[0].type : type.mime }), secs };
    },
    cancel: () => { stop(); },
  };
}

async function uploadVoice(blob, ext){
  const path = 'suayona/voice/' + Date.now() + '-' +
    Math.random().toString(36).slice(2, 8) + '.' + ext;
  const file = new File([blob], path.split('/').pop(), { type: blob.type || 'audio/webm' });
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, file);
  if (error) throw new Error('목소리 올리기 실패: ' + error.message);
  return sb.storage.from(MEDIA_BUCKET).getPublicUrl(path).data.publicUrl;
}

/* ---------- 목소리 재생 고치기 ----------
   MediaRecorder 가 만든 webm 은 소리 조각마다 「이건 몇 초 지점의 소리인가」를 적어 둔다.
   그런데 크롬이 그 값을 컴퓨터의 소리 장치 시계에서 가져오는 바람에, 장치가 이미 두 시간쯤
   돌아가고 있었으면 조각들이 「7583초 지점」으로 적혀 나온다. 2026-09-10 「또비료」 일기가
   그랬다 — 재생기는 2시간 6분짜리로 읽고, 처음부터 틀면 0.12초만 소리가 나고 그 뒤로는
   두 시간 내내 조용했다. 소리 자체는 5.46초로 멀쩡히 들어 있었다.

   고치는 법: 소리를 직접 풀어 내면(decodeAudioData) 그 시각표를 아예 안 본다. 풀어 낸 것을
   WAV 로 다시 담아 재생기에 끼워 주면 길이도 소리도 제대로 나온다.
   녹음할 때 잰 길이(audio_secs)를 갖고 있으므로, 그것과 견주어 **이상할 때만** 고친다 —
   멀쩡한 것은 예전 그대로 두어 괜히 다시 받지 않는다. */
const VOICE_BAD_SLACK = 5;          // 잰 길이보다 이만큼 넘게 길면 시각표가 깨진 것으로 본다

function voiceLooksBroken(dur, secs){
  if (!(dur > 0) || !isFinite(dur)) return true;      // 길이를 모르겠다고 할 때도 고친다
  if (!secs) return dur > 3600;                       // 잰 길이가 없으면 한 시간 넘는 것만 의심
  return dur > secs * 2 + VOICE_BAD_SLACK;
}

// AudioBuffer -> WAV(16비트 한 줄). rate 를 주면 그만큼으로 줄여 담는다 — 말소리는 24kHz 면 넉넉하다.
function wavFromAudioBuffer(ab, rate){
  const src = ab.numberOfChannels > 1
    ? (() => {                                        // 여러 줄이면 한 줄로 섞는다
        const a = ab.getChannelData(0), b = ab.getChannelData(1), out = new Float32Array(a.length);
        for (let i = 0; i < a.length; i++) out[i] = (a[i] + b[i]) / 2;
        return out;
      })()
    : ab.getChannelData(0);
  const outRate = Math.min(rate || ab.sampleRate, ab.sampleRate);
  const n = Math.max(1, Math.round(src.length * outRate / ab.sampleRate));
  const pcm = new Int16Array(n);
  for (let i = 0; i < n; i++){
    // 사이값은 앞뒤를 곧게 이어 고른다 — 말소리에는 이 정도면 충분하다
    const t = i * (ab.sampleRate / outRate), j = Math.floor(t), f = t - j;
    const v = src[j] + (src[j + 1] === undefined ? 0 : (src[j + 1] - src[j]) * f);
    pcm[i] = Math.max(-1, Math.min(1, v)) * 32767;
  }
  const buf = new ArrayBuffer(44 + pcm.length * 2), dv = new DataView(buf);
  const str = (at, t) => { for (let i = 0; i < t.length; i++) dv.setUint8(at + i, t.charCodeAt(i)); };
  str(0, 'RIFF'); dv.setUint32(4, 36 + pcm.length * 2, true); str(8, 'WAVE');
  str(12, 'fmt '); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
  dv.setUint32(24, outRate, true); dv.setUint32(28, outRate * 2, true);
  dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
  str(36, 'data'); dv.setUint32(40, pcm.length * 2, true);
  new Int16Array(buf, 44).set(pcm);
  return { blob: new Blob([buf], { type: 'audio/wav' }), secs: n / outRate };
}

// 주소에서 받아 풀어 낸 뒤 WAV 로 다시 담는다. 시각표가 깨져 있어도 소리는 그대로 나온다.
async function repairVoice(url, rate){
  const res = await fetch(url, { mode: 'cors' });
  if (!res.ok) throw new Error('목소리를 받지 못했어요 (HTTP ' + res.status + ')');
  const AC = window.AudioContext || window.webkitAudioContext;
  const ac = new AC();
  try {
    const ab = await ac.decodeAudioData(await res.arrayBuffer());
    return wavFromAudioBuffer(ab, rate);
  } finally { try { ac.close(); } catch (e) { /* 이미 닫혔으면 그만이다 */ } }
}

/* 목소리 재생기 하나를 붙인다. 길이가 이상하면 조용히 고쳐서 갈아 끼운다.
   fix 를 주면(부모만) 저장된 파일까지 고쳐 담는 단추가 함께 붙는다.
   fix = { table, id, onDone } — 그 줄의 audio_url 을 새 주소로 바꾼다. */
function mountVoice(host, url, secs, fix){
  host.innerHTML = '';
  const au = document.createElement('audio');
  au.controls = true; au.preload = 'metadata'; au.src = url;
  const note = document.createElement('div');
  note.className = 'voice-note'; note.hidden = true;
  host.appendChild(au); host.appendChild(note);

  let repaired = null;                                   // 고쳐 담은 것 { blob, secs }
  async function check(){
    if (!voiceLooksBroken(au.duration, secs)) return;
    note.hidden = false;
    note.textContent = '재생기가 길이를 잘못 읽었어요 — 고쳐서 트는 중…';
    try {
      repaired = await repairVoice(url);
      const at = au.currentTime, was = !au.paused;
      au.src = URL.createObjectURL(repaired.blob);
      au.load();
      if (was) { au.currentTime = at; au.play().catch(() => {}); }
      note.textContent = '길이가 잘못 적힌 녹음이라 고쳐서 틀어요 (' + secsLabel(repaired.secs) + ')';
      if (fix && isAdmin) addFixBtn();
    } catch (e) {
      note.textContent = '고치지 못했어요: ' + e.message;
    }
  }
  function addFixBtn(){
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'dot-btn small'; b.textContent = '저장된 파일도 고쳐 담기';
    b.addEventListener('click', async () => {
      b.disabled = true; b.textContent = '고치는 중…';
      try {
        // 올리는 것은 24kHz 한 줄로 줄여 담는다 — 말소리는 그대로고 자리는 훨씬 덜 든다
        const small = await repairVoice(url, 24000);
        const newUrl = await uploadVoice(small.blob, 'wav');
        const { error } = await sb.from(fix.table)
          .update({ audio_url: newUrl, audio_secs: Math.round(small.secs) }).eq('id', fix.id);
        if (error) throw error;
        b.textContent = '고쳤어요 — 새로고침하면 보여요';
        // 옛 파일은 지우지 않는다. 되돌릴 자리를 남겨 둔다.
        if (fix.onDone) fix.onDone(newUrl);
      } catch (e) {
        b.disabled = false; b.textContent = '다시 해보기';
        note.textContent = '고쳐 담지 못했어요: ' + e.message;
      }
    });
    note.appendChild(document.createElement('br'));
    note.appendChild(b);
  }
  au.addEventListener('loadedmetadata', check, { once: true });
  if (au.readyState >= 1) check();
  return au;
}

function secsLabel(n){
  const s = Math.max(0, Math.round(n || 0));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

// folder 예: 'works' / 'posts'
// imageLimit 을 주면 그 용량 기준으로 압축함 (안 주면 기본 3MB)
// opts.capDim 을 주면 용량이 작아도 긴 변을 그 크기로 맞춤 (작품은 안 준다)
async function uploadMedia(file, folder, imageLimit, opts){
  const isVideo = file.type.startsWith('video/');
  if (isVideo && file.size > VIDEO_LIMIT) {
    throw new Error('영상은 ' + (VIDEO_LIMIT/1024/1024) + 'MB를 넘을 수 없어요.');
  }
  const upFile = isVideo ? file : await compressImage(file, imageLimit || IMAGE_LIMIT, opts);
  const safe = upFile.name.replace(/[^a-zA-Z0-9.\-_]/g, '_');
  const path = 'suayona/' + folder + '/' + Date.now() + '-' +
    Math.random().toString(36).slice(2,8) + '-' + safe;
  const { error } = await sb.storage.from(MEDIA_BUCKET).upload(path, upFile);
  if (error) throw error;
  const { data } = sb.storage.from(MEDIA_BUCKET).getPublicUrl(path);
  const thumbUrl = isVideo ? null : await makeAndUploadThumb(MEDIA_BUCKET, path, upFile);
  return { url: data.publicUrl, thumbUrl, type: isVideo ? 'video' : 'image' };
}

// ---------- 라이트박스 ----------
// items: [{ media_url, media_type, caption }]
function createLightbox(){
  const lb = document.createElement('div');
  lb.className = 'lightbox';
  lb.innerHTML =
    '<button class="dot-btn small lightbox-close" aria-label="닫기">✕ 닫기</button>' +
    '<button class="lightbox-nav prev" aria-label="이전">‹</button>' +
    '<button class="lightbox-nav next" aria-label="다음">›</button>' +
    '<img id="lbImg" alt=""><video id="lbVid" controls playsinline style="display:none;"></video>' +
    '<div class="lightbox-cap" id="lbCap"></div>';
  document.body.appendChild(lb);

  let items = [], idx = 0;
  const img = lb.querySelector('#lbImg'), vid = lb.querySelector('#lbVid');
  const cap = lb.querySelector('#lbCap');
  const prev = lb.querySelector('.prev'), next = lb.querySelector('.next');

  function render(){
    const it = items[idx];
    if (!it) return;
    if (it.media_type === 'video') {
      img.style.display = 'none';
      vid.style.display = 'block'; vid.src = it.media_url;
    } else {
      vid.pause(); vid.style.display = 'none';
      img.style.display = 'block'; img.src = it.media_url;
    }
    const pos = items.length > 1 ? '  (' + (idx+1) + ' / ' + items.length + ')' : '';
    cap.textContent = (it.caption || '') + pos;
    const multi = items.length > 1;
    prev.hidden = !multi; next.hidden = !multi;
    lb.scrollTop = 0;   // 사진을 넘길 때마다 맨 위부터 보이게
  }
  // 사진을 크게 띄우면 뒤로가기 자리를 하나 만들어 둔다. 손전화에서 창을 닫는
  // 몸짓이 곧 뒤로가기라, 그냥 두면 사진 한 장 닫으려다 페이지를 떠나게 된다.
  let pushed = false;

  function open(list, i){
    items = list; idx = i;
    if (!pushed) { history.pushState({ lb:true }, ''); pushed = true; }
    lb.classList.add('open');
    document.body.classList.add('lb-open');   // 헤더를 잠시 숨김
    document.body.style.overflow = 'hidden';
    render();
  }
  // 화면만 정리한다. 뒤로가기 자리는 부르는 쪽이 맡는다.
  function closeView(){
    lb.classList.remove('open');
    document.body.classList.remove('lb-open');
    document.body.style.overflow = '';
    vid.pause();
  }
  // ✕ · ESC · 바깥 누르기 — 뒤로가기와 같은 길로 닫는다.
  // 그래야 열고 닫을 때마다 자리가 쌓여 뒤로를 여러 번 눌러야 하는 일이 없다.
  function close(){
    if (!lb.classList.contains('open')) return;
    if (pushed) { history.back(); return; }   // 아래 popstate 가 받아서 닫는다
    closeView();
  }
  window.addEventListener('popstate', () => {
    pushed = false;
    if (lb.classList.contains('open')) closeView();
  });
  function go(d){ idx = (idx + d + items.length) % items.length; render(); }

  lb.addEventListener('click', e => { if (e.target === lb) close(); });
  lb.querySelector('.lightbox-close').addEventListener('click', close);
  prev.addEventListener('click', e => { e.stopPropagation(); go(-1); });
  next.addEventListener('click', e => { e.stopPropagation(); go(1); });
  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'ArrowRight') go(1);
  });

  // 모바일 좌우 스와이프
  let sx = 0, sy = 0, tracking = false;
  lb.addEventListener('touchstart', e => {
    if (e.touches.length !== 1) { tracking = false; return; }
    sx = e.touches[0].clientX; sy = e.touches[0].clientY; tracking = true;
  }, {passive:true});
  lb.addEventListener('touchend', e => {
    if (!tracking) return;
    tracking = false;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
  }, {passive:true});

  return { open, close };
}

// ---------- 날짜 표시 ----------
function formatDate(iso){
  const d = new Date(iso);
  if (isNaN(d)) return '';
  const p = n => String(n).padStart(2, '0');
  return d.getFullYear() + '.' + p(d.getMonth()+1) + '.' + p(d.getDate());
}

// 맥에서 친 글은 한글이 자모로 쪼개진 NFD 로 저장돼 있는 경우가 있다.
// 눈으로는 같지만 글자 수도 다르고 비교도 안 붙으므로, 화면에 내기 전에 NFC 로 모은다.
// 행사 세 쪽(목록·상세·관리)이 똑같이 갖고 있던 날짜 열쇠 함수. 한 곳으로 모았다.
// 두 자리 사이의 거리(m). 하버사인을 쓸 만큼 멀지 않아 평면으로 셈해도 된다 —
// 우리가 볼 거리는 길어야 몇 km 이고, 위도 1도를 111km 로 두면 그 안에서는 오차가
// 몇 m 밖에 안 난다. 경도는 위도에 따라 좁아지므로 cos 을 곱한다.
// 두 곳(가볼 곳, 이벤트 지도)이 각자 갖고 있던 것을 여기로 모았다.
/* ---------- 일정 카드 차례 ----------
   일정은 시작 시각 순으로 놓는다. 나중에 생각난 일정을 맨 뒤에 넣어도 제자리를
   찾아가게 하려는 것이다. 시간을 안 적은 것은 뒤로 미루고, 그것들끼리는 넣은
   차례(sort_order)를 지킨다 — 「몇 시」가 없는 일정은 사람이 정한 차례가 뜻을 갖는다. */
function scheduleStartMinutes(time){
  const m = String(time || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return null;
  return (+m[1]) * 60 + (+m[2]);
}

function bySchedule(a, b){
  const ta = scheduleStartMinutes(a.time), tb = scheduleStartMinutes(b.time);
  if (ta !== null && tb !== null && ta !== tb) return ta - tb;
  if (ta === null && tb !== null) return 1;
  if (ta !== null && tb === null) return -1;
  return ((a.sort_order || 0) - (b.sort_order || 0)) || ((a.id || 0) - (b.id || 0));
}

function metersBetween(a, b){
  const dLat = (a.lat - b.lat) * 111000;
  const dLng = (a.lng - b.lng) * 111000 * Math.cos((a.lat + b.lat) / 2 * Math.PI / 180);
  return Math.round(Math.sqrt(dLat * dLat + dLng * dLng));
}

function isoToDateKey(iso){
  const [y,m,d] = iso.split('-').map(Number);
  return [y, m-1, d];
}

// 행사 날짜 판(탭) 만들기 — 시작일이 d1, 그 다음 날이 d2 … 로 이어진다.
// 행사 쪽 세 화면이 같은 규칙을 써야 해서 여기에 둔다.
//
// pad 를 주면 기간 앞뒤로 그만큼 날을 더 만든다. 하루 일찍 내려간 날, 돌아온
// 다음 날처럼 기간에서 삐져나온 일정을 적으라고 열어 두는 자리다.
//
// 앞에 붙는 날은 d1 보다 앞이라 번호를 물려받을 수 없다. 그래서 dm1(하루 전),
// dm2(이틀 전) 처럼 따로 이름을 준다 — 앞날부터 d1 로 다시 번호를 매기면
// 이미 저장된 일정의 판 이름이 통째로 밀려서 날짜가 어긋난다.
// 뒤에 붙는 날은 번호가 그냥 이어지므로(d5, d6 …) 겹칠 일이 없다.
//
// extra: true 인 판은 원래 기간 밖이다 — 비어 있으면 감추는 데 쓴다.
const PANEL_PAD_DAYS = 3;

function buildDayPanels(startDate, endDate, pad){
  const n = Math.max(0, pad | 0);
  const key = d => [d.getFullYear(), d.getMonth(), d.getDate()];
  const panels = [];

  for (let k = n; k >= 1; k--) {
    panels.push({ id: 'dm' + k, extra: true,
                  dateKey: key(new Date(startDate[0], startDate[1], startDate[2] - k)) });
  }

  const cur  = new Date(startDate[0], startDate[1], startDate[2]);
  const last = new Date(endDate[0], endDate[1], endDate[2]);           // 원래 마지막 날
  const end  = new Date(endDate[0], endDate[1], endDate[2] + n);
  for (let i = 1; cur <= end; i++) {
    panels.push({ id: 'd' + i, dateKey: key(cur), extra: cur > last });
    cur.setDate(cur.getDate() + 1);
  }
  return panels;
}

/* 보이는 기간. 기간 밖(여분) 날짜에 적어 둔 일정이 있으면 그만큼 넓혀서 돌려준다.
   하루 일찍 내려간 날을 적어 두면 카드와 머리글의 「8. 5 ~ 8. 8」도 「8. 4 ~ 8. 8」이 된다.

   **판 이름(d1·dm1…)은 건드리지 않는다.** 시작일을 옮겨 번호를 다시 매기면 이미 저장된
   일정의 판 이름이 통째로 한 칸씩 밀려 날짜가 어긋난다(buildDayPanels 의 설명 참고).
   그래서 여기서 넓히는 것은 **보여 주는 글자뿐**이고, 저장된 것은 그대로다. */
function shownRange(startDate, endDate, panelIdsWithRows){
  const have = new Set(panelIdsWithRows || []);
  const cmp = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || (a[2] - b[2]);
  let s = startDate, e = endDate;
  if (!s || !e) return { startDate: s, endDate: e, changed: false };
  buildDayPanels(s, e, PANEL_PAD_DAYS).forEach(p => {
    if (!p.extra || !p.dateKey || !have.has(p.id)) return;
    if (cmp(p.dateKey, s) < 0) s = p.dateKey;
    if (cmp(p.dateKey, e) > 0) e = p.dateKey;
  });
  return { startDate: s, endDate: e, changed: s !== startDate || e !== endDate };
}

function escapeHTML(s){
  return String(s == null ? '' : s).normalize('NFC')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;')
    .replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ============================================================================
// 글 서식 — 일정표의 커스텀 탭과 일기장이 함께 쓴다.
// 저장되는 것은 글자(마크다운 비슷한 문법)이고, 도구막대는 그 문법을 커서 자리에
// 대신 찍어주는 역할만 한다. 손으로 직접 써도 똑같이 동작한다.
// ============================================================================

// 노트 탭용 서식을 HTML로 변환함. 관리자 화면의 서식 버튼이 넣어주는 문법과 짝이다.
//
//   블록      # 큰제목 / ## 중간제목 / ### 작은제목
//             > 인용문
//             - 글머리 목록      1. 번호 목록
//             ---               구분선
//             칸|칸|칸           표 (연달아 쓴 줄이 한 표, 첫 줄이 머리)
//             ![](주소)          사진
//   글자안     **굵게**  *기울임*  ~~취소선~~  ==형광펜==  [글자](주소)
//
// 빈 줄은 문단·표·목록 구간을 끊는 용도다.

// 한 줄 안의 글자 서식. escapeHTML 을 먼저 걸고 나서 태그를 만들기 때문에,
// 사용자가 <script> 를 적어도 그대로 글자로만 남는다.
function inlineFmt(s){
  let t = escapeHTML(s);
  // 링크는 먼저 자리표로 빼 두었다가 맨 끝에 되돌린다. 주소 안의 == · ** · ~~ 가 아래 서식에 걸려
  // href 속에 태그가 끼어들었다 — [a](http://x/==b==) 가 <a> 를 깨뜨리고 target·rel 을 날렸다.
  // 자리표의 < > 는 escapeHTML 을 거친 글에는 나올 수 없는 글자라 본문과 부딪히지 않는다.
  const links = [];
  t = t.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, (m, txt, url) => {
    links.push({ txt, url });
    return '<' + (links.length - 1) + '>';
  });
  const fmt = x => x
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<s>$1</s>')
    .replace(/==([^=]+)==/g, '<mark class="note-mark">$1</mark>');
  // 되돌리기를 서식보다 먼저 하면 안 된다(주소가 다시 서식에 걸린다). 그래서 자리표인 채로 서식을 입히고,
  // 자리표는 서식이 만든 태그(<strong> 등)와 헷갈리지 않게 숫자만 든 꼴로 찾는다.
  t = fmt(t);
  return t.replace(/<(\d+)>/g, (m, i) => {
    const L = links[+i];
    return L ? '<a class="note-link" href="' + L.url + '" target="_blank" rel="noopener">' + fmt(L.txt) + '</a>' : '';
  });
}

function renderNoteContent(text){
  if (!text || !text.trim()) return '';
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  const parts = [];
  let mode = null; // 'para' | 'table' | 'ul' | 'ol' | 'quote'
  let buf = [];

  function flush(){
    if (!buf.length) { mode = null; return; }
    if (mode === 'table') {
      const rows = buf
        .map(l => l.replace(/^\|/, '').replace(/\|$/, '').split('|').map(c => c.trim()))
        .filter(cells => !cells.every(c => /^:?-{1,}:?$/.test(c))); // 마크다운 구분선(---) 행은 무시
      if (rows.length) {
        const [header, ...body] = rows;
        const thead = '<thead><tr>' + header.map(c => '<th>' + inlineFmt(c) + '</th>').join('') + '</tr></thead>';
        const tbody = body.length
          ? '<tbody>' + body.map(r => '<tr>' + r.map(c => '<td>' + inlineFmt(c) + '</td>').join('') + '</tr>').join('') + '</tbody>'
          : '';
        parts.push('<div class="note-table-wrap"><table class="note-table">' + thead + tbody + '</table></div>');
      }
    } else if (mode === 'ul' || mode === 'ol') {
      const tag = mode === 'ul' ? 'ul' : 'ol';
      parts.push('<' + tag + ' class="note-list">' +
        buf.map(l => '<li>' + inlineFmt(l) + '</li>').join('') + '</' + tag + '>');
    } else if (mode === 'quote') {
      parts.push('<blockquote class="note-quote">' + buf.map(inlineFmt).join('<br>') + '</blockquote>');
    } else if (mode === 'para') {
      parts.push('<p class="note-para">' + buf.map(inlineFmt).join('<br>') + '</p>');
    }
    buf = []; mode = null;
  }

  lines.forEach(raw => {
    const line = raw.trim();
    if (!line) { flush(); return; }

    if (/^-{3,}$/.test(line)) { flush(); parts.push('<hr class="note-hr">'); return; }
    if (line.startsWith('### ')) { flush(); parts.push('<h5 class="note-minorheading">' + inlineFmt(line.slice(4)) + '</h5>'); return; }
    if (line.startsWith('## '))  { flush(); parts.push('<h4 class="note-subheading">' + inlineFmt(line.slice(3)) + '</h4>'); return; }
    if (line.startsWith('# '))   { flush(); parts.push('<h3 class="note-heading">' + inlineFmt(line.slice(2)) + '</h3>'); return; }

    // 유튜브 주소가 한 줄을 통째로 차지하고 있으면 영상 칸으로 바꾼다.
    // 바로 아래 사진 규칙과 같은 자리, 같은 방식이다.
    if (!/\s/.test(line)) {
      const yt = youtubeId(line);
      if (yt) { flush(); parts.push('<div class="note-video">' + youtubeCardHTML(yt) + '</div>'); return; }
    }

    const img = line.match(/^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/);
    if (img) {
      flush();
      parts.push('<div class="note-img-wrap"><img class="note-img" src="' + escapeHTML(img[2]) +
        '" alt="' + escapeHTML(img[1]) + '" loading="lazy"></div>');
      return;
    }

    let lineMode, body = line;
    if (/^>\s?/.test(line))            { lineMode = 'quote'; body = line.replace(/^>\s?/, ''); }
    else if (/^[-*]\s+/.test(line))    { lineMode = 'ul';    body = line.replace(/^[-*]\s+/, ''); }
    else if (/^\d+[.)]\s+/.test(line)) { lineMode = 'ol';    body = line.replace(/^\d+[.)]\s+/, ''); }
    else if (line.includes('|'))       { lineMode = 'table'; }
    else                               { lineMode = 'para'; }

    if (lineMode !== mode) flush();
    mode = lineMode;
    buf.push(body);
  });
  flush();

  return parts.join('');
}

// ============================================================================
// 글쓰기 도구막대 — 네이버 블로그 편집기처럼 버튼으로 서식을 넣는다.
// 저장되는 것은 여전히 글자(마크다운 비슷한 문법)이고, 버튼은 그 문법을
// 커서 자리에 대신 찍어주는 역할만 한다. 그래서 손으로 직접 써도 그대로 동작한다.
// 아래 문법은 compress.js 의 renderNoteContent 와 짝을 이룬다.
// ============================================================================

// 커서 위치에 넣기 / 선택한 글자를 감싸기
function fmtWrap(ta, before, after, placeholder){
  const s = ta.selectionStart, e = ta.selectionEnd;
  const sel = ta.value.slice(s, e) || placeholder || '';
  ta.value = ta.value.slice(0, s) + before + sel + after + ta.value.slice(e);
  ta.focus();
  ta.selectionStart = s + before.length;
  ta.selectionEnd = s + before.length + sel.length;
  ta.dispatchEvent(new Event('input', { bubbles:true }));
}

// 선택한 줄들의 앞에 표시를 붙이거나 뗀다 (제목·목록·인용문용)
function fmtLinePrefix(ta, prefix, numbered){
  const v = ta.value;
  const s = v.lastIndexOf('\n', ta.selectionStart - 1) + 1;
  let e = v.indexOf('\n', ta.selectionEnd);
  if (e === -1) e = v.length;
  const lines = v.slice(s, e).split('\n');
  // 이미 같은 표시가 붙어 있으면 떼어낸다 (토글)
  const strip = l => l.replace(/^(#{1,3}\s|>\s?|[-*]\s|\d+[.)]\s)/, '');
  const already = lines.every(l => !l.trim() || (numbered ? /^\d+[.)]\s/.test(l) : l.startsWith(prefix)));
  const out = lines.map((l, i) => {
    const bare = strip(l);
    if (!bare.trim()) return l;
    return already ? bare : (numbered ? (i + 1) + '. ' : prefix) + bare;
  });
  ta.value = v.slice(0, s) + out.join('\n') + v.slice(e);
  ta.focus();
  ta.selectionStart = s;
  ta.selectionEnd = s + out.join('\n').length;
  ta.dispatchEvent(new Event('input', { bubbles:true }));
}

// 커서가 있는 줄 뒤에 통째로 끼워넣기 (표·구분선용)
function fmtBlock(ta, text){
  const v = ta.value;
  let s = ta.selectionStart;
  const atLineStart = s === 0 || v[s - 1] === '\n';
  const lead = atLineStart ? '' : '\n';
  const chunk = lead + text + '\n';
  ta.value = v.slice(0, s) + chunk + v.slice(s);
  ta.focus();
  ta.selectionStart = ta.selectionEnd = s + chunk.length;
  ta.dispatchEvent(new Event('input', { bubbles:true }));
}

// 표 크기를 격자에서 고르는 작은 팝업 (최대 6x6)
function openGridPicker(btn, onPick){
  document.querySelectorAll('.grid-pick').forEach(el => el.remove());
  const box = document.createElement('div');
  box.className = 'grid-pick';
  const cells = document.createElement('div');
  cells.className = 'cells';
  const cap = document.createElement('div');
  cap.className = 'cap';
  cap.textContent = '표 크기를 고르세요';
  for (let r = 1; r <= 6; r++) for (let c = 1; c <= 6; c++) {
    const i = document.createElement('i');
    i.dataset.r = r; i.dataset.c = c;
    i.addEventListener('mouseenter', () => {
      cells.querySelectorAll('i').forEach(x =>
        x.classList.toggle('on', +x.dataset.r <= r && +x.dataset.c <= c));
      cap.textContent = r + '줄 × ' + c + '칸';
    });
    i.addEventListener('click', () => { onPick(r, c); box.remove(); });
    cells.appendChild(i);
  }
  box.appendChild(cells); box.appendChild(cap);
  document.body.appendChild(box);
  const b = btn.getBoundingClientRect();
  box.style.left = Math.min(b.left, innerWidth - box.offsetWidth - 10) + 'px';
  box.style.top  = (b.bottom + window.scrollY + 6) + 'px';
  setTimeout(() => {
    const close = ev => {
      if (box.contains(ev.target) || ev.target === btn) return;
      box.remove(); document.removeEventListener('click', close);
    };
    document.addEventListener('click', close);
  }, 0);
}

function tableSkeleton(rows, cols){
  const head = Array.from({length:cols}, (_, i) => '제목' + (i + 1)).join(' | ');
  const body = Array.from({length:Math.max(0, rows - 1)},
    () => Array.from({length:cols}, () => '내용').join(' | '));
  return [head, ...body].join('\n');
}

// 도구막대를 만들어 textarea 바로 위에 붙인다.
// opts.fileInput 이 있으면 "사진" 버튼이 그 입력창을 눌러준다.
function buildFormatBar(ta, opts){
  opts = opts || {};
  const bar = document.createElement('div');
  bar.className = 'fmt-bar';

  const add = (html, title, fn, cls) => {
    const b = document.createElement('button');
    b.type = 'button'; b.innerHTML = html; b.title = title;
    if (cls) b.className = cls;
    b.addEventListener('click', () => fn(b));
    bar.appendChild(b);
    return b;
  };
  const sep = () => { const d = document.createElement('span'); d.className = 'sep'; bar.appendChild(d); };

  add('제목',  '큰제목',      () => fmtLinePrefix(ta, '# '));
  add('소제목', '중간제목',    () => fmtLinePrefix(ta, '## '));
  add('작은',  '작은제목',    () => fmtLinePrefix(ta, '### '));
  sep();
  add('가',    '굵게',        () => fmtWrap(ta, '**', '**', '굵게'), 'b');
  add('가',    '기울임',      () => fmtWrap(ta, '*', '*', '기울임'), 'i');
  add('가',    '취소선',      () => fmtWrap(ta, '~~', '~~', '취소선'), 's');
  add('가',    '형광펜',      () => fmtWrap(ta, '==', '==', '형광펜'), 'hl');
  sep();
  add('❝',     '인용문',      () => fmtLinePrefix(ta, '> '));
  add('• 목록', '글머리 목록', () => fmtLinePrefix(ta, '- '));
  add('1. 목록','번호 목록',   () => fmtLinePrefix(ta, null, true));
  add('―',     '구분선',      () => fmtBlock(ta, '---'));
  sep();
  add('⊞ 표',  '표 만들기',   (b) => openGridPicker(b, (r, c) => fmtBlock(ta, tableSkeleton(r, c))));
  add('🔗 링크','링크 넣기',   () => {
    const url = prompt('링크 주소를 붙여넣으세요', 'https://');
    if (url && /^https?:\/\//.test(url)) fmtWrap(ta, '[', '](' + url + ')', '링크 글자');
  });
  if (opts.fileInput) add('🖼 사진', '사진 올리기', () => opts.fileInput.click());
  sep();

  // 미리보기 — 문법을 외우지 않아도 결과를 바로 확인할 수 있게
  const pv = document.createElement('div');
  pv.className = 'fmt-preview';
  pv.style.display = 'none';
  pv.innerHTML = '<div class="cap">미리보기</div><div class="note-content pvBody"></div>';
  const body = pv.querySelector('.pvBody');
  const refresh = () => {
    if (pv.style.display === 'none') return;
    body.innerHTML = renderNoteContent(ta.value) || '<div class="empty-msg">아직 내용이 없어요</div>';
  };
  add('👁 미리보기', '작성한 내용이 어떻게 보이는지', (b) => {
    const on = pv.style.display === 'none';
    pv.style.display = on ? 'block' : 'none';
    b.classList.toggle('on', on);
    refresh();
  });
  ta.addEventListener('input', refresh);

  ta.parentNode.insertBefore(bar, ta);
  ta.parentNode.insertBefore(pv, ta.nextSibling);
  return bar;
}

// ============================================================================
// 배경 겹 — 소개 / 일기장 / 이벤트 / 한 해 / 시간표 (작품전시실은 쪽 전체가 전시실 안이라 pages/museum-hall.js 가 그린다)
//
// 화면에 고정된 세 겹(먼 하늘·중간 소품·가까운 풀)을 깔고, 스크롤에 따라 서로 다른
// 속도로 아주 조금씩 민다. 이동값은 도트 한 칸(S) 단위로 끊는다 — 첫 페이지 히어로가
// 땅을 밀 때 쓰는 문법(Math.round(scrollY * 0.06 / S) * S)과 같다.
//
// 물리(속도·양자화·상한)는 네 페이지가 공유하는 상수고, 페이지마다 달라지는 것은
// 그림뿐이다. 그래서 넷이 서로 다르면서도 한 사이트로 보인다.
//
// 첫 페이지와 이벤트 페이지는 buildBackdrop 을 호출하지 않으므로 아무 영향이 없다.
// ============================================================================

// 겹마다 스크롤 대비 이동 비율. 히어로의 땅이 0.06 이고, 그 값을 사이에 두고 벌린 것.
const BG_K = { far:0.03, mid:0.09, near:0.18 };
// 이동 상한(px). 겹을 미리 이만큼 아래에 앉혀 두므로 아무리 스크롤해도 빈틈이 안 생긴다.
const BG_RISE = { desktop:{far:48, mid:56, near:64}, mobile:{far:32, mid:40, near:44} };

// 계절빛. 여름을 기준으로 두고 나머지 셋만 살짝 물들인다 —
// 진하게 넣으면 도트 색이 죽어서, 「아, 그때구나」 하고 알아볼 만큼만 얹는다.
const SEASON_CAST = {
  spring: 'rgba(255,186,201,0.10)',   // 옅은 분홍
  summer: null,                        // 기준 — 그대로 둔다
  autumn: 'rgba(226,140,60,0.13)',     // 감빛
  winter: 'rgba(150,180,215,0.15)',    // 시린 파랑
};
// 지금 철과 때. pixel.js 의 seasonAt·phaseAt 과 같은 규칙인데, 그 파일을 안 싣는 쪽에서도 쓰려고 여기 둔다.
// 주소 뒤에 ?season=winter · ?phase=night 를 붙이면 그 철·때로 본다.
function seasonNow(){
  const q = new URLSearchParams(location.search).get('season');
  if (['spring', 'summer', 'autumn', 'winter'].includes(q)) return q;
  const m = new Date().getMonth() + 1;
  return m === 12 || m <= 2 ? 'winter' : m <= 5 ? 'spring' : m <= 8 ? 'summer' : 'autumn';
}
function phaseNow(){
  const q = new URLSearchParams(location.search).get('phase');
  if (['dawn', 'day', 'dusk', 'night'].includes(q)) return q;
  const h = new Date().getHours();
  return h < 5 ? 'night' : h < 8 ? 'dawn' : h < 17 ? 'day' : h < 20 ? 'dusk' : 'night';
}

// 배경 겹을 깐 페이지에서만 진짜 함수가 된다. 안 깐 페이지에서 불러도 아무 일 없다.
let repaintBackdrop = function(){};

const PIXEL_V = '1226';   // pixel.js 를 고치면 올린다 — 늦게 부르는 주소는 배포 때 해시가 안 붙는다
function buildBackdrop(pageKey){
  const recipe = BACKDROP[pageKey];
  if (!recipe) return;
  // 풍경은 pixel.js 의 그림과 색으로 그린다. 그 파일을 안 싣는 쪽(일기장·한 해·시간표·공부 계획)에서는
  // 본문이 다 뜬 뒤에 불러와 그린다. 2026-09-05 에 용량을 줄이려고 그 쪽들에서 pixel.js 를 빼면서
  // 여기서 조용히 돌아가 버려, 석 달 넘게 풍경이 통째로 안 나왔다(2026-12-26 에 찾음).
  if (typeof SPRITES === 'undefined'){
    document.body.classList.add('has-backdrop');     // 푸터 자리는 미리 잡아 둔다 — 나중에 붙이면 화면이 한 번 밀린다
    const go = () => {
      const el = document.createElement('script');
      el.src = '/pixel.js?v=' + PIXEL_V;
      el.onload = () => { if (typeof SPRITES !== 'undefined') buildBackdrop(pageKey); };
      document.head.appendChild(el);                 // 못 받아도 바탕색만 남을 뿐이라 따로 알리지 않는다
    };
    if (document.readyState === 'complete') go(); else window.addEventListener('load', go, { once:true });
    return;
  }

  const CREAM = getComputedStyle(document.documentElement)
    .getPropertyValue('--page').trim() || '#fffaf2';   // 쪽 바탕색 — 저녁이면 노을빛이라 풍경도 그 색으로 스러진다
  const wash = (c, t) => mixHex(c, CREAM, t);
  // 배율은 항상 슬롯 높이에서 역산한다. 절대 px 로 박으면 화면 크기에 따라 소품이 잘린다.
  const fitS = (sp, maxH) => Math.max(2, Math.floor(maxH / sp.length));
  const u = { wash, fitS, washPal, withScene, CREAM };

  const deck = document.createElement('div');
  deck.className = 'bg-deck';
  deck.setAttribute('aria-hidden', 'true');
  const layers = ['far', 'mid', 'near'].map(name => {
    const el = document.createElement('div');
    el.className = 'bg-layer bg-' + name;
    const cv = document.createElement('canvas');
    el.appendChild(cv);
    deck.appendChild(el);
    return { name, el, cv, k: BG_K[name], rise: 0, v: null };
  });
  document.body.appendChild(deck);
  document.body.classList.add('has-backdrop');

  let W = 0, S = 4, slot = {}, lastW = -1;

  function measure(){
    W = window.innerWidth;
    const mob = W < 640;
    S = mob ? 4 : 5;                       // index.html 의 resize() 와 같은 기준
    const rise = mob ? BG_RISE.mobile : BG_RISE.desktop;
    layers.forEach(L => { L.rise = rise[L.name]; });
    slot = {
      far:  mob ? Math.min(Math.round(innerHeight * 0.42), 260)
                : Math.min(Math.round(innerHeight * 0.46), 360),
      mid:  mob ? 104 : 168,
      near: recipe.nearH[mob ? 1 : 0],
    };
    deck.style.setProperty('--bg-far-h',    slot.far  + 'px');
    deck.style.setProperty('--bg-mid-h',    slot.mid  + 'px');
    deck.style.setProperty('--bg-near-h',   slot.near + 'px');
    deck.style.setProperty('--bg-near-rise', rise.near + 'px');
  }

  // 중간 겹 소품이 페이지 제목·설명문 위로 올라오면 안 된다.
  // .section-head 는 카드가 아니라 크림 위 맨살 글자라, 이 사이트에서 유일하게
  // 배경의 보호를 못 받는 텍스트 블록이다. 추측하지 않고 실제로 잰다.
  function placeMid(){
    const sh = document.querySelector('.section-head');
    const bottom = sh ? sh.getBoundingClientRect().bottom + window.scrollY : 240;
    const top = Math.max(slot.far, Math.round(bottom + 24 + (layers[1].rise)));
    deck.style.setProperty('--bg-mid-top', top + 'px');
  }

  // 지금 배경이 어느 날을 그리고 있는지. null 이면 오늘.
  let asOf = null;
  function paint(){
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const d = asOf;
    const phase = d ? phaseAt(d) : phaseAt();
    const cast = d ? SEASON_CAST[seasonAt(d)] : null;
    layers.forEach(L => {
      const h = slot[L.name];
      L.cv.width = Math.floor(W * dpr); L.cv.height = Math.floor(h * dpr);
      const g = L.cv.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, W, h);
      withPhase(phase, () => recipe[L.name](g, W, h, S, u));
      // 계절빛은 칠한 자리에만 얹는다(source-atop) — 빈 곳까지 물들면 겹 경계가 드러난다
      if (cast){
        g.save();
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = cast;
        g.fillRect(0, 0, W, h);
        g.restore();
        // 계절빛은 겹 맨 아래의 크림까지 물들여 바탕과 칼로 자른 듯 갈라졌다 — 이음매만 크림으로 한 번 더 흩는다
        if (L.name === 'far') groundOut(g, W, h, h - 72, S, 'rgba(0,0,0,0)', CREAM);
      }
    });
  }

  // 작품이나 일기를 펴면 그날의 계절·시각으로 배경을 갈아 끼운다.
  // 날짜를 안 주면 오늘로 되돌린다.
  repaintBackdrop = function(date){
    const d = date ? new Date(date) : null;
    const next = (d && !isNaN(d)) ? d : null;
    const same = (asOf && next) ? (phaseAt(asOf) === phaseAt(next) && seasonAt(asOf) === seasonAt(next))
               : (asOf === next);
    if (same) return;                     // 같은 그림이면 다시 그리지 않는다
    asOf = next;
    paint();
  };

  // 이동값을 도트 칸으로 끊고 상한을 건다. 상한이 없으면 긴 페이지에서 풀 띠가 허공에 뜬다.
  const q = v => Math.round(v / S) * S;
  function apply(y){
    layers.forEach(L => {
      const v = Math.max(-L.rise, q(-y * L.k));
      if (v !== L.v) { L.v = v; L.el.style.transform = 'translate3d(0,' + v + 'px,0)'; }
    });
  }

  measure(); placeMid(); paint(); lastW = W;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) {
    apply(1e6);                            // 다 올라온 상태로 고정 — 정지화면이 그대로 완성작
  } else {
    apply(window.scrollY);
    let ticking = false;
    window.addEventListener('scroll', () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => { apply(window.scrollY); ticking = false; });
    }, { passive:true });
  }

  // 폭이 실제로 변했을 때만 다시 그린다. iOS 주소창 여닫힘은 세로만 변하므로 그릴 이유가 없다.
  let timer = null;
  window.addEventListener('resize', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const changed = Math.abs(window.innerWidth - lastW) > 8;
      measure();
      if (changed) { paint(); lastW = W; }
      placeMid();
      if (reduce) apply(1e6); else apply(window.scrollY);
    }, 150);
  });

  // 웹폰트가 늦게 오면 제목 높이가 바뀐다 — 캔버스는 그대로 두고 중간 겹 위치만 다시 잰다.
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(placeMid);
}

// ----- 페이지별 그리기 레시피 -----
// 여기 밖의 것(속도·양자화·상한)은 네 페이지가 공유한다. 여기 안의 것만 페이지마다 다르다.
// 중간 겹의 주인공은 그 페이지의 메뉴 아이콘에서 가져왔다 — 홈 화면의 카드와 짝이 맞는다.
// 씨앗값 5.5 / 3.7 / 8.1 / 2.1 은 첫 페이지 히어로와 같은 값이라 실루엣 리듬이 이어진다.
const BACKDROP = {

  // 소개 — 마을이 보이는 언덕. 사람은 카드 위에, 세상은 뒤에.
  about: {
    nearH: [140, 96],
    far(g, W, H, S, u){
      drawSkyBands(g, W, H, S, [
        { at:0,    color:u.wash(SCENE.sky[2], .66) },
        { at:0.55, color:u.wash(SCENE.sky[3], .66) },
        { at:1,    color:u.wash(SCENE.sky[4], .66) },
      ]);
      const tops = drawHill(g, [{freq:1.6, amp:14, phase:1.2}],
        u.wash(SCENE.hills[1], .68), S, H * 0.58, W, H,
        { tilt: H * 0.05, lit: u.wash(SCENE.hillsLit[1], .68), litRows:1 });
      drawTreeLine(g, tops, S, W,
        u.wash(SCENE.hills[4], .74), u.wash(SCENE.hills[3], .74), 2.1, 0.55);
      // 능선 오른쪽에 집 하나
      const hs = u.fitS(SPRITES.house, H * 0.11);
      drawSprite(g, SPRITES.house, Math.round(W * 0.80 / S) * S,
        Math.round((H * 0.58 - SPRITES.house.length * hs) / S) * S, hs,
        u.washPal(SPRITES.house, .78, u.CREAM));
      groundOut(g, W, H, H - 72, S, u.wash(SCENE.hills[1], .68), u.CREAM);
    },
    mid(g, W, H, S, u){
      const mob = W < 640;
      // 둘이 같이 앉는 자리. 수아·연아 스프라이트는 넣지 않는다 —
      // .person 카드가 이미 원색으로 크게 렌더하고 있어서 겹치면 둘 다 죽는다.
      const bs = u.fitS(SPRITES.bench, H * 0.42);
      drawSprite(g, SPRITES.bench, Math.round(W * 0.05 / S) * S,
        Math.round((H - SPRITES.bench.length * bs) / S) * S, bs,
        u.washPal(SPRITES.bench, .78, u.CREAM));
      if (mob) return;
      const ts = u.fitS(SPRITES.tree, H * 0.45);
      drawSprite(g, SPRITES.tree, Math.round(W * 0.88 / S) * S,
        Math.round((H - SPRITES.tree.length * ts) / S) * S, ts,
        u.washPal(SPRITES.tree, .78, u.CREAM));
    },
    near(g, W, H, S, u){
      const sh = NEAR_SHADES(u);
      drawBushMass(g, -S*4, W + S*4, H * 0.30, H, S, 5.5, sh);
      drawTallGrass(g, -S*2, W + S*2, H * 0.34, S, 3.7, sh, 3);
    },
  },

  // 일기장 — 글이 제일 길고 오래 머무는 페이지라 가장 비운다
  board: {
    nearH: [104, 72],
    far(g, W, H, S, u){
      // sky[5] 는 크림과 거의 붙어 있어서, 팔레트를 벗어나지 않고 뒤쪽 구간을 쓰는 것만으로
      // 늦은 오후가 되고 본문 배경색과 자연스럽게 이어진다
      drawSkyBands(g, W, H, S, [
        { at:0,    color:u.wash(SCENE.sky[2], .66) },
        { at:0.55, color:u.wash(SCENE.sky[4], .66) },
        { at:1,    color:u.wash(SCENE.sky[5], .66) },
      ]);
      // drawFluffyCloud 는 색을 인자로 못 받고 SCENE.cloud 를 직접 읽는다 — 반드시 감싼다
      u.withScene({ cloud: {
        hi:    u.wash('#ffffff', .66),
        body:  u.wash(SCENE.cloud.body, .66),
        mid:   u.wash(SCENE.cloud.mid, .66),
        shade: u.wash(SCENE.cloud.shade, .66),
        deep:  u.wash(SCENE.cloud.deep, .66),
      }}, () => {
        drawFluffyCloud(g, W * 0.22, H * 0.30, S * 6, S, 3);
        drawFluffyCloud(g, W * 0.72, H * 0.20, S * 5, S, 17);
      });
      groundOut(g, W, H, H - 72, S, u.wash(SCENE.sky[5], .66), u.CREAM);
    },
    mid(g, W, H, S, u){
      const mob = W < 640;
      const bs = u.fitS(SPRITES.bubble, H * 0.38);
      const put = (sp, xr, s) => drawSprite(g, sp, Math.round(W * xr / S) * S,
        Math.round((H - sp.length * s) / S) * S, s, u.washPal(sp, .78, u.CREAM));
      put(SPRITES.bubble, 0.04, bs);                    // 말풍선이 시간을 두고 떠 있는 느낌
      if (mob) return;
      put(SPRITES.bubble, 0.89, bs);
      put(SPRITES.cloudS, 0.47, u.fitS(SPRITES.cloudS, H * 0.22));
    },
    near(g, W, H, S, u){
      // 벽이 아니라 술처럼 얇은 풀 가장자리. 가장 조용한 페이지.
      drawTallGrass(g, -S*2, W + S*2, H * 0.86, S, 3.7, NEAR_SHADES(u), 4);
    },
  },

  // 이벤트 — 다녀온 곳들의 목록. 소개 페이지에서 보이던 그 능선과 마을을 다시 쓴다.
  // 「저 너머에 다녀온 곳들이 있다」가 읽히도록, 앉는 자리(벤치) 대신 길가의 나무를 둔다.
  event: {
    nearH: [120, 84],
    far(g, W, H, S, u){ return BACKDROP.about.far(g, W, H, S, u); },
    mid(g, W, H, S, u){
      const mob = W < 640;
      const put = (sp, xr, h) => {
        const s = u.fitS(sp, H * h);
        drawSprite(g, sp, Math.round(W * xr / S) * S,
          Math.round((H - sp.length * s) / S) * S, s, u.washPal(sp, .78, u.CREAM));
      };
      put(SPRITES.tree, 0.06, 0.50);
      if (mob) return;
      put(SPRITES.tree, 0.93, 0.38);
      put(SPRITES.cloudS, 0.50, 0.20);
    },
    near(g, W, H, S, u){
      const sh = NEAR_SHADES(u);
      drawBushMass(g, -S*4, W + S*4, H * 0.30, H, S, 5.5, sh);
      drawTallGrass(g, -S*2, W + S*2, H * 0.34, S, 3.7, sh, 3);
    },
  },

  // 모아보기 — 한 해를 훑는 페이지. 일기장과 같은 조용한 톤으로.
  year: {
    nearH: [104, 72],
    far(g, W, H, S, u){ return BACKDROP.board.far(g, W, H, S, u); },
    mid(g, W, H, S, u){ return BACKDROP.board.mid(g, W, H, S, u); },
    near(g, W, H, S, u){ return BACKDROP.board.near(g, W, H, S, u); },
  },

  // 시간표 — 격자가 이미 촘촘해서 배경은 모아보기와 같은 조용한 톤으로 둔다.
  time: {
    nearH: [96, 64],
    far(g, W, H, S, u){ return BACKDROP.board.far(g, W, H, S, u); },
    mid(g, W, H, S, u){ return BACKDROP.board.mid(g, W, H, S, u); },
    near(g, W, H, S, u){ return BACKDROP.board.near(g, W, H, S, u); },
  },

  // 공부 계획 — 학교 가는 길. 언덕 위에 시계탑이 선 학교가 보이고, 길가에 나무와 벤치가 있다.
  // 부르기만 하고 그림이 없어서 처음부터 민 바탕이었다.
  study: {
    nearH: [104, 72],
    far(g, W, H, S, u){
      drawSkyBands(g, W, H, S, [
        { at:0,    color:u.wash(SCENE.sky[2], .66) },
        { at:0.55, color:u.wash(SCENE.sky[3], .66) },
        { at:1,    color:u.wash(SCENE.sky[4], .66) },
      ]);
      const base = H * 0.60;
      drawHill(g, [{freq:1.3, amp:12, phase:2.4}], u.wash(SCENE.hills[1], .68), S, base, W, H,
        { tilt: H * -0.04, lit: u.wash(SCENE.hillsLit[1], .68), litRows:1 });
      // 학교 — 폭 27칸, 가운데 시계탑. 색은 다른 소품처럼 크림에 풀어 뒤로 물린다
      const c = v => u.wash(v, .78), mob = W < 640, s = mob ? 2 : 4;     // 폰에서는 제목 간판 옆 빈자리에 들어가게 작게
      const x0 = Math.round(W * 0.80 / S) * S, y0 = Math.round((base + H * 0.02) / S) * S;
      const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x0 + x * s, y0 - y * s, w * s, h * s); };
      r(0, 10, 27, 10, c('#f2d9b8')); r(0, 1, 27, 1, c('#c9a77e'));                       // 본관
      r(-1, 12, 29, 2, c('#c8674f')); r(0, 13, 27, 1, c('#dd8468'));                      // 지붕
      r(10, 19, 7, 19, c('#f7e4c8')); r(9, 21, 9, 2, c('#c8674f')); r(11, 22, 5, 1, c('#c8674f')); r(13, 25, 1, 3, c('#8a5f3a'));
      r(14, 25, 3, 2, c('#5aa9e6'));                                                      // 깃발
      r(12, 17, 3, 3, c('#ffffff')); r(13, 17, 1, 2, c('#3a3226')); r(14, 16, 1, 1, c('#3a3226'));   // 시계
      [1, 4, 7, 18, 21, 24].forEach(x => { r(x, 8, 2, 2, c('#7fbfe0')); r(x, 4, 2, 2, c('#7fbfe0')); });
      r(12, 5, 3, 5, c('#8a5f3a')); r(12, 11, 3, 2, c('#7fbfe0'));                        // 문과 창
      groundOut(g, W, H, H - 72, S, u.wash(SCENE.hills[1], .68), u.CREAM);
    },
    mid(g, W, H, S, u){ return BACKDROP.about.mid(g, W, H, S, u); },
    near(g, W, H, S, u){ return BACKDROP.board.near(g, W, H, S, u); },
  },

};

// 가까운 겹의 초록 3단. SCENE.bush 는 흰 글자를 받으려고 만든 거의 검정 초록이라,
// 글이 읽히게 물을 빼면 단끼리 뭉개져 버린다. 밝은 쪽 언덕색을 쓰면 명암이 살아남는다.
function NEAR_SHADES(u){
  return [u.wash(SCENE.hills[1], .66), u.wash(SCENE.hills[2], .66), u.wash(SCENE.hills[3], .66)];
}
