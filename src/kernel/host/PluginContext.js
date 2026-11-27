"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PluginContext = void 0;
// 内核向插件公开的唯一入口。插件依赖该上下文与扩展点接口，
// 不依赖任何具体插件实现，也不依赖宿主装配模块。
class PluginContext {
    shapes;
    commands;
    decorators;
    attributes;
    doc;
    // 输出通道，缺省 console.log；测试与加载器可注入以捕获/缓冲输出。
    out = (s) => console.log(s);
    constructor(shapes, commands, decorators, attributes, doc) {
        this.shapes = shapes;
        this.commands = commands;
        this.decorators = decorators;
        this.attributes = attributes;
        this.doc = doc;
    }
}
exports.PluginContext = PluginContext;
