// The module 'vscode' contains the VS Code extensibility API
// Import the module and reference it with the alias vscode in your code below
import * as vscode from "vscode";

import {
  CMD_KEEPER_CONFIG_KEY,
  CMD_KEEPER_DELIMITER,
  CmdKeeperCommand,
  CmdKeeperCommandKeyValue,
  CmdKeeperCommandValue,
  CmdKeeperExtensionMessage,
  CmdKeeperUpdateWebviewType,
  IExportImportFormat,
  IExportImportItemFormat,
} from "./extension.model";

// This method is called when your extension is activated
// Your extension is activated the very first time the command is executed
export function activate(context: vscode.ExtensionContext) {
  // Helper function to save commands
  const saveCommand = (commands: CmdKeeperCommandKeyValue) => {
    executeSavedCommand(commands);
  };

  // Command: Add a new alias
  const saveCommands = vscode.commands.registerCommand(
    CmdKeeperCommand.SAVE_CMD,
    async () => {
      const aliasName = await vscode.window.showInputBox({
        prompt: "Enter command name",
      });
      if (!aliasName) {
        vscode.window.showErrorMessage("Alias name is required.");
        return;
      }

      const command = await vscode.window.showInputBox({
        prompt: "Enter the terminal command to store",
      });
      if (!command) {
        vscode.window.showErrorMessage("Command is required.");
        return;
      }

      const commands: CmdKeeperCommandKeyValue = getStoredCommands();
      const commandValue: CmdKeeperCommandValue = createNewCommand({
        title: aliasName,
        command,
      });

      commands[commandValue.id] = commandValue;
      saveCommand(commands);

      vscode.window.showInformationMessage(`Alias "${aliasName}" saved.`);
    }
  );

  // Command: Run an alias
  const runCommands = vscode.commands.registerCommand(
    CmdKeeperCommand.RUN_CMD,
    async () => {
      executeCommand();
    }
  );

  // Command: List all aliases
  const listCommands = vscode.commands.registerCommand(
    CmdKeeperCommand.LIST_CMD,
    async () => {
      const commands: CmdKeeperCommandKeyValue = getStoredCommands();

      if (Object.keys(commands).length === 0) {
        vscode.window.showInformationMessage("No aliases saved.");
        return;
      }

      const aliasList = Object.entries(commands)
        .map(([, cmd]) => `${cmd.title}`)
        .join("\n");
      vscode.window.showInformationMessage(`Saved Aliases:\n${aliasList}`);
    }
  );

  // Open Webview UI for adding commands
  const openCommandEditor = vscode.commands.registerCommand(
    CmdKeeperCommand.OPEN_EDITOR,
    async () => {
      const panel = vscode.window.createWebviewPanel(
        "commandKeeper",
        "Command Keeper",
        vscode.ViewColumn.One,
        { enableScripts: true }
      );

      panel.webview.html = getAddCommandWebviewContent({
        webview: panel.webview,
        extensionUri: context.extensionUri,
      });

      // // Handle messages from the Webview
      panel.webview.onDidReceiveMessage(
        async (message: CmdKeeperExtensionMessage) => {
          if (message.command === CmdKeeperCommand.ERROR && message.error) {
            vscode.window.showErrorMessage(message.error);
            return;
          }

          if (message.command === CmdKeeperCommand.SAVE) {
            const commands: CmdKeeperCommandKeyValue = getStoredCommands();
            const titleExists = !!commands[message.title];

            if (titleExists) {
              const userChoice = await vscode.window.showWarningMessage(
                `The title "${message.title}" already exists. Do still want to create a record with similar name?`,
                { modal: false },
                "Yes",
                "No"
              );

              if (userChoice !== "Yes") {
                return;
              }
            }
            const commandValue: CmdKeeperCommandValue = createNewCommand({
              title: message.title,
              command: message.commands.join(CMD_KEEPER_DELIMITER),
            });

            commands[commandValue.id] = commandValue;
            saveCommand(commands);
            vscode.window.showInformationMessage(
              `Command Saved: ${message.title}`
            );

            reloadCommandData(panel.webview);
            panel.dispose();
          }
        }
      );
    }
  );

  // Open Webview UI for adding commands
  const openEditCommandEditor = vscode.commands.registerCommand(
    CmdKeeperCommand.OPEN_EDIT_EDITOR,
    async (command: CmdKeeperCommandValue) => {
      if (!command) {
        return;
      }

      const panel = vscode.window.createWebviewPanel(
        "commandKeeper",
        "Command Keeper",
        vscode.ViewColumn.One,
        { enableScripts: true }
      );

      // panel.webview.

      panel.webview.html = getEditCommandWebviewContent({
        webview: panel.webview,
        extensionUri: context.extensionUri,
        command: command,
      });

      // // Handle messages from the Webview
      panel.webview.onDidReceiveMessage(
        async (message: CmdKeeperExtensionMessage) => {
          if (message.command === CmdKeeperCommand.ERROR && message.error) {
            vscode.window.showErrorMessage(message.error);
            return;
          }

          if (message.command === CmdKeeperCommand.UPDATE) {
            const commands: CmdKeeperCommandKeyValue = getStoredCommands();
            const titleExists = getCommandsByAlias(message.title)?.length > 1;

            const selectedCommand = getCommandByID(message.payload.id);

            if (!selectedCommand) {
              vscode.window.showErrorMessage("No command found for the alias.");
              return;
            }

            if (titleExists) {
              const userChoice = await vscode.window.showWarningMessage(
                `The title "${message.title}" already exists. Do still want to update this record with this name?`,
                { modal: false },
                "Yes",
                "No"
              );

              if (userChoice !== "Yes") {
                return;
              }
            }
            const commandValue: CmdKeeperCommandValue = {
              id: message.payload.id,
              title: message.title,
              command: message.commands.join(CMD_KEEPER_DELIMITER),
              createdAt: selectedCommand.createdAt,
              updatedAt: new Date().toISOString(),
            };

            commands[commandValue.id] = commandValue;

            saveCommand(commands);

            vscode.window.showInformationMessage(
              `Command Updated: ${message.title}`
            );

            reloadCommandData(panel.webview);
            panel.dispose();
          }
        }
      );
    }
  );

  const sidebarProvider = new CommandKeeperSidebarProvider(
    context.extensionUri
  );

  context.subscriptions.push(
    vscode.window.registerWebviewViewProvider(
      CommandKeeperSidebarProvider.viewType,
      sidebarProvider
    )
  );

  context.subscriptions.push(
    vscode.commands.registerCommand(CmdKeeperCommand.TOGGLE_SIDEBAR_CMD, () => {
      vscode.commands.executeCommand(
        "workbench.view.extension.commandKeeperSidebar"
      );
    })
  );

  vscode.commands.registerCommand(
    CmdKeeperCommand.UPDATE_WEB_VIEW,
    (command) => {
      sidebarProvider.updateSidebarCommands(command);
    }
  );

  // Register all commands
  context.subscriptions.push(
    saveCommands,
    runCommands,
    listCommands,
    openCommandEditor,
    openEditCommandEditor
  );
}

