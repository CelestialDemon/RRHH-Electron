import { performance } from "node:perf_hooks";
import * as aq from "arquero";

globalThis.aq = aq;

const aqPipelines = await import("../src/functions/arquero_pipelines.js");
const opComp = await import("../src/functions/operations/computation/operation_computation.js");

const ROWS = 20000;
const COL_SERIES = [10, 20, 40, 80, 160];
const TABLE_ID = "BenchTable";

function buildTable(numCols) {
  const rows = new Array(ROWS);
  for (let i = 0; i < ROWS; i++) {
    const obj = {};
    let search = "";
    for (let c = 0; c < numCols; c++) {
      const v = `v${(i + c) % 97}`;
      obj[`col${c}`] = v;
      search += v;
    }
    obj._search = search;
    rows[i] = obj;
  }
  return aq.from(rows);
}

function applyOldStyle(operationBuffer, tableId, initTable) {
  const computed = opComp.computeFilters(operationBuffer, tableId);
  if (!computed?.ok) throw new Error(computed?.error?.message ?? "computeFilters failed");

  let viewedTable = initTable;
  for (const [column, value] of Object.entries(computed.data)) {
    if (column === "_search") viewedTable = aqPipelines.filterTableBySearch(viewedTable, value);
    else viewedTable = aqPipelines.filterTableByColumn(viewedTable, value, column);
  }
  return viewedTable;
}

function applyNewStyle(operationBuffer, tableId, initTable) {
  const computed = opComp.computeFilters(operationBuffer, tableId);
  if (!computed?.ok) throw new Error(computed?.error?.message ?? "computeFilters failed");

  let viewedTable = initTable;
  const filterObject = computed.data;
  const exactFilters = {};
  let searchValue;

  for (const [column, value] of Object.entries(filterObject)) {
    if (column === "_search") searchValue = value;
    else exactFilters[column] = value;
  }

  viewedTable = aqPipelines.filterTableByColumns(viewedTable, exactFilters);
  if (searchValue != null && String(searchValue).trim() !== "") {
    viewedTable = aqPipelines.filterTableBySearch(viewedTable, searchValue);
  }

  return viewedTable;
}

function timeRun(fn, repeats = 12, warmup = 3) {
  for (let i = 0; i < warmup; i++) fn();
  const samples = [];
  for (let i = 0; i < repeats; i++) {
    const t0 = performance.now();
    fn();
    const t1 = performance.now();
    samples.push(t1 - t0);
  }
  samples.sort((a, b) => a - b);
  return samples[Math.floor(samples.length / 2)];
}

const output = [];

for (const cols of COL_SERIES) {
  const table = buildTable(cols);
  const opBuffer = [
    { kind: "set-filter", tableId: TABLE_ID, payload: { field: "col0", value: "v42", raw: "v42" } },
    { kind: "set-filter", tableId: TABLE_ID, payload: { field: "col1", value: "v43", raw: "v43" } },
    { kind: "set-filter", tableId: TABLE_ID, payload: { field: "col2", value: "v44", raw: "v44" } },
    { kind: "set-filter", tableId: TABLE_ID, payload: { field: "_search", value: "v42", raw: "v42" } },
  ];

  const oldMedian = timeRun(() => applyOldStyle(opBuffer, TABLE_ID, table).numRows());
  const newMedian = timeRun(() => applyNewStyle(opBuffer, TABLE_ID, table).numRows());

  output.push({
    cols,
    old_ms: Number(oldMedian.toFixed(3)),
    new_ms: Number(newMedian.toFixed(3)),
    speedup_x: Number((oldMedian / newMedian).toFixed(2))
  });
}

console.table(output);
