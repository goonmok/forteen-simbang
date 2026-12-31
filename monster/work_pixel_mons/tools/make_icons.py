#!/usr/bin/env python3
"""Generate 폴틴 몬스터 app icons (violet -> red gradient + white monster head)."""
from PIL import Image, ImageDraw
import numpy as np
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
os.makedirs(OUT, exist_ok=True)

INK = (26, 21, 38, 255)
WHITE = (255, 255, 255, 255)
RED = (255, 61, 90, 255)


def gradient(size, c1, c2, c3):
    y, x = np.mgrid[0:size, 0:size].astype(np.float32) / (size - 1)
    t = np.clip((x + y) / 2.0, 0, 1)
    c1 = np.array(c1, dtype=np.float32)
    c2 = np.array(c2, dtype=np.float32)
    c3 = np.array(c3, dtype=np.float32)
    out = np.zeros((size, size, 3), dtype=np.float32)
    lo = t < 0.5
    tt = np.where(lo, t * 2, (t - 0.5) * 2)[..., None]
    out = np.where(lo[..., None], c1 * (1 - tt) + c2 * tt, c2 * (1 - tt) + c3 * tt)
    return Image.fromarray(out.astype(np.uint8), 'RGB').convert('RGBA')


def draw_icon(size, scale=1.0):
    img = gradient(size, (91, 52, 217), (123, 75, 255), (255, 61, 90))
    d = ImageDraw.Draw(img)
    cx, cy = size / 2, size / 2
    s = size * scale

    def P(x, y):
        return (cx + x * s, cy + y * s)

    lw = max(2, int(round(size * 0.022)))
    # soft glow behind head
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    r = s * 0.36
    gd.ellipse([cx - r, cy - r + s * 0.02, cx + r, cy + r + s * 0.02], fill=(255, 255, 255, 46))
    img = Image.alpha_composite(img, glow)
    d = ImageDraw.Draw(img)

    # horns
    for sign in (-1, 1):
        base1 = P(sign * 0.13, -0.24)
        tip = P(sign * 0.30, -0.43)
        base2 = P(sign * 0.33, -0.16)
        d.polygon([base1, tip, base2], fill=WHITE, outline=INK)
        d.line([base1, tip, base2], fill=INK, width=lw, joint='curve')
    # head (egg shape)
    bx0, by0 = P(-0.27, -0.26)
    bx1, by1 = P(0.27, 0.32)
    d.ellipse([bx0, by0, bx1, by1], fill=WHITE, outline=INK, width=lw)
    # head black shadow patch (digimon style) on top of head
    patch = [P(-0.13, -0.24), P(0.02, -0.265), P(0.14, -0.19), P(0.02, -0.17), P(-0.08, -0.19)]
    d.polygon(patch, fill=INK)
    # eyes
    for sign in (-1, 1):
        ex, ey = sign * 0.105, 0.0
        rx, ry = 0.055 * s, 0.075 * s
        exx, eyy = P(ex, ey)
        d.ellipse([exx - rx, eyy - ry, exx + rx, eyy + ry], fill=INK)
        pr = 0.022 * s
        px, py = P(ex - 0.018, ey - 0.028)
        d.ellipse([px - pr, py - pr, px + pr, py + pr], fill=WHITE)
    # cheeks
    for sign in (-1, 1):
        cxk, cyk = P(sign * 0.20, 0.10)
        rk = 0.038 * s
        d.ellipse([cxk - rk, cyk - rk * 0.6, cxk + rk, cyk + rk * 0.6], fill=(255, 130, 150, 140))
    # mouth with fangs
    mx0, my0 = P(-0.09, 0.10)
    mx1, my1 = P(0.09, 0.10)
    mmid = P(0, 0.16)
    d.line([mx0, mmid, mx1], fill=INK, width=lw, joint='curve')
    for sign in (-1, 1):
        f1 = P(sign * 0.035, 0.115)
        f2 = P(sign * 0.075, 0.12)
        ft = P(sign * 0.055, 0.185)
        d.polygon([f1, f2, ft], fill=WHITE, outline=INK)
    return img.convert('RGB')


master = draw_icon(1024, 1.0)
master.save(os.path.join(OUT, 'icon-1024.png'), optimize=True)
for name, sz in [('icon-512.png', 512), ('icon-192.png', 192), ('apple-touch-icon-180.png', 180)]:
    master.resize((sz, sz), Image.LANCZOS).save(os.path.join(OUT, name), optimize=True)

maskable = draw_icon(512, 0.78)
maskable.save(os.path.join(OUT, 'icon-maskable-512.png'), optimize=True)
print('icons written to', os.path.normpath(OUT))
