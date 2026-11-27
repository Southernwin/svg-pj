"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.registerBuiltinShapes = registerBuiltinShapes;
const Shape_1 = require("../model/Shape");
const num = (s, d) => {
    const n = parseFloat(s);
    return isNaN(n) ? d : n;
};
const rect = {
    type: 'rect',
    create(id, a) {
        return new Shape_1.BaseShape(id, 'rect', {
            x: num(a[0], 0), y: num(a[1], 0), width: num(a[2], 50), height: num(a[3], 50), fill: a[4] || '#cccccc',
        });
    },
};
const circle = {
    type: 'circle',
    create(id, a) {
        return new Shape_1.BaseShape(id, 'circle', {
            cx: num(a[0], 0), cy: num(a[1], 0), r: num(a[2], 20), fill: a[3] || '#cccccc',
        });
    },
};
const ellipse = {
    type: 'ellipse',
    create(id, a) {
        return new Shape_1.BaseShape(id, 'ellipse', {
            cx: num(a[0], 0), cy: num(a[1], 0), rx: num(a[2], 30), ry: num(a[3], 20), fill: a[4] || '#cccccc',
        });
    },
};
const line = {
    type: 'line',
    create(id, a) {
        return new Shape_1.BaseShape(id, 'line', {
            x1: num(a[0], 0), y1: num(a[1], 0), x2: num(a[2], 50), y2: num(a[3], 50), stroke: a[4] || '#000000', 'stroke-width': 1,
        });
    },
};
const text = {
    type: 'text',
    create(id, a) {
        return new Shape_1.BaseShape(id, 'text', {
            x: num(a[0], 0), y: num(a[1], 0), text: a.slice(2).join(' ') || 'text', fill: a[2 + (a.length - 2)] || '#000000',
        });
    },
};
const polygon = {
    type: 'polygon',
    create(id, a) {
        return new Shape_1.BaseShape(id, 'polygon', {
            points: a[0] || '0,0 10,0 10,10', fill: a[1] || '#cccccc',
        });
    },
};
const ALL = [rect, circle, ellipse, line, text, polygon];
function registerBuiltinShapes(ctx) {
    for (const p of ALL) {
        if (!ctx.shapes.has(p.type))
            ctx.shapes.register(p);
    }
}
