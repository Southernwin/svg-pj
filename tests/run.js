// 插件 + 加载器 + 功能兼容性 自动化测试。
// 运行：先 npm run build，再 node tests/run.js（或 npm run check）
'use strict';
const assert = require('assert');
const fs = require('fs');

const { createContext } = require('../dist/index.js');
const { assembleCodePlugins } = require('../dist/assembly/codeAssembly.js');
const { loadFromConfig } = require('../dist/assembly/PluginLoader.js');
const SvgIO = require('../dist/kernel/host/SvgIO.js');
const { DuplicateRegistrationError } = require('../dist/kernel/registry/Registry.js');
const { Group } = require('../dist/kernel/model/Group.js');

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
function capture(ctx) { const buf = []; ctx.out = (s) => buf.push(String(s)); return buf; }
function deco(ctx, name) { return ctx.decorators.all().find(d => d.name === name); }

console.log('\n[A] 内置能力（Phase1 行为基线）');
test('内置 6 种图形 + 内置命令齐备，且未含插件扩展', () => {
  const ctx = createContext();
  ['rect','circle','ellipse','line','text','polygon'].forEach(t => assert.ok(ctx.shapes.has(t), 'missing shape '+t));
  ['init','read','save','canvas','create','delete','move','scale','set','group','ungroup','addto','front','back','tree','show','undo','redo','help'].forEach(c => assert.ok(ctx.commands.has(c), 'missing cmd '+c));
  assert.ok(!ctx.shapes.has('box') && !ctx.commands.has('stats'), 'plugin must NOT be active by default');
});

console.log('\n[B] 代码装配（--code：assembleCodePlugins 注册全部插件）');
test('assembleCodePlugins 注册 box/stats/dir + 两个装饰器 + box 属性处理器', () => {
  const ctx = createContext();
  assembleCodePlugins(ctx);
  assert.ok(ctx.shapes.has('box'), 'box shape registered');
  assert.ok(ctx.commands.has('stats') && ctx.commands.has('dir'), 'stats & dir registered');
  assert.ok(deco(ctx,'box-type-label') && deco(ctx,'modified-star'), 'decorators registered');
  assert.ok(ctx.attributes.all().some(h => h.name==='box-attributes'), 'box attribute handler registered');
});

console.log('\n[C] 配置加载器（--config：loadFromConfig）');
test('loadFromConfig 按 plugins.config.json 加载 4 个插件且无错误', () => {
  const ctx = createContext();
  const rep = loadFromConfig('plugins.config.json', ctx);
  assert.strictEqual(rep.errors.length, 0, 'errors: ' + rep.errors.join('; '));
  assert.strictEqual(rep.loaded.length, 4, 'loaded ' + rep.loaded.length);
  assert.ok(ctx.shapes.has('box') && ctx.commands.has('stats') && ctx.commands.has('dir'), 'plugins applied');
});

