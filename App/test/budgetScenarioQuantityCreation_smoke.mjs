import {
  applyBudgetQtyChangesForOEMPeriodForNewBudgetScenarioQueryParams,
  applyQtyChangesForBudgetPeriodForNewBudgetScenarioQueryParams,
  getCheckNewPartsOnEDIQueryParams,
  getCheckNewPartsOnInvoicesQueryParams,
  getCreateBudgetScenarioQueryParams,
  getCloneBudgetQtyChangesFromOldToNewBudgetScenarioQueryParams,
  getCloneBudgetQtyFromOldToNewBudgetScenarioQueryParams,
  getCloneEDIQuantitiesToNewBudgetQtyQueryParams,
  getCloneOEMQuantitiesToNewBudgetQtyQueryParams,
  getCloneOEMQuantitiesToNewBudgetVolumesQueryParams,
  getCloneRealQuantitiesToNewBudgetQtyQueryParams,
} from "../src/queries/budgetScenarioCreation/queryWrappers.js";
import {
  addNewQtyForBudgetScenario,
  checkAndInsertMissingPartsBeforeQuantityAndPriceImports,
} from "../src/functions/callbacks/actions/budget_operations_callbacks.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertQueryParams(label, result) {
  assert(result?.ok === true, `${label}: ${result?.error?.message ?? "expected ok=true"}`);
  const { sql, params } = result.data;
  assert(typeof sql === "string" && sql.trim().length > 0, `${label}: expected SQL.`);
  assert((sql.match(/\?/g) ?? []).length === params.length, `${label}: SQL placeholders do not match params.`);
  return result.data;
}

const wrapperCases = [
  ["real", getCloneRealQuantitiesToNewBudgetQtyQueryParams(42, "2026-01-01", "2026-01-31")],
  ["edi", getCloneEDIQuantitiesToNewBudgetQtyQueryParams(42, "2026-02-01", "2026-02-02", "2026-02-28")],
  ["budget", getCloneBudgetQtyFromOldToNewBudgetScenarioQueryParams(42, 7, "2026-03-01", "2026-03-31")],
  ["oem-volumes", getCloneOEMQuantitiesToNewBudgetVolumesQueryParams(42, "2026-04-01", "2026-05-01", "2026-05-31", true)],
  ["oem-qty", getCloneOEMQuantitiesToNewBudgetQtyQueryParams(42, "2026-04-01", "2026-05-01", "2026-05-31", false)],
  ["qty-changes", getCloneBudgetQtyChangesFromOldToNewBudgetScenarioQueryParams(42, 7)],
  ["budget-app", applyQtyChangesForBudgetPeriodForNewBudgetScenarioQueryParams(42, "2026-03-01", "2026-03-31")],
  ["oem-app", applyBudgetQtyChangesForOEMPeriodForNewBudgetScenarioQueryParams(42, "2026-05-01", "2026-05-31")],
  ["create", getCreateBudgetScenarioQueryParams("May copy", { dateImported: "2026-04-01", volumesSource: "IHS" }, { dateAnalysis: "2026-02-01" }, "2026-01-01", 1)],
  ["missing-invoice", getCheckNewPartsOnInvoicesQueryParams("2026-01-01", "2026-01-31")],
  ["missing-edi", getCheckNewPartsOnEDIQueryParams("2026-02-02", "2026-02-28", "2026-02-01")],
];

for (const [label, result] of wrapperCases) {
  assertQueryParams(label, result);
}

for (const [label, result] of [wrapperCases[6], wrapperCases[7]]) {
  assert(result.data.sql.includes("INSERT IGNORE INTO BudgetQtyChangesApp"), `${label}: expected duplicate-tolerant insert.`);
  assert(result.data.sql.includes("SELECT DISTINCT"), `${label}: expected duplicate rows from BudgetQty joins to be collapsed.`);
}

