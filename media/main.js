(function () {
  const CmdKeeperCommand = {
    SAVE: "commandKeeper.cmd.save",
    UPDATE: "commandKeeper.cmd.update",
    GET: "commandKeeper.cmd.get",
    DELETE: "commandKeeper.cmd.delete",
    RUN: "commandKeeper.cmd.run",
    ERROR: "commandKeeper.cmd.error",
    EDIT: "commandKeeper.cmd.edit",
    LOAD_COMMANDS: "commandKeeper.cmd.loadCommands",
    DISPLAY_COMMANDS: "commandKeeper.cmd.displayCommands",
    OPEN_EDITOR_ACTION: "commandKeeper.cmd.openEditor",
    IMPORT_COMMAND: "commandKeeper.cmd.import",
    EXPORT_COMMAND: "commandKeeper.cmd.export",
  };
  const CMD_KEEPER_DELIMITER = "~~~";

  const vscode = acquireVsCodeApi();
  vscode.postMessage({ command: CmdKeeperCommand.LOAD_COMMANDS });

  const $0 = (selector) => document.createElement(selector);
  let commandList = [];

  window.addEventListener("message", (event) => {
    const message = event.data;
    if (message.command === CmdKeeperCommand.DISPLAY_COMMANDS) {
      const list = document.getElementById("cmd-keeper-cmd-list");
      if (!list) {
        return;
      }
      list.innerHTML = "";
      commandList = message.commands ?? [];

      if (
        message.commands === null ||
        message.commands === undefined ||
        message.commands.length === 0
      ) {
        return;
      }

      message.commands.forEach((cmdItem) => {
        const { title } = cmdItem;
        const divParent = $0("div");
        divParent.classList.add("cmd-keeper-cmd-item");

        const p = $0("p");
        p.classList.add("cmd-keeper-cmd-item-title");
        p.textContent = title;

        const divButtonWrapper = $0("div");
        divButtonWrapper.classList.add("cmd-keeper-cmd-item-actions");

        const runCmdBtn = $0("button");
        const editCmdBtn = $0("button");
        const deleteCmdBtn = $0("button");

        runCmdBtn.classList.add(
          "cmd-keeper-btn-cmd-run",
          "cmd-keeper-action-btn"
        );
        editCmdBtn.classList.add(
          "cmd-keeper-btn-cmd-edit",
          "cmd-keeper-action-btn"
        );
        deleteCmdBtn.classList.add(
          "cmd-keeper-btn-cmd-delete",
          "cmd-keeper-action-btn"
        );

        runCmdBtn.textContent = "Run";
        editCmdBtn.textContent = "Edit";
        deleteCmdBtn.textContent = "Delete";

        runCmdBtn.onclick = () => {
          vscode.postMessage({
            command: CmdKeeperCommand.RUN,
            payload: cmdItem,
            title: title,
          });
        };

        editCmdBtn.onclick = () => {
          vscode.setState({ lastMessage: "Hello from Webview", cmdItem });

          vscode.postMessage({
            command: CmdKeeperCommand.EDIT,
            payload: cmdItem,
            title: title,
          });
        };

        deleteCmdBtn.onclick = () => {
          vscode.postMessage({
            command: CmdKeeperCommand.DELETE,
            payload: cmdItem,
            title: title,
          });
        };

        divButtonWrapper.appendChild(runCmdBtn);
        divButtonWrapper.appendChild(editCmdBtn);
        divButtonWrapper.appendChild(deleteCmdBtn);

        divParent.appendChild(p);
        divParent.appendChild(divButtonWrapper);

        list.appendChild(divParent);
      });
    }
  });

  const saveButton = document.getElementById("cmd-keeper-new-cmd-btn-save");

  if (saveButton) {
    saveButton.addEventListener("click", () => {
      saveCommands();
    });

    function saveCommands() {
      const title = document
        .getElementById("cmd-keeper-new-cmd-title")
        .value.trim();
      const commands = document
        .getElementById("cmd-keeper-new-cmd-commands")
        .value.split("\n")
        .map((cmd) => cmd.trim())
        .filter((cmd) => cmd);
      if (!title || commands.length === 0) {
        vscode.postMessage({
          command: "error",
          error: "Title and commands are required.",
        });

        return;
      }
      vscode.postMessage({ command: CmdKeeperCommand.SAVE, title, commands });
    }
  }

  const addNewCommand = document.getElementById(
    "cmd-keeper-cmd-btn-add-new-cmd"
  );

  if (addNewCommand) {
    addNewCommand.onclick = () => {
      vscode.postMessage({ command: CmdKeeperCommand.OPEN_EDITOR_ACTION });
    };
  }

  const updateButton = document.getElementById("cmd-keeper-new-cmd-btn-update");

  if (updateButton) {
    const divE = document.getElementById("cmd-keeper-edit-command");

    if (divE) {
      const { id, title, command } = divE.dataset;

      document.getElementById("cmd-keeper-new-cmd-title").value = title;
      document.getElementById("cmd-keeper-new-cmd-commands").value = command
        .split(CMD_KEEPER_DELIMITER)
        .join("\n");

      updateButton.addEventListener("click", () => {
        updateCommands(id);
      });
    }

    function updateCommands(id) {
      const title = document
        .getElementById("cmd-keeper-new-cmd-title")
        .value.trim();
      const commands = document
        .getElementById("cmd-keeper-new-cmd-commands")
        .value.split("\n")
        .map((cmd) => cmd.trim())
        .filter((cmd) => cmd);
      if (!title || commands.length === 0) {
        vscode.postMessage({
          command: "error",
          error: "Title and commands are required.",
        });

        return;
      }
      vscode.postMessage({
        command: CmdKeeperCommand.UPDATE,
        title,
        commands,
        payload: {
          id,
        },
      });
    }
  }

  const importCmdBtn = document.getElementById("cmd-keeper-cmd-btn-import-cmd");
  const exportCmdBtn = document.getElementById("cmd-keeper-cmd-btn-export-cmd");

  if (importCmdBtn) {
    importCmdBtn.addEventListener("click", () => {
      vscode.postMessage({ command: CmdKeeperCommand.IMPORT_COMMAND });
    });
  }

  if (exportCmdBtn) {
    exportCmdBtn.addEventListener("click", () => {
      vscode.postMessage({ command: CmdKeeperCommand.EXPORT_COMMAND });
    });
  }
})();
