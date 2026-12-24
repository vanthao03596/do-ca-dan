#!/usr/bin/env python3
"""Builds src/assets/ from the drawings in art/: the sprite atlas, two bitmap fonts, the ground tiles and the icon.

Run it from anywhere: python3 art/build.py
The same input gives the same bytes. It stops with an error when a frame breaks the pixel rules.
"""
import itertools
import json
import math
import sys
import unicodedata
from pathlib import Path
from xml.sax.saxutils import quoteattr

from PIL import Image, ImageChops, ImageDraw, ImageFont, ImageOps

ART = Path(__file__).resolve().parent
ASSETS = ART.parent / 'src' / 'assets'
FONT_FILE = ART / 'font' / 'unifont-16.0.04.otf'
FONT_URL = 'https://unifoundry.com/pub/unifont/unifont-16.0.04/font-builds/unifont-16.0.04.otf'

PALETTE = {
    group: [tuple(bytes.fromhex(color[1:])) for color in colors]
    for group, colors in json.loads((ART / 'palette.json').read_text()).items()
}
CLEAR = (0, 0, 0, 0)

# What each character of art/pixels/*.txt stands for: a palette group and a place in it.
KEYS = {
    '#': ('line', 0), 'W': ('cream', 0),
    '1': ('metal', 0), '2': ('metal', 1), '3': ('metal', 2),
    'o': ('B', 1), 'y': ('lamp', 0), 'Y': ('lamp', 1),
    's': ('seat', 0), 'S': ('seat', 1),
    'R': ('alert', 0),
}
DRAWN_FRAMES = [
    'icon-sound-on', 'icon-sound-off', 'icon-vibration-on', 'icon-vibration-off', 'icon-star-on', 'icon-star-off',
    'icon-help', 'icon-levels', 'icon-prev', 'icon-next', 'star-small-on', 'star-small-off',
    'hand', 'hand-press', 'hold-1', 'hold-2', 'hold-3', 'hold-4',
    'mark', 'mark-small', 'mark-red', 'mark-red-small', 'ticket-mark', 'fence',
]

BIKE_COLORS = 'ABCD'
BIKE_GROUPS = ['line', 'cream', 'A', 'metal', 'seat', 'tail', 'lamp', 'tyre']
BIKE_FILES = {'back': 'xe-len', 'front': 'xe-xuong', 'left': 'xe-trai', 'right': 'xe-phai'}
BIKE_SIZE = 48
BIKE_FRAME = 64
BIKE_INSET = (BIKE_FRAME - BIKE_SIZE) // 2
# The centre of the white disc on the 48 × 48 bike.
BADGE_CENTER = {'back': (24, 31), 'front': (24, 26), 'right': (14, 29), 'left': (33, 29)}
# Colour-blind players tell the colours apart by the badge alone.
BADGE_MIN_DIFFERENCE = 10
BEAM_LENGTH = 8
# The rows next to the lamp that are not checkered.
BEAM_SOLID = 2
TILT_DEGREES = 40
# The bike tips over a point a quarter of its height above the ground.
TILT_PIVOT = (24, 36)
# A bike seen from the side falls away from the viewer or towards him, so it looks lower instead of turned.
# For each pose: its height, and how far the top moves towards the tail for each pixel of height.
TIPS = {'tilt-up': (0.8, 0.25), 'lie-up': (0.6, 0.5), 'tilt-down': (0.6, 0)}
# Where the wheels stand. They stay there.
TIP_PIVOT = (24, 43)

CUSTOMER_GROUPS = ['line', 'A', 'white', 'fair', 'skin', 'seat', 'tyre']
CUSTOMER_FILES = {'stand': ('khach-dung', (24, 40)), 'sit': ('khach-ngoi', (24, 32))}
# The centre of the white disc on the helmet.
HELMET_BADGE_CENTER = {'stand': (12, 8), 'sit': (10, 7)}
# Where the sitting customer goes on the 48 × 48 bike that faces right.
RIDER_OFFSET = (12, -5)

