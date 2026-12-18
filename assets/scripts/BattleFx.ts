import { Pen, X, Y, hex } from './Pen';
import R from './game/Logic';

// 仅用战斗时钟和命中快照作画。暂停、倍速和图鉴演示走同一个时间轴，不消耗战斗随机数。
const TAU = 2 * Math.PI;
const WHITE = '#fffcdf', ICE = '#64e2ff', FIRE = '#ff6828', GOLD = '#ffbd31', VIOLET = '#b080ff';
const tint: Record<string, string> = {
    bloodblade: '#ff3057', berserker: '#ff731e', thunder: '#53acff', nightmare: '#ab48ff',
    frostsong: ICE, fireling: FIRE, wardrum: '#ff9e33', goldfang: GOLD,
    hawkeye: '#faff86', shadowbow: '#d182ff', starprayer: '#66ffda', void: '#9870ff',
};
const clamp = (t: number) => Math.max(0, Math.min(1, t));
const out = (t: number) => 1 - (1 - clamp(t)) ** 3;
const wave = (t: number) => Math.sin(clamp(t) * Math.PI);

function glow(p: Pen, x: number, y: number, r: number, c: string, alpha: number) {
    for (let i = 4; i > 0; i--) p.circleFill(x, y, r * i / 4, hex(c, alpha * (5 - i) * 0.065));
}

function spark(p: Pen, x: number, y: number, r: number, c: string, a: number) {
    if (r < 0.4 || a <= 0) return;
    const k = r * 0.26;
    p.poly([[x, y-r], [x+k, y-k], [x+r*0.78, y], [x+k, y+k], [x, y+r], [x-k, y+k],
        [x-r*0.78, y], [x-k, y-k]], hex(c, a));
    p.circleFill(x, y, r * 0.2, hex(WHITE, a));
}

// 两条半径不同的弧围成刀光，尾端收尖。俯视风带和地面涟漪也用这条曲线。
function sweep(p: Pen, x: number, y: number, r: number, angle: number, span: number, width: number,
    c: string, a: number, squash = 1) {
    if (a <= 0 || r < 1) return;
    const rim: number[][] = [], edge: number[][] = [];
    const n = Math.ceil(Math.abs(span) * 4) + 3;
    for (let i = 0; i <= n; i++) {
        const f = i / n, theta = angle + f * span;
        const dx = Math.cos(theta), dy = Math.sin(theta) * squash;
        const inner = r - Math.min(r, width) * Math.sin(f * Math.PI) * (0.45 + f);
        rim.push([x + dx * r, y + dy * r]);
        if (i && i !== n) edge.push([x + dx * inner, y + dy * inner]);
    }
    p.poly(rim.concat(edge.reverse()), hex(c, a));
}

function burst(p: Pen, x: number, y: number, r: number, t: number, c: string, count = 7) {
    if (t < 0 || t >= 1) return;
    const a = 1 - t * t, d = out(t);
    if (t < 0.42) spark(p, x, y, r * 0.55 * (1 - t / 0.42), WHITE, a);
    for (let i = 0; i < count; i++) {
        const angle = TAU * i / count + 0.33, vx = Math.cos(angle), vy = Math.sin(angle);
        const reach = r * (0.79 + 0.21 * Math.sin(i * 8)) * (0.22 + 0.78 * d);
        const b = reach * (0.18 + 0.8 * t), w = Math.min(4.5, r * 0.09) * a;
        p.poly([[x+vx*reach, y+vy*reach], [x+vx*b-vy*w, y+vy*b+vx*w], [x+vx*b+vy*w, y+vy*b-vx*w]],
            hex(i % 3 === 0 ? WHITE : c, a));
    }
}

