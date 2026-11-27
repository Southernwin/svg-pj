"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AddToCommand = exports.ZOrderCommand = exports.UngroupCommand = exports.GroupCommand = exports.SetCommand = exports.ScaleCommand = exports.MoveCommand = exports.DeleteCommand = exports.AddCommand = void 0;
const Group_1 = require("./Group");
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
    index = -1;
    constructor(root, shape) {
        this.root = root;
        this.shape = shape;
    }
    execute() {
        this.parent = this.root.findParent(this.shape.id);
        if (this.parent) {
            this.index = this.parent.children.findIndex(c => c.id === this.shape.id);
            this.parent.remove(this.shape.id);
        }
    }
    undo() {
        if (this.parent)
            this.parent.children.splice(this.index, 0, this.shape);
    }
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
    newValue;
    oldValue;
    constructor(shape, attr, newValue) {
        this.shape = shape;
        this.attr = attr;
        this.newValue = newValue;
    }
    execute() {
        this.oldValue = this.shape.attrs ? this.shape.attrs[this.attr] : undefined;
        this.shape.set(this.attr, this.newValue);
    }
    undo() {
        if (this.oldValue !== undefined)
            this.shape.set(this.attr, String(this.oldValue));
    }
}
exports.SetCommand = SetCommand;
class GroupCommand {
    root;
    ids;
    newGroup;
    originals = [];
    constructor(root, ids, groupId) {
        this.root = root;
        this.ids = ids;
        this.newGroup = new Group_1.Group(groupId);
    }
    execute() {
        this.originals = [];
        for (const id of this.ids) {
            const parent = this.root.findParent(id);
            if (parent) {
                const index = parent.children.findIndex(c => c.id === id);
                const shape = parent.remove(id);
                if (shape) {
                    this.originals.push({ parent, index });
                    this.newGroup.add(shape);
                }
            }
        }
        this.root.add(this.newGroup);
    }
    undo() {
        this.root.remove(this.newGroup.id);
        for (let i = this.ids.length - 1; i >= 0; i--) {
            const shape = this.newGroup.children.find(c => c.id === this.ids[i]);
            if (shape && this.originals[i]) {
                this.originals[i].parent.children.splice(this.originals[i].index, 0, shape);
            }
        }
    }
}
exports.GroupCommand = GroupCommand;
class UngroupCommand {
    root;
    parent;
    index = -1;
    originalGroup;
    constructor(root, groupId) {
        this.root = root;
        this.originalGroup = root.find(groupId);
    }
    execute() {
        this.parent = this.root.findParent(this.originalGroup.id);
        if (this.parent) {
            this.index = this.parent.children.findIndex(c => c.id === this.originalGroup.id);
            this.parent.children.splice(this.index, 1, ...this.originalGroup.children);
        }
    }
    undo() {
        if (this.parent) {
            this.parent.children.splice(this.index, this.originalGroup.children.length, this.originalGroup);
        }
    }
}
exports.UngroupCommand = UngroupCommand;
class ZOrderCommand {
    root;
    shapeId;
    toFront;
    parent;
    index = -1;
    constructor(root, shapeId, toFront) {
        this.root = root;
        this.shapeId = shapeId;
        this.toFront = toFront;
    }
    execute() {
        this.parent = this.root.findParent(this.shapeId);
        if (this.parent) {
            this.index = this.parent.children.findIndex(c => c.id === this.shapeId);
            const shape = this.parent.children.splice(this.index, 1)[0];
            if (this.toFront)
                this.parent.children.push(shape);
            else
                this.parent.children.unshift(shape);
        }
    }
    undo() {
        if (this.parent) {
            const shape = this.toFront ? this.parent.children.pop() : this.parent.children.shift();
            if (shape)
                this.parent.children.splice(this.index, 0, shape);
        }
    }
}
exports.ZOrderCommand = ZOrderCommand;
class AddToCommand {
    root;
    targetGid;
    shapeId;
    oldParent;
    oldIndex = -1;
    constructor(root, targetGid, shapeId) {
        this.root = root;
        this.targetGid = targetGid;
        this.shapeId = shapeId;
    }
    execute() {
        const shape = this.root.find(this.shapeId);
        const target = this.root.find(this.targetGid);
        if (shape && target) {
            this.oldParent = this.root.findParent(this.shapeId);
            if (this.oldParent) {
                this.oldIndex = this.oldParent.children.findIndex(c => c.id === this.shapeId);
                this.oldParent.remove(this.shapeId);
                target.add(shape);
            }
        }
    }
    undo() {
        if (this.oldParent) {
            const target = this.root.find(this.targetGid);
            target.remove(this.shapeId);
            const shape = target.find(this.shapeId);
            if (shape)
                this.oldParent.children.splice(this.oldIndex, 0, shape);
        }
    }
}
exports.AddToCommand = AddToCommand;