// This method is called when your extension is deactivated
export function deactivate() {}

function getNonce() {
  let text = "";
  const possible =
    "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  for (let i = 0; i < 32; i++) {
    text += possible.charAt(Math.floor(Math.random() * possible.length));
  }
  return text;
}

function escapeHtmlAttribute(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

class CommandKeeperSidebarProvider implements vscode.WebviewViewProvider {
  public static readonly viewType = "commandKeeperView";
  constructor(private readonly extensionUri: vscode.Uri) {}
  private _view?: vscode.WebviewView;

  resolveWebviewView(
    webviewView: vscode.WebviewView,
    context: vscode.WebviewViewResolveContext,
    _token: vscode.CancellationToken
  ) {
    this._view = webviewView;

    webviewView.webview.options = {
      enableScripts: true,
      localResourceRoots: [this.extensionUri],
    };
    webviewView.webview.html = this.getWebviewContent(webviewView.webview);

    webviewView.webview.onDidReceiveMessage(
      async (message: CmdKeeperExtensionMessage) => {
        if (message.command === CmdKeeperCommand.LOAD_COMMANDS) {
          const savedCommandList: CmdKeeperCommandValue[] =
            getStoredStoredCommands();
          webviewView.webview.postMessage({
            command: CmdKeeperCommand.DISPLAY_COMMANDS,
            commands: savedCommandList,
          });

          // vscode.window
        }

        if (message.command === CmdKeeperCommand.OPEN_EDITOR_ACTION) {
          vscode.commands.executeCommand(CmdKeeperCommand.OPEN_EDITOR);
        }

        if (message.command === CmdKeeperCommand.EDIT) {
          vscode.commands.executeCommand(
            CmdKeeperCommand.OPEN_EDIT_EDITOR,
            message.payload
          );
        }

        if (message.command === CmdKeeperCommand.RUN) {
          const terminal = vscode.window.createTerminal("Command Keeper");
          message.payload.command
            .split(CMD_KEEPER_DELIMITER)
            .forEach((cmd: string) => terminal.sendText(cmd));
          terminal.show();

          // const selectedScript = message.payload.command
          //   .split(CMD_KEEPER_DELIMITER)
          //   .join(" && ");

          // const task = new vscode.Task(
          //   { type: "shell", script: selectedScript },
          //   vscode.TaskScope.Workspace,
          //   selectedScript,
          //   "shell",
          //   new vscode.ShellExecution(`${selectedScript}`)
          // );

          // await vscode.tasks.executeTask(task);
        }

        if (message.command === CmdKeeperCommand.DELETE) {
          const commands: CmdKeeperCommandKeyValue = getStoredCommands();
          const titleExists = !!commands[message.payload.id];

          if (titleExists) {
            const userChoice = await vscode.window.showWarningMessage(
              `Are you sure you want to delete command?`,
              { modal: true },
              "Yes",
              "No"
            );

            if (userChoice !== "Yes") {
              return;
            }
          }

          const newCommands = Object.keys(commands)
            .filter((key) => key !== message.payload.id)
            .reduce(
              (obj, key) => ({
                ...obj,
                [key]: commands[key],
              }),
              {}
            );

          updateGlobalCommand(newCommands).then(() => {
            vscode.window.showInformationMessage(`Command Deleted`);
          });

          reloadCommandData(webviewView.webview);
        }

        if (message.command === CmdKeeperCommand.IMPORT_COMMAND) {
          const uri = await vscode.window.showOpenDialog({
            filters: { "JSON Files": ["json"] },
            canSelectMany: false,
            openLabel: "Import Commands",
          });

          if (!uri || uri.length === 0) {
            vscode.window.showErrorMessage("No file selected.");
            return;
          }

          try {
            const fileContent = await vscode.workspace.fs.readFile(uri[0]);
            const commands: IExportImportFormat = JSON.parse(
              fileContent.toString()
            );

            if (
              typeof commands !== "object" ||
              Array.isArray(commands) ||
              !commands.data
            ) {
              vscode.window.showErrorMessage("Invalid JSON format.");
              return;
            }

            // Merge existing commands with imported ones
            const existingCommands: CmdKeeperCommandKeyValue =
              getStoredCommands();

            const importedCommands: CmdKeeperCommandKeyValue =
              commands.data.reduce(
                (
                  acc: CmdKeeperCommandKeyValue,
                  item: IExportImportItemFormat
                ) => {
                  if (!existingCommands[item.id]) {
                    acc[item.id] = {
                      id: item.id,
                      title: item.title,
                      command: item.command.join(CMD_KEEPER_DELIMITER),
                      createdAt: item.createdAt,
                      updatedAt: new Date().toISOString(),
                    };
                  }

                  return acc;
                },
                {}
              );

            const updatedCommands: CmdKeeperCommandKeyValue = {
              ...existingCommands,
              ...importedCommands,
            };

            vscode.workspace
              .getConfiguration()
              .update(
                CMD_KEEPER_CONFIG_KEY,
                updatedCommands,
                vscode.ConfigurationTarget.Global
              );
            vscode.window.showInformationMessage(
              "Commands imported successfully."
            );

            reloadCommandData(webviewView.webview);
          } catch (error: unknown) {
            vscode.window.showErrorMessage(
              `Failed to import commands: ${(error as Error)?.message}`
            );
          }
        }

        if (message.command === CmdKeeperCommand.EXPORT_COMMAND) {
          const commands: CmdKeeperCommandKeyValue = getStoredCommands();
          if (Object.keys(commands).length === 0) {
            vscode.window.showWarningMessage("No commands to export.");
            return;
          }
          const exportContent: IExportImportItemFormat[] = Object.values(
            commands
          ).map((cmd) => {
            return {
              id: cmd.id,
              title: cmd.title,
              command: cmd.command.split(CMD_KEEPER_DELIMITER),
              createdAt: cmd.createdAt,
            };
          });

          const exportData: IExportImportFormat = {
            data: exportContent,
          };

          const jsonContent = JSON.stringify(exportData, null, 2);
          const uri = await vscode.window.showSaveDialog({
            filters: { "JSON Files": ["json"] },
            saveLabel: "Export Commands",
          });

          if (uri) {
            await vscode.workspace.fs.writeFile(
              uri,
              Buffer.from(jsonContent, "utf8")
            );
            vscode.window.showInformationMessage(
              `Commands exported to ${uri.fsPath}`
            );
          }
        }
      }
    );
  }

  public updateSidebarCommands(command: CmdKeeperUpdateWebviewType) {
    setTimeout(() => {
      if (!this._view) {
        return;
      }

      const savedCommandList: CmdKeeperCommandValue[] =
        getStoredStoredCommands();

      if (command === CmdKeeperUpdateWebviewType.RELOAD) {
        this._view.webview.postMessage({
          command: CmdKeeperCommand.DISPLAY_COMMANDS,
          commands: savedCommandList,
        });
      }
    }, 300);
  }

  getWebviewContent(webview: vscode.Webview): string {
    // Get the local path to main script run in the webview, then convert it to a uri we can use in the webview.

    if (this.extensionUri === undefined) {
      throw new Error("Extension URI is undefined");
    }

    // Do the same for the stylesheet.
    // const styleResetUri = webview.asWebviewUri(
    //   vscode.Uri.joinPath(this.extensionUri, "media", "reset.css")
    // );
    // const styleVSCodeUri = webview.asWebviewUri(
    //   vscode.Uri.joinPath(this.extensionUri, "media", "vscode.css")
    // );

    const scriptUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, "media", "main.js")
    );
    const styleMainUri = webview.asWebviewUri(
      vscode.Uri.joinPath(this.extensionUri, "media", "main.css")
    );

    // Use a nonce to only allow a specific script to be run.
    const nonce = getNonce();

    return `<!DOCTYPE html>
      <html lang="en">
			<head>
				<meta charset="UTF-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link href="${styleMainUri}" rel="stylesheet">
      </head>
      <body class="cmd-keeper-command-list">
            <h3>Saved Commands</h3>
            <div id="cmd-keeper-cmd-export-import-wrapper" class="cmd-keeper-cmd-export-import-wrapper">
                <button id="cmd-keeper-cmd-btn-export-cmd" class="cmd-keeper-action-btn cmd-keeper-cmd-btn-export-cmd">
                  Export Commands
                </button>

                <button id="cmd-keeper-cmd-btn-import-cmd" class="cmd-keeper-action-btn cmd-keeper-cmd-btn-import-cmd">
                  Import Commands
                </button>
            </div>
            <div id="cmd-keeper-cmd-add-new-cmd" class="cmd-keeper-cmd-add-new-cmd-wrapper">
                <button id="cmd-keeper-cmd-btn-add-new-cmd" class="cmd-keeper-action-btn">Add New Command</button>
            </div>
            <div id="cmd-keeper-cmd-list"></div>
            <script nonce="${nonce}" src="${scriptUri}"></script>
        </body>
      </html>`;
  }
}

