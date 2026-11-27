import { SVGDocument } from './kernel/host/SVGDocument';
import { PluginContext } from './kernel/host/PluginContext';
import { ShapeProviderRegistry, CommandRegistry, DecoratorRegistry, AttributeRegistry } from './kernel/registry/Registry';
import { registerBuiltinCommands } from './kernel/cli/builtinCommands';
import { registerBuiltinShapes } from './kernel/cli/builtinShapes';
import { startRepl } from './kernel/cli/Repl';

export function createContext(): PluginContext {
  const doc = new SVGDocument();
  const ctx = new PluginContext(
    new ShapeProviderRegistry(), new CommandRegistry(),
    new DecoratorRegistry(), new AttributeRegistry(), doc,
  );
  // 内置能力始终提供：禁用任何可选扩展插件也能启动（Phase1 的内置命令与六种图形）
  registerBuiltinCommands(ctx);
  registerBuiltinShapes(ctx);
  return ctx;
}

if (require.main === module) {
  const argv = process.argv.slice(2);
  const ctx = createContext();
  const ci = argv.indexOf('--config');
  const codei = argv.indexOf('--code');
  if (ci !== -1) {
    const { loadFromConfig } = require('./assembly/PluginLoader');
    loadFromConfig(argv[ci + 1], ctx);
  } else if (codei !== -1) {
    const { assembleCodePlugins } = require('./assembly/codeAssembly');
    assembleCodePlugins(ctx);
  }
  startRepl(ctx);
}
