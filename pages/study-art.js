// 공부 계획(study.html)의 도트 그림 — 분필 칸, 연필, 지우개, 압정, 새싹, 도장 테.
// 글자 하나가 도트 한 칸이고 '.' 은 빈 칸이다. 여기서 SVG 로 구워 CSS 변수(--box·--pl …)와 .pl.sua1~4·.pl.yona1~4 로 넣는다.
// 크기는 study.html 의 꾸밈 규칙이 정한다. 칸 수의 배수로 놓아야 도트가 안 뭉개진다.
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
    return wrapSvg(rows[0].length, rows.length, Object.entries(by).map(([c, d]) => '<path fill="' + pal[c] + '" d="' + d.join('') + '"/>').join(''));
  };
  const wrapSvg = (w, h, body) => 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + w + ' ' + h +
    '" preserveAspectRatio="none" shape-rendering="crispEdges">' + body + '</svg>') + '")';

  const INK = '#2f2a24';
  const CHALK = { w: '#f4f1e4', y: '#ffe08a', p: '#ffb3ba', d: 'rgba(244,241,228,.55)' };
  const PENCIL = { k: INK, y: '#ffcf4a', Y: '#eeb02f', w: '#f3d9ab', G: '#b9b9b0', p: '#ffd0d0', r: '#ff8f98' };
  const vars = {
    // 분필로 그린 네모 칸
    box: bake([
      '.wwwwwdwwwww.',
      'w...........w',
      'w...........w',
      'd...........w',
      'w...........w',
      'w...........d',
      'w...........w',
      'w...........w',
      'w...........w',
      'd...........w',
      'w...........w',
      'w...........w',
      '.wwwdwwwwwww.',
    ], CHALK),
    // 다 한 칸
    boxon: bake([
      '.wwwwwdwwwwyy',
      'w.........yyy',
      'w........yyyw',
      'd.......yyy.w',
      'w......yyy..w',
      'wyy...yyy...d',
      'wyyy.yyy....w',
      'w.yyyyy.....w',
      'w..yyy......w',
      'd...y.......w',
      'w...........w',
      'w...........w',
      '.wwwdwwwwwww.',
    ], CHALK),
    // 할 일이 없을 때의 낙서
    sun: bake([
      '...........y....................',
      '....y......y......y.............',
      '.....y.....d.....y..............',
      '......y...yyy...y...............',
      '........yyyyyyy.................',
      '.......yy.....yy................',
      '......yy..w.w..yy.......ww......',
      'yyy.d.yy..w.w..yy.d.yyy.w.ww.ww.',
      '......yy.......yy......w...w...w',
      '......yy.w...w.yy.....w........w',
      '.......yy.www.yy......w.........',
      '........yyyyyyy........wwwwwwwww',
      '......y...yyy...y...............',
      '.....y.....d.....y..............',
      '....y......y......y.............',
      '...........y....................',
    ], CHALK),
    // 연필 — 심, 몸통 한 토막(옆으로 되풀이), 지우개
    pl: bake([
      '......kk',
      '...kkkwy',
      'kkkwwwwy',
      'kkkwwwwY',
      '...kkkwY',
      '......kk',
    ], PENCIL),
    // 몸통
    pm: bake([
      'kk',
      'yy',
      'yy',
      'YY',
      'YY',
      'kk',
    ], PENCIL),
    // 지우개 쪽
    pr: bake([
      'kkkkkk.',
      'GGpprrk',
      'GGrrrrk',
      'GGrrrrk',
      'GGrrrrk',
      'kkkkkk.',
    ], PENCIL),
    // 분필받이의 분필 세 자루
    chalks: bake([
      '.wwwwwwwwwwww....yyyyyyyyyy......ppppppppp..',
      '.wwwwwwwwwwwww...yyyyyyyyyyy.....pppppppppp.',
      '.dwwwwwwwwwwww...yyyyyyyyyyy.....pppppppppp.',
      '.ddddddddddddd...ddddddddddd.....dddddddddd.',
    ], { w: '#fffdf7', y: '#ffd979', p: '#ff9aa2', d: '#a08a70' }),
    // 칠판지우개
    eraser: bake([
      'kkkkkkkkkkkkkkkkkkkkkk',
      'krrrrrrrrrrrrrrrrrrrrk',
      'kRRRRRRRRRRRRRRRRRRRRk',
      'kkkkkkkkkkkkkkkkkkkkkk',
      'kggggggggggggggggggggk',
      'kgwgggwggwggggwgggwggk',
      'kkkkkkkkkkkkkkkkkkkkkk',
    ], { k: INK, r: '#d9874f', R: '#b8693a', g: '#8d929b', w: '#c9ccd1' }),
    // 압정
    tack: bake([
      '..kkk..',
      '.krrrk.',
      'krwrrrk',
      'krrrrRk',
      'krrrRRk',
      '.kRRRk.',
      '..kkk..',
    ], { k: INK, r: '#ff7f8a', R: '#d95a68', w: '#fffdf7' }),
  };

  // 공부한 시간만큼 자란다: 새싹(조금) → 잎(30분) → 봉오리(1시간) → 꽃(1시간 반). 꽃잎 색(c·C)은 아이마다
  const PLANT = [
    [
      '.........',
      '.........',
      '.........',
      '.........',
      '.........',
      '.........',
      '.........',
      '..g...g..',
      '..Gg.gG..',
      '....g....',
      '....g....',
      '..sssss..',
    ],
    [
      '.........',
      '.........',
      '.........',
      '.........',
      '....g....',
      '..g.g.g..',
      '..GgggG..',
      '....g....',
      '..g.g....',
      '..Ggg....',
      '....g....',
      '..sssss..',
    ],
    [
      '.........',
      '.........',
      '....c....',
      '...ccc...',
      '...cCc...',
      '....g....',
      '..g.g.g..',
      '..GgggG..',
      '....g....',
      '....g....',
      '....g....',
      '..sssss..',
    ],
    [
      '...ccc...',
      '.cccccc..',
      '.ccyycc..',
      'cccyyccc.',
      '.ccccCc..',
      '...cCc...',
      '....g....',
      '..g.g.g..',
      '..GgggG..',
      '....g....',
      '....g....',
      '..sssss..',
    ],
  ];
  const PETAL = { sua: { c: '#ff7f8a', C: '#dd5f6c' }, yona: { c: '#4fb9a2', C: '#2f8f7c' } };

  // 도장 테 — 27×27. 굵은 원과 가는 원, 군데군데 덜 찍힌 자리
  let ring = '';
  for (let y = 0; y < 27; y++) for (let x = 0; x < 27; x++) {
    const r = Math.hypot(x - 13, y - 13);
    if (((r > 11.9 && r <= 13.4) || (r > 9.9 && r <= 10.5)) && (x * 7 + y * 13) % 17) ring += 'M' + x + ' ' + y + 'h1v1h-1z';
  }
  vars.ring = wrapSvg(27, 27, '<path d="' + ring + '"/>');

  const css = document.createElement('style');
  css.textContent = ':root{' + Object.entries(vars).map(([k, v]) => '--' + k + ':' + v).join(';') + '}' +
    Object.entries(PETAL).map(([kid, petal]) => PLANT.map((rows, i) => '.pl.' + kid + (i + 1) + '{background-image:' +
      bake(rows, Object.assign({ g: '#7bb661', G: '#5f9447', s: '#a9764a', y: '#ffe08a' }, petal)) + '}').join('')).join('');
  document.head.appendChild(css);
})();
