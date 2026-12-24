"""Fetches the itch.io preview pictures that are attached as style references, and cuts out the part to attach.

    python3 -I art/tools/refs.py --out <folder outside the repo>

The packs' authors do not allow re-uploading and this repo is public, so the pictures must never be saved in it.
"""
import argparse, io, sys, urllib.request
from pathlib import Path

from PIL import Image

REPO = Path(__file__).resolve().parents[2]
CDN = 'https://img.itch.zone/'
# name: (page of the pack, picture, box to cut, whole-number enlargement)
REFS = {
    'nguoi-lai-xe': ('https://mardlihabibi.itch.io/lumina-pixel-vehicles-pack',
                     'aW1hZ2UvNTA4NjEwMy8zMjc0ODk1MC5naWY=/original/0h4mh7.gif', (210, 120, 1332, 262), 2),
    'nguoi-dung': ('https://mardlihabibi.itch.io/lumina-pixel-character-base',
                   'aW1nLzMyNzQ4ODQ4LmdpZg==/original/h%2BahJ8.gif', (0, 180, 960, 350), 2),
    'quay-hang': ('https://playswap.itch.io/asian-street-food-pack',
                  'aW1nLzM0MTczNDA0LnBuZw==/original/8UI8Bm.png', (40, 270, 480, 470), 3),
    'goc-cay': ('https://khang-vietnam.itch.io/top-down-pack',
                'aW1hZ2UvMjIxNzk2OC8xMzEyMjEwMS5wbmc=/original/DPvbPG.png', (265, 0, 333, 190), 5),
    'cho': ('https://pixelcave.itch.io/animated-corgi-sprite',
            'aW1nLzQ5MjcwODcucG5n/original/OiAZy%2F.png', (225, 370, 400, 485), 5),
}

cli = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
cli.add_argument('--out', type=Path, required=True)
out = cli.parse_args().out.resolve()
if out.is_relative_to(REPO):
    sys.exit('error: --out must be outside the repo')
out.mkdir(parents=True, exist_ok=True)
for name, (_page, picture, box, zoom) in REFS.items():
    with urllib.request.urlopen(CDN + picture, timeout=30) as response:
        cut = Image.open(io.BytesIO(response.read())).convert('RGBA').crop(box)
    flat = Image.new('RGBA', cut.size, (128, 128, 128, 255))
    flat.alpha_composite(cut)
    flat.convert('RGB').resize((cut.width * zoom, cut.height * zoom), Image.NEAREST).save(out / f'{name}.png')
    print(out / f'{name}.png')
