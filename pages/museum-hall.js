// portfolio.html — 전시실·연주회장 방을 화면 끝까지 잇는 벽과 바닥.
// 방 그림(gallery-room.js · concert-room.js, 둘 다 512×484)은 네모 캔버스 안에서 끝나 크림색 위에 떠 있었다.
// 그 뒤에 같은 각도·같은 색·같은 난수로 벽과 바닥을 더 그려, 방이 쪽 전체를 채운 것처럼 보이게 한다.
// 도트 한 칸 = 방의 한 칸(방 캔버스 폭 / 512 px). 방 자리를 재서 격자를 맞추므로 이음매가 안 보인다.
// 싣는 순서: gallery-room → concert-room → 이 파일 → portfolio. 밖으로는 window.MUSEUM_HALL 만 내놓는다.
(() => {
  'use strict';
  const main = document.querySelector('main'), rooms = document.getElementById('rooms');
  if (!main || !rooms) return;
  const CX = 172, FLOOR0 = 228, WTOP = 4, WALLH = 224;                    // 방 모서리 x · 모서리 바닥 y · 벽 위 · 벽 높이(gallery-room.js 와 같은 값)
  const FRONT = 34;                                                       // 도구 단추 아래로 바닥이 더 나오는 만큼(px)

  const hall = document.createElement('div');
  hall.className = 'hall'; hall.setAttribute('aria-hidden', 'true'); hall.hidden = true;
  const cv = document.createElement('canvas'), dimBox = document.createElement('i'), beam = document.createElement('b');
  hall.append(cv, dimBox, beam);
  main.prepend(hall);

  // ---------- 색 ----------
  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const add = (c, d) => c.map(v => Math.max(0, Math.min(255, v + d)));
  const over = (c, o, a) => c.map((v, i) => v + (o[i] - v) * a);          // 위에 한 겹 덮은 색
  const seeds = new Map();
  function prand(k){                                                      // gallery-room.js 와 같은 난수 — 벽지 얼룩과 마루 색이 이어진다
    let v = seeds.get(k);
    if (v === undefined) { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } v = ((h >>> 0) % 10007) / 10007; seeds.set(k, v); }
    return v;
  }

  // ---------- 위쪽 벽의 긴 창 — 바깥 하늘이 시간과 철을 따라간다 ----------
  const WIN = { w: 46, h: 112, gap: 96, sill: -16 };
  const SKY = { day: ['#7cc4ec', '#bfe4f7', '#eaf6ff'], dusk: ['#7a4a86', '#ff8a5c', '#ffd9a0'], night: ['#0f1c38', '#1f3462', '#3a5088'] };
  function windowAt(u, v, start, side, look){
    if (u < start) return null;
    const n = Math.floor((u - start) / WIN.gap), x = (u - start) % WIN.gap;
    if (start + n * WIN.gap + WIN.w + 4 > look.edge[side]) return null;       // 화면 끝에 걸려 잘리는 창은 안 낸다
    const y = v - (WIN.sill - WIN.h);
    if (x >= WIN.w + 4 || y < 0 || y >= WIN.h + 8) return null;
    if (y >= WIN.h) {                                                     // 창턱
      if (look.season === 'winter' && y < WIN.h + 4) return ['#ffffff', 0];
      return [y < WIN.h + 5 ? '#f8f3e8' : '#a8977c', 0];
    }
    const X = x - 2, half = WIN.w / 2, dx = X + .5 - half;
    if (X < 0 || X >= WIN.w) return null;
    const arch = y < half ? Math.sqrt(half * half - (half - y) * (half - y)) : half, edge = arch - Math.abs(dx);
    if (edge < 0) return null;
    if (edge < 3 || y < 3) return ['#6b4a30', 0];
    if (edge < 4) return ['#a97b4f', 0];
    if (Math.abs(dx) < 1.5 || (y > half && (y - half) % 30 < 2)) return ['#7d5735', 0];
    const sky = SKY[look.phase], k = Math.floor((y / WIN.h) * 6) / 5, p = prand('win' + side + n + ':' + X + ':' + y);
    if (look.phase === 'night') {
      if (p > .985) return ['#fff6d8', 1];
      if (n === 0 && side && Math.hypot(X - 30, y - 34) < 7 && Math.hypot(X - 34, y - 32) > 6) return ['#fff3c4', 1];
    }
    if (look.season === 'winter' && p < .02) return ['#ffffff', 1];
    if (look.phase === 'day') { const c = Math.sin((X + n * 23) / 7) * 5 + Math.sin((X + n * 9) / 3) * 2; if (y > 52 - c && y < 62 + (n % 2) * 6) return ['#ffffff', 1]; }
    // 창 아래에 비치는 나무 머리
    if (y > WIN.h - 20 + Math.sin((X + n * 17) / 5) * 4) return [look.season === 'winter' ? '#dfeaf2' : look.season === 'autumn' ? '#d8893f' : look.season === 'spring' ? '#f3b3cb' : '#6fb567', look.phase === 'night' ? .25 : 1];
    return [sky[k < .5 ? (k < .25 ? 0 : 1) : 2] || sky[2], 1];
  }

  // ---------- 전시실 ----------
  const TILE = [rgb('#dcc09a'), rgb('#cfb088')], SEAM = rgb('#8a6a48'), GRAIN = rgb('#c3a274');
  function gallery(look){
    const wall = rgb(look.wall), high = over(wall, [120, 100, 80], .22);
    const tint = look.phase === 'day' ? c => c : look.phase === 'dusk' ? c => over(c, [90, 40, 20], .12) : c => over(over(c, [16, 20, 60], .26), [8, 10, 34], .45);
    return {
      wallAt(side, u, v){
        if (v >= WALLH - 5) return tint(add(rgb('#4a4038'), side ? 0 : -14));
        const dim = side ? 0 : -14;
        if (v < 0) {
          const w = windowAt(u, v, look.win[side], side, look);
          if (w) { const c = rgb(w[0]); return w[1] === 1 ? c : w[1] ? over(tint(c), c, w[1]) : tint(add(c, dim)); }
          if (v > -4) return tint(add(rgb('#cdbfa6'), dim));                // 몰딩 위 턱
          return tint(add(high, dim + Math.round((prand('w' + side + ':' + (u >> 3) + ':' + (v >> 3)) - .5) * 4)));
        }
        if (v < 3) return tint(add(rgb('#f8f3e8'), dim));
        if (v < 5) return tint(add(rgb('#cdbfa6'), dim));
        if (v < 8) return tint(add(rgb('#3a3634'), dim));
        if (v === WALLH - 6) return tint(add(rgb('#8a7a68'), dim));
        return tint(add(wall, dim + Math.round((prand('w' + side + ':' + (u >> 3) + ':' + (v >> 3)) - .5) * 4) + Math.round(5 - v * 9 / WALLH)));
      },
      floorAt(X, Y){
        const a = (X - CX) / 28, b = (Y - 242) / 14, i = Math.round((a + b) / 2), j = Math.round((b - a) / 2);
        const cx = CX + (i - j) * 28, cy = 242 + (i + j) * 14, k = Math.floor((Y - cy + 14) / 2), hw = (k < 7 ? k + 1 : 14 - k) * 4 - 1, dx = X + .5 - cx;
        const J = Math.max(0, Math.min(5, j));
        if (Math.abs(dx) > hw) return tint(SEAM);
        if ((Y === cy - 3 && dx > -14 && dx < -2) || (Y === cy + 2 && dx > 2 && dx < 14)) return tint(add(GRAIN, -J * 2));
        return tint(add(TILE[(i + j) % 2 ? 0 : 1], (Math.floor(prand('f' + i + ':' + j) * 3) - 1) * 4 - J * 2));
      },
    };
  }

  // ---------- 연주회장 ----------
  function concert(){
    const C = {};
    const c = h => C[h] || (C[h] = rgb(h));
    return {
      wallAt(side, u, v){
        const a = Math.max(0, u) / 28, h = WALLH - 1 - v, f = a * 4;
        if (h < 5) return c('#3a2416');
        if (h >= WALLH) return add(c(side ? '#56303c' : '#4a2833'), Math.floor(f) % 2 && f % 1 < .28 ? 8 : h < WALLH + 3 ? -18 : 0);
        if (h >= 220 && h < 221) return c('#ffffff');
        if (h >= 210) return c(h < 212 ? '#c9b896' : '#f1e6d2');
        if (h >= 200 && h < 205) return c('#2a2624');
        if (h >= 62 && h < 68) return c(h === 62 ? '#f0d78a' : h === 67 ? '#8a6a2a' : '#c9a24a');
        if (h < 62) {
          const p = (a - .15) % 1.2;
          if (a >= .15 && p < 1 && h >= 10 && h < 54) return c(h === 53 ? (side ? '#9a6a40' : '#8a5a36') : h === 10 ? '#4a2e1a' : side ? '#7a5030' : '#6a4428');
          return c(side ? '#6b4428' : '#5c3a22');
        }
        return c(Math.floor(f) % 2 && f % 1 < .28 ? (side ? '#7a4454' : '#6a3947') : side ? '#6e3b4a' : '#5f3240');
      },
      floorAt(X, Y){
        const p = (X + .5 - CX) / 28, q = (Y + .5 - FLOOR0) / 14, a = (p + q) / 2, b = (q - p) / 2, A = Math.floor(a), B = Math.floor(b), odd = (A + B) % 2;
        const d = Math.abs(a - A - .5) + Math.abs(b - B - .5);
        return c(d < .08 ? '#c9a24a' : d < .3 ? (odd ? '#8a3440' : '#842f3b') : odd ? '#7a2833' : '#72242f');
      },
    };
  }

  // ---------- 그리기 ----------
  let key = '', geo = null;
  function paint(){
    const isConcert = rooms.dataset.room === 'concert';
    const stage = document.getElementById(isConcert ? 'concertCv' : 'galleryCv');
    if (!stage || !stage.offsetWidth) { hall.hidden = true; key = ''; delete main.dataset.hall; return; }
    const m = main.getBoundingClientRect(), r = stage.getBoundingClientRect(), k = r.width / 512;
    const padX = Math.ceil((r.left - m.left) / k), padY = Math.ceil((r.top - m.top) / k);
    const height = rooms.getBoundingClientRect().bottom - m.top + FRONT, w = padX + Math.ceil((m.right - r.left) / k) + 1, h = Math.ceil(height / k) + 2;
    const look = window.GALLERY && GALLERY.look ? GALLERY.look() : { phase: 'day', wall: '#efe8da' };
    look.season = typeof seasonNow === 'function' ? seasonNow() : 'summer';
    // 창은 제목·탭 옆으로 비켜 놓는다
    let L = CX, R = CX;
    main.querySelectorAll('.section-head h1, .section-head p, .room-tabs').forEach(e => { const b = e.getBoundingClientRect(); if (!b.width) return; L = Math.min(L, (b.left - r.left) / k); R = Math.max(R, (b.right - r.left) / k); });
    look.win = [Math.max(30, Math.ceil(170 - L) + 12), Math.max(60, Math.ceil(R - CX) + 16)];
    look.edge = [CX - 2 + padX, w - padX - CX];
    const now = [isConcert, look.phase, look.wall, look.season, w, h, padX, padY, k.toFixed(3), look.win].join();
    geo = { k, x: r.left - m.left, y: r.top - m.top };
    main.dataset.hall = isConcert || look.phase === 'night' ? 'dark' : 'light';
    main.dataset.phase = isConcert ? 'concert' : look.phase;
    main.style.setProperty('--works-wall', look.wall);
    hall.hidden = false; hall.style.height = height + 'px';
    if (now === key) return;
    key = now;
    cv.width = w; cv.height = h;
    cv.style.width = w * k + 'px'; cv.style.height = h * k + 'px';
    cv.style.left = geo.x - padX * k + 'px'; cv.style.top = geo.y - padY * k + 'px';
    const g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data, by = isConcert ? concert() : gallery(look);
    for (let px = 0; px < w; px++) {
      const X = px - padX, side = X >= CX ? 1 : 0, u = side ? X - CX : CX - 2 - X, base = WTOP + Math.round(u / 2);
      for (let py = 0; py < h; py++) {
        const Y = py - padY, v = Y - base, c = v < WALLH ? by.wallAt(side, u, v) : by.floorAt(X, Y), i = (py * w + px) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    // 방 안쪽 모서리 그늘 — 방 그림과 같은 짙기로 위쪽 벽까지 잇는다
    g.putImageData(im, 0, 0);
    if (!isConcert) for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(40,24,10,' + (.16 * (1 - i / 14)).toFixed(3) + ')'; g.fillRect(padX + CX + i, 0, 1, padY + WTOP + Math.round(i / 2)); g.fillRect(padX + CX - 2 - i, 0, 1, padY + WTOP + Math.round(i / 2)); }
  }

  // 방 그림이 액자로 다가갈 때(gallery-room.js 의 cam) 둘레 벽도 같은 만큼 다가간다. sx·sy 는 방 칸 단위
  function view(z, sx, sy){
    if (!geo) return;
    if (z === 1) { if (cv.style.transform) cv.style.transform = ''; return; }
    cv.style.transformOrigin = geo.x - parseFloat(cv.style.left) + 'px ' + (geo.y - parseFloat(cv.style.top)) + 'px';
    cv.style.transform = 'translate(' + (-sx * geo.k * z) + 'px,' + (-sy * geo.k * z) + 'px) scale(' + z + ')';
  }
  // 공연이 시작돼 객석이 어두워질 때 둘레도 같이 어두워진다
  let shade = 0;
  function dim(a){ a = rooms.dataset.room === 'concert' ? Math.round(a * 50) / 50 : 0;   // 연주회장은 안 보일 때도 한 장씩 그린다
    if (a !== shade) { shade = a; dimBox.style.opacity = a; } }

  let timer = 0;
  const again = () => { clearTimeout(timer); timer = setTimeout(paint, 90); };
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(rooms);
  window.addEventListener('resize', again);
  new MutationObserver(() => { dim(0); view(1); paint(); }).observe(rooms, { attributes: true, attributeFilter: ['data-room'] });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
  window.MUSEUM_HALL = { paint: again, view, dim };
})();
