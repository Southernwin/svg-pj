// 组合根：方式 A 在此显式实例化并激活插件。新增插件只需修改此文件并重新构建。
import { PluginContext } from '../kernel/host/PluginContext';
import * as boxPlugin from '../plugins/plugin-shape-box';
import * as starPlugin from '../plugins/plugin-tree-star';
import * as statsPlugin from '../plugins/plugin-cmd-stats';
import * as dirPlugin from '../plugins/plugin-cmd-dir';

export function assembleCodePlugins(ctx: PluginContext): void {
  boxPlugin.activate(ctx);
  starPlugin.activate(ctx);
  statsPlugin.activate(ctx);
  dirPlugin.activate(ctx);
}
