"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createContext = createContext;
const SVGDocument_1 = require("./kernel/host/SVGDocument");
const PluginContext_1 = require("./kernel/host/PluginContext");
const Registry_1 = require("./kernel/registry/Registry");
const builtinCommands_1 = require("./kernel/cli/builtinCommands");
const builtinShapes_1 = require("./kernel/cli/builtinShapes");
const Repl_1 = require("./kernel/cli/Repl");
function createContext() {
    const doc = new SVGDocument_1.SVGDocument();
    const ctx = new PluginContext_1.PluginContext(new Registry_1.ShapeProviderRegistry(), new Registry_1.CommandRegistry(), new Registry_1.DecoratorRegistry(), new Registry_1.AttributeRegistry(), doc);
    // 内置能力始终提供：禁用任何可选扩展插件也能启动（Phase1 的内置命令与六种图形）
    (0, builtinCommands_1.registerBuiltinCommands)(ctx);
    (0, builtinShapes_1.registerBuiltinShapes)(ctx);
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
    }
    else if (codei !== -1) {
        const { assembleCodePlugins } = require('./assembly/codeAssembly');
        assembleCodePlugins(ctx);
    }
    (0, Repl_1.startRepl)(ctx);
}
