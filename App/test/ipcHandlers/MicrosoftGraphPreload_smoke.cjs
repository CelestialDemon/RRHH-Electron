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
  assert(typeof exposedApi?.openExternal === "function", "expected the external URL preload API");
  assert(typeof exposedApi?.putDriveItemByPath === "function", "expected the direct upload preload API");
  assert(typeof exposedApi?.createUploadSessionForDriveItem === "function", "expected the chunked upload preload API");

  const fileBuffer = new Uint8Array([1, 2, 3]);
  await exposedApi.getMicrosoftGraphClient();
  await exposedApi.initializeMicrosoftGraphClient();
  await exposedApi.openExternal("https://deftagroup.sharepoint.com/document.pdf");
  await exposedApi.putDriveItemByPath("drive-id", "Folder/document.pdf", fileBuffer);
  await exposedApi.createUploadSessionForDriveItem("drive-id", "Folder/document.pdf", fileBuffer, 327680);

  assert(calls[0]?.channel === "microsoft-graph:get-client", "expected the Graph getter IPC channel");
  assert(calls[0]?.args === undefined, "expected no access token or arguments to cross IPC");
  assert(calls[1]?.channel === "microsoft-graph:initialize", "expected the Graph initializer IPC channel");
  assert(calls[2]?.channel === "system:open-external", "expected the external URL IPC channel");
  assert(calls[2]?.args?.url === "https://deftagroup.sharepoint.com/document.pdf", "expected the URL to cross IPC");
  assert(calls[3]?.channel === "microsoft-graph:put-drive-item-by-path", "expected the direct upload IPC channel");
  assert(calls[3]?.args?.fileBuffer === fileBuffer, "expected direct upload bytes to cross IPC");
  assert(calls[4]?.channel === "microsoft-graph:create-upload-session-for-drive-item", "expected the chunked upload IPC channel");
  assert(calls[4]?.args?.fileBuffer === fileBuffer, "expected chunked upload bytes to cross IPC");
  assert(calls[4]?.args?.chunkSize === 327680, "expected the requested chunk size to cross IPC");

  console.log("PASS Microsoft Graph preload IPC smoke test");
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
