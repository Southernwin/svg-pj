const vscode = require('vscode');

// ========== 解析 SVG，构建大纲树 ==========
function parseSvg(text) {
  const root = { name: 'svg', children: [], line: 0 };
  const stack = [root];
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)((?:[^>"']|"[^"]*"|'[^']*')*?)(\/?)>/g;
  let m;
  while ((m = tagRe.exec(text))) {
    const line = text.slice(0, m.index).split('\n').length - 1;
    const closing = m[1] === '/';
    const tag = m[2];
    const selfClose = m[4] === '/';
    if (closing) { if (stack.length > 1) stack.pop(); }
    else if (selfClose) { stack[stack.length - 1].children.push(mk(tag, m[3], line)); }
    else { const node = mk(tag, m[3], line); stack[stack.length - 1].children.push(node); stack.push(node); }
  }
  return root;
}

function mk(tag, raw, line) {
  const idm = /id\s*=\s*"([^"]*)"/.exec(raw);
  return { name: tag + (idm ? '#' + idm[1] : ''), children: [], line };
}

// ========== 大纲树提供器 ==========
class OutlineProvider {
  constructor() {
    this._root = { name: '(no svg)', children: [], line: 0 };
    this._on = new vscode.EventEmitter();
  }
  get onDidChangeTreeData() { return this._on.event; }
  refresh(text) {
    this._root = text ? parseSvg(text) : { name: '(no svg)', children: [], line: 0 };
    this._on.fire();
  }
  getTreeItem(el) {
    const t = new vscode.TreeItem(el.name);
    t.collapsibleState = el.children.length
      ? vscode.TreeItemCollapsibleState.Collapsed
      : vscode.TreeItemCollapsibleState.None;
    t.command = el.line !== undefined ? {
      command: 'svgOutline.gotoLine',
      title: '跳转到该行',
      arguments: [el.line]
    } : undefined;
    return t;
  }
  getChildren(el) {
    return el ? el.children : (this._root.children.length ? this._root.children : []);
  }
}

// ========== 文件角标提供器（A.1） ==========
class SvgFileDecorationProvider {
  provideFileDecoration(uri) {
    const name = (uri.fsPath || '').toLowerCase();
    if (name.endsWith('.svg')) {
      return { badge: '[]', tooltip: 'SVG 文件' };
    }
    return undefined;
  }
}

// ========== 标记装饰 ==========
let markDeco, marked = new Set();

function activeSvg() {
  const ed = vscode.window.activeTextEditor;
  if (!ed) return null;
  const name = (ed.document.fileName || '').toLowerCase();
  return name.endsWith('.svg') || ed.document.languageId === 'xml'
    ? ed : null;
}

function renderMarks() {
  const ed = activeSvg();
  if (!ed) return;
  const ranges = [];
  for (const ln of marked) {
    if (ln < ed.document.lineCount) ranges.push(ed.document.lineAt(ln).range);
  }
  ed.setDecorations(markDeco, ranges);
}

function toggleMark() {
  const ed = activeSvg();
  if (!ed) {
    vscode.window.showWarningMessage('请先打开一个 .svg 文件');
    return;
  }
  const ln = ed.selection.active.line;
  if (marked.has(ln)) { marked.delete(ln); } else { marked.add(ln); }
  renderMarks();
  vscode.window.showInformationMessage(
    '已标记/取消第 ' + (ln + 1) + ' 行节点（当前标记 ' + marked.size + ' 个）'
  );
}

function gotoLine(line) {
  const ed = vscode.window.activeTextEditor;
  if (ed) {
    const pos = new vscode.Position(line, 0);
    ed.selection = new vscode.Selection(pos, pos);
    ed.revealRange(new vscode.Range(pos, pos), vscode.TextEditorRevealType.InCenter);
  }
}

// ========== 激活 ==========
function activate(context) {
  // 标记装饰类型
  markDeco = vscode.window.createTextEditorDecorationType({
    overviewRulerColor: '#f5a623',
    overviewRulerLane: vscode.OverviewRulerLane.Right,
    backgroundColor: 'rgba(245,166,35,0.15)'
  });

  // 大纲提供器
  const outlineProvider = new OutlineProvider();
  vscode.window.registerTreeDataProvider('svgOutlineView', outlineProvider);

  // 文件角标提供器（A.1）
  const decoProvider = new SvgFileDecorationProvider();
  vscode.window.registerFileDecorationProvider(decoProvider);

  function updateFromActive() {
    const ed = activeSvg();
    outlineProvider.refresh(ed ? ed.document.getText() : '');
    marked = new Set();
    renderMarks();
  }

  context.subscriptions.push(
    vscode.commands.registerCommand('svgOutline.refresh', updateFromActive),
    vscode.commands.registerCommand('svgOutline.toggleMark', toggleMark),
    vscode.commands.registerCommand('svgOutline.gotoLine', gotoLine),
    vscode.window.onDidChangeActiveTextEditor(updateFromActive),
    vscode.workspace.onDidChangeTextDocument(() => {
      const ed = activeSvg();
      if (ed) outlineProvider.refresh(ed.document.getText());
    }),
    markDeco
  );
  updateFromActive();
}

function deactivate() {}
module.exports = { activate, deactivate };