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
exports.manifest = exports.DirCommand = exports.FileSystemDirectoryReader = void 0;
exports.activate = activate;
const fs = __importStar(require("fs"));
// 适配器：把 Node fs（被适配者）转换成 DirectoryReader（目标接口）。
class FileSystemDirectoryReader {
    readDir(path) {
        const entries = fs.readdirSync(path, { withFileTypes: true });
        return entries.filter(e => e.name !== '.' && e.name !== '..')
            .map(e => ({ name: e.name, isDir: e.isDirectory() }));
    }
}
exports.FileSystemDirectoryReader = FileSystemDirectoryReader;
// 命令：只通过 DirectoryReader 访问目录，便于用测试替身独立测试。
class DirCommand {
    reader;
    name = 'dir';
    constructor(reader) {
        this.reader = reader;
    }
    help() { return 'dir  list current working directory'; }
    affectsDocument() { return false; }
    run(ctx) {
        const dir = process.cwd();
        let items;
        try {
            items = this.reader.readDir(dir);
        }
        catch {
            ctx.out(`error: cannot read directory: ${dir}`);
            return;
        }
        const dirs = items.filter(i => i.isDir).map(i => i.name).sort();
        const files = items.filter(i => !i.isDir).map(i => i.name).sort();
        if (items.length === 0) {
            ctx.out('(empty directory)');
            return;
        }
        for (const d of dirs)
            ctx.out(`[DIR]  ${d}`);
        for (const f of files)
            ctx.out(`[FILE] ${f}`);
    }
}
exports.DirCommand = DirCommand;
function activate(ctx) { ctx.commands.register(new DirCommand(new FileSystemDirectoryReader())); }
exports.manifest = { name: '@svgframe/plugin-cmd-dir', contributes: { commands: ['dir'] } };
exports.default = { manifest: exports.manifest, activate };
