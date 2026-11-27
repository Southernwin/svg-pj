import * as readline from 'readline';
import { PluginContext } from '../host/PluginContext';

export function startRepl(ctx: PluginContext) {
  const isTTY = !!process.stdin.isTTY;
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: isTTY });
  const prompt = () => { if (isTTY) rl.setPrompt('> '); rl.prompt(); };

  ctx.out('svg-pj ready. Type "help" for commands, "exit" to quit.');
  prompt();

  rl.on('line', (line: string) => {
    const t = line.trim();
    if (!t) { prompt(); return; }
    const argv = t.split(/\s+/);
    const name = argv[0];
    if (name === 'exit' || name === 'quit') { rl.close(); return; }
    const cmd = ctx.commands.get(name);
    if (!cmd) { ctx.out(`unknown command: ${name} (try "help")`); prompt(); return; }
    try {
      cmd.run(ctx, argv);
    } catch (e: any) {
      ctx.out(`error: ${e.message}`);
    }
    prompt();
  });

  rl.on('SIGINT', () => { rl.close(); });
  rl.on('close', () => { process.exit(0); });
}
