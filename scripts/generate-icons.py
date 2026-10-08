from PIL import Image, ImageDraw
import os

base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_dir = os.path.join(base, 'public', 'icon')
os.makedirs(out_dir, exist_ok=True)

# Supersampling scale: draw at SIZE * SCALE then downscale with LANCZOS
# for smooth anti-aliased edges.
SCALE = 8


def draw_icon(size: int) -> Image.Image:
    canvas = size * SCALE
    img = Image.new('RGBA', (canvas, canvas), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    cx, cy = canvas // 2, canvas // 2

    # Background circle fills the whole canvas
    draw.ellipse(
        [0, 0, canvas, canvas],
        fill=(103, 178, 121, 255),  # brand-500 #67b279
    )

    # Outer clock circle
    r = canvas * 44 // 128
    width = max(1, canvas * 10 // 128)
    draw.ellipse(
        [cx - r, cy - r, cx + r, cy + r],
        outline=(255, 255, 255, 255),
        width=width,
    )

    # Clock hands
    hand_width = max(1, canvas * 10 // 128)
    # Hour hand pointing up
    draw.line(
        [(cx, cy - r * 34 // 44), (cx, cy)],
        fill=(255, 255, 255, 255),
        width=hand_width,
    )
    # Minute hand pointing down-right
    draw.line(
        [(cx, cy), (cx + r * 24 // 44, cy + r * 16 // 44)],
        fill=(255, 255, 255, 255),
        width=hand_width,
    )

    # Amber slash
    amber_width = max(1, canvas * 10 // 128)
    draw.line(
        [(canvas * 30 // 128, cy), (canvas * 44 // 128, cy)],
        fill=(245, 158, 11, 255),  # amber-500
        width=amber_width,
    )

    # Downscale with high-quality anti-aliasing
    return img.resize((size, size), Image.LANCZOS)


for s in [16, 32, 48, 128]:
    draw_icon(s).save(os.path.join(out_dir, f'{s}.png'))
    print(f'Generated {s}x{s} icon')
