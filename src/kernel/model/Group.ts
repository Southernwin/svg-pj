import { Shape } from './Shape';

export class Group implements Shape {
  public children: Shape[] = [];
  constructor(public id: string, public kind: string = 'g') {}
  getType() { return this.kind; }

  toSVG(): string {
    const tag = this.kind === 'g' ? 'g' : this.kind;
    const kindAttr = this.kind === 'g' ? '' : ` data-kind="${this.kind}"`;
    return `<${tag} id="${this.id}"${kindAttr}>\n${this.children.map(c => '  ' + c.toSVG()).join('\n')}\n</${tag}>`;
  }

  move(dx: number, dy: number) { this.children.forEach(c => c.move(dx, dy)); }
  scale(f: number) { this.children.forEach(c => c.scale(f)); }
  set(attr: string, value: string): boolean {
    let any = false;
    for (const c of this.children) { if (c.set(attr, value)) any = true; }
    return any;
  }

  add(shape: Shape) { this.children.push(shape); }
  remove(id: string): Shape | undefined {
    const idx = this.children.findIndex(c => c.id === id);
    if (idx !== -1) return this.children.splice(idx, 1)[0];
    return undefined;
  }
  find(id: string): Shape | undefined {
    if (this.id === id) return this;
    for (const c of this.children) {
      if (c.id === id) return c;
      if (c instanceof Group) {
        const found = c.find(id);
        if (found) return found;
      }
    }
    return undefined;
  }
  allIds(acc: string[] = []): string[] {
    acc.push(this.id);
    for (const c of this.children) {
      if (c instanceof Group) c.allIds(acc); else acc.push(c.id);
    }
    return acc;
  }
  indexOf(id: string): number {
    return this.children.findIndex(c => c.id === id);
  }
  insertAt(index: number, shape: Shape) { this.children.splice(index, 0, shape); }
  findParent(id: string): Group | undefined {
    if (this.children.some(c => c.id === id)) return this;
    for (const c of this.children) {
      if (c instanceof Group) {
        const p = c.findParent(id);
        if (p) return p;
      }
    }
    return undefined;
  }
}