GUARD_GROUPS = ['line', 'metal', 'white', 'skin', 'seat', 'tail', 'tyre', 'leaf']
GUARD_FILES = {'guard-headache': 'om-dau', 'guard-jump': 'nhay-dung', 'guard-cry': 'ngoi-khoc'}
GUARD_SIZE = (24, 40)

OBSTACLE_SIZE = (48, 48)
OBSTACLES = {
    'obstacle-cart': ('xe-nuoc-mia', ['line', 'cream', 'metal', 'seat', 'tail', 'lamp', 'tyre', 'fur', 'leaf']),
    'obstacle-dog': ('cho-ngu', ['line', 'cream', 'fur']),
    'obstacle-stump': ('goc-cay', ['line', 'cream', 'seat', 'skin', 'wood', 'leaf']),
}

GUIDE_GROUPS = ['line', 'cream', 'metal', 'white', 'skin', 'seat', 'tail', 'tyre']
GUIDE_FILES = {'guide-point': 'chi-tay', 'guide-talk': 'noi', 'guide-cheer': 'khen'}
GUIDE_SIZE = (40, 40)

STATUS_GROUPS = ['line', 'cream', 'metal', 'seat', 'tail', 'lamp', 'tyre']
TOPPLE_SIZE = (24, 20)
CUSTOMER_HEAD_SIZE = (20, 20)

TICKET_GROUPS = ['line', 'cream', 'fair', 'tail', 'skin']
TICKET_SIZE = (46, 45)
# The other looks of a ticket: for each colour of the won one, the colour that replaces it.
TICKET_LOOKS = {
    'ticket-open': {('cream', 0): ('lamp', 1), ('fair', 0): ('lamp', 0), ('skin', 1): ('wood', 0)},
    'ticket-locked': {
        ('cream', 0): ('metal', 1),
        ('fair', 0): ('metal', 0), ('tail', 1): ('metal', 0), ('skin', 0): ('metal', 0), ('skin', 1): ('metal', 0),
    },
}
LOCK_GROUPS = ['line', 'cream', 'metal', 'lamp', 'wood', 'white']
LOCK_SIZE = (23, 29)

SLAB_SIZE = (56, 56)
WORN_SLAB_GROUPS = ['yard', 'metal', 'leaf', 'wood']
WORN_SLAB_FILES = {'slab-crack': 'gach-2', 'slab-oil': 'gach-3', 'slab-grass': 'gach-4'}
# Outside the yard: for each place in the yard group, the place that replaces it.
DARK_SLAB = {0: 3, 1: 0, 2: 0}

PROP_GROUPS = [
    'line', 'cream', 'metal', 'seat', 'tail', 'lamp', 'tyre', 'fur', 'leaf', 'B', 'wood', 'fair', 'white',
]
PROPS = {
    'prop-kumquat': ('cay-quat', (24, 32)),
    'prop-tea': ('ghe-tra-da', (21, 26)),
    'prop-cone': ('coc-tieu', (17, 24)),
    'prop-herbs': ('thung-rau', (21, 20)),
    'prop-tyres': ('lop-xe', (27, 28)),
}

# Pictures that repeat, each in a file of its own.
TILES = {
    'pavement': ('via-he', (64, 64), ['pavement']),
    'road': ('duong', (64, 64), ['road']),
    'planks': ('van-go', (96, 96), ['line', 'plank']),
}

ATLAS_WIDTH = 1024
ATLAS_MAX = 2048
GAP = 1
PREVIEW_WIDTH = 9 * (BIKE_FRAME + GAP) + GAP
PREVIEW_SCALE = 4
# The icon of the browser tab.
ICON_SCALE = 4

FONT_SIZE = 16
LINE_HEIGHT = 18


# --- Pixels and colours ---

def color_of(group, index=0):
    return PALETTE[group][index] + (255,)


