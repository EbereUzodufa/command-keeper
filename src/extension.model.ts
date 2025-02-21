export enum CmdKeeperCommand {
  SAVE = "commandKeeper.cmd.save",
  UPDATE = "commandKeeper.cmd.update",
  GET = "commandKeeper.cmd.get",
  DELETE = "commandKeeper.cmd.delete",
  RUN = "commandKeeper.cmd.run",
  ERROR = "commandKeeper.cmd.error",
  EDIT = "commandKeeper.cmd.edit",
  LOAD_COMMANDS = "commandKeeper.cmd.loadCommands",
  DISPLAY_COMMANDS = "commandKeeper.cmd.displayCommands",
  OPEN_EDITOR_ACTION = "commandKeeper.cmd.openEditor",
  IMPORT_COMMAND = "commandKeeper.cmd.import",
  EXPORT_COMMAND = "commandKeeper.cmd.export",

  // Commands registered in context
  OPEN_EDITOR = "commandKeeper.openEditor",
  OPEN_EDIT_EDITOR = "commandKeeper.openEditor.edit",
  SAVE_CMD = "commandKeeper.saveCommands",
  RUN_CMD = "commandKeeper.runCommands",
  LIST_CMD = "commandKeeper.listCommands",
  TOGGLE_SIDEBAR_CMD = "commandKeeper.toggleSidebar",
  UPDATE_WEB_VIEW = "commandKeeper.updateWebView",
}

export enum CmdKeeperUpdateWebviewType {
  RELOAD = "reload",
}

export type CmdKeeperCommandKey = string;
export type CmdKeeperCommandValue = {
  id: string;
  title: string;
  command: string;
  createdAt: string;
  updatedAt?: string;
};

export type CmdKeeperCommandKeyValue = Record<
  CmdKeeperCommandKey,
  CmdKeeperCommandValue
>;

export const CMD_KEEPER_CONFIG_KEY = "commandKeeper.commands";
export const CMD_KEEPER_DELIMITER = "~~~";

export interface CmdKeeperExtensionMessage {
  command: CmdKeeperCommand;
  title: string;
  error?: string;
  commands: string[];
  payload: CmdKeeperCommandValue;
}

export interface IExportImportFormat {
  data: IExportImportItemFormat[];
}

export interface IExportImportItemFormat {
  id: string;
  title: string;
  command: string[];
  createdAt: string;
}
