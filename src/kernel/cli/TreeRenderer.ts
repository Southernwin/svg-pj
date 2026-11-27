import { Shape } from '../model/Shape';
import { BaseShape } from '../model/Shape';
import { Group } from '../model/Group';
import { TreeDecorator } from '../registry/extensionPoints';

// 计算某图形一行的"详情"文本（不含标签，标签由装饰器追加）。
function detail(s: Shape): string {
  if (s instanceof Group) return '';
  const b = s as BaseShape;
  const a = b.attrs;
  const t = b.tag;
  if (t === 'rect') {
    let r = `x=${a.x} y=${a.y} w=${a.width} h=${a.height}`;
    if (a.fill !== undefined) r += ` fill=${a.fill}`;
    return r;
  }
  if (t === 'circle') { let r = `cx=${a.cx} cy=${a.cy} r=${a.r}`; if (a.fill !== undefined) r += ` fill=${a.fill}`; return r; }
  if (t === 'ellipse') { let r = `cx=${a.cx} cy=${a.cy} rx=${a.rx} ry=${a.ry}`; if (a.fill !== undefined) r += ` fill=${a.fill}`; return r; }
  if (t === 'line') { let r = `(${a.x1},${a.y1}) -> (${a.x2},${a.y2})`; if (a.stroke !== undefined) r += ` stroke=${a.stroke}`; return r; }
  if (t === 'text') { return `(${a.x},${a.y}) "${a.text ?? ''}"`; }
  return '';
}

function label(s: Shape): string {
  // 有 id 显示 类型#id（根 svg 例外，下面渲染时特判）
  return `${s.getType()}#${s.id}`;
}

export class TreeRenderer {
  // 渲染整棵树。decorators 提供行尾标签（可为空数组 => 基线输出）。
  render(root: Group, canvasW: number, canvasH: number, decorators: TreeDecorator[]): string {
    const lines: string[] = [];
    const rootLine = this.line(root, canvasW, canvasH, decorators, true);
    lines.push(rootLine);
    if (root.children.length > 0) {
      this.renderChildren(root, '', true, lines, decorators);
    }
    return lines.join('\n');
  }

  private line(s: Shape, cw: number, ch: number, decorators: TreeDecorator[], isRoot: boolean): string {
    let head: string;
    let body: string;
    if (isRoot) {
      head = 'svg';
      body = `(${cw}x${ch})`;
    } else {
      head = label(s);
      body = detail(s);
    }
    let row = head + (body ? '   ' + body : '');
    for (const d of decorators) {
      const tag = d.label(s);
      if (tag) row += ` ${tag}`;
    }
    return row;
  }

  // prefix 为父级缩进串；isLast 决定分支符号；isTop 表示直接挂在根下（根不带连接符行）
  private renderChildren(node: Group, prefix: string, topLevel: boolean, lines: string[], decorators: TreeDecorator[]) {
    const kids = node.children;
    for (let i = 0; i < kids.length; i++) {
      const child = kids[i];
      const last = i === kids.length - 1;
      const branch = last ? '└── ' : '├── ';
      const headLabel = label(child);
      const body = detail(child);
      let row = prefix + branch + headLabel + (body ? '   ' + body : '');
      for (const d of decorators) {
        const tag = d.label(child);
        if (tag) row += ` ${tag}`;
      }
      lines.push(row);
      if (child instanceof Group && child.children.length > 0) {
        const childPrefix = prefix + (last ? '    ' : '│   ');
        this.renderChildren(child, childPrefix, false, lines, decorators);
      }
    }
  }
}
