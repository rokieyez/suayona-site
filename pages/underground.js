// 첫 화면 마을 아래로 이어지는 땅속 — 잔디 뿌리와 토끼굴 → 개미굴 → 지하 창고 → 화석이 묻힌 지층 → 수정 동굴 → 땅속 호수.
// index.html 의 #under(메뉴부터 도장까지) 뒤에 캔버스 한 장(#underCv)을 깔고, 구간들의 실제 자리를 재서 그 사이사이에 그린다.
// 마을과 같은 촘촘함(도트 한 칸 = 2px)이고, 난수는 전부 자리로 정해져 다시 그려도 같은 그림이다.
// 싣는 순서: pixel → village → common → index → 이 파일. 못 받아도 #under 의 흙색 바탕은 남는다.
(() => {
  const box = document.getElementById('under'), cv = document.getElementById('underCv'), hero = document.getElementById('heroCanvas');
  if (!box || !cv) return;
  const S = 2;                                   // 도트 한 칸(px)
  const INK = '#2b1d14';
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const season = typeof seasonAt === 'function' ? seasonAt() : 'summer';

  // ---------- 붓 ----------
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  // 세 톤 타원 — 왼쪽 위에서 빛이 든다
  function ell(g, cx, cy, rx, ry, tone){
    const t = Array.isArray(tone) ? tone : [tone, tone, tone];
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const nx = (x + .5 - cx) / rx, ny = (y + .5 - cy) / ry;
      if (nx * nx + ny * ny > 1) continue;
      const l = -nx * .5 - ny * .85;
      R(g, x, y, 1, 1, l > .5 ? t[0] : l < -.5 ? t[2] : t[1]);
    }
  }
  // 굵기가 변하는 곡선 — p: 점 셋(가운데는 휘는 쪽), w: 굵기 [처음, 끝]
  function curve(g, p, w, c){
    const n = Math.ceil(Math.hypot(p[2][0] - p[0][0], p[2][1] - p[0][1]) * 1.6) + 4;
    for (let i = 0; i <= n; i++) {
      const t = i / n, u = 1 - t, th = w[0] + (w[1] - w[0]) * t;
      const x = u * u * p[0][0] + 2 * u * t * p[1][0] + t * t * p[2][0], y = u * u * p[0][1] + 2 * u * t * p[1][1] + t * t * p[2][1];
      R(g, x - th / 2, y - th / 2, Math.max(1, th), Math.max(1, th), c);
    }
  }
  // 작은 그림 한 장을 만들어 둔다. 그린 것 둘레에 먹선을 두른다.
  const stamps = new Map();
  function stamp(key, w, h, draw, line = INK){
    if (stamps.has(key)) return stamps.get(key);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d', { willReadFrequently: true });
    draw(g);
    if (line) {
      const d = g.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[(y * w + x) * 4 + 3] > 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) R(g, x, y, 1, 1, line);
    }
    stamps.set(key, c);
    return c;
  }
  const put = (g, c, x, y, flip) => {
    x = Math.round(x); y = Math.round(y);
    if (!flip) { g.drawImage(c, x, y); return; }
    g.save(); g.translate(x + c.width, y); g.scale(-1, 1); g.drawImage(c, 0, 0); g.restore();
  };

  // ---------- 땅속 식구들 ----------
  const FUR = { brown: ['#c99b6b', '#ad7d50', '#8b603c'], cream: ['#fff6e4', '#f3e2c6', '#d9c09b'], mole: ['#7d6a68', '#655352', '#4c3d3d'], bear: ['#a4714a', '#875836', '#6a4327'], squirrel: ['#d98b4c', '#bd6f35', '#97542a'] };
  // 앉은 토끼 (30×34)
  const rabbit = (fur, f) => stamp('rabbit' + fur + f, 32, 36, g => {
    const c = FUR[fur];
    ell(g, 13, 7, 2.6, 7, c); ell(g, 13, 8, 1, 4.6, '#f2a9ad');
    ell(g, f ? 21 : 19, f ? 8 : 7, 2.6, 6.8, c); ell(g, f ? 21 : 19, f ? 9 : 8, 1, 4.4, '#f2a9ad');
    ell(g, 5, 28, 3.4, 3.4, FUR.cream);
    ell(g, 14, 25, 9.5, 8.6, c); ell(g, 18, 16, 7, 6.4, c);
    ell(g, 12, 32, 6, 2.4, c); ell(g, 20, 32, 4, 2.2, c); ell(g, 17, 27, 3.6, 4.6, FUR.cream);
    if (f) R(g, 20, 16, 3, 1, INK); else { R(g, 20, 14, 2, 3, INK); R(g, 20, 14, 1, 1, '#fff'); }
    R(g, 24, 17, 1, 1, '#d9686f'); ell(g, 19, 19, 1.6, 1, '#f5b0b0');
  });
  // 헬멧 쓴 두더지 (36×34) — 왼쪽을 본다
  const mole = f => stamp('mole' + f, 38, 36, g => {
    const c = FUR.mole;
    ell(g, 23, 23, 12, 10, c); ell(g, 24, 28, 7, 5, ['#9d8a86', '#8a7672', '#75625f']); ell(g, 14, 19, 9, 8, c);
    ell(g, 6, 22, 4.4, 3.4, ['#9d8a86', '#8a7672', '#75625f']); ell(g, 3, 21, 2.2, 2, ['#ffc4c4', '#f08f94', '#cf6d75']);
    if (f) { R(g, 8, 18, 3, 1, '#1c1210'); R(g, 14, 18, 3, 1, '#1c1210'); } else { R(g, 9, 16, 2, 3, '#1c1210'); R(g, 9, 16, 1, 1, '#fff'); R(g, 14, 16, 2, 3, '#1c1210'); R(g, 14, 16, 1, 1, '#fff'); }
    ell(g, 17, 22, 1.8, 1.2, '#e59a98');
    [[9, f ? 30 : 28], [24, 33]].forEach(([x, y]) => { ell(g, x, y, 4, 2.4, ['#ffd0c4', '#f0aa9c', '#cf8478']); [0, 2, 4].forEach(k => R(g, x - 5, y - 1 + k * .8, 2, 1, '#fff3e6')); });
    ell(g, 16, 10, 7.6, 5.4, ['#ffe58a', '#f8c63c', '#d79a24']); R(g, 7, 12, 19, 2, '#d79a24'); R(g, 15, 5, 3, 7, '#ffe58a'); ell(g, 9, 9.5, 2.4, 2.4, ['#fffce8', '#fff3b0', '#ffe07a']);
  });
  // 동그랗게 웅크리고 자는 곰 (46×30) — 겨울
  const bear = f => stamp('bear' + f, 48, 32, g => {
    const c = FUR.bear, y = f ? 0 : 1;
    ell(g, 25, 19 + y, 19, 11, c); ell(g, 12, 21, 9, 7.6, c); ell(g, 6, 15, 3, 3, c); ell(g, 16, 14, 3, 3, c); ell(g, 6, 15, 1.4, 1.4, '#e0a58a');
    ell(g, 8, 24, 4.6, 3.4, ['#e6c39c', '#d6ad80', '#b98d61']); R(g, 5, 22, 3, 2, INK);
    R(g, 11, 20, 3, 1, INK); ell(g, 20, 27, 5, 2.8, c); ell(g, 38, 27, 6, 3, c);
  });
  // 도토리를 안은 다람쥐 (30×32) — 가을
  const squirrel = f => stamp('squirrel' + f, 32, 34, g => {
    const c = FUR.squirrel;
    ell(g, 8, 13, 6.4, 9, c); ell(g, 6, 24, 5, 6, c); ell(g, 9, 9, 3, 4, ['#f0b27c', '#dd9356', '#bd6f35']);
    ell(g, 17, 25, 7, 7, c); ell(g, 19, 15, 6, 5.4, c); ell(g, 16, 9, 1.8, 2.8, c); ell(g, 22, 9, 1.8, 2.8, c); ell(g, 19, 26, 3.4, 4.6, FUR.cream);
    if (f) R(g, 20, 15, 3, 1, INK); else R(g, 21, 14, 2, 2, INK);
    R(g, 25, 16, 1, 1, INK); acorn(g, 23, 20);
  });
  function acorn(g, x, y){ ell(g, x + 2.5, y + 4, 2.4, 3, ['#e2a45c', '#c5833d', '#9c632a']); R(g, x, y, 5, 2, '#7b522f'); R(g, x + 2, y - 1, 1, 1, '#5f3d22'); }
  // 고슴도치 (30×20) — 봄·여름
  const hedgehog = f => stamp('hedge' + f, 34, 24, g => {
    for (let i = 0; i < 90; i++) { const a = Math.PI * (1 + rnd(i, 3)), r = 8 + rnd(i, 7) * 3.6; curve(g, [[14, 18], [14 + Math.cos(a) * r * .7, 18 + Math.sin(a) * r * .7], [14 + Math.cos(a) * (r + 2), 18 + Math.sin(a) * (r + 1)]], [2, 1], i % 3 ? '#7a5a45' : '#a98566'); }
    ell(g, 24, 17, 6, 4.4, ['#f3d9b6', '#e3c094', '#c79d6d']); R(g, 29, 16, 2, 2, INK);
    if (f) R(g, 24, 15, 3, 1, INK); else R(g, 25, 14, 2, 2, INK);
    ell(g, 23, 19, 1.4, 1, '#f5b0a0'); R(g, 10, 21, 4, 2, '#c79d6d'); R(g, 20, 21, 4, 2, '#c79d6d');
  });
  const carrot = () => stamp('carrot', 9, 16, g => { [[4, 3], [2, 1], [6, 1]].forEach(([x, y]) => R(g, x, y, 1, 4, '#6fb567')); for (let i = 0; i < 9; i++) R(g, 2 + i * .28, 5 + i, 5 - i * .55, 1, i % 3 === 2 ? '#d9702c' : '#f08c3e'); });
  const ant = (load, f) => stamp('ant' + load + f, 16, 11, g => {
    ell(g, 3.5, 7, 2.6, 2, ['#8a4b38', '#6d3627', '#52261b']); ell(g, 7.5, 7, 1.6, 1.4, '#6d3627'); ell(g, 11, 6.5, 2.2, 1.9, ['#8a4b38', '#6d3627', '#52261b']); R(g, 12, 6, 1, 1, '#fff');
    [4, 7, 10].forEach((x, i) => R(g, x + (f + i) % 2, 9, 1, 2, '#3b1a12')); R(g, 13, 4, 1, 1, '#3b1a12'); R(g, 14, 3, 1, 1, '#3b1a12');
    if (load === 1) ell(g, 7, 3, 3.4, 2.2, ['#fff0c8', '#f2d28e', '#d2a75a']);
    if (load === 2) { ell(g, 7, 2.6, 4.6, 1.8, ['#b9e29a', '#86c06b', '#5f9c4b']); R(g, 3, 2, 8, 1, '#5f9c4b'); }
  }, null);
  const worm = f => stamp('worm' + f, 28, 12, g => { for (let i = 0; i < 24; i++) { const y = 6 + Math.sin(i / 3.4 + f * 1.4) * 2.6; R(g, 2 + i, y - 1.5, 1, 4, i % 4 === 3 ? '#cf7f80' : '#eda3a0'); R(g, 2 + i, y - 1.5, 1, 1, '#ffc9c2'); } R(g, 24, 6 + Math.sin(23 / 3.4 + f * 1.4) * 2.6 - .5, 1, 1, INK); });

  // 거꾸로 매달린 박쥐 (22×20)
  const bat = f => stamp('bat' + f, 24, 22, g => {
    const c = ['#8f7fa8', '#6d5e88', '#51456a'];
    if (f) { [[5, 9], [18, 9]].forEach(([x, y]) => ell(g, x, y, 4.6, 5.6, ['#7a6a94', '#5d4f77', '#463b5c'])); } else { ell(g, 7.5, 10, 3.6, 7, ['#7a6a94', '#5d4f77', '#463b5c']); ell(g, 15.5, 10, 3.6, 7, ['#7a6a94', '#5d4f77', '#463b5c']); }
    ell(g, 11.5, 8, 4, 6, c); ell(g, 11.5, 15, 4.6, 4, c); R(g, 9, 0, 1, 3, c[2]); R(g, 13, 0, 1, 3, c[2]); R(g, 7, 17, 2, 3, c[1]); R(g, 14, 17, 2, 3, c[1]);
    R(g, 9, 15, 2, f ? 1 : 2, f ? '#1c1210' : '#ffe58a'); R(g, 13, 15, 2, f ? 1 : 2, f ? '#1c1210' : '#ffe58a'); R(g, 11, 13, 2, 1, '#fff');
  }, '#1b1626');
  // 온천에 들어앉은 카피바라 (40×26) — 머리에 귤
  const capy = f => stamp('capy' + f, 42, 30, g => {
    const c = ['#c79a6a', '#a97a4d', '#875d38'];
    ell(g, 25, 22, 14, 8, c); ell(g, 12, 16, 9.6, 7, c); ell(g, 5, 18, 4, 4.4, ['#b98a5c', '#94683f', '#755030']); ell(g, 18, 9, 2, 2, c); R(g, 2, 17, 2, 2, INK);
    if (f) R(g, 9, 14, 4, 1, INK); else { R(g, 10, 13, 2, 2, INK); } ell(g, 11, 18, 1.8, 1.2, '#e0a07e');
    ell(g, 13, 5.5, 3.6, 3.2, ['#ffc06a', '#f39a2e', '#cf7617']); R(g, 13, 1, 2, 2, '#6fb567');
  });

  // ---------- 물건 ----------
  const jar = (c, w = 11, h = 15) => stamp('jar' + c + w, w + 2, h + 2, g => { R(g, 2, 4, w - 2, h - 4, c); R(g, 1, 6, w, h - 8, c); R(g, 2, 6, 2, h - 9, 'rgba(255,255,255,.55)'); R(g, w - 2, 6, 2, h - 8, 'rgba(0,0,0,.16)'); R(g, 1, 1, w, 3, '#f3e2c6'); R(g, 1, 3, w, 1, '#c79d6d'); R(g, 3, 9, w - 4, 3, '#fff6e4'); });
  // 장독 — 배가 부른 항아리에 뚜껑
  const onggi = (w, h) => stamp('onggi' + w, w + 2, h + 2, g => {
    const m = w / 2 + 1;
    for (let y = 5; y < h; y++) { const t = (y - 5) / (h - 5), r = w / 2 * (.62 + .38 * Math.sin(Math.PI * Math.min(1, t * .9 + .12))); for (let x = -r; x < r; x++) R(g, m + x, y, 1, 1, x < -r * .5 ? '#a5694a' : x < r * .35 ? '#83492f' : '#613321'); }
    R(g, m - w * .3, 9, 2, h * .35, '#d29a78'); R(g, m - w * .4, h * .55, w * .8, 1, '#5a2e1d');
    ell(g, m, 4, w * .42, 2.6, ['#b27753', '#8b5136', '#663724']); R(g, m - 2, 0, 4, 2, '#8b5136');
  });
  const sack = () => stamp('sack', 24, 24, g => { ell(g, 11.5, 15, 9.5, 8, ['#e9d3a6', '#d4b880', '#b0925a']); R(g, 8, 5, 7, 4, '#d4b880'); R(g, 7, 8, 9, 2, '#a0522d'); R(g, 9, 2, 2, 4, '#e9d3a6'); R(g, 13, 3, 2, 3, '#b0925a'); R(g, 9, 14, 5, 4, '#b0925a'); });
  const crate = () => stamp('crate', 26, 22, g => { R(g, 1, 4, 24, 17, '#a97b4f'); for (let i = 0; i < 4; i++) { R(g, 1, 4 + i * 4.4, 24, 1, '#7d5735'); R(g, 1, 5 + i * 4.4, 24, 1, '#c79b6d'); } R(g, 1, 4, 3, 17, '#8a5f3a'); R(g, 22, 4, 3, 17, '#8a5f3a'); [4, 9, 14, 19].forEach((x, i) => ell(g, x + 1.5, 3, 3, 2.6, i % 2 ? ['#ff9d8f', '#e2574c', '#b53c35'] : ['#ffcf7a', '#f0a53a', '#c97f24'])); });
  const lantern = f => stamp('lantern' + f, 12, 18, g => { R(g, 5, 0, 2, 3, '#5a5048'); R(g, 2, 3, 8, 2, '#6f655c'); R(g, 2, 5, 8, 9, f ? '#ffd66b' : '#ffe08a'); R(g, 4, 7, 4, 6, f ? '#fff0b8' : '#fffbe2'); R(g, 2, 14, 8, 2, '#6f655c'); R(g, 5, 5, 1, 9, '#5a5048'); });
  const chest = () => stamp('chest', 36, 28, g => { ell(g, 17.5, 11, 15, 8, ['#b97a45', '#935a30', '#724322']); R(g, 2, 12, 31, 14, '#935a30'); R(g, 2, 12, 31, 2, '#5d371c'); [[2, 3], [30, 3], [15, 5]].forEach(([x, w]) => R(g, x, 6, w, 20, '#f0b93e')); for (let i = 0; i < 16; i++) ell(g, 5 + rnd(i, 1) * 25, 9 + rnd(i, 2) * 3, 2, 1.4, ['#fff3b0', '#ffd24f', '#d79a24']); R(g, 15, 14, 5, 5, '#d79a24'); R(g, 17, 15, 1, 3, INK); });
  // 수정 덩어리 — 색 셋 가운데 하나
  const GEM = { pink: ['#ffe3f1', '#ff9fc8', '#d868a0', '#a2447a'], sky: ['#e8fbff', '#93dcf2', '#4fa9d2', '#2f7aa8'], violet: ['#f0e6ff', '#bfa0f0', '#8d6bcb', '#61479a'] };
  const crystal = (hue, big) => stamp('gem' + hue + big, 40, 40, g => {
    const c = GEM[hue];
    (big ? [[-12, 16, 5, -.35], [12, 18, 5, .32], [-4, 30, 7, -.08], [6, 24, 6, .14]] : [[-8, 12, 4, -.4], [7, 14, 4, .36], [0, 20, 6, 0]]).forEach(([dx, h, w, lean]) => {
      for (let y = 0; y < h; y++) { const tip = Math.min(1, (h - y) / (w * 1.1)), r = w / 2 * tip, x = 20 + dx + lean * y; R(g, x - r, 38 - y, r, 1, y > h - w * 1.1 ? c[0] : c[1]); R(g, x, 38 - y, r * .5, 1, c[2]); R(g, x + r * .5, 38 - y, r * .6, 1, c[3]); }
    });
  });
  const shroom = (c, f) => stamp('shroom' + c + f, 18, 18, g => { R(g, 7, 9, 4, 8, '#e9f3e6'); R(g, 10, 9, 1, 8, '#b9cfc2'); ell(g, 9, 8, 7.4, 6, c === 'sky' ? [f ? '#eaffff' : '#c8fbff', '#6fe0e8', '#3aa7bd'] : [f ? '#fff0ff' : '#ffd6f4', '#f08fd6', '#b85aa6']); R(g, 1, 9, 6, 6, 'rgba(0,0,0,0)'); [[5, 6], [11, 5], [8, 9]].forEach(([x, y]) => R(g, x, y, 2, 2, '#fff')); });
  const ammonite = () => stamp('ammonite', 24, 24, g => { ell(g, 12, 12, 10, 10, ['#e6d3ac', '#cdb486', '#a88d60']); for (let a = 0; a < 20; a += .12) { const r = 9.4 - a * .46; R(g, 12 + Math.cos(a) * r, 12 + Math.sin(a) * r, 1, 1, '#83683f'); } for (let i = 0; i < 14; i++) { const a = i * .45; curve(g, [[12 + Math.cos(a) * 9, 12 + Math.sin(a) * 9], [12 + Math.cos(a) * 7.6, 12 + Math.sin(a) * 7.6], [12 + Math.cos(a) * 6.8, 12 + Math.sin(a) * 6.8]], [1, 1], '#a88d60'); } }, '#54402a');
  // 목 긴 공룡 뼈 (150×62) — 일곱 부위. 아직 못 찾은 부위(have 에 없는 번호)는 흙에 눌린 자국으로만 보인다.
  // f 가 1 이면 고개와 꼬리를 조금 든다(다 맞춘 뒤 까딱까딱)
  const PARTS = ['머리뼈', '목뼈', '등뼈', '갈비뼈', '꼬리뼈', '앞다리뼈', '뒷다리뼈'];
  const dino = (have, f) => stamp('dino' + have.slice().sort().join('') + '_' + f, 150, 64, g => {
    const up = f ? 1 : 0;
    const one = (k, B, D, hole) => {
      const bone = (p, w) => { curve(g, p.map(q => [q[0], q[1] + 1]), w, D); curve(g, p, w, B); };
      // 등줄기 토막 — 굽은 뼈 위에 돌기를 띄엄띄엄 세운다
      const spine = (p, w, n) => { bone(p, w); for (let i = 0; i < n; i++) { const t = (i + .5) / n, v = 1 - t; R(g, v * v * p[0][0] + 2 * v * t * p[1][0] + t * t * p[2][0], v * v * p[0][1] + 2 * v * t * p[1][1] + t * t * p[2][1] - 4, 1, 2, D); } };
      const legs = list => list.forEach(([a, b, c, d, e, h]) => { bone([[a, b], [(a + c) / 2, (b + d) / 2], [c, d]], [4, 3]); bone([[c, d], [(c + e) / 2, (d + h) / 2], [e, h]], [3, 3]); R(g, e - 3, h, 8, 3, B); R(g, e - 3, h + 2, 8, 1, D); });
      if (k === 0) { ell(g, 13, 12 - up, 9, 6.4, [B, B, D]); R(g, 2, 14 - up, 13, 3, B); R(g, 3, 19 - up, 13, 2, D); ell(g, 13, 10 - up, 2.4, 2.4, hole); R(g, 5, 11 - up, 2, 1, hole); [4, 7, 10, 13].forEach(x => R(g, x, 17 - up, 1, 2, B)); }
      if (k === 1) spine([[20, 13 - up], [36, 14 - up], [48, 28]], [3, 4], 8);
      if (k === 2) spine([[48, 28], [70, 16], [96, 27]], [4, 4], 9);
      if (k === 3) for (let i = 0; i < 9; i++) { const x = 54 + i * 4.4, y = 23 - Math.sin(i / 8 * Math.PI) * 2; bone([[x, y], [x - 4, y + 11], [x + 1, y + 19 - Math.abs(i - 4) * 1.2]], [2, 1]); }
      if (k === 4) spine([[96, 27], [118, 38 - up], [146, 34 - up * 3]], [4, 1], 9);
      if (k === 5) legs([[52, 32, 48, 45, 51, 59], [60, 33, 60, 46, 64, 59]]);
      if (k === 6) legs([[92, 30, 99, 44, 93, 59], [98, 30, 108, 43, 106, 59]]);
    };
    const order = [1, 2, 4, 3, 5, 6, 0];
    order.filter(k => !have.includes(k)).forEach(k => one(k, '#4a382c', '#453327', '#584233'));
    order.filter(k => have.includes(k)).forEach(k => one(k, '#efe4c8', '#c9b58c', '#4a3626'));
  }, '#453327');
  // 흙에 반쯤 묻힌 조각 하나 (22×18)
  const shard = k => stamp('shard' + k, 22, 18, g => {
    const B = '#f4ead0', D = '#c9b58c', H = '#4a3626', V = [B, B, D];
    if (k === 0) { ell(g, 12, 7, 7.6, 5.4, V); R(g, 2, 9, 12, 3, B); R(g, 3, 13, 10, 2, D); ell(g, 13, 6, 2, 2, H); R(g, 5, 8, 2, 1, H); [4, 7, 10].forEach(x => R(g, x, 12, 1, 1, B)); }
    if (k === 1) [[3, 13], [6, 9.5], [9.5, 7], [13.5, 5.6], [17.5, 5]].forEach(([x, y]) => ell(g, x, y, 2.1, 2.1, V));
    if (k === 2) [[3, 9], [7, 7.4], [11, 7], [15, 7.6], [18.6, 9.4]].forEach(([x, y]) => { R(g, x - .5, y - 5, 1, 4, D); ell(g, x, y, 1.9, 1.9, V); });
    if (k === 3) { curve(g, [[3, 4], [11, 2], [19, 5]], [2, 2], B); [4, 8, 12, 16].forEach((x, i) => { curve(g, [[x + 1, 5], [x - 2, 11], [x + 2, 15 - (i % 3)]], [2, 1], D); curve(g, [[x, 4], [x - 3, 10], [x + 1, 15 - (i % 3)]], [2, 1], B); }); }
    if (k === 4) { curve(g, [[2, 5], [9, 14], [20, 11]], [4, 1], D); curve(g, [[2, 4], [9, 13], [20, 10]], [4, 1], B); [[4, 4], [7, 7], [11, 9], [15, 9]].forEach(([x, y]) => R(g, x, y - 1, 1, 2, D)); }
    if (k === 5) { curve(g, [[5, 14], [11, 9], [16, 4]], [3, 3], D); curve(g, [[5, 13], [11, 8], [16, 3]], [3, 3], B); [[4, 12], [6, 15], [15, 2.6], [18, 5]].forEach(([x, y]) => ell(g, x, y, 2, 2, V)); }
    if (k === 6) { curve(g, [[14, 3], [16, 7], [11, 9]], [4, 3], B); curve(g, [[11, 9], [8, 11], [9, 14]], [3, 3], B); curve(g, [[13, 9], [10, 11], [11, 14]], [1, 1], D); R(g, 4, 14, 9, 3, B); R(g, 4, 16, 9, 1, D); ell(g, 14, 3.4, 2.6, 2.4, V); }
  }, '#3a2a1e');
  // 호수에 사는 아기 공룡 — 화석과 짝 (44×44)
  const nessie = f => stamp('nessie' + f, 50, 46, g => {
    const c = ['#a9e0b0', '#74c08a', '#4b9570'];
    curve(g, [[26, 44], [34, 26], [18, 13]], [12, 7], c[1]); curve(g, [[29, 44], [37, 27], [21, 15]], [4, 3], c[2]);
    ell(g, 13, 11, 9.5, 7, c); ell(g, 5, 13, 4, 3.6, c); R(g, 3, 11, 1, 1, INK);
    if (f) R(g, 11, 9, 4, 1, INK); else { R(g, 11, 7, 3, 4, INK); R(g, 11, 7, 1, 2, '#fff'); }
    ell(g, 15, 13, 1.8, 1.2, '#f5b0a0'); R(g, 5, 15, 5, 1, c[2]); R(g, 15, 2, 2, 4, c[2]); R(g, 19, 4, 2, 3, c[2]);
    [[24, 18], [29, 25], [31, 33]].forEach(([x, y]) => ell(g, x + 3, y, 2.4, 2.4, ['#ffe58a', '#f8c63c', '#d79a24']));
  }, '#1d3a3c');

  // ---------- 흙 ----------
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  // 굴·방 — 어두운 속, 아래쪽에 짚 바닥, 둘레에 흙 턱
  function burrow(g, cx, cy, rx, ry, floor = '#b98d52'){
    for (let y = -ry - 2; y <= ry + 2; y++) for (let x = -rx - 2; x <= rx + 2; x++) {
      const wob = (rnd(Math.round((cx + x) / 5), Math.round((cy + y) / 5)) - .5) * .1, d = Math.pow(Math.abs(x) / rx, 2.6) + Math.pow(Math.abs(y) / ry, 2.6) + wob;
      if (d < .93) R(g, cx + x, cy + y, 1, 1, y > ry * .62 ? (rnd(cx + x, cy + y) > .3 ? floor : '#8f6a3a') : y > ry * .54 ? '#6e4e2c' : d > .74 ? '#3a2518' : '#442d1e');
      else if (d < 1.06) R(g, cx + x, cy + y, 1, 1, y > 0 ? '#a87a52' : '#24160e');
    }
  }
  // 굴 — 토막을 여러 개 주면 테두리를 다 긋고 나서 속을 채운다(그래야 이음매에 금이 안 간다)
  function tunnel(g, w, ...parts){ [[w + 3, '#24160e', 0], [w + 1, '#9a6d48', 1], [w, '#3f2a1c', 0]].forEach(([t, c, dy]) => parts.forEach(p => curve(g, p.map(q => [q[0], q[1] + dy]), [t, t], c))); }
  // 불빛 — 계단지게 번진다
  function glow(g, cx, cy, r, rgb, a = .1){ for (let i = 5; i > 0; i--) { g.fillStyle = 'rgba(' + rgb + ',' + a + ')'; const q = r * i / 5; for (let y = -q; y < q; y += 2) { const w = Math.round(Math.sqrt(q * q - y * y) / 2) * 2; g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2, 2); } } }
  function root(g, x, y, len, k){
    const lean = (rnd(k, 5) - .5) * len * .8, c = rnd(k, 6) > .5 ? '#c6a37c' : '#a98360';
    curve(g, [[x, y], [x + lean * .2, y + len * .6], [x + lean, y + len]], [3, 1], c);
    for (let i = 1; i < 4; i++) { const t = i / 4, bx = x + lean * t * t, by = y + len * t, s = (i + k) % 2 ? 1 : -1; curve(g, [[bx, by], [bx + s * len * .16, by + 2], [bx + s * len * .3, by + len * .18]], [1.6, 1], c); }
  }

  // 길게 이어지는 구간 옆에 하나씩 놓는 작은 굴
  const POCKETS = [
    (g, x, y) => { burrow(g, x, y, 34, 22, '#5b4a52'); creature(bat, x - 25, y - 21); creature(bat, x + 1, y - 21); },
    (g, x, y) => {                                                                     // 카피바라 온천
      burrow(g, x, y, 38, 24, '#6b5a55'); creature(capy, x - 21, y - 15);
      ell(g, x, y + 15, 28, 6, ['#a8e4ea', '#74c7d6', '#4fa3b8']); for (let i = 0; i < 9; i++) ell(g, x - 28 + i * 7, y + 17 + (i % 2) * 2, 4, 2.6, ['#a99db0', '#857a90', '#625a6e']);
      live(x - 26, y - 22, 52, 9, (q, f) => [-20, -2, 18].forEach((dx, i) => { const u = (f + i) % 2; R(q, x + dx + u, y - 16 - u * 2, 3, 1, 'rgba(255,255,255,.5)'); R(q, x + dx + 1 + u, y - 19 - u, 2, 1, 'rgba(255,255,255,.32)'); }));
    },
    (g, x, y) => { glow(g, x, y, 44, '191,160,240', .05); put(g, crystal('violet', true), x - 30, y - 22); put(g, crystal('pink', false), x - 4, y - 14); put(g, crystal('sky', false), x - 14, y + 12); },
    (g, x, y) => { burrow(g, x, y, 32, 19, '#4c5a50'); glow(g, x, y + 2, 30, '111,224,232', .05); [['sky', -22, -4], ['pink', -7, -9], ['sky', 7, -3]].forEach(([c, dx, dy], i) => live(x + dx, y + dy, 18, 18, (q, f) => put(q, shroom(c, (f + i) % 2), x + dx, y + dy))); },
    (g, x, y) => { put(g, onggi(28, 36), x - 26, y - 20); put(g, onggi(22, 28), x + 6, y - 8); put(g, ammonite(), x - 6, y + 22); for (let i = 0; i < 10; i++) ell(g, x - 26 + rnd(i, 61) * 54, y + 20 + rnd(i, 62) * 6, 2, 1.3, ['#fff3b0', '#ffd24f', '#d79a24']); },
  ];

  // ---------- 화석 찾기 ----------
  // 공룡 뼈 일곱 조각이 땅속 곳곳에 묻혀 있고, 주울 때마다 화석 자리의 뼈대가 하나씩 맞춰진다. 이 기기에만 적는다.
  // round: 몇 번째 판인지 — 다시 파묻으면 조각들이 자리를 바꾼다
  const KEEP = 'sy.bones', sign = document.getElementById('digSign'), spots = document.getElementById('digSpots');
  let bones = { round: 0, got: [] };
  try { const b = JSON.parse(localStorage.getItem(KEEP)); if (b && Array.isArray(b.got)) bones = { round: b.round | 0, got: b.got.filter(k => k >= 0 && k < PARTS.length) }; } catch (e) { /* 저장이 막힌 브라우저 — 이 자리에서만 센다 */ }
  const keep = () => { try { localStorage.setItem(KEEP, JSON.stringify(bones)); } catch (e) { /* 위와 같다 */ } };
  function tellDig(){
    if (!sign) return;
    const n = bones.got.length, all = n === PARTS.length;
    sign.innerHTML = all ? '<b>공룡 뼈를 다 맞췄어요!</b> <button type="button">다시 파묻기</button>' : '<b>공룡 뼈 ' + n + '/' + PARTS.length + '</b> ' + (n ? '남은 조각도 땅속에 묻혀 있어요' : '땅속 곳곳에 묻힌 조각을 찾아 주세요');
    if (all) sign.querySelector('button').addEventListener('click', () => { bones = { round: bones.round + 1, got: [] }; keep(); if (typeof sfx === 'function') sfx('brush'); paint(); });
  }
  function bury(g, at){
    if (!spots || !sign) return;
    spots.innerHTML = ''; tellDig();
    at.forEach(([x, y], i) => {
      const k = (i * 3 + bones.round) % PARTS.length;
      if (bones.got.includes(k)) return;
      x = Math.round(x); y = Math.round(y);
      const old = document.createElement('canvas'); old.width = 34; old.height = 26; old.getContext('2d').drawImage(base, x - 17, y - 13, 34, 26, 0, 0, 34, 26);
      ell(g, x, y + 3, 14, 7, i === 6 ? ['#2a5a7c', '#1f4a6b', '#16324e'] : ['rgba(30,18,10,.34)', 'rgba(30,18,10,.34)', 'rgba(30,18,10,.34)']);
      put(g, shard(k), x - 11, y - 9);
      [[-9, 7], [-4, 8], [2, 8], [8, 7]].forEach(([dx, dy], n) => ell(g, x + dx, y + dy, 3, 1.8, i === 6 ? ['#4f7f9d', '#356383', '#234a66'] : n % 2 ? ['#a5775a', '#86583f', '#63402c'] : ['#8f6649', '#744c35', '#563627']));
      const glint = { x: x + 5, y: y - 13, w: 7, h: 7, draw: (q, f) => { if (f && !still) return; R(q, x + 8, y - 13, 1, 7, '#fff8dc'); R(q, x + 5, y - 10, 7, 1, '#fff8dc'); R(q, x + 7, y - 11, 3, 3, '#ffffff'); } };
      alive.push(glint);
      const b = document.createElement('button');
      b.type = 'button'; b.setAttribute('aria-label', '묻혀 있는 뼈 조각 줍기');
      b.style.left = x * S + 'px'; b.style.top = y * S + 'px';
      b.addEventListener('click', () => {
        bones.got.push(k); keep();
        alive = alive.filter(a => a !== glint);
        g.drawImage(old, x - 17, y - 13);
        b.remove(); show(0, true); tellDig(); pop(x, y, k);
      });
      spots.appendChild(b);
    });
  }
  // 주운 자리에 무엇인지 잠깐 띄운다. 마지막 조각이면 뼈대로 가는 길을 같이 준다
  function pop(x, y, k){
    const all = bones.got.length === PARTS.length, p = document.createElement('div');
    p.className = 'dig-pop'; p.setAttribute('role', 'status');
    p.innerHTML = all ? '<b>마지막 조각이에요!</b> <a href="#dig">맞춰진 공룡 보기</a>' : '<b>' + PARTS[k] + '</b>를 찾았어요';
    spots.appendChild(p);
    const half = p.offsetWidth / 2 + 8;
    p.style.left = Math.max(half, Math.min(W * S - half, x * S)) + 'px'; p.style.top = y * S - 26 + 'px';
    if (typeof sfx === 'function') sfx(all ? 'key' : 'secret');
    setTimeout(() => p.remove(), all ? 9000 : 2200);
  }

  // ---------- 한 장 그리기 ----------
  let W = 0, H = 0, base = null, alive = [];
  const live = (x, y, w, h, draw) => alive.push({ x: Math.round(x), y: Math.round(y), w, h, draw });     // 움직이는 것 — 자기 네모만 다시 그린다
  const creature = (make, x, y, flip) => { const c = make(0); live(x, y, c.width, c.height, (g, f) => put(g, make(f), x, y, flip)); };

  function zones(){
    const top = box.getBoundingClientRect().top, q = id => { const e = document.getElementById(id); if (!e || e.hidden || !e.offsetHeight) return null; const r = e.getBoundingClientRect(), p = parseFloat(getComputedStyle(e).paddingTop); return { y0: (r.top - top) / S, in: (r.top - top + p) / S, y1: (r.bottom - top) / S }; };
    const wrap = box.querySelector('#menu .wrap').getBoundingClientRect(), pad = parseFloat(getComputedStyle(box.querySelector('#menu .wrap')).paddingLeft) || 0;
    const secs = ['fresh', 'memory', 'menu', 'draw-cta', 'counts', 'duel', 'growth', 'map', 'quiz', 'guest'].map(id => [id, q(id)]).filter(s => s[1]);
    return { side: Math.max(0, (wrap.left + pad) / S), of: Object.fromEntries(secs), first: secs[0][1], after: secs[secs.findIndex(s => s[0] === 'counts') + 1][1] };
  }

  function paint(){
    const w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    W = Math.ceil(w / S); H = Math.ceil(h / S);
    base = document.createElement('canvas'); base.width = W; base.height = H;
    const g = base.getContext('2d'), Z = zones(), menu = Z.of.menu, cta = Z.of['draw-cta'], room = Z.of.counts, dig = Z.after, last = Z.of.guest;
    const wide = Z.side >= 60, lakeY = H - 46;
    alive = [];

    // 흙 — 층마다 색이 다르고 경계는 물결친다
    const bands = [[0, '#7d5539'], [menu.in + 90, '#6d4831'], [cta.y0 + 10, '#7a4d3a'], [room.y1 - 6, '#8a6a4c'], [room.y1 + 18, '#6f5344'], [room.y1 + 40, '#7f6350'], [dig.in - 14, '#5d4741'], [last.in + 20, '#483b47'], [last.y1 - 60, '#37324a'], [H - 90, '#2a2a40']].map(b => [b[0], hex(b[1])]);
    const im = g.createImageData(W, H), d = im.data;
    for (let x = 0; x < W; x++) {
      const wave = Math.sin(x / 31) * 4 + Math.sin(x / 11 + 2) * 2; let b = 0;
      for (let y = 0; y < H; y++) {
        while (b < bands.length - 1 && y > bands[b + 1][0] + wave) b++;
        const n = rnd(x >> 1, y), clump = rnd(x >> 3, y >> 2), c = bands[b][1];
        let k = n > .965 ? 26 : n < .05 ? -20 : clump > .8 ? 8 : clump < .16 ? -7 : 0;
        if (b && y - bands[b][0] - wave < 2) k = -30;                                   // 층이 바뀌는 자리의 가는 금
        const i = (y * W + x) * 4; d[i] = c[0] + k; d[i + 1] = c[1] + k; d[i + 2] = c[2] + k; d[i + 3] = 255;
      }
    }
    g.putImageData(im, 0, 0);
    // 돌멩이 — 창고와 호수 자리는 비운다
    for (let i = 0; i < W * H / 1500; i++) {
      const x = rnd(i, 11) * W, y = 26 + rnd(i, 12) * (H - 90), r = 1.5 + rnd(i, 13) * 4;
      if (y > room.y0 - 8 && y < room.y1 + 8) continue;
      const deep = y > dig.in; ell(g, x, y, r * 1.4, r, deep ? ['#8d8494', '#6b6276', '#4b4458'] : ['#b9a48e', '#94806c', '#6d5b4a']);
    }

    // 1층 — 잔디 뿌리, 토끼 식구, 두더지
    for (let i = 0; i < W / 26; i++) root(g, 8 + i * 26 + rnd(i, 21) * 16, 6, 14 + rnd(i, 22) * 26, i);
    const hy = Math.min(Z.first.in - 32, 58), hx = wide ? W * .24 : W * .34;
    tunnel(g, 13, [[hx - 62, 4], [hx - 58, hy - 10], [hx - 34, hy]]);
    burrow(g, hx, hy, 46, 25);
    creature(f => rabbit('brown', f), hx - 38, hy - 17); creature(f => rabbit('cream', f), hx + 4, hy - 17, true);
    put(g, carrot(), hx - 6, hy + 3); put(g, carrot(), hx + 1, hy + 4);
    const mx = wide ? W * .77 : W * .82;
    tunnel(g, 24, [[mx, hy + 2], [mx + 30, hy - 12], [W + 10, hy + 4]]); burrow(g, mx, hy + 2, 24, 19, '#7a5a40');
    glow(g, mx - 14, hy - 6, 22, '255,226,140', .07);
    creature(mole, mx - 19, hy - 17);
    for (let i = 0; i < 7; i++) ell(g, mx - 22 + i * 3, hy + 14 - (i % 3), 3, 2, ['#a5775a', '#86583f', '#63402c']);

    // 메뉴 양옆 — 넓은 화면에만 자리가 있다
    if (wide) {
      const sx = Z.side / 2, ry = menu.in + 118;
      // 왼쪽: 철마다 다른 이웃
      tunnel(g, 12, [[hx - 30, hy + 14], [sx + 34, menu.in + 40], [sx, ry - 14]]);
      burrow(g, sx, ry, Math.min(40, sx - 5), 27);
      if (season === 'winter') { creature(bear, sx - 24, ry - 13); live(sx + 8, ry - 24, 22, 14, (q, f) => { R(q, sx + 10 + f * 2, ry - 14 - f * 2, 3, 1, '#fff'); R(q, sx + 11 + f * 2, ry - 13 - f * 2, 1, 1, '#fff'); R(q, sx + 10 + f * 2, ry - 12 - f * 2, 3, 1, '#fff'); R(q, sx + 17, ry - 22, 5, 1, '#fff'); R(q, sx + 20, ry - 21, 1, 1, '#fff'); R(q, sx + 19, ry - 20, 1, 1, '#fff'); R(q, sx + 18, ry - 19, 1, 1, '#fff'); R(q, sx + 17, ry - 18, 5, 1, '#fff'); }); }
      else if (season === 'autumn') { creature(squirrel, sx - 24, ry - 16); for (let i = 0; i < 9; i++) acorn(g, sx + 6 + (i % 4) * 5 + (i > 3 ? 2 : 0) - (i > 6 ? 0 : 0), ry + 10 - Math.floor(i / 4) * 5); }
      else { creature(hedgehog, sx - 18, ry - 5); [[-26, 4], [18, 6], [26, 3]].forEach(([x, y]) => { R(g, sx + x, ry + y, 1, 8, '#6fb567'); ell(g, sx + x + .5, ry + y - 1, 3, 2.4, season === 'spring' ? ['#ffd9e6', '#ff9fc2', '#d9688f'] : ['#fff3b0', '#ffd24f', '#d79a24']); }); }
      // 오른쪽: 사다리 놓은 굴이 창고까지
      const lx = W - sx, y1 = room.in - 10;
      R(g, lx - 13, hy + 10, 26, y1 - hy, '#24160e'); R(g, lx - 11, hy + 10, 22, y1 - hy, '#3f2a1c');
      for (let y = hy + 14; y < y1; y += 9) { R(g, lx - 7, y, 14, 2, '#c79b6d'); R(g, lx - 7, y + 2, 14, 1, '#7d5735'); }
      R(g, lx - 9, hy + 4, 3, y1 - hy + 6, '#a97b4f'); R(g, lx + 6, hy + 4, 3, y1 - hy + 6, '#8a5f3a');
      live(sx - 40, menu.in + 212, 28, 12, (q, f) => put(q, worm(f), sx - 40, menu.in + 212));
    }

    // 2층 — 개미굴. 줄지어 부스러기를 나른다
    const ay = (menu.y1 + cta.in) / 2 + 2, pts = [0, .25, .5, .75, 1].map((t, i) => [t * W, ay + (i % 2 ? 9 : -9)]);
    tunnel(g, 11, ...[0, 1, 2, 3].map(i => [pts[i], [(pts[i][0] + pts[i + 1][0]) / 2, pts[i][1]], pts[i + 1]]));
    [.13, .62].forEach((t, i) => burrow(g, W * t, ay + (i ? 14 : -13), 19, 12, '#d9c39a'));
    for (let i = 0; i < 5; i++) ell(g, W * .13 - 11 + i * 5, ay - 6, 2.2, 1.6, ['#fffdf0', '#f3ead2', '#d8c9a4']);
    for (let i = 0; i < W / 34; i++) {
      const t = (i + .5) / (W / 34), k = Math.min(3, Math.floor(t * 4)), u = t * 4 - k, v = 1 - u, a = pts[k], b = pts[k + 1];
      const x = v * v * a[0] + 2 * v * u * (a[0] + b[0]) / 2 + u * u * b[0], y = (v * v + 2 * v * u) * a[1] + u * u * b[1];
      live(x - 8, y - 6, 16, 11, (q, f) => put(q, ant(i % 3, f), x - 8, y - 6));
    }

    // 3층 — 지하 창고. 널빤지 벽, 들보, 돌바닥
    const cy0 = room.in - 22, cy1 = room.y1 - 4, floor = cy1 - 12;
    for (let x = 0; x < W; x++) { const p = Math.floor(x / 15), t = rnd(p, 77) * 14 - 7, edge = x % 15 === 0; g.fillStyle = edge ? '#4b3120' : 'rgb(' + mix(hex('#6d4a30'), [255, 200, 140], 0).map(v => Math.round(v + t)).join() + ')'; g.fillRect(x, cy0, 1, cy1 - cy0); if (!edge && x % 15 === 1) R(g, x, cy0, 1, cy1 - cy0, 'rgba(255,220,170,.12)'); }
    for (let i = 0; i < W * (cy1 - cy0) / 900; i++) R(g, rnd(i, 31) * W, cy0 + rnd(i, 32) * (cy1 - cy0), 1, 4 + rnd(i, 33) * 10, 'rgba(40,22,10,.22)');
    const beam = (x, y, a, b) => { R(g, x, y, a, b, '#4a301d'); R(g, x, y, a, 1, '#8a5f3a'); R(g, x, y + b - 1, a, 1, '#24160e'); };
    beam(0, cy0 - 4, W, 10);
    const posts = wide ? [Z.side - 14, W - Z.side + 6] : [2, W - 8];
    posts.forEach(x => { R(g, x, cy0 + 6, 7, floor - cy0 - 6, '#5a3b24'); R(g, x, cy0 + 6, 1, floor - cy0 - 6, '#8a5f3a'); R(g, x + 6, cy0 + 6, 1, floor - cy0 - 6, '#2f1d11'); });
    for (let x = 0; x < W; x += 18) for (let j = 0; j < 2; j++) { const o = j * 9; R(g, x + o, floor + j * 7, 17, 6, rnd(x, j) > .5 ? '#7a6e62' : '#6c6157'); R(g, x + o, floor + j * 7, 17, 1, '#978a7c'); }
    R(g, 0, floor - 1, W, 1, '#2f1d11');
    const LAMPS = wide ? [W / 2 - 104, W / 2 + 104] : [15, W - 15];
    LAMPS.forEach(x => { glow(g, x, cy0 + 22, wide ? 58 : 34, '255,206,120', .055); R(g, x - 1, cy0 + 4, 1, 10, '#24160e'); live(x - 6, cy0 + 13, 12, 18, (q, f) => put(q, lantern(f), x - 6, cy0 + 13)); });
    const JAM = ['#d9534f', '#f0a53a', '#8d6bcb', '#7bb661', '#e58ab0', '#c9702c'];
    if (wide) {
      const shelf = (x0, w, y, k) => { let x = x0 + 3; for (let i = 0; x < x0 + w - 13; i++) { const tall = rnd(k, i) > .5, c = jar(JAM[Math.floor(rnd(k + 9, i) * 6)], tall ? 11 : 9, tall ? 15 : 12); put(g, c, x, y - c.height + 1); x += c.width + 1 + Math.floor(rnd(k, i + 40) * 3); } R(g, x0, y, w, 3, '#a97b4f'); R(g, x0, y, w, 1, '#d6ab7c'); R(g, x0, y + 3, w, 1, '#2f1d11'); [x0 + 4, x0 + w - 7].forEach(b => R(g, b, y + 4, 3, 4, '#7d5735')); };
      const w = Z.side - 30;
      [0, 1, 2].forEach(k => { const y = cy0 + 46 + k * 30; if (y < floor - 44) { shelf(8, w, y, k); shelf(W - w - 8, w, y, k + 5); } });
      put(g, onggi(28, 36), 8, floor - 34); put(g, onggi(22, 28), 38, floor - 26); put(g, sack(), W - 34, floor - 20); put(g, crate(), W - 66, floor - 19);
      const kid = (sp, x, flip) => { const c = stamp('kid' + x, sp[0].length, sp.length, q => drawSpriteRaw(q, sp, 0, 0, 1), null); put(g, c, x, floor - sp.length + 4, flip); };
      if (typeof SPRITES !== 'undefined') { kid(SPRITES.sua, Z.side + 2); kid(SPRITES.yona, W - Z.side - 32); }
    } else {
      put(g, onggi(28, 36), 14, floor - 32); put(g, onggi(22, 28), 44, floor - 24); put(g, crate(), W / 2 - 4, floor - 18); put(g, sack(), W - 60, floor - 19); put(g, onggi(22, 28), W - 34, floor - 24);
    }

    // 4층 — 화석. 붓질하다 만 자리처럼 둘레가 조금 어둡다
    const fy = room.y1 + 46, fx = W / 2;
    for (let y = -36; y <= 36; y++) for (let x = -92; x <= 92; x++) { const q = Math.pow(Math.abs(x) / 92, 3) + Math.pow(Math.abs(y) / 36, 3) + (rnd((fx + x) >> 2, (fy + y) >> 2) - .5) * .16; if (q < 1) R(g, fx + x, fy + y, 1, 1, q > .9 ? '#3d2c22' : rnd(fx + x, fy + y) > .93 ? '#6b5240' : '#584233'); }
    live(fx - 75, fy - 32, 150, 64, (q, f) => put(q, dino(bones.got, bones.got.length === PARTS.length ? f : 0), fx - 75, fy - 32));
    if (W > 300) [[.12, -14], [.2, 12], [.82, -16], [.9, 10]].forEach(([t, dy], i) => i % 2 ? put(g, ammonite(), W * t, fy + dy) : leaf(g, W * t, fy + dy));

    // 5층 — 수정과 보물
    const gy = last.in + 60;
    if (wide) {
      const sx = Z.side / 2;
      glow(g, sx, gy + 26, 60, '147,220,242', .05); glow(g, W - sx, gy + 34, 60, '255,159,200', .05);
      put(g, crystal('sky', true), sx - 34, gy); put(g, crystal('violet', false), sx - 4, gy + 4); put(g, crystal('sky', false), sx - 16, gy + 60);
      put(g, crystal('pink', true), W - sx - 4, gy + 8); put(g, crystal('violet', false), W - sx - 34, gy + 12);
      burrow(g, W - sx, gy + 78, 30, 20, '#6d5f78'); put(g, chest(), W - sx - 18, gy + 66);
    }

    // 키 재기·지도·퀴즈가 다 나온 긴 화면에서는 양옆에 작은 굴을 번갈아 놓는다
    if (wide) for (let y = dig.in + 90, k = 0; y < last.in - 40; y += 118, k++) POCKETS[k % POCKETS.length](g, Math.round(k % 2 ? W - Z.side / 2 : Z.side / 2), Math.round(y));

    // 맨 아래 — 땅속 호수. 고드름돌, 빛나는 버섯, 배 탄 상그렐라, 아기 공룡
    const cave = H - 100;
    for (let x = 0; x < W; x++) {
      const drip = 8 + Math.pow(Math.abs(Math.sin(x / 17 + Math.sin(x / 41) * 2)), 6) * 26 + rnd(x >> 2, 5) * 4, y = cave + drip;
      R(g, x, y, 1, H - y, '#191c30'); R(g, x, y - 1, 1, 2, '#4d4a68'); if (rnd(x, 9) > .9) R(g, x, y + 6 + rnd(x, 8) * 30, 1, 1, '#3b4468');
    }
    const WATER = ['#1f4a6b', '#1c4263', '#193a59', '#16324e'];
    for (let y = lakeY; y < H; y++) R(g, 0, y, W, 1, WATER[Math.min(3, Math.floor((y - lakeY) / 12))]);
    R(g, 0, lakeY, W, 1, '#6fc3dc');
    // 양쪽 물가 — 물속으로 갈수록 넓어진다
    const shoreL = Math.round(W * .15), shoreR = Math.round(W * .87);
    const bank = (x, t) => {                       // t: 물가 끝에서 화면 끝까지 0 → 1. 음수면 물속으로 뻗은 자락
      const top = t > 0 ? lakeY + 2 - Math.sqrt(t) * 14 - rnd(x >> 1, 13) * 2 : lakeY - t * 60;
      R(g, x, top, 1, H - top, '#2b2c48');
      if (t > 0) { R(g, x, top, 1, lakeY - top, '#3a3650'); R(g, x, top, 1, 2, '#6b6488'); }
    };
    for (let x = 0; x < shoreL + 36; x++) bank(x, (shoreL - x) / (x < shoreL ? shoreL : 48));
    for (let x = shoreR - 36; x < W; x++) bank(x, (x - shoreR) / (x > shoreR ? W - shoreR : 48));
    const glows = [['sky', .03], ['pink', .1], ['pink', .93]].concat(wide ? [['sky', .97], ['sky', .065]] : []);
    glows.forEach(([c, t], i) => { const x = t * W, y = lakeY - 20 + (i % 2) * 4; glow(g, x + 9, y + 8, 26, c === 'sky' ? '111,224,232' : '240,143,214', .05); live(x, y, 18, 18, (q, f) => put(q, shroom(c, (f + i) % 2), x, y)); });
    const bx = Math.round(W * .36), nx = Math.round(W * .62);
    live(nx, lakeY - 32, 50, 46, (q, f) => { q.save(); q.beginPath(); q.rect(nx - 1, lakeY - 34, 52, 38); q.clip(); put(q, nessie(f), nx, lakeY - 32 + f); q.restore(); R(q, nx + 14, lakeY + 4, 26, 1, '#8fd9ea'); });
    live(bx - 4, lakeY - 26, 52, 36, (q, f) => {
      const y = lakeY - 5 + f;
      if (typeof SPRITES !== 'undefined') drawSpriteRaw(q, SPRITES.chick, bx + 8, y - 12, 1);
      R(q, bx + 32, y - 14, 1, 14, '#a97b4f'); R(q, bx + 30, y - 14, 6, 7, '#ffe08a'); R(q, bx + 31, y - 12, 3, 4, '#fffbe2');
      for (let i = 0; i < 9; i++) R(q, bx + i, y + i, 44 - i * 2, 1, i === 0 ? '#e0b27e' : i < 6 ? '#a97b4f' : '#7d5735');
      R(q, bx + 2, y + 9, 38, 1, '#8fd9ea');
    });
    for (let i = 0; i < W / 26; i++) { const y = lakeY + 6 + rnd(i, 52) * 36, in_ = (y - lakeY) * .8 + 6, n = 6 + rnd(i, 53) * 14, x = shoreL + in_ + rnd(i, 51) * (shoreR - shoreL - in_ * 2 - n); if (y < lakeY + 12 && ((x > bx - 18 && x < bx + 50) || (x > nx - 18 && x < nx + 46))) continue; live(x, y, Math.ceil(n) + 6, 1, (q, f) => R(q, x + (f ? 4 : 0), y, n, 1, i % 3 ? '#2d6488' : '#4f9dbd')); }

    // 뼈 조각을 숨기는 일곱 자리 — 어느 폭에서도 글과 카드가 없는 곳. 차례대로 두더지 옆, 첫 간판 옆, 개미 방, 창고 위 흙, 창고 바닥, 끝 간판 옆, 호수 바닥
    bury(g, [
      [(hx + 46 + mx - 24) / 2, hy - 2], wide ? [W * .3, menu.in + 14] : [18, menu.in + 14], [W * .62, ay + 14],
      [W * .83, (cta.y1 + room.in - 26) / 2], wide ? [W / 2 + 66, floor - 6] : [78, floor - 6], wide ? [W * .69, last.in + 14] : [W - 19, last.in + 14], [W * .5, lakeY + 25],
    ]);

    cv.width = W; cv.height = H; cv.style.width = W * S + 'px'; cv.style.height = H * S + 'px';
    show(0, true);
  }
  function leaf(g, x, y){ curve(g, [[x, y + 18], [x + 8, y + 10], [x + 16, y]], [1, 1], '#c9b58c'); for (let i = 1; i < 7; i++) { const px = x + i * 2.4, py = y + 18 - i * 2.7; curve(g, [[px, py], [px - 3, py - 3], [px - 5, py - 3]], [1, 1], '#d8c69c'); curve(g, [[px, py], [px + 3, py + 1], [px + 6, py + 2]], [1, 1], '#d8c69c'); } }

  // 마을 땅의 맨 아랫줄을 그대로 끌어내려 풀 가장자리를 만든다 — 철·눈·밤이 저절로 맞는다.
  // 색을 읽지 않고(작품 사진이 올라간 캔버스는 브라우저가 읽기를 막는다) 한 줄을 늘여 붙인다.
  function edge(g){
    if (!hero || !hero.width) return;
    const k = hero.width / W;
    for (let x = 0; x < W; x += 2) {
      const n = Math.round(4 + Math.sin(x / 9) * 1.5 + rnd(x >> 1, 3) * 5 + (rnd(x, 4) > .8 ? 3 : 0));
      g.drawImage(hero, x * k, hero.height - 3, 2 * k, 1, x, 0, 2, n + 2);
      R(g, x, n, 2, 2, 'rgba(10,8,14,.45)'); R(g, x, n + 2, 2, 2, 'rgba(30,18,10,.45)');
    }
  }

  function show(f, all){
    const g = cv.getContext('2d');
    if (all) { g.clearRect(0, 0, W, H); g.drawImage(base, 0, 0); edge(g); }
    const top = -box.getBoundingClientRect().top / S - 20, bot = top + innerHeight / S + 40;
    alive.forEach(a => {
      if (!all && (a.y > bot || a.y + a.h < top)) return;
      const x = Math.max(0, a.x - 1), y = a.y - 1, w = Math.min(W - x, a.w + 2), h = Math.min(H - y, a.h + 3);
      if (w <= 0 || h <= 0) return;
      if (!all) g.drawImage(base, x, y, w, h, x, y, w, h);
      a.draw(g, f);
    });
  }

  // 구간은 자료가 오면 뒤늦게 나타난다 — 높이가 바뀔 때마다 다시 그린다
  let timer = 0, size = '';
  const again = () => { clearTimeout(timer); timer = setTimeout(() => { const now = box.clientWidth + 'x' + box.clientHeight; if (now !== size) { size = now; paint(); } }, 140); };
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(box); else window.addEventListener('resize', again);
  size = box.clientWidth + 'x' + box.clientHeight; paint();
  // 첫 화면은 그림과 날씨가 늦게 오니 가장자리 색을 몇 번 더 맞춘다
  [800, 2500, 6000].forEach(ms => setTimeout(() => show(0, true), ms));
  if (still) return;
  let frame = 0, seen = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(es => { seen = es[es.length - 1].isIntersecting; }).observe(box);
  setInterval(() => { if (seen && !document.hidden && base) { frame ^= 1; show(frame, false); } }, 560);
})();
