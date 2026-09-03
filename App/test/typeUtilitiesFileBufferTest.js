import test from "node:test";
import assert from "node:assert/strict";
import { isFileBuffer } from "../src/functions/utilities/type_utilities.js";

test("isFileBuffer accepts supported binary file data", () => {
    assert.equal(isFileBuffer(Buffer.from("PDF")), true);
    assert.equal(isFileBuffer(new Uint8Array([1, 2, 3])), true);
    assert.equal(isFileBuffer(new ArrayBuffer(3)), true);
    assert.equal(isFileBuffer(new Uint8Array()), true);
});

test("isFileBuffer rejects non-file-buffer values", () => {
    assert.equal(isFileBuffer("PDF"), false);
    assert.equal(isFileBuffer([1, 2, 3]), false);
    assert.equal(isFileBuffer(new DataView(new ArrayBuffer(3))), false);
    assert.equal(isFileBuffer(null), false);
    assert.equal(isFileBuffer(undefined), false);
});