function bolt(p: Pen, x: number, y: number, tx: number, ty: number, t: number, c: string, w: number) {
    if (t < 0 || t >= 1) return;
    const dx = tx - x, dy = ty - y, length = Math.hypot(dx, dy) || 1;
    const a = 1 - t * t, seed = Math.floor(t * 7) + x;
    const n = Math.max(3, Math.ceil(length / 17));
    let px = x, py = y;
    for (let i = 1; i <= n; i++) {
        const offset = i === n ? 0 : Math.sin(seed * 13 + i * 17) * Math.min(10, length * 0.15) / length;
        const nx = x + dx * i / n - dy * offset, ny = y + dy * i / n + dx * offset;
        p.line(px, py, nx, ny, hex(c, 0.7 * a), w);
        p.line(px, py, nx, ny, hex('#f4ffff', a), w * 0.36);
        px = nx; py = ny;
    }
    spark(p, tx, ty, 10 * a, c, a);
}

// 双箭从同一弦上发射，途中分开，到目标处收束。箭头始终沿轨迹切线。
export function arrow(p: Pen, x: number, y: number, tx: number, ty: number, t: number,
    c: string, bend = 0, size = 1) {
    if (t < 0 || t >= 1) return;
    const dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy) || 1;
    const pos = (k: number) => {
        const b = bend * Math.sin(k * Math.PI) / dist;
        return [x + dx * k - dy * b, y + dy * k + dx * b];
    };
    const [px, py] = pos(t), [bx, by] = pos(Math.max(0, t - 0.19));
    const angle = Math.atan2(py - by, px - bx), u = Math.cos(angle) * size, v = Math.sin(angle) * size;
    const pt = (a: number, b: number) => [px + u*a - v*b, py + v*a + u*b];
    p.poly([pos(Math.max(0, t - 0.42)), pt(0, -3.5), pt(0, 3.5)], hex(c, 0.32));
    p.line(px-u*15, py-v*15, px, py, hex('#302234'), 3.1 * size);
    p.line(px-u*15, py-v*15, px, py, hex(WHITE), 1.45 * size);
    p.poly([pt(6, 0), pt(-2, -3.3), pt(-1, 0), pt(-2, 3.3)], hex(c), hex('#312737'), size);
    p.poly([pt(-11, 0), pt(-16, -2.7), pt(-15, 0), pt(-16, 2.7)], hex(c));
}

function coin(p: Pen, x: number, y: number, t: number, a: number) {
    const w = 2 + 4 * Math.abs(Math.cos(t * TAU));
    p.ellipseFill(x, y, w+1.4, 8, hex('#813619', a));
    p.ellipseFill(x, y-1, w, 6.6, hex(GOLD, a));
    p.ellipseStroke(x, y-1, w * 0.73, 4.6, hex('#fff49b', a), 1.4);
    p.line(x, y-3, x, y+1, hex('#bd571e', a), 1.4);
}

function crystal(p: Pen, x: number, y: number, size: number, tilt: number, a: number) {
    const tip = [x + Math.sin(tilt) * size, y - Math.cos(tilt) * size];
    const w = size * 0.21;
    p.poly([[x-w, y-3], tip, [x+w, y-3], [x, y+2]], hex('#3994ee', a), hex('#c3faff', a), 1.2);
    p.poly([[x-w, y-3], tip, [x, y+1]], hex('#9afaff', a));
}

function flame(p: Pen, x: number, y: number, size: number, phase: number, a: number) {
    if (size < 1) return;
    const g = p.g, w = size * 0.37, z = Math.sin(phase) * w;
    const cx = X(x), cy = Y(y), h = size;
    g.fillColor = hex('#ff5325', a);
    g.moveTo(cx, cy);
    g.bezierCurveTo(cx-w*1.2, cy, cx-w, cy+h*0.42, cx-w*0.85, cy+h*0.65);
    g.quadraticCurveTo(cx-w*0.6, cy+h*0.39, cx-w*0.37, cy+h*0.38);
    g.bezierCurveTo(cx-w*0.56, cy+h*0.75, cx+z*0.7, cy+h*0.7, cx+z, cy+h);
    g.quadraticCurveTo(cx+w*0.88, cy+h*0.66, cx+w*0.37, cy+h*0.36);
    g.quadraticCurveTo(cx+w*0.66, cy+h*0.41, cx+w, cy+h*0.55);
    g.bezierCurveTo(cx+w*0.92, cy+h*0.42, cx+w*1.3, cy, cx, cy);
    g.close(); g.fill();
    g.fillColor = hex('#ffc037', a);
    g.moveTo(cx, cy);
    g.bezierCurveTo(cx-w, cy, cx-w*0.42, cy+h*0.4, cx+z*0.4, cy+h*0.65);
    g.bezierCurveTo(cx, cy+h*0.4, cx+w*1.1, cy+h*0.04, cx, cy);
    g.close(); g.fill();
    p.ellipseFill(x, y-h*0.14, w*0.29, h*0.13, hex('#fff7a1', a));
}

