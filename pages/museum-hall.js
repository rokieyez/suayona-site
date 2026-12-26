// portfolio.html — 전시실·연주회장 방을 화면 끝까지 잇는 벽과 바닥.
// 방 그림(gallery-room.js · concert-room.js, 둘 다 512×484)은 네모 캔버스 안에서 끝나 크림색 위에 떠 있었다.
// 그 뒤에 같은 각도·같은 색·같은 난수로 벽과 바닥을 더 그려, 방이 쪽 전체를 채운 것처럼 보이게 한다.
// 도트 한 칸 = 방의 한 칸(방 캔버스 폭 / 512 px). 방 자리를 재서 격자를 맞추므로 이음매가 안 보인다.
// 벽·창 그리는 붓은 hall-kit.js 에 있다(업적전시실과 같이 쓴다).
// 싣는 순서: gallery-room → concert-room → hall-kit → 이 파일 → portfolio. 밖으로는 window.MUSEUM_HALL 만 내놓는다.
(() => {
  'use strict';
  const main = document.querySelector('main'), rooms = document.getElementById('rooms');
  if (!main || !rooms || !window.HALL_KIT) return;
  const { CX, rgb, add, over, prand, tileAt, windowAt } = HALL_KIT;
  const FLOOR0 = 228, WALLH = 224;                                        // 모서리 바닥 y · 벽 높이(gallery-room.js 와 같은 값)
  const FRONT = 34;                                                       // 도구 단추 아래로 바닥이 더 나오는 만큼(px)

  const hall = document.createElement('div');
  hall.className = 'hall'; hall.setAttribute('aria-hidden', 'true'); hall.hidden = true;
  const cv = document.createElement('canvas'), dimBox = document.createElement('i'), beam = document.createElement('b');
  hall.append(cv, dimBox, beam);
  main.prepend(hall);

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
          const w = windowAt(side, u, v, look);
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
        const { i, j, dx, dy, seam } = tileAt(X, Y, FLOOR0 + 14), J = Math.max(0, Math.min(5, j));
        if (seam) return tint(SEAM);
        if ((dy === -3 && dx >= -14 && dx < -2) || (dy === 2 && dx >= 2 && dx < 14)) return tint(add(GRAIN, -J * 2));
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
    const height = rooms.getBoundingClientRect().bottom - main.getBoundingClientRect().top + FRONT;
    geo = HALL_KIT.measure(stage, main, height);
    const look = window.GALLERY && GALLERY.look ? GALLERY.look() : { phase: 'day', wall: '#efe8da' };
    look.season = typeof seasonNow === 'function' ? seasonNow() : 'summer';
    Object.assign(look, HALL_KIT.windowsBeside(geo, main.querySelectorAll('.section-head h1, .section-head p, .room-tabs')));   // 창은 제목·탭 옆으로 비켜 놓는다
    const now = [isConcert, look.phase, look.wall, look.season, geo.w, geo.h, geo.padX, geo.padY, geo.k.toFixed(3), look.win].join();
    main.dataset.hall = isConcert || look.phase === 'night' ? 'dark' : 'light';
    main.dataset.phase = isConcert ? 'concert' : look.phase;
    main.style.setProperty('--works-wall', look.wall);
    hall.hidden = false; hall.style.height = height + 'px';
    if (now === key) return;
    key = now;
    HALL_KIT.fill(cv, geo, WALLH, isConcert ? concert() : gallery(look), isConcert ? 0 : .16);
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
