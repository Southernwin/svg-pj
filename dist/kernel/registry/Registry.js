"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AttributeRegistry = exports.DecoratorRegistry = exports.CommandRegistry = exports.ShapeProviderRegistry = exports.DuplicateRegistrationError = void 0;
class DuplicateRegistrationError extends Error {
}
exports.DuplicateRegistrationError = DuplicateRegistrationError;
// 每个扩展点一个注册表；内核只通过注册表访问扩展，绝不按名字枚举具体实现类。
class ShapeProviderRegistry {
    map = new Map();
    snapshot() { return Array.from(this.map.keys()); }
    restore(keys) { for (const k of Array.from(this.map.keys()))
        if (!keys.includes(k))
            this.map.delete(k); }
    register(p) {
        if (this.map.has(p.type))
            throw new DuplicateRegistrationError(`shape/${p.type}`);
        this.map.set(p.type, p);
    }
    has(t) { return this.map.has(t); }
    get(t) { return this.map.get(t); }
    types() { return Array.from(this.map.keys()); }
}
exports.ShapeProviderRegistry = ShapeProviderRegistry;
class CommandRegistry {
    map = new Map();
    snapshot() { return Array.from(this.map.keys()); }
    restore(keys) { for (const k of Array.from(this.map.keys()))
        if (!keys.includes(k))
            this.map.delete(k); }
    register(c) {
        if (this.map.has(c.name))
            throw new DuplicateRegistrationError(`command/${c.name}`);
        this.map.set(c.name, c);
    }
    has(n) { return this.map.has(n); }
    get(n) { return this.map.get(n); }
    all() { return Array.from(this.map.values()); }
}
exports.CommandRegistry = CommandRegistry;
class DecoratorRegistry {
    list = [];
    snapshot() { return this.list.map(x => x.name); }
    restore(names) { this.list = this.list.filter(x => names.includes(x.name)); }
    register(d) {
        if (this.list.some(x => x.name === d.name))
            throw new DuplicateRegistrationError(`decorator/${d.name}`);
        this.list.push(d);
    }
    all() { return this.list.slice(); }
}
exports.DecoratorRegistry = DecoratorRegistry;
class AttributeRegistry {
    list = [];
    snapshot() { return this.list.map(x => x.name); }
    restore(names) { this.list = this.list.filter(x => names.includes(x.name)); }
    register(h) {
        if (this.list.some(x => x.name === h.name))
            throw new DuplicateRegistrationError(`attribute/${h.name}`);
        this.list.push(h);
    }
    // 按 priority 升序返回所有命中该 (shapeId,attr) 的处理器
    matching(ctx, shapeId, attr) {
        return this.list
            .filter(h => h.handles(ctx, shapeId, attr))
            .sort((a, b) => (a.priority ?? 100) - (b.priority ?? 100));
    }
    all() { return this.list.slice(); }
}
exports.AttributeRegistry = AttributeRegistry;
