import { ShapeProvider, AttributeHandler, TreeDecorator } from '../../kernel/registry/extensionPoints';
import { PluginContext } from '../../kernel/host/PluginContext';
import { Group } from '../../kernel/model/Group';
import { BaseShape, Shape } from '../../kernel/model/Shape';

// box = 容器(Group kind='box')，内含 rect#<id>-rect 与 text#<id>-label
class BoxShapeProvider implements ShapeProvider {
  readonly type = 'box';
  create(id: string, args: string[]): Group {
    const [x, y, w, h, labelRaw] = args;
    const fill = args[5] !== undefined ? args[5] : '#f5a623';
    const rect = new BaseShape(`${id}-rect`, 'rect', { x: +x, y: +y, width: +w, height: +h, fill });
    const tx = (+x) + (+w) / 2, ty = (+y) + (+h) / 2;
    const text = new BaseShape(`${id}-label`, 'text', { x: tx, y: ty, text: (labelRaw ?? '').replace(/"/g, '') });
    const box = new Group(id, 'box');
    box.add(rect); box.add(text);
    return box;
  }
  fromParsed(parsed: { tag: string; attrs: Record<string, string>; children: Shape[] }): Group {
    const id = parsed.attrs.id ?? '';
    const rect = parsed.children.find(c => c.id === `${id}-rect`);
    const text = parsed.children.find(c => c.id === `${id}-label`);
    if (!rect || rect.getType() !== 'rect') throw new Error(`box ${id} missing rect part`);
    if (!text || text.getType() !== 'text') throw new Error(`box ${id} missing label part`);
    const box = new Group(id, 'box');
    box.children = [rect, text];
    return box;
  }
}

// box 的 fill/label 领域语义
class BoxAttributeHandler implements AttributeHandler {
  readonly name = 'box-attributes';
  readonly priority = 50;
  private box(ctx: PluginContext, id: string): Group | undefined {
    const s = ctx.doc.root.find(id);
    return s instanceof Group && s.kind === 'box' ? s : undefined;
  }
  handles(ctx: PluginContext, id: string, attr: string): boolean {
    return !!this.box(ctx, id) && (attr === 'fill' || attr === 'label');
  }
  apply(ctx: PluginContext, id: string, attr: string, value: string): void {
    const box = this.box(ctx, id);
    if (!box) throw new Error(`box not found: ${id}`);
    if (attr === 'fill') {
      const rect = box.children.find(c => c.id === `${id}-rect`) as BaseShape | undefined;
      if (!rect) throw new Error(`box ${id} missing rect part`);
      rect.attrs.fill = value;
    } else if (attr === 'label') {
      const text = box.children.find(c => c.id === `${id}-label`) as BaseShape | undefined;
      if (!text) throw new Error(`box ${id} missing label part`);
      text.attrs.text = value;
    }
  }
}

// (box) 类型标签
class BoxTypeLabelDecorator implements TreeDecorator {
  readonly name = 'box-type-label';
  label(shape: Shape): string | null {
    return shape instanceof Group && shape.kind === 'box' ? '(box)' : null;
  }
}

export function activate(ctx: PluginContext): void {
  ctx.shapes.register(new BoxShapeProvider());
  ctx.attributes.register(new BoxAttributeHandler());
  ctx.decorators.register(new BoxTypeLabelDecorator());
}
export const manifest = { name: '@svgframe/plugin-shape-box', contributes: { shapes: ['box'], attributes: ['box-attributes'], decorators: ['box-type-label'] } };

export default { manifest, activate };
