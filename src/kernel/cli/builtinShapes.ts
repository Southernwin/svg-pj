import { ShapeProvider } from '../registry/extensionPoints';
import { PluginContext } from '../host/PluginContext';
import { BaseShape, Shape } from '../model/Shape';

const num = (s: string | undefined, d: number): number => {
  const n = parseFloat(s as string);
  return isNaN(n) ? d : n;
};

const rect: ShapeProvider = {
  type: 'rect',
  create(id: string, a: string[]): Shape {
    return new BaseShape(id, 'rect', {
      x: num(a[0], 0), y: num(a[1], 0), width: num(a[2], 50), height: num(a[3], 50), fill: a[4] || '#cccccc',
    });
  },
};

const circle: ShapeProvider = {
  type: 'circle',
  create(id: string, a: string[]): Shape {
    return new BaseShape(id, 'circle', {
      cx: num(a[0], 0), cy: num(a[1], 0), r: num(a[2], 20), fill: a[3] || '#cccccc',
    });
  },
};

const ellipse: ShapeProvider = {
  type: 'ellipse',
  create(id: string, a: string[]): Shape {
    return new BaseShape(id, 'ellipse', {
      cx: num(a[0], 0), cy: num(a[1], 0), rx: num(a[2], 30), ry: num(a[3], 20), fill: a[4] || '#cccccc',
    });
  },
};

const line: ShapeProvider = {
  type: 'line',
  create(id: string, a: string[]): Shape {
    return new BaseShape(id, 'line', {
      x1: num(a[0], 0), y1: num(a[1], 0), x2: num(a[2], 50), y2: num(a[3], 50), stroke: a[4] || '#000000', 'stroke-width': 1,
    });
  },
};

const text: ShapeProvider = {
  type: 'text',
  create(id: string, a: string[]): Shape {
    return new BaseShape(id, 'text', {
      x: num(a[0], 0), y: num(a[1], 0), text: a.slice(2).join(' ') || 'text', fill: a[2 + (a.length - 2)] || '#000000',
    });
  },
};

const polygon: ShapeProvider = {
  type: 'polygon',
  create(id: string, a: string[]): Shape {
    return new BaseShape(id, 'polygon', {
      points: a[0] || '0,0 10,0 10,10', fill: a[1] || '#cccccc',
    });
  },
};

const ALL: ShapeProvider[] = [rect, circle, ellipse, line, text, polygon];

export function registerBuiltinShapes(ctx: PluginContext) {
  for (const p of ALL) {
    if (!ctx.shapes.has(p.type)) ctx.shapes.register(p);
  }
}
