"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.BUILTIN_COMMANDS = void 0;
exports.registerBuiltinCommands = registerBuiltinCommands;
const Group_1 = require("../model/Group");
const SvgIO_1 = require("../host/SvgIO");
const txnCommands_1 = require("./txnCommands");
const fs = __importStar(require("fs"));
class C {
    name;
    affects;
    fn;
    helpText;
    constructor(name, affects, fn, helpText) {
        this.name = name;
        this.affects = affects;
        this.fn = fn;
        this.helpText = helpText;
    }
    help() { return this.helpText; }
    affectsDocument() { return this.affects; }
    run(ctx, args) { this.fn(ctx, args); }
}
// box 不变量：任何 box 的必需子部件（直接父是 kind='box' 的容器）不得被普通命令删除或移出。
function boxPartBlocked(root, id) {
    const parent = root.findParent(id);
    return !!(parent && parent instanceof Group_1.Group && parent.kind === 'box');
}
const HELP = 'Commands: init, read, save, canvas, create, delete, move, scale, set, group, ungroup, addto, front, back, tree, show, undo, redo, help, exit';
exports.BUILTIN_COMMANDS = [
    new C('help', false, (ctx) => ctx.out(HELP), 'list available commands'),
    new C('init', false, (ctx, a) => {
        ctx.doc.root = new Group_1.Group('svg');
        ctx.doc.canvasW = parseInt(a[1]) || 800;
        ctx.doc.canvasH = parseInt(a[2]) || 600;
        ctx.doc.lock();
        ctx.doc.markSaved();
        ctx.out(`canvas ${ctx.doc.canvasW}x${ctx.doc.canvasH} created`);
    }, 'init [w] [h] reset the document'),
    new C('canvas', false, (ctx, a) => {
        if (a.length === 1)
            ctx.out(`canvas ${ctx.doc.canvasW}x${ctx.doc.canvasH}`);
        else {
            ctx.doc.canvasW = parseInt(a[1]);
            ctx.doc.canvasH = parseInt(a[2]);
            ctx.doc.lock();
            ctx.doc.markSaved();
            ctx.out(`canvas changed to ${ctx.doc.canvasW}x${ctx.doc.canvasH}`);
        }
    }, 'canvas [w] [h] show or set canvas size'),
    new C('create', true, (ctx, a) => {
        const type = a[1], rawId = a[2];
        if (!ctx.shapes.has(type)) {
            ctx.out(`error: unknown shape type: ${type}`);
            return;
        }
        const root = ctx.doc.root;
        if (root.find(rawId)) {
            ctx.out(`error: id already exists: ${rawId}`);
            return;
        }
        const inIdx = a.indexOf('in');
        const parentId = inIdx !== -1 ? a[inIdx + 1] : 'svg';
        const parent = root.find(parentId);
        if (!parent || !(parent instanceof Group_1.Group)) {
            ctx.out(`error: no such container: ${parentId}`);
            return;
        }
        const shapeArgs = a.slice(3, inIdx !== -1 ? inIdx : undefined);
        const provider = ctx.shapes.get(type);
        const shape = provider.create(rawId, shapeArgs);
        if (shape instanceof Group_1.Group) {
            const newIds = shape.allIds();
            const existing = new Set(root.allIds());
            const conflict = newIds.find(id => existing.has(id));
            if (conflict) {
                ctx.out(`error: id already exists: ${conflict}`);
                return;
            }
        }
        ctx.doc.execute(new txnCommands_1.AddCommand(parent, shape));
        ctx.out(`${type}#${rawId} created${inIdx !== -1 ? ' in ' + parentId : ''}`);
    }, 'create <type> <id> [params...] [in <parent>]'),
    new C('delete', true, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (!shape) {
            ctx.out(`error: no such shape: ${a[1]}`);
            return;
        }
        if (boxPartBlocked(ctx.doc.root, a[1])) {
            ctx.out(`error: cannot delete box part: ${a[1]}`);
            return;
        }
        ctx.doc.execute(new txnCommands_1.DeleteCommand(ctx.doc.root, shape));
        ctx.out(`${a[1]} deleted`);
    }, 'delete <id>'),
    new C('move', true, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (shape) {
            ctx.doc.execute(new txnCommands_1.MoveCommand(shape, +a[2], +a[3]));
            ctx.out(`${a[1]} moved`);
        }
        else
            ctx.out(`error: no such shape: ${a[1]}`);
    }, 'move <id> <dx> <dy>'),
    new C('scale', true, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (!shape)
            ctx.out(`error: no such shape: ${a[1]}`);
        else if (+a[2] <= 0)
            ctx.out(`error: scale factor must be positive`);
        else {
            ctx.doc.execute(new txnCommands_1.ScaleCommand(shape, +a[2]));
            ctx.out(`${a[1]} scaled by ${a[2]}`);
        }
    }, 'scale <id> <factor>'),
    new C('set', true, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (!shape) {
            ctx.out(`error: no such shape: ${a[1]}`);
            return;
        }
        const attr = a[2];
        const value = (a[3] ?? '').replace(/"/g, '');
        const handlers = ctx.attributes.matching(ctx, a[1], attr);
        if (handlers.length > 0) {
            if (handlers.length > 1 && (handlers[0].priority ?? 100) === (handlers[1].priority ?? 100)) {
                ctx.out(`error: ambiguous attribute handler for ${a[1]} ${attr}`);
                return;
            }
            const handler = handlers[0];
            const before = ctx.doc.snapshot();
            try {
                handler.apply(ctx, a[1], attr, value);
            }
            catch (e) {
                ctx.doc.restore(before);
                ctx.out(`error: ${e.message}`);
                return;
            }
            const after = ctx.doc.snapshot();
            ctx.doc.execute(new txnCommands_1.MementoSetCommand(ctx.doc, before, after));
            ctx.out(`${a[1]} updated: ${attr}=${value}`);
            return;
        }
        const prevVal = shape.getAttr ? shape.getAttr(attr) : undefined;
        const success = shape.set(attr, value);
        if (success) {
            ctx.doc.execute(new txnCommands_1.SetCommand(shape, attr, value, prevVal));
            ctx.out(`${a[1]} updated: ${attr}=${a[3]}`);
        }
        else
            ctx.out(`error: unknown attribute: ${attr}`);
    }, 'set <id> <attr> <value>'),
    new C('group', true, (ctx, a) => {
        const newId = a[1], ids = a.slice(2);
        if (ctx.doc.root.find(newId))
            ctx.out(`error: id already exists: ${newId}`);
        else {
            ctx.doc.execute(new txnCommands_1.GroupCommand(ctx.doc.root, ids, newId));
            ctx.out(`g#${newId} created with ${ids.length} children`);
        }
    }, 'group <newId> <id>...'),
    new C('ungroup', true, (ctx, a) => {
        const g = ctx.doc.root.find(a[1]);
        if (!g || !(g instanceof Group_1.Group))
            ctx.out(`error: no such container: ${a[1]}`);
        else if (g.kind !== 'g')
            ctx.out(`error: cannot ungroup non-group: ${a[1]}`); // box(kind=box) 等自定义容器一律拒绝
        else {
            ctx.doc.execute(new txnCommands_1.UngroupCommand(ctx.doc.root, a[1]));
            ctx.out(`g#${a[1]} ungrouped`);
        }
    }, 'ungroup <id>'),
    new C('addto', true, (ctx, a) => {
        const g = ctx.doc.root.find(a[1]), shape = ctx.doc.root.find(a[2]);
        if (!g || !(g instanceof Group_1.Group))
            ctx.out(`error: no such container: ${a[1]}`);
        else if (!shape)
            ctx.out(`error: no such shape: ${a[2]}`);
        else if (boxPartBlocked(ctx.doc.root, a[2]))
            ctx.out(`error: cannot move box part: ${a[2]}`); // 保护 box 不变量
        else {
            ctx.doc.execute(new txnCommands_1.AddToCommand(ctx.doc.root, a[1], a[2]));
            ctx.out(`${a[2]} moved into g#${a[1]}`);
        }
    }, 'addto <gId> <shapeId>'),
    new C('front', true, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (shape) {
            ctx.doc.execute(new txnCommands_1.ZOrderCommand(ctx.doc.root, a[1], true));
            ctx.out(`${a[1]} sent to front`);
        }
        else
            ctx.out(`error: no such shape: ${a[1]}`);
    }, 'front <id>'),
    new C('back', true, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (shape) {
            ctx.doc.execute(new txnCommands_1.ZOrderCommand(ctx.doc.root, a[1], false));
            ctx.out(`${a[1]} sent to back`);
        }
        else
            ctx.out(`error: no such shape: ${a[1]}`);
    }, 'back <id>'),
    new C('tree', false, (ctx) => {
        const renderer = require('./TreeRenderer').TreeRenderer;
        const out = new renderer().render(ctx.doc.root, ctx.doc.canvasW, ctx.doc.canvasH, ctx.decorators.all());
        ctx.out(out);
    }, 'tree'),
    new C('show', false, (ctx, a) => {
        const shape = ctx.doc.root.find(a[1]);
        if (shape)
            ctx.out(shape.toSVG());
        else
            ctx.out(`error: no such shape: ${a[1]}`);
    }, 'show <id>'),
    new C('undo', false, (ctx) => { ctx.out(ctx.doc.undo() ? 'undo done' : 'error: undo not allowed after io command'); }, 'undo'),
    new C('redo', false, (ctx) => { ctx.out(ctx.doc.redo() ? 'redo done' : 'error: undo not allowed after io command'); }, 'redo'),
    new C('save', false, (ctx, a) => {
        const filename = a[1] || 'output.svg';
        fs.writeFileSync(filename, (0, SvgIO_1.serialize)(ctx.doc));
        ctx.doc.lock();
        ctx.doc.markSaved();
        ctx.out(`saved to ${filename}`);
    }, 'save [file]'),
    new C('read', false, (ctx, a) => {
        if (!fs.existsSync(a[1])) {
            ctx.out(`error: cannot read file: ${a[1]}`);
            return;
        }
        const content = fs.readFileSync(a[1], 'utf-8');
        const res = (0, SvgIO_1.parse)(content, ctx);
        ctx.doc.root = res.root;
        ctx.doc.canvasW = res.canvasW;
        ctx.doc.canvasH = res.canvasH;
        ctx.doc.lock();
        ctx.doc.markSaved();
        for (const wmsg of res.warnings)
            ctx.out(wmsg);
        ctx.out(`read ${a[1]} successfully`);
    }, 'read <file>'),
];
function registerBuiltinCommands(ctx) {
    for (const c of exports.BUILTIN_COMMANDS)
        ctx.commands.register(c);
}
