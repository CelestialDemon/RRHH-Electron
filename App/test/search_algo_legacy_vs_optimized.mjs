import { performance } from "node:perf_hooks";
import * as aq from "arquero";
import { normCaseInsensitive, normCaseSensitive } from "../src/functions/utilities/type_utilities.js";

const ROWS = 20000;
const COL_SERIES = [10, 20, 40, 80, 160];

function buildTable(numCols) {
  const rows = new Array(ROWS);
  for (let i = 0; i < ROWS; i++) {
    const obj = {};
    let search = "";
    for (let c = 0; c < numCols; c++) {
      const v = `V${(i + c) % 97}`;
      obj[`col${c}`] = v;
      search += normCaseInsensitive(v);
    }
    obj._search = search;
    rows[i] = obj;
  }
  return aq.from(rows);
}

function legacyFilterTableBySearch(aqTable, statementFilter, caseSensitive = false) {
  if (!aqTable.columnNames().includes("_search")) return aqTable;
  if (!statementFilter || String(statementFilter).trim() === "") return aqTable;

  const filter = caseSensitive ? normCaseSensitive(statementFilter) : normCaseInsensitive(statementFilter);

  return aqTable.filter(
    aq.escape(d => {
      const raw = d._search;
      if (raw == null) return false;
      const normalized = caseSensitive ? normCaseSensitive(raw) : normCaseInsensitive(raw);
      return normalized.includes(filter);
    })
  );
}

function optimizedFilterTableBySearch(aqTable, statementFilter, caseSensitive = false) {
  if (!aqTable.columnNames().includes("_search")) return aqTable;
  if (!statementFilter || String(statementFilter).trim() === "") return aqTable;

  const filter = caseSensitive ? normCaseSensitive(statementFilter) : normCaseInsensitive(statementFilter);

  if (!caseSensitive) {
    return aqTable.filter(
      aq.escape(d => {
        const raw = d._search;
        if (raw == null) return false;
        return String(raw).includes(filter);
      })
    );
  }

  return aqTable.filter(
    aq.escape(d => {
      const raw = d._search;
      if (raw == null) return false;
      const normalized = normCaseSensitive(raw);
      return normalized.includes(filter);
    })
  );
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
  samples.sort((a,b)=>a-b);
  return samples[Math.floor(samples.length / 2)];
}

const out = [];
for (const cols of COL_SERIES) {
  const table = buildTable(cols);

  const legacyMs = timeRun(() => legacyFilterTableBySearch(table, "v42").numRows());
  const newMs = timeRun(() => optimizedFilterTableBySearch(table, "v42").numRows());

  out.push({
    cols,
    legacy_ms: Number(legacyMs.toFixed(3)),
    optimized_ms: Number(newMs.toFixed(3)),
    speedup_x: Number((legacyMs / newMs).toFixed(2))
  });
}

console.table(out);