function aim(p: Pen, x: number, y: number, r: number, c: string, a: number) {
    p.circleStroke(x, y, r, hex(c, a), 1.8);
    for (let i = 0; i < 4; i++) {
        const u = Math.cos(i * Math.PI / 2), v = Math.sin(i * Math.PI / 2);
        p.line(x+u*(r-5), y+v*(r-5), x+u*(r+4), y+v*(r+4), hex(c, a), 2.4);
    }
}

function motes(p: Pen, x: number, y: number, r: number, t: number, c: string, n: number) {
    for (let i = 0; i < n; i++) {
        const k = (i * 0.617 + t) % 1;
        spark(p, x + Math.sin(i * 14 + t * 2) * r, y + 8 - k * r * 2, 5 * wave(k), c, wave(k));
    }
}

export function drawUnitAura(p: Pen, unit: any, x: number, y: number, time: number) {
    if (unit.rageUntil > time || unit.frenzyUntil > time || unit.lastStandUntil > time) {
        motes(p, x, y, 22, time * 1.8, GOLD, 6);
        sweep(p, x, y + 12, 24, time * 9, 4.4, 5, FIRE, 0.9, 0.35);
    }
    if (unit.marchUntil > time || unit.starBlessingUntil > time) {
        motes(p, x, y, 20, time, unit.marchUntil > time ? GOLD : tint.starprayer, 5);
    }
    if (unit.voidStacks) {
        for (let i = 0; i < unit.voidStacks; i++) {
            const a = time * 2 + TAU * i / unit.voidStacks;
            spark(p, x + Math.cos(a)*24, y + Math.sin(a)*8, 5, VIOLET, 1);
        }
    }
}

export function drawEnemyStatus(p: Pen, m: any, time: number) {
    const { x, y } = m;
    if (m.burning) flame(p, x + 10, y + 10, 16 + Math.sin(time * 16) * 3, time * 13, 0.92);
    if (m.frozenUntil > time) {
        p.poly([[x-16,y+9],[x-12,y-14],[x+4,y-19],[x+16,y-6],[x+13,y+14],[x-5,y+17]],
            hex(ICE, 0.36), hex('#b6fbff', 0.95), 1.5);
        crystal(p, x-9, y+13, 17, -0.42, 0.95);
        crystal(p, x+8, y+14, 12, 0.4, 0.9);
    } else if (m.stunUntil > time) {
        for (let i = 0; i < 3; i++) {
            const theta = time * 7 + TAU * i / 3;
            spark(p, x + Math.cos(theta)*12, y-17 + Math.sin(theta)*3, 4.5, GOLD, 1);
        }
    }
    if (m.armorBreakUntil > time || m.breaker?.until > time) {
        p.poly([[x-12,y+12],[x-7,y+14],[x-2,y+12],[x-7,y+19]], hex('#ff8052'), hex('#602430'), 1);
    }
}

