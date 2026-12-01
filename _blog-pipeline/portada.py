"""Genera una portada de blog con la marca Malek.
Uso: python3 portada.py <slug> "<EYEBROW>" "<Titular corto>"
Guarda en ../public/images/blog/<slug>.jpg"""
import math, os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.abspath(__file__))
SITE = os.path.dirname(ROOT)
FONTS = "/tmp/fonts_ttf"

def ensure_fonts():
    os.makedirs(FONTS, exist_ok=True)
    from fontTools.ttLib import TTFont
    for name, f in {"gotham-medium":"GOTHAM-MEDIUM","gotham-bold":"GOTHAM-BOLD","gotham-black":"GOTHAM-BLACK"}.items():
        out = f"{FONTS}/{name}.ttf"
        if not os.path.exists(out):
            t = TTFont(f"{SITE}/public/fonts/{f}.woff2"); t.flavor = None; t.save(out)

def gradient(w, h, c1, c2, angle=110):
    base, top = Image.new("RGB", (w, h), c1), Image.new("RGB", (w, h), c2)
    mask = Image.new("L", (w, h)); px = mask.load()
    a = math.radians(angle); dx, dy = math.cos(a), math.sin(a)
    pr = [x*dx + y*dy for x, y in [(0,0),(w,0),(0,h),(w,h)]]; lo, hi = min(pr), max(pr)
    for y in range(h):
        for x in range(0, w, 2):
            v = int((x*dx + y*dy - lo) / (hi - lo) * 255); px[x, y] = v
            if x + 1 < w: px[x+1, y] = v
    base.paste(top, (0, 0), mask); return base

def wrap(draw, text, font, maxw):
    lines, cur = [], ""
    for word in text.split():
        t = (cur + " " + word).strip()
        if draw.textbbox((0,0), t, font=font)[2] <= maxw or not cur: cur = t
        else: lines.append(cur); cur = word
    return lines + ([cur] if cur else [])

def make(slug, eyebrow, headline):
    ensure_fonts()
    W, H = 1200, 675
    img = gradient(W, H, (0,74,107), (0,151,217)).convert("RGBA")
    ov = Image.new("RGBA", (W, H), (0,0,0,0)); o = ImageDraw.Draw(ov)
    o.polygon([(W*.62,0),(W,0),(W,H*.9),(W*.88,H)], fill=(255,255,255,18))
    o.polygon([(W*.78,0),(W,0),(W,H*.55)], fill=(255,255,255,14))
    img = Image.alpha_composite(img, ov); d = ImageDraw.Draw(img, "RGBA")
    px = 84
    d.rectangle([px, 150, px+5, 196], fill=(255,255,255))
    d.text((px+26, 150), eyebrow.upper(), font=ImageFont.truetype(f"{FONTS}/gotham-bold.ttf", 26), fill=(232,244,250))
    fh = ImageFont.truetype(f"{FONTS}/gotham-black.ttf", 54); y = 230
    for line in wrap(d, headline, fh, W - px*2 - 40):
        d.text((px, y), line, font=fh, fill=(255,255,255)); b = d.textbbox((0,0), line, font=fh); y += b[3]-b[1] + 20
    logo = Image.open(f"{SITE}/public/images/logo-malek-white.png").convert("RGBA")
    logo = logo.resize((190, int(logo.height * 190 / logo.width)))
    img.paste(logo, (px, H - logo.height - 60), logo)
    d.text((px, H-40), "malek.com.ar", font=ImageFont.truetype(f"{FONTS}/gotham-medium.ttf", 22), fill=(255,255,255,200))
    out = f"{SITE}/public/images/blog/{slug}.jpg"
    os.makedirs(os.path.dirname(out), exist_ok=True)
    img.convert("RGB").save(out, quality=88); print("ok", out)

if __name__ == "__main__":
    make(sys.argv[1], sys.argv[2], sys.argv[3])
