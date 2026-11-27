import { Group } from '../model/Group';
import { BaseShape, Shape } from '../model/Shape';
import { PluginContext } from './PluginContext';

const NUMERIC_KEYS = new Set([
  'x', 'y', 'cx', 'cy', 'r', 'rx', 'ry',
  'width', 'height', 'x1', 'y1', 'x2', 'y2', 'points',
]);

let uidCounter = 0;
function genId(tag: string): string { return `${tag}_${Date.now().toString(36)}_${(uidCounter++).toString(36)}`; }

function parseAttrs(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const re = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(raw))) {
    attrs[m[1]] = m[2] !== undefined ? m[2] : (m[3] as string);
  }
  return attrs;
}

function coerce(tag: string, attrs: Record<string, string>): Record<string, any> {
  const a: Record<string, any> = {};
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'id') continue;
    if (NUMERIC_KEYS.has(k) && k !== 'points' && !isNaN(parseFloat(v))) {
      a[k] = parseFloat(v);
    } else {
      a[k] = v;
    }
  }
  return a;
}

interface Frame { tag: string; attrs: Record<string, string>; children: Shape[]; inner: string; }

function buildShape(tag: string, attrs: Record<string, string>, inner: string | undefined,
  children: Shape[], ctx: PluginContext, warnings: string[]): Shape {
  const id = attrs.id || genId(tag);
  const kind = attrs['data-kind'] || tag;

  // 容器：普通 <g>、带 data-kind 的自定义容器、或有子节点的标签。
  if (tag === 'g' || attrs['data-kind'] !== undefined || children.length > 0) {
    const provider = ctx.shapes.get(kind);
    if (provider && provider.fromParsed) {
      const s = provider.fromParsed({ tag, attrs, text: inner, children });
      if (s) return s;
    }
    // 读回降级：装了插件时 kind 保留（box 等），未装时降级为普通 g 并警告；不产生不完整 box 对象。
    if (provider && provider.fromParsed) {
      // 插件在但读回失败（缺子部件/类型错误，fromParsed 抛错）：保持原文档语义，降级为普通 g 并警告。
    }
    const degrade = attrs['data-kind'] !== undefined && !(provider && provider.fromParsed);
    if (degrade) warnings.push(`warning: unknown shape kind "${kind}" (id=${id}) degraded to plain group`);
    const g = new Group(id, degrade ? 'g' : (attrs['data-kind'] || (tag === 'g' ? 'g' : tag)));
    g.children = children;
    return g;
  }

  // 基础图形
  const provider = ctx.shapes.get(kind);
  if (provider && provider.fromParsed) {
    const s = provider.fromParsed({ tag, attrs, text: inner, children });
    if (s) return s;
  }
  if (!provider) warnings.push(`warning: unknown shape type "${kind}" (id=${id}) kept as raw tag`);
  const a = coerce(tag, attrs);
  if (inner && inner.trim()) a.text = inner.trim();
  return new BaseShape(id, tag, a);
}

function parseChildren(html: string, ctx: PluginContext, warnings: string[]): Shape[] {
  const rootList: Shape[] = [];
  const stack: Frame[] = [];
  const tagRe = /<(\/?)([\w:.-]+)((?:"[^"]*"|'[^']*'|[^'">])*?)(\/?)>/g;
  const place = (node: Shape) => {
    if (stack.length) stack[stack.length - 1].children.push(node);
    else rootList.push(node);
  };
  let cur = 0;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html))) {
    const text = html.slice(cur, m.index);
    const top = stack[stack.length - 1];
    if (top && text.trim()) top.inner += text.trim();
    cur = tagRe.lastIndex;

    const closing = m[1] === '/';
    const tag = m[2];
    const selfClose = m[4] === '/';

    if (closing) {
      const frame = stack.pop();
      if (!frame) { continue; }
      place(buildShape(frame.tag, frame.attrs, frame.inner || undefined, frame.children, ctx, warnings));
    } else if (selfClose) {
      place(buildShape(tag, parseAttrs(m[3]), undefined, [], ctx, warnings));
    } else {
      stack.push({ tag, attrs: parseAttrs(m[3]), children: [], inner: '' });
    }
  }
  return rootList;
}

export interface ParseResult { root: Group; canvasW: number; canvasH: number; warnings: string[]; }

export function parse(content: string, ctx: PluginContext): ParseResult {
  const warnings: string[] = [];
  let canvasW = 800, canvasH = 600;
  let inner = content;
  const svgMatch = content.match(/<svg\b([^>]*)>/i);
  if (svgMatch) {
    const attrs = parseAttrs(svgMatch[1]);
    if (attrs.width) canvasW = parseFloat(attrs.width);
    if (attrs.height) canvasH = parseFloat(attrs.height);
    const start = (svgMatch.index ?? 0) + svgMatch[0].length;
    const end = content.lastIndexOf('</svg>');
    inner = end > start ? content.slice(start, end) : content.slice(start);
  }
  const root = new Group('svg');
  root.children = parseChildren(inner, ctx, warnings);
  return { root, canvasW, canvasH, warnings };
}

export function serialize(doc: { root: Group; canvasW: number; canvasH: number }): string {
  const body = doc.root.children.map(c => '  ' + c.toSVG()).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${doc.canvasW}" height="${doc.canvasH}">\n${body}\n</svg>\n`;
}
