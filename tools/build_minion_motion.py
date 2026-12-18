"""Build articulated battle frames from the existing transparent minion art.

Each part is isolated along its visible outline and rotated around its joint.
The portrait files are kept intact. The generated sheets have eight attack
frames followed by eight idle frames, with a common foot anchor.
"""

import json
import math
import uuid
from collections import deque
from pathlib import Path

from PIL import Image, ImageChops, ImageDraw, ImageFilter


UNITS = Path(__file__).resolve().parents[1] / "assets/resources/units"
CANVAS = 480
FOOT = 384
CELL = 240
FRAMES = 8

# Coordinates refer to the original game sprites at their current pixel sizes.
# (name, pivot, outline). The masks include the hand when it holds a weapon.
PARTS = {
    "w_axe": [
        ("weapon", (107, 148), [(0, 0), (82, 0), (85, 32), (84, 100), (99, 126),
          (126, 144), (113, 169), (103, 193), (108, 241), (0, 241)]),
    ],
    "b_hammer": [
        ("weapon", (72, 175), [(0, 180), (36, 158), (57, 158), (78, 173),
          (94, 186), (94, 204), (75, 220), (21, 236), (0, 236)]),
    ],
    "p_blast": [
        ("weapon", (92, 126), [(0, 0), (69, 0), (76, 59), (82, 95),
          (105, 123), (97, 150), (98, 193), (0, 193)]),
    ],
    "o_mount": [
        ("fist", (204, 137), [(203, 109), (256, 115), (256, 230),
          (177, 230), (174, 173), (186, 139)]),
    ],
    "p_cross": [
        ("weapon", (170, 185), [(174, 0), (235, 0), (235, 256), (184, 256),
          (176, 219), (168, 207), (160, 190), (161, 177), (174, 165),
          (188, 159), (188, 80), (174, 60)]),
    ],
    "b_ice": [
        ("gun", (103, 179), [(0, 186), (22, 165), (42, 153), (76, 151),
          (135, 138), (199, 113), (235, 106), (235, 172), (181, 188),
          (176, 207), (144, 210), (132, 192), (82, 211), (62, 218),
          (0, 245)]),
    ],
    "o_wind": [
        ("turret", (124, 115), [(37, 0), (256, 0), (256, 132), (184, 137),
          (143, 151), (80, 143), (31, 119)]),
    ],
    "w_bow": [
        ("bow", (199, 187), [(183, 22), (254, 22), (254, 256), (171, 256),
          (171, 213), (189, 201), (211, 203), (218, 180), (216, 169),
          (199, 172), (191, 179), (195, 78)]),
        ("hand", (77, 205), [(47, 188), (85, 188), (92, 226), (51, 236),
          (41, 214)]),
    ],
    "w_fire": [
        ("left", (84, 102), [(0, 54), (62, 52), (91, 88), (103, 120),
          (77, 144), (0, 160)]),
        ("right", (181, 99), [(191, 49), (256, 58), (256, 158),
          (179, 156), (169, 121)]),
    ],
    "b_thunder": [
        ("left", (80, 93), [(0, 0), (38, 0), (80, 52), (105, 79),
          (91, 111), (70, 135), (0, 146)]),
        ("right", (179, 91), [(207, 0), (256, 0), (256, 142), (187, 143),
          (174, 120), (193, 94), (181, 75)]),
    ],
    "p_frost": [
        ("propeller", (210, 112), [(205, 102), (212, 91), (227, 74), (243, 62),
          (253, 64), (256, 76), (249, 90), (229, 109), (222, 122), (211, 128),
          (199, 151), (185, 163), (172, 165), (162, 156), (163, 145),
          (177, 127), (198, 113)]),
    ],
    "o_star": [
        ("left", (107, 134), [(0, 0), (110, 0), (133, 65), (104, 78),
          (79, 83), (89, 111), (116, 136), (95, 158), (100, 176),
          (63, 194), (0, 187)]),
        ("right", (168, 86), [(140, 0), (256, 0), (256, 74), (220, 96),
          (192, 85), (170, 69), (145, 63)]),
    ],
}

FLYING = {"w_fire", "b_thunder", "p_frost", "o_star"}


def polygon_mask(size, polygon):
    mask = Image.new("L", size, 0)
    ImageDraw.Draw(mask).polygon(polygon, fill=255)
    return mask


def masked(image, mask):
    layer = image.copy()
    layer.putalpha(ImageChops.multiply(image.getchannel("A"), mask))
    return layer