// Function to generate the Webview HTML
function getAddCommandWebviewContent(payload: {
  webview: vscode.Webview;
  extensionUri: vscode.Uri;
}): string {
  const { webview, extensionUri } = payload;
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, "media", "main.js")
  );
  const styleMainUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, "media", "main.css")
  );

  // Use a nonce to only allow a specific script to be run.
  const nonce = getNonce();

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
				<meta charset="UTF-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link href="${styleMainUri}" rel="stylesheet">
      </head>
  <body class="cmd-keeper-new-command">
      <h2>Save Your Command</h2>
      <label for="cmd-keeper-new-cmd-title">Title</label>
      <input id="cmd-keeper-new-cmd-title" type="text" placeholder="Enter Title" />
      <label for="cmd-keeper-new-cmd-commands">Commands (one per line):</label>
      <textarea id="cmd-keeper-new-cmd-commands" rows="4" placeholder="Each command here"></textarea>
      <button  id="cmd-keeper-new-cmd-btn-save" class="cmd-keeper-action-btn">Save Command</button>

      <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
  </html>`;
}

// Function to generate the Webview HTML
function getEditCommandWebviewContent(payload: {
  webview: vscode.Webview;
  extensionUri: vscode.Uri;
  command: CmdKeeperCommandValue;
}): string {
  const { webview, extensionUri, command } = payload;
  const scriptUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, "media", "main.js")
  );
  const styleMainUri = webview.asWebviewUri(
    vscode.Uri.joinPath(extensionUri, "media", "main.css")
  );

  // Use a nonce to only allow a specific script to be run.
  const nonce = getNonce();

  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
				<meta charset="UTF-8">
        <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}';">
				<meta name="viewport" content="width=device-width, initial-scale=1.0">
        <link href="${styleMainUri}" rel="stylesheet">
      </head>
  <body class="cmd-keeper-edit-command" id="cmd-keeper-edit-command" data-id="${escapeHtmlAttribute(command.id)}"  data-title="${escapeHtmlAttribute(command.title)}"  data-command="${escapeHtmlAttribute(command.command)}">
      <h2>Edit Command</h2>
      <label for="cmd-keeper-new-cmd-title">Title</label>
      <input id="cmd-keeper-new-cmd-title" type="text" placeholder="Enter Title" />
      <label for="cmd-keeper-new-cmd-commands">Commands (one per line):</label>
      <textarea id="cmd-keeper-new-cmd-commands" rows="4" placeholder="Each command here"></textarea>
      <button  id="cmd-keeper-new-cmd-btn-update" class="cmd-keeper-action-btn">Update Command</button>

      <script nonce="${nonce}" src="${scriptUri}"></script>
  </body>
  </html>`;
}

