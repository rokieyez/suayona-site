// eslint 설정 — 이 사이트의 유일한 「검사 도구」다. 빌드는 없다.
//
// 왜 필요한가:
//   페이지 스크립트가 HTML 안에 인라인으로 있던 동안에는 문법 오류를 배포하고 나서야
//   알았다. 첫 화면이 통째로 빈 적도 있다. 이제 pages/*.js 로 빠졌으니 `npm run lint`
//   한 번이면 19쪽의 코드를 배포 전에 다 훑는다.
//
// 이 코드베이스의 특징을 설정에 그대로 옮겼다:
//   · 모듈이 아니라 「같은 전역을 나눠 쓰는 클래식 스크립트」다. common.js 가 정의한
//     $·sb·escapeHTML 같은 이름을 pages/*.js 가 그냥 쓴다. 그래서 파일마다
//     `no-undef` 가 울지 않게, 공유 파일의 최상위 선언을 읽어 전역 목록으로 넣는다 —
//     손으로 118개를 적어 두면 금세 낡는다.
//   · 빈 catch 가 68곳 있다. 대부분은 의도(localStorage 실패, 자동재생 거부)지만
//     코드만 봐서는 의도와 실수가 구별이 안 된다. `no-empty` 는 블록 안에 주석이
//     있으면 통과시키므로, 이 규칙 하나로 「왜 삼키는지 한 줄 적기」를 강제한다.
const fs = require('node:fs');
const path = require('node:path');
const globals = require('globals');

// 공유 스크립트의 최상위 const/let/function 이름을 전역으로 등록한다.
function topLevelNames(file) {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
  const out = {};
  for (const m of src.matchAll(/^(?:function|async function)\s+([A-Za-z_$][\w$]*)/gm)) {
    out[m[1]] = 'readonly';
  }
  // `let a = 1, b = 2` 처럼 한 줄에 여럿 선언한 것도 다 잡는다 — 첫 이름만 잡으면
  // 짝 파일에서 W·M·REV 같은 이름이 no-undef 로 울린다. 괄호 안의 쉼표는 안 센다.
  for (const m of src.matchAll(/^(?:const|let|var)\s+([^\n]*)/gm)) {
    let depth = 0, part = '';
    for (const ch of m[1]) {
      if ('([{'.includes(ch)) depth++;
      else if (')]}'.includes(ch)) depth--;
      if (ch === ',' && depth === 0) { addName(out, part); part = ''; continue; }
      part += ch;
    }
    addName(out, part);
  }
  return out;
}
function addName(out, part) {
  const m = part.trim().match(/^([A-Za-z_$][\w$]*)/);
  if (m) out[m[1]] = 'readonly';
}
const shared = Object.assign(
  {},
  topLevelNames('common.js'),
  topLevelNames('pixel.js'),
  topLevelNames('village.js'),       // Village — index.html 이 pixel.js 뒤에 싣는다
  topLevelNames('event/compress.js'),
  topLevelNames('farm-rules.js'),    // FARM — farm.html 이 common.js 뒤에 싣는다
  topLevelNames('quest-rules.js'),   // QUEST — quest.html 도 같다
);

// 바깥 라이브러리가 만드는 전역
const vendor = {
  supabase: 'readonly',   // supabase-js (CDN)
  kakao: 'readonly',      // 카카오 지도 SDK
  exifr: 'readonly',      // event/compress.js 가 늦게 싣는다
  qrcode: 'readonly',     // portfolio 가 늦게 싣는다
  KOREA_SIG: 'readonly',  // map/korea-sig.js — common.js 의 loadKoreaSig 가 늦게 싣는다(첫 화면·나들이 지도, map/build.py 가 굽는다)
  // pages/kid-art.js — 농장·전시실이 같이 쓰는 아이 그림. 캐시된 옛 farm.js 의 const 와 부딪히지 않게
  // IIFE 로 가두고 창 속성으로만 내놓아서 topLevelNames 로는 안 잡힌다(2026-09-15 마무리작업에서 no-undef 3건).
  KIDART: 'readonly',
  KIDPAL: 'readonly',
  KIDSTEP: 'readonly',
  WALKSHEET: 'readonly',  // pages/kid-art.js — 걷는 관객·경비원·강아지 그림 시트(PNG)
  GALLERY: 'readonly',    // pages/gallery-room.js — 포트폴리오 미술관 방(IIFE, window.GALLERY 만 내놓는다)
  DIARY_BOOK: 'readonly',  // pages/diary-book.js — 한 해치 일기를 책으로(window.DIARY_BOOK 만 내놓는다)
  HALL_KIT: 'readonly',    // pages/hall-kit.js — 두 전시실 둘레 벽·바닥의 공용 붓(window.HALL_KIT 만 내놓는다)
  HONOR_HALL: 'readonly',  // pages/honor-hall.js — 업적전시실 둘레의 벽과 바닥(window.HONOR_HALL 만 내놓는다)
  MUSEUM_HALL: 'readonly', // pages/museum-hall.js — 전시실·연주회장 둘레의 벽과 바닥(window.MUSEUM_HALL 만 내놓는다)
  CONCERT: 'readonly',    // pages/concert-room.js — 포트폴리오 연주회장(IIFE, window.CONCERT 만 내놓는다)
  HEROWALK: 'readonly',   // pages/hero-walk.js — 인생 퀘스트 무대(아이소메트릭 길을 걷는 수아·연아, IIFE, window.HEROWALK 만 내놓는다)
  module: 'writable',     // farm-rules / quest-rules 가 node 에서도 돌게 한다
  require: 'readonly',
};

