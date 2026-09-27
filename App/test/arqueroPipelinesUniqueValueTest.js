import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";

globalThis.aq = aq;

const { getUniqueColumnValueAfterFiltering } = await import(
  "../src/functions/arquero_pipelines.js"
);

const table = aq.from([
  { plant: "Madrid", department: "Quality" },
  { plant: "Madrid", department: "Quality" },
  { plant: "Zlate", department: "Production" },
]);

test("returns the only unique value after filtering", () => {
  assert.deepEqual(
    getUniqueColumnValueAfterFiltering(table, "department", { plant: "Madrid" }, "departments"),
    { ok: true, data: "Quality" },
  );
});

test("normalizes column-name whitespace in the arguments", () => {
  assert.deepEqual(
    getUniqueColumnValueAfterFiltering(table, " department ", { " plant ": "Zlate" }),
    { ok: true, data: "Production" },
  );
});

test("rejects unknown filter columns", () => {
  const result = getUniqueColumnValueAfterFiltering(table, "department", { unknown: "Madrid" });

  assert.equal(result.ok, false);
  assert.match(result.error.message, /Invalid column name in filter instructions: "unknown"/);
});

test("rejects zero and multiple unique values", () => {
  const noValues = getUniqueColumnValueAfterFiltering(table, "department", { plant: "Unknown" });
  const multipleValues = getUniqueColumnValueAfterFiltering(table, "department", {});

  assert.equal(noValues.ok, false);
  assert.match(noValues.error.message, /No unique values found/);
  assert.equal(multipleValues.ok, false);
  assert.match(multipleValues.error.message, /Multiple unique values found/);
});

test("rejects invalid tables and target columns without throwing", () => {
  const invalidTable = getUniqueColumnValueAfterFiltering(null, "department", { plant: "Madrid" });
  const invalidColumn = getUniqueColumnValueAfterFiltering(table, "unknown", { plant: "Madrid" });

  assert.equal(invalidTable.ok, false);
  assert.match(invalidTable.error.message, /Invalid Arquero table/);
  assert.equal(invalidColumn.ok, false);
  assert.match(invalidColumn.error.message, /Invalid column name: "unknown"/);
});
