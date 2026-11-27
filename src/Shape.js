"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BaseShape = void 0;
class BaseShape {
    id;
    tag;
    attrs;
    constructor(id, tag, attrs) {
        this.id = id;
        this.tag = tag;
        this.attrs = attrs;
    }
    getType() { return this.tag; }
    move(dx, dy) {
        const numericKeys = ['x', 'y', 'cx', 'cy', 'x1', 'y1', 'x2', 'y2'];
        for (const k of numericKeys) {
            if (this.attrs[k] !== undefined)
                this.attrs[k] += dx;
            if (k === 'x' && this.attrs.y !== undefined)
                this.attrs.y += dy;
        }
    }
    scale(f) {
        const numericKeys = ['x', 'y', 'cx', 'cy', 'r', 'rx', 'ry', 'width', 'height', 'x1', 'y1', 'x2', 'y2'];
        for (const k of numericKeys) {
            if (this.attrs[k] !== undefined)
                this.attrs[k] *= f;
        }
    }
    set(attr, value) {
        const whiteList = ['fill', 'stroke', 'stroke-width'];
        const geoList = ['x', 'y', 'width', 'height', 'cx', 'cy', 'r', 'rx', 'ry', 'x1', 'y1', 'x2', 'y2', 'text'];
        if (!whiteList.includes(attr) && !geoList.includes(attr))
            return false;
        const oldValue = this.attrs[attr];
        if (geoList.includes(attr) && attr !== 'text') {
            this.attrs[attr] = parseFloat(value);
        }
        else {
            this.attrs[attr] = value;
        }
        return true;
    }
    toSVG() {
        const attrStr = Object.entries(this.attrs)
            .filter(([k, v]) => k !== 'text' && v !== undefined)
            .map(([k, v]) => `${k}="${v}"`).join(' ');
        if (this.tag === 'text') {
            return `<text id="${this.id}" ${attrStr}>${this.attrs.text || ''}</text>`;
        }
        return `<${this.tag} id="${this.id}" ${attrStr}/>`;
    }
}
exports.BaseShape = BaseShape;
