"""Articulated hero attack, skill and ultimate frames from the original sprites."""
import json
import math
import uuid
from PIL import Image, ImageChops, ImageDraw
from build_minion_motion import (
    UNITS, CANVAS, FOOT, CELL, FRAMES, connected_part_mask, polygon_mask, masked, place, smoothstep,
)

# Hand/shoulder pivots and silhouettes in original sprite coordinates.
PARTS = {
    "h_bloodblade": [((83, 165), [(33,168),(67,151),(99,164),(126,178),(255,165),(255,223),(127,234),(87,233),(46,220),(28,198)], -1)],
    "h_berserker": [((151, 151), [(150,149),(181,134),(193,138),(213,115),(224,108),(256,108),(256,183),(206,187),(187,197),(151,184)], -1),
                    ((84, 158), [(0,192),(36,171),(62,161),(84,151),(99,164),(65,204),(51,255),(0,255)], 1)],
    "h_fireling": [((211, 182), [(187,176),(204,162),(256,159),(256,240),(194,240),(174,211)], -1),
                   ((51,179), [(0,163),(48,163),(72,178),(80,220),(51,241),(0,231)], 1)],
    "h_frostsong": [((173, 148), [(188,15),(250,15),(250,84),(211,110),(199,139),(195,170),(182,224),(155,232),(157,176),(165,144),(178,127),(181,89)], -1)],
    "h_goldfang": [((68,179), [(37,155),(68,152),(89,179),(114,197),(116,225),(88,232),(39,215)], 1),
                   ((181,181), [(179,155),(210,166),(219,205),(211,232),(172,232),(170,202)], -1)],
    "h_hawkeye": [((164,109), [(176,27),(218,27),(222,65),(200,103),(188,125),(173,116),(164,106),(170,80)], -1)],
    "h_nightmare": [((74,146), [(0,3),(66,3),(66,95),(58,137),(75,145),(85,173),(69,186),(69,254),(32,254),(30,184),(15,173),(18,145),(24,88)], 1),
                    ((193,151), [(204,108),(244,108),(255,152),(255,165),(222,185),(201,176),(191,156)], -1)],
    "h_shadowbow": [((168,145), [(173,5),(255,5),(255,121),(215,155),(203,207),(183,255),(160,255),(162,195),(160,168),(168,147),(181,110)], -1)],
    "h_starprayer": [((161,134), [(194,3),(234,3),(234,102),(210,130),(196,155),(180,244),(161,253),(145,241),(160,147),(151,135),(164,117),(183,102)], -1)],
    "h_thunder": [((66,135), [(4,73),(43,66),(67,80),(73,111),(69,142),(90,161),(76,192),(69,227),(36,227),(40,173),(22,153),(23,113)], 1)],
    "h_void": [((73,143), [(0,41),(40,34),(96,50),(100,102),(76,107),(83,140),(92,165),(80,190),(77,230),(48,230),(49,183),(38,161),(42,119),(28,113),(0,102)], 1)],
    "h_wardrum": [((176,159), [(196,99),(256,99),(256,185),(213,192),(191,221),(163,224),(158,196),(165,166),(179,145)], -1)],
}

