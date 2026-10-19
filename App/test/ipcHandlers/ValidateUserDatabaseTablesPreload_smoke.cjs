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
          calls.push({ channel, args });
          return { ok: true, data: true };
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

  assert(typeof exposedApi?.validateUserDatabaseTablesMod === "function", "expected the database table permissions preload API");
  const result = await exposedApi.validateUserDatabaseTablesMod("employees");

  assert(IPC.VALIDATE_USER_DATABASE_TABLES_MOD === "user:validate-database-tables-mod", "expected the database table permissions IPC channel");
  assert(calls[0]?.channel === IPC.VALIDATE_USER_DATABASE_TABLES_MOD, "expected the database table permissions IPC invocation");
  assert(calls[0]?.args?.employeeDatabaseTableName === "employees", "expected the employee table name to cross IPC");
  assert(result?.ok && result.data === true, "expected the standard permissions result");

  const mainSource = fs.readFileSync(path.resolve(__dirname, "../../main.js"), "utf8");
  assert(
    /ipcMain\.handle\(IPC\.VALIDATE_USER_DATABASE_TABLES_MOD,/.test(mainSource),
    "expected the main process database table permissions handler",
  );
  assert(
    /getEmployeeIdFromUsername\(employeeDatabaseTableName\.trim\(\)\)/.test(mainSource),
    "expected the handler to look up the current user using the provided table",
  );

  console.log("PASS database table permissions preload IPC smoke test");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
