"""Regenerate the Wordle Party icon family; requires Pillow."""
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / "assets/images"
PUBLIC = ROOT / "public"
BG = (8, 32, 26)
RESAMPLE = Image.Resampling.LANCZOS

def canvas():
    return Image.new("RGBA", (1024, 1024))

def background():
    im = Image.new("RGB", (1024, 1024))
    draw = ImageDraw.Draw(im)
    top, bottom = (15, 53, 42), (5, 25, 22)
    for y in range(1024):
        rgb = tuple(round(a+(b-a)*y/1023) for a,b in zip(top,bottom))
        draw.line((0, y, 1023, y), fill=rgb)
    return im

# Five Wordle tiles form a W. Default tile silhouettes remain distinct at 16 px.
tiles = [(212, 276, "#3BB980"), (432, 276, "#D6B85A"), (652, 276, "#3BB980"),
         (322, 522, "#BFF4C8"), (542, 522, "#BFF4C8")]

def glyph(scale=1, mono=False):
    im = canvas()
    draw = ImageDraw.Draw(im)
    for x, y, color in tiles:
        box = ((x-512)*scale+512, (y-475)*scale+512,
               (x+160-512)*scale+512, (y+175-475)*scale+512)
        if not mono:
            draw.rounded_rectangle(tuple(v+7*scale if i%2 else v for i,v in enumerate(box)),
                                   radius=32*scale, fill=(1, 16, 11, 160))
        draw.rounded_rectangle(box, radius=32*scale, fill="white" if mono else color)
    return im

def flat(scale):
    im = background().convert("RGBA")
    im.alpha_composite(glyph(scale))
    return im.convert("RGB")

def save(im, path, size=1024):
    if size != 1024:
        im = im.resize((size,size), RESAMPLE)
    im.save(path, optimize=True)

save(flat(1.18), ASSETS / "icon.png")
save(glyph(.79), ASSETS / "android-icon-foreground.png")
save(background(), ASSETS / "android-icon-background.png")
save(glyph(.79, mono=True), ASSETS / "android-icon-monochrome.png")
save(glyph(1.34), ASSETS / "splash-icon.png")
save(flat(1.30), ASSETS / "favicon.png", 96)
save(flat(1.30), PUBLIC / "favicon.png", 96)
for sz in (192, 512):
    save(flat(1.18), PUBLIC / "icons" / f"wordle-tile-v1-{sz}.png", sz)
save(flat(1.18), PUBLIC / "icons" / "wordle-tile-v1-180.png", 180)
save(flat(.86), PUBLIC / "icons" / "wordle-tile-v1-maskable-512.png", 512)
save(flat(1.30), PUBLIC / "icons" / "wordle-tile-v1-96.png", 96)