# The six interior frames of each attack. The two end frames are the resting
# sprite. The waist turns independently of planted feet, tails and mounts.
# Angles are counterclockwise, offsets are in the original sprite's pixels.
# Each track follows one hand: (grip, degrees, forward, down).
ATTACKS = {
    "h_bloodblade": (
        (103, 208), (5, 11, -9, -13, -7, -2),
        [((86, 204), (19, 55, 13, -7, -6, 1),
          (-6, -12, 45, 40, 22, 6), (-17, -38, -39, -29, -12, -4))]),
    "h_berserker": (
        (123, 198), (6, 8, -11, -6, -9, -3),
        [((155, 164), (16, 37, -48, -27, 10, 6),
          (0, -5, 20, 14, 3, 0), (-8, -17, -17, -6, 1, 0)),
         ((91, 158), (-9, -21, 13, 78, 121, 55),
          (-3, -4, 2, 14, 28, 9), (0, -9, -15, -34, -22, -25))]),
    "h_thunder": (
        (125, 186), (2, 5, -5, -9, -4, 1),
        [((59, 160), (6, 11, -19, -9, -3, 0),
          (0, 3, 11, 4, 2, 0), (-18, -46, -7, 0, -9, -2)),
         ((194, 153), (12, 23, -27, -21, -6, 0),
          (-9, -14, 48, 34, 12, 0), (4, 9, -24, -13, 0, 2))]),
    "h_nightmare": (
        (137, 196), (1, 4, -6, -8, -4, -1),
        [((47, 165), (8, 16, 5, -3, -1, 0),
          (1, 1, 3, 3, 0, 0), (-4, -9, -7, -3, 0, 0)),
         ((196, 166), (17, 39, 10, -11, -4, 0),
          (-6, -14, 36, 41, 21, 5), (-5, -19, -26, -17, -6, 0))]),
    "h_frostsong": (
        (132, 185), (4, 7, -6, -8, -5, 0),
        [((188, 150), (9, 21, -43, -50, -27, -5),
          (-8, -15, 16, 20, 10, 2), (-10, -22, -16, -7, 0, 0))]),
    "h_fireling": (
        (127, 191), (3, 8, -8, -4, 3, 1),
        [((219, 197), (10, 24, -23, -11, 3, 0),
          (-15, -29, 54, 44, 7, -5), (-18, -38, -67, -52, -17, -4)),
         ((39, 205), (-12, -23, 11, 16, 7, 0),
          (10, 18, -16, -9, 4, 2), (-8, -25, -4, -3, -8, 0))]),
    "h_goldfang": (
        (116, 110), (6, 12, -10, -15, -6, 0),
        [((145, 86), (14, 32, -38, -56, -25, -6),
          (-2, -5, 12, 15, 6, 0), (0, 0, -3, 1, 0, 0))]),
    "h_hawkeye": (
        (128, 121), (-3, 2, 6, -4, -2, 0),
        [((176, 97), (8, 12, 13, 5, -3, -2),
          (12, 31, 40, 29, 18, 4), (-12, -24, -27, -23, -15, -6)),
         ((126, 140), (0, 4, 8, 10, 4, 0),
          (28, 13, -11, -18, -4, 0), (-33, -55, -62, -50, -22, -4))]),
    "h_shadowbow": (
        (124, 200), (3, 9, -6, -9, -4, 0),
        [((181, 189), (14, 25, -25, -30, -17, -4),
          (-10, -15, 11, 9, 5, 1), (-16, -24, -32, -20, -9, -2))]),
    "h_starprayer": (
        (126, 157), (0, 3, -4, -6, -2, 0),
        [((187, 140), (7, 13, -13, -20, -9, 0),
          (-3, -9, 15, 18, 6, 1), (-20, -48, -38, -16, -7, -1))]),
    "h_void": (
        (127, 208), (3, 8, 10, -12, -14, -4),
        [((63, 175), (9, -24, -50, -95, -112, -40),
          (5, 29, 56, 94, 85, 37), (-16, -69, -92, -49, -21, -13))]),
    "h_wardrum": (
        (112, 209), (4, 10, -8, -10, -7, -2),
        [((181, 184), (19, 47, -36, -57, -26, -4),
          (-8, -18, 19, 21, 13, 3), (-16, -36, -26, -11, 0, 0))]),
}

