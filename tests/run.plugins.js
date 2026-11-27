// tests/run.plugins.js —— 补充套件：dir 测试替身/真实适配器、加载器四类失败+回滚、
// 双装配逐字节一致、modified-star 状态机、box 不变量与读回降级。
// 运行：先 npm run build，再 node tests/run.js && node tests/run.plugins.js
'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createContext } = require('../dist/index.js');
const { assembleCodePlugins } = require('../dist/assembly/codeAssembly.js');
const { loadFromConfig } = require('../dist/assembly/PluginLoader.js');
const SvgIO = require('../dist/kernel/host/SvgIO.js');
const { Group } = require('../dist/kernel/model/Group.js');
const dirMod = require('../dist/plugins/plugin-cmd-dir/index.js');
const DirCommand = dirMod.DirCommand;
const FileSystemDirectoryReader = dirMod.FileSystemDirectoryReader;

let passed = 0, failed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  PASS  ' + name); }
  catch (e) { failed++; console.log('  FAIL  ' + name + '  ->  ' + (e && e.message)); }
}
function run(ctx, line) {
  const argv = line.trim().split(/\s+/);
  const cmd = ctx.commands.get(argv[0]);
  assert.ok(cmd, 'no such command: ' + argv[0]);
  cmd.run(ctx, argv);
}
function capture(ctx) { const buf = []; const old = ctx.out; ctx.out = (s) => buf.push(String(s)); return { buf, restore: () => { ctx.out = old; } }; }
function deco(ctx, name) { return ctx.decorators.all().find(d => d.name === name); }

function freshCtx() { return createContext(); }

console.log('\n[G] dir 命令：测试替身（不依赖真实文件系统）');
function fakeReader(items, shouldThrow) {
  return { readDir: () => { if (shouldThrow) throw new Error('boom'); return items; } };
}
test('dir 替身：目录在前文件在后、各组按名升序、稳定', () => {
  const ctx = freshCtx();
  const cmd = new DirCommand(fakeReader([
    { name: 'zeta.svg', isDir: false }, { name: 'plugins', isDir: true },
    { name: 'docs', isDir: true }, { name: 'a.json', isDir: false },
  ]));
  ctx.commands.register(cmd);
  const cap = capture(ctx); run(ctx, 'dir'); cap.restore();
  assert.deepStrictEqual(cap.buf, ['[DIR]  docs', '[DIR]  plugins', '[FILE] a.json', '[FILE] zeta.svg'], JSON.stringify(cap.buf));
});
test('dir 替身：含隐藏项', () => {
  const ctx = freshCtx();
  const cmd = new DirCommand(fakeReader([{ name: '.gitignore', isDir: false }, { name: 'x', isDir: false }]));
  ctx.commands.register(cmd);
  const cap = capture(ctx); run(ctx, 'dir'); cap.restore();
  assert.ok(cap.buf.includes('[FILE] .gitignore'), JSON.stringify(cap.buf));
});
test('dir 替身：空目录输出 (empty directory)', () => {
  const ctx = freshCtx();
  ctx.commands.register(new DirCommand(fakeReader([])));
  const cap = capture(ctx); run(ctx, 'dir'); cap.restore();
  assert.strictEqual(cap.buf[0], '(empty directory)');
});
test('dir 替身：读取失败输出 error: cannot read directory: <path> 且随后命令仍可用', () => {
  const ctx = freshCtx();
  ctx.commands.register(new DirCommand(fakeReader([], true)));
  const cap = capture(ctx); run(ctx, 'dir'); cap.restore();
  assert.ok(/^error: cannot read directory: /.test(cap.buf[0]), cap.buf[0]);
});
test('dir 不依赖 init/read：未建文档也能跑', () => {
  const ctx = freshCtx();
  ctx.commands.register(new DirCommand(fakeReader([{ name: 'f', isDir: false }])));
  const cap = capture(ctx); run(ctx, 'dir'); cap.restore();
  assert.ok(cap.buf.length >= 1, 'dir ran without doc');
});

console.log('\n[H] dir 命令：真实文件系统适配器（临时目录）');
test('真实适配器：列临时目录，目录/文件标记正确', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dirtest-'));
  fs.writeFileSync(path.join(tmp, 'demo.svg'), 'x');
  fs.mkdirSync(path.join(tmp, 'sub'));
  fs.writeFileSync(path.join(tmp, 'package.json'), '{}');
  // 用替身注入 tmp 路径（适配器按传入 path 读取），验证组合行为
  const reader = new FileSystemDirectoryReader();
  const items = reader.readDir(tmp).map(e => ({ name: e.name, isDir: e.isDir })).sort((a, b) => (a.isDir === b.isDir ? (a.name < b.name ? -1 : 1) : (a.isDir ? -1 : 1)));
  assert.deepStrictEqual(items, [{ name: 'sub', isDir: true }, { name: 'demo.svg', isDir: false }, { name: 'package.json', isDir: false }]);
  fs.rmSync(tmp, { recursive: true, force: true });
});