const ediParams = wrapperCases[1][1].data.params;
assert(
  JSON.stringify(ediParams) === JSON.stringify([42, "2026-02-01", "2026-02-02", "2026-02-28"]),
  `edi: unexpected params ${JSON.stringify(ediParams)}`,
);

let capturedBatch = null;
const missingPartsReads = [];
globalThis.window = {
  api: {
    async dbExecute(queryParams, read) {
      missingPartsReads.push({ queryParams, read });
      return { ok: true, data: { rows: [] } };
    },
    async dbExecuteBatch(queryParamsArray) {
      capturedBatch = queryParamsArray;
      return { ok: true };
    },
  },
};

const missingPartsResult = await checkAndInsertMissingPartsBeforeQuantityAndPriceImports(
  { fromDate: "2026-01-01", toDate: "2026-01-31" },
  { dateAnalysis: "2026-02-01", fromDate: "2026-02-02", toDate: "2026-02-28" },
);

assert(missingPartsResult?.ok === true, `missing parts: ${missingPartsResult?.error?.message ?? "expected ok=true"}`);
assert(missingPartsReads.length === 2, `missing parts: expected 2 source reads, got ${missingPartsReads.length}.`);
assert(
  JSON.stringify(missingPartsReads[0].queryParams.params) === JSON.stringify(["2026-02-02", "2026-02-28", "2026-02-01"]),
  `missing EDI parts: unexpected params ${JSON.stringify(missingPartsReads[0].queryParams.params)}`,
);
assert(
  JSON.stringify(missingPartsReads[1].queryParams.params) === JSON.stringify(["2026-01-01", "2026-01-31"]),
  `missing invoice parts: unexpected params ${JSON.stringify(missingPartsReads[1].queryParams.params)}`,
);

const allSourcesResult = await addNewQtyForBudgetScenario(
  42,
  7,
  { fromDate: "2026-01-01", toDate: "2026-01-31" },
  { fromDate: "2026-03-01", toDate: "2026-03-31" },
  { dateAnalysis: "2026-02-01", fromDate: "2026-02-02", toDate: "2026-02-28" },
  { dateImported: "2026-04-01", fromDate: "2026-05-01", toDate: "2026-05-31", priorities: "IHS" },
);

assert(allSourcesResult?.ok === true, `all sources: ${allSourcesResult?.error?.message ?? "expected ok=true"}`);
assert(Array.isArray(capturedBatch), "all sources: expected batch execution.");
assert(capturedBatch.length === 10, `all sources: expected 10 batch queries, got ${capturedBatch.length}.`);
assert(capturedBatch[3].sql.includes("BudgetVolumes"), "all sources: expected OEM BudgetVolumes insert before OEM BudgetQty.");
assert(
  JSON.stringify(capturedBatch[3].params) === JSON.stringify([42, 3, "2026-04-01", "2026-05-01", "2026-05-31"]),
  `all sources: unexpected OEM BudgetVolumes params ${JSON.stringify(capturedBatch[3].params)}`,
);
assert(capturedBatch[7].sql.includes("BudgetQtyChangesApp"), "all sources: expected OEM quantity-change app insert.");
assert(capturedBatch[8].sql.includes("IdQtyChangesType = 2"), "all sources: expected ponderation update before coefficient update.");
assert(capturedBatch[9].sql.includes("IdQtyChangesType = 1"), "all sources: expected coefficient update last.");

capturedBatch = null;
const budgetOnlyResult = await addNewQtyForBudgetScenario(
  43,
  7,
  { fromDate: "2026-06-01", toDate: "2026-06-30" },
);

assert(budgetOnlyResult?.ok === true, `budget only: ${budgetOnlyResult?.error?.message ?? "expected ok=true"}`);
assert(capturedBatch?.length === 3, `budget only: expected 3 batch queries, got ${capturedBatch?.length ?? "none"}.`);

console.log("PASS budget scenario quantity creation smoke test");
