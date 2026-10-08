from PIL import Image, ImageDraw
import os

base = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out_dir = os.path.join(base, 'public', 'icon')
os.makedirs(out_dir, exist_ok=True)

def draw_icon(size):
    img = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    # Background rounded rect
    radius = size * 24 // 128
    margin = 0
    draw.rounded_rectangle(
        [margin, margin, size - margin, size - margin],
        radius=radius,
        fill=(79, 70, 229, 255)
    )

    cx, cy = size // 2, size // 2
    r = size * 44 // 128
    width = max(1, size * 10 // 128)

    # Outer circle
    draw.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 255, 255, 255), width=width)

    # Clock hands
    # Hour hand pointing up
    hand_width = max(1, size * 10 // 128)
    draw.line(
        [(cx, cy - r * 34 // 44), (cx, cy)],
        fill=(255, 255, 255, 255),
        width=hand_width
    )
    # Minute hand pointing down-right
    draw.line(
        [(cx, cy), (cx + r * 24 // 44, cy + r * 16 // 44)],
        fill=(255, 255, 255, 255),
        width=hand_width
    )

    # Red slash
    red_width = max(1, size * 10 // 128)
    draw.line(
        [(size * 30 // 128, cy), (size * 44 // 128, cy)],
        fill=(248, 113, 113, 255),
        width=red_width
    )

    return img

for s in [16, 32, 48, 128]:
    draw_icon(s).save(os.path.join(out_dir, f'{s}.png'))
    print(f'Generated {s}x{s} icon')