def oklab(rgb):
    r, g, b = ((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in (c / 255 for c in rgb))
    l = (0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b) ** (1 / 3)
    m = (0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b) ** (1 / 3)
    s = (0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b) ** (1 / 3)
    return (
        0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
        1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
        0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s,
    )


def snap_to_palette(image, groups):
    """Gives every pixel the nearest colour of these palette groups."""
    choices = [(color, oklab(color)) for group in groups for color in PALETTE[group]]

    def nearest(rgb):
        lab = oklab(rgb)
        return min(choices, key=lambda choice: sum((a - b) ** 2 for a, b in zip(choice[1], lab)))[0]

    pixels = {pixel: nearest(pixel[:3]) + (255,) if pixel[3] else CLEAR for _, pixel in image.getcolors(1 << 24)}
    return map_pixels(image, lambda pixel: pixels[pixel])


def swap_ramp(image, source, target):
    ramp = {color_of(source, i): color_of(target, i) for i in range(len(PALETTE[source]))}
    return map_pixels(image, lambda pixel: ramp.get(pixel, pixel))


def swap_colors(image, swaps):
    colors = {color_of(*old): color_of(*new) for old, new in swaps.items()}
    return map_pixels(image, lambda pixel: colors.get(pixel, pixel))


def map_pixels(image, change):
    result = Image.new('RGBA', image.size)
    old, new = image.load(), result.load()
    for y in range(image.height):
        for x in range(image.width):
            new[x, y] = change(old[x, y])
    return result


def crop_to_frame(image, box, name):
    """Cuts a frame out of a larger canvas; nothing may be drawn outside it."""
    drawn = image.getbbox()
    if drawn and (drawn[0] < box[0] or drawn[1] < box[1] or drawn[2] > box[2] or drawn[3] > box[3]):
        sys.exit(f'{name}: drawn outside its frame, {drawn} does not fit in {box}')
    return image.crop(box)


def check_frame(name, image):
    allowed = {color for colors in PALETTE.values() for color in colors}
    for _, (r, g, b, a) in image.getcolors(1 << 24):
        if a not in (0, 255):
            sys.exit(f'{name}: alpha {a}, only 0 and 255 are allowed')
        if a and (r, g, b) not in allowed:
            sys.exit(f'{name}: colour #{r:02x}{g:02x}{b:02x} is not in palette.json')


def check_badges(badges):
    for (a, first), (b, second) in itertools.combinations(badges.items(), 2):
        spots = itertools.product(range(first.width), range(first.height))
        different = sum(first.getpixel(spot) != second.getpixel(spot) for spot in spots)
        if different < BADGE_MIN_DIFFERENCE:
            sys.exit(f'badge-{a} and badge-{b} differ by {different} pixels, at least {BADGE_MIN_DIFFERENCE} are needed')


def read_picture(path, size, groups):
    image = Image.open(ART / f'{path}.png').convert('RGBA')
    if image.size != size:
        sys.exit(f'{path}.png is {image.size}, it must be {size}')
    return snap_to_palette(image, groups)


def read_drawing(name):
    rows = (ART / 'pixels' / f'{name}.txt').read_text().split()
    if len({len(row) for row in rows}) != 1:
        sys.exit(f'{name}.txt: rows differ in length')
    image = Image.new('RGBA', (len(rows[0]), len(rows)))
    for y, row in enumerate(rows):
        for x, char in enumerate(row):
            if char == '.':
                continue
            if char not in KEYS:
                sys.exit(f'{name}.txt: unknown character {char!r} in row {y + 1}')
            image.putpixel((x, y), color_of(*KEYS[char]))
    return image


# --- Bikes ---

def bike_frames(badges):
    blue = {
        view: read_picture(f'xe/{file}', (BIKE_SIZE, BIKE_SIZE), BIKE_GROUPS)
        for view, file in BIKE_FILES.items()
    }
    frames = {}
    for color in BIKE_COLORS:
        for view in BIKE_FILES:
            bike = swap_ramp(blue[view], 'A', color)
            frames.update(bike_poses(f'bike-{color}-{view}', bike, view, badges[color]))
    return frames


def bike_poses(name, bike, view, badge):
    """Every pose of one bike. The badge goes on last, so it is always solid and upright."""
    # Twice the frame size, so that a pose too big for its frame is caught and not cut.
    canvas = Image.new('RGBA', (BIKE_FRAME * 2, BIKE_FRAME * 2))
    edge = BIKE_FRAME // 2
    box = (edge, edge, edge + BIKE_FRAME, edge + BIKE_FRAME)
    origin = edge + BIKE_INSET
    canvas.paste(bike, (origin, origin))
    disc = (origin + BADGE_CENTER[view][0], origin + BADGE_CENTER[view][1])

    def frame(suffix, image, center):
        return name + suffix, crop_to_frame(with_badge(image, badge, center), box, name + suffix)

    lit = canvas.copy()
    draw_beam(lit, view, origin)
    yield frame('', lit, disc)
    yield frame('-ghost', checkered(lit), disc)

    big = enlarge(canvas)
    if view in ('left', 'right'):
        ground = (origin + TIP_PIVOT[0], origin + TIP_PIVOT[1])
        for pose, (height, shift) in TIPS.items():
            shift *= -1 if view == 'right' else 1
            yield frame(f'-{pose}', tip_enlarged(big, height, shift, ground), tip_pixel(disc, height, shift, ground))
        yield frame('-lie-down', ImageOps.flip(canvas), (disc[0], canvas.height - 1 - disc[1]))
        return
    pivot = (origin + TILT_PIVOT[0], origin + TILT_PIVOT[1])
    middle = (canvas.width // 2, canvas.height // 2)
    for side, sign in (('left', 1), ('right', -1)):
        tilt, lie = sign * TILT_DEGREES, sign * 90
        yield frame(f'-tilt-{side}', rotate_enlarged(big, tilt, pivot), turn_pixel(disc, tilt, pivot))
        yield frame(f'-lie-{side}', canvas.rotate(lie), turn_pixel(disc, lie, middle))


def with_badge(image, badge, center):
    image = image.copy()
    image.alpha_composite(badge, (center[0] - badge.width // 2, center[1] - badge.height // 2))
    return image


def turn_pixel(pixel, degrees, pivot):
    """Where a pixel lands when Image.rotate turns the picture by this angle."""
    dx, dy = pixel[0] + 0.5 - pivot[0], pixel[1] + 0.5 - pivot[1]
    cos, sin = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return math.floor(pivot[0] + dx * cos + dy * sin), math.floor(pivot[1] - dx * sin + dy * cos)


def tip_pixel(pixel, height, shift, pivot):
    """Where a pixel lands in `tip_enlarged`."""
    dx, dy = pixel[0] + 0.5 - pivot[0], pixel[1] + 0.5 - pivot[1]
    return math.floor(pivot[0] + dx - shift * dy), math.floor(pivot[1] + dy * height)


def draw_beam(image, view, origin):
    """A headlight beam that widens away from the bike: solid next to the lamp, then checkered."""
    for i in range(BEAM_LENGTH):
        half = 2 + i // 2
        for j in range(-half, half + 1):
            x, y = {
                'right': (44 + i, 16 + j), 'left': (3 - i, 16 + j),
                'front': (24 + j, 44 + i), 'back': (24 + j, 6 - i),
            }[view]
            # Even pixels, the ones `checkered` keeps, so that a ghost has a beam too.
            if i < BEAM_SOLID or (x + y) % 2 == 0:
                spot = (origin + x, origin + y)
                if image.getpixel(spot) == CLEAR:
                    image.putpixel(spot, color_of('lamp', 1))


def checkered(image):
    result = image.copy()
    for y in range(image.height):
        for x in range((y + 1) % 2, image.width, 2):
            result.putpixel((x, y), CLEAR)
    return result


# RotSprite: enlarge 8 times without new colours, rotate or tip, then sample the middle of each block.

def enlarge(image):
    for _ in range(3):
        image = scale2x(image)
    return image


def rotate_enlarged(big, degrees, pivot):
    return sample(big.rotate(degrees, Image.Resampling.NEAREST, center=(pivot[0] * 8, pivot[1] * 8)))


def tip_enlarged(big, height, shift, pivot):
    """Presses the picture down to `height` of its size and moves its top sideways. The row of `pivot` stays."""
    ground = pivot[1] * 8
    # From each new pixel back to the old one.
    slant = shift / height
    matrix = (1, slant, -slant * ground, 0, 1 / height, ground - ground / height)
    return outlined(sample(big.transform(big.size, Image.Transform.AFFINE, matrix, Image.Resampling.NEAREST)))


def outlined(image):
    """Closes the outline where pressing the picture down has lost a row of it."""
    line = color_of('line')
    result = image.copy()
    for y in range(1, image.height - 1):
        for x in range(1, image.width - 1):
            around = [image.getpixel(spot) for spot in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1))]
            if image.getpixel((x, y)) == CLEAR and any(color not in (CLEAR, line) for color in around):
                result.putpixel((x, y), line)
    return result


def sample(big):
    small = Image.new('RGBA', (big.width // 8, big.height // 8))
    old, new = big.load(), small.load()
    for y in range(small.height):
        for x in range(small.width):
            new[x, y] = old[x * 8 + 4, y * 8 + 4]
    return small


def scale2x(image):
    w, h = image.size
    result = Image.new('RGBA', (w * 2, h * 2))
    old, new = image.load(), result.load()
    for y in range(h):
        for x in range(w):
            here = old[x, y]
            up = old[x, y - 1] if y else here
            left = old[x - 1, y] if x else here
            right = old[x + 1, y] if x < w - 1 else here
            down = old[x, y + 1] if y < h - 1 else here
            new[2 * x, 2 * y] = left if left == up and left != down and up != right else here
            new[2 * x + 1, 2 * y] = up if up == right and up != left and right != down else here
            new[2 * x, 2 * y + 1] = down if down == left and down != right and left != up else here
            new[2 * x + 1, 2 * y + 1] = right if right == down and right != up and down != left else here
    return result


# --- People and objects ---

def customer_frames(badges):
    """The helmet has the bike's colour and badge. Nothing else on a customer may use the blue ramp."""
    blue = {pose: read_picture(f'khach/{file}', size, CUSTOMER_GROUPS) for pose, (file, size) in CUSTOMER_FILES.items()}
    return {
        f'customer-{color}-{pose}': with_badge(swap_ramp(image, 'A', color), badges[color], HELMET_BADGE_CENTER[pose])
        for color in BIKE_COLORS for pose, image in blue.items()
    }


def guard_frames():
    return {name: read_picture(f'chu-giu-xe/{file}', GUARD_SIZE, GUARD_GROUPS) for name, file in GUARD_FILES.items()}


def obstacle_frames():
    return {name: read_picture(f'vat-can/{file}', OBSTACLE_SIZE, groups) for name, (file, groups) in OBSTACLES.items()}


def guide_frames():
    return {name: read_picture(f'huong-dan/{file}', GUIDE_SIZE, GUIDE_GROUPS) for name, file in GUIDE_FILES.items()}


def prop_frames():
    return {name: read_picture(f'do-vat/{file}', size, PROP_GROUPS) for name, (file, size) in PROPS.items()}


def status_frames():
    """The pictures of the top bar. A spent topple is the same picture in one dull colour."""
    fresh = read_picture('bieu-tuong/luot-do', TOPPLE_SIZE, STATUS_GROUPS)
    kept = (CLEAR, color_of('line'))
    return {
        'topple-on': fresh,
        'topple-off': map_pixels(fresh, lambda pixel: pixel if pixel in kept else color_of('metal')),
        'customer-head': read_picture('bieu-tuong/khach', CUSTOMER_HEAD_SIZE, STATUS_GROUPS + ['fair']),
    }


def ticket_frames():
    """The tiles of the level picker, and the padlock that goes on a locked one."""
    won = read_picture('ve/ve', TICKET_SIZE, TICKET_GROUPS)
    others = {name: swap_colors(won, swaps) for name, swaps in TICKET_LOOKS.items()}
    return {'ticket-won': won} | others | {'lock': read_picture('ve/khoa', LOCK_SIZE, LOCK_GROUPS)}


# --- Ground ---

def slab_frames():
    plain = read_picture('nen/gach-1', SLAB_SIZE, ['yard'])
    slabs = {f'slab-{turn}': plain.rotate(90 * turn) for turn in range(4)}
    darker = {color_of('yard', old): color_of('yard', new) for old, new in DARK_SLAB.items()}
    dark = {
        f'slab-dark-{turn}': map_pixels(slabs[f'slab-{turn}'], lambda pixel: darker.get(pixel, pixel))
        for turn in range(4)
    }
    worn = {name: read_picture(f'nen/{file}', SLAB_SIZE, WORN_SLAB_GROUPS) for name, file in WORN_SLAB_FILES.items()}
    return slabs | dark | worn


def ground_tiles():
    return {name: read_picture(f'nen/{file}', size, groups) for name, (file, size, groups) in TILES.items()}


# --- Atlas ---

def pack(frames, width):
    """Lays the frames out in rows, in order, with empty space around each one."""
    places = {}
    x = y = GAP
    row_height = 0
    for name, image in frames.items():
        if x + image.width + GAP > width:
            x, y, row_height = GAP, y + row_height + GAP, 0
        places[name] = (x, y)
        x += image.width + GAP
        row_height = max(row_height, image.height)
    sheet = Image.new('RGBA', (width, y + row_height + GAP))
    for name, image in frames.items():
        sheet.paste(image, places[name])
    return sheet, places


def write_atlas(frames):
    sheet, places = pack(frames, ATLAS_WIDTH)
    if sheet.height > ATLAS_MAX:
        sys.exit(f'The atlas is {sheet.height} px high, at most {ATLAS_MAX} is allowed')
    sheet.save(ASSETS / 'sprites.png')
    data = {
        'frames': {
            name: {'frame': {'x': x, 'y': y, 'w': frames[name].width, 'h': frames[name].height}}
            for name, (x, y) in places.items()
        },
        'meta': {'image': 'sprites.png', 'size': {'w': sheet.width, 'h': sheet.height}, 'scale': 1},
    }
    (ASSETS / 'sprites.json').write_text(json.dumps(data, indent=1) + '\n')


def rider_on_bike(frames, color):
    """Only for the preview: the game draws the bike and its customer as two sprites."""
    image = Image.new('RGBA', (BIKE_FRAME, BIKE_FRAME))
    image.alpha_composite(frames[f'bike-{color}-right'])
    image.alpha_composite(frames[f'customer-{color}-sit'], tuple(BIKE_INSET + offset for offset in RIDER_OFFSET))
    return image


def write_preview(frames):
    riders = {f'rider-{color}': rider_on_bike(frames, color) for color in BIKE_COLORS}
    sheet, _ = pack(frames | riders, PREVIEW_WIDTH)
    ground = Image.new('RGBA', sheet.size, color_of('yard', 1))
    ground.alpha_composite(sheet)
    size = (sheet.width * PREVIEW_SCALE, sheet.height * PREVIEW_SCALE)
    ground.convert('RGB').resize(size, Image.Resampling.NEAREST).save(ART / 'xem-truoc.png')


def write_icon(badges):
    """The orange bike from the front, without its beam."""
    bike = swap_ramp(read_picture(f'xe/{BIKE_FILES["front"]}', (BIKE_SIZE, BIKE_SIZE), BIKE_GROUPS), 'A', 'B')
    icon = with_badge(bike, badges['B'], BADGE_CENTER['front'])
    check_frame('icon', icon)
    size = (BIKE_SIZE * ICON_SCALE, BIKE_SIZE * ICON_SCALE)
    icon.resize(size, Image.Resampling.NEAREST).save(ASSETS / 'icon.png')


# --- Fonts ---

def font_chars():
    vowels = 'aăâeêioôơuưy'
    tones = ['', '\u0300', '\u0301', '\u0303', '\u0309', '\u0323']
    lower = {unicodedata.normalize('NFC', vowel + tone) for vowel in vowels for tone in tones} | {'đ'}
    ascii_chars = {chr(code) for code in range(0x20, 0x7f)}
    return sorted(ascii_chars | lower | {char.upper() for char in lower} | {'…'})


def write_font(name, bold):
    font = ImageFont.truetype(str(FONT_FILE), FONT_SIZE)
    glyphs = {}
    for char in font_chars():
        width = round(font.getlength(char))
        left, top, right, bottom = font.getbbox(char)
        if left < 0 or top < 0 or right > width or bottom > FONT_SIZE:
            sys.exit(f'{name}: {char!r} does not fit in {width} × {FONT_SIZE}')
        mask = Image.new('1', (width + bold, FONT_SIZE))
        draw = ImageDraw.Draw(mask)
        draw.fontmode = '1'
        draw.text((0, 0), char, font=font, fill=1)
        if bold:
            mask = ImageChops.logical_or(mask, ImageChops.offset(mask, 1, 0))
        # White, so that the game can tint the text.
        glyph = Image.new('RGBA', mask.size)
        glyph.paste((255, 255, 255, 255), mask=mask)
        glyphs[char] = glyph

    sheet, places = pack(glyphs, 256)
    sheet.save(ASSETS / f'{name}.png')
    lines = [
        '<?xml version="1.0"?>',
        '<font>',
        f'  <info face={quoteattr(name)} size="{FONT_SIZE}"/>',
        f'  <common lineHeight="{LINE_HEIGHT}" base="14" scaleW="{sheet.width}" scaleH="{sheet.height}" pages="1"/>',
        f'  <pages><page id="0" file="{name}.png"/></pages>',
        f'  <chars count="{len(glyphs)}">',
        *(
            f'    <char id="{ord(char)}" x="{x}" y="{y}" width="{glyphs[char].width}" height="{FONT_SIZE}"'
            f' xoffset="0" yoffset="0" xadvance="{glyphs[char].width}" page="0"/>'
            for char, (x, y) in places.items()
        ),
        '  </chars>',
        '</font>',
    ]
    (ASSETS / f'{name}.xml').write_text('\n'.join(lines) + '\n')


def main():
    if not FONT_FILE.exists():
        sys.exit(f'Missing {FONT_FILE}\nDownload it from {FONT_URL}')
    badges = {color: read_drawing(f'badge-{color}') for color in BIKE_COLORS}
    check_badges(badges)
    frames = (
        bike_frames(badges) | customer_frames(badges) | guard_frames() | obstacle_frames()
        | guide_frames() | status_frames() | ticket_frames() | slab_frames() | prop_frames()
        | {name: read_drawing(name) for name in DRAWN_FRAMES}
    )
    tiles = ground_tiles()
    for name, image in (frames | tiles).items():
        check_frame(name, image)

    ASSETS.mkdir(parents=True, exist_ok=True)
    write_atlas(frames)
    for name, image in tiles.items():
        image.save(ASSETS / f'{name}.png')
    write_icon(badges)
    write_font('ui', bold=False)
    write_font('ui-bold', bold=True)
    write_preview(frames)


if __name__ == '__main__':
    main()
