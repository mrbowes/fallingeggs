import sys; sys.argv=['x']
exec(open(__import__('os').path.join(__import__('os').path.dirname(__file__), 'titlelib.py')).read())
import re
src = open(__import__('os').path.join(__import__('os').path.dirname(__file__), '../../src/coop2d.js')).read()
blk = src[src.index('const MAPS = {'):src.index('const SHINY')]
MAPS = {k: re.findall(r"'([^']*)'", v) for k, v in re.findall(r"(\w+): \[(.*?)\]", blk.split('const PAL')[0], re.S)}
PALS = {k: {a: hx(b) for a, b in re.findall(r"(\w): '(#[0-9a-f]{6})'", v)} for k, v in re.findall(r"(\w+): \{([^}]*)\}", blk.split('const PAL')[1])}
def critter(c, name, x, y, flip=False):
    pal = dict(PALS[name]); pal['E'] = (29, 18, 8)
    rows = MAPS[name]
    sprite(c, rows, x, y, pal, flip)
    # little shadow
    for k in range(-5, 6):
        yy = y + len(rows); c.px(x + 7 + k, yy, hx(LAWN[season_at(x + 7 + k, c.w, yy)][2]))

SEAS = [('#9ee07f', '#7cc865'), ('#63c25a', '#4fa94a'), ('#e0a04a', '#c47f32'), ('#f2f7fc', '#cfdcea')]
def season_at(x, w, y=0):  # 0..3, with a small checker blend at each boundary
    t = (x + 4 * math.sin(y / 6) + 2 * math.sin(y / 2.3)) / w * 4
    k = int(t); f = t - k
    if f < 0.08 and k > 0 and (x + y) % 2: k -= 1
    return max(0, min(3, k))
def season_tree(c, x, y, kind):
    if kind == 3:  # snowy pine
        c.rect(x - 1, y - 4, 3, 5, INK); c.rect(x, y - 4, 1, 4, hx('#6a4a2c'))
        for i, (w, yy) in enumerate(((7, y - 6), (5, y - 10), (3, y - 14))):
            for k in range(5):
                hw = int(w * (k + 1) / 5)
                c.rect(x - hw - 1, yy - 4 + k, 2 * hw + 3, 1, INK)
            for k in range(5):
                hw = int(w * (k + 1) / 5)
                c.rect(x - hw, yy - 4 + k, 2 * hw + 1, 1, hx('#2f6d4a') if k > 1 else hx('#ffffff'))
        return
    canopy = {0: ('#d0668f', '#f29cc0', '#ffd0e4'), 1: ('#2f7d35', '#43a047', '#66c35a'), 2: ('#c4541f', '#e8873a', '#ffbf5a'), 4: ('#6a3fb0', '#9b6fe0', '#d2bdfc')}[kind]
    c.rect(x - 2, y - 7, 4, 8, INK); c.rect(x - 1, y - 7, 2, 7, hx('#7a4a2c'))
    cy = y - 12
    c.ellipse(x, cy, 8, 7, INK); c.ellipse(x, cy, 7, 6, hx(canopy[0])); c.ellipse(x - 1, cy - 1, 5, 4, hx(canopy[1])); c.ellipse(x - 2, cy - 2, 2, 2, hx(canopy[2]))
LAWN = [('#a6e88a', '#86d66c', '#68bd56', ['#ff9cc8', '#ffffff', '#ffd0e4']),
        ('#6fd36a', '#5cc05a', '#4a9e48', ['#ffd84a', '#ffffff', '#a98bff']),
        ('#ecc066', '#d9a24a', '#b57d32', ['#e8873a', '#c4541f', '#ffbf5a']),
        ('#ffffff', '#eef4fb', '#c9d8ea', ['#ffffff', '#dfeaf7', '#bcd0e6'])]
