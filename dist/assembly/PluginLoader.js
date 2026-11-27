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
// 把 ./src/... 映射到编译产物 ./dist/...，供运行已编译程序时使用。
function srcToDist(spec) {
    return spec.replace(/(^|[/\\])src([/\\])/g, '$1dist$2');
}
function resolveModule(spec) {
    const bases = [process.cwd()];
    try {
        return require.resolve(spec, { paths: bases });
    }
    catch (e) { /* 继续尝试 src->dist */ }
    const alt = srcToDist(spec);
    return require.resolve(alt, { paths: bases });
}
function getActivate(mod) {
    if (mod && typeof mod.activate === 'function')
        return mod.activate;
    if (mod && mod.default && typeof mod.default.activate === 'function')
        return mod.default.activate;
    return undefined;
}
function getManifest(mod) {
    if (mod && mod.manifest)
        return mod.manifest;
    if (mod && mod.default && mod.default.manifest)
        return mod.default.manifest;
    return undefined;
}
function loadFromConfig(configPath, ctx) {
    const report = { loaded: [], errors: [] };
    const abs = path.resolve(process.cwd(), configPath);
    if (!fs.existsSync(abs)) {
        const msg = `config not found: ${configPath}`;
        report.errors.push(msg);
        ctx.out(`error: ${msg}`);
        return report;
    }
    let cfg;
    try {
        cfg = JSON.parse(fs.readFileSync(abs, 'utf-8'));
    }
    catch (e) {
        report.errors.push(`bad config json: ${e.message}`);
        ctx.out(`error: bad config json: ${e.message}`);
        return report;
    }
    const list = Array.isArray(cfg.plugins) ? cfg.plugins : [];
    for (const entry of list) {
        const spec = entry && entry.module;
        if (!spec) {
            report.errors.push('plugin entry missing "module"');
            continue;
        }
        try {
            const resolved = resolveModule(spec);
            const mod = require(resolved);
            const activate = getActivate(mod);
            if (!activate) {
                const m = `no activate() exported by ${spec}`;
                report.errors.push(m);
                ctx.out(`error: ${m}`);
                continue;
            }
            activate(ctx);
            const manifest = getManifest(mod);
            const name = (manifest && manifest.name) || spec;
            report.loaded.push(name);
            ctx.out(`loaded plugin ${name}`);
        }
        catch (e) {
            const m = `load ${spec}: ${e.message}`;
            report.errors.push(m);
            ctx.out(`error ${m}`);
        }
    }
    return report;
}
