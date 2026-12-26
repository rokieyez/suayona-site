// games.html 의 페이지 스크립트 — 게임 세 가지를 오락기 세 대로 세워 둔 오락실.
// 오락기마다 화면에서 그 게임이 저절로 돌아간다(시범 화면). 뒤의 벽과 양탄자는 캔버스 한 장이고, 넓은 화면에서는 인형뽑기와 음료수 자판기가 선다.
// 싣는 순서: supabase → pixel → common → 이 파일.

buildChrome('games');

(() => {
  'use strict';
  const S = 2;                                                            // 오락실 도트 한 칸(px). 오락기 화면 속만 한 칸 1px
  const INK = '#2b2230';
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const R = (g, x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const rnd = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function ell(g, cx, cy, rx, ry, tone){                                  // 세 톤 타원 — 왼쪽 위에서 빛이 든다
    const t = Array.isArray(tone) ? tone : [tone, tone, tone];
    for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
      const a = (x + .5 - cx) / rx, b = (y + .5 - cy) / ry;
      if (a * a + b * b > 1) continue;
      const l = -a * .5 - b * .85;
      R(g, x, y, 1, 1, l > .45 ? t[0] : l < -.5 ? t[2] : t[1]);
    }
  }
  const text = (g, s, x, y, c, size, line) => {                           // 도트 글씨 — 12 의 배수로만. line 이 있으면 둘레 한 줄
    g.font = '700 ' + (size || 12) + "px 'Suayona Dot', 'Suayona Sans', sans-serif"; g.textBaseline = 'top';
    if (line) { g.fillStyle = line; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(([dx, dy]) => g.fillText(s, x + dx, y + dy)); }
    g.fillStyle = c; g.fillText(s, x, y);
  };

  // ---------- 오락기 몸통 (132×224칸) ----------
  const HUE = {
    coral: { m: '#ff7f8a', hi: '#ffb1b8', lo: '#d65f6d', dk: '#a5414f' },
    mint:  { m: '#6cc7b3', hi: '#aee6d9', lo: '#48a08d', dk: '#2f7566' },
    lemon: { m: '#ffd979', hi: '#ffeeb8', lo: '#dfae45', dk: '#a97a24' },
  };
  function cabinet(g, hue, f){
    const c = HUE[hue];
    for (let i = 0; i < 6; i++) R(g, 2 + i * 2, 218 + i, 128 - i * 3, 1, 'rgba(12,8,22,' + (.5 - i * .07) + ')');            // 바닥 그림자
    for (let i = 0; i < 12; i++) R(g, 118 + i, 4 + Math.ceil(i / 2), 1, 213 - i, i === 11 ? INK : i > 8 ? c.dk : c.lo);        // 옆판
    R(g, 118, 3, 1, 215, INK); R(g, 3, 30, 116, 189, INK); R(g, 4, 31, 114, 187, c.m); R(g, 4, 31, 2, 187, c.hi); R(g, 115, 31, 3, 187, c.lo);
    for (let i = 0; i < 9; i++) for (let y = 0; y < 72; y++) { const x = 6 + ((i * 24 + y) % 216) - 60; if (x >= 6 && x < 115) R(g, x, 142 + y, Math.min(8, 115 - x), 1, y % 72 < 71 ? c.hi : c.m); }   // 앞판 빗줄무늬
    // 머리 간판 — 불이 들어와 있고 전구가 번갈아 켜진다
    R(g, 0, 0, 121, 33, INK); R(g, 1, 1, 119, 31, c.dk); R(g, 5, 5, 111, 23, '#fff6df'); R(g, 5, 5, 111, 4, '#fffdf4'); R(g, 5, 24, 111, 4, c.hi);
    for (let i = 0; i < 20; i++) { const on = (i + f) % 2; [[3 + i * 6, 2], [3 + i * 6, 29]].forEach(([x, y]) => R(g, x, y, 2, 2, on ? '#fff3b0' : c.lo)); }
    [[2, 10], [2, 18], [117, 10], [117, 18]].forEach(([x, y], i) => R(g, x, y, 2, 2, (i + f) % 2 ? '#fff3b0' : c.lo));
    R(g, 4, 33, 114, 5, c.dk); for (let x = 40; x < 82; x += 4) { R(g, x, 34, 2, 1, INK); R(g, x + 2, 36, 2, 1, INK); }          // 스피커 구멍
    // 화면 테
    R(g, 5, 38, 112, 86, INK); R(g, 6, 39, 110, 84, '#3b3142'); R(g, 6, 39, 110, 1, '#5b4f63'); R(g, 8, 40, 106, 80, '#17121c');
    // 조작판
    R(g, 0, 124, 121, 18, INK); R(g, 1, 125, 119, 4, c.hi); R(g, 1, 129, 119, 12, c.m); R(g, 1, 139, 119, 2, c.lo);
    ell(g, 24, 132, 7, 3.4, ['#5b4f63', '#3b3142', '#2b2230']); R(g, 22, 126, 5, 7, INK); R(g, 23, 126, 3, 6, '#cfc6d6'); R(g, 23, 126, 1, 6, '#ffffff'); ell(g, 24.5, 125, 5.6, 5.4, INK); ell(g, 24.5, 125, 4.6, 4.4, ['#ff9a90', '#e2473f', '#a92b2b']); R(g, 22, 122, 2, 2, '#ffe0dc');
    [['#ffe58a', '#f8c63c', '#c98f1c'], ['#ff9a90', '#e2473f', '#a92b2b'], ['#a9dcf6', '#4fa3da', '#2c6fa3'], ['#b9ecb0', '#5cb85c', '#357a3b']].forEach((t, i) => { const x = 66 + i * 14, y = 134 - (i % 2) * 2; ell(g, x, y + 1, 5, 3.6, INK); ell(g, x, y - (f && i === 1 ? 0 : 1), 4.2, 3, t); });
    // 동전 넣는 곳과 발
    R(g, 38, 199, 46, 15, INK); R(g, 39, 200, 44, 13, '#5b4f63'); R(g, 39, 200, 44, 1, '#8a7d94');
    [45, 65].forEach((x, i) => { R(g, x, 203, 12, 7, '#2b2230'); R(g, x + 5, 204, 2, 5, (i + f) % 2 ? '#ff8a7a' : '#8f3a38'); });
    R(g, 4, 215, 114, 3, c.dk);
  }

  // ---------- 화면 1: 한 번 눌러 뛰기 ----------
  const STAGES = [
    { sky: ['#8fd0f2', '#d4f0fb'], far: '#a5d48f', top: '#7db663', dirt: '#a9805a', ob: [['bush', 3], ['mushroom', 3], ['snail', 3]] },
    { sky: ['#7cc4ec', '#e7f7ff'], far: '#4fa9d2', top: '#f0d9a0', dirt: '#d3b577', ob: [['sandcastle', 3], ['crab', 3], ['starfish', 3]] },
    { sky: ['#f4b978', '#fde9c4'], far: '#d99a5b', top: '#e3b271', dirt: '#bd8748', ob: [['cactus', 2], ['skull', 3], ['tumble', 3]] },
    { sky: ['#141432', '#34346c'], far: '#57518f', top: '#a29ab5', dirt: '#6a648a', ob: [['alien', 2], ['ufo', 3], ['alien', 2]] },
    { sky: ['#b4d8ff', '#fff3e0'], far: '#ffffff', top: '#fffaf0', dirt: '#dccfe8', ob: [['pillar', 2], ['angel', 2], ['harp', 2]] },
  ];
  let best = 0;
  try { best = Math.max(0, parseInt(localStorage.getItem('sy.run.best') || '0', 10) || 0); } catch (e) { /* 저장이 막힌 브라우저 — 기록 없이 */ }
  function playRun(g, t){
    const z = STAGES[Math.floor(t / 5) % STAGES.length], GY = 128, v = 92, gap = 138, px = 40;
    for (let i = 0; i < 8; i++) R(g, 0, i * 16, 208, 16, i < 3 ? z.sky[0] : i < 5 ? mix(z.sky[0], z.sky[1], .5) : z.sky[1]);
    if (z === STAGES[3]) for (let i = 0; i < 40; i++) R(g, rnd(i, 1) * 208, rnd(i, 2) * 100, rnd(i, 3) > .8 ? 2 : 1, 1, '#ffffff');
    else [[30, 26], [150, 40], [240, 18]].forEach(([x, y]) => drawSprite(g, SPRITES.cloudS, Math.round(((x - t * 9) % 260 + 260) % 260 - 40), y, 3));
    for (let x = 0; x < 208; x += 4) { const u = x + t * 22, h = 20 + Math.round(Math.sin(u / 26) * 9 + Math.sin(u / 11) * 4); R(g, x, GY - h, 4, h, z.far); }
    R(g, 0, GY, 208, 28, z.dirt); R(g, 0, GY, 208, 6, z.top);
    for (let i = 0; i < 9; i++) { const x = ((i * 29 - t * v) % 236 + 236) % 236 - 14; R(g, x, GY + 11 + (i % 3) * 5, 7, 2, mix(z.dirt, '#000000', .18)); }
    let jump = 0;
    const k0 = Math.floor(t * v / gap);
    for (let k = k0 - 1; k < k0 + 3; k++) {
      const x = Math.round((k + 1) * gap + rnd(k, 5) * 30 - t * v), o = z.ob[Math.floor(rnd(k, 6) * 3)], sp = SPRITES[o[0]], w = sp[0].length * o[1];
      drawSprite(g, sp, x, GY + 2 - sp.length * o[1], o[1]);
      const d = Math.abs(x + w / 2 - px); if (d < 50) jump = Math.max(jump, 46 * (1 - (d / 50) * (d / 50)));
    }
    const y = Math.round(GY + 3 - 48 - jump - (jump ? 0 : Math.floor(t * 9) % 2));
    if (!jump) R(g, px - 22 - Math.floor(t * 9) % 2 * 3, GY - 3, 5, 3, 'rgba(255,255,255,.7)');
    R(g, px - 10, GY + 2, 20, 2, 'rgba(30,20,20,.3)');
    drawSprite(g, SPRITES.sua, px - 15, y, 1);
    text(g, String(Math.floor(t * 12) % 3000), 8, 7, '#ffffff', 24, INK);
    if (best) text(g, '최고 ' + best, 202 - (String(best).length + 5) * 7, 9, '#fff3b0', 12, INK);
  }
  function mix(a, b, k){ const p = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return 'rgb(' + x.map((v, i) => Math.round(v + (y[i] - v) * k)).join() + ')'; }

  // ---------- 화면 2: 지뢰찾기 — 정말로 한 판씩 푼다 ----------
  const MC = 14, MR = 9, MT = 14, OX = 6, OY = 25;
  const DIGIT = { 1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['##.', '..#', '.#.', '#..', '###'], 3: ['###', '..#', '.##', '..#', '###'], 4: ['#.#', '#.#', '###', '..#', '..#'], 5: ['###', '#..', '###', '..#', '###'] };
  const DCOL = { 1: '#2f6fd0', 2: '#2f8f4a', 3: '#c03a4b', 4: '#6a4fb5', 5: '#a0562c' };
  let field = null, played = 0;
  const near = i => { const x = i % MC, y = (i / MC) | 0, o = []; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if ((a || b) && x + a >= 0 && x + a < MC && y + b >= 0 && y + b < MR) o.push((y + b) * MC + x + a); return o; };
  function newField(){
    const n = MC * MR, first = 4 * MC + 7, safe = new Set(near(first).concat(first)), mine = new Uint8Array(n);
    for (let left = 19; left;) { const i = Math.floor(Math.random() * n); if (!mine[i] && !safe.has(i)) { mine[i] = 1; left--; } }
    played++;
    return { mine, count: Array.from(mine, (_, i) => near(i).reduce((a, j) => a + mine[j], 0)), open: new Uint8Array(n), flag: new Uint8Array(n), cur: first, at: [100, 80], next: 1, end: 0, boom: -1, t0: null, slip: played % 3 === 0 ? 12 + Math.floor(Math.random() * 10) : 999, moves: 0 };
  }
  function stepField(F, t){
    if (F.end) { if (t > F.end) field = newField(); return; }
    if (t < F.next) return;
    F.next = t + .34; F.moves++;
    const n = MC * MR, edge = i => near(i).some(j => F.open[j]), dist = i => Math.hypot(i % MC - F.cur % MC, ((i / MC) | 0) - ((F.cur / MC) | 0));
    const pick = list => list.sort((a, b) => dist(a) - dist(b))[0], all = Array.from({ length: n }, (_, i) => i);
    if (F.moves === 1) { dig(F, F.cur); return; }
    const flags = all.filter(i => F.mine[i] && !F.flag[i] && near(i).filter(j => F.open[j]).length > 2), safe = all.filter(i => !F.mine[i] && !F.open[i] && edge(i));
    if (F.moves > F.slip) { const m = pick(all.filter(i => F.mine[i] && !F.flag[i])); if (m !== undefined) { F.cur = F.boom = m; F.end = t + 2.4; return; } }
    if (flags.length && F.moves % 3 === 0) { F.cur = pick(flags); F.flag[F.cur] = 1; return; }
    if (!safe.length) { all.forEach(i => { if (F.mine[i]) F.flag[i] = 1; }); F.end = t + 2.8; return; }
    F.cur = pick(safe); dig(F, F.cur);
  }
  function dig(F, i){ const st = [i]; while (st.length) { const k = st.pop(); if (F.open[k]) continue; F.open[k] = 1; if (!F.count[k]) near(k).forEach(j => { if (!F.open[j]) st.push(j); }); } }
  function playMine(g, t){
    if (!field) field = newField();
    const F = field; if (F.t0 === null) { F.t0 = t; F.next = t + 1; }
    stepField(F, t);
    R(g, 0, 0, 208, 156, '#5d8a49'); R(g, 0, 0, 208, 21, '#3a2c20'); R(g, 0, 21, 208, 1, '#1f1710');
    for (let y = 0; y < MR; y++) for (let x = 0; x < MC; x++) {
      const i = y * MC + x, X = OX + x * MT, Y = OY + y * MT;
      if (F.open[i]) {
        R(g, X, Y, MT, MT, (x + y) % 2 ? '#d9bd8e' : '#d1b484'); R(g, X, Y, MT, 1, '#a88a5e'); R(g, X, Y, 1, MT, '#a88a5e');
        const d = F.count[i], a = DIGIT[Math.min(5, d)];
        if (d) a.forEach((l, r) => [...l].forEach((ch, c) => { if (ch === '#') R(g, X + 4 + c * 2, Y + 2 + r * 2, 2, 2, DCOL[Math.min(5, d)]); }));
      } else {
        R(g, X, Y, MT, MT, (x + y) % 2 ? '#7db663' : '#74ad5b'); R(g, X, Y, MT, 2, '#a3d389'); R(g, X, Y, 2, MT, '#94c87a'); R(g, X, Y + MT - 2, MT, 2, '#4f8240'); R(g, X + MT - 2, Y, 2, MT, '#5a8f49');
        if (F.flag[i]) { R(g, X + 5, Y + 3, 1, 8, INK); R(g, X + 6, Y + 3, 5, 4, '#e2473f'); R(g, X + 3, Y + 11, 6, 1, INK); }
        if (F.boom >= 0 && F.mine[i] && !F.flag[i]) { if (i === F.boom) R(g, X + 1, Y + 1, MT - 2, MT - 2, '#e2473f'); ell(g, X + 7, Y + 7, 4, 4, ['#6b6072', '#2b2230', '#17121c']); R(g, X + 5, Y + 5, 1, 1, '#ffffff'); }
      }
    }
    const left = F.mine.reduce((a, v) => a + v, 0) - F.flag.reduce((a, v) => a + v, 0);
    drawSprite(g, SPRITES.flag, 7, 5, 1); text(g, String(left), 21, 5, '#fff3dc');
    text(g, Math.min(999, Math.floor((F.end ? F.end - 2.5 : t) - F.t0)) + '초', 172, 5, '#fff3dc');
    const goal = [OX + (F.cur % MC) * MT + 8, OY + ((F.cur / MC) | 0) * MT + 8]; F.at = F.at.map((v, i) => v + (goal[i] - v) * .5);
    const say = F.end ? (F.boom >= 0 ? '펑! 지뢰였어요' : '다 찾았어요!') : '';
    if (say) { R(g, 40, 64, 128, 28, INK); R(g, 42, 66, 124, 24, F.boom >= 0 ? '#ffd8d2' : '#fff6df'); text(g, say, F.boom >= 0 ? 62 : 68, 72, INK); }
    else ['#.......', '##......', '#o#.....', '#oo#....', '#ooo#...', '#oooo#..', '#oo###..', '#o#.....', '##......'].forEach((l, y) => [...l].forEach((ch, x) => { if (ch !== '.') R(g, F.at[0] + x, F.at[1] + y, 1, 1, ch === '#' ? INK : '#ffffff'); }));
  }

  // ---------- 화면 3: 수아연아 모험단 — 턴을 주고받는다 ----------
  const FOES = [['skull', '해골', 6, 1], ['crab', '꽃게', 6, 0], ['alien', '외계인', 6, 3], ['cactus', '선인장', 5, 2], ['ufo', '비행접시', 5, 3]], ROUND = 7.4;
  function playQuest(g, t){
    const n = Math.floor(t / ROUND), u = t - n * ROUND, [key, name, s, area] = FOES[n % FOES.length], sp = SPRITES[key], z = STAGES[area], kid = n % 2 ? 'yona' : 'sua', GY = 134;
    for (let i = 0; i < 9; i++) R(g, 0, i * 16, 208, 16, i < 3 ? z.sky[0] : i < 6 ? mix(z.sky[0], z.sky[1], .5) : z.sky[1]);
    if (area === 3) for (let i = 0; i < 40; i++) R(g, rnd(i, 1) * 208, 26 + rnd(i, 2) * 90, 1, 1, '#ffffff');
    for (let x = 0; x < 208; x += 4) { const h = 26 + Math.round(Math.sin(x / 24 + n) * 10); R(g, x, GY - 14 - h, 4, h + 14, z.far); }
    R(g, 0, GY - 10, 208, 40, z.top); R(g, 0, GY + 8, 208, 20, z.dirt);
    const bump = (a, w) => u > a && u < a + w ? Math.sin((u - a) / w * Math.PI) : 0, hitF = [1.25, 4.35], hitH = 2.75;
    const hp = [100 - (u > hitH ? 18 : 0), Math.max(0, 100 - (u > hitF[0] ? 38 : 0) - (u > hitF[1] ? 62 : 0))];
    const hx = 12 + bump(1, .5) * 54, fw = sp[0].length * s, fx = 192 - fw + Math.max(0, .7 - u) * 130 - bump(2.5, .5) * 54, shake = hitF.some(a => u > a && u < a + .25) ? (Math.floor(t * 25) % 2 ? 3 : -3) : 0, hurt = u > hitH && u < hitH + .3;
    R(g, hx + 8, GY + 1, 46, 4, 'rgba(30,20,20,.25)');
    drawSprite(g, SPRITES[kid], Math.round(hx + (hurt ? Math.floor(t * 25) % 2 * 4 - 2 : 0)), GY + 4 - 96 - (Math.floor(t * 3) % 2), 2);
    const gone = u > 4.7;
    if (!gone || (u < 5.5 && Math.floor(t * 14) % 2)) { R(g, fx + 4, GY + 1, fw - 8, 4, 'rgba(30,20,20,.25)'); drawSprite(g, sp, Math.round(fx + shake), GY + 3 - sp.length * s - (Math.floor(t * 3 + .5) % 2) * 2, s); }
    if (u > 3.7 && u < 4.35) for (let i = 0; i < 3; i++) { const k = (u - 3.7) / .65 - i * .13; if (k > 0) drawSprite(g, SPRITES.star, Math.round(76 + (fx - 70) * k), Math.round(76 - Math.sin(k * Math.PI) * 30 + i * 9), 2); }
    const num = (a, s2, x, c) => { if (u > a && u < a + .8) text(g, s2, x, Math.round(48 - (u - a) * 22), c, 24, INK); };
    num(hitF[0], '12', fx + fw / 2 - 12, '#ffffff'); num(hitF[1], '28', fx + fw / 2 - 12, '#fff3b0'); num(hitH, '7', 38, '#ff9a90');
    // 이름과 체력
    [[6, kid === 'sua' ? '수아' : '연아', hp[0], '#5cb85c'], [112, name, hp[1], '#e2473f']].forEach(([x, nm, v, c]) => { R(g, x, 5, 90, 27, INK); R(g, x + 1, 6, 88, 25, '#fff6df'); text(g, nm, x + 5, 10, INK); R(g, x + 5, 23, 80, 5, INK); R(g, x + 6, 24, 78 * v / 100, 3, c); });
    if (u > 5.5) { R(g, 118, 72, 72, 26, INK); R(g, 120, 74, 68, 22, '#fff6df'); text(g, '이겼다!', 134, 79, INK); drawSprite(g, SPRITES.star, 150, 104 - Math.round(Math.abs(Math.sin(t * 5)) * 8), 2); }
  }

  // ---------- 오락기 세 대 세우기 ----------
  const PLAY = { run: playRun, mine: playMine, quest: playQuest };
  const cabs = $$('.cab').map(el => {
    const body = el.querySelector('.cab-body'), scr = el.querySelector('.cab-screen');
    body.width = 132; body.height = 224; scr.width = 208; scr.height = 156;
    return { el, body: body.getContext('2d'), scr: scr.getContext('2d'), hue: el.dataset.hue, play: PLAY[el.dataset.play], seen: true, f: -1 };
  });
  function drawCab(c, t){
    const f = Math.floor(t * 2) % 2;
    if (f !== c.f) { c.f = f; c.body.clearRect(0, 0, 132, 224); cabinet(c.body, c.hue, f); }
    c.scr.imageSmoothingEnabled = false; c.play(c.scr, t);
    for (let i = 0; i < 5; i++) R(c.scr, 176 + i * 4 - 14, 0, 4, 10 - i * 2, 'rgba(255,255,255,.16)');                           // 유리에 비친 빛
  }

  // ---------- 뒤의 방 ----------
  // 오락기가 놓인 줄마다 벽 한 폭과 양탄자 한 폭 — 폰에서 세 줄로 쌓이면 세 층짜리 오락실이 된다
  const hall = document.getElementById('arcade'), cv = document.getElementById('arcadeCv'), room = cv.getContext('2d');
  let base = null, alive = [];
  const CONF = ['#ff7f8a', '#6cc7b3', '#ffd979', '#8f7fe0'];
  function carpet(g, x0, y0, w, h){
    R(g, x0, y0, w, h, '#2f2b52');
    for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) if (rnd(x, y) > .93) R(g, x, y, 1, 1, '#3a3563');
    for (let cy = 0; cy * 26 < h + 26; cy++) for (let cx = 0; cx * 30 < w + 30; cx++) {
      const k = Math.floor(rnd(cx, cy + 40) * 5), c = CONF[Math.floor(rnd(cx + 9, cy) * 4)], x = x0 + cx * 30 + (cy % 2) * 15 + rnd(cx, cy) * 8, y = y0 + 6 + cy * 26 + rnd(cy, cx) * 8;
      if (y > y0 + h - 9 || x > x0 + w) continue;
      if (k === 0) [0, 1, 2, 3, 4].forEach(i => R(g, x + i * 2, y + (i % 2) * 2, 2, 2, c));
      else if (k === 1) [0, 1, 2, 3].forEach(i => R(g, x + 3 - i, y + i * 2, 1 + i * 2, 2, c));
      else if (k === 2) { R(g, x + 1, y, 4, 1, c); R(g, x + 1, y + 5, 4, 1, c); R(g, x, y + 1, 1, 4, c); R(g, x + 5, y + 1, 1, 4, c); }
      else if (k === 3) { R(g, x + 2, y, 2, 6, c); R(g, x, y + 2, 6, 2, c); }
      else { R(g, x, y, 2, 2, c); R(g, x + 4, y + 3, 2, 2, c); R(g, x - 3, y + 5, 2, 2, c); }
    }
  }
  function wall(g, w, y0, y1, hang){
    R(g, 0, y0, w, y1 - y0, '#574467');
    for (let y = y0; y < y1; y++) for (let x = 0; x < w; x++) { const a = (x + 1000) % 22, b = (y - y0) % 22, d = Math.abs(a - 11) + Math.abs(b - 11); if (d === 5 || d === 0) R(g, x, y, 1, 1, '#66517a'); }
    const wy = y1 - 40;                                                   // 허리 아래는 널판
    R(g, 0, wy, w, 40, '#3f3150'); for (let x = 0; x < w; x += 18) { R(g, x, wy, 1, 40, '#2f243d'); R(g, x + 1, wy, 1, 40, '#4c3c60'); }
    R(g, 0, wy, w, 2, '#ffd979'); R(g, 0, wy + 2, w, 1, '#a97a24'); R(g, 0, y1 - 5, w, 5, '#2b2138');
    // 벽을 가로지르는 꼬마전구 줄
    const at = x => hang + Math.round(Math.sin((x % 96) / 96 * Math.PI) * 13);
    for (let x = 0; x < w; x++) R(g, x, at(x), 1, 1, '#2b2138');
    const list = []; for (let x = 8, i = 0; x < w; x += 16, i++) list.push([x, at(x) + 1, CONF[i % 4]]);
    list.forEach(([x, y, c]) => { R(g, x - 1, y, 2, 1, '#2b2138'); R(g, x - 2, y + 1, 4, 4, c); });
    alive.push({ x: 0, y: hang - 4, w, h: 28, draw: (q, f) => list.forEach(([x, y, c], i) => { if ((i + f) % 3 === 0) { R(q, x - 5, y - 1, 10, 8, 'rgba(255,240,190,.16)'); R(q, x - 2, y + 1, 4, 4, '#fffbe2'); R(q, x - 1, y + 2, 2, 2, c); } }) });
  }
  // 인형뽑기 (86×176) — 집게가 내려가 하나 집어 올렸다가 도로 떨어뜨린다
  function claw(g, x, y){
    for (let i = 0; i < 5; i++) R(g, x + i * 2, y + 173 + i, 88 - i * 3, 1, 'rgba(12,8,22,.4)');
    R(g, x, y, 86, 174, INK); R(g, x + 1, y + 1, 84, 172, '#8f7fe0'); R(g, x + 1, y + 1, 3, 172, '#b7abf5'); R(g, x + 79, y + 1, 6, 172, '#6a5bb8');
    R(g, x + 4, y + 5, 76, 20, INK); R(g, x + 5, y + 6, 74, 18, '#fff6df'); text(g, '인형뽑기', x + 18, y + 9, '#c03a4b');
    R(g, x + 6, y + 29, 72, 84, INK); R(g, x + 7, y + 30, 70, 82, '#bfe6f2'); R(g, x + 7, y + 30, 70, 6, '#8fc4d8'); R(g, x + 7, y + 88, 70, 24, '#ffd9e2');
    R(g, x + 4, y + 118, 76, 12, INK); R(g, x + 5, y + 119, 74, 10, '#ffd979'); ell(g, x + 20, y + 123, 4, 3, ['#ff9a90', '#e2473f', '#a92b2b']); ell(g, x + 60, y + 124, 5, 3, ['#b9ecb0', '#5cb85c', '#357a3b']);
    R(g, x + 12, y + 138, 34, 24, INK); R(g, x + 14, y + 140, 30, 20, '#3f3150'); R(g, x + 56, y + 140, 14, 18, INK); R(g, x + 62, y + 144, 2, 9, '#ffe58a');
    [[9, 97, 'chick'], [26, 99, 'fox'], [43, 96, 'chick'], [57, 98, 'fox'], [17, 86, 'fox'], [35, 86, 'cat'], [50, 85, 'chick']].forEach(([dx, dy, k]) => { if (k !== 'cat') drawSprite(g, SPRITES[k], x + dx, y + dy, 1); else drawSprite(g, SPRITES.cat, x + dx, y + dy + 4, 1); });
    R(g, x + 70, y + 34, 2, 70, 'rgba(255,255,255,.55)'); R(g, x + 66, y + 34, 1, 50, 'rgba(255,255,255,.4)');
    alive.push({ x: x + 7, y: y + 30, w: 62, h: 82, draw: (q, f) => {
      const k = f % 40, cx = k < 12 ? 12 + k * 2.4 : k < 28 ? 40.8 : 40.8 - (k - 28) * 2.4, down = k < 12 ? 0 : k < 19 ? (k - 12) * 5 : k < 26 ? 35 - (k - 19) * 5 : 0, hold = k >= 19 && k < 31, fall = k >= 31 && k < 34 ? (k - 31) * 14 : 0;
      const X = Math.round(x + 7 + cx), Y = y + 36 + down;
      R(q, x + 7, y + 34, 70, 2, '#6b6072'); R(q, X - 4, y + 33, 8, 4, INK); R(q, X, y + 36, 1, Y - y - 36, '#6b6072');
      if (hold || fall) drawSprite(q, SPRITES.chick, X - 9, Y + 6 + fall, 1);
      R(q, X - 3, Y, 7, 3, '#cfc6d6'); const o = hold ? 5 : 7; R(q, X - o, Y + 2, 2, 7, '#8a7d94'); R(q, X + o - 1, Y + 2, 2, 7, '#8a7d94'); R(q, X - o + 1, Y + 8, 2, 2, '#8a7d94'); R(q, X + o - 2, Y + 8, 2, 2, '#8a7d94');
    } });
  }
  // 음료수 자판기 (66×150)
  function soda(g, x, y){
    for (let i = 0; i < 5; i++) R(g, x + i * 2, y + 147 + i, 68 - i * 3, 1, 'rgba(12,8,22,.4)');
    R(g, x, y, 66, 148, INK); R(g, x + 1, y + 1, 64, 146, '#e2574c'); R(g, x + 1, y + 1, 3, 146, '#ff8d80'); R(g, x + 58, y + 1, 7, 146, '#ad3b36');
    R(g, x + 5, y + 6, 50, 17, INK); R(g, x + 6, y + 7, 48, 15, '#fff6df'); text(g, '음료수', x + 13, y + 9, '#22705d');
    R(g, x + 5, y + 27, 50, 74, INK); R(g, x + 6, y + 28, 48, 72, '#eaf6ff');
    const CAN = ['#ff7f8a', '#6cc7b3', '#ffd979', '#8f7fe0', '#4fa3da', '#f0913a'];
    [0, 1, 2].forEach(r => { [0, 1, 2, 3, 4].forEach(i => { const c = CAN[(r * 2 + i) % 6], X = x + 9 + i * 9, Y = y + 32 + r * 23; R(g, X, Y, 6, 12, INK); R(g, X + 1, Y + 1, 4, 10, c); R(g, X + 1, Y + 1, 1, 10, '#ffffff'); R(g, X + 1, Y + 5, 4, 3, '#fffaf0'); R(g, X + 1, Y + 14, 4, 2, i === 3 && r === 1 ? '#e2473f' : '#5cb85c'); }); R(g, x + 6, y + 49 + r * 23, 48, 1, '#b9cfdc'); });
    R(g, x + 9, y + 120, 42, 17, INK); R(g, x + 11, y + 122, 38, 13, '#3a1f22'); R(g, x + 42, y + 106, 10, 9, INK); R(g, x + 46, y + 108, 2, 5, '#ffe58a');
    alive.push({ x: x + 6, y: y + 28, w: 48, h: 72, draw: (q, f) => { if (f % 14 < 7) R(q, x + 6, y + 28, 48, 72, 'rgba(255,255,255,.12)'); } });
  }
  function paintRoom(){
    const box = hall.getBoundingClientRect(), W = Math.ceil(box.width / S), H = Math.ceil(box.height / S);
    if (!W || !H) return;
    base = document.createElement('canvas'); base.width = W; base.height = H; alive = [];
    const g = base.getContext('2d'); g.imageSmoothingEnabled = false;
    const rows = [];                                                      // 오락기가 선 줄마다 발 높이
    cabs.forEach(c => { const r = c.el.getBoundingClientRect(), y = Math.round((r.bottom - box.top) / S); const k = rows.find(q => Math.abs(q.y - y) < 20); (k || (rows.push({ y, at: [] }), rows[rows.length - 1])).at.push({ x: (r.left - box.left) / S, hue: c.hue }); });
    rows.forEach((row, i) => {
      const top = i ? rows[i - 1].y + 26 : 0, floor = row.y - 14, end = i < rows.length - 1 ? row.y + 20 : H;
      wall(g, W, top, floor, i ? top + 13 : 34);                            // 첫 줄은 위에 붙은 머리줄(60px) 아래로
      carpet(g, 0, floor, W, end - floor); R(g, 0, floor, W, 2, 'rgba(12,8,22,.45)'); R(g, 0, floor + 2, W, 3, 'rgba(12,8,22,.2)');
      if (end < H) { R(g, 0, end, W, 6, '#221a2e'); R(g, 0, end, W, 1, '#6a5480'); }                                            // 층 사이 바닥판
      row.at.forEach(({ x, hue }) => { const c = HUE[hue].hi, n = parseInt(c.slice(1), 16), rgb = [n >> 16, n >> 8 & 255, n & 255].join(); for (let k = 5; k; k--) { const rx = 15 * k, ry = 4 * k; g.fillStyle = 'rgba(' + rgb + ',.045)'; for (let y = -ry; y < ry; y++) { const hw = Math.round(rx * Math.sqrt(1 - y * y / ry / ry)); g.fillRect(Math.round(x + 60 - hw), floor + 14 + y, hw * 2, 1); } } });   // 화면 빛이 바닥에
    });
    const last = rows[rows.length - 1], L = Math.min(...last.at.map(a => a.x)), side = L;
    if (rows.length === 1 && side >= 98) { claw(g, Math.round((side - 86) / 2), last.y - 176); soda(g, Math.round(W - side + 4 + (side - 66) / 2), last.y - 150); }
    cv.width = W; cv.height = H; cv.style.width = W * S + 'px'; cv.style.height = H * S + 'px';
    room.imageSmoothingEnabled = false; showRoom(0, true);
  }
  function showRoom(f, all){
    if (!base) return;
    if (all) room.drawImage(base, 0, 0);
    alive.forEach(a => { if (!all) room.drawImage(base, a.x, a.y, a.w, a.h, a.x, a.y, a.w, a.h); room.save(); room.beginPath(); room.rect(a.x, a.y, a.w, a.h); room.clip(); a.draw(room, f); room.restore(); });
  }

  let timer = 0;
  const again = () => { clearTimeout(timer); timer = setTimeout(paintRoom, 90); };
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(hall); else window.addEventListener('resize', again);
  const START = 2.2, all = t => cabs.forEach(c => drawCab(c, t));         // 첫 장면이 비어 있지 않게 조금 지난 데서 시작
  all(START); paintRoom();
  if (document.fonts && document.fonts.load) document.fonts.load("700 12px 'Suayona Dot'", '인형뽑기음료수').then(() => { all(START); paintRoom(); }, () => {});
  if (still) return;
  if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => es.forEach(e => { cabs.find(c => c.el === e.target).seen = e.isIntersecting; })); cabs.forEach(c => io.observe(c.el)); }
  const t0 = performance.now() - START * 1000; let tick = 0;
  setInterval(() => {
    if (document.hidden) return;
    const t = (performance.now() - t0) / 1000;
    cabs.forEach(c => { if (c.seen) drawCab(c, t); });
    if (++tick % 3 === 0) showRoom(tick / 3, false);
  }, 70);
})();

initReveal();