def seasonal_lawn(c, y0, rnd):
    for x in range(c.w):
        for y in range(y0, c.h):
            k = season_at(x, c.w, y); L = LAWN[k]
            c.px(x, y, hx(L[0] if y < y0 + 2 else L[1]))
    for _ in range(c.w // 2):
        x = rnd.randrange(c.w); y = rnd.randrange(y0 + 3, c.h)
        d = hx(LAWN[season_at(x, c.w, y)][2]); c.px(x, y, d); c.px(x, y - 1, d)
    for _ in range(c.w // 6):
        x = rnd.randrange(c.w); y = rnd.randrange(y0 + 2, c.h - 1)
        k = season_at(x, c.w, y); col = hx(rnd.choice(LAWN[k][3]))
        if k == 2:  # fallen leaves
            c.px(x, y, col); c.px(x + 1, y, col); c.px(x, y + 1, col)
        elif k == 3:  # snow sparkle
            c.px(x, y, hx('#bcd0e6'))
        else:
            c.px(x, y, col); c.px(x - 1, y + 1, col); c.px(x + 1, y + 1, col); c.px(x, y + 1, (255, 224, 102))

def seasons_backdrop(c, rnd):
    top = lambda x: int(90 - 4 * math.sin(x / 22) - 3 * math.sin(x / 9 + 1))
    for x in range(c.w):
        y0 = top(x); c.px(x, y0 - 1, INK)
        for y in range(y0, 113):
            k = season_at(x, c.w, y); c.px(x, y, hx(SEAS[k][0] if y < y0 + 3 else SEAS[k][1]))
    for x, k in ((10, 1), (32, 4), (196, 2), (214, 3), (232, 3)):
        season_tree(c, x, top(x) + 4, k)
    # drifting leaves over autumn, snow over winter, petals over spring
    r = random.Random(7)
    for _ in range(9):
        x, y = r.randrange(150, 200), r.randrange(30, 86)
        col = hx(r.choice(['#e8873a', '#c4541f', '#ffbf5a'])); c.px(x, y, col); c.px(x + 1, y, col); c.px(x, y + 1, col)
    for _ in range(16):
        x, y = r.randrange(204, 240), r.randrange(4, 92)
        c.px(x, y, (255, 255, 255)); c.px(x + 1, y, (225, 236, 248))
    for _ in range(7):
        x, y = r.randrange(2, 52), r.randrange(44, 86)
        c.px(x, y, hx('#ffb0d0')); c.px(x + 1, y, hx('#f29cc0'))
    # snow on the winter end of the fence happens after the fence is drawn

def logo():
    # chunky low-res logo, same pixel size for letters, outline and shadow
    m1 = word_mask('FALLING', 1); m2 = word_mask('EGGS', 2)
    W = m2.shape[1] + 8; L = Canvas(W, 36)
    letters(L, m1, (W - m1.shape[1]) // 2 - 1, 3, ['#fff6e0', '#ffe9c4'], shadow=1, hi='#ffffff')
    letters(L, m2, (W - m2.shape[1]) // 2 - 1, 15, ['#ffe066', '#ffd23c', '#f5b51f', '#e99a08'], shadow=1, hi='#fff6b8')
    return L

def tilted_egg(c, bx, by, rx, ry, th, base=(251, 245, 234)):
    """Egg whose bottom point rests at (bx, by), leaning clockwise by th."""
    cx, cy = bx + ry * math.sin(th), by - ry * math.cos(th)
    m = np.zeros((c.h, c.w), dtype=bool)
    for y in range(int(cy - ry - 2), int(cy + ry + 3)):
        for x in range(int(cx - ry - 2), int(cx + ry + 3)):
            dx, dy = x + 0.5 - cx, y + 0.5 - cy
            u = dx * math.cos(th) + dy * math.sin(th); v = (-dx * math.sin(th) + dy * math.cos(th)) / ry
            if abs(v) <= 1 and abs(u) <= rx * math.sqrt(1 - v * v) * (1 + 0.14 * v) and 0 <= x < c.w and 0 <= y < c.h: m[y, x] = True
    for yy, xx in zip(*np.where(outline(m))): c.px(xx, yy, INK)
    b = np.array(base); shade = tuple((b * 0.86).astype(int)); light = (255, 255, 255)
    for yy, xx in zip(*np.where(m)):
        dx, dy = xx + 0.5 - cx, yy + 0.5 - cy
        u = (dx * math.cos(th) + dy * math.sin(th)) / rx; v = (-dx * math.sin(th) + dy * math.cos(th)) / ry
        col = shade if u + v > 0.8 else base
        if (u + 0.4) ** 2 + (v + 0.45) ** 2 < 0.06: col = light
        c.px(xx, yy, col)

def option_f(scale_logo=2):
    c = Canvas(240, 140); rnd = random.Random(1)
    sky(c, '#6fc0ff', '#dff3ff')
    cloud(c, 28, 30, 1.2); cloud(c, 214, 20, 1.0); cloud(c, 40, 78, 0.6)
    seasonal_lawn(c, 112, rnd)
    seasons_backdrop(c, rnd)
    for x in range(4, 240, 9):
        c.rect(x - 1, 99, 5, 15, INK); c.rect(x, 100, 3, 13, hx('#fffaf2')); c.px(x + 1, 98, INK); c.px(x, 99, hx('#fffaf2')); c.px(x + 2, 99, hx('#fffaf2'))
    c.rect(0, 103, 240, 2, hx('#e3dccd')); c.rect(0, 109, 240, 2, hx('#e3dccd'))
    for x in range(4, 240, 9):
        if season_at(x, c.w) == 3: c.rect(x - 1, 97, 5, 2, (255, 255, 255)); c.px(x + 1, 96, (255, 255, 255))
    # logo, upscaled onto the scene
    L = logo(); big = np.kron(L.a, np.ones((scale_logo, scale_logo, 1), dtype=np.uint8))
    ox = (c.w - big.shape[1]) // 2; oy = 12
    for yy, xx in zip(*np.where(big[:, :, 3] > 0)): c.a[oy + yy, ox + xx] = big[yy, xx]
    # chick perched on the logo
    sprite(c, CHICK, ox + 41, oy - 7, CPAL)
    # an egg teetering on the top-right corner of the S, leaning off the edge
    tilted_egg(c, 180, 40, 4.2, 5.6, math.radians(38))
    for dx, dy in ((-3, -8), (-4, -6), (10, -9), (11, -7)): c.px(180 + dx, 39 + dy, INK)
    # falling egg with speed lines
    fx, fy = 200, 58
    for k, (dx, ln) in enumerate(((-4, 9), (0, 13), (4, 8))):
        for t in range(ln):
            if t % 4 != 3: c.px(fx + dx, fy - 14 - t - (k % 2) * 3, (255, 255, 255))
    egg(c, fx, fy, 5, 7, hx('#fbf5ea'))
    for (sx, sy) in ((fx - 9, fy - 2), (fx + 9, fy + 1)):
        c.px(sx, sy, (255, 246, 160)); c.px(sx - 1, sy, (255, 246, 160)); c.px(sx + 1, sy, (255, 246, 160)); c.px(sx, sy - 1, (255, 246, 160)); c.px(sx, sy + 1, (255, 246, 160))
    # eggs in front of the fence, on the grass
    # uncommon / rare hatchlings
    critter(c, 'penguin', 48, 108)
    critter(c, 'owlet', 92, 116, flip=True)
    critter(c, 'dino', 112, 109)
    critter(c, 'bunny', 155, 117, flip=True)
    critter(c, 'robo', 172, 110, flip=True)
    critter(c, 'turtle', 211, 112, flip=True)
    # nest under the falling egg, with a hatched shell in it
    nx, ny = 200, 128
    c.ellipse(nx, ny + 2, 15, 6, INK); c.ellipse(nx, ny + 2, 14, 5, hx('#8a5a2a'))
    c.ellipse(nx, ny - 1, 15, 4, INK); c.ellipse(nx, ny - 1, 14, 3, hx('#c99a5a'))
    c.ellipse(nx, ny - 1, 10, 2, hx('#5a3a1c'))
    for k in range(40):
        x = nx + rnd.randint(-13, 11); y = ny + rnd.randint(-2, 6)
        if ((x - nx) / 14) ** 2 + ((y - ny - 2) / 5.5) ** 2 > 1 or (abs(x - nx) < 9 and y < ny + 1): continue
        for t in range(rnd.randint(2, 4)): c.px(x + t, y - (t // 2), hx(rnd.choice(['#6b4426', '#a8743a', '#e8c04f'])))
    SH = (251, 245, 234)
    for x0, w in ((nx - 8, 6), (nx + 2, 6)):  # shell halves with zig-zag rims
        c.rect(x0 - 1, ny - 4, w + 2, 4, INK); c.rect(x0, ny - 3, w, 3, SH); c.rect(x0, ny - 1, w, 1, hx('#e3d8c2'))
        for k in range(0, w, 2): c.px(x0 + k, ny - 5, INK); c.px(x0 + k, ny - 4, SH)
    return c

print('ok')
c = option_f(); c.save(__import__('os').path.join(__import__('os').path.dirname(__file__), '../../public/title-banner.png'), 1)
