"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.loadFromConfig = loadFromConfig;
const fs = __importStar(require("fs"));
const path = __importStar(require("path"));
const CATS = ['shapes', 'commands', 'decorators', 'attributes'];
// ShapeProvider 的稳定注册名用 type，其余三类用 name。
function itemName(cat, obj) { return cat === 'shapes' ? obj.type : obj.name; }
// 取注册表上的可选方法：某些注册表（如 attributes/decorators）不一定实现 has/all/matching，
// 统一做存在性兜底，缺失时按空语义处理，避免 real.has is not a function。
function optionalFn(real, key) {
    return real && typeof real[key] === 'function' ? real[key].bind(real) : undefined;
}
function hasName(real, n) {
    const fn = optionalFn(real, 'has');
    return fn ? !!fn(n) : false;
}
function allItems(real) {
    const fn = optionalFn(real, 'all');
    return fn ? fn() : [];
}
function resolveModule(spec, cfgDir) {
    // 相对路径以配置文件目录为基准；包名/绝对路径按 Node 模块解析规则。
    return require.resolve(spec, { paths: [cfgDir, process.cwd()] });
}
function loadFromConfig(configPath, ctx) {
    const report = { loaded: [], errors: [] };
    const out = (msg) => { report.errors.push(msg); ctx.out(msg); };
    const abs = path.resolve(process.cwd(), configPath);
    const cfgDir = path.dirname(abs);
    let cfg;
    if (!fs.existsSync(abs)) {
        out('error: invalid plugin config');
        return report;
    }
    try {
        cfg = JSON.parse(fs.readFileSync(abs, 'utf-8'));
    }
    catch {
        out('error: invalid plugin config');
        return report;
    }
    if (!cfg || !Array.isArray(cfg.plugins)) {
        out('error: invalid plugin config');
        return report;
    }
    for (const entry of cfg.plugins) {
        if (!entry || typeof entry.module !== 'string') {
            out('error: invalid plugin config');
            continue;
        }
        if (entry.enabled === false)
            continue; // 完全跳过
        const spec = entry.module;
        // 失败 1：模块找不到
        let mod;
        try {
            mod = require(resolveModule(spec, cfgDir));
        }
        catch {
            out('error: plugin not found: ' + spec);
            continue;
        }
        // 失败 2：没有默认导出（约定 default.activate 或顶层 activate）
        const pkg = (mod && typeof mod.activate === 'function') ? mod
            : (mod && mod.default && typeof mod.default.activate === 'function') ? mod.default
                : undefined;
        if (!pkg) {
            out('error: plugin has no default export: ' + spec);
            continue;
        }
        const manifest = pkg.manifest;
        const name = (manifest && manifest.name) || spec;
        // 暂存代理：activate 内的 register 落到暂存桶，不直接进真实注册表。
        const staged = { shapes: [], commands: [], decorators: [], attributes: [] };
        const stagingCtx = Object.assign(Object.create(null), ctx);
        for (const cat of CATS) {
            const real = ctx[cat];
            const matching = optionalFn(real, 'matching');
            stagingCtx[cat] = {
                has: (n) => hasName(real, n) || staged[cat].some(o => itemName(cat, o) === n),
                register: (o) => { staged[cat].push(o); },
                all: () => allItems(real).concat(staged[cat]),
                matching: matching ? (...a) => matching(...a) : undefined,
            };
        }
        // 失败 4：activate 抛错 -> 丢弃暂存（回滚）
        try {
            pkg.activate(stagingCtx, entry.options);
        }
        catch (e) {
            out('error: plugin failed to activate: ' + name + ' (' + (e && e.message) + ')');
            continue;
        }
        // 失败 3：contributes 声明与实际注册不一致 -> 撤销该插件全部暂存
        const registered = { shapes: [], commands: [], decorators: [], attributes: [] };
        for (const cat of CATS)
            registered[cat] = staged[cat].map(o => itemName(cat, o));
        const declared = (manifest && manifest.contributes) || {};
        let mismatch = false;
        for (const cat of CATS) {
            const d = new Set(declared[cat] || []);
            const r = new Set(registered[cat]);
            if (d.size !== r.size || [...d].some(x => !r.has(x)) || [...r].some(x => !d.has(x))) {
                mismatch = true;
                break;
            }
        }
        if (mismatch) {
            out('error: plugin manifest mismatch: ' + name + ' (declared: ' + JSON.stringify(declared) + ', registered: ' + JSON.stringify(registered) + ')');
            continue;
        }
        // 提交前重复注册检测 -> 丢弃暂存（注册表未实现 has 时跳过该类检测，不会崩溃）
        let dup = null;
        for (const cat of CATS) {
            const real = ctx[cat];
            for (const o of staged[cat]) {
                const nm = itemName(cat, o);
                if (hasName(real, nm)) {
                    dup = cat + '/' + nm;
                    break;
                }
            }
            if (dup)
                break;
        }
        if (dup) {
            out('error: duplicate registration: ' + dup);
            continue;
        }
        for (const cat of CATS) {
            const real = ctx[cat];
            for (const o of staged[cat])
                real.register(o);
        }
        report.loaded.push(name);
        ctx.out('loaded plugin ' + name);
    }
    return report;
}
