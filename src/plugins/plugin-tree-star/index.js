"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.manifest = void 0;
exports.activate = activate;
// 状态封装在实例字段（持有 doc 引用读取保存点），无模块级变量。
class ModifiedStarDecorator {
    doc;
    name = 'modified-star';
    constructor(doc) {
        this.doc = doc;
    }
    label(shape) {
        const saved = this.doc.savedFind(shape.id);
        if (!saved)
            return '*'; // 新建节点：保存点中不存在 -> 立即标 *
        return saved.toSVG() === shape.toSVG() ? null : '*';
    }
}
function activate(ctx) {
    ctx.decorators.register(new ModifiedStarDecorator(ctx.doc));
}
exports.manifest = { name: '@svgframe/plugin-tree-star', contributes: { decorators: ['modified-star'] } };
exports.default = { manifest: exports.manifest, activate };
