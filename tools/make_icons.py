from PIL import Image, ImageDraw, ImageFont
import sys
out = sys.argv[1]
def font(size):
    for p in ["/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf", "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf"]:
        try: return ImageFont.truetype(p, size)
        except OSError: pass
    return ImageFont.load_default()
def icon(S, pad_frac=0.0, rounded=True):
    img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    navy, navy2, gold = (29, 43, 100), (45, 63, 143), (224, 165, 38)
    # gradient background
    bg = Image.new("RGBA", (S, S))
    for y in range(S):
        t = y / S
        c = tuple(int(navy[i] * (1 - t) + navy2[i] * t) for i in range(3)) + (255,)
        ImageDraw.Draw(bg).line([(0, y), (S, y)], fill=c)
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle([0, 0, S - 1, S - 1], radius=int(S * 0.22) if rounded else 0, fill=255)
    img.paste(bg, (0, 0), mask)
    d = ImageDraw.Draw(img)
    inner = S * (1 - 2 * pad_frac); o = S * pad_frac
    # open book
    bw, bh = inner * 0.62, inner * 0.26
    cx, by = S / 2, o + inner * 0.60
    d.polygon([(cx, by), (cx - bw / 2, by - bh * 0.25), (cx - bw / 2, by + bh * 0.75), (cx, by + bh)], fill=(255, 255, 255))
    d.polygon([(cx, by), (cx + bw / 2, by - bh * 0.25), (cx + bw / 2, by + bh * 0.75), (cx, by + bh)], fill=(236, 239, 250))
    d.line([(cx, by), (cx, by + bh)], fill=navy, width=max(2, int(S * 0.008)))
    # cross
    cw = inner * 0.075; ch = inner * 0.36; top = o + inner * 0.14
    d.rectangle([cx - cw / 2, top, cx + cw / 2, top + ch], fill=gold)
    arm_y = top + ch * 0.28
    d.rectangle([cx - ch * 0.32, arm_y, cx + ch * 0.32, arm_y + cw], fill=gold)
    # text
    f = font(int(inner * 0.13))
    txt = "BCC"
    tw = d.textlength(txt, font=f)
    d.text((cx - tw / 2, o + inner * 0.86 - inner * 0.07), txt, font=f, fill=gold)
    return img
icon(512).save(f"{out}/icon-512.png")
icon(192).save(f"{out}/icon-192.png")
icon(512, 0.12, rounded=False).save(f"{out}/maskable-512.png")
a = icon(180, 0.0, rounded=False); a.save(f"{out}/apple-touch-icon.png")
