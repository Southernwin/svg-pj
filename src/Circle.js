"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Circle = void 0;
class Circle {
    id;
    cx;
    cy;
    r;
    fill;
    constructor(id, cx, cy, r, fill = 'black') {
        this.id = id;
        this.cx = cx;
        this.cy = cy;
        this.r = r;
        this.fill = fill;
    }
    getType() { return 'circle'; }
    move(dx, dy) { this.cx += dx; this.cy += dy; }
    toSVG() { return `<circle id="${this.id}" cx="${this.cx}" cy="${this.cy}" r="${this.r}" fill="${this.fill}"/>`; }
}
exports.Circle = Circle;
