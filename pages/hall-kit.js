// 방 그림을 화면 끝까지 잇는 벽·바닥의 공용 붓 — 작품전시실(museum-hall.js)과 업적전시실(honor-hall.js)이 같이 쓴다.
// 세 방 모두 모서리가 x 172, 벽 위가 y 4 인 512칸짜리 아이소메트릭이라, 여기서 같은 격자로 칠하면 이음매가 안 보인다.
// 싣는 순서: common → (방 그림) → 이 파일 → 둘레를 그리는 파일. 밖으로는 window.HALL_KIT 만 내놓는다.
window.HALL_KIT = (() => {
  'use strict';
  const CX = 172, WTOP = 4;                                               // 방 모서리 x · 모서리 쪽 벽 위 y

  const rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const add = (c, d) => c.map(v => Math.max(0, Math.min(255, v + d)));
  const over = (c, o, a) => c.map((v, i) => v + (o[i] - v) * a);          // 위에 한 겹 덮은 색
  const seeds = new Map();
  function prand(k){                                                      // 방 그림들과 같은 난수 — 벽지 얼룩과 마루 색이 이어진다
    let v = seeds.get(k);
    if (v === undefined) { let h = 2166136261; for (let i = 0; i < k.length; i++) { h ^= k.charCodeAt(i); h = Math.imul(h, 16777619); } v = ((h >>> 0) % 10007) / 10007; seeds.set(k, v); }
    return v;
  }

  // 바닥 (X, Y) 를 덮는 마름모 타일 — 방 그림의 isoTile 은 이웃과 네 칸씩 겹쳐 그려서, 나중에 그린 타일(j, 그다음 i 가 큰 쪽)이 이긴다.
  // 그 차례까지 맞춰야 이음 줄의 굵기가 방 안과 같다. y0: 0,0 타일의 가운데 y. seam 이면 이음 줄
  function tileAt(X, Y, y0){
    const a = (X - CX) / 28, b = (Y - y0) / 14, i0 = Math.round((a + b) / 2), j0 = Math.round((b - a) / 2);
    for (let j = j0 + 1; j >= j0 - 1; j--) for (let i = i0 + 1; i >= i0 - 1; i--) {
      const cx = CX + (i - j) * 28, cy = y0 + (i + j) * 14, k = (Y - cy + 14) >> 1;
      if (k < 0 || k > 13) continue;
      const hw = (k < 7 ? k + 1 : 14 - k) * 4, dx = X - cx;
      if (dx >= -hw && dx < hw) return { i, j, dx, dy: Y - cy, seam: dx < 1 - hw || dx >= hw - 1 };
    }
    return { i: i0, j: j0, dx: 0, dy: 0, seam: true };
  }

  // ---------- 위쪽 벽의 긴 창 — 바깥 하늘이 시간과 철을 따라간다 ----------
  // look: { phase, season, win:[왼·오 첫 창 자리], edge:[왼·오 벽 끝], sill: 창턱 높이 }. 돌려주는 값은 [색, 하늘 정도(1 이면 벽 그늘을 안 탄다)]
  const WIN = { w: 46, h: 112, gap: 96 };
  const SKY = { day: ['#7cc4ec', '#bfe4f7', '#eaf6ff'], dusk: ['#7a4a86', '#ff8a5c', '#ffd9a0'], night: ['#0f1c38', '#1f3462', '#3a5088'] };
  function windowAt(side, u, v, look){
    const start = look.win[side];
    if (u < start) return null;
    const n = Math.floor((u - start) / WIN.gap), x = (u - start) % WIN.gap;
    if (start + n * WIN.gap + WIN.w + 4 > look.edge[side]) return null;       // 화면 끝에 걸려 잘리는 창은 안 낸다
    const y = v - ((look.sill || -16) - WIN.h);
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

  // ---------- 자리 재기와 칠하기 ----------
  // 방 캔버스(stage)가 둘레 상자(box) 안에서 어디 있는지. k: 도트 한 칸(px), padX·padY: 방 왼쪽·위로 더 그릴 칸 수
  function measure(stage, box, height){
    const m = box.getBoundingClientRect(), r = stage.getBoundingClientRect(), k = r.width / 512;
    const padX = Math.ceil((r.left - m.left) / k), padY = Math.ceil((r.top - m.top) / k);
    return { k, x: r.left - m.left, y: r.top - m.top, padX, padY, left: r.left, w: padX + Math.ceil((m.right - r.left) / k) + 1, h: Math.ceil(height / k) + 2 };
  }
  // 위쪽 벽의 글(제목·탭)을 비켜 첫 창을 놓을 자리
  function windowsBeside(geo, texts){
    let L = CX, R = CX;
    texts.forEach(e => { const b = e.getBoundingClientRect(); if (!b.width) return; L = Math.min(L, (b.left - geo.left) / geo.k); R = Math.max(R, (b.right - geo.left) / geo.k); });
    return { win: [Math.max(30, Math.ceil(170 - L) + 12), Math.max(60, Math.ceil(R - CX) + 16)], edge: [CX - 2 + geo.padX, geo.w - geo.padX - CX] };
  }
  // by: { wallAt(벽 0·1, 모서리에서 u, 벽 위에서 v), floorAt(X, Y) } 가 칸마다 색을 준다. corner: 모서리 그늘 짙기(0 이면 없음)
  function fill(cv, geo, wallh, by, corner){
    const { k, padX, padY, w, h } = geo;
    cv.width = w; cv.height = h;
    cv.style.width = w * k + 'px'; cv.style.height = h * k + 'px';
    cv.style.left = geo.x - padX * k + 'px'; cv.style.top = geo.y - padY * k + 'px';
    const g = cv.getContext('2d'), im = g.createImageData(w, h), d = im.data;
    for (let px = 0; px < w; px++) {
      const X = px - padX, side = X >= CX ? 1 : 0, u = side ? X - CX : CX - 2 - X, base = WTOP + Math.round(u / 2);
      for (let py = 0; py < h; py++) {
        const Y = py - padY, v = Y - base, c = v < wallh ? by.wallAt(side, u, v) : by.floorAt(X, Y), i = (py * w + px) * 4;
        d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    // 방 안쪽 모서리 그늘 — 방 그림과 같은 짙기로 위쪽 벽까지 잇는다
    if (corner) for (let i = 0; i < 14; i++) { g.fillStyle = 'rgba(40,24,10,' + (corner * (1 - i / 14)).toFixed(3) + ')'; [CX + i, CX - 2 - i].concat(i ? [] : CX - 1).forEach(x => g.fillRect(padX + x, 0, 1, padY + WTOP + Math.round(i / 2))); }
  }
  return { CX, rgb, add, over, prand, tileAt, windowAt, measure, windowsBeside, fill };
})();
