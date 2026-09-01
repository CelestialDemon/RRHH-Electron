import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getFileByteSize } from "../../main/ipcHandlers/FileHandler.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectDirectory = path.resolve(testDirectory, "../..");
const packagePath = path.join(projectDirectory, "package.json");
const expectedSize = fs.statSync(packagePath).size;

const validResult = await getFileByteSize(packagePath);
assert(validResult.ok === true, validResult.error?.message ?? "expected a valid file size");
assert(validResult.data === expectedSize, "expected the exact package.json byte size");

const paddedPathResult = await getFileByteSize(`  ${packagePath}  `);
assert(paddedPathResult.ok === true, paddedPathResult.error?.message ?? "expected whitespace to be trimmed");
assert(paddedPathResult.data === expectedSize, "expected the same size for a padded path");

for (const invalidPath of [undefined, null, "", "   "]) {
  const result = await getFileByteSize(invalidPath);
  assert(result.ok === false, `expected ${String(invalidPath)} to be rejected`);
}

const directoryResult = await getFileByteSize(projectDirectory);
assert(directoryResult.ok === false, "expected directory paths to be rejected");
assert(
  directoryResult.error?.message?.includes("path must point to a file"),
  "expected a useful directory-path error",
);

const missingResult = await getFileByteSize(path.join(projectDirectory, "missing-file.test"));
assert(missingResult.ok === false, "expected a missing file to be rejected");

assert(
  JSON.stringify(structuredClone(validResult)) === JSON.stringify(validResult),
  "expected the success result to be safe for Electron IPC",
);

console.log("PASS file byte-size smoke test");
process.exit(0);
