// 组合根·方式 B：配置文件驱动加载器（装配侧，不属于内核）。
// 约束：不 import/不硬编码任何具体插件包、名称映射表或条件分支（只依赖 {manifest, activate} 约定）。
// 失败回滚：activate 期间把四类注册表替换为暂存代理，校验通过才提交到真实注册表，失败即丢弃暂存。
// 四类失败按文档固定文案输出 error: 开头整行，主程序不退出，继续加载后续插件。
// 激活契约：插件 default 导出 { manifest?: {name, contributes?}, activate(ctx, options?) }；
// options 传递：配置项 entry.options 作为 activate 的第二个实参传入。
import { PluginContext } from '../kernel/host/PluginContext';
import * as fs from 'fs';
import * as path from 'path';

export interface PluginManifest {
  name: string;
  contributes?: Record<string, string[]>;
}
export interface PluginModule {
  manifest?: PluginManifest;
  activate: (ctx: PluginContext, options?: any) => void;
}
export interface LoadReport { loaded: string[]; errors: string[]; }

type Cat = 'shapes' | 'commands' | 'decorators' | 'attributes';
const CATS: Cat[] = ['shapes', 'commands', 'decorators', 'attributes'];
// ShapeProvider 的稳定注册名用 type，其余三类用 name。
function itemName(cat: Cat, obj: any): string { return cat === 'shapes' ? obj.type : obj.name; }

// 取注册表上的可选方法：某些注册表（如 attributes/decorators）不一定实现 has/all/matching，
// 统一做存在性兜底，缺失时按空语义处理，避免 real.has is not a function。
function optionalFn(real: any, key: string): ((...a: any[]) => any) | undefined {
  return real && typeof real[key] === 'function' ? real[key].bind(real) : undefined;
}
function hasName(real: any, n: string): boolean {
  const fn = optionalFn(real, 'has');
  return fn ? !!fn(n) : false;
}
function allItems(real: any): any[] {
  const fn = optionalFn(real, 'all');
  return fn ? fn() : [];
}

function resolveModule(spec: string, cfgDir: string): string {
  // 相对路径以配置文件目录为基准；包名/绝对路径按 Node 模块解析规则。
  return require.resolve(spec, { paths: [cfgDir, process.cwd()] });
}

export function loadFromConfig(configPath: string, ctx: PluginContext): LoadReport {
  const report: LoadReport = { loaded: [], errors: [] };
  const out = (msg: string) => { report.errors.push(msg); ctx.out(msg); };

  const abs = path.resolve(process.cwd(), configPath);
  const cfgDir = path.dirname(abs);

  let cfg: any;
  if (!fs.existsSync(abs)) { out('error: invalid plugin config'); return report; }
  try { cfg = JSON.parse(fs.readFileSync(abs, 'utf-8')); }
  catch { out('error: invalid plugin config'); return report; }
  if (!cfg || !Array.isArray(cfg.plugins)) { out('error: invalid plugin config'); return report; }

  for (const entry of cfg.plugins) {
    if (!entry || typeof entry.module !== 'string') { out('error: invalid plugin config'); continue; }
    if (entry.enabled === false) continue; // 完全跳过
    const spec: string = entry.module;

    // 失败 1：模块找不到
    let mod: any;
    try { mod = require(resolveModule(spec, cfgDir)); }
    catch { out('error: plugin not found: ' + spec); continue; }

    // 失败 2：没有默认导出（约定 default.activate 或顶层 activate）
    const pkg: PluginModule | undefined =
      (mod && typeof mod.activate === 'function') ? mod
      : (mod && mod.default && typeof mod.default.activate === 'function') ? mod.default
      : undefined;
    if (!pkg) { out('error: plugin has no default export: ' + spec); continue; }

    const manifest = pkg.manifest;
    const name = (manifest && manifest.name) || spec;

    // 暂存代理：activate 内的 register 落到暂存桶，不直接进真实注册表。
    const staged: Record<Cat, any[]> = { shapes: [], commands: [], decorators: [], attributes: [] };
    const stagingCtx: any = Object.assign(Object.create(null), ctx);
    for (const cat of CATS) {
      const real: any = (ctx as any)[cat];
      const matching = optionalFn(real, 'matching');
      stagingCtx[cat] = {
        has: (n: string) => hasName(real, n) || staged[cat].some(o => itemName(cat, o) === n),
        register: (o: any) => { staged[cat].push(o); },
        all: () => allItems(real).concat(staged[cat]),
        matching: matching ? (...a: any[]) => matching(...a) : undefined,
      };
    }

    // 失败 4：activate 抛错 -> 丢弃暂存（回滚）
    try { pkg.activate(stagingCtx, entry.options); }
    catch (e: any) { out('error: plugin failed to activate: ' + name + ' (' + (e && e.message) + ')'); continue; }

    // 失败 3：contributes 声明与实际注册不一致 -> 撤销该插件全部暂存
    const registered: Record<Cat, string[]> = { shapes: [], commands: [], decorators: [], attributes: [] };
    for (const cat of CATS) registered[cat] = staged[cat].map(o => itemName(cat, o));
    const declared: Record<string, string[]> = (manifest && manifest.contributes) || {};
    let mismatch = false;
    for (const cat of CATS) {
      const d = new Set<string>(declared[cat] || []);
      const r = new Set<string>(registered[cat]);
      if (d.size !== r.size || [...d].some(x => !r.has(x)) || [...r].some(x => !d.has(x))) { mismatch = true; break; }
    }
    if (mismatch) {
      out('error: plugin manifest mismatch: ' + name + ' (declared: ' + JSON.stringify(declared) + ', registered: ' + JSON.stringify(registered) + ')');
      continue;
    }

    // 提交前重复注册检测 -> 丢弃暂存（注册表未实现 has 时跳过该类检测，不会崩溃）
    let dup: string | null = null;
    for (const cat of CATS) {
      const real: any = (ctx as any)[cat];
      for (const o of staged[cat]) { const nm = itemName(cat, o); if (hasName(real, nm)) { dup = cat + '/' + nm; break; } }
      if (dup) break;
    }
    if (dup) { out('error: duplicate registration: ' + dup); continue; }

    for (const cat of CATS) { const real: any = (ctx as any)[cat]; for (const o of staged[cat]) real.register(o); }
    report.loaded.push(name);
    ctx.out('loaded plugin ' + name);
  }
  return report;
}
