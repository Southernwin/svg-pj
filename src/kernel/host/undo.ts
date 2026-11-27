// 内部事务命令接口：所有会改变文档的操作都以 Command 形式进入 undo 栈。
export interface Command {
  execute(): void;
  undo(): void;
}
