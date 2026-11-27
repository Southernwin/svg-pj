"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MoveCommand = void 0;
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
