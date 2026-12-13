# Pixel-art app icon: a cracked, smiling egg on a floating island in the sky (64x64 grid, scaled up crisp).
from PIL import Image
import math, random
N = 64
img = Image.new('RGB', (N, N))
px = img.load()
INK = (59, 38, 20)
def hexc(h): return tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
# sky: banded gradient
top, bot = hexc('#5fb4f5'), hexc('#d6f0ff')
for y in range(N):
    t = min(1, (y // 4) * 4 / (N - 12))
    c = tuple(round(top[i] + (bot[i] - top[i]) * t) for i in range(3))
    for x in range(N): px[x, y] = c
# clouds
def blob(cx, cy, r, col):
    for y in range(-r, r + 1):
        for x in range(-r * 2, r * 2 + 1):
            if (x / 2) ** 2 + y ** 2 <= r * r and 0 <= cx + x < N and 0 <= cy + y < N: px[cx + x, cy + y] = col
for cx, cy, r in [(9, 10, 3), (14, 9, 4), (19, 11, 2), (50, 17, 3), (55, 16, 2)]:
    blob(cx, cy, r, (255, 255, 255))
# floating island
grass, grass2, dirt, dirt2 = hexc('#6fd36a'), hexc('#4fae4e'), hexc('#b5835a'), hexc('#9a6a44')
for y in range(51, 64):
    w = 22 - max(0, (y - 55)) * 2.4 if y >= 55 else 22
    for x in range(N):
        dx = abs(x - 32)
        if dx <= w:
            if y < 55: px[x, y] = grass if (x + y) % 5 else grass2
            else: px[x, y] = dirt if (x * 3 + y) % 7 else dirt2
        if dx <= w + 1 and dx > w - 0.01 and y >= 51: px[x, y] = INK
for x in range(10, 55):
    if abs(x - 32) <= 23: px[x, 50] = INK
# egg
cx, cy, rx, ry = 32, 30, 15.5, 20
def inside(x, y):
    v = (y - cy) / ry
    if abs(v) > 1: return False
    half = rx * math.sqrt(max(0, 1 - v * v)) * (1 + 0.14 * v)
    return abs(x - cx + 0.5) <= half
shell, light, shade = hexc('#fff6e0'), hexc('#ffffff'), hexc('#ead9b6')
for y in range(N):
    for x in range(N):
        if inside(x, y):
            nx, ny = (x - cx) / rx, (y - cy) / ry
            c = shell
            if nx + ny > 0.75: c = shade
            if (nx + 0.45) ** 2 + (ny + 0.5) ** 2 < 0.06: c = light
            px[x, y] = c
for y in range(N):
    for x in range(N):
        if not inside(x, y) and any(inside(x + dx, y + dy) for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))):
            px[x, y] = INK
# speckles
for sx, sy in [(38, 18), (41, 30), (23, 38), (36, 44)]:
    px[sx, sy] = hexc('#d9b98a')
# crack (zigzag from the left edge)
crack = [(17, 24), (18, 24), (19, 25), (20, 26), (21, 25), (22, 24), (23, 25), (24, 26), (25, 27), (26, 26), (27, 25), (28, 26)]
for x, y in crack: px[x, y] = INK
px[22, 23] = INK; px[23, 22] = INK
# face
for ex in (26, 37):
    for dy in range(3): px[ex, 33 + dy] = INK; px[ex + 1, 33 + dy] = INK
    px[ex + 1, 33] = (255, 255, 255)
blush = hexc('#ff9ab0')
for bx in (23, 24, 25, 38, 39, 40): px[bx, 37] = blush
for x, y in [(30, 38), (31, 39), (32, 39), (33, 38)]: px[x, y] = INK
# shadow under the egg
for x in range(22, 43):
    if px[x, 51] != INK: px[x, 51] = grass2
out = '/home/claude/fallingeggs/public/icons'
big = img.resize((1024, 1024), Image.NEAREST)
big.save(f'{out}/icon-1024.png')
img.resize((512, 512), Image.NEAREST).save(f'{out}/icon-512.png')
img.resize((192, 192), Image.NEAREST).save(f'{out}/icon-192.png')
img.resize((192, 192), Image.NEAREST).resize((180, 180), Image.LANCZOS).save(f'{out}/apple-touch-icon.png')
img.resize((192, 192), Image.NEAREST).resize((32, 32), Image.LANCZOS).save(f'{out}/favicon-32.png')
print('ok')
