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
          return {
            ok: true,
            data: {
              employeePositions: ["Manager", "Analyst"],
              employeePositionIds: [1, 2],
              employeeName: "Ada",
              employeeSurname: "Lovelace",
              employeeInitials: "AL",
            },
          };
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

  assert(typeof exposedApi?.getAllEmployeeBaseInformation === "function", "expected the employee base information preload API");
  const result = await exposedApi.getAllEmployeeBaseInformation();

  assert(IPC.SYSTEM_GET_ALL_EMPLOYEE_BASE_INFORMATION === "system:getAllEmployeeBaseInformation", "expected the employee base information IPC channel");
  assert(calls[0]?.channel === IPC.SYSTEM_GET_ALL_EMPLOYEE_BASE_INFORMATION, "expected the employee base information IPC invocation");
  assert(calls[0]?.args === undefined, "expected no arguments for the current user's base information");
  assert(result?.ok && result.data.employeePositions[0] === "Manager", "expected employee base information to return through IPC");

  const mainSource = fs.readFileSync(path.resolve(__dirname, "../../main.js"), "utf8");
  assert(
    /ipcMain\.handle\(IPC\.SYSTEM_GET_ALL_EMPLOYEE_BASE_INFORMATION,\s*async\s*\(\)\s*=>\s*(?:await\s+)?getAllEmployeeBaseInformation\(\)/.test(mainSource),
    "expected the main process base information IPC handler",
  );
  assert(
    /position:\s*employeeInfo\.employeePositions\[0\]\s*\?\?\s*null/.test(mainSource),
    "expected avatar info to use the first employee position",
  );

  console.log("PASS employee base information preload IPC smoke test");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
