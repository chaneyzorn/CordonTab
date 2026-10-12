"""Renders the manifest PNG icons (16/32/48/128) for the current logo.

Design (kept in sync with public/icon/icon.svg and components/BrandLogo.vue):
three concentric layers - light outer disc, medium ring, deep inner disc -
plus three hands in a gray-white gradient (long dark, short light) with a
soft drop shadow. Angles are measured clockwise from 12 o'clock.

Requires Pillow. Run: python3 scripts/generate-icons.py
"""

import math
import os

from PIL import Image, ImageDraw, ImageFilter

base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_dir = os.path.join(base, 'public', 'icon')
os.makedirs(out_dir, exist_ok=True)

# Supersampling scale: draw at SIZE * SCALE then downscale with LANCZOS
# for smooth anti-aliased edges.
SCALE = 8

# 128-viewBox units -> canvas pixels
VIEW = 128

LAYERS = [
    (64.0, (161, 207, 172)),  # outer disc  #a1cfac
    (42.67, (103, 178, 121)),  # middle ring #67b279
    (21.33, (84, 154, 108)),  # inner disc  #549a6c
]

# (angle deg, length, width, color) - uniform width, 16 for all three hands
HANDS = [
    (25, 54, 16, (107, 114, 128)),  # long   #6b7280
    (72, 44, 16, (209, 213, 219)),  # medium #d1d5db
    (118, 33, 16, (243, 244, 246)),  # short  #f3f4f6
]

SHADOW_COLOR = (19, 64, 35, 56)  # #134023 at 22%
SHADOW_OFFSET = (1.0, 1.5)
SHADOW_BLUR = 1.5


def hand_endpoint(cx, cy, angle_deg, length, unit):
    rad = math.radians(angle_deg - 90)
    return (cx + length * unit * math.cos(rad), cy + length * unit * math.sin(rad))


def draw_hands(draw, cx, cy, unit, color_override=None, offset=(0, 0)):
    for angle, length, width, color in HANDS:
        w = max(1, round(width * unit))
        x0, y0 = cx + offset[0], cy + offset[1]
        x1, y1 = hand_endpoint(x0, y0, angle, length, unit)
        fill = color_override or (*color, 255)
        draw.line([(x0, y0), (x1, y1)], fill=fill, width=w)
        # round caps
        r = w / 2
        for px, py in [(x0, y0), (x1, y1)]:
            draw.ellipse([px - r, py - r, px + r, py + r], fill=fill)


def draw_icon(size: int) -> Image.Image:
    canvas = size * SCALE
    unit = canvas / VIEW
    cx = cy = canvas / 2

    img = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    for radius, color in LAYERS:
        r = radius * unit
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(*color, 255))

    # Soft drop shadow under the hands, matching feDropShadow in the SVG.
    shadow = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    shadow_draw = ImageDraw.Draw(shadow)
    draw_hands(
        shadow_draw,
        cx,
        cy,
        unit,
        color_override=SHADOW_COLOR,
        offset=(SHADOW_OFFSET[0] * unit, SHADOW_OFFSET[1] * unit),
    )
    shadow = shadow.filter(ImageFilter.GaussianBlur(SHADOW_BLUR * unit))
    img.alpha_composite(shadow)

    draw = ImageDraw.Draw(img)
    draw_hands(draw, cx, cy, unit)

    return img.resize((size, size), Image.LANCZOS)


for s in [16, 32, 48, 128]:
    draw_icon(s).save(os.path.join(out_dir, f'{s}.png'))
    print(f'Generated {s}x{s} icon')
