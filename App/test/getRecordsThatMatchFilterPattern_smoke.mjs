import assert from "node:assert/strict";
import * as aq from "arquero";

globalThis.aq = aq;
if (typeof globalThis.window === "undefined") {
  globalThis.window = { aq };
} else {
  globalThis.window.aq = aq;
}

const { getRecordsThatMatchFilterPattern } = await import("../src/functions/arquero_pipelines.js");

const table = aq.from([
  { Id: 1, Vehicle: "A", Plant: "MAD", Qty: 10 },
  { Id: 2, Vehicle: "B", Plant: "MAD", Qty: 20 },
  { Id: 3, Vehicle: "B", Plant: "MAD", Qty: 30 },
  { Id: 4, Vehicle: "B", Plant: "BCN", Qty: 20 },
]);

const multipleMatches = getRecordsThatMatchFilterPattern(table, {
  Vehicle: " B ",
  Plant: "MAD",
});

assert.equal(multipleMatches.ok, true);
assert.deepEqual(
  multipleMatches.data.map(row => row.Id),
  [2, 3],
  "filters by every field in filterInstructions and returns matching row objects"
);

const typedMatch = getRecordsThatMatchFilterPattern(table, {
  Id: "2",
  Qty: "20",
});

assert.equal(typedMatch.ok, true);
assert.deepEqual(
  typedMatch.data,
  [{ Id: 2, Vehicle: "B", Plant: "MAD", Qty: 20 }],
  "matches table numbers against UI-style string instructions"
);

const noMatches = getRecordsThatMatchFilterPattern(table, {
  Vehicle: "C",
});

assert.equal(noMatches.ok, true);
assert.deepEqual(noMatches.data, [], "returns an empty array when no rows satisfy the filters");

const allRows = getRecordsThatMatchFilterPattern(table, {});

assert.equal(allRows.ok, true);
assert.equal(Array.isArray(allRows.data), true);
assert.equal(allRows.data.length, table.numRows(), "empty filterInstructions returns all rows as objects");

const missingColumn = getRecordsThatMatchFilterPattern(table, {
  UnknownColumn: "x",
});

assert.equal(missingColumn.ok, false);
assert.match(missingColumn.error.message, /Columns not found in table: UnknownColumn/);

const invalidTable = getRecordsThatMatchFilterPattern(null, {
  Vehicle: "B",
});

assert.equal(invalidTable.ok, false);
assert.match(invalidTable.error.message, /Invalid Arquero table/);

console.log("SMOKE_OK getRecordsThatMatchFilterPattern");
