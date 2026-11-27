"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.manifest = void 0;
exports.activate = activate;
const Group_1 = require("../../kernel/model/Group");
class StatsCommand {
    name = 'stats';
    help() { return 'stats  report shape counts'; }
    affectsDocument() { return false; }
    run(ctx) {
        const counts = new Map(); // 保持首次出现顺序
        let containers = 0;
        const walk = (node, isRoot) => {
            for (const child of node.children) {
                if (child instanceof Group_1.Group) {
                    containers += 1; // 普通 g 与 box 只计入 containers
                    walk(child, false); // box 内部叶子照常计数
                }
                else {
                    const t = child.getType();
                    counts.set(t, (counts.get(t) ?? 0) + 1);
                }
            }
            void isRoot;
        };
        walk(ctx.doc.root, true); // 根 SVG 不计入 containers
        let total = 0;
        for (const v of counts.values())
            total += v;
        const parts = Array.from(counts.entries()).map(([t, c]) => `${t}: ${c}`);
        const tail = `(total ${total}, containers ${containers})`;
        ctx.out(parts.length ? parts.join('  ') + '  ' + tail : tail);
    }
}
function activate(ctx) { ctx.commands.register(new StatsCommand()); }
exports.manifest = { name: '@svgframe/plugin-cmd-stats', contributes: { commands: ['stats'] } };
exports.default = { manifest: exports.manifest, activate };