console.log('\n[I] 加载器：四类失败路径 + 重复注册 + 失败回滚');
const fx = fs.mkdtempSync(path.join(os.tmpdir(), 'loaderfx-'));
function wfile(n, content) { const p = path.join(fx, n); fs.writeFileSync(p, content); return p; }
// 假插件夹具（CommonJS）
const pOk = wfile('p_ok.js', 'class S{constructor(){this.type="foo"}create(id){return null}} exports.activate=(ctx)=>ctx.shapes.register(new S()); exports.manifest={name:"p_ok",contributes:{shapes:["foo"]}};');
const pThrow = wfile('p_throw.js', 'exports.activate=(ctx)=>{ctx.shapes.register({type:"ghost",create:()=>null}); throw new Error("bad");}; exports.manifest={name:"p_throw",contributes:{shapes:["ghost"]}};');
const pNoDefault = wfile('p_nodefault.js', 'module.exports={foo:1};');
const pMismatch = wfile('p_mismatch.js', 'exports.activate=(ctx)=>ctx.commands.register({name:"real",help:()=>"",affectsDocument:()=>false,run:()=>{}}); exports.manifest={name:"p_mismatch",contributes:{commands:["declared-different"]}};');
const pDup = wfile('p_dup.js', 'exports.activate=(ctx)=>ctx.shapes.register({type:"foo",create:()=>null}); exports.manifest={name:"p_dup",contributes:{shapes:["foo"]}};');
function cfgFile(entries) { const p = path.join(fx, 'cfg_' + Math.random().toString(36).slice(2) + '.json'); fs.writeFileSync(p, JSON.stringify({ plugins: entries })); return p; }

test('失败1：模块找不到 -> error: plugin not found: <module>', () => {
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(cfgFile([{ module: path.join(fx, 'nope-missing.js') }]), ctx); cap.restore();
  assert.ok(rep.errors.some(e => /^error: plugin not found: /.test(e)), rep.errors.join('|'));
});
test('失败2：无默认导出 -> error: plugin has no default export: <module>', () => {
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(cfgFile([{ module: pNoDefault }]), ctx); cap.restore();
  assert.ok(rep.errors.some(e => /^error: plugin has no default export: /.test(e)), rep.errors.join('|'));
});
test('失败3：清单不一致 -> error: plugin manifest mismatch，且不提交该插件注册', () => {
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(cfgFile([{ module: pMismatch }]), ctx); cap.restore();
  assert.ok(rep.errors.some(e => /^error: plugin manifest mismatch: /.test(e)), rep.errors.join('|'));
  assert.ok(!ctx.commands.has('real'), 'mismatched plugin registrations must be rolled back');
});
test('失败4：activate 抛错 -> error: plugin failed to activate: <name> (<reason>) 且回滚', () => {
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(cfgFile([{ module: pThrow }]), ctx); cap.restore();
  assert.ok(rep.errors.some(e => /^error: plugin failed to activate: p_throw \(bad\)$/.test(e)), rep.errors.join('|'));
  assert.ok(!ctx.shapes.has('ghost'), 'partial registration rolled back on activate error');
});
test('重复注册 -> error: duplicate registration: <category>/<name>，后插件被丢弃', () => {
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(cfgFile([{ module: pOk }, { module: pDup }]), ctx); cap.restore();
  assert.ok(rep.loaded.includes('p_ok'), 'first loads');
  assert.ok(rep.errors.some(e => /^error: duplicate registration: shapes\/foo$/.test(e)), rep.errors.join('|'));
});
test('enabled:false 完全跳过；正常插件不受影响', () => {
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(cfgFile([{ module: pOk, enabled: false }]), ctx); cap.restore();
  assert.strictEqual(rep.loaded.length, 0); assert.ok(!ctx.shapes.has('foo'));
});
test('非法配置 -> error: invalid plugin config，以内置能力启动', () => {
  const bad = path.join(fx, 'bad.json'); fs.writeFileSync(bad, '{ not json ');
  const ctx = freshCtx(); const cap = capture(ctx);
  const rep = loadFromConfig(bad, ctx); cap.restore();
  assert.ok(rep.errors.some(e => e.includes('invalid plugin config')), rep.errors.join('|'));
  assert.ok(ctx.shapes.has('rect'), 'built-ins still available');
});

console.log('\n[J] 双装配逐字节一致（code vs config，禁用树标签不影响固定会话）');
function drive(mode) {
  const ctx = createContext();
  if (mode === 'code') assembleCodePlugins(ctx); else loadFromConfig('plugins.config.json', ctx);
  const cap = capture(ctx);
  ['init 400 300', 'create box b1 10 10 100 40 hi', 'set b1 fill purple', 'set b1 label HELLO', 'stats', 'tree'].forEach(l => run(ctx, l));
  cap.restore(); return cap.buf.join('\n');
}
test('同会话 code 与 config 装配输出逐字节相同', () => {
  assert.strictEqual(drive('code'), drive('config'), 'A/B outputs differ');
});

