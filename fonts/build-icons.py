# 이모지를 이 사이트의 도트 그림으로 바꿔 보여 주는 글꼴 「Suayona Icon」 을 만든다.
#
# 왜 글꼴인가: 이모지가 스물네 파일에 글자로 흩어져 있다. 글꼴이 그 글자를 도트 그림으로 그려 주면 코드를 한 줄도
# 안 고쳐도 되고, 여기 없는 이모지는 저절로 기기 것으로 나온다. 색은 COLR(버전 0) — 크롬·사파리·파이어폭스가 모두 안다.
# 그림은 전부 여기서 직접 찍은 것이라 남의 것이 없다.
#
# 한 칸 = 1/13 em. 13px 글씨 옆에서 도트 한 칸이 1px, 26px 에서 2px 로 떨어진다. 그림판은 16×16 이고 테두리는 저절로 두른다.
#   python3 fonts/build-icons.py            → fonts/SuayonaIcon.woff 와 fonts/dot.css 의 <icons> 자리
#   python3 fonts/build-icons.py 미리.png   → 그림 미리보기도 (PIL 이 있으면)
# 필요한 것: fonttools
import sys, math, pathlib
HERE = pathlib.Path(__file__).parent
PAL = dict(k='#3a2a1e', w='#fffaf2', g='#d9cfc0', G='#9d9385', y='#ffd979', Y='#eea93a', o='#f08a3c', r='#e5484d', R='#ad2f38', c='#ff7f8a',
           p='#ffb7d5', m='#6cc7b3', M='#3b9582', n='#7cbf6b', N='#3f7d3c', b='#5aa9e6', B='#2f6fb0', s='#cdeafa', v='#b195de', V='#7556a8',
           t='#c08a55', T='#80532f', f='#ffd8b1', F='#e5a374')
ICONS = {}
class P:
    def __init__(s): s.a = {}
    def dot(s, c, x, y):
        if 0 <= x < 16 and 0 <= y < 16:
            if c == '.': s.a.pop((x, y), None)
            else: s.a[(x, y)] = c
        return s
    def r(s, c, x, y, w, h):
        for j in range(h):
            for i in range(w): s.dot(c, x + i, y + j)
        return s
    def e(s, c, cx, cy, rx, ry=None):
        ry = rx if ry is None else ry
        for y in range(16):
            for x in range(16):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1: s.dot(c, x, y)
        return s
    def l(s, c, x0, y0, x1, y1):
        n = max(abs(x1 - x0), abs(y1 - y0)) or 1
        for i in range(n + 1): s.dot(c, round(x0 + (x1 - x0) * i / n), round(y0 + (y1 - y0) * i / n))
        return s
    def p(s, c, *q):
        for y in range(16):
            for x in range(16):
                X, Y, ins = x + .5, y + .5, False
                for i in range(len(q)):
                    (ax, ay), (bx, by) = q[i], q[i - 1]
                    if (ay > Y) != (by > Y) and X < (bx - ax) * (Y - ay) / (by - ay) + ax: ins = not ins
                if ins: s.dot(c, x, y)
        return s
    def t(s, ox, oy, *rows):
        for j, row in enumerate(rows):
            for i, ch in enumerate(row):
                if ch != ' ': s.dot(ch, ox + i, oy + j)
        return s
    def done(s):
        out = dict(s.a)
        for (x, y) in s.a:
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                q = (x + dx, y + dy)
                if q not in s.a and 0 <= q[0] < 16 and 0 <= q[1] < 16: out[q] = 'k'
        return out
def I(chars, fn):
    q = P(); fn(q)
    for ch in chars.split(): ICONS[ord(ch)] = q.done()

exec((HERE / 'icons-art.py').read_text(encoding='utf-8'))