export function drawHeroShot(p: Pen, pr: any, t: number) {
    const { kind, x0, y0, tx2: x, ty2: y } = pr;
    const c = tint[kind] || GOLD;
    const dir = Math.atan2(y-y0, x-x0);
    if (kind === 'bloodblade' || kind === 'berserker') {
        const a = dir - 1.9 + 2.6*t;
        sweep(p, x, y, 23, a, 1.9, 7, c, 1-t*t);
        sweep(p, x, y, 21, a+0.2, 1.55, 2, WHITE, 1-t*t);
    } else if (kind === 'thunder') {
        bolt(p, x0, y0, x, y, t, c, 3);
    } else if (kind === 'hawkeye' || kind === 'shadowbow') {
        arrow(p, x0, y0, x, y, t, c);
    } else {
        const px = x0 + (x-x0)*t, py = y0 + (y-y0)*t - wave(t)*9;
        const u = Math.cos(dir), v = Math.sin(dir);
        p.poly([[px-u*22,py-v*22],[px-v*5,py+u*5],[px+v*5,py-u*5]], hex(c, 0.55));
        if (kind === 'goldfang') coin(p, px, py, t, 1);
        else if (kind === 'starprayer') spark(p, px, py, 9, c, 1);
        else if (kind === 'frostsong') crystal(p, px, py, 14, dir + Math.PI / 2, 1);
        else {
            p.circleFill(px, py, 5.5, hex(c));
            p.circleFill(px, py, 3, hex(kind === 'void' || kind === 'nightmare' ? '#36215f' : WHITE));
        }
    }
}

export function drawFields(ground: Pen, p: Pen, s: any) {
    for (const f of s.heroEffects) {
        if (f.kind === 'burn') continue;
        const r = f.radius * R.LAYOUT.cell, x = f.x, y = f.y;
        const age = s.time - f.startedAt;
        if (f.kind === 'minionWind') {
            const a = 0.5 + 0.5 * out(age * 6);
            ground.ellipseFill(x, y+6, r, 0.62*r, hex('#65cdd9', 0.33));
            // 上宽下窄的风柱。风带沿螺旋上升，中心保留透明，露出路径上的怪物。
            for (let i = 0; i < 8; i++) {
                const k = (age * 1.6 + i / 8) % 1;
                const cy = y + 10 - k*r*1.55*a, cx = x + Math.sin(k*5 + age*8)*r*0.14;
                const size = r * (0.36 + k*0.69) * a;
                const start = age * 14 + i * 2.4;
                p.ellipseFill(cx, cy, size, size*0.37, hex('#6ce0f5', 0.13));
                sweep(p, cx, cy, size, start, 4.7, 7, '#77dfff', 0.78, 0.4);
                sweep(p, cx, cy-1, size, start+0.38, 3.5, 3.4, '#e5ffff', 0.95, 0.4);
                const angle = start + 2;
                p.circleFill(cx + Math.cos(angle)*size, cy + Math.sin(angle)*size*0.4, 1.8, hex(WHITE, 0.8));
            }
        } else if (f.kind === 'frostField' || f.kind === 'minionStars') {
            const ice = f.kind === 'frostField';
            const c = ice ? ICE : '#a992ff';
            ground.circleFill(x, y, r, hex(ice ? '#419bed' : '#7054de', 0.28));
            ground.circleStroke(x, y, r, hex(c, 0.68), 2);
            for (let i = 0; i < 6; i++) {
                const a = TAU * i / 6, dx = Math.sin(a), dy = Math.cos(a);
                sweep(ground, x, y, r-5, age*1.5+a, 0.87, 3, WHITE, 0.83);
                if (ice) {
                    ground.line(x, y, x + dx*r*0.92, y + dy*r*0.92, hex('#b3f4ff', 0.45), 2);
                    crystal(ground, x + dx*r*0.9, y + dy*r*0.9, 16+Math.sin(age*6+i)*4, dx*0.5, 0.92);
                } else spark(ground, x + dx*r*0.8, y + dy*r*0.8, 6, WHITE, 0.85);
            }
        } else if (f.kind === 'firePatch') {
            const a = clamp((f.expiresAt - s.time) * 4);
            ground.circleFill(x, y, r, hex('#fd5826', 0.22 * a));
            for (let i = 0; i < 7; i++) {
                const theta = i*TAU/7;
                flame(ground, x+Math.cos(theta)*r*0.78, y+Math.sin(theta)*r*0.78,
                    21+6*Math.sin(s.time*12+i), s.time*8+i, a);
            }
        }
    }
}

