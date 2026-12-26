// 「나들이」(event/index.html)의 그림 지도 — 접었다 편 종이 여행 지도 (2026-12-26 로키즈가 시안을 보고 채택).
// 싣는 순서 — supabase → compress → pixel → common → outing-trips.js → 이 파일 → outing-places.js.
//
// 전국 지도에는 나들이마다 사진 한 장을 붙이고, 누르면 그 고장이 크게 펼쳐져 다닌 곳이 제자리에 놓인다.
// 땅 모양은 첫 화면과 같은 자료(map/korea-sig.js)다. 저쪽은 5 km 칸으로 구워 둔 격자를 쓰지만 여기서는
// 경계선을 그때그때 칸으로 채운다 — 그래야 제주만 크게 펴도 해안선이 뭉개지지 않는다.
// 카카오 지도는 「진짜 지도로 보기」 단추 뒤에 그대로 있다(outing-places.js). 길은 그쪽에서 찾는다.
//
// 바탕(땅·바다·산·점선)은 캔버스에 도트로, 누를 것(사진·이름표)은 그 위에 단추로 얹는다.
// PLACES·TRIP_PINS·tab·focusedId 는 짝 파일의 것을 부를 때마다 읽는다 — 여기 따로 담아 두지 않는다.
const PAPER = (() => {
  const INK = '#4a4034', SEA = '#cfe8ee', SHORE = '#e6f4f2', COAST = '#6d6a4e', LAND = '#dfe9b8', RED = '#e4606d', YELLOW = '#ffd979';
  const PAL = { k:INK, w:'#fffdf7', r:RED, o:'#f0915a', O:'#d9743f', y:YELLOW, b:'#7db8dd', B:'#5b93b8', p:'#f3b3b0', g:'#8dbb6a',
    G:'#8f8d86', S:'#d8cbb0', s:'#b9a986', D:'#6b7480', d:'#87919d', t:'#8b5e3c', c:'#b4dcea' };
  const ART = {
    whale:['......c.c.......','.......c........','..kkkkkkk.....k.','.kBBBBBBBkk..kBk','kBBBBBBBBBBk.kBk','kBkBBBBBBBBBkBBk','kBBBBBBBBBBBBBk.','kwwwwBBBBBBBBk..','.kwwwwwwBBkkk...','..kkkkkkkk......'],
    boat:['......k.......','......kr......','......krr.....','......k.......','...kkkkkkk....','...kwbwbwk....','...kwwwwwk....','kkkkkkkkkkkkkk','.krrrrrrrrrrk.','..kwwwwwwwwk..','...kkkkkkkk...'],
    crab:['ok..........ko','oo..k....k..oo','.ok.k....k.ko.','..kkkkkkkkkk..','.kooooooooook.','kkoooOOoooookk','..kooooooook..','.k.kkkkkkkk.k.','k..k......k..k'],
    squid:['....k....','...kpk...','..kpppk..','.kpppppk.','.kkpppkk.','..kpppk..','..kpppk..','..kkpkk..','..kpppk..','..kkkkk..','.p.p.p.p.','.p.p.p.p.','p..p.p..p'],
    lighthouse:['....r....','...rrr...','..kkkkk..','..kyyyk..','..kkkkk..','..kwwwk..','..krrrk..','..kwwwk..','.kwwwwwk.','.krrrrrk.','.kwwwwwk.','.kwwwwwk.','kkkkkkkkk','.sSsSsSs.'],
    harbang:['...kkkk...','..kGGGGk..','.kGGGGGGk.','kkkkkkkkkk','.kGkGGkGk.','.kGGGGGGk.','.kGGkkGGk.','..kGGGGk..','.kGGGGGGk.','kGkkGGGGGk','kGGGGGkkGk','kGGGGGGGGk','.kGGGGGGk.','.kkkkkkkk.'],
    tangerine:['....gg..','..kkgkk.','.koowook','koowoook','kooooook','.kooooOk','..kkkkk.'],
    observatory:['..kkkkkk..','..kSSSSk..','..kkkkkk..','...kSSk...','...kSSk...','..kSSSSk..','..kSkkSk..','..kSkkSk..','..kSSSSk..','.kSSSSSSk.','.kSsSSsSk.','.kSSSSSSk.','kkkkkkkkkk'],
    hanok:['k................k','kk..............kk','.kkkkkkkkkkkkkkkk.','.kDdDdDdDdDdDdDDk.','kDdDdDdDdDdDdDdDdk','kkkkkkkkkkkkkkkkkk','..kwwtwwttwwtwwk..','..kwwtwtwwtwtwwk..','..kwwtwwttwwtwwk..','.kkkkkkkkkkkkkkkk.'],
  };
  // 그림이 앉는 자리 [그림, 경도, 위도] — 그림의 발이 그 자리에 온다. 바다 것은 사진이 안 덮는 데를 골랐다
  const DOODLES = [['whale', 130.3, 35.95], ['boat', 124.75, 35.35], ['crab', 125.35, 36.75], ['squid', 130.05, 37.38], ['lighthouse', 129.55, 34.78],
    ['harbang', 125.75, 33.12], ['tangerine', 127.35, 33.3], ['observatory', 129.03, 35.72], ['hanok', 126.98, 35.47], ['boat', 128.6, 34.15]];
  // 산 [이름, 경도, 위도, 전국 지도에서의 키(칸)]. 크게 펴면 세 배로 그린다
  const MOUNTAINS = [['설악산', 128.46, 38.12, 8], ['오대산', 128.54, 37.79, 6], ['치악산', 128.05, 37.36, 5], ['태백산', 128.92, 37.1, 7], ['소백산', 128.48, 36.96, 6],
    ['속리산', 127.87, 36.54, 6], ['주왕산', 129.16, 36.39, 5], ['가야산', 128.12, 35.82, 6], ['덕유산', 127.75, 35.86, 6], ['지리산', 127.73, 35.33, 8], ['월출산', 126.7, 34.76, 5], ['한라산', 126.53, 33.36, 6]];
  const CITIES = [['강릉', 129.2, 37.8], ['대전', 127.4, 36.28], ['대구', 128.55, 35.98], ['광주', 126.88, 35.12], ['포항', 129.72, 36.1]];
  // 자료에는 휴전선 아래뿐이다. 그 위를 비워 두면 땅이 바다로 끊겨 보여서 어림으로 그린 땅을 빗금으로 깐다
  const NORTH = [126.55, 37.76, 126.2, 37.85, 125.95, 37.87, 125.65, 37.8, 125.3, 37.68, 125, 37.8, 124.68, 38.12, 124.95, 38.35, 125.1, 38.7, 125.1, 40, 127.5, 40,
    127.55, 39.3, 127.8, 39, 128.2, 38.74, 128.37, 38.61, 128.2, 38.35, 127.1, 38.05, 126.75, 37.85, 126.55, 37.76];
  const NORTH_ID = 255;
  const FAR = 90;                                       // 위도 1도가 이 칸 수보다 작으면 전국 지도로 본다(그림·깃발)
  const TREES = { 봄:['#f2a9bf', '#e58ca8'], 여름:['#7fb35e', '#5f9447'], 가을:['#e79a4d', '#c9742f'], 겨울:['#f4f7f2', '#8fae83'] };

  let K = null, shapes = null, band = null, cv = null, lay = null;
  let W = 0, H = 0, S = 3;                              // 캔버스 칸 수와 한 칸의 화면 px(폰 2, 나머지 3)
  let view = null;                                      // { u: 위도 1도의 칸 수, lat·lng: 왼쪽 위 귀퉁이, inset: 울릉도·독도를 귀퉁이 칸에 }
  let zoom = null;                                      // 크게 편 고장 { title, list, trip }. 없으면 전국
  let flight = 0;                                       // 펼치는 도중에 다른 것을 누르면 앞의 것을 그만둔다

  const narrow = () => band.clientWidth < 640;
  const season = () => { const s = new URLSearchParams(location.search).get('season'); return TREES[s] ? s : nowSeason(); };   // ?season=가을 로 미리 본다
  const X = (v, lng) => (lng - v.lng) * K.kx * v.u, Y = (v, lat) => (v.lat - lat) * v.u;
  // 자리마다 늘 같은 값이 나오는 난수 — 다시 그려도 나무와 물결이 안 움직인다
  function rnd(a, b){
    let h = (a * 374761393 + b * 668265263) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  /* ---------- 바탕 그리기 ---------- */
  // 경계선 → 칸마다 시·군 번호. 줄마다 선이 지나는 자리를 모아 둘씩 짝지어 채운다
  function raster(v){
    const id = new Uint8Array(W * H);
    const fill = (lines, n, onlyEmpty) => {
      const rows = Array.from({ length: H }, () => []);
      lines.forEach(p => {
        for (let j = 0; j + 3 < p.length; j += 2) {
          let xa = X(v, p[j]), ya = Y(v, p[j + 1]), xb = X(v, p[j + 2]), yb = Y(v, p[j + 3]);
          if (ya > yb) [xa, ya, xb, yb] = [xb, yb, xa, ya];
          for (let y = Math.max(0, Math.ceil(ya - .5)); y < H && y + .5 < yb; y++) rows[y].push(xa + (xb - xa) * (y + .5 - ya) / (yb - ya));
        }
      });
      rows.forEach((r, y) => {
        r.sort((a, b) => a - b);
        for (let j = 0; j + 1 < r.length; j += 2)
          for (let x = Math.max(0, Math.ceil(r[j] - .5)); x < W && x + .5 <= r[j + 1]; x++)
            if (!onlyEmpty || !id[y * W + x]) id[y * W + x] = n;
      });
    };
    shapes.forEach((s, i) => {
      const b = s.box;
      if (X(v, b[2]) > 0 && X(v, b[0]) < W && Y(v, b[1]) > 0 && Y(v, b[3]) < H) fill(s.arcs, i + 1, false);
    });
    fill([NORTH], NORTH_ID, true);
    return id;
  }
  function dots(g, color, list){ g.fillStyle = color; list.forEach(r => g.fillRect(r[0], r[1], r[2], r[3])); }
  function drawArt(g, name, x, y){
    const a = ART[name];
    x = Math.round(x - a[0].length / 2); y = Math.round(y - a.length);
    a.forEach((row, j) => [...row].forEach((c, i) => { if (PAL[c]) dots(g, PAL[c], [[x + i, y + j, 1, 1]]); }));
  }
  function drawMountain(g, x, y, h, snowy){
    x = Math.round(x); y = Math.round(y);
    for (let j = 0; j < h; j++) for (let i = -j - 1; i <= j + 1; i++) {
      const snow = snowy ? j < h * .55 + (i & 1) : j < h * .22;
      dots(g, Math.abs(i) === j + 1 ? '#6f7352' : snow ? '#fffdf7' : i > 0 ? '#8da468' : '#a9bd80', [[x + i, y - h + j, 1, 1]]);
    }
    dots(g, '#6f7352', [[x, y - h - 1, 1, 1]]);
  }
  function drawTree(g, x, y, t){
    dots(g, t[1], [[x - 1, y - 4, 3, 3]]); dots(g, t[0], [[x - 1, y - 5, 3, 2], [x, y - 6, 1, 1]]); dots(g, '#8b6b4a', [[x, y - 1, 1, 1]]);
  }
  function drawFlag(g, x, y, c){
    x = Math.round(x); y = Math.round(y);
    dots(g, INK, [[x, y - 11, 1, 12], [x + 1, y - 11, 8, 7], [x - 1, y + 1, 3, 1]]); dots(g, c, [[x + 1, y - 10, 7, 5]]);
  }
  // 사진에서 그 고장까지 살짝 휜 점선
  function drawTrail(g, x0, y0, x1, y1){
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - Math.min(14, Math.abs(x1 - x0) * .14), n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4.4) || 1;
    for (let i = 0; i <= n; i++) {
      const t = i / n, q = 1 - t;
      dots(g, INK, [[Math.round(q * q * x0 + 2 * q * t * mx + t * t * x1), Math.round(q * q * y0 + 2 * q * t * my + t * t * y1), 2, 1]]);
    }
  }
  function drawSpot(g, x, y, c){ x = Math.round(x); y = Math.round(y); dots(g, INK, [[x - 2, y - 2, 5, 5]]); dots(g, c, [[x - 1, y - 1, 3, 3]]); }
  // 이름표에서 그 자리까지 곧은 줄
  function drawStem(g, x0, y0, x1, y1, c){
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))) || 1;
    for (let i = 0; i <= n; i++) dots(g, INK, [[Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), 1, 1]]);
    drawSpot(g, x1, y1, c);
  }
  // 독도는 자료에 없는 작은 섬이라 손으로 찍는다. 좁은 화면에서는 울릉도와 함께 오른쪽 위 칸에 넣는다
  function drawDokdo(g, x, y){
    x = Math.round(x); y = Math.round(y);
    dots(g, SHORE, [[x - 3, y - 3, 10, 7]]); dots(g, COAST, [[x - 1, y - 1, 3, 3], [x + 3, y - 2, 3, 4]]); dots(g, LAND, [[x, y, 1, 1], [x + 4, y - 1, 1, 2]]);
  }
  function drawInset(g){
    dots(g, INK, [[W - 47, 4, 43, 25]]); dots(g, SEA, [[W - 46, 5, 41, 23]]);
    dots(g, SHORE, [[W - 41, 8, 11, 9]]); dots(g, COAST, [[W - 39, 9, 7, 7]]); dots(g, LAND, [[W - 38, 10, 5, 5]]);
    drawDokdo(g, W - 16, 13);
  }
  function drawCompass(g, x, y){
    for (let j = -15; j <= 15; j++) for (let i = -15; i <= 15; i++) {
      const d = Math.hypot(i, j);
      if (d < 15.6) dots(g, d > 14.6 ? INK : '#fffdf7', [[x + i, y + j, 1, 1]]);
    }
    for (let r = 0; r <= 11; r++) for (let w = Math.floor((11 - r) / 4), i = -w; i <= w; i++) {
      dots(g, i > 0 ? '#b8404d' : RED, [[x + i, y - r, 1, 1]]); dots(g, i > 0 ? '#6b5f50' : '#8b7d6a', [[x + i, y + r, 1, 1]]);
      if (r > 2 && r < 9) dots(g, '#b9ab94', [[x + r, y + i, 1, 1], [x - r, y + i, 1, 1]]);
    }
  }
  // 접힌 자국 — 네 폭(폰은 세 폭)으로 접고 허리를 한 번 더
  function drawFolds(g){
    const n = narrow() ? 3 : 4, mid = Math.round(H / 2);
    for (let i = 1; i < n; i++) {
      const x = Math.round(W * i / n);
      if (i % 2) dots(g, 'rgba(120,95,50,.055)', [[x, 0, Math.round(W / n), H]]);
      dots(g, 'rgba(90,70,40,.2)', [[x, 0, 1, H]]); dots(g, 'rgba(255,255,255,.5)', [[x + 1, 0, 1, H]]);
    }
    dots(g, 'rgba(90,70,40,.2)', [[0, mid, W, 1]]); dots(g, 'rgba(255,255,255,.5)', [[0, mid + 1, W, 1]]);
  }
  // marks: 땅 위에 그릴 깃발·점선, avoid: 나무를 심지 않을 네모들(화면 px)
  function paint(v, marks, avoid){
    const g = cv.getContext('2d'), id = raster(v), far = v.u < FAR, now = season();
    const at = (x, y) => x < 0 || y < 0 || x >= W || y >= H ? 0 : id[y * W + x];
    const prov = k => K.sido[k - 1] || K.names[k - 1];
    const seaColor = (x, y) => {
      for (let r = 1; r <= 4; r++) {
        const n = [at(x + r, y), at(x - r, y), at(x, y + r), at(x, y - r)];
        if (!n.some(Boolean)) continue;
        if (r === 1) return n.every(k => !k || k === NORTH_ID) ? '#c9bfa6' : COAST;
        return r < 4 || (x + y) % 2 ? SHORE : SEA;
      }
      return SEA;
    };
    const landColor = (x, y, k) => {
      if (k === NORTH_ID) return (x + y) % 4 ? '#eee7d6' : '#e2d9c3';
      const right = at(x + 1, y), down = at(x, y + 1), next = right && right !== k ? right : down && down !== k ? down : 0;
      if (!next) return rnd(x, y) > .965 ? '#cddb9f' : LAND;
      if (next === NORTH_ID) return '#8b8760';
      if (prov(next) !== prov(k)) return '#a9b57d';
      return far ? '#d3dfab' : (x + y) % 3 ? '#b5c388' : LAND;
    };
    const im = g.createImageData(W, H);
    const rgb = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, c = id[i] ? landColor(x, y, id[i]) : seaColor(x, y);
      const n = rgb[c] || (rgb[c] = parseInt(c.slice(1), 16));
      im.data[i * 4] = n >> 16; im.data[i * 4 + 1] = n >> 8 & 255; im.data[i * 4 + 2] = n & 255; im.data[i * 4 + 3] = 255;
    }
    g.putImageData(im, 0, 0);

    // 나무는 글자·사진·산·그림을 피해서, 물결은 뭍에서 떨어진 데만
    const blocked = (x, y) => (avoid || []).some(b => x * S > b[0] - 12 && x * S < b[0] + b[2] + 6 && y * S > b[1] && y * S < b[1] + b[3] + 18) ||
      MOUNTAINS.some(m => Math.abs(X(v, m[1]) - x) < (far ? 12 : 30) && Math.abs(Y(v, m[2]) - y) < (far ? 11 : 28)) ||
      (far && DOODLES.some(d => Math.abs(X(v, d[1]) - x) < 12 && Y(v, d[2]) - y < 18 && Y(v, d[2]) - y > -4));
    for (let gy = 5; gy < H; gy += 11) for (let gx = 6; gx < W; gx += 17) {
      const x = gx + Math.floor(rnd(gx, gy) * 11), y = gy + Math.floor(rnd(gy, gx) * 7);
      let sea = true, land = true;
      for (let j = -5; j <= 5; j += 5) for (let i = -6; i <= 6; i += 3) { const k = at(x + i, y + j); if (k) sea = false; if (!k || k === NORTH_ID) land = false; }
      if (sea && rnd(x, y) > .35) dots(g, '#a9d2df', [[x - 3, y, 2, 1], [x - 1, y - 1, 2, 1], [x + 1, y, 2, 1]]);
      if (land && rnd(y, x) > (far ? .5 : .62) && !blocked(x, y)) { drawTree(g, x, y, TREES[now]); if (rnd(x + 3, y) > .5) drawTree(g, x + 4, y + 1, TREES[now]); }
    }
    MOUNTAINS.forEach(m => drawMountain(g, X(v, m[1]), Y(v, m[2]), far ? m[3] : m[3] * 3, now === '겨울'));
    if (far) DOODLES.forEach(d => { const x = X(v, d[1]); if (x > -14 && x < W + 14) drawArt(g, d[0], Math.max(9, Math.min(W - 10, x)), Y(v, d[2])); });
    if (v.inset) drawInset(g); else drawDokdo(g, X(v, 131.866), Y(v, 37.242));
    if (far && !v.inset) drawCompass(g, W - 24, H - 24);
    (marks || []).forEach(m => m(g));
    drawFolds(g);
  }

  /* ---------- 무엇을 얹을까 ---------- */
  const onTab = p => tab !== 'trips' && (tab === 'all' || (tab === 'done') === (p.status === 'done'));
  const tripsHere = () => tab === 'done' || tab === 'want' ? [] : TRIP_PINS.slice().sort((a, b) => new Date(...b.ev.startDate) - new Date(...a.ev.startDate));   // 최근 것부터
  // 나들이 하나의 장소들. 이어 둔 장소가 없으면 일정에 적힌 자리 한 점
  function tripSpots(t){
    const l = withCoords().filter(p => p.event_id === t.ev.slug);
    return l.length ? l : [{ id: null, name: t.label, lat: t.lat, lng: t.lng, status: 'done', shot: t.shot }];
  }
  const tripName = t => t.ev.eventName || t.ev.orgName;
  // 묶음 이름 — 한 시·군이면 그 이름, 한 도(광역시) 안이면 도 이름, 여러 도에 걸치면 가장 많은 곳에 「둘레」
  function nameOf(list){
    const count = {}, provs = new Set();
    list.forEach(p => {
      const k = koreaSigAt(K, shapes, p.lat, p.lng);
      if (!k) return;
      provs.add(K.sido[k - 1] || K.names[k - 1]);
      const n = K.names[k - 1].replace(/(..)[시군]$/, '$1');
      count[n] = (count[n] || 0) + 1;
    });
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]);
    if (!top.length) return '여기';
    return top.length === 1 ? top[0][0] : provs.size === 1 ? [...provs][0] : top[0][0] + ' 둘레';
  }
  function homeView(){
    const top = 38.78, u = H / (top - 33);
    return { u, lat: top, lng: (narrow() ? 127.75 : 127.9) - W / K.kx / u / 2, inset: narrow() };
  }
  // 그곳들이 다 들어오는 크기. 한 곳뿐이어도 동네 하나보다는 넓게(0.16도 ≈ 18 km) 편다
  function around(list){
    const la = list.map(p => p.lat), ln = list.map(p => p.lng);
    const a0 = Math.min(...la), a1 = Math.max(...la), n0 = Math.min(...ln), n1 = Math.max(...ln);
    const u = Math.min(H * .62 / Math.max(a1 - a0, .16), W * .7 / Math.max((n1 - n0) * K.kx, .16));
    return { u, lat: (a0 + a1) / 2 + H * .56 / u, lng: (n0 + n1) / 2 - W / 2 / K.kx / u };
  }
  function put(tag, cls, html, x, y){
    const e = document.createElement(tag);
    e.className = cls; e.innerHTML = html;
    if (tag === 'button') e.type = 'button';
    e.style.left = Math.round(x) + 'px'; e.style.top = Math.round(y) + 'px';
    lay.appendChild(e);
    return e;
  }
  const photo = (src, icon) => src ? '<img alt="" src="' + escapeHTML(src) + '">' : escapeHTML(icon);
  // 네모 [왼쪽, 위, 폭, 높이] 가 가운데가 (x,y)인 w×h 와 겹치나
  const covers = (b, x, y, w, h) => x + w / 2 > b[0] && x - w / 2 < b[0] + b[2] && y + h / 2 > b[1] && y - h / 2 < b[1] + b[3];
  // 서로 겹치는 것을 밀어내되 제자리에서 멀어지지 않게. walls 는 비켜 갈 네모들
  function spread(pts, rounds, up, walls, cw, ch){
    for (let k = 0; k < rounds; k++) {
      pts.forEach(q => { q.x += (q.ax - q.x) * .012; q.y += (q.ay - up - q.y) * .012; });
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) {
        const a = pts[i], b = pts[j], dx = b.x - a.x, dy = b.y - a.y, w = (a.w + b.w) / 2, h = (a.h + b.h) / 2;
        const ox = w - Math.abs(dx), oy = h - Math.abs(dy);
        if (ox <= 0 || oy <= 0) continue;
        if (ox / w < oy / h) { const m = ox / 2 * (dx < 0 ? -1 : 1); a.x -= m; b.x += m; }
        else { const m = oy / 2 * (dy < 0 ? -1 : 1); a.y -= m; b.y += m; }
      }
      pts.forEach(q => {
        walls.forEach(r => {
          if (!covers(r, q.x, q.y, q.w, q.h)) return;
          const left = q.x + q.w / 2 - r[0], right = r[0] + r[2] - q.x + q.w / 2, down = r[1] + r[3] - q.y + q.h / 2, m = Math.min(left, right, down);
          if (m === down) q.y += down; else if (m === right) q.x += right; else q.x -= left;
        });
        q.x = Math.max(q.w / 2 + 4, Math.min(cw - q.w / 2 - 4, q.x)); q.y = Math.max(q.h / 2 + 4, Math.min(ch - q.h / 2 - 4, q.y));
      });
    }
  }

  // 이름표 단추를 그 자리에서 가까운 빈 곳에 놓고 줄로 잇는다
  function tuck(b, ax, ay, c, taken, marks, cw, ch){
    const w = b.offsetWidth + 4;
    const free = q => q[0] - w / 2 > 2 && q[0] + w / 2 < cw - 2 && q[1] > 18 && q[1] < ch - 18 && !taken.some(t => covers(t, q[0], q[1], w, 30));
    let spot = null;
    for (let r = 24; r < 170 && !spot; r += 10)
      spot = [-90, -120, -60, -150, 180, -30, 0, 150, 30, 120, 60, 90].map(a => [ax + Math.cos(a * Math.PI / 180) * r * 1.6, ay + Math.sin(a * Math.PI / 180) * r]).find(free);
    const [x, y] = spot || [Math.max(w / 2 + 2, Math.min(cw - w / 2 - 2, ax)), Math.max(18, ay - 24)];
    b.style.left = Math.round(x) + 'px'; b.style.top = Math.round(y) + 'px';
    taken.push([x - w / 2, y - 15, w, 30]);
    marks.push(g => drawStem(g, x / S, y / S, ax / S, ay / S, c));
  }

  /* ---------- 전국 ---------- */
  const openTrip = t => open({ title: tripName(t), list: tripSpots(t), trip: t });
  // 사진은 최근 나들이부터 자리가 되는 만큼만 붙이고, 못 붙인 것은 이름표로 둔다(drawHome).
  // 폰 — 사진 핀을 제자리 위에 꽂는다. 이름은 자리가 없어 누르면 아래 띠에 나온다
  function pinTrips(trips, taken, marks, cw, ch){
    const v = view, shown = trips.slice(0, 8), pts = shown.map(t => ({ t, w: 50, h: 54, ax: X(v, t.lng) * S, ay: Y(v, t.lat) * S }));
    pts.forEach(q => { q.x = q.ax; q.y = q.ay - 40; });
    // 바로 옆 고장끼리(홍천·용인)는 처음부터 좌우로 벌린다 — 안 그러면 위로 밀려 북쪽 땅에 가 앉는다
    pts.forEach(q => pts.forEach(o => { if (o !== q && Math.hypot(o.ax - q.ax, o.ay - q.ay) < 60) q.x += q.ax < o.ax ? -34 : 34; }));
    spread(pts, 300, 40, [[cw - 100, 0, 100, 62]], cw, ch);
    pts.forEach(q => {
      const c = tripColor(q.t.ev.slug), b = put('button', 'snap pin', '<span class="ph">' + photo(q.t.shot, q.t.ev.icon) + '</span>', q.x - 24, q.y - 26);
      b.style.setProperty('--c', c); b.setAttribute('aria-label', tripName(q.t) + ' 펼치기');
      b.addEventListener('click', () => openTrip(q.t));
      taken.push([q.x - 25, q.y - 27, 50, 54]);
      marks.push(g => drawStem(g, q.x / S, (q.y + 20) / S, q.ax / S, q.ay / S, c));
    });
    return new Set(shown);
  }
  // 넓은 화면 — 서쪽 고장은 서해에, 동쪽 고장은 동해에 사진을 붙이고 점선으로 잇는다
  function pasteTrips(trips, taken, marks, cw, ch){
    const v = view, w = 124, h = 142, pasted = new Set();
    [trips.filter(t => t.lng < 127.4), trips.filter(t => t.lng >= 127.4)].forEach((list, east) => {
      const y0 = east ? 194 : 44, y1 = ch - h - (east ? 114 : 20);         // 동쪽 위는 독도, 아래는 나침반 자리
      list = list.slice(0, Math.max(1, Math.floor((y1 - y0) / (h + 18)) + 1)).sort((a, b) => b.lat - a.lat);
      const ys = list.map(t => Math.max(y0, Math.min(y1, Y(v, t.lat) * S - h * .3)));
      for (let k = 0; k < 60; k++) {
        for (let i = 1; i < ys.length; i++) { const d = ys[i - 1] + h + 18 - ys[i]; if (d > 0) { ys[i - 1] -= d / 2; ys[i] += d / 2; } }
        ys.forEach((y, i) => { ys[i] = Math.max(y0, Math.min(y1, y)); });
      }
      list.forEach((t, i) => {
        const c = tripColor(t.ev.slug), tx = X(v, t.lng), ty = Y(v, t.lat);
        taken.push([tx * S - 6, ty * S - 36, 34, 42]);
        marks.push(g => drawFlag(g, tx, ty, c));
        const x = east ? cw - w - 92 + (i % 2) * 44 : 60 + (i % 2) * 52, y = ys[i], d = t.ev.startDate;
        const b = put('button', 'snap', '<span class="ph">' + photo(t.shot, t.ev.icon) + '</span><b>' + escapeHTML(tripName(t)) + '</b><small>' + d[0] + '년 ' + (d[1] + 1) + '월</small>', x, y);
        b.style.setProperty('--c', c);
        b.addEventListener('click', () => openTrip(t));
        taken.push([x, y, w, h]);
        pasted.add(t);
        marks.unshift(g => drawTrail(g, (east ? x - 4 : x + w + 3) / S, (y + h * .45) / S, tx, ty));
      });
    });
    return pasted;
  }
  // 나들이에 안 묶인 장소는 가까운 것끼리 묶어 「서울 둘레 9곳」
  function bunchPlaces(trips, taken, marks, cw, ch){
    const v = view, pinned = new Set(trips.map(t => t.ev.slug)), groups = [];
    withCoords().filter(p => onTab(p) && !pinned.has(p.event_id)).forEach(p => {
      const x = X(v, p.lng), y = Y(v, p.lat), q = groups.find(o => Math.hypot(o.x - x, o.y - y) < 17);
      if (!q) { groups.push({ x, y, list: [p] }); return; }
      q.list.push(p); q.x += (x - q.x) / q.list.length; q.y += (y - q.y) / q.list.length;
    });
    groups.forEach(o => taken.push([o.x * S - 9, o.y * S - 9, 18, 18]));
    groups.forEach(o => {
      const name = nameOf(o.list), want = o.list.every(p => p.status !== 'done'), ax = o.x * S, ay = o.y * S;
      const b = put('button', 'bunch' + (want ? ' want' : ''), escapeHTML(name + ' ' + o.list.length + '곳'), ax, ay);
      b.title = o.list.map(p => p.name).join(', ');
      b.addEventListener('click', () => open({ title: name, list: o.list }));
      tuck(b, ax, ay, want ? YELLOW : RED, taken, marks, cw, ch);
    });
  }
  function drawHome(){
    const v = view, nar = narrow(), cw = W * S, ch = H * S, taken = nar ? [[cw - 100, 0, 100, 62]] : [], marks = [], trips = tripsHere();   // 폰은 귀퉁이의 울릉도·독도 칸을 비워 둔다
    const pasted = (nar ? pinTrips : pasteTrips)(trips, taken, marks, cw, ch);
    trips.filter(t => !pasted.has(t)).forEach(t => {
      const b = put('button', 'bunch', escapeHTML(tripName(t)), 0, 0);
      b.addEventListener('click', () => openTrip(t));
      tuck(b, X(v, t.lng) * S, Y(v, t.lat) * S, tripColor(t.ev.slug), taken, marks, cw, ch);
    });
    bunchPlaces(trips, taken, marks, cw, ch);
    // 글자는 남는 자리에만
    const text = (s, lng, lat, cls, w) => {
      const x = X(v, lng) * S, y = Y(v, lat) * S;
      if (x < 14 || x > cw - 14 || taken.some(b => covers(b, x, y, w, 16))) return;
      put('span', 'mp-t ' + cls, s, x, y); taken.push([x - w / 2, y - 8, w, 16]);
    };
    if (nar) { put('span', 'mp-t isl', '울릉도', cw - 70, 45); put('span', 'mp-t isl', '독도', cw - 27, 45); }
    else {
      text('울릉도', 130.87, 37.32, 'isl', 40); text('독도', 131.88, 37.09, 'isl', 30);
      CITIES.forEach(c => text(c[0], c[1], c[2], '', 28));
      text('동해', 130.1, 38.2, 'sea', 70); text('서해', 125.3, 34.4, 'sea', 60); text('남해', 127.9, 33.75, 'sea', 70);
    }
    paint(v, marks, taken);
  }

  /* ---------- 크게 편 고장 ---------- */
  function drawZoom(){
    const v = view, nar = narrow(), cw = W * S, ch = H * S, bh = nar ? 40 : 70, up = nar ? 28 : 46;
    const head = put('div', 'mp-head', '<button type="button">전국 지도 펴기</button>' + (nar ? '' : '<strong>' + escapeHTML(zoom.title) + '</strong>'), nar ? 10 : 14, nar ? 10 : 14);
    head.firstChild.addEventListener('click', close);
    const wall = [0, 0, head.offsetWidth + 26, head.offsetHeight + 24];
    const pts = zoom.list.map((p, i) => {
      const ax = X(v, p.lng) * S, ay = Y(v, p.lat) * S;
      return { p, ax, ay, x: ax + rnd(i, 3) - .5, y: ay - up, h: bh, w: nar ? 40 : Math.max(56, Math.min(118, p.name.length * 11.5 + 14)) };
    });
    spread(pts, 400, up, [wall], cw, ch);
    // 산 이름, 그다음 시·군 이름. 사진과 서로를 피해 그 땅 안에서 빈자리를 찾는다
    const labels = [];
    const free = (x, y, w) => x > w / 2 + 6 && x < cw - w / 2 - 6 && y > 18 && y < ch - 16 && !covers(wall, x, y, w, 24) &&
      !pts.some(q => Math.abs(q.x - x) < (q.w + w) / 2 && Math.abs(q.y - y) < bh / 2 + 14) &&
      !labels.some(q => Math.abs(q[0] - x) < (q[2] + w) / 2 + 6 && Math.abs(q[1] - y) < 26);
    MOUNTAINS.forEach(m => {
      const x = X(v, m[1]) * S, y = Y(v, m[2]) * S + 12;
      if (!free(x, y, 40)) return;
      put('span', 'mp-t', m[0], x, y); labels.push([x, y + 4, 50], [x, y - 24, 110]);
    });
    shapes.forEach((s, i) => {
      const x0 = X(v, (s.box[0] + s.box[2]) / 2) * S, y0 = Y(v, (s.box[1] + s.box[3]) / 2) * S, name = K.names[i], w = name.length * (nar ? 12 : 24);
      if (x0 < -200 || x0 > cw + 200 || y0 < -200 || y0 > ch + 200) return;
      const own = (x, y) => koreaSigAt(K, [s], v.lat - y / S / v.u, v.lng + x / S / K.kx / v.u, true);
      for (let r = 0; r < 190; r += 26) for (const a of r ? [0, 180, 90, -90, 45, 135, -45, -135] : [0]) {
        const x = x0 + Math.cos(a * Math.PI / 180) * r, y = y0 + Math.sin(a * Math.PI / 180) * r;
        if (!free(x, y, w) || !own(x, y) || !own(x - w / 2, y) || !own(x + w / 2, y)) continue;
        put('span', 'mp-t town', name, x, y); labels.push([x, y, w]);
        return;
      }
    });
    paint(v, pts.map(q => g => {
      const x = q.ax / S, y = q.ay / S;
      if (Math.hypot(q.x - q.ax, q.y - q.ay) > bh * .55) drawTrail(g, q.x / S, (q.y + bh * .3) / S, x, y);
      drawSpot(g, x, y, q.p.status === 'done' ? RED : YELLOW);
    }), labels.map(l => [l[0] - l[2] / 2, l[1] - 12, l[2], 24]));
    pts.forEach(q => {
      const p = q.p, b = put('button', 'spot' + (p.status === 'done' ? '' : ' want') + (p.id && p.id === focusedId ? ' on' : ''),
        // 화면에 보이는 지도 위라 늦게 받을 까닭이 없다 — lazy 로 두면 펼친 뒤에 빈 칸이 먼저 보인다
        '<i>' + (p.id ? thumbHTML(p).replace('loading="lazy"', '') : photo(p.shot, '📍')) + '</i><span>' + escapeHTML(p.name) + '</span>', q.x, q.y);
      b.title = p.name;
      if (p.id) b.addEventListener('click', () => { point(p); lay.querySelectorAll('.spot.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); });
    });
  }

  /* ---------- 지도 아래 띠 ---------- */
  function strip(title, sub, link, go){
    $('#stripText').innerHTML = escapeHTML(title) + '<span class="sub">' + escapeHTML(sub) + '</span>';
    const a = $('#stripLink');
    a.hidden = !link; a.onclick = go || null;
    if (link) { a.textContent = link.text; a.href = link.href; }
  }
  const N = '\u00a0';                                   // 「장소 18곳」이 줄 끝에서 갈라지지 않게
  function howMany(list){
    const want = list.filter(p => p.status !== 'done').length, done = list.length - want;
    return [done ? '가본' + N + '곳' + N + done + '군데' : '', want ? '가보고' + N + '싶은' + N + '곳' + N + want + '군데' : ''].filter(Boolean).join(', ');
  }
  function tell(){
    if (!zoom) {
      const title = tab === 'trips' ? '나들이 ' + TRIP_COUNT + '번' : tab === 'all' ? '나들이 ' + TRIP_COUNT + '번, ' + howMany(PLACES) : howMany(PLACES.filter(onTab));
      strip(title, (tab === 'done' || tab === 'want' ? '이름표를' : '사진을') + ' 누르면 그 고장이 크게 펼쳐져요');
      return;
    }
    const t = zoom.trip;
    if (!t) { strip(zoom.title, howMany(zoom.list)); return; }
    // 하루짜리는 「8. 17(월) ~ 8. 17(월)」 대신 하루만
    const when = t.ev.dateRangeText.replace(/^(\d+\. )(.+) ~ \2$/, '$1$2').replace(/\. /g, '.' + N).replace(' ~ ', N + '~ ');
    strip(zoom.title, when + ', 장소' + N + zoom.list.length + '곳', { text: '나들이 기록 보기', href: t.ev.href });
  }
  function point(p){
    focusedId = p.id; focusedTrip = null;
    const sc = score(p);
    strip(p.name, (p.visited_on ? dateText(p.visited_on).replace(/\. /g, '.' + N) + ' 다녀옴' : stateLabel(p.status)) + (sc ? ', 별' + N + sc + '개' : ''),
      { text: '이 곳 카드 보기', href: '#cards' }, e => { e.preventDefault(); showCard(p); });
  }

  /* ---------- 펴고 접기 ---------- */
  function show(){
    lay.innerHTML = ''; lay.classList.remove('moving');
    (zoom ? drawZoom : drawHome)();
    const p = focusedId && PLACES.find(x => x.id === focusedId);
    if (p) point(p); else tell();
    mapMoved();
  }
  // 여덟 걸음에 걸쳐 펼친다. 지도가 화면 밖이거나 움직임을 줄여 달라고 해 둔 사람에게는 바로
  function fly(to){
    const from = view, mine = ++flight, box = cv.getBoundingClientRect();
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches || box.bottom < 0 || box.top > innerHeight, steps = still ? 0 : 8;
    const mid = v => [v.lng + W / 2 / K.kx / v.u, v.lat - H / 2 / v.u], a = mid(from), b = mid(to);
    let i = 0;
    lay.classList.add('moving');
    (function step(){
      if (mine !== flight) return;
      if (++i > steps) { view = to; show(); return; }
      const t = i / (steps + 1), e = t * t * (3 - 2 * t), u = from.u * Math.pow(to.u / from.u, e);
      const k = Math.abs(to.u - from.u) < 1 ? e : (1 / from.u - 1 / u) / (1 / from.u - 1 / to.u);          // 당기는 만큼 가운데도 옮긴다
      view = { u, lng: a[0] + (b[0] - a[0]) * k - W / 2 / K.kx / u, lat: a[1] + (b[1] - a[1]) * k + H / 2 / u, inset: to.inset && u < FAR };
      paint(view);
      setTimeout(step, 42);
    })();
  }
  function open(z){ focusedId = null; zoom = z; fly(around(z.list)); }
  function close(){ focusedId = null; zoom = null; fly(homeView()); }

  function size(){
    const w = band.clientWidth;
    S = narrow() ? 2 : 3; W = Math.ceil(w / S); H = narrow() ? Math.round(W * 1.46) : 208;
    cv.width = W; cv.height = H; cv.style.width = W * S + 'px'; cv.style.height = H * S + 'px';
    cv.parentNode.style.height = H * S + 'px';
    flight++; view = zoom ? around(zoom.list) : homeView(); show();
  }
  async function start(){
    if (!await loadKoreaSig()) return false;
    band = $('#mapBand'); cv = $('#sheet canvas'); lay = $('#sheet .lay');
    K = KOREA_SIG; shapes = koreaSigShapes(K);
    band.hidden = false;                                // 숨긴 채로는 폭을 잴 수 없다
    size();
    let wait = 0;
    window.addEventListener('resize', () => { clearTimeout(wait); wait = setTimeout(() => { if (Math.ceil(band.clientWidth / (narrow() ? 2 : 3)) !== W) size(); }, 150); });
    return true;
  }
  return {
    start,
    zoomed: () => !!zoom,
    spots: () => zoom ? zoom.list : null,
    height: () => H * S,
    // 자료가 바뀌었을 때. 펴 둔 고장은 그대로 두고 지워진 것만 뺀다
    refresh(){
      if (!K) return;
      if (zoom) {
        const t = zoom.trip && TRIP_PINS.find(x => x.ev.slug === zoom.trip.ev.slug);
        const list = t ? tripSpots(t) : zoom.trip ? [] : zoom.list.map(p => PLACES.find(q => q.id === p.id)).filter(Boolean);
        zoom = list.length ? { title: zoom.title, list, trip: t } : null;
      }
      flight++; view = zoom ? around(zoom.list) : homeView(); show();
    },
    home(){ zoom = null; focusedId = null; },           // 그리기는 뒤따르는 refresh 가 한다
    tell(){ if (K) tell(); },
    point(p){ if (K) point(p); },
    // 카드를 폈을 때 — 이미 펴 둔 고장 안이면 표시만, 아니면 그곳이 든 나들이(없으면 가까운 곳들)를 편다
    focus(p){
      if (!K) return;
      if (zoom && zoom.list.some(q => q.id === p.id)) { show(); return; }
      const t = TRIP_PINS.find(x => x.ev.slug === p.event_id);
      const near = withCoords().filter(q => q === p || (!TRIP_PINS.some(x => x.ev.slug === q.event_id) && Math.hypot(q.lat - p.lat, (q.lng - p.lng) * K.kx) < .25));
      zoom = t ? { title: tripName(t), list: tripSpots(t), trip: t } : { title: nameOf(near), list: near };
      fly(around(zoom.list));
    },
    holds(p){
      if (!K || !zoom) return true;
      if (!Number.isFinite(p.lat) || !Number.isFinite(p.lng)) return false;
      const x = X(view, p.lng), y = Y(view, p.lat);
      return x >= 0 && x <= W && y >= 0 && y <= H;
    },
  };
})();
