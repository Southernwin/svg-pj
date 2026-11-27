// 组合根·方式 B：配置文件驱动加载器。被 src/index.ts 的 --config 分支 require。
// 设计：每个插件模块约定 default 或顶层导出 { manifest, activate }；
// 加载器只依赖该约定，不 import 任何具体插件类，符合开闭原则。
import { PluginContext } from '../kernel/host/PluginContext';
import * as fs from 'fs';
import * as path from 'path';

export interface PluginManifest {
  name: string;
  contributes?: Record<string, string[]>;
}
export interface PluginModule {
  manifest?: PluginManifest;
  activate: (ctx: PluginContext) => void;
}
export interface LoadReport { loaded: string[]; errors: string[]; }

// 把 ./src/... 映射到编译产物 ./dist/...，供运行已编译程序时使用。
function srcToDist(spec: string): string {
  return spec.replace(/(^|[/\\])src([/\\])/g, '$1dist$2');
}

function resolveModule(spec: string): string {
  const bases = [process.cwd()];
  try { return require.resolve(spec, { paths: bases }); }
  catch (e) { /* 继续尝试 src->dist */ }
  const alt = srcToDist(spec);
  return require.resolve(alt, { paths: bases });
}

function getActivate(mod: any): ((ctx: PluginContext) => void) | undefined {
  if (mod && typeof mod.activate === 'function') return mod.activate;
  if (mod && mod.default && typeof mod.default.activate === 'function') return mod.default.activate;
  return undefined;
}
function getManifest(mod: any): PluginManifest | undefined {
  if (mod && mod.manifest) return mod.manifest;
  if (mod && mod.default && mod.default.manifest) return mod.default.manifest;
  return undefined;
}

export function loadFromConfig(configPath: string, ctx: PluginContext): LoadReport {
  const report: LoadReport = { loaded: [], errors: [] };
  const abs = path.resolve(process.cwd(), configPath);
  if (!fs.existsSync(abs)) {
    const msg = `config not found: ${configPath}`;
    report.errors.push(msg); ctx.out(`error: ${msg}`);
    return report;
  }
  let cfg: any;
  try { cfg = JSON.parse(fs.readFileSync(abs, 'utf-8')); }
  catch (e: any) { report.errors.push(`bad config json: ${e.message}`); ctx.out(`error: bad config json: ${e.message}`); return report; }

  const list: any[] = Array.isArray(cfg.plugins) ? cfg.plugins : [];
  for (const entry of list) {
    const spec: string | undefined = entry && entry.module;
    if (!spec) { report.errors.push('plugin entry missing "module"'); continue; }
    try {
      const resolved = resolveModule(spec);
      const mod = require(resolved);
      const activate = getActivate(mod);
      if (!activate) { const m = `no activate() exported by ${spec}`; report.errors.push(m); ctx.out(`error: ${m}`); continue; }
      activate(ctx);
      const manifest = getManifest(mod);
      const name = (manifest && manifest.name) || spec;
      report.loaded.push(name);
      ctx.out(`loaded plugin ${name}`);
    } catch (e: any) {
      const m = `load ${spec}: ${e.message}`;
      report.errors.push(m); ctx.out(`error ${m}`);
    }
  }
  return report;
}
