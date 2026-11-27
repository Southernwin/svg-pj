"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.manifest = void 0;
exports.activate = activate;
const Group_1 = require("../../kernel/model/Group");
const Shape_1 = require("../../kernel/model/Shape");
// box = 容器(Group kind='box')，内含 rect#<id>-rect 与 text#<id>-label
class BoxShapeProvider {
    type = 'box';
    create(id, args) {
        const [x, y, w, h, labelRaw] = args;
        const fill = args[5] !== undefined ? args[5] : '#f5a623';
        const rect = new Shape_1.BaseShape(`${id}-rect`, 'rect', { x: +x, y: +y, width: +w, height: +h, fill });
        const tx = (+x) + (+w) / 2, ty = (+y) + (+h) / 2;
        const text = new Shape_1.BaseShape(`${id}-label`, 'text', { x: tx, y: ty, text: (labelRaw ?? '').replace(/"/g, '') });
        const box = new Group_1.Group(id, 'box');
        box.add(rect);
        box.add(text);
        return box;
    }
    fromParsed(parsed) {
        const id = parsed.attrs.id ?? '';
        const rect = parsed.children.find(c => c.id === `${id}-rect`);
        const text = parsed.children.find(c => c.id === `${id}-label`);
        if (!rect || rect.getType() !== 'rect')
            throw new Error(`box ${id} missing rect part`);
        if (!text || text.getType() !== 'text')
            throw new Error(`box ${id} missing label part`);
        const box = new Group_1.Group(id, 'box');
        box.children = [rect, text];
        return box;
    }
}
// box 的 fill/label 领域语义
class BoxAttributeHandler {
    name = 'box-attributes';
    priority = 50;
    box(ctx, id) {
        const s = ctx.doc.root.find(id);
        return s instanceof Group_1.Group && s.kind === 'box' ? s : undefined;
    }
    handles(ctx, id, attr) {
        return !!this.box(ctx, id) && (attr === 'fill' || attr === 'label');
    }
    apply(ctx, id, attr, value) {
        const box = this.box(ctx, id);
        if (!box)
            throw new Error(`box not found: ${id}`);
        if (attr === 'fill') {
            const rect = box.children.find(c => c.id === `${id}-rect`);
            if (!rect)
                throw new Error(`box ${id} missing rect part`);
            rect.attrs.fill = value;
        }
        else if (attr === 'label') {
            const text = box.children.find(c => c.id === `${id}-label`);
            if (!text)
                throw new Error(`box ${id} missing label part`);
            text.attrs.text = value;
        }
    }
}
// (box) 类型标签
class BoxTypeLabelDecorator {
    name = 'box-type-label';
    label(shape) {
        return shape instanceof Group_1.Group && shape.kind === 'box' ? '(box)' : null;
    }
}
function activate(ctx) {
    ctx.shapes.register(new BoxShapeProvider());
    ctx.attributes.register(new BoxAttributeHandler());
    ctx.decorators.register(new BoxTypeLabelDecorator());
}
exports.manifest = { name: '@svgframe/plugin-shape-box', contributes: { shapes: ['box'], attributes: ['box-attributes'], decorators: ['box-type-label'] } };
exports.default = { manifest: exports.manifest, activate };
