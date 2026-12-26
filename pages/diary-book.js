// board.html — 한 해치 일기를 책 한 권으로 뽑는다. 표지 한 장, 차례, 그리고 일기 한 편에 한 쪽.
// 새 파일을 만들지 않고 브라우저의 인쇄 창을 쓴다 — 거기서 종이로 뽑거나 PDF 로 저장한다.
// 싣는 순서: common → board → 이 파일. 공책 한 장의 모양(notebookTop·cellsOf)은 board.js 것을 그대로 쓴다.
/* global posts, AUTHORS, notebookTop, cellsOf, forCells, photosOf -- board.js */
(() => {
  'use strict';
  const row = document.getElementById('bookRow'), btn = document.getElementById('bookBtn');
  if (!row || !btn) return;
  const PAGE_H = 925;                                                    // A4 에서 여백 14mm 와 쪽 번호 자리를 뺀 높이(px). 폭은 688px(board.html .bk-page)
  const dayOf = p => String(p.happened_on || p.created_at).slice(0, 10), yearOf = p => Number(dayOf(p).slice(0, 4));
  const WHO = { all: '둘 다', sua: '수아', yona: '연아' }, TITLE = { all: '수아와 연아', sua: '수아', yona: '연아' };
  const usable = () => posts.filter(p => p.status !== 'pending');
  const pick = o => usable().filter(p => yearOf(p) === o.year && (o.who === 'all' || p.author === o.who || p.author === 'together') && (o.secret || p.is_public !== false))
    .sort((a, b) => dayOf(a) < dayOf(b) ? -1 : dayOf(a) > dayOf(b) ? 1 : new Date(a.created_at) - new Date(b.created_at));

  // ---------- 표지 — 초등학교 앞 문방구의 그림일기 공책 (344×470칸) ----------
  const COVER = { sua: ['#ff9aa3', '#ff7f8a', '#c03a4b'], yona: ['#8ad6c5', '#6cc7b3', '#22705d'], all: ['#ffe08f', '#ffd979', '#8a5a1a'] };
  function drawCover(cv, o, n){
    cv.width = 344; cv.height = 470;
    const g = cv.getContext('2d'), R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
    const [light, base, deep] = COVER[o.who], INK = '#2f2a24', sp = typeof SPRITES === 'undefined' ? null : SPRITES;
    g.imageSmoothingEnabled = false;
    const write = (s, x, y, size, c) => { g.font = '700 ' + size + "px 'Suayona Dot', 'Suayona Sans', sans-serif"; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillStyle = c; g.fillText(s, x, y); };
    R(0, 0, 344, 470, INK); R(2, 2, 340, 466, base);
    for (let y = 2; y < 468; y += 12) for (let x = 2 + (y / 12 | 0) % 2 * 12; x < 342; x += 24) R(x, y, Math.min(12, 342 - x), Math.min(12, 468 - y), light);     // 체크무늬
    for (let x = 18; x < 330; x += 22) { R(x, 10, 8, 8, INK); R(x + 1, 11, 6, 6, '#fffdf7'); R(x + 2, 0, 4, 14, '#8a8f98'); R(x + 2, 0, 1, 14, '#d5d9df'); }        // 스프링
    // 제목 판
    R(38, 38, 268, 92, INK); R(40, 40, 264, 88, '#fffdf7'); R(44, 44, 256, 80, deep); R(46, 46, 252, 76, '#fffdf7'); write('그림일기', 172, 87, 60, deep);
    // 그림 창 — 언덕 위의 아이(들)
    R(38, 146, 268, 190, INK); R(40, 148, 264, 186, '#bfe4f7'); R(40, 148, 264, 50, '#8fd0f2');
    if (sp) {
      drawSprite(g, sp.cloudL, 58, 164, 2); drawSprite(g, sp.cloudS, 246, 178, 2); drawSprite(g, sp.cloudS, 176, 160, 2);
      for (let i = -9; i <= 9; i++) R(262 - Math.sqrt(81 - i * i), 166 + i, Math.sqrt(81 - i * i) * 2, 1, '#ffd979');
    }
    for (let x = 40; x < 304; x += 2) { const h = 62 + Math.round(Math.sin(x / 40) * 10 + Math.sin(x / 17) * 3); R(x, 334 - h, 2, h, '#a5d48f'); const h2 = 40 + Math.round(Math.sin(x / 30 + 2) * 6); R(x, 334 - h2, 2, h2, '#7db663'); }
    if (sp) {
      const kids = o.who === 'all' ? [['sua', 92], ['yona', 162]] : [[o.who, 126]];
      kids.forEach(([k, x]) => { R(x + 10, 320, 44, 4, 'rgba(47,70,30,.3)'); drawSprite(g, sp[k], x, 322 - 96, 2); });
      drawSprite(g, sp.house, 226, 222, 2); drawSprite(g, sp.fox, 236, 300, 2); drawSprite(g, sp.chick, 48, 290, 2);
      [[74, 252], [212, 204]].forEach(([x, y]) => drawSprite(g, sp.butterfly, x, y, 2)); [[60, 262], [212, 312], [84, 316], [284, 300]].forEach(([x, y]) => drawSprite(g, sp.flower, x, y, 2));
    }
    // 이름 칸
    R(38, 348, 268, 106, INK); R(40, 350, 264, 102, '#fffdf7');
    [['이름', TITLE[o.who]], ['언제', o.year + '년'], ['모두', n + '편']].forEach(([a, b], i) => { const y = 368 + i * 33; write(a, 74, y, 12, deep); write(b, 200, y, 24, INK); if (i) R(48, y - 17, 248, 1, '#d8cdb8'); R(104, y - 12, 1, 24, '#d8cdb8'); });
  }

  // ---------- 쪽 짜기 ----------
  function sheetOf(o, list){
    const sheet = document.createElement('div'); sheet.id = 'bookSheet';
    const page = (cls, html) => { const s = document.createElement('section'); s.className = 'bk-page ' + cls; s.innerHTML = html; sheet.appendChild(s); return s; };
    drawCover(page('bk-cover', '<canvas></canvas>').firstChild, o, list.length);
    const ROWS = 22, now = new Date();
    for (let i = 0; i < list.length; i += ROWS) {
      page('bk-toc', (i ? '' : '<h2>차례</h2>') + '<ol>' + list.slice(i, i + ROWS).map((p, n) => { const d = dayOf(p).split('-'); return '<li><span>' + (+d[1]) + '월 ' + (+d[2]) + '일</span><b>' + escapeHTML(p.title) + '</b><em>' + (o.who === 'all' ? AUTHORS[p.author] || '같이' : '') + '</em><i>' + (i + n + 1) + '</i></li>'; }).join('') + '</ol>' +
        (i + ROWS >= list.length ? '<p class="bk-made">' + now.getFullYear() + '년 ' + (now.getMonth() + 1) + '월 ' + now.getDate() + '일에 묶었어요</p>' : ''));
    }
    const many = list.reduce((a, p) => a + photosOf(p).length, 0) > 24;     // 사진이 많으면 작은 사본으로 — 원본을 다 받으면 폰이 멈춘다
    list.forEach((p, i) => {
      const ph = photosOf(p), c = p.body && forCells(p.body) ? cellsOf(p.body, 620) : null;
      page('', '<article class="post nb dot-card">' + notebookTop(p) +
        (ph.length ? '<div class="bk-photos' + (ph.length > 1 ? ' two' : '') + '">' + ph.map(x => '<img alt="" src="' + escapeHTML(many ? x.thumb || x.url : x.url) + '">').join('') + '</div>' : '') +
        (c ? '<div class="nb-cells" style="--n:' + c.n + '">' + c.html + '</div>' : p.body ? '<div class="body note-content">' + renderNoteContent(p.body) + '</div>' : '') +
        (p.audio_url ? '<p class="voice-lab">🎙 목소리로 남긴 일기' + (p.audio_secs ? ' ' + secsLabel(p.audio_secs) : '') + '</p>' : '') +
        (p.place ? '<div class="nb-foot"><span>📍 ' + escapeHTML(p.place) + '</span></div>' : '') + '</article><p class="bk-no">' + (i + 1) + '</p>');
    });
    return sheet;
  }
  // 한 편이 한 쪽에 들게 — 글이 차지하고 남은 높이를 사진에 나눠 주고, 그래도 넘치면 통째로 줄인다
  function fitPages(sheet){
    sheet.querySelectorAll('.post.nb').forEach(art => {
      const box = art.querySelector('.bk-photos');
      if (box) {
        const imgs = [...box.children]; box.style.display = 'none';
        const room = PAGE_H - art.offsetHeight - 14, rows = Math.ceil(imgs.length / (imgs.length > 1 ? 2 : 1)); box.style.display = '';
        const w = imgs.length > 1 ? 308 : 632, h = Math.max(120, Math.min(560, (room - (rows - 1) * 8) / rows));
        imgs.forEach(im => { im.style.height = Math.round(Math.min(h, im.naturalWidth ? w * im.naturalHeight / im.naturalWidth : h)) + 'px'; });
      }
      if (art.offsetHeight > PAGE_H) art.style.zoom = Math.max(.4, PAGE_H / art.offsetHeight);
    });
  }
  async function printBook(o, list, tell){
    if (document.fonts && document.fonts.load) await Promise.race([document.fonts.load("700 60px 'Suayona Dot'", '그림일기이름언제모두수아와연아년편0123456789'), new Promise(r => setTimeout(r, 3000))]).catch(() => {});
    const sheet = sheetOf(o, list), imgs = [...sheet.querySelectorAll('img')]; let got = 0;
    document.body.appendChild(sheet);
    tell(imgs.length ? '사진을 불러오는 중이에요' : '');
    await Promise.race([Promise.all(imgs.map(im => im.decode().catch(() => {}).then(() => tell('사진 ' + (++got) + '/' + imgs.length)))), new Promise(r => setTimeout(r, 20000))]);
    fitPages(sheet);
    const root = document.documentElement, title = document.title;
    root.classList.add('book'); document.title = o.year + ' 그림일기 ' + TITLE[o.who];      // PDF 로 저장할 때 파일 이름이 된다
    const done = () => { root.classList.remove('book'); document.title = title; sheet.remove(); window.removeEventListener('afterprint', done); };
    window.addEventListener('afterprint', done);
    window.print();
  }

  // ---------- 고르는 창 ----------
  function open(){
    const years = [...new Set(usable().map(yearOf))].sort((a, b) => b - a), o = { year: years[0], who: 'all', secret: false };
    const wrap = document.createElement('div'); wrap.className = 'modal';
    const chips = (name, list, on) => '<div class="bk-chips" data-k="' + name + '" role="group">' + list.map(([v, t]) => '<button type="button" class="dot-btn small' + (v === on ? ' on' : '') + '" data-v="' + v + '" aria-pressed="' + (v === on) + '">' + t + '</button>').join('') + '</div>';
    wrap.innerHTML = '<div class="modal-box dot-card" role="dialog" aria-modal="true" aria-label="일기책 만들기"><div class="inner"><h3>일기책 만들기</h3>' +
      '<div class="bk-set"><canvas class="bk-prev" aria-hidden="true"></canvas><div>' +
        '<p class="field">어느 해</p>' + chips('year', years.map(y => [y, y + '년']), o.year) + '<p class="field">누구 일기</p>' + chips('who', Object.entries(WHO), o.who) +
        (usable().some(p => p.is_public === false) ? '<label class="bk-secret"><input type="checkbox"> 비공개 일기도 넣기</label>' : '') +
        '<p class="bk-sum" aria-live="polite"></p></div></div>' +
      '<p class="msg">인쇄 창에서 프린터 대신 \'PDF로 저장\'을 고르면 파일로 남아요.</p>' +
      '<div class="modal-actions"><button type="button" class="dot-btn bk-no-thanks">닫기</button><button type="button" class="dot-btn primary bk-go">책으로 뽑기</button></div></div></div>';
    const q = s => wrap.querySelector(s), go = q('.bk-go'), was = document.activeElement;
    const close = () => { wrap.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', esc); if (was && was.focus) was.focus(); };
    const esc = e => { if (e.key === 'Escape') close(); };
    const sync = () => {
      const n = pick(o).length; drawCover(q('.bk-prev'), o, n);
      q('.bk-sum').textContent = n ? '일기 ' + n + '편, 모두 ' + (1 + Math.ceil(n / 22) + n) + '쪽' : '이 해에는 쓴 일기가 없어요'; go.disabled = !n;
    };
    wrap.querySelectorAll('.bk-chips').forEach(box => box.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      o[box.dataset.k] = box.dataset.k === 'year' ? +b.dataset.v : b.dataset.v;
      box.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      sfx('pop'); sync();
    }));
    const sec = q('.bk-secret input'); if (sec) sec.addEventListener('change', () => { o.secret = sec.checked; sync(); });
    q('.bk-no-thanks').addEventListener('click', close); wrap.addEventListener('click', e => { if (e.target === wrap) close(); }); document.addEventListener('keydown', esc);
    go.addEventListener('click', async () => { go.disabled = true; const t = go.textContent; await printBook(o, pick(o), s => { go.textContent = s || t; }); go.textContent = t; go.disabled = false; });
    document.body.appendChild(wrap); document.body.style.overflow = 'hidden'; sync(); go.focus();
    if (document.fonts && document.fonts.load) document.fonts.load("700 60px 'Suayona Dot'", '그림일기이름언제모두수아와연아년편0123456789').then(() => { if (wrap.isConnected) sync(); }, () => {});
  }
  // 표지의 아이들은 pixel.js 그림이다 — 배경 겹이 이미 불러 놓지만, 아직이면 받아 온 뒤에 연다
  btn.addEventListener('click', () => {
    if (typeof SPRITES !== 'undefined') { open(); return; }
    const el = document.createElement('script'); el.src = '/pixel.js?v=' + PIXEL_V; el.onload = el.onerror = open; document.head.appendChild(el);
  });
  window.DIARY_BOOK = { sync: () => { row.hidden = !usable().length; }, sheetOf, fitPages, pick };   // board.js render 가 부른다
})();