const executeSavedCommand = (commands: CmdKeeperCommandKeyValue): void => {
  vscode.workspace
    .getConfiguration()
    .update(CMD_KEEPER_CONFIG_KEY, commands, vscode.ConfigurationTarget.Global);
};

// Helper function to get stored commands
const getStoredCommands = (): CmdKeeperCommandKeyValue => {
  return vscode.workspace.getConfiguration().get(CMD_KEEPER_CONFIG_KEY, {});
};

const getStoredStoredCommands = (): CmdKeeperCommandValue[] => {
  const savedCommands: CmdKeeperCommandKeyValue = getStoredCommands();

  const commandList: CmdKeeperCommandValue[] = Object.values(savedCommands);

  return commandList.sort((a, b) => {
    const currentDate = b.updatedAt || b.createdAt;
    const nextDate = a.updatedAt || a.createdAt;
    return new Date(currentDate).getTime() - new Date(nextDate).getTime();
  });
};

const createNewCommand = (payload: {
  title: string;
  command: string;
}): CmdKeeperCommandValue => {
  const { title, command } = payload;
  const id = crypto.randomUUID();
  return {
    id,
    title: title,
    command: command,
    createdAt: new Date().toISOString(),
  };
};

const executeCommand = async () => {
  const commands: CmdKeeperCommandKeyValue = getStoredCommands();
  const aliasName = await vscode.window.showQuickPick(
    Object.values(commands).map((cmd) => cmd.title),
    {
      placeHolder: "Select an alias to run",
    }
  );

  if (!aliasName) {
    vscode.window.showErrorMessage("No alias selected.");
    return;
  }

  const selectedCommand: CmdKeeperCommandValue | undefined =
    getCommandByAlias(aliasName);

  if (!selectedCommand) {
    vscode.window.showErrorMessage("No command found for the alias.");
    return;
  }

  const terminal = vscode.window.createTerminal("Command Keeper");
  terminal.show();
  terminal.sendText(
    selectedCommand.command.split(CMD_KEEPER_DELIMITER).join(" && ")
  );
  vscode.window.showInformationMessage(`Alias "${aliasName}" executed.`);
};