// 늦게 받아 오는 짝 파일들. 한 쪽이 늘 먼저 돌고 다른 쪽이 뒤에 붙는데, 둘은 같은
// 전역 렉시컬 환경을 나눠 쓴다(고전 스크립트다). 그래서 서로의 최상위 이름을 전역으로
// 넣어 줘야 no-undef 가 헛울지 않는다.
//   · farm.js(손님도 받는 그림) ↔ farm-play.js(로그인해야 받는 놀이)
//   · farm-rules.js(표와 셈) ↔ farm-rules-play.js(심기·거두기 같은 놀이 규칙)
//   · index.js(첫 화면) ↔ run.js(화면 아래 달리기 게임)
//   · outing-trips.js(나들이 기록) ↔ outing-map.js(그림 지도) ↔ outing-places.js(장소·카카오 지도·탭) — 셋 다 처음부터 싣는다
const pairs = [
  { files: ['pages/farm.js', 'pages/farm-play.js'] },
  { files: ['farm-rules.js', 'farm-rules-play.js'] },
  { files: ['pages/index.js', 'pages/run.js'] },
  // 「나들이」 한 쪽을 셋이 나눠 맡는다
  { files: ['pages/outing-trips.js', 'pages/outing-map.js', 'pages/outing-places.js'] },
  // 공부 계획 — 셈(study-plan)·경험치(study-xp, 둘 다 node 점검도 같이 씀)과 화면
  { files: ['pages/study-plan.js', 'pages/study-xp.js', 'pages/study.js'] },
  // 시간표 — 도트 그림·벽시계(time-art)와 화면
  { files: ['pages/time-art.js', 'pages/time.js'] },
  // 인생 퀘스트의 📚 지혜 — life.js 가 study-xp 의 studyEvents 를 쓴다(셈 두 파일을 앞에 싣는다)
  { files: ['pages/life.js', 'pages/study-plan.js', 'pages/study-xp.js'] },
].map(p => ({
  files: p.files,
  languageOptions: { globals: Object.assign({}, ...p.files.map(topLevelNames)) },
}));

module.exports = [
  { ignores: ['node_modules/**', '_*.js', 'tools/**', 'map/korea-sig.js'] },   // 구운 자료 파일은 검사할 게 없다

  // 공유 스크립트와 페이지 스크립트 — 브라우저 전역 + 우리 전역
  {
    files: ['common.js', 'pixel.js', 'village.js', 'event/compress.js', 'pages/**/*.js', 'farm-rules.js', 'farm-rules-play.js', 'quest-rules.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: Object.assign({}, globals.browser, shared, vendor),
    },
    rules: {
      // 진짜 버그를 잡는 것들
      'no-undef': 'error',
      'no-unreachable': 'error',
      'no-dupe-keys': 'error',
      'no-dupe-args': 'error',
      'no-duplicate-case': 'error',
      'no-unsafe-negation': 'error',
      'no-self-assign': 'error',
      'no-cond-assign': ['error', 'except-parens'],
      'use-isnan': 'error',
      'valid-typeof': 'error',
      'no-const-assign': 'error',
      'no-func-assign': 'error',
      'no-import-assign': 'error',
      'no-redeclare': ['error', { builtinGlobals: false }],
      'no-empty': ['error', { allowEmptyCatch: false }],
      // 안 쓰는 지역 변수는 실수일 때가 많다. 최상위(전역)는 다른 파일이 쓸 수 있어 뺀다.
      'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }],
    },
  },

  // 늦게 받는 짝들은 서로의 이름을 쓴다
  ...pairs,

  // 서비스 워커 — 전역이 다르다
  {
    files: ['sw.js'],
    languageOptions: {
      ecmaVersion: 2022,
      sourceType: 'script',
      globals: Object.assign({}, globals.serviceworker),
    },
    rules: { 'no-undef': 'error', 'no-empty': ['error', { allowEmptyCatch: false }] },
  },

  // 이 설정 파일 자신은 node 다
  {
    files: ['eslint.config.js'],
    languageOptions: { ecmaVersion: 2022, sourceType: 'commonjs', globals: globals.node },
  },
];
