import { Color, Graphics } from 'cc';
import R from './game/Logic';

const L = R.LAYOUT;

export function hex(h: string, a?: number): Color {
    h = h.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    const n = parseInt(h, 16);
    return new Color((n >> 16) & 255, (n >> 8) & 255, n & 255, a == null ? 255 : Math.round(a * 255));
}
export function rgba(r: number, g: number, b: number, a: number): Color { return new Color(r, g, b, Math.round(a * 255)); }
// 浏览器坐标（左上原点、y 向下）→ Stage 本地坐标（中心原点、y 向上）
export function X(x: number): number { return x - L.W / 2; }
export function Y(y: number): number { return L.H / 2 - y; }

export class Pen {
    g: Graphics;
    constructor(g: Graphics) { this.g = g; }
    fill(c: Color) { this.g.fillColor = c; }
    stroke(c: Color, w: number) { this.g.strokeColor = c; this.g.lineWidth = w; }
    rrFill(x: number, y: number, w: number, h: number, r: number, c: Color) {
        const g = this.g; g.fillColor = c; g.roundRect(X(x), Y(y + h), w, h, r); g.fill();
    }
    rrStroke(x: number, y: number, w: number, h: number, r: number, c: Color, lw: number) {
        const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.roundRect(X(x), Y(y + h), w, h, r); g.stroke();
    }
    rrFillStroke(x: number, y: number, w: number, h: number, r: number, fill: Color, stroke: Color, lw: number) {
        const g = this.g; g.fillColor = fill; g.strokeColor = stroke; g.lineWidth = lw;
        g.roundRect(X(x), Y(y + h), w, h, r); g.fill(); g.stroke();
    }
    rectFill(x: number, y: number, w: number, h: number, c: Color) { const g = this.g; g.fillColor = c; g.rect(X(x), Y(y + h), w, h); g.fill(); }
    circleFill(cx: number, cy: number, r: number, c: Color) { const g = this.g; g.fillColor = c; g.circle(X(cx), Y(cy), r); g.fill(); }
    circleStroke(cx: number, cy: number, r: number, c: Color, lw: number) { const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.circle(X(cx), Y(cy), r); g.stroke(); }
    ellipseFill(cx: number, cy: number, rx: number, ry: number, c: Color) { const g = this.g; g.fillColor = c; g.ellipse(X(cx), Y(cy), rx, ry); g.fill(); }
    ellipseStroke(cx: number, cy: number, rx: number, ry: number, c: Color, lw: number) { const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.ellipse(X(cx), Y(cy), rx, ry); g.stroke(); }
    poly(pts: number[][], c: Color, strokeC?: Color, lw?: number) {
        const g = this.g; g.fillColor = c;
        g.moveTo(X(pts[0][0]), Y(pts[0][1]));
        for (let i = 1; i < pts.length; i++) g.lineTo(X(pts[i][0]), Y(pts[i][1]));
        g.close(); g.fill();
        if (strokeC) { g.strokeColor = strokeC; g.lineWidth = lw || 1; g.stroke(); }
    }
    line(x1: number, y1: number, x2: number, y2: number, c: Color, lw: number) {
        const g = this.g; g.strokeColor = c; g.lineWidth = lw; g.moveTo(X(x1), Y(y1)); g.lineTo(X(x2), Y(y2)); g.stroke();
    }
}
