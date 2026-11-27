"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SVGDocument = void 0;
const Group_1 = require("../model/Group");
const Shape_1 = require("../model/Shape");
function cloneShape(s) {
    if (s instanceof Group_1.Group) {
        const g = new Group_1.Group(s.id, s.kind);
        g.children = s.children.map(cloneShape);
        return g;
    }
    const b = s;
    return new Shape_1.BaseShape(b.id, b.tag, JSON.parse(JSON.stringify(b.attrs)));
}
class SVGDocument {
    root = new Group_1.Group('svg');
    canvasW = 800;
    canvasH = 600;
    undoStack = [];
    redoStack = [];
    canUndo = true;
    // 保存点：modified-star 据此判断"内容与上次保存是否一致"
    savedRoot;
    snapshot() { return { root: cloneShape(this.root), canvasW: this.canvasW, canvasH: this.canvasH }; }
    restore(s) { this.root = cloneShape(s.root); this.canvasW = s.canvasW; this.canvasH = s.canvasH; }
    markSaved() { this.savedRoot = cloneShape(this.root); }
    savedFind(id) { return this.savedRoot ? this.savedRoot.find(id) : undefined; }
    execute(cmd) { cmd.execute(); this.undoStack.push(cmd); this.redoStack.length = 0; }
    undo() {
        if (!this.canUndo)
            return false;
        const c = this.undoStack.pop();
        if (c) {
            c.undo();
            this.redoStack.push(c);
            return true;
        }
        return false;
    }
    redo() {
        if (!this.canUndo)
            return false;
        const c = this.redoStack.pop();
        if (c) {
            c.execute();
            this.undoStack.push(c);
            return true;
        }
        return false;
    }
    // 只清空撤销栈，不永久禁用撤销：保存之后新做的修改仍然允许 undo 回到保存点
    lock() { this.undoStack.length = 0; this.redoStack.length = 0; }
}
exports.SVGDocument = SVGDocument;
