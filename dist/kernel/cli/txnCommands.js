"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZOrderCommand = exports.AddToCommand = exports.UngroupCommand = exports.GroupCommand = exports.MementoSetCommand = exports.SetCommand = exports.ScaleCommand = exports.MoveCommand = exports.DeleteCommand = exports.AddCommand = void 0;
const Group_1 = require("../model/Group");
// Each class is an undoable transaction: execute() mutates the document,
// undo() restores the previous state. All use only the public API of Group/Shape.
class AddCommand {
    parent;
    shape;
    constructor(parent, shape) {
        this.parent = parent;
        this.shape = shape;
    }
    execute() { this.parent.add(this.shape); }
    undo() { this.parent.remove(this.shape.id); }
}
exports.AddCommand = AddCommand;
class DeleteCommand {
    root;
    shape;
    parent;
    index;
    constructor(root, shape) {
        this.root = root;
        this.shape = shape;
        this.parent = this.root.findParent(this.shape.id) ?? this.root;
        this.index = this.parent.indexOf(this.shape.id);
    }
    execute() { this.parent.remove(this.shape.id); }
    undo() { this.parent.insertAt(this.index, this.shape); }
}
exports.DeleteCommand = DeleteCommand;
class MoveCommand {
    shape;
    dx;
    dy;
    constructor(shape, dx, dy) {
        this.shape = shape;
        this.dx = dx;
        this.dy = dy;
    }
    execute() { this.shape.move(this.dx, this.dy); }
    undo() { this.shape.move(-this.dx, -this.dy); }
}
exports.MoveCommand = MoveCommand;
class ScaleCommand {
    shape;
    factor;
    constructor(shape, factor) {
        this.shape = shape;
        this.factor = factor;
    }
    execute() { this.shape.scale(this.factor); }
    undo() { this.shape.scale(1 / this.factor); }
}
exports.ScaleCommand = ScaleCommand;
class SetCommand {
    shape;
    attr;
    value;
    prev;
    constructor(shape, attr, value) {
        this.shape = shape;
        this.attr = attr;
        this.value = value;
        const s = this.shape;
        this.prev = typeof s.getAttr === 'function' ? s.getAttr(this.attr) : undefined;
    }
    execute() { this.shape.set(this.attr, this.value); }
    undo() { if (this.prev !== undefined)
        this.shape.set(this.attr, String(this.prev)); }
}
exports.SetCommand = SetCommand;
class MementoSetCommand {
    doc;
    before;
    after;
    constructor(doc, before, after) {
        this.doc = doc;
        this.before = before;
        this.after = after;
    }
    execute() { this.doc.restore(this.after); }
    undo() { this.doc.restore(this.before); }
}
exports.MementoSetCommand = MementoSetCommand;
class GroupCommand {
    root;
    ids;
    newId;
    moves = [];
    constructor(root, ids, newId) {
        this.root = root;
        this.ids = ids;
        this.newId = newId;
    }
    execute() {
        const g = new Group_1.Group(this.newId, 'g');
        for (const id of this.ids) {
            const shape = this.root.find(id);
            if (!shape)
                continue;
            const parent = this.root.findParent(id) ?? this.root;
            const index = parent.indexOf(id);
            this.moves.push({ shape, parent, index });
            parent.remove(id);
            g.add(shape);
        }
        this.root.add(g);
    }
    undo() {
        this.root.remove(this.newId);
        for (const mv of this.moves)
            mv.parent.insertAt(mv.index, mv.shape);
        this.moves = [];
    }
}
exports.GroupCommand = GroupCommand;
class UngroupCommand {
    root;
    groupId;
    parent;
    index = 0;
    kind = 'g';
    children = [];
    constructor(root, groupId) {
        this.root = root;
        this.groupId = groupId;
    }
    execute() {
        const g = this.root.find(this.groupId);
        this.parent = this.root.findParent(this.groupId) ?? this.root;
        this.index = this.parent.indexOf(this.groupId);
        this.kind = g.kind;
        this.children = g.children.slice();
        this.parent.remove(this.groupId);
        for (let i = 0; i < this.children.length; i++) {
            this.parent.insertAt(this.index + i, this.children[i]);
        }
    }
    undo() {
        if (!this.parent)
            return;
        for (const c of this.children)
            this.parent.remove(c.id);
        const g = new Group_1.Group(this.groupId, this.kind);
        g.children = this.children;
        this.parent.insertAt(this.index, g);
    }
}
exports.UngroupCommand = UngroupCommand;
class AddToCommand {
    root;
    gId;
    shapeId;
    srcParent;
    srcIndex = 0;
    shape;
    constructor(root, gId, shapeId) {
        this.root = root;
        this.gId = gId;
        this.shapeId = shapeId;
    }
    execute() {
        const g = this.root.find(this.gId);
        const shape = this.root.find(this.shapeId);
        if (!shape)
            return;
        this.shape = shape;
        this.srcParent = this.root.findParent(this.shapeId) ?? this.root;
        this.srcIndex = this.srcParent.indexOf(this.shapeId);
        this.srcParent.remove(this.shapeId);
        g.add(shape);
    }
    undo() {
        if (!this.srcParent || !this.shape)
            return;
        const g = this.root.find(this.gId);
        g.remove(this.shapeId);
        this.srcParent.insertAt(this.srcIndex, this.shape);
    }
}
exports.AddToCommand = AddToCommand;
class ZOrderCommand {
    root;
    id;
    toFront;
    parent;
    index = 0;
    constructor(root, id, toFront) {
        this.root = root;
        this.id = id;
        this.toFront = toFront;
    }
    execute() {
        this.parent = this.root.findParent(this.id) ?? this.root;
        this.index = this.parent.indexOf(this.id);
        const shape = this.parent.remove(this.id);
        if (!shape)
            return;
        if (this.toFront)
            this.parent.add(shape);
        else
            this.parent.insertAt(0, shape);
    }
    undo() {
        if (!this.parent)
            return;
        const shape = this.parent.remove(this.id);
        if (!shape)
            return;
        this.parent.insertAt(this.index, shape);
    }
}
exports.ZOrderCommand = ZOrderCommand;
