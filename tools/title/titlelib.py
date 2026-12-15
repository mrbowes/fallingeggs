# Five pixel-art title options for Falling Eggs. Everything is drawn on small pixel canvases
# and scaled up with nearest-neighbour so the pixels stay crisp.
import numpy as np
from PIL import Image, ImageDraw
import math, random

INK = (59, 38, 20)
def hx(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

# ---------- a chunky pixel font (only the letters we need) ----------
G7 = {
 'F': ["#######", "#######", "##.....", "##.....", "######.", "######.", "##.....", "##.....", "##....."],
 'A': [".#####.", "#######", "##...##", "##...##", "#######", "#######", "##...##", "##...##", "##...##"],
 'L': ["##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "##.....", "#######", "#######"],
 'I': ["####", ".##.", ".##.", ".##.", ".##.", ".##.", ".##.", ".##.", "####"],
 'N': ["##...##", "###..##", "####.##", "#######", "##.####", "##..###", "##...##", "##...##", "##...##"],
 'G': [".#####.", "#######", "##.....", "##.....", "##.####", "##.####", "##...##", "#######", ".#####."],
 'E': ["#######", "#######", "##.....", "##.....", "######.", "######.", "##.....", "#######", "#######"],
 'S': [".######", "#######", "##.....", "######.", ".######", ".....##", ".....##", "#######", "######."],
}
def glyph(ch, scale=1, round_corners=False):
    g = np.array([[c == '#' for c in row] for row in G7[ch]], dtype=bool)
    g = np.kron(g, np.ones((scale, scale), dtype=bool))
    if round_corners and scale >= 2:
        h, w = g.shape
        out = g.copy()
        for y in range(h):
            for x in range(w):
                if not g[y, x]: continue
                up = y > 0 and g[y - 1, x]; dn = y < h - 1 and g[y + 1, x]
                lf = x > 0 and g[y, x - 1]; rt = x < w - 1 and g[y, x + 1]
                if (not up and not lf) or (not up and not rt) or (not dn and not lf) or (not dn and not rt): out[y, x] = False
        g = out
    return g
def word_mask(text, scale=1, gap=1, round_corners=False):
    gs = [glyph(c, scale, round_corners) for c in text]
    h = gs[0].shape[0]; w = sum(g.shape[1] for g in gs) + gap * scale * (len(gs) - 1)
    m = np.zeros((h, w), dtype=bool); x = 0
    for g in gs: m[:, x:x + g.shape[1]] |= g; x += g.shape[1] + gap * scale
    return m

# ---------- canvas helpers ----------
class Canvas:
    def __init__(s, w, h): s.w, s.h = w, h; s.a = np.zeros((h, w, 4), dtype=np.uint8)
    def px(s, x, y, c, alpha=255):
        x, y = int(x), int(y)
        if 0 <= x < s.w and 0 <= y < s.h:
            if alpha >= 255: s.a[y, x] = (*c, 255)
            else:
                o = s.a[y, x, :3].astype(float); k = alpha / 255
                s.a[y, x, :3] = (o * (1 - k) + np.array(c) * k).astype(np.uint8); s.a[y, x, 3] = 255
    def rect(s, x, y, w, h, c):
        for yy in range(int(y), int(y + h)):
            for xx in range(int(x), int(x + w)): s.px(xx, yy, c)
    def ellipse(s, cx, cy, rx, ry, c):
        for yy in range(int(cy - ry), int(cy + ry) + 1):
            for xx in range(int(cx - rx), int(cx + rx) + 1):
                if ((xx - cx + 0.5) / rx) ** 2 + ((yy - cy + 0.5) / ry) ** 2 <= 1: s.px(xx, yy, c)
    def mask(s, m, ox, oy, fill):
        h, w = m.shape
        for y in range(h):
            for x in range(w):
                if m[y, x]: s.px(ox + x, oy + y, fill(x, y, w, h) if callable(fill) else fill)
    def save(s, path, scale):
        Image.fromarray(s.a, 'RGBA').resize((s.w * scale, s.h * scale), Image.NEAREST).save(path)

def outline(m, r=1):
    h, w = m.shape; o = np.zeros_like(m)
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if abs(dx) + abs(dy) > r + (1 if r > 1 else 0): continue
            sh = np.zeros_like(m)
            sh[max(0, dy):h + min(0, dy), max(0, dx):w + min(0, dx)] = m[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)]
            o |= sh
    return o & ~m
def pad(m, p): return np.pad(m, p)

def sky(c, top, bot, band=4):
    t0, t1 = hx(top), hx(bot)
    for y in range(c.h):
        t = min(1, (y // band) * band / max(1, c.h * 0.85))
        col = tuple(round(t0[i] + (t1[i] - t0[i]) * t) for i in range(3))
        c.rect(0, y, c.w, 1, col)
def cloud(c, cx, cy, s=1.0, col=(255, 255, 255), shade=(214, 236, 250), ink=None):
    parts = [(0, 0, 9, 5), (-8, 2, 6, 4), (8, 2, 7, 4), (3, -3, 6, 4)]
    m = np.zeros((c.h, c.w), dtype=bool)
    for dx, dy, rx, ry in parts:
        rx *= s; ry *= s
        for yy in range(int(cy + dy * s - ry), int(cy + dy * s + ry) + 1):
            for xx in range(int(cx + dx * s - rx), int(cx + dx * s + rx) + 1):
                if 0 <= xx < c.w and 0 <= yy < c.h and ((xx - cx - dx * s) / rx) ** 2 + ((yy - cy - dy * s) / ry) ** 2 <= 1: m[yy, xx] = True
    if ink: 
        for yy, xx in zip(*np.where(outline(m))): c.px(xx, yy, ink)
    ys, xs = np.where(m)
    bottom = ys.max() if len(ys) else 0
    for yy, xx in zip(ys, xs): c.px(xx, yy, shade if yy > bottom - 2.5 * s else col)
def grass_strip(c, y0, rnd, top='#6fd36a', mid='#5cc05a', dark='#4fae4e', ink=None):
    c.rect(0, y0, c.w, c.h - y0, hx(mid))
    c.rect(0, y0, c.w, 2, hx(top))
    if ink: c.rect(0, y0 - 1, c.w, 1, ink)
    for _ in range(c.w // 3):
        x = rnd.randrange(c.w); y = rnd.randrange(y0 + 3, c.h)
        c.px(x, y, hx(dark)); c.px(x, y - 1, hx(dark))
    for _ in range(c.w // 10):
        x = rnd.randrange(c.w); y = rnd.randrange(y0 + 2, c.h - 1)
        col = rnd.choice([(255, 107, 157), (255, 216, 74), (255, 255, 255), (169, 139, 255)])
        c.px(x, y, col); c.px(x - 1, y + 1, col); c.px(x + 1, y + 1, col); c.px(x, y + 1, (255, 224, 102))

CHICK = ['....BB....', '...BBBB...', '..BBBBBB..', '..BBBEBBK.', '..BBBBBBKK', '.BBBBBBBB.', 'BBBDDBBBBB', 'BBDDDBBBBB', 'BBBDDBBBBB', '.BBBBBBBB.', '..BBBBBB..', '..L...L...', '.LL..LL...']
def sprite(c, rows, ox, oy, pal, flip=False):
    h = len(rows); w = len(rows[0])
    m = np.array([[ch != '.' for ch in r] for r in rows])
    if flip: m = m[:, ::-1]; rows = [r[::-1] for r in rows]
    for yy, xx in zip(*np.where(outline(pad(m, 1)))): c.px(ox + xx - 1, oy + yy - 1, INK)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            if ch != '.': c.px(ox + x, oy + y, pal.get(ch, (255, 0, 255)))
CPAL = {'B': hx('#ffd93b'), 'D': hx('#f0b820'), 'E': (29, 18, 8), 'K': hx('#ff8a1e'), 'L': hx('#ff8a1e')}
def egg(c, cx, cy, rx, ry, base, spots=None, rnd=None, crack=False):
    m = np.zeros((c.h, c.w), dtype=bool)
    for yy in range(int(cy - ry) - 1, int(cy + ry) + 2):
        v = (yy - cy) / ry
        if abs(v) > 1: continue
        half = rx * math.sqrt(1 - v * v) * (1 + 0.14 * v)
        for xx in range(int(cx - half) - 1, int(cx + half) + 2):
            if abs(xx - cx + 0.5) <= half and 0 <= xx < c.w and 0 <= yy < c.h: m[yy, xx] = True
    for yy, xx in zip(*np.where(outline(m))): c.px(xx, yy, INK)
    b = np.array(base); shade = tuple((b * 0.86).astype(int)); light = tuple(np.minimum(255, b + 30).astype(int))
    for yy, xx in zip(*np.where(m)):
        nx, ny = (xx - cx) / rx, (yy - cy) / ry
        col = shade if nx + ny > 0.8 else base
        if (nx + 0.45) ** 2 + (ny + 0.5) ** 2 < 0.05: col = light
        c.px(xx, yy, col)
    if spots and rnd:
        ys, xs = np.where(m)
        for i in rnd.sample(range(len(xs)), max(1, len(xs) // 40)): c.px(xs[i], ys[i], spots)
    if crack:
        x, y = int(cx - rx * 0.9), int(cy - ry * 0.25)
        for k in range(int(rx * 1.1)):
            c.px(x + k, y + (1 if k % 3 == 1 else 0) - (1 if k % 3 == 2 else 0), INK)
    return m
def barn(c, x, y, s=1):
    # tiny red coop, 3/4 view
    w, h = 18 * s, 10 * s
    c.rect(x - 1, y - 1, w + 2, h + 2, INK); c.rect(x, y, w, h, hx('#c8493f'))
    for k in range(0, w, 3 * s): c.rect(x + k, y, 1, h, hx('#b13c33'))
    c.rect(x, y, s, h, hx('#fff6e0')); c.rect(x + w - s, y, s, h, hx('#fff6e0'))
    c.rect(x + w // 2 - 2 * s, y + h - 6 * s, 4 * s, 6 * s, INK); c.rect(x + w // 2 - 2 * s + 1, y + h - 6 * s + 1, 4 * s - 2, 6 * s - 1, hx('#4a2c18'))
    for k in range(0, 8 * s):
        c.rect(x - 2 + k, y - 1 - k, w + 4 - 2 * k, 1, INK)
        c.rect(x - 1 + k, y - 1 - k, w + 2 - 2 * k, 1, hx('#7a3f22') if k % 2 else hx('#8a4a2a'))
def tree(c, x, y, s=1, blossom=False):
    c.rect(x - 1 * s - 1, y - 6 * s, 2 * s + 2, 6 * s + 1, INK); c.rect(x - 1 * s, y - 6 * s + 1, 2 * s, 6 * s, hx('#7a4a2c'))
    dark, mid, lite = (hx('#d0668f'), hx('#f29cc0'), hx('#ffd0e4')) if blossom else (hx('#2f7d35'), hx('#43a047'), hx('#66c35a'))
    cy = y - 6 * s - 5 * s
    c.ellipse(x, cy, 7 * s + 1, 6 * s + 1, INK); c.ellipse(x, cy, 7 * s, 6 * s, dark); c.ellipse(x - s, cy - s, 5 * s, 4 * s, mid); c.ellipse(x - 2 * s, cy - 2 * s, 2 * s, 2 * s, lite)

def letters(c, m, ox, oy, colors, ink=INK, shadow=2, thick=1, hi=None):
    """Draw a word mask with banded fill (colors top->bottom), outline and drop shadow."""
    mm = pad(m, thick + shadow + 1)
    o = outline(mm, thick)
    sh = np.zeros_like(mm); sh[shadow:, shadow:] = (mm | o)[:-shadow, :-shadow]
    sh &= ~(mm | o)
    P = thick + shadow + 1
    for yy, xx in zip(*np.where(sh)): c.px(ox + xx - P, oy + yy - P, ink)
    for yy, xx in zip(*np.where(o)): c.px(ox + xx - P, oy + yy - P, ink)
    h = m.shape[0]
    for yy, xx in zip(*np.where(m)):
        band = min(len(colors) - 1, int(yy / h * len(colors)))
        col = hx(colors[band])
        # top-left highlight on each stroke
        if hi and (yy == 0 or not m[yy - 1, xx]) : col = hx(hi)
        c.px(ox + xx, oy + yy, col)

def center_x(c, m): return (c.w - m.shape[1]) // 2

OUT = '/home/claude/titles'

# ===== A: Coop sign (mid-res) =====
def option_a():
    c = Canvas(240, 140); rnd = random.Random(1)
    sky(c, '#6fc0ff', '#dff3ff')
    cloud(c, 34, 22, 1.2); cloud(c, 205, 30, 1.0); cloud(c, 150, 12, 0.7)
    grass_strip(c, 112, rnd, ink=None)
    # fence behind the sign
    for x in range(4, 240, 9):
        c.rect(x - 1, 99, 5, 15, INK); c.rect(x, 100, 3, 13, hx('#fffaf2')); c.px(x + 1, 98, INK); c.px(x, 99, hx('#fffaf2')); c.px(x + 2, 99, hx('#fffaf2'))
    c.rect(0, 103, 240, 2, hx('#e3dccd')); c.rect(0, 109, 240, 2, hx('#e3dccd'))
    # sign posts
    for px_ in (52, 184):
        c.rect(px_ - 1, 80, 7, 40, INK); c.rect(px_, 80, 5, 39, hx('#a86e3e')); c.rect(px_, 80, 1, 39, hx('#c98b55'))
    # planks
    def plank(x, y, w, h):
        c.rect(x - 1, y - 1, w + 2, h + 2, INK)
        c.rect(x, y, w, h, hx('#c98b55'))
        for yy in range(y + 3, y + h, 5): c.rect(x + 2, yy, w - 4, 1, hx('#b8793f'))
        c.rect(x, y, w, 1, hx('#e0a874'))
        for nx, ny in ((x + 3, y + 3), (x + w - 4, y + 3), (x + 3, y + h - 4), (x + w - 4, y + h - 4)): c.px(nx, ny, (90, 70, 60)); c.px(nx, ny - 1, (150, 140, 130))
    plank(46, 30, 148, 26); plank(36, 58, 168, 42)
    m1 = word_mask('FALLING', 2); m2 = word_mask('EGGS', 3)
    letters(c, m1, center_x(c, m1), 35, ['#fff6e0', '#fff1d0'], shadow=1)
    letters(c, m2, center_x(c, m2), 64, ['#ffe066', '#ffc93c', '#f29f05'], shadow=2, hi='#fff3a8')
    # chick peeking over the sign, egg at the base
    sprite(c, CHICK, 176, 18, CPAL, flip=True)
    egg(c, 210, 104, 6, 8, hx('#fbf5ea'), crack=True)
    egg(c, 22, 106, 5, 6.5, hx('#d9a073'), spots=hx('#b97c4f'), rnd=rnd)
    c.save(f'{OUT}/title-a-coop-sign.png', 4)

# ===== B: Floating island (chunky low-res) =====
def option_b():
    c = Canvas(128, 76); rnd = random.Random(2)
    sky(c, '#5fb4f5', '#d6f0ff', band=3)
    cloud(c, 18, 12, 0.6); cloud(c, 108, 20, 0.55); cloud(c, 70, 6, 0.4)
    m1 = word_mask('FALLING', 1); m2 = word_mask('EGGS', 2)
    letters(c, m1, center_x(c, m1), 4, ['#fff6e0'], shadow=1)
    letters(c, m2, center_x(c, m2), 15, ['#ffd93b', '#f2b220'], shadow=1, hi='#fff3a8')
    # island
    cx, top = 64, 56
    for y in range(top, 76):
        w = 34 if y < top + 4 else 34 - (y - top - 4) * 1.7
        if w <= 0: continue
        for x in range(int(cx - w), int(cx + w) + 1):
            if y < top + 4: col = hx('#6fd36a') if (x + y) % 4 else hx('#4fae4e')
            else: col = hx('#b5835a') if (x * 3 + y) % 5 else hx('#9a6a44')
            c.px(x, y, col)
        c.px(cx - w - 1, y, INK); c.px(cx + w + 1, y, INK)
    c.rect(cx - 34, top - 1, 69, 1, INK)
    barn(c, 74, 46, 1)
    tree(c, 42, 56, 1, blossom=True)
    egg(c, 60, 51, 3, 4, hx('#fbf5ea'))
    for k in range(3): c.px(53 - k * 2, 50 + k % 2, (255, 255, 255))   # motion dashes
    for x in (93, 97, 101):
        c.rect(x, 50, 1, 6, INK); c.px(x, 49, (255, 250, 242))
    c.rect(92, 52, 11, 1, (255, 250, 242))
    c.save(f'{OUT}/title-b-floating-island.png', 8)

# ===== C: Cloud letters =====
def option_c():
    c = Canvas(240, 130); rnd = random.Random(3)
    sky(c, '#8fd3ff', '#fff1d8', band=4)
    # sun peeking
    c.ellipse(222, 18, 13, 13, INK); c.ellipse(222, 18, 12, 12, hx('#ffd23c')); c.ellipse(219, 15, 7, 7, hx('#ffe680'))
    for a in range(12):
        ang = a * math.pi / 6; 
        for r in range(16, 20): c.px(222 + math.cos(ang) * r, 18 + math.sin(ang) * r, hx('#ffd23c'))
    c.rect(217, 17, 2, 3, INK); c.rect(225, 17, 2, 3, INK); c.px(220, 22, INK); c.px(221, 23, INK); c.px(222, 23, INK); c.px(223, 22, INK)
    grass_strip(c, 116, rnd)
    for x in (30, 70, 160, 220): tree(c, x, 117, 1, blossom=x in (70, 220))
    def puffy(text, scale, oy):
        m = word_mask(text, scale)
        m = pad(m, 3)
        # bumps: dilate with a round brush so letters look puffy
        p = m.copy()
        ys, xs = np.where(m)
        for yy, xx in zip(ys, xs):
            if (yy + xx) % 3 == 0:
                for dy in range(-2, 3):
                    for dx in range(-2, 3):
                        if dx * dx + dy * dy <= 4 and 0 <= yy + dy < p.shape[0] and 0 <= xx + dx < p.shape[1]: p[yy + dy, xx + dx] = True
        ox = (c.w - p.shape[1]) // 2
        o = outline(p)
        sh = np.zeros_like(p); sh[2:, 1:] = (p | o)[:-2, :-1]; sh &= ~(p | o)
        for yy, xx in zip(*np.where(sh)): c.px(ox + xx, oy + yy, hx('#9cc3e6'))
        for yy, xx in zip(*np.where(o)): c.px(ox + xx, oy + yy, hx('#3f6f9e'))
        h = p.shape[0]
        for yy, xx in zip(*np.where(p)):
            below = yy + 2 < h and not p[yy + 2, xx]
            col = hx('#cfe6f7') if below else ((255, 255, 255) if yy > 0 and p[yy - 1, xx] else hx('#ffffff'))
            c.px(ox + xx, oy + yy, col)
        return ox, p
    puffy('FALLING', 3, 16)
    puffy('EGGS', 4, 54)
    # a little egg floating down on a balloon
    c.rect(40, 30, 1, 22, INK)
    c.ellipse(40, 24, 6, 7, INK); c.ellipse(40, 24, 5, 6, hx('#ff6b9d')); c.px(38, 21, (255, 255, 255)); c.px(38, 22, (255, 255, 255))
    egg(c, 40, 58, 4, 5.5, hx('#aee3df'), spots=hx('#6aa9a5'), rnd=rnd)
    sprite(c, CHICK, 186, 102, CPAL)
    c.save(f'{OUT}/title-c-cloud-letters.png', 4)

# ===== D: Sunny bubble letters with chick and coop (higher res) =====
def option_d():
    c = Canvas(360, 170); rnd = random.Random(4)
    sky(c, '#5fb4f5', '#e3f6ff', band=5)
    for x, y, s in ((40, 24, 1.6), (320, 40, 1.3), (180, 14, 1.0), (260, 18, 0.8)): cloud(c, x, y, s, ink=hx('#b9d9ef'))
    # rolling hills
    for i, (col, base, amp, ph) in enumerate((('#86d362', 128, 10, 0.4), ('#6fd36a', 140, 8, 2.0))):
        for x in range(c.w):
            y = int(base - amp * math.sin(x / 50 + ph))
            c.rect(x, y, 1, c.h - y, hx(col))
            c.px(x, y - 1, hx('#4f9a38'))
    grass_rnd = random.Random(9)
    for _ in range(80):
        x = grass_rnd.randrange(c.w); y = grass_rnd.randrange(142, 170)
        col = grass_rnd.choice([(255, 107, 157), (255, 216, 74), (255, 255, 255)])
        c.px(x, y, col); c.px(x - 1, y + 1, col); c.px(x + 1, y + 1, col); c.px(x, y + 1, (255, 224, 102))
    barn(c, 292, 112, 2)
    tree(c, 34, 142, 2); tree(c, 256, 132, 1, blossom=True)
    for x in range(200, 286, 7):
        c.rect(x - 1, 130, 4, 12, INK); c.rect(x, 131, 2, 10, hx('#fffaf2'))
    c.rect(198, 134, 88, 1, hx('#e3dccd')); c.rect(198, 138, 88, 1, hx('#e3dccd'))
    m1 = word_mask('FALLING', 4, round_corners=True); m2 = word_mask('EGGS', 6, round_corners=True)
    letters(c, m1, center_x(c, m1), 14, ['#fff6e0', '#fff0cc', '#ffe3a8'], thick=2, shadow=3, hi='#ffffff')
    letters(c, m2, center_x(c, m2), 62, ['#ffe066', '#ffd23c', '#ffbf2e', '#f29f05'], thick=2, shadow=4, hi='#fff6b8')
    # chick perched on the top of the first L, egg tucked against the S
    sprite(c, CHICK, center_x(c, m1) + 66, 2, CPAL)
    egg(c, 72, 134, 7, 9, hx('#fbf5ea'), crack=True)
    for k in range(4): c.px(60 - k * 3, 132 + (k % 2), (255, 255, 255))
    for k, (x, y) in enumerate(((60, 70), (300, 80), (110, 10), (240, 58))):
        col = (255, 246, 160); c.px(x, y, col); c.px(x - 1, y, col); c.px(x + 1, y, col); c.px(x, y - 1, col); c.px(x, y + 1, col)
    c.save(f'{OUT}/title-d-sunny-bubble.png', 3)

# ===== E: Banner and eggs in a nest =====
def option_e():
    c = Canvas(240, 140); rnd = random.Random(5)
    sky(c, '#7ec8ff', '#e3f6ff')
    cloud(c, 30, 20, 1.0); cloud(c, 212, 16, 1.1); cloud(c, 120, 8, 0.6)
    grass_strip(c, 118, rnd)
    # ribbon banner
    bx0, bx1, by = 40, 200, 18
    for x in range(bx0, bx1):
        wave = int(2 * math.sin((x - bx0) / 160 * math.pi * 2))
        c.rect(x, by + wave - 1, 1, 22, INK)
        c.rect(x, by + wave, 1, 20, hx('#e8493f') if 2 < (x - bx0) < 158 else hx('#c8302a'))
        c.px(x, by + wave + 2, hx('#ff6b6b'))
    for sx, d in ((bx0, -1), (bx1, 1)):  # ribbon tails
        for k in range(12):
            c.rect(sx + d * k, by + 6, 1, 16 - abs(6 - k) if k < 10 else 10, hx('#b8262a'))
    m1 = word_mask('FALLING', 2)
    letters(c, m1, center_x(c, m1), 20, ['#fff6e0', '#ffeccc'], shadow=1)
    # nest
    nx, ny = 120, 112
    c.ellipse(nx, ny, 86, 14, INK); c.ellipse(nx, ny, 85, 13, hx('#a8743a'))
    for k in range(70):
        x = nx + rnd.randint(-82, 82); y = ny + rnd.randint(-10, 10)
        for t in range(rnd.randint(3, 7)): c.px(x + t, y + (t // 3), hx(rnd.choice(['#8a5a2a', '#c99a5a', '#e8c04f'])))
    # four eggs, one letter each, in the game's shell colours
    shells = [('#fbf5ea', None), ('#d9a073', '#b97c4f'), ('#aee3df', '#6aa9a5'), ('#f1e2c5', '#6b4426')]
    for i, ch in enumerate('EGGS'):
        cx = 66 + i * 36; cy = 82 + (i % 2) * 3
        base, sp = shells[i]
        egg(c, cx, cy, 15, 20, hx(base), spots=hx(sp) if sp else None, rnd=rnd)
        g = glyph(ch, 2)
        gx, gy = cx - g.shape[1] // 2, cy - g.shape[0] // 2 + 2
        for yy, xx in zip(*np.where(g)): c.px(gx + xx, gy + yy, INK)
    c.ellipse(nx, ny + 4, 84, 8, INK); c.ellipse(nx, ny + 4, 83, 7, hx('#8a5a2a'))
    for k in range(50):
        x = nx + rnd.randint(-80, 80); y = ny + rnd.randint(0, 9)
        for t in range(rnd.randint(3, 8)): c.px(x + t, y - (t // 4), hx(rnd.choice(['#a8743a', '#c99a5a', '#e8c04f'])))
    sprite(c, CHICK, 206, 86, CPAL)
    c.save(f'{OUT}/title-e-egg-nest.png', 4)

