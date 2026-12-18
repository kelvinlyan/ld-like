"""Render original looping fantasy music and layered game sound effects."""
from pathlib import Path
import wave
import numpy as np

RATE = 24000
OUT = Path(__file__).resolve().parents[1] / "assets/resources/audio"
OUT.mkdir(parents=True, exist_ok=True)
rng = np.random.default_rng(714)


def time(seconds):
    return np.arange(round(seconds * RATE)) / RATE


def freq(note):
    return 440 * 2 ** ((note - 69) / 12)


def envelope(t, attack, release):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def tone(note, seconds, instrument):
    t = time(seconds)
    f = freq(note)
    p = 2 * np.pi * f * t
    if instrument == "pluck":
        y = sum(np.sin(p * h) * np.exp(-t * (4 + h * 1.5)) / h ** 1.3 for h in range(1, 7))
        y *= envelope(t, .008, .12)
    elif instrument == "flute":
        p += .3 * np.sin(t * 2 * np.pi * 5)
        y = (np.sin(p) + .19 * np.sin(2 * p) + .08 * np.sin(3 * p)) * envelope(t, .05, .13)
    elif instrument == "strings":
        y = sum((np.sin(p * h) + np.sin(p * h * 1.004)) / (2 * h ** 1.6) for h in range(1, 6))
        y *= envelope(t, .12, .20) * (0.86 + .14 * np.sin(t * 2 * np.pi * 4))
    else:
        y = (np.sin(p) + .55 * np.sin(p * 2.01) * np.exp(-t * 11)) * np.exp(-t * 4) * envelope(t, .004, .1)
    return y


def sweep(seconds, start, end, decay=3, harmonics=0):
    t = time(seconds)
    phase = 2 * np.pi * (start*t + (end-start)*t*t/(2*seconds))
    return (np.sin(phase) + harmonics*np.sin(2*phase)) * np.exp(-t*decay) * envelope(t, .008, .035)


def noise(seconds, decay=9, bright=True):
    t = time(seconds)
    samples = rng.normal(0, 1, len(t))
    if bright:
        samples = np.diff(samples, prepend=0) * .5
    else:
        samples = np.convolve(samples, np.ones(11)/11, mode="same") * 2
    return samples * np.exp(-t*decay) * envelope(t, .006, .04)


def layer(dst, src, at, gain=1, pan=0, wrap=False):
    if dst.ndim == 2:
        src = src[:, None] * np.array([np.sqrt((1-pan)/2), np.sqrt((1+pan)/2)])
    start = round(at * RATE)
    if wrap:
        np.add.at(dst, (np.arange(len(src))+start) % len(dst), src*gain)
    elif start < len(dst):
        n = min(len(src), len(dst)-start)
        dst[start:start+n] += src[:n]*gain


def write(name, y, peak=.85):
    y = y * peak / max(1e-6, np.max(np.abs(y)))
    with wave.open(str(OUT / (name+".wav")), "wb") as f:
        f.setnchannels(1 if y.ndim == 1 else 2)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes((y*32767).astype("<i2").tobytes())


def music(battle):
    beat = 60 / (132 if battle else 96)
    # D minor battle march / G major village theme. Eight-bar phrases with variations.
    chords = (
        [(50,57,65,69),(46,53,62,65),(48,55,64,67),(45,52,61,67),
         (50,57,65,69),(43,50,58,62),(46,53,62,65),(45,52,61,67)]
        if battle else
        [(55,62,67,71),(52,59,64,67),(48,55,64,67),(50,57,66,69),
         (55,62,67,71),(57,64,69,72),(48,55,64,67),(50,57,66,69)]
    )
    melody = (
        [[74,77,81,79,77],[77,74,72,74],[76,79,84,81,79],[73,76,79,76],
         [74,77,81,86,81],[79,77,74,70],[77,74,70,72],[73,76,69,73]]
        if battle else
        [[71,74,76,74],[71,67,64],[67,72,71,67],[66,69,74],
         [71,74,79,76],[76,72,69],[67,72,76,74],[69,66,62]]
    )
    dst = np.zeros((round(16*4*beat*RATE), 2))
    for bar in range(16):
        root, fifth, third, high = chords[bar%8]
        at = bar*4*beat
        def add(note, duration, pos, instrument, gain, pan=0):
            layer(dst, tone(note,duration*beat,instrument), at+pos*beat,gain,pan,True)
        for n in (root, third, high):
            add(n-12 if n == root else n, 3.95, 0, "strings", .085 if battle else .07, -.18)
        pattern = [root, fifth, third, fifth, high, third, fifth, third]
        for i,n in enumerate(pattern):
            add(n, .85, i*.5, "pluck", (.12 if battle else .16)*(1.2 if i%2==0 else .8), .35)
        for i in range(0, 4, 1 if battle else 2):
            add(root-12 if i%2==0 else fifth-12, .9 if battle else 1.7, i, "pluck", .17, -.25)
        notes = melody[bar%8]
        rhythm = [0, .75, 1.5, 2.5, 3.25] if len(notes)==5 else ([0,1,2,3] if len(notes)==4 else [0,1.25,2.5])
        for i,(n,pos) in enumerate(zip(notes,rhythm)):
            if bar>=8 and i==len(notes)-1 and bar%8 not in (3,7): n += 12 if n<75 else 0
            duration=(rhythm[i+1] if i+1<len(rhythm) else 4)-pos
            add(n, duration*.93, pos, "strings" if battle else "flute", .19, -.08)
            if battle: add(n-12, duration*.82, pos, "pluck", .08, .24)
        for i in ([0, .75, 2, 2.75, 3.5] if battle else [0,2]):
            layer(dst, sweep(.19,110,45,15),at+i*beat,.20 if battle else .07,0,True)
        for i in ([1,3] if battle else [1.5,3.5]):
            layer(dst, noise(.18,22),at+i*beat,.15 if battle else .045,.25,True)
        if battle:
            for i in range(8):
                layer(dst,noise(.075,31),at+i*.5*beat,.035,.5,True)
    # Circular stereo room reflections preserve the loop boundary.
    wet=dst.copy()
    for ms,gain in [(73,.13),(137,.09),(223,.06),(317,.04)]:
        wet += np.roll(dst[:,::-1],round(ms*RATE/1000),axis=0)*gain
    write("music_battle" if battle else "music_home",wet,.82)


