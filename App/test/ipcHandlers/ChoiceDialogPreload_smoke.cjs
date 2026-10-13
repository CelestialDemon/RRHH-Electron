const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");

const { IPC } = require("../../preload/data.cjs");

let exposedApi;
const ipcCalls = [];
const originalLoad = Module._load;

Module._load = function mockElectron(request, parent, isMain) {
  if (request === "electron") {
    return {
      contextBridge: {
        exposeInMainWorld: (_name, api) => {
          exposedApi = api;
        },
      },
      ipcRenderer: {
        invoke: (channel, args) => {
          ipcCalls.push({ channel, args });
          return Promise.resolve({ ok: true });
        },
      },
    };
  }

  return originalLoad.call(this, request, parent, isMain);
};

try {
  require("../../preload/preload.cjs");
} finally {
  Module._load = originalLoad;
}

assert.equal(IPC.SHOW_CHOICE_DIALOG, "show-choice-dialog");
assert.equal(typeof exposedApi?.showChoiceDialog, "function");

const parameters = {
  header: "Choose a report",
  title: "Report selection",
  message: "Select the report you want to open.",
  options: ["Summary", "Details", "Cancel"],
};

exposedApi.showChoiceDialog(
  parameters.header,
  parameters.title,
  parameters.message,
  parameters.options,
);

assert.deepEqual(ipcCalls.at(-1), {
  channel: IPC.SHOW_CHOICE_DIALOG,
  args: parameters,
});

const mainSource = require("node:fs").readFileSync(
  path.resolve(__dirname, "../../main.js"),
  "utf8",
);
assert.match(mainSource, /ipcMain\.handle\(IPC\.SHOW_CHOICE_DIALOG/);

console.log("PASS choice dialog preload smoke test");