console.log('\n[D] 功能兼容性（重构前后命令行为不变）');
test('create/show/move/scale/set 输出与 Phase1 一致', () => {
  const ctx = createContext();
  run(ctx,'init 400 300');
  run(ctx,'create rect r1 0 0 10 10 red');
  const buf = capture(ctx); run(ctx,'show r1');
  assert.ok(/<rect id="r1"/.test(buf[0]) && /fill="red"/.test(buf[0]), 'svg: '+buf[0]);
  run(ctx,'set r1 fill blue');
  assert.strictEqual(ctx.doc.root.find('r1').attrs.fill, 'blue');
  run(ctx,'scale r1 2');
  assert.strictEqual(ctx.doc.root.find('r1').attrs.width, 20);
  run(ctx,'move r1 5 5');
  assert.strictEqual(ctx.doc.root.find('r1').attrs.x, 5);
});
test('group + tree 显示 g# 分组，undo 可撤销', () => {
  const ctx = createContext();
  // 不跑 init（init 会 lock 关闭撤销，这是 Phase1 既定行为）；默认画布即可建图
  run(ctx,'create rect r1 0 0 5 5'); run(ctx,'create circle c1 9 9 3');
  run(ctx,'group g1 r1 c1');
  assert.ok(ctx.doc.root.find('g1') instanceof Group, 'g1 group exists');
  const buf = capture(ctx); run(ctx,'tree'); assert.ok(/g#g1/.test(buf[0]), 'tree shows g#g1');
  run(ctx,'undo');
  assert.ok(!ctx.doc.root.find('g1') && ctx.doc.root.find('r1'), 'undo removed group');
});
test('save/read 往返一致（serialize 幂等）', () => {
  const ctx = createContext();
  run(ctx,'init 500 400'); run(ctx,'create rect r1 1 2 3 4 green'); run(ctx,'group g1 r1');
  const s1 = SvgIO.serialize(ctx.doc);
  const res = SvgIO.parse(s1, ctx);
  ctx.doc.root = res.root; ctx.doc.canvasW = res.canvasW; ctx.doc.canvasH = res.canvasH;
  const s2 = SvgIO.serialize(ctx.doc);
  assert.strictEqual(s1, s2, 'roundtrip differs:\n'+s1+'\n---\n'+s2);
});

console.log('\n[E] 开闭原则 / 设计模式（插件不改内核即可扩展）');
test('box 插件：create box 生成 -rect/-label 子部件，set fill/label 走属性处理器', () => {
  const ctx = createContext(); assembleCodePlugins(ctx);
  run(ctx,'init'); run(ctx,'create box b1 10 10 100 40 hi');
  const box = ctx.doc.root.find('b1');
  assert.ok(box instanceof Group && box.kind === 'box', 'is box group');
  assert.ok(box.find('b1-rect') && box.find('b1-label'), 'has parts');
  run(ctx,'set b1 fill purple');
  assert.strictEqual(ctx.doc.root.find('b1').find('b1-rect').attrs.fill, 'purple');
  run(ctx,'set b1 label HELLO');
  assert.strictEqual(ctx.doc.root.find('b1').find('b1-label').attrs.text, 'HELLO');
});
test('装饰器：tree 行尾追加 (box)，modified-star 新建即 *、保存后消失', () => {
  const ctx = createContext(); assembleCodePlugins(ctx);
  run(ctx,'init'); run(ctx,'create box b1 0 0 10 10');
  const buf = capture(ctx); run(ctx,'tree');
  assert.ok(/\(box\)/.test(buf[0]), 'box label shown: '+buf[0]);
  assert.ok(/\*/.test(buf[0]), 'star shown before save');
  run(ctx,'save _tmp_test.svg');
  const box = ctx.doc.root.find('b1');
  assert.strictEqual(deco(ctx,'modified-star').label(box), null, 'star gone after save');
  if (fs.existsSync('_tmp_test.svg')) fs.unlinkSync('_tmp_test.svg');
});
test('stats 命令按类型统计，容器单独计数', () => {
  const ctx = createContext(); assembleCodePlugins(ctx);
  run(ctx,'init'); run(ctx,'create rect r1 0 0 5 5'); run(ctx,'create rect r2 0 0 5 5'); run(ctx,'create circle c1 0 0 3');
  run(ctx,'group g1 r1 r2');
  const buf = capture(ctx); run(ctx,'stats');
  assert.ok(/rect: 2/.test(buf[0]) && /circle: 1/.test(buf[0]) && /containers 1/.test(buf[0]), buf[0]);
});
test('dir 插件命令已注册且可运行不抛异常', () => {
  const ctx = createContext(); assembleCodePlugins(ctx);
  const buf = capture(ctx); run(ctx,'dir');
  assert.ok(buf.length >= 0, 'dir ran');
});

console.log('\n[F] 注册表健壮性');
test('重复注册抛 DuplicateRegistrationError', () => {
  const ctx = createContext();
  assert.throws(() => {
    ctx.shapes.register({ type:'rect', create:(id)=>ctx.shapes.get('rect').create(id,[]) });
  }, DuplicateRegistrationError, 'should throw on dup shape');
});

console.log('\n==================================');
console.log(`RESULT: ${passed} passed, ${failed} failed`);
console.log('==================================');
process.exit(failed === 0 ? 0 : 1);