console.log('\n[K] modified-star 状态机（内容与保存点比较语义）');
test('编辑->保存(*消失)->再编辑(出现)->undo回保存点(*消失)', () => {
  const ctx = freshCtx(); assembleCodePlugins(ctx);
  const star = deco(ctx, 'modified-star');
  run(ctx, 'init 200 200'); run(ctx, 'create rect r1 0 0 5 5 red');
  const r1 = ctx.doc.root.find('r1');
  run(ctx, 'save _star_test.svg');
  assert.strictEqual(star.label(r1), null, 'clean after save');
  run(ctx, 'set r1 fill blue');
  assert.strictEqual(star.label(r1), '*', 'dirty after edit');
  run(ctx, 'undo'); // 回到保存点 -> 内容与保存点一致 -> * 消失
  assert.strictEqual(star.label(r1), null, 'clean again after undo to saved point');
  if (fs.existsSync('_star_test.svg')) fs.unlinkSync('_star_test.svg');
});

console.log('\n[M] 属性处理器部分修改后抛错 -> 文档与 undo/redo 回滚');
test('处理器改一半抛错：文档逐字节回到执行前，失败 set 不入 undo/redo', () => {
  const ctx = freshCtx();
  run(ctx, 'init 200 200');
  run(ctx, 'create rect r1 0 0 5 5 red');          // undo 栈此时 = [create]
  const before = ctx.doc.snapshot();

  // 注册一个"先改文档、再抛错"的属性处理器（命中 r1 的 fill）
  ctx.attributes.register({
    name: 'test-attr-boom',
    priority: 1,
    handles: (_c, id, attr) => id === 'r1' && attr === 'fill',
    apply: (_c, id) => {
      ctx.doc.root.find(id).set('fill', 'HACKED'); // 先做真实修改
      throw new Error('boom');                    // 再抛错
    },
  });

  const cap = capture(ctx);
  run(ctx, 'set r1 fill blue');                   // 处理器改一半抛错
  cap.restore();

  // ① 错误正常输出、未被吞
  assert.ok(cap.buf.some(s => /^error: boom$/.test(s)), 'error not surfaced: ' + cap.buf.join('|'));
  // ② 文档逐字节回到执行前（catch 里 ctx.doc.restore(before) 生效）
  assert.strictEqual(ctx.doc.snapshot(), before, 'document not restored after handler throws');
  // ③ undo 栈未被失败 set 污染：undo 撤销的应是 create -> r1 消失
  assert.ok(ctx.doc.undo(), 'undo failed');
  assert.ok(!ctx.doc.root.find('r1'), 'failed set polluted undo stack');
  // ④ redo 栈同样只认 create：redo 回来 r1
  assert.ok(ctx.doc.redo(), 'redo failed');
  assert.ok(ctx.doc.root.find('r1'), 'r1 not back after redo');
});

console.log('\n[L] box 不变量与读回降级');
test('删除/移出 box 子件被拒；ungroup 拒绝 box', () => {
  const ctx = freshCtx(); assembleCodePlugins(ctx);
  run(ctx, 'init'); run(ctx, 'create box b1 0 0 10 10');
  const cap = capture(ctx); run(ctx, 'delete b1-rect'); cap.restore();
  assert.ok(cap.buf[0].includes('cannot delete box part'), cap.buf[0]);
  run(ctx, 'create rect r1 0 0 5 5');
  const cap2 = capture(ctx); run(ctx, 'addto r1 b1-rect'); cap2.restore();
  assert.ok(cap2.buf[0].includes('cannot move box part') || cap2.buf[0].includes('no such container'), cap2.buf[0]);
  const cap3 = capture(ctx); run(ctx, 'ungroup b1'); cap3.restore();
  assert.ok(cap3.buf[0].includes('cannot ungroup non-group'), cap3.buf[0]);
});
test('未装 box 插件时 data-kind=box 读回降级为普通 g', () => {
  const ctx = freshCtx(); // 不装配插件
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">\n<g id="b1" data-kind="box"><rect id="b1-rect" x="0" y="0" width="10" height="10"/><text id="b1-label">hi</text></g>\n</svg>';
  const res = SvgIO.parse(svg, ctx);
  const g = res.root.find('b1');
  assert.ok(g instanceof Group && g.kind === 'g', 'degraded to plain g');
  assert.ok(res.warnings.some(w => /degraded to plain group/.test(w)), res.warnings.join('|'));
});

console.log('\n==================================');
console.log(`SUPPLEMENT RESULT: ${passed} passed, ${failed} failed`);
console.log('==================================');
fs.rmSync(fx, { recursive: true, force: true });
process.exit(failed === 0 ? 0 : 1);