def connected_part_mask(image, mask):
    """Keep the weapon or limb together and leave incidental edge chips on the body."""
    alpha = ImageChops.multiply(image.getchannel("A"), mask)
    w, h = image.size
    pixels = alpha.load()
    pending = {(x, y) for y in range(h) for x in range(w) if pixels[x, y] >= 16}
    largest = []
    while pending:
        start = pending.pop()
        queue = deque([start])
        component = [start]
        while queue:
            x, y = queue.popleft()
            for neighbor in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                if neighbor in pending:
                    pending.remove(neighbor)
                    queue.append(neighbor)
                    component.append(neighbor)
        if len(component) > len(largest):
            largest = component
    connected = Image.new("L", image.size)
    connected_pixels = connected.load()
    for x, y in largest:
        connected_pixels[x, y] = 255
    return ImageChops.multiply(mask, connected.filter(ImageFilter.MaxFilter(3)))


def place(image, offset):
    layer = Image.new("RGBA", (CANVAS, CANVAS))
    layer.alpha_composite(image, offset)
    return layer


def draw_under_parts(body, unit_id):
    # Reconstruct the small areas of clothing/limb exposed during movement.
    draw = ImageDraw.Draw(body)
    if unit_id == "b_ice":
        draw.polygon([(47, 151), (126, 153), (169, 178), (153, 211),
                      (91, 220), (47, 203)], fill="#345477", outline="#30292b", width=4)
    elif unit_id == "o_mount":
        draw.ellipse((177, 117, 230, 185), fill="#5d6069", outline="#30282a", width=5)
    elif unit_id == "o_wind":
        draw.ellipse((48, 91, 202, 151), fill="#5f6770", outline="#30292b", width=6)
    elif unit_id == "w_bow":
        # Elbow remains attached to the cloak while the drawing hand moves.
        draw.ellipse((57, 183, 84, 216), fill="#403045", outline="#30282d", width=4)
    elif unit_id == "p_frost":
        draw.ellipse((181, 90, 218, 134), fill="#48536c", outline="#30282a", width=4)


def smoothstep(value):
    value = min(1, max(0, value))
    return value * value * (3 - 2 * value)


def strike(progress, peak=0.42):
    if progress <= peak:
        return smoothstep(progress / peak)
    return 1 - smoothstep((progress - peak) / (1 - peak))


def motion(unit_id, part, progress, idle):
    if unit_id in ("w_fire", "b_thunder", "o_star"):
        flap = math.sin(progress * 2 * math.pi)
        extent = 20 if unit_id == "w_fire" else 16 if unit_id == "b_thunder" else 10
        angle = flap * extent * (1 if part == "left" else -1)
        if not idle:
            angle += strike(progress) * (12 if part == "left" else -12)
        return angle, 0, 0
    if unit_id == "p_frost":
        return -360 * progress, 0, 0
    if idle:
        return 0, 0, 0
    q = strike(progress)
    if unit_id == "w_axe":
        return -105 * q + 23 * math.sin(min(1, progress / 0.24) * math.pi), 12 * q, 0
    if unit_id == "b_hammer":
        return 116 * q - 12 * math.sin(min(1, progress / 0.24) * math.pi), 6 * q, -5 * q
    if unit_id == "p_blast":
        return -102 * q, 12 * q, -3 * q
    if unit_id == "o_mount":
        return 18 * q, 23 * q, -18 * q
    if unit_id == "p_cross":
        return -80 * q, 8 * q, -5 * q
    if unit_id == "b_ice":
        recoil = strike(progress, 0.26)
        return 12 * recoil, -14 * recoil, -4 * recoil
    if unit_id == "o_wind":
        recoil = strike(progress, 0.25)
        return 5 * recoil, -13 * recoil, -1 * recoil
    if unit_id == "w_bow":
        draw = smoothstep(progress / 0.36) if progress < 0.46 else 0
        if part == "hand":
            # Hand reaches from the left sleeve to the nock, then releases.
            reach = strike(progress, 0.43)
            return 8 * reach, 121 * reach - 26 * draw, -78 * reach
        return 0, 0, 0
    return 0, 0, 0


def bow_string(layer, offset, progress, idle, front=False):
    ox, oy = offset
    draw_amount = smoothstep(progress / 0.36) if not idle and progress < 0.46 else 0
    nock = (ox + 190 - 26 * draw_amount, oy + 131)
    draw = ImageDraw.Draw(layer)
    if not front:
        draw.line([(ox + 195, oy + 43), nock, (ox + 182, oy + 243)],
                  fill="#eadbb7", width=3)
    elif not idle and progress < 0.46:
        end = (ox + 246, nock[1])
        draw.line([nock, end], fill="#d5c2a0", width=4)
        draw.polygon([(end[0] + 6, end[1]), (end[0] - 7, end[1] - 4),
                      (end[0] - 7, end[1] + 4)], fill="#f5eee2")


