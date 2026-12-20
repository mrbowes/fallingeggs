# App splash screen: the pixel logo on plain sky, for @capacitor/assets (assets/splash.png, 2732x2732).
import os, sys
here = os.path.dirname(os.path.abspath(__file__))
sys.argv = ['x']
src = open(os.path.join(here, 'make_title.py')).read()
src = src[:src.index("here = __import__('os')")]  # definitions only, no drawing
os.chdir(here); exec(src)
from PIL import Image
L = logo()
img = Image.fromarray(L.a, 'RGBA').resize((L.w * 16, L.h * 16), Image.NEAREST)
out = os.path.join(here, '../../assets')
os.makedirs(out, exist_ok=True)
for name, bg in (('splash.png', (143, 208, 255, 255)), ('splash-dark.png', (143, 208, 255, 255))):
    S = Image.new('RGBA', (2732, 2732), bg)
    S.alpha_composite(img, ((2732 - img.width) // 2, (2732 - img.height) // 2))
    S.convert('RGB').save(os.path.join(out, name))
Image.open(os.path.join(here, '../../public/icons/icon-1024.png')).convert('RGB').save(os.path.join(out, 'icon-only.png'))
print('ok')
