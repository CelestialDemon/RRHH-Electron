import {
  getLoadVolumesQueryParams,
  applyQtyChangeToBudgetQueryParams,
  applyQtySettingsOnBudgetQueryParams,
  applyQtySettingsOnBudgetPassingCoefficientsQueryParams,
} from "../src/queries/budgetScenarioOperations/queryWrappers.js";
import { replaceQtyForVehicleInVolumesSourceQueryParams } from "../src/queries/normalTableOperations/queryWrappers.js";
import {
  getBudgetQuantityChangesQueryParams,
  checkExistingBudgetQtyChangeQueryParams,
  getDtResultsQueryParams,
} from "../src/queries/budgetScenarioLoads/queryWrappers.js";
import { getDeleteBudgetScenarioQueryParams } from "../src/queries/budgetScenarioDeletion/queryWrappers.js";

function placeholderCount(sql) {
  return (sql?.match(/\?/g) ?? []).length;
}

function checkPositive(name, result) {
  const ok = !!result?.ok;
  const data = result?.data;

  let sqlNonEmpty = false;
  let qCount = 0;
  let pCount = NaN;
  let aligned = false;

  if (Array.isArray(data)) {
    // Some wrappers (delete flow) return an array of queryParams.
    sqlNonEmpty = data.length > 0 && data.every((qp) => typeof qp?.sql === "string" && qp.sql.trim().length > 0);
    aligned = data.length > 0 && data.every((qp) => placeholderCount(qp.sql) === (Array.isArray(qp?.params) ? qp.params.length : -1));
    qCount = data.reduce((acc, qp) => acc + placeholderCount(qp.sql), 0);
    pCount = data.reduce((acc, qp) => acc + (Array.isArray(qp?.params) ? qp.params.length : 0), 0);
  } else {
    const sql = data?.sql;
    const params = data?.params;
    sqlNonEmpty = typeof sql === "string" && sql.trim().length > 0;
    qCount = placeholderCount(sql);
    pCount = Array.isArray(params) ? params.length : NaN;
    aligned = Number.isFinite(pCount) && qCount === pCount;
  }

  console.log(JSON.stringify({
    name,
    ok,
    sqlNonEmpty,
    qCount,
    pCount,
    aligned,
    error: result?.error?.message ?? null,
  }));

  return ok && sqlNonEmpty && aligned;
}

function checkNegative(name, result) {
  const okFalse = result?.ok === false;
  console.log(JSON.stringify({
    name,
    ok: result?.ok,
    okFalse,
    error: result?.error?.message ?? null,
  }));
  return okFalse;
}

const positives = [
  ["getBudgetQuantityChangesQueryParams", getBudgetQuantityChangesQueryParams(5)],
  ["getLoadVolumesQueryParams", getLoadVolumesQueryParams("2026-05-01")],
  ["getDeleteBudgetScenarioQueryParams", getDeleteBudgetScenarioQueryParams(5)],
  ["replaceQtyForVehicleInVolumesSourceQueryParams", replaceQtyForVehicleInVolumesSourceQueryParams("2026-05-01", "VH-001", "2026-07-01", "12", "IHS")],
  ["checkExistingBudgetQtyChangeQueryParams", checkExistingBudgetQtyChangeQueryParams(5, 2, 10)],
  ["applyQtyChangeToBudgetQueryParams", applyQtyChangeToBudgetQueryParams("2026-05-01", 123)],
  ["applyQtySettingsOnBudgetQueryParams", applyQtySettingsOnBudgetQueryParams(123, 5, "2026-05-01", "2026-05-31")],
  ["applyQtySettingsOnBudgetPassingCoefficientsQueryParams", applyQtySettingsOnBudgetPassingCoefficientsQueryParams(123, 5, 2, "2026-05-01", "2026-05-31")],
  ["getDtResultsQueryParams", getDtResultsQueryParams(5, 3, "2026-05-01", "2026-05-31")],
];

const negatives = [
  ["getLoadVolumesQueryParams(negative)", getLoadVolumesQueryParams("bad-date")],
  ["replaceQtyForVehicleInVolumesSourceQueryParams(negative)", replaceQtyForVehicleInVolumesSourceQueryParams("2026-05-01", "VH-001", "2026-07-01", "abc", "IHS")],
  ["getDtResultsQueryParams(negative)", getDtResultsQueryParams(5, "x", "2026-05-01", "2026-05-31")],
  ["applyQtySettingsOnBudgetQueryParams(extra arg negative)", applyQtySettingsOnBudgetQueryParams(123, 5, 2, "2026-05-01", "2026-05-31")],
];

let failed = 0;
for (const [name, res] of positives) {
  if (!checkPositive(name, res)) failed++;
}
for (const [name, res] of negatives) {
  if (!checkNegative(name, res)) failed++;
}

if (failed > 0) {
  console.error(`SMOKE_FAIL=${failed}`);
  process.exit(1);
}

console.log("SMOKE_OK");