export function drawSkill(ground: Pen, p: Pen, e: any) {
    if (e.t > e.dur || e.t <= 0) return;
    const t = 1 - e.t / e.dur, a = 1 - t*t, k = out(t);
    const { x, y, x0, y0, radius: r, key } = e;
    const angle = Math.atan2(y-y0, x-x0);
    switch (key) {
        case 'impact':
            burst(p, x, y, e.double ? 23 : 15, t, e.double ? '#ebaeff' : '#ffae53', e.double ? 8 : 5);
            break;
        case 'coins':
            for (let i = -1; i <= 1; i++) {
                const cy = y - 9 - wave(t*0.88)*(i ? 30 : 47) - t*12;
                coin(p, x+i*k*16, cy, t+i*0.28, a);
                spark(p, x+i*k*16+4, cy-6, 5*wave(t*2), WHITE, a);
            }
            break;
        case 'arc':
            bolt(p, x0, y0, x, y, t, ICE, 6);
            break;
        case 'sonic':
        case 'frostPulse':
        case 'gust': {
            const c = key === 'sonic' ? '#dc85ff' : '#b5faff';
            const scale = key === 'gust' ? 0.55 : 1;
            p.ellipseStroke(x, y, k*r, k*r*scale, hex(c, a*0.75), 2.7*a);
            for (let i = 0; i < 3; i++) sweep(p, x, y, r*k*0.86, t*6 + i*TAU/3, 1.9, 5, c, a, scale);
            break;
        }
        case 'hammer':
        case 'quake': {
            const big = key === 'quake', size = big ? r : 34;
            const cx = x, cy = y+9;
            ground.ellipseFill(cx, cy, size*k, size*k*0.6, hex('#672f21', 0.4*a));
            ground.ellipseStroke(cx, cy, size*k, size*k*0.6, hex('#ffcd6e', a), 4*a);
            for (let i = 0; i < 8; i++) {
                const u = Math.cos(i*TAU/8+0.2), v = Math.sin(i*TAU/8+0.2)*0.62;
                const d = size * k * (0.65 + (i%2)*0.3);
                if (big) {
                    const crack = [[cx,cy],[cx+u*d*0.44-v*7,cy+v*d*0.43+u*4],[cx+u*d*0.59,cy+v*d*0.5],
                        [cx+u*d,cy+v*d],[cx+u*d*0.5,cy+v*d*0.62]];
                    ground.poly(crack, hex('#502839', a));
                }
                const px = cx + u*d, py = cy + v*d - wave(t)*(big ? 28 : 14);
                const w = (big ? 5 : 3)*a;
                p.poly([[px-w,py],[px,py-w*1.5],[px+w,py-w],[px+w,py+w],[px,py+w*1.3]],
                    hex(i%2 ? '#c79060' : '#ffdd91', a), hex('#5c3b35', a), 1);
            }
            burst(p, x, y, size*0.78, t*1.5, GOLD);
            break;
        }
        case 'shatter':
            for (const side of [-1, 1]) {
                const cx = x + side*k*13, cy = y - wave(t)*16;
                p.poly([[cx,cy-11],[cx+side*9,cy-8],[cx+side*8,cy+3],[cx,cy+11],
                    [cx+side*3,cy],[cx,cy-3]], hex('#90a7c9', a), hex('#3b354d', a), 1.8);
            }
            burst(p, x, y, 29, t, FIRE);
            break;
        case 'iceShot':
            if (t < 0.5) {
                const v = t*2;
                crystal(p, x0+(x-x0)*v, y0+(y-y0)*v, 22, angle+Math.PI/2, 1);
            } else burst(p, x, y, 27, t*2-1, ICE);
            break;
        case 'iceSpike':
        case 'iceBreak':
            for (let i = -1; i <= 1; i++) {
                const cy = key === 'iceBreak' ? y-wave(t)*14 : y+15;
                crystal(p, x+i*(key === 'iceBreak' ? k*19 : 9), cy, (i ? 24 : 38)*out(t*3)*a, i*0.44, a);
            }
            burst(p, x, y, 33, t, ICE);
            break;
        case 'deadly':
        case 'execute':
        case 'sweep':
        case 'blast': {
            const c = key === 'blast' ? '#ff459a' : key === 'sweep' ? GOLD : '#ff244a';
            const size = r || 37;
            const start = angle + (e.second ? Math.PI : 0) + k*2.7 - 3.2;
            sweep(p, x, y, size, start, 3.7, 14, c, a);
            sweep(p, x, y, size-2, start+0.3, 3.3, 4, WHITE, a);
            if (key === 'execute' || key === 'blast') {
                sweep(p, x, y, size, start+Math.PI, 3.2, 9, c, a);
                p.circleFill(x, y, k*size, hex(c, 0.24*a));
            }
            burst(p, x, y, size, t, c);
            break;
        }
        case 'pierce':
        case 'splitArrow': {
            const spear = key === 'pierce', v = t*1.35;
            const c = spear ? '#ff9841' : e.second ? '#ffd577' : VIOLET;
            if (spear) {
                const end = clamp(v);
                p.line(x0, y0, x0 + (x-x0)*end, y0 + (y-y0)*end, hex(FIRE, a*0.35), 9*a);
                p.line(x0, y0, x0 + (x-x0)*end, y0 + (y-y0)*end, hex(WHITE, a*0.85), 2.8*a);
            }
            arrow(p, x0, y0, x, y, v, c, spear ? 0 : 14*Math.sign(x-x0), spear ? 1.45 : 1);
            burst(p, x, y, 20, (t-0.67)*3, c, 5);
            break;
        }
        case 'splitShell':
        case 'assist':
        case 'ember':
        case 'drain':
        case 'echo':
        case 'blood': {
            const transfer = key === 'blood' || key === 'echo' || key === 'drain';
            const c = key === 'blood' ? '#ff3264' : key === 'echo' ? tint.starprayer
                : key === 'drain' ? VIOLET : key === 'ember' ? FIRE : GOLD;
            const v = t * (transfer ? 1 : 1.6);
            for (let i = 3; i >= 0; i--) {
                const u = v - i*0.064;
                if (u < 0 || u >= 1) continue;
                const cx = x0 + (x-x0)*u + (e.bend || 0)*wave(u)*16;
                const cy = y0 + (y-y0)*u - wave(u)*(e.bend ? 32 : 15);
                p.circleFill(cx, cy, 5.6-i, hex(c, 1-i*0.21));
                if (i === 0) p.circleFill(cx, cy, 3, hex(e.bend ? '#423349' : WHITE));
            }
            if (!transfer) burst(p, x, y, 22, (t-0.61)*2.5, c, 6);
            else spark(p, x, y, 12 * wave((t-0.6)*2.5), c, a);
            break;
        }
        case 'lock':
            aim(p, x, y, 23-10*k, e.weak ? '#ff5352' : GOLD, a);
            break;
        case 'rage':
            motes(p, x, y, 29, t, GOLD, 6);
            burst(p, x, y, 40, t, FIRE);
            break;
        case 'meteor':
            for (let i = 0; i < 3; i++) {
                const f = t*1.5 - i*0.2;
                if (f < 0 || f > 1) continue;
                const cx = x+(i-1)*r*0.52, cy = y+(i === 1 ? -9 : 6);
                if (f < 0.5) {
                    const dx = cx+40*(1-f*2), dy = cy-90*(1-f*2);
                    p.poly([[dx+17,dy-45],[dx-7,dy-3],[dx+6,dy+2]], hex(VIOLET, 0.66));
                    spark(p, dx, dy, 13, '#fff5a1', 1);
                } else burst(p, cx, cy, 35, f*2-1, '#ffcf71');
            }
            break;
        case 'nova':
        case 'ignite':
            glow(p, x, y, r || 30, key === 'nova' ? VIOLET : FIRE, a);
            burst(p, x, y, r || 30, t, key === 'nova' ? '#fffcb2' : GOLD, 10);
            break;
        case 'eclipse':
        case 'rift':
            ground.ellipseFill(x, y, r*k, r*0.45*k, hex('#281c55', 0.64*a));
            for (const side of [-1, 1]) {
                sweep(p, x, y, r*k, t*9 + side*Math.PI/2, 3, 11, VIOLET, a, 0.48);
                const w = wave(t)*11;
                p.poly([[x+side*13,y-38*k],[x+side*w,y],[x-side*10,y+30*k],[x,y]], hex('#d8b6ff', a));
            }
            break;
    }
}