# Extra joints and close-fitting silhouettes for the grounded action.
ATTACK_OUTLINES = {
    "h_bloodblade": [
        [(34,193),(49,189),(65,186),(81,193),(90,192),(96,185),(115,187),
         (131,194),(250,165),(256,166),(256,219),(131,223),(125,231),
         (111,231),(89,219),(78,216),(32,215)]],
    "h_berserker": [
        [(148,160),(173,164),(185,152),(203,144),(214,138),(225,96),
         (256,97),(256,194),(217,187),(194,196),(153,186)],
        [(0,192),(42,174),(53,162),(82,148),(98,151),(100,167),(85,176),
         (61,204),(42,221),(47,256),(0,256)]],
    "h_thunder": [
        [(16,76),(49,67),(61,86),(64,106),(57,115),(62,141),(77,146),
         (81,168),(69,184),(80,225),(55,229),(46,184),(38,174),(38,149),
         (45,138),(36,122),(15,104)],
        [(184,146),(201,119),(232,107),(249,126),(249,187),(193,187),(184,175)]],
    "h_nightmare": [
        PARTS["h_nightmare"][0][1],
        [(203,106),(250,106),(256,140),(256,171),(222,178),(204,173),(205,148)]],
    "h_frostsong": [
        [(179,6),(256,6),(256,89),(209,97),(199,133),(210,149),(193,167),
         (181,228),(169,232),(164,219),(174,164),(170,146),(179,134),(186,86),(169,70),(165,38)]],
    "h_goldfang": [
        [(146,74),(161,62),(152,39),(162,13),(183,0),(208,0),(225,73),
         (192,78),(178,77),(155,94)]],
    "h_hawkeye": [
        [(180,15),(225,16),(219,86),(190,100),(182,114),(162,106),(165,90),(172,83)],
        [(110,131),(121,126),(136,126),(142,140),(134,153),(120,154),(111,148)]],
    "h_shadowbow": [
        [(179,0),(256,0),(256,141),(198,154),(194,169),(204,187),
         (192,211),(178,249),(150,249),(160,202),(161,184),(176,167),
         (183,134),(176,114),(182,88)]],
    "h_void": [
        [(0,39),(74,33),(96,54),(98,117),(74,126),(74,145),(87,160),
         (83,184),(74,192),(90,230),(65,235),(56,196),(43,187),(39,157),(49,152),
         (43,136),(0,126)]],
}

# Shoulder and elbow colors under the hand at full extension.
SLEEVES = {
    "h_bloodblade": ((65, 175), 32, "#914941"),
    "h_thunder": ((191, 157), 32, "#653d3b"),
    "h_nightmare": ((181, 167), 30, "#8c3043"),
    "h_frostsong": ((152, 150), 23, "#30adb4"),
    "h_hawkeye": ((143, 101), 18, "#c0abd8"),
    "h_shadowbow": ((149, 163), 27, "#689795"),
    "h_starprayer": ((159, 140), 19, "#b5ae75"),
    "h_void": ((85, 154), 33, "#34547b"),
    "h_wardrum": ((162, 167), 31, "#935d40"),
}


def cover_joints(body, unit):
    # Reconstruct just the clothing hidden beneath the resting weapon.
    draw = ImageDraw.Draw(body)
    if unit == "h_bloodblade":
        draw.polygon([(49,192),(103,184),(149,186),(166,220),(127,235),
                      (119,222),(95,220),(84,234),(46,221)], "#c8935c", "#332222", 5)
        draw.polygon([(46,194),(105,185),(148,192),(143,205),(47,212)], "#774039")
    elif unit == "h_void":
        draw.polygon([(58,149),(98,143),(123,180),(103,211),(67,201)],
                     "#36517a", "#271f22", 5)
        draw.polygon([(65,202),(105,206),(97,230),(69,227)], "#495170", "#271f22", 4)
    elif unit == "h_hawkeye":
        draw.ellipse((112,126,141,153), "#5c4051", "#2e222c", 4)
        draw.arc((112,126,141,153), 190, 310, "#916b5a", 3)
    elif unit == "h_nightmare":
        draw.polygon([(55,77),(71,70),(95,110),(68,129),(52,116)], "#ffcc77", "#39202a", 4)
        draw.ellipse((55,138,92,178), "#752539", "#271722", 5)
        draw.ellipse((167,146,199,188), "#8c3043", "#271722", 4)
    elif unit == "h_thunder":
        draw.ellipse((49,110,81,190), "#ccb193")
        draw.polygon([(49,177),(71,162),(84,211),(59,212)], "#8f483c")
    elif unit == "h_frostsong":
        draw.ellipse((154,138,188,168), "#31a6ae", "#292439", 4)
    elif unit == "h_shadowbow":
        draw.ellipse((145,157,184,204), "#563244", "#292132", 4)
    elif unit == "h_wardrum":
        draw.ellipse((148,159,184,207), "#814632", "#322321", 4)
    elif unit == "h_starprayer":
        draw.ellipse((147,129,166,152), "#b5ae75")


