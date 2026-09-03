import assert from "node:assert/strict";
import { mkdtemp, writeFile, unlink, rmdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { readFilePDF } from "../../main/ipcHandlers/FileHandler.js";

const require = createRequire(import.meta.url);
const { IPC } = require("../../preload/data.cjs");
const Module = require("node:module");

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

const directory = await mkdtemp(join(tmpdir(), "file-pdf-smoke-"));
const filepath = join(directory, "sample.pdf");

try {
  const expected = Buffer.from("%PDF-1.4 test data");
  await writeFile(filepath, expected);

  const actual = await readFilePDF(filepath);
  assert(Buffer.isBuffer(actual), "expected PDF data to be a Buffer");
  assert.deepEqual(actual, expected, "expected the complete PDF contents");
  assert.equal(
    await readFilePDF(join(directory, "sample.txt")),
    null,
    "expected a non-PDF path to be rejected"
  );
  assert.equal(IPC.FILE_READ_PDF, "file:readPDF", "expected the PDF IPC channel");

  await exposedApi.readPDF(filepath);
  assert.deepEqual(
    ipcCalls.at(-1),
    { channel: IPC.FILE_READ_PDF, args: { filepath } },
    "expected the preload PDF API to invoke the PDF channel"
  );
} finally {
  await unlink(filepath);
  await rmdir(directory);
}

console.log("PASS PDF file reader smoke test");