const getCommandByAlias = (
  alias: string
): CmdKeeperCommandValue | undefined => {
  const commands: CmdKeeperCommandKeyValue = getStoredCommands();
  return Object.values(commands).find((cmd) => cmd.title === alias);
};

const getCommandByID = (id: string): CmdKeeperCommandValue | undefined => {
  const commands: CmdKeeperCommandKeyValue = getStoredCommands();
  return commands[id];
};

const getCommandsByAlias = (alias: string): CmdKeeperCommandValue[] => {
  const commands: CmdKeeperCommandKeyValue = getStoredCommands();
  return Object.values(commands).filter((cmd) => cmd.title === alias) ?? [];
};

const reloadCommandData = (webview: vscode.Webview) => {
  webview.postMessage({
    command: CmdKeeperCommand.LOAD_COMMANDS,
  });

  executeReloadWebViewData();
};

const executeReloadWebViewData = () => {
  vscode.commands.executeCommand(
    CmdKeeperCommand.UPDATE_WEB_VIEW,
    CmdKeeperUpdateWebviewType.RELOAD
  );
};

const updateGlobalCommand = (
  commands: CmdKeeperCommandKeyValue
): Thenable<void> => {
  return vscode.workspace
    .getConfiguration()
    .update(CMD_KEEPER_CONFIG_KEY, commands, vscode.ConfigurationTarget.Global);
};
