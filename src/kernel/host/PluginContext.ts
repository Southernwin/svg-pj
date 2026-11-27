import { SVGDocument } from './SVGDocument';
import { ShapeProviderRegistry, CommandRegistry, DecoratorRegistry, AttributeRegistry } from '../registry/Registry';

// 内核向插件公开的唯一入口。插件依赖该上下文与扩展点接口，
// 不依赖任何具体插件实现，也不依赖宿主装配模块。
export class PluginContext {
  // 输出通道，缺省 console.log；测试与加载器可注入以捕获/缓冲输出。
  out: (s: string) => void = (s) => console.log(s);

  constructor(
    readonly shapes: ShapeProviderRegistry,
    readonly commands: CommandRegistry,
    readonly decorators: DecoratorRegistry,
    readonly attributes: AttributeRegistry,
    readonly doc: SVGDocument,
  ) {}
}
