import { ShapeProvider, Command, TreeDecorator, AttributeHandler } from './extensionPoints';

export class DuplicateRegistrationError extends Error {}

// 每个扩展点一个注册表；内核只通过注册表访问扩展，绝不按名字枚举具体实现类。
export class ShapeProviderRegistry {
  private map = new Map<string, ShapeProvider>();
  snapshot() { return Array.from(this.map.keys()); }
  restore(keys: string[]) { for (const k of Array.from(this.map.keys())) if (!keys.includes(k)) this.map.delete(k); }
  register(p: ShapeProvider) {
    if (this.map.has(p.type)) throw new DuplicateRegistrationError(`shape/${p.type}`);
    this.map.set(p.type, p);
  }
  has(t: string) { return this.map.has(t); }
  get(t: string) { return this.map.get(t); }
  types(): string[] { return Array.from(this.map.keys()); }
}

export class CommandRegistry {
  private map = new Map<string, Command>();
  snapshot() { return Array.from(this.map.keys()); }
  restore(keys: string[]) { for (const k of Array.from(this.map.keys())) if (!keys.includes(k)) this.map.delete(k); }
  register(c: Command) {
    if (this.map.has(c.name)) throw new DuplicateRegistrationError(`command/${c.name}`);
    this.map.set(c.name, c);
  }
  has(n: string) { return this.map.has(n); }
  get(n: string) { return this.map.get(n); }
  all(): Command[] { return Array.from(this.map.values()); }
}

export class DecoratorRegistry {
  private list: TreeDecorator[] = [];
  snapshot() { return this.list.map(x => x.name); }
  restore(names: string[]) { this.list = this.list.filter(x => names.includes(x.name)); }
  register(d: TreeDecorator) {
    if (this.list.some(x => x.name === d.name)) throw new DuplicateRegistrationError(`decorator/${d.name}`);
    this.list.push(d);
  }
  all(): TreeDecorator[] { return this.list.slice(); }
}

export class AttributeRegistry {
  private list: AttributeHandler[] = [];
  snapshot() { return this.list.map(x => x.name); }
  restore(names: string[]) { this.list = this.list.filter(x => names.includes(x.name)); }
  register(h: AttributeHandler) {
    if (this.list.some(x => x.name === h.name)) throw new DuplicateRegistrationError(`attribute/${h.name}`);
    this.list.push(h);
  }
  // 按 priority 升序返回所有命中该 (shapeId,attr) 的处理器
  matching(ctx: any, shapeId: string, attr: string): AttributeHandler[] {
    return this.list
      .filter(h => h.handles(ctx, shapeId, attr))
      .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
  }
  all(): AttributeHandler[] { return this.list.slice(); }
}
