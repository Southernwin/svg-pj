import { Shape } from '../model/Shape';
import { Group } from '../model/Group';
import { Command } from '../host/undo';
import { Snapshot, SVGDocument } from '../host/SVGDocument';

// Each class is an undoable transaction: execute() mutates the document,
// undo() restores the previous state. All use only the public API of Group/Shape.

export class AddCommand implements Command {
  constructor(private parent: Group, private shape: Shape) {}
  execute() { this.parent.add(this.shape); }
  undo() { this.parent.remove(this.shape.id); }
}

export class DeleteCommand implements Command {
  private parent: Group;
  private index: number;
  constructor(private root: Group, private shape: Shape) {
    this.parent = this.root.findParent(this.shape.id) ?? this.root;
    this.index = this.parent.indexOf(this.shape.id);
  }
  execute() { this.parent.remove(this.shape.id); }
  undo() { this.parent.insertAt(this.index, this.shape); }
}

export class MoveCommand implements Command {
  constructor(private shape: Shape, private dx: number, private dy: number) {}
  execute() { this.shape.move(this.dx, this.dy); }
  undo() { this.shape.move(-this.dx, -this.dy); }
}

export class ScaleCommand implements Command {
  constructor(private shape: Shape, private factor: number) {}
  execute() { this.shape.scale(this.factor); }
  undo() { this.shape.scale(1 / this.factor); }
}

export class SetCommand implements Command {
  private prev: any;
  constructor(private shape: Shape, private attr: string, private value: string) {
    const s: any = this.shape;
    this.prev = typeof s.getAttr === 'function' ? s.getAttr(this.attr) : undefined;
  }
  execute() { this.shape.set(this.attr, this.value); }
  undo() { if (this.prev !== undefined) this.shape.set(this.attr, String(this.prev)); }
}

export class MementoSetCommand implements Command {
  constructor(private doc: SVGDocument, private before: Snapshot, private after: Snapshot) {}
  execute() { this.doc.restore(this.after); }
  undo() { this.doc.restore(this.before); }
}

export class GroupCommand implements Command {
  private moves: { shape: Shape; parent: Group; index: number }[] = [];
  constructor(private root: Group, private ids: string[], private newId: string) {}
  execute() {
    const g = new Group(this.newId, 'g');
    for (const id of this.ids) {
      const shape = this.root.find(id);
      if (!shape) continue;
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
    for (const mv of this.moves) mv.parent.insertAt(mv.index, mv.shape);
    this.moves = [];
  }
}

export class UngroupCommand implements Command {
  private parent?: Group;
  private index = 0;
  private kind = 'g';
  private children: Shape[] = [];
  constructor(private root: Group, private groupId: string) {}
  execute() {
    const g = this.root.find(this.groupId) as Group;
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
    if (!this.parent) return;
    for (const c of this.children) this.parent.remove(c.id);
    const g = new Group(this.groupId, this.kind);
    g.children = this.children;
    this.parent.insertAt(this.index, g);
  }
}

export class AddToCommand implements Command {
  private srcParent?: Group;
  private srcIndex = 0;
  private shape?: Shape;
  constructor(private root: Group, private gId: string, private shapeId: string) {}
  execute() {
    const g = this.root.find(this.gId) as Group;
    const shape = this.root.find(this.shapeId);
    if (!shape) return;
    this.shape = shape;
    this.srcParent = this.root.findParent(this.shapeId) ?? this.root;
    this.srcIndex = this.srcParent.indexOf(this.shapeId);
    this.srcParent.remove(this.shapeId);
    g.add(shape);
  }
  undo() {
    if (!this.srcParent || !this.shape) return;
    const g = this.root.find(this.gId) as Group;
    g.remove(this.shapeId);
    this.srcParent.insertAt(this.srcIndex, this.shape);
  }
}

export class ZOrderCommand implements Command {
  private parent?: Group;
  private index = 0;
  constructor(private root: Group, private id: string, private toFront: boolean) {}
  execute() {
    this.parent = this.root.findParent(this.id) ?? this.root;
    this.index = this.parent.indexOf(this.id);
    const shape = this.parent.remove(this.id);
    if (!shape) return;
    if (this.toFront) this.parent.add(shape);
    else this.parent.insertAt(0, shape);
  }
  undo() {
    if (!this.parent) return;
    const shape = this.parent.remove(this.id);
    if (!shape) return;
    this.parent.insertAt(this.index, shape);
  }
}
