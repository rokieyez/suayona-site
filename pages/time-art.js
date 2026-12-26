// 시간표(time.html)의 도트 그림 — 코르크판 무늬, 압정, 빨간 체크, 자물쇠, 벽시계.
// 글자 하나가 도트 한 칸이고 '.' 은 빈 칸이다. SVG 로 구워 CSS 변수(--cork·--tack·--check·--lock)로 넣는다.
// 크기는 time.html 의 꾸밈 규칙이 정한다. 칸 수의 배수로 놓아야 도트가 안 뭉개진다.
const TIME_INK = '#2f2a24';

(() => {
  // 가로로 이어진 같은 색은 한 줄로 묶는다
  const bake = (rows, pal) => {
    const by = {};
    rows.forEach((row, y) => {
      for (let x = 0, n; x < row.length; x += n) {
        for (n = 1; row[x + n] === row[x]; n++);
        if (pal[row[x]]) (by[row[x]] = by[row[x]] || []).push('M' + x + ' ' + y + 'h' + n + 'v1h-' + n + 'z');
      }
    });
    return 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + rows[0].length + ' ' + rows.length +
      '" preserveAspectRatio="none" shape-rendering="crispEdges">' +
      Object.entries(by).map(([c, d]) => '<path fill="' + pal[c] + '" d="' + d.join('') + '"/>').join('') + '</svg>') + '")';
  };

  // 코르크 알갱이 — 48×48 한 장을 이어 붙인다. 씨앗을 박아 둔 난수라 언제 열어도 같은 무늬다.
  const N = 48;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const grain = Array.from({ length: N }, () => Array(N).fill('.'));
  for (let i = 0; i < 105; i++) {
    const x = Math.floor(rnd() * N), y = Math.floor(rnd() * N), c = 'ddDll'[Math.floor(rnd() * 5)];
    grain[y][x] = c;
    if (rnd() > .5) grain[y][(x + 1) % N] = c;
    if (rnd() > .8) grain[(y + 1) % N][x] = c;
  }

  const vars = {
    cork: bake(grain.map(r => r.join('')), { d: '#cfa26c', D: '#c4935c', l: '#e6c394' }),
    // 압정
    tack: bake([
      '..kkk..',
      '.krrrk.',
      'krwrrrk',
      'krrrrRk',
      'krrrRRk',
      '.kRRRk.',
      '..kkk..',
    ], { k: TIME_INK, r: '#ff7f8a', R: '#d95a68', w: '#fffdf7' }),
    // 끝난 일정에 치는 빨간 색연필 체크
    check: bake([
      '......r',
      '.....rr',
      'r...rr.',
      'rr.rr..',
      '.rrr...',
      '..r....',
    ], { r: '#d8433b' }),
    // 로그인 전 안내장의 자물쇠
    lock: bake([
      '....kkkkkkk....',
      '...kgggggggk...',
      '..kggkkkkkggk..',
      '..kgk.....kgk..',
      '..kgk.....kgk..',
      '..kgk.....kgk..',
      'kkkkkkkkkkkkkkk',
      'kyyyyyyyyyyyyyk',
      'kywyyyyyyyyyyyk',
      'kyyyyykkkyyyyyk',
      'kyyyyykkkyyyyYk',
      'kyyyyyykyyyyyYk',
      'kyyyyyykyyyyyYk',
      'kyyyyyyyyyyyYYk',
      'kyyyyyyyyyyYYYk',
      'kYYYYYYYYYYYYYk',
      'kkkkkkkkkkkkkkk',
    ], { k: TIME_INK, g: '#b9b9b0', y: '#ffd24f', Y: '#e5a92c', w: '#fff3c4' }),
  };

  const css = document.createElement('style');
  css.textContent = ':root{' + Object.entries(vars).map(([k, v]) => '--' + k + ':' + v).join(';') + '}';
  document.head.appendChild(css);
})();

// ---------- 벽시계 ----------
// 51×51 칸에 도트로 그린다. 놓는 크기도 51의 배수(153·102px)다.
const CLOCK_DIGITS = {
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['##.', '..#', '.#.', '#..', '###'],
  3: ['##.', '..#', '.#.', '..#', '##.'],
  6: ['.##', '#..', '##.', '#.#', '.#.'],
  9: ['.#.', '#.#', '.##', '..#', '##.'],
};

function drawClock(canvas, now){
  const g = canvas.getContext('2d'), C = 25, SIZE = 51;
  const dot = (x, y, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), 1, 1); };

  // 테와 판. 왼쪽 위에서 빛이 든다.
  g.clearRect(0, 0, SIZE, SIZE);
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const r = Math.hypot(x - C, y - C), lit = x + y;
    if (r > 25.2) continue;
    dot(x, y, r > 24 ? TIME_INK : r > 21.2 ? (lit < 46 ? '#ff9aa2' : '#ff7f8a') : r > 20.2 ? TIME_INK : (lit < 30 ? '#ffffff' : '#fffdf7'));
  }

  // 12·3·6·9 는 숫자로, 나머지 시각은 점으로
  for (let i = 0; i < 12; i++) {
    if (i % 3) dot(C + Math.sin(i * Math.PI / 6) * 17.5, C - Math.cos(i * Math.PI / 6) * 17.5, TIME_INK);
  }
  const digit = (n, x, y) => CLOCK_DIGITS[n].forEach((row, j) =>
    [...row].forEach((c, i) => { if (c === '#') dot(x + i, y + j, TIME_INK); }));
  digit(1, 21, 7); digit(2, 25, 7); digit(3, 41, 23); digit(6, 24, 39); digit(9, 7, 23);

  // 바늘 — 시침은 굵게, 분침은 빨갛게
  const hand = (angle, len, thick, c) => {
    for (let t = -3; t <= len; t += .4) {
      const x = C + Math.sin(angle) * t, y = C - Math.cos(angle) * t;
      dot(x, y, c);
      if (thick) { dot(x + 1, y, c); dot(x, y + 1, c); }
    }
  };
  const m = now.getMinutes(), h = now.getHours() % 12 + m / 60;
  hand(h * Math.PI / 6, 9, true, TIME_INK);
  hand(m * Math.PI / 30, 15, false, '#d8433b');
  for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) dot(C + x, C + y, TIME_INK);
}
