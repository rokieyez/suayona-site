// honors.html — 두 아이의 방을 화면 끝까지 잇는 벽과 바닥. 작품전시실(museum-hall.js)과 짝이다.
// 방 그림(honors.js, 512×396)과 같은 벽지·징두리·쪽마루를 같은 난수로 이어 그리고, 위쪽 벽에는 긴 창과 아이 색 깃발 줄을 단다.
// 수아 방의 벽은 쪽 맨 위(간판 뒤)부터, 연아 방의 벽은 연아 칸 머리부터 시작한다.
// 싣는 순서: common → kid-art → honors → hall-kit → 이 파일. 밖으로는 window.HONOR_HALL 만 내놓는다(honors.js render 가 부른다).
/* global WALLPAPERS, wallDeco, RAIL_V, WALLH, FY, KID_COLOR, withKid, roomYear, dayPhase -- 방 치수와 벽지는 honors.js 가 정본이다 */
(() => {
  'use strict';
  const page = document.querySelector('.page-top'), rooms = document.getElementById('rooms');
  if (!page || !rooms || !window.HALL_KIT) return;
  const { rgb, add, over, prand, tileAt, windowAt } = HALL_KIT;
  const FRONT = 30;                                                       // 벽지 이름 아래로 바닥이 더 나오는 만큼(px)
  const TILE = [rgb('#c99a62'), rgb('#b8864f')], SEAM = rgb('#5a3a20'), GRAIN = rgb('#a87644'), KNOT = rgb('#8a5a34'), WHITE = [255, 255, 255];

  function brush(look){
    const paper = WALLPAPERS[look.style], tint = rgb(paper.tint), high = over(tint, WHITE, .42), kid = rgb(look.color);
    const flags = [kid, over(kid, WHITE, .62), rgb('#ffd979')];
    // 저녁과 밤에는 방 그림(shellCv)과 같은 짙기로 가라앉힌다. 글이 앉는 위쪽 벽은 그 반만
    const dusk = { day: null, dusk: [[90, 40, 20], .10], night: [[16, 20, 60], .22] }[look.phase];
    const tone = c => dusk ? over(c, dusk[0], dusk[1]) : c, half = c => dusk ? over(c, dusk[0], dusk[1] / 2) : c;
    // 천장 몰딩 위에 늘어뜨린 세모 깃발 줄 — 수아는 코랄, 연아는 민트
    function flagAt(u, v){
      const p = ((u % 132) + 132) % 132, sag = Math.round(Math.sin(p / 132 * Math.PI) * 7), y = v + 20 - sag;
      if (y === 0) return rgb('#8a6440');
      const n = Math.floor(p / 12), x = p % 12 - 5.5;
      if (y < 1 || y > 10 || Math.abs(x) > 5 - y * .5) return null;
      const c = flags[n % 3];
      return y === 1 || x < -3.4 + y * .5 ? add(c, 22) : x > 3.4 - y * .5 ? add(c, -34) : c;
    }
    return {
      wallAt(side, u, v){
        const dim = side ? 0 : -16;
        if (v < 0) {                                                      // 방 위로 더 솟은 벽 — 글이 앉는 자리라 벽지보다 밝고 무늬가 없다
          const f = flagAt(u, v);
          if (f) return half(add(f, dim));
          const w = windowAt(side, u, v, look);
          if (w) return w[1] ? rgb(w[0]) : half(add(rgb(w[0]), dim));
          return half(add(high, (side ? 0 : -9) + Math.round((prand('hw' + side + ':' + (u >> 3) + ':' + (v >> 3)) - .5) * 4)));
        }
        if (v < 4) return tone(add(rgb(v < 2 ? '#f6efe0' : '#d9c9a8'), dim));
        if (v < 6) return tone(add(rgb('#8a6440'), dim));
        if (v < RAIL_V) return tone(add(tint, dim + Math.round((prand('p' + side + ':' + (u >> 3) + ':' + (v >> 3)) - .5) * 6) + wallDeco(look.style, u, v) + Math.round(6 - v * 12 / RAIL_V)));
        if (v < RAIL_V + 4) return tone(add(rgb(v < RAIL_V + 2 ? '#dcb27a' : '#9c6c42'), dim));
        if (v >= WALLH - 6) return tone(add(rgb('#4e3220'), dim));
        if (u % 28 < 2 || v === RAIL_V + 4 || v === WALLH - 8) return tone(add(rgb('#7d5434'), dim));
        return tone(add(rgb('#a8764a'), dim + ((u >> 1) % 7 === 0 ? -6 : (u % 28 > 24 ? 6 : 0))));
      },
      floorAt(X, Y){
        const { i, j, dx, dy, seam } = tileAt(X, Y, FY), J = Math.max(0, Math.min(5, j));
        if (seam) return tone(SEAM);
        if (prand('k' + i + ':' + j) < .18 && dy === Math.round((prand('ky' + i + j) - .5) * 8)) { const kx = Math.round((prand('kx' + i + j) - .5) * 20); if (dx === kx || dx === kx + 1) return tone(KNOT); }
        if ((dy === -3 && dx >= -14 && dx < -2) || (dy === 2 && dx >= 2 && dx < 14)) return tone(add(GRAIN, -J * 2));
        return tone(add(TILE[(i + j) % 2 ? 0 : 1], (Math.floor(prand('f' + i + ':' + j) * 3) - 1) * 5 - J * 2));
      },
    };
  }

  const halls = {};
  function hallOf(k){
    if (halls[k]) return halls[k];
    const box = document.createElement('div'), cv = document.createElement('canvas');
    box.className = 'hall ' + k; box.setAttribute('aria-hidden', 'true');
    box.append(cv, document.createElement('b'));
    page.prepend(box);
    return (halls[k] = { box, cv, key: '' });
  }
  function paint(){
    const m = page.getBoundingClientRect();
    let any = false;
    rooms.querySelectorAll('.honor-room').forEach((sec, n) => {
      const k = sec.dataset.kid, H = hallOf(k), stage = sec.querySelector('canvas.museum'), foot = sec.querySelector('.museum-card');
      if (!stage || !stage.offsetWidth) { H.box.hidden = true; return; }
      any = true;
      const top = n ? sec.getBoundingClientRect().top - m.top : 0, height = foot.getBoundingClientRect().bottom - m.top - top + FRONT;
      H.box.hidden = false; H.box.style.top = top + 'px'; H.box.style.height = height + 'px';
      const geo = HALL_KIT.measure(stage, H.box, height), yr = withKid(k, () => roomYear());
      const look = { phase: dayPhase(), season: typeof seasonNow === 'function' ? seasonNow() : 'summer', style: ((yr % 4) + 4) % 4, color: KID_COLOR[k], sill: -38 };
      const texts = [...sec.querySelectorAll('.year-nav, .room-title, .room-sub, .title-sash')].concat(n ? [] : [...page.querySelectorAll('.section-head h1, .section-head p')]);
      Object.assign(look, HALL_KIT.windowsBeside(geo, texts));
      const key = [look.phase, look.season, look.style, look.win, geo.w, geo.h, geo.padX, geo.padY, geo.k.toFixed(3)].join();
      if (key === H.key) return;
      H.key = key;
      HALL_KIT.fill(H.cv, geo, WALLH, brush(look), .18);
    });
    page.classList.toggle('has-hall', any); page.dataset.phase = dayPhase();
  }

  let timer = 0;
  const again = () => { clearTimeout(timer); timer = setTimeout(paint, 90); };
  if ('ResizeObserver' in window) new ResizeObserver(again).observe(rooms);
  window.addEventListener('resize', again);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(again);
  setInterval(again, 300000);                                             // 켜 둔 채 저녁이 되면 창밖이 바뀐다
  window.HONOR_HALL = { paint: again };
  again();
})();