def arm(draw, start, end, width, color):
    for size, fill in ((width, "#322533"), (width-8, color)):
        draw.line([start, end], fill, size)
        x, y = start
        r = size // 2
        draw.ellipse((x-r, y-r, x+r, y+r), fill)


def attack_rig(unit, image, offset):
    hip, turns, tracks = ATTACKS[unit]
    contours = ATTACK_OUTLINES.get(unit, [outline for _, outline, _ in PARTS[unit]])
    used = Image.new("L", image.size)
    hands = []
    for outline, track in zip(contours, tracks, strict=True):
        mask = ImageChops.subtract(polygon_mask(image.size, outline), used)
        used = ImageChops.lighter(used, mask)
        hands.append((place(masked(image, mask), offset), track))
    body = masked(image, ImageChops.invert(used))
    cover_joints(body, unit)
    # Discard isolated slivers of the old weapon outline left in the pose.
    body = masked(body, connected_part_mask(body, Image.new("L", image.size, 255)))
    whole = place(body, offset)
    waist = (offset[0]+hip[0], offset[1]+hip[1])
    # Overlap at the belt so the upper body can turn without moving the feet.
    upper = whole.copy()
    lower = whole.copy()
    upper.paste(0, (0, waist[1]+8, CANVAS, CANVAS))
    lower.paste(0, (0, 0, CANVAS, waist[1]-8))
    if unit == "h_void":
        # Keep the entire shield on the shield arm.
        shield = (offset[0]+165, offset[1]+188, CANVAS, offset[1]+240)
        upper.paste(whole.crop(shield), shield)
        lower.paste(0, shield)
    elif unit == "h_frostsong":
        # The fin is part of the planted tail.
        fin = (0, offset[1]+154, offset[0]+78, CANVAS)
        lower.paste(whole.crop(fin), fin)
        upper.paste(0, fin)
    return lower, upper, waist, turns, hands


def attack_frame(unit, rig, offset, index, powered):
    lower, upper, waist, turns, hands = rig
    frame = lower.copy()
    strength = 1.25 if powered else 1
    torso = upper.copy()
    draw = ImageDraw.Draw(torso)
    for part_index, (hand, (grip, angles, forward, down)) in enumerate(hands):
        center = (offset[0]+grip[0], offset[1]+grip[1])
        dx, dy = round(strength*forward[index]), round(strength*down[index])
        end = (center[0]+dx, center[1]+dy)
        if unit in SLEEVES and part_index == int(unit in {"h_thunder", "h_nightmare"}):
            shoulder, width, color = SLEEVES[unit]
            start = (offset[0]+shoulder[0], offset[1]+shoulder[1])
            arm(draw, start, end, width, color)
        if unit == "h_hawkeye":
            if part_index == 0:
                bow = end
            else:
                # Nock travels with the draw hand, then the string snaps forward.
                nock = end if index < 3 else (bow[0]-7, bow[1])
                tip = (bow[0]+5, bow[1]-63)
                tail = (bow[0]-6, bow[1]+42)
                draw.line([tip, nock, tail], "#fff7c9", 3)
                if index < 3:
                    draw.line([nock, (bow[0]+41, bow[1])], "#ffda86", 5)
                arm(draw, (offset[0]+126, offset[1]+108), end, 19, "#b598ca")
        angle = angles[index] * strength
        rotated = hand.rotate(angle, resample=Image.Resampling.BICUBIC, center=center)
        torso.alpha_composite(rotated, (dx, dy))
    frame.alpha_composite(torso.rotate(turns[index]*strength, resample=Image.Resampling.BICUBIC, center=waist))
    return frame


