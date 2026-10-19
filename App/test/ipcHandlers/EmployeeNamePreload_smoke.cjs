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
              position: "Analyst",
              fullName: "Ada Lovelace",
              avatar: "AL",
              initials: "AL",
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

  assert(typeof exposedApi?.getEmployeeAvatarInfo === "function", "expected the employee avatar preload API");
  const result = await exposedApi.getEmployeeAvatarInfo();

  assert(IPC.SYSTEM_GET_EMPLOYEE_AVATAR_INFO === "system:getEmployeeAvatarInfo", "expected the employee avatar IPC channel");
  assert(calls[0]?.channel === IPC.SYSTEM_GET_EMPLOYEE_AVATAR_INFO, "expected the employee avatar IPC invocation");
  assert(calls[0]?.args === undefined, "expected the avatar lookup to use the current employee");
  assert(
    result?.ok
    && result.data.position === "Analyst"
    && result.data.fullName === "Ada Lovelace"
    && result.data.avatar === "AL",
    "expected the standard employee avatar result",
  );

  const mainSource = fs.readFileSync(path.resolve(__dirname, "../../main.js"), "utf8");
  assert(
    /ipcMain\.handle\(IPC\.SYSTEM_GET_EMPLOYEE_AVATAR_INFO,\s*async\s*\(\)\s*=>\s*await getUserAvatarInfo\(\)\)/.test(mainSource),
    "expected the main process employee avatar IPC handler",
  );
  assert(
    /await unwrap\(getAllEmployeeBaseInformation\(\)\)/.test(mainSource),
    "expected avatar data to use the shared employee base information",
  );

  console.log("PASS employee name preload IPC smoke test");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
