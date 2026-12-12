"""Prepare native Codex image-generation fruit cutouts, without redrawing the artwork.

Usage: python scripts/prepare-fruit-decor.py path/to/fruit-atlas.png
The generated 1536x1024 atlas has three objects, separated at x=467 and x=1004.
Keep its original PNG outside static; ship only the transparent 512px WebP cutouts.
Requires Pillow, already available in the local Python installation.
"""
from pathlib import Path
import argparse
from PIL import Image

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("atlas", type=Path)
args = parser.parse_args()
atlas = Image.open(args.atlas).convert("RGBA")
if atlas.size != (1536, 1024):
    raise ValueError("Expected the approved 1536x1024 fruit atlas; inspect new artwork before cropping.")
output = Path("static/images/fruit-story")
output.mkdir(parents=True, exist_ok=True)
for name, left, right in [("strawberry", 0, 467), ("citrus", 467, 1004), ("mango", 1004, 1536)]:
    fruit = atlas.crop((left, 0, right, atlas.height))
    bounds = fruit.getchannel("A").point(lambda alpha: 255 if alpha > 12 else 0).getbbox()
    if bounds is None:
        raise ValueError(f"No visible artwork for {name}")
    x0, y0, x1, y1 = bounds
    fruit = fruit.crop((max(0, x0 - 6), max(0, y0 - 6), min(fruit.width, x1 + 6), min(fruit.height, y1 + 6)))
    fruit.thumbnail((448, 448), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (512, 512))
    canvas.alpha_composite(fruit, ((512 - fruit.width) // 2, (512 - fruit.height) // 2))
    target = output / f"{name}.webp"
    canvas.save(target, "WEBP", quality=88, method=6)
    print(f"{target}: {target.stat().st_size:,} bytes, 512x512 with alpha")
