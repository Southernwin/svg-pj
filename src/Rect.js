"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Rect = void 0;
class Rect {
    id;
    x;
    y;
    w;
    h;
    fill;
    constructor(id, x, y, w, h, fill = 'black') {
        this.id = id;
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;
        this.fill = fill;
    }
    getType() { return 'rect'; }
    move(dx, dy) { this.x += dx; this.y += dy; }
    toSVG() { return `<rect id="${this.id}" x="${this.x}" y="${this.y}" width="${this.w}" height="${this.h}" fill="${this.fill}"/>`; }
}
exports.Rect = Rect;
