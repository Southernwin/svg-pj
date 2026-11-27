"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AddCommand = void 0;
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