export function drawUltimate(ground: Pen, p: Pen, e: any) {
    if (e.t > e.dur || e.t <= 0) return;
    const { x, y, x0, y0, key, radius: r, points } = e;
    const t = 1 - e.t / e.dur, c = tint[key];
    const a = 1 - t*t, k = out(t*1.75), sign = e.second ? -1 : 1;
    // 起手聚光。大范围底色放在角色下方，前景只留高光和命中的局部反馈。
    if (t < 0.52) {
        const f = wave(t / 0.52);
        glow(ground, x0, y0-5, 50, c, f);
        ground.ellipseStroke(x0, y0+14, 32-13*f, 9, hex(WHITE, f), 2);
        for (let i = 0; i < 5; i++) {
            const angle = i*TAU/5 + sign*t*3;
            spark(p, x0 + Math.cos(angle)*(42-20*f), y0 + Math.sin(angle)*(40-18*f)-7, 6*f, c, f);
        }
    }
    switch (key) {
        case 'bloodblade':
        case 'nightmare': {
            const blood = key === 'bloodblade';
            const size = r*k;
            ground.circleFill(x, y, size, hex(blood ? '#b41132' : '#38215e', 0.28*a));
            for (let i = 0; i < 3; i++) {
                const angle = i*TAU/3 + sign*k*3 + sign*t*5;
                sweep(p, x, y, size, angle, 2.3, blood ? 17 : 25, c, a);
                sweep(p, x, y, size-2, angle+0.28, 1.86, 4, WHITE, a);
                sweep(p, x, y, size*0.74, angle-0.35, 1.9, 7, c, a*0.65);
                if (!blood) {
                    const px = x+size*0.8*Math.cos(angle), py = y+size*0.8*Math.sin(angle);
                    p.ellipseFill(px, py, 11, 5, hex('#311937', a));
                    p.ellipseFill(px, py, 3, 7, hex('#ffa6fe', a));
                }
            }
            for (const m of points) burst(p, m.x, m.y, 25, t*2-0.3, c, 5);
            break;
        }
        case 'berserker':
        case 'wardrum': {
            const march = key === 'wardrum';
            const size = march ? R.LAYOUT.cell * 1.26 : r;
            glow(ground, x, y, size, c, a);
            for (let i = 0; i < 3; i++) {
                const v = clamp(t*1.4 - i*0.17);
                if (v > 0 && v < 1) ground.circleStroke(x, y, size*out(v), hex(i === 1 ? WHITE : GOLD, 1-v), 5*(1-v));
            }
            if (march) {
                for (const m of points) for (let i = 0; i < 2; i++) {
                    const cy = m.y + 10 - t*37 + i*9;
                    p.poly([[m.x-10,cy],[m.x,cy-7],[m.x+10,cy],[m.x+10,cy+5],[m.x,cy-2],[m.x-10,cy+5]],
                        hex(i ? GOLD : WHITE, wave(t)));
                }
            } else {
                for (let i = -3; i <= 3; i++) flame(ground, x+i*13, y+16,
                    (81-Math.abs(i)*12)*wave(t), t*15+i, a);
                burst(p, x, y-5, size*0.85, t, GOLD, 12);
            }
            break;
        }
        case 'thunder': {
            const color = e.overload ? GOLD : c;
            ground.circleFill(x, y, r*k, hex(color, 0.18*a));
            for (let i = 0; i < 5; i++) {
                const b = TAU*i/5 + t*2;
                sweep(ground, x, y, r*k, b, 1.23, 6, color, a);
            }
            points.forEach((m: any, i: number) => {
                const f = t*1.6 - i%4*0.12;
                bolt(p, m.x+sign*22, m.y-110, m.x, m.y, f, color, e.overload ? 15 : 10);
                burst(p, m.x, m.y, 34, f-0.12, color);
                if (e.overload) bolt(p, m.x-28, m.y-76, m.x, m.y, f-0.21, ICE, 6);
            });
            break;
        }
        case 'frostsong':
            for (let i = 0; i < 12; i++) {
                const b = TAU*i/12, f = wave(t*1.3-i%3*0.13);
                if (f > 0.02) crystal(p, x+Math.cos(b)*r*0.77, y+Math.sin(b)*r*0.77, 38*f, Math.cos(b)*0.4, a);
            }
            burst(p, x, y, r*0.71, t, ICE, 9);
            break;
        case 'fireling':
            ground.circleFill(x, y, r*k, hex('#ff4a23', a*0.31));
            ground.circleStroke(x, y, r*k, hex(GOLD, a), 4*a);
            for (let i = 0; i < 12; i++) {
                const b = TAU*i/12 + t, f = wave(t*1.3 - i%4*0.09);
                const cx = x + Math.cos(b)*r*k*0.78, cy = y + Math.sin(b)*r*k*0.78;
                if (f > 0.02) flame(p, cx, cy, (42+11*Math.sin(i*7+t*13))*f, t*15+i, a);
                spark(p, cx, cy-60*t, 5*f, GOLD, a);
            }
            burst(p, x, y, r, t*1.45, WHITE, 10);
            break;
        case 'goldfang':
            glow(ground, x, y, r, GOLD, a);
            for (let i = 0; i < 14; i++) {
                const b = i*TAU/14+t*5;
                const d = r*(0.45+0.46*(i%2))*k;
                const cx = x+Math.cos(b)*d, cy = y+Math.sin(b)*d*0.75-wave(t)*30;
                coin(p, cx, cy, t + i*0.23, a);
                spark(p, cx+5, cy-7, 5, WHITE, a);
            }
            burst(p, x, y, r, t, GOLD, 10);
            break;
        case 'hawkeye':
            aim(p, x, y, 41 - 27*out(t*3.5), '#fff084', a);
            if (t < 0.25) p.line(x0,y0-7,x,y,hex('#ff5744', 0.9), 1.6);
            else {
                const fade = 1 - (t-0.25)/0.75;
                p.line(x0, y0-7, x, y, hex(GOLD, fade*0.76), 14*fade);
                p.line(x0, y0-7, x, y, hex(WHITE, fade), 5*fade);
                burst(p, x, y, 49, 1-fade, GOLD, 10);
            }
            break;
        case 'shadowbow':
            ground.circleFill(x, y, r*k, hex('#774db2', a*0.24));
            points.forEach((m: any, i: number) => {
                const f = (t-i*0.058)*2.6;
                arrow(p, m.x-44*sign, m.y-109, m.x, m.y, f, c, 0, 1.6);
                burst(p, m.x, m.y, 30, f-0.93, c, 6);
            });
            break;
        case 'starprayer':
            motes(p, x, y, 33, t, c, 8);
            for (const m of points) {
                for (let i = 0; i < 5; i++) {
                    const f = clamp(1.6*t-i*0.065);
                    spark(p, x0 + (m.x-x0)*f, y0+(m.y-y0)*f-wave(f)*37,
                        (10-i)*wave(f), i ? c : WHITE, wave(f));
                }
                if (t > 0.45) {
                    glow(ground, m.x, m.y, 38, c, wave((t-0.45)/0.55));
                    spark(p, m.x, m.y-35, 15*wave((t-0.45)/0.55), c, a);
                }
            }
            break;
        case 'void': {
            const size = 51*wave(t);
            ground.circleFill(x, y, size, hex('#190c39', a));
            for (let i = 0; i < 3; i++) {
                sweep(p, x, y, size, t*10+i*TAU/3, 2.8, 10, VIOLET, a, 0.72);
                sweep(p, x, y, size+5, t*10+i*TAU/3+0.4, 1.65, 3, '#fce8ff', a, 0.72);
            }
            for (const m of points) {
                const dx = (x-m.x)*0.1, dy = (y-m.y)*0.1;
                p.line(m.x, m.y, m.x+dx*k, m.y+dy*k, hex(c, a), 3*a);
                spark(p, m.x, m.y, 13*wave(t), '#dfb4ff', a);
            }
            break;
        }
    }
}
