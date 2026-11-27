import { Shape } from '../model/Shape';
import type { PluginContext } from '../host/PluginContext';

// 扩展点 1：ShapeProvider —— 一种图形类型的创建与读回
export interface ShapeProvider {
  readonly type: string;
  // 按参数创建图形（不含 id 冲突检查，由内核统一做）
  create(id: string, args: string[]): Shape;
  // 从已解析的标签 + 属性 + 文本 读回图形；返回 undefined 表示无法识别可降级
  fromParsed?(parsed: { tag: string; attrs: Record<string, string>; text?: string; children: Shape[] }): Shape | undefined;
}

// 扩展点 2：Command —— 一条可用命令
export interface Command {
  readonly name: string;
  help(): string;
  // 返回 true 表示该命令会改变文档（需进入 undo 栈）；IO/查询类返回 false
  affectsDocument(): boolean;
  run(ctx: PluginContext, args: string[]): void;
}

// 扩展点 3：TreeDecorator —— 结构树每行行尾的标签
export interface TreeDecorator {
  readonly name: string;
  // 给定某行对应的图形返回要追加的标签文本；返回 null 表示本行不加标签
  label(shape: Shape): string | null;
}

// 扩展点 4：AttributeHandler —— 某属性在某图形上的语义
// 通过 ctx 访问文档与定位图形；一次 set 由内核包成一个事务/undo 单元。
export interface AttributeHandler {
  readonly name: string;
  // 判断是否负责该图形及属性；此方法不得修改文档状态
  handles(ctx: PluginContext, shapeId: string, attr: string): boolean;
  // 执行该属性对应的修改（可修改多个子部件）
  apply(ctx: PluginContext, shapeId: string, attr: string, value: string): void;
  // 多个 handler 同时命中时的优先级，数值小者优先；缺省 100
  readonly priority?: number;
}
