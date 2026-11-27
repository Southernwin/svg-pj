import { TreeDecorator } from '../../kernel/registry/extensionPoints';
import { PluginContext } from '../../kernel/host/PluginContext';
import { Shape } from '../../kernel/model/Shape';
import { SVGDocument } from '../../kernel/host/SVGDocument';

// 状态封装在实例字段（持有 doc 引用读取保存点），无模块级变量。
class ModifiedStarDecorator implements TreeDecorator {
  readonly name = 'modified-star';
  constructor(private doc: SVGDocument) {}
  label(shape: Shape): string | null {
    const saved = this.doc.savedFind(shape.id);
    if (!saved) return '*'; // 新建节点：保存点中不存在 -> 立即标 *
    return saved.toSVG() === shape.toSVG() ? null : '*';
  }
}
export function activate(ctx: PluginContext): void {
  ctx.decorators.register(new ModifiedStarDecorator(ctx.doc));
}
export const manifest = { name: '@svgframe/plugin-tree-star', contributes: { decorators: ['modified-star'] } };

export default { manifest, activate };