def ultimate_angle(unit, side, t):
    keys = [(0,0),(.2,-66),(.4,-105),(.59,116),(.76,68),(1,0)]
    for (a,v),(b,w) in zip(keys,keys[1:]):
        if t <= b:
            angle = v+(w-v)*smoothstep((t-a)/(b-a))
            break
    else: angle=0
    if unit in {"h_hawkeye","h_shadowbow"}:
        angle *= .5
    if unit in {"h_fireling","h_goldfang"}:
        angle *= .48
    if unit in {"h_frostsong","h_nightmare","h_starprayer","h_thunder"}:
        angle *= .66
    return angle*side

def build(unit):
    image=Image.open(UNITS/f"{unit}.png").convert("RGBA")
    w,h=image.size
    offset=((CANVAS-w)//2,FOOT-h)
    used=Image.new("L",image.size)
    parts=[]
    for pivot,outline,side in PARTS[unit]:
        mask=ImageChops.subtract(polygon_mask(image.size,outline),used)
        used=ImageChops.lighter(used,mask)
        parts.append((pivot,place(masked(image,mask),offset),side))
    body=place(masked(image,ImageChops.invert(used)),offset)
    rig = attack_rig(unit, image, offset)
    atlas=Image.new("RGBA",(CELL*FRAMES,CELL*3))
    for mode in range(3):
        for i in range(FRAMES):
            t=i/(FRAMES-1)
            frame=place(image,offset) if i in (0,FRAMES-1) else body.copy()
            if mode < 2 and i not in (0, FRAMES-1):
                frame = attack_frame(unit, rig, offset, i-1, powered=mode == 1)
            elif i not in (0,FRAMES-1):
                for pivot,item,side in parts:
                    center=(offset[0]+pivot[0],offset[1]+pivot[1])
                    angle=ultimate_angle(unit,side,t)
                    rotated = item.rotate(angle, resample=Image.Resampling.BICUBIC,center=center)
                    if unit in {"h_fireling", "h_goldfang"}:
                        punch = math.sin(t*math.pi) * (24 + mode*14)
                        frame.alpha_composite(rotated, (round(-side*punch), round(-punch*(0.3+mode*0.4))))
                    else:
                        frame.alpha_composite(rotated)
            atlas.alpha_composite(frame.resize((CELL,CELL),Image.Resampling.LANCZOS),(i*CELL,mode*CELL))
    name=f"anim_{unit}"
    atlas.save(UNITS/f"{name}.png",optimize=True)
    template=(UNITS/f"{unit}.png.meta").read_text(encoding="utf-8")
    old=json.loads(template)["uuid"]
    meta=json.loads(template.replace(old,str(uuid.uuid5(uuid.NAMESPACE_URL,"ld-like/units/"+name))).replace(f'"{unit}"',f'"{name}"'))
    data=meta["subMetas"]["f9941"]["userData"]
    w,h=atlas.size
    data.update(width=w,height=h,rawWidth=w,rawHeight=h,trimX=0,trimY=0,offsetX=0,offsetY=0)
    data["vertices"].update(rawPosition=[-w/2,-h/2,0,w/2,-h/2,0,-w/2,h/2,0,w/2,h/2,0],
        uv=[0,h,w,h,0,0,w,0],minPos=[-w/2,-h/2,0],maxPos=[w/2,h/2,0])
    (UNITS/f"{name}.png.meta").write_text(json.dumps(meta,indent=2)+"\n",encoding="utf-8")

if __name__=="__main__":
    for unit in PARTS:
        build(unit)
