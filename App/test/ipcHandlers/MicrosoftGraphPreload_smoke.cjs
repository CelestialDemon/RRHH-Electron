const Module = require("node:module");
const path = require("node:path");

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
          return { ok: true, data: { initialized: true, reused: false } };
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

  assert(typeof exposedApi?.getMicrosoftGraphClient === "function", "expected the Graph getter preload API");
  assert(typeof exposedApi?.initializeMicrosoftGraphClient === "function", "expected the Graph initializer preload API");

  await exposedApi.getMicrosoftGraphClient();
  await exposedApi.initializeMicrosoftGraphClient();

  assert(calls[0]?.channel === "microsoft-graph:get-client", "expected the Graph getter IPC channel");
  assert(calls[0]?.args === undefined, "expected no access token or arguments to cross IPC");
  assert(calls[1]?.channel === "microsoft-graph:initialize", "expected the Graph initializer IPC channel");

  console.log("PASS Microsoft Graph preload IPC smoke test");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