def build(unit_id):
    image = Image.open(UNITS / f"{unit_id}.png").convert("RGBA")
    w, h = image.size
    offset = (round((CANVAS - w) / 2), FOOT - h)
    parts = []
    combined = Image.new("L", image.size, 0)
    for part, pivot, outline in PARTS[unit_id]:
        mask = polygon_mask(image.size, outline)
        # Do not duplicate any pixels from neighboring parts.
        mask = ImageChops.subtract(mask, combined)
        if unit_id != "w_bow":
            mask = connected_part_mask(image, mask)
        combined = ImageChops.lighter(combined, mask)
        item = masked(image, mask)
        if unit_id == "w_bow" and part == "bow":
            # Remove the baked straight bowstring. The frames draw the string
            # at its actual tension, with the hand covering the grip.
            string_mask = polygon_mask(image.size, [(193, 42), (203, 48),
                (203, 171), (195, 173), (176, 246), (174, 240), (194, 169)])
            item.putalpha(ImageChops.subtract(item.getchannel("A"), string_mask))
        parts.append((part, pivot, place(item, offset)))
    if unit_id == "w_bow":
        combined = ImageChops.lighter(combined, polygon_mask(image.size,
            [(194, 44), (203, 45), (203, 172), (195, 174)]))
    body = masked(image, ImageChops.invert(combined))
    draw_under_parts(body, unit_id)
    body = place(body, offset)

    atlas = Image.new("RGBA", (CELL * FRAMES, CELL * 3))
    for row, idle in enumerate((False, True, False)):
        for i in range(FRAMES):
            progress = i / FRAMES if idle else i / (FRAMES - 1)
            if (idle or i in (0, FRAMES - 1)) and unit_id not in FLYING:
                frame = place(image, offset)
            else:
                frame = Image.new("RGBA", (CANVAS, CANVAS))
                transformed = []
                for name, pivot, item in parts:
                    angle, dx, dy = motion(unit_id, name, progress, idle)
                    if row == 2:
                        # Longer wind-up and stronger follow-through for triggered skills.
                        if unit_id != "p_frost":
                            angle = angle * 1.35 - math.sin(progress * 2 * math.pi) * 16
                            dx *= 1.25 if unit_id != "w_bow" else 1
                            dy *= 1.25 if unit_id != "w_bow" else 1
                    center = (offset[0] + pivot[0], offset[1] + pivot[1])
                    rotated = item.rotate(angle, resample=Image.Resampling.BICUBIC, center=center)
                    transformed.append((name, rotated, (round(dx), round(dy))))
                if unit_id in FLYING - {"p_frost"}:
                    for _, part, delta in transformed:
                        frame.alpha_composite(part, delta)
                    frame.alpha_composite(body)
                else:
                    frame.alpha_composite(body)
                    if unit_id == "w_bow":
                        bow_string(frame, offset, progress, idle)
                        bow_string(frame, offset, progress, idle, front=True)
                        _, dx, dy = motion(unit_id, "hand", progress, idle)
                        ox, oy = offset
                        arm = ImageDraw.Draw(frame)
                        # A connected sleeve and forearm under the moving hand.
                        start = (ox + 73, oy + 188)
                        end = (ox + 67 + dx, oy + 212 + dy)
                        arm.line([start, end], fill="#30282d", width=19)
                        arm.line([start, end], fill="#634266", width=12)
                    for _, part, delta in transformed:
                        frame.alpha_composite(part, delta)
            atlas.alpha_composite(frame.resize((CELL, CELL), Image.Resampling.LANCZOS),
                                  (CELL * i, CELL * row))
    name = f"anim_{unit_id}"
    atlas.save(UNITS / f"{name}.png", optimize=True)
    template = (UNITS / f"{unit_id}.png.meta").read_text(encoding="utf-8")
    original_uuid = json.loads(template)["uuid"]
    meta = json.loads(template.replace(original_uuid,
        str(uuid.uuid5(uuid.NAMESPACE_URL, "ld-like/units/" + name))).replace(
        f'"{unit_id}"', f'"{name}"'))
    data = meta["subMetas"]["f9941"]["userData"]
    w, h = atlas.size
    data.update(width=w, height=h, rawWidth=w, rawHeight=h, trimX=0, trimY=0, offsetX=0, offsetY=0)
    data["vertices"].update(rawPosition=[-w / 2, -h / 2, 0, w / 2, -h / 2, 0,
                                         -w / 2, h / 2, 0, w / 2, h / 2, 0],
                            uv=[0, h, w, h, 0, 0, w, 0],
                            minPos=[-w / 2, -h / 2, 0], maxPos=[w / 2, h / 2, 0])
    (UNITS / f"{name}.png.meta").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    for minion in PARTS:
        build(minion)