def effect(name, duration, parts):
    dst=np.zeros(round(duration*RATE))
    for at,src,gain in parts: layer(dst,src,at,gain)
    write(name,dst)


if __name__ == "__main__":
    music(False)
    music(True)
    effect("attack_slash",.25,[(0,noise(.19,12),.8),(.03,sweep(.19,1600,270,12,.2),.42)])
    effect("attack_bow",.25,[(0,sweep(.16,510,190,18,.5),.7),(.015,noise(.16,17),.5)])
    effect("attack_gun",.29,[(0,noise(.17,20,False),.8),(0,sweep(.17,250,48,17),.65),(.025,noise(.20,24),.55)])
    effect("attack_magic",.34,[(0,sweep(.29,370,1100,6,.4),.7),(.04,tone(83,.26,"bell"),.35)])
    effect("attack_heavy",.33,[(0,sweep(.30,175,45,10,.35),.85),(.03,noise(.22,12,False),.65)])
    effect("hit",.16,[(0,noise(.13,28,False),.7),(0,sweep(.12,150,65,28,.4),.7)])
    effect("hit_critical",.28,[(0,sweep(.21,700,155,15,.4),.7),(0,noise(.20,18),.6),(.025,tone(94,.22,"bell"),.3)])
    effect("skill_ice",.55,[(0,noise(.43,8),.35),(.015,tone(88,.38,"bell"),.7),(.07,tone(95,.43,"bell"),.55),(.17,tone(100,.36,"bell"),.3)])
    effect("skill_fire",.58,[(0,sweep(.45,420,65,5,.4),.6),(.025,noise(.52,7,False),.85),(.06,noise(.40,10),.5)])
    effect("skill_lightning",.54,[(i*.065,noise(.16,18),.6) for i in range(5)]+[(0,sweep(.45,880,130,8,.8),.65)])
    effect("skill_magic",.60,[(0,sweep(.48,280,940,4,.4),.65),(.1,tone(83,.45,"bell"),.55),(.17,tone(90,.42,"bell"),.4)])
    effect("skill_impact",.50,[(0,noise(.42,9,False),.75),(0,sweep(.42,200,40,6,.4),.95),(.06,noise(.32,9),.4)])
    effect("ultimate_physical",1.20,[(0,sweep(.43,280,880,1,.6),.48),(.28,noise(.75,5,False),.8),(.3,sweep(.82,155,30,3,.6),1),(.31,noise(.45,6),.52)])
    effect("ultimate_magic",1.35,[(0,sweep(.68,180,950,1,.45),.6),(.28,sweep(.9,300,55,3,.5),.77),(.35,noise(.8,4,False),.7),(.29,tone(81,.85,"bell"),.55),(.39,tone(88,.85,"bell"),.42)])
    effect("enemy_death",.30,[(0,sweep(.26,190,49,10),.5),(0,noise(.24,13,False),.55)])
    effect("ui_click",.11,[(0,tone(82,.10,"bell"),.75)])
    effect("summon",.55,[(i*.085,tone(n,.30,"bell"),.65) for i,n in enumerate([67,74,79,83])])
    effect("reward",.80,[(i*.11,tone(n,.34,"bell"),.65) for i,n in enumerate([72,76,79,84,88])])
    effect("boss",1.15,[(0,tone(38,.75,"strings"),.75),(.22,tone(37,.8,"strings"),.8),(.30,sweep(.75,110,35,3,.5),.55)])
    effect("victory",1.45,[(i*.19,tone(n,.68,"strings"),.7) for i,n in enumerate([67,71,74,79,83])]+[(.76,tone(79,.66,"bell"),.55)])
    effect("defeat",1.15,[(i*.25,tone(n,.59,"strings"),.7) for i,n in enumerate([62,58,50])])
