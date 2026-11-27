import { Group } from '../model/Group';
import { BaseShape, Shape } from '../model/Shape';
import { Command } from './undo';

export interface Snapshot { root: Group; canvasW: number; canvasH: number; }

function cloneShape(s: Shape): Shape {
  if (s instanceof Group) {
    const g = new Group(s.id, (s as Group).kind);
    g.children = (s as Group).children.map(cloneShape);
    return g;
  }
  const b = s as BaseShape;
  return new BaseShape(b.id, b.tag, JSON.parse(JSON.stringify(b.attrs)));
}

export class SVGDocument {
  root: Group = new Group('svg');
  canvasW = 800;
  canvasH = 600;
  readonly undoStack: Command[] = [];
  readonly redoStack: Command[] = [];
  canUndo = true;
  // 保存点：modified-star 据此判断"内容与上次保存是否一致"
  savedRoot?: Group;

  snapshot(): Snapshot { return { root: cloneShape(this.root) as Group, canvasW: this.canvasW, canvasH: this.canvasH }; }
  restore(s: Snapshot) { this.root = cloneShape(s.root) as Group; this.canvasW = s.canvasW; this.canvasH = s.canvasH; }

  markSaved() { this.savedRoot = cloneShape(this.root) as Group; }
  savedFind(id: string): Shape | undefined { return this.savedRoot ? this.savedRoot.find(id) : undefined; }

  execute(cmd: Command) { cmd.execute(); this.undoStack.push(cmd); this.redoStack.length = 0; }
  undo(): boolean {
    if (!this.canUndo) return false;
    const c = this.undoStack.pop();
    if (c) { c.undo(); this.redoStack.push(c); return true; }
    return false;
  }
  redo(): boolean {
    if (!this.canUndo) return false;
    const c = this.redoStack.pop();
    if (c) { c.execute(); this.undoStack.push(c); return true; }
    return false;
  }
  // 只清空撤销栈，不永久禁用撤销：保存之后新做的修改仍然允许 undo 回到保存点
  lock() { this.undoStack.length = 0; this.redoStack.length = 0; }
}
