"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Group = void 0;
class Group {
    id;
    kind;
    children = [];
    constructor(id, kind = 'g') {
        this.id = id;
        this.kind = kind;
    }
    getType() { return this.kind; }
    toSVG() {
        const tag = this.kind === 'g' ? 'g' : this.kind;
        const kindAttr = this.kind === 'g' ? '' : ` data-kind="${this.kind}"`;
        return `<${tag} id="${this.id}"${kindAttr}>\n${this.children.map(c => '  ' + c.toSVG()).join('\n')}\n</${tag}>`;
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
    allIds(acc = []) {
        acc.push(this.id);
        for (const c of this.children) {
            if (c instanceof Group)
                c.allIds(acc);
            else
                acc.push(c.id);
        }
        return acc;
    }
    indexOf(id) {
        return this.children.findIndex(c => c.id === id);
    }
    insertAt(index, shape) { this.children.splice(index, 0, shape); }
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
