"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Group = void 0;
class Group {
    id;
    children = [];
    constructor(id) {
        this.id = id;
    }
    getType() { return 'g'; }
    toSVG() {
        return `<g id="${this.id}">\n${this.children.map(c => '  ' + c.toSVG()).join('\n')}\n</g>`;
    }
    move(dx, dy) { this.children.forEach(c => c.move(dx, dy)); }
    scale(f) { this.children.forEach(c => c.scale(f)); }
    set(attr, value) {
        let any = false;
        for (const c of this.children) {
            if (c.set(attr, value))
                any = true;
        }
        return any;
    }
    add(shape) { this.children.push(shape); }
    remove(id) {
        const idx = this.children.findIndex(c => c.id === id);
        if (idx !== -1)
            return this.children.splice(idx, 1)[0];
        return undefined;
    }
    find(id) {
        if (this.id === id)
            return this;
        for (const c of this.children) {
            if (c.id === id)
                return c;
            if (c instanceof Group) {
                const found = c.find(id);
                if (found)
                    return found;
            }
        }
        return undefined;
    }
    findParent(id) {
        if (this.children.some(c => c.id === id))
            return this;
        for (const c of this.children) {
            if (c instanceof Group) {
                const p = c.findParent(id);
                if (p)
                    return p;
            }
        }
        return undefined;
    }
}
exports.Group = Group;