def build():
    from fontTools.fontBuilder import FontBuilder
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    U = 100; EM = 1300; ADV = 1800; BASE = 13             # 그림 맨 아래 두 줄이 글줄 밑으로 내려간다
    cols = list(PAL); order = ['.notdef', 'vs16']; glyphs = {'.notdef': TTGlyphPen(None).glyph(), 'vs16': TTGlyphPen(None).glyph()}
    adv = {'.notdef': (0, 0), 'vs16': (0, 0)}; cmap = {0xFE0F: 'vs16'}; colr = {}
    def rects(cells):
        pen = TTGlyphPen(None)
        # 가로로 이어진 칸을 한 토막으로, 같은 폭으로 아래에 이어지면 한 네모로 — 이음매에 실금이 안 생긴다
        runs = {}
        for y in range(16):
            x = 0
            while x < 16:
                if (x, y) in cells:
                    x0 = x
                    while (x, y) in cells: x += 1
                    runs[(x0, x, y)] = 1
                else: x += 1
        for key in sorted(runs, key=lambda k: k[2]):
            if key not in runs: continue
            x0, x1, y0 = key; y1 = y0
            while (x0, x1, y1) in runs: del runs[(x0, x1, y1)]; y1 += 1
            X0, X1, Y0, Y1 = (x0 + 1) * U, (x1 + 1) * U, (BASE - y0) * U, (BASE - y1) * U
            pen.moveTo((X0, Y1)); pen.lineTo((X0, Y0)); pen.lineTo((X1, Y0)); pen.lineTo((X1, Y1)); pen.closePath()
        return pen.glyph()
    for cp, cells in sorted(ICONS.items()):
        base = 'u%X' % cp; order.append(base); cmap[cp] = base
        glyphs[base] = rects(cells); adv[base] = (ADV, 100); layers = []
        # 테두리색을 온몸에 먼저 깔고 나머지 색을 얹는다 — 색과 색 사이로 바탕이 비치지 않는다
        for c in ['k'] + [c for c in cols if c != 'k']:
            sub = set(cells) if c == 'k' else {q for q, v in cells.items() if v == c}
            if not sub: continue
            n = base + '.' + c + ('_' if c.isupper() else ''); order.append(n); glyphs[n] = rects(sub); adv[n] = (ADV, 100); layers.append((n, cols.index(c)))
        colr[base] = layers
    fb = FontBuilder(EM, isTTF=True); fb.setupGlyphOrder(order); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    gl = fb.font['glyf']; fb.setupHorizontalMetrics({n: (adv[n][0], getattr(gl[n], 'xMin', 0) or 0) for n in order})
    fb.setupHorizontalHeader(ascent=1235, descent=-312)
    fb.setupNameTable({'familyName': 'Suayona Icon', 'styleName': 'Regular'}); fb.setupOS2(sTypoAscender=1235, sTypoDescender=-312, usWinAscent=1300, usWinDescent=400); fb.setupPost()
    fb.setupCOLR(colr); fb.setupCPAL([[tuple(int(PAL[c][i:i + 2], 16) / 255 for i in (1, 3, 5)) + (1.0,) for c in cols]])
    fb.font.flavor = 'woff'; fb.save(HERE / 'SuayonaIcon.woff')
    rng = ', '.join('U+%X' % c for c in sorted(ICONS)) + ', U+FE0F'
    import hashlib
    v = hashlib.sha1((HERE / 'SuayonaIcon.woff').read_bytes()).hexdigest()[:8]
    css = HERE / 'dot.css'; txt = css.read_text(encoding='utf-8'); A, Z = '/* <icons> */', '/* </icons> */'
    face = ("%s\n/* 이모지를 도트 그림으로 — fonts/build-icons.py 가 쓰는 자리라 손으로 고치지 말 것. 그림은 fonts/icons-art.py.\n"
            "   범위에 적은 글자만 맡고 나머지 이모지는 기기 것으로 나온다. */\n@font-face {\n  font-family: 'Suayona Icon';\n  font-weight: 100 900;   /* 굵은 글씨 옆에서 브라우저가 억지로 부풀리지 않게 */\n  font-display: block;\n"
            "  src: url('/fonts/SuayonaIcon.woff?v=%s') format('woff');\n  unicode-range: %s;\n}\n%s") % (A, v, rng, Z)
    txt = txt[:txt.index(A)] + face + txt[txt.index(Z) + len(Z):] if A in txt else txt.rstrip() + '\n\n' + face + '\n'
    css.write_text(txt, encoding='utf-8')
    print(len(ICONS), '그림', (HERE / 'SuayonaIcon.woff').stat().st_size, '바이트')
if len(sys.argv) > 1:
    from PIL import Image, ImageDraw
    k = 5; n = 14; ks = list(ICONS); im = Image.new('RGB', (n * 18 * k, math.ceil(len(ks) / n) * 18 * k), '#fff6e9'); d = ImageDraw.Draw(im)
    for i, cp in enumerate(ks):
        ox, oy = (i % n) * 18 + 1, (i // n) * 18 + 1
        for (x, y), c in ICONS[cp].items(): d.rectangle([(ox + x) * k, (oy + y) * k, (ox + x + 1) * k - 1, (oy + y + 1) * k - 1], fill=PAL[c])
    im.save(sys.argv[1])
else: build()
