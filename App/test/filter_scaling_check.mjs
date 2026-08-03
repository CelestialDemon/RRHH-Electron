import { performance } from "node:perf_hooks";
import * as aq from "arquero";

globalThis.aq = aq;

const aqPipelines = await import("../src/functions/arquero_pipelines.js");
const opComp = await import("../src/functions/operations/computation/operation_computation.js");

const ROWS = 20000;
const COL_SERIES = [5, 10, 20, 40, 80, 160];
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

function applyLikeCurrentCode(operationBuffer, tableId, initTable) {
  const computed = opComp.computeFilters(operationBuffer, tableId);
  if (!computed?.ok) {
    throw new Error(computed?.error?.message ?? "computeFilters failed");
  }

  const filterObject = computed.data;
  let viewedTable = initTable;

  for (const [column, value] of Object.entries(filterObject)) {
    if (column === "_search") {
      viewedTable = aqPipelines.filterTableBySearch(viewedTable, value);
    } else {
      viewedTable = aqPipelines.filterTableByColumn(viewedTable, value, column);
    }
  }

  return viewedTable;
}

function timeRun(fn, repeats = 14, warmup = 4) {
  for (let i = 0; i < warmup; i++) fn();
  const samples = [];
  for (let i = 0; i < repeats; i++) {
    const t0 = performance.now();
    fn();
    const t1 = performance.now();
    samples.push(t1 - t0);
  }
  samples.sort((a, b) => a - b);
  const median = samples[Math.floor(samples.length / 2)];
  const p90 = samples[Math.floor(samples.length * 0.9)];
  return { median, p90 };
}

const results = [];

for (const numCols of COL_SERIES) {
  const table = buildTable(numCols);

  const eqOps = [{
    kind: "set-filter",
    tableId: TABLE_ID,
    payload: { field: "col0", value: "v42", raw: "v42" }
  }];

  const searchOps = [{
    kind: "set-filter",
    tableId: TABLE_ID,
    payload: { field: "_search", value: "v42", raw: "v42" }
  }];

  const eq = timeRun(() => {
    const t = applyLikeCurrentCode(eqOps, TABLE_ID, table);
    t.numRows();
  });

  const search = timeRun(() => {
    const t = applyLikeCurrentCode(searchOps, TABLE_ID, table);
    t.numRows();
  });

  results.push({ cols: numCols, eqMedianMs: eq.median, eqP90Ms: eq.p90, searchMedianMs: search.median, searchP90Ms: search.p90 });
}

console.log("Benchmark rows:", ROWS);
console.table(results.map(r => ({
  cols: r.cols,
  eq_median_ms: Number(r.eqMedianMs.toFixed(3)),
  eq_p90_ms: Number(r.eqP90Ms.toFixed(3)),
  search_median_ms: Number(r.searchMedianMs.toFixed(3)),
  search_p90_ms: Number(r.searchP90Ms.toFixed(3))
})));

function slope(xs, ys) {
  const n = xs.length;
  const xMean = xs.reduce((a,b)=>a+b,0)/n;
  const yMean = ys.reduce((a,b)=>a+b,0)/n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i]-xMean)*(ys[i]-yMean);
    den += (xs[i]-xMean)*(xs[i]-xMean);
  }
  return den === 0 ? 0 : num/den;
}

const xs = results.map(r => r.cols);
const eqYs = results.map(r => r.eqMedianMs);
const searchYs = results.map(r => r.searchMedianMs);

console.log("Approx slope (median ms / extra column):");
console.log("eq:", slope(xs, eqYs).toFixed(6));
console.log("search:", slope(xs, searchYs).toFixed(6));
