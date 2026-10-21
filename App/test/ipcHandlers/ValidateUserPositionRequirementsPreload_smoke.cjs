const Module = require("node:module");
const fs = require("node:fs");
const path = require("node:path");
const { IPC } = require("../../preload/data.cjs");

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const calls = [];
let exposedApi;
const originalLoad = Module._load;

Module._load = function loadWithElectronMock(request, parent, isMain) {
  if (request === "electron") {
    return {
      contextBridge: {
        exposeInMainWorld: (_key, api) => {
          exposedApi = api;
        },
      },
      ipcRenderer: {
        invoke: async (channel, args) => {
          calls.push({channel, args});
          return {ok: true, data: true};
        },
      },
    };
  }

  return originalLoad.call(this, request, parent, isMain);
};

async function main() {
  try {
    require(path.resolve(__dirname, "../../preload/preload.cjs"));
  } finally {
    Module._load = originalLoad;
  }

  assert(
    typeof exposedApi?.validateUserPositionRequirementsMod === "function",
    "expected the position-requirements permissions preload API",
  );
  const result = await exposedApi.validateUserPositionRequirementsMod("employees");

  assert(
    IPC.VALIDATE_USER_POSITION_REQUIREMENTS_MOD === "user:validate-position-requirements-mod",
    "expected the position-requirements permissions IPC channel",
  );
  assert(
    calls[0]?.channel === IPC.VALIDATE_USER_POSITION_REQUIREMENTS_MOD,
    "expected the position-requirements permissions IPC invocation",
  );
  assert(
    calls[0]?.args?.employeeDatabaseTableName === "employees",
    "expected the employee table name to cross IPC",
  );
  assert(result?.ok && result.data === true, "expected the standard permissions result");

  const mainSource = fs.readFileSync(path.resolve(__dirname, "../../main.js"), "utf8");
  assert(
    /ipcMain\.handle\(IPC\.VALIDATE_USER_POSITION_REQUIREMENTS_MOD,/.test(mainSource),
    "expected the main process position-requirements permissions handler",
  );
  assert(
    /userId = await unwrap\(getEmployeeIdFromUsername\(employeeDatabaseTableName\.trim\(\)\)\)/.test(mainSource),
    "expected the handler to look up the current user in the main process",
  );

  for (const rendererPath of [
    "../../src/pages/competenceMatrix/renderer.js",
    "../../src/pages/competenceMatrixGlobal/renderer.js",
  ]) {
    const rendererSource = fs.readFileSync(path.resolve(__dirname, rendererPath), "utf8");
    assert(
      /window\.api\.validateUserPositionRequirementsMod\('employees'\)/.test(rendererSource),
      `expected ${rendererPath} to request position-requirements permission`,
    );
  }

  console.log("PASS position-requirements permissions preload IPC smoke test");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
