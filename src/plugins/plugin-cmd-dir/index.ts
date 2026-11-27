import { Command } from '../../kernel/registry/extensionPoints';
import { PluginContext } from '../../kernel/host/PluginContext';
import * as fs from 'fs';

// —— 适配器模式 ——
// 目标接口(端口)：dir 命令依赖的稳定抽象，与真实文件系统解耦。
export interface DirectoryReader {
  // 返回给定目录的直接子项；读取失败抛异常。包含隐藏项，不含 . 与 ..
  readDir(path: string): { name: string; isDir: boolean }[];
}

// 适配器：把 Node fs（被适配者）转换成 DirectoryReader（目标接口）。
export class FileSystemDirectoryReader implements DirectoryReader {
  readDir(path: string): { name: string; isDir: boolean }[] {
    const entries = fs.readdirSync(path, { withFileTypes: true });
    return entries.filter(e => e.name !== '.' && e.name !== '..')
      .map(e => ({ name: e.name, isDir: e.isDirectory() }));
  }
}

// 命令：只通过 DirectoryReader 访问目录，便于用测试替身独立测试。
export class DirCommand implements Command {
  readonly name = 'dir';
  constructor(private reader: DirectoryReader) {}
  help() { return 'dir  list current working directory'; }
  affectsDocument() { return false; }
  run(ctx: PluginContext) {
    const dir = process.cwd();
    let items: { name: string; isDir: boolean }[];
    try {
      items = this.reader.readDir(dir);
    } catch {
      ctx.out(`error: cannot read directory: ${dir}`);
      return;
    }
    const dirs = items.filter(i => i.isDir).map(i => i.name).sort();
    const files = items.filter(i => !i.isDir).map(i => i.name).sort();
    if (items.length === 0) { ctx.out('(empty directory)'); return; }
    for (const d of dirs) ctx.out(`[DIR]  ${d}`);
    for (const f of files) ctx.out(`[FILE] ${f}`);
  }
}
export function activate(ctx: PluginContext): void { ctx.commands.register(new DirCommand(new FileSystemDirectoryReader())); }
export const manifest = { name: '@svgframe/plugin-cmd-dir', contributes: { commands: ['dir'] } };

export default { manifest, activate };
