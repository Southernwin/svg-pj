import { Command } from '../../kernel/registry/extensionPoints';
import { PluginContext } from '../../kernel/host/PluginContext';
import { Group } from '../../kernel/model/Group';
import { Shape } from '../../kernel/model/Shape';

class StatsCommand implements Command {
  readonly name = 'stats';
  help() { return 'stats  report shape counts'; }
  affectsDocument() { return false; }
  run(ctx: PluginContext) {
    const counts = new Map<string, number>(); // 保持首次出现顺序
    let containers = 0;
    const walk = (node: Group, isRoot: boolean) => {
      for (const child of node.children) {
        if (child instanceof Group) {
          containers += 1;               // 普通 g 与 box 只计入 containers
          walk(child, false);            // box 内部叶子照常计数
        } else {
          const t = child.getType();
          counts.set(t, (counts.get(t) ?? 0) + 1);
        }
      }
      void isRoot;
    };
    walk(ctx.doc.root, true);            // 根 SVG 不计入 containers
    let total = 0; for (const v of counts.values()) total += v;
    const parts = Array.from(counts.entries()).map(([t, c]) => `${t}: ${c}`);
    const tail = `(total ${total}, containers ${containers})`;
    ctx.out(parts.length ? parts.join('  ') + '  ' + tail : tail);
  }
}
export function activate(ctx: PluginContext): void { ctx.commands.register(new StatsCommand()); }
export const manifest = { name: '@svgframe/plugin-cmd-stats', contributes: { commands: ['stats'] } };

export default { manifest, activate };
