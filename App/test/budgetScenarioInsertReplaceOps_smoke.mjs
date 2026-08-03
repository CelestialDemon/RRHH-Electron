import * as aq from "arquero";
import {
  insertOrReplaceQtyOnDtBudgetQty,
  insertOrReplacePriceOnDtBudgetPrice,
} from "../src/functions/callbacks/actions/budget_operations_callbacks.js";
import { loadDtBudgetQuantityQuery } from "../src/queries/budgetScenarioLoads/queries.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function makeTablesStates(tableId, table) {
  let opCounter = 0;
  return {
    [tableId]: table,
    op: [],
    getOpCounter: () => ++opCounter,
  };
}

assert(loadDtBudgetQuantityQuery.includes("bq.IdBudget"), "qty loader: expected IdBudget to be selected");

const qtyTableId = "dtBudgetQty";
const qtyWithoutBudgetColumn = aq.from([
  { _id: 1, IdDeftaParts: 10, Date: "2026-01-01", Qty: 10000, IdQtySourceType: 2 },
]);
const qtyStates = makeTablesStates(qtyTableId, qtyWithoutBudgetColumn);
const qtyResult = insertOrReplaceQtyOnDtBudgetQty(
  "group-qty",
  qtyTableId,
  qtyStates,
  5,
  10,
  "2026-01-01",
  "2026-01-01",
  10511,
  2,
);

assert(qtyResult?.ok === true, qtyResult?.error?.message ?? "qty: expected ok=true");
assert(qtyResult.data.operations.length === 1, "qty: expected one operation");
assert(qtyResult.data.operations[0].kind === "set-cell", `qty: expected set-cell, got ${qtyResult.data.operations[0].kind}`);
assert(qtyResult.data.operations[0].payload.rowKey === 1, "qty: expected existing row key");
assert(qtyResult.data.operations[0].payload.colKey === "Qty", "qty: expected Qty column");
assert(qtyResult.data.operations[0].payload.newValue === 10511, "qty: expected replacement value");

const priceTableId = "dtBudgetPrice";
const priceWithBudgetColumn = aq.from([
  { _id: 1, IdBudget: 5, IdDeftaParts: 10, Date: "2026-01-01", Price: 0.63, IdPriceSourceType: 2 },
]);
const priceStates = makeTablesStates(priceTableId, priceWithBudgetColumn);
const priceResult = insertOrReplacePriceOnDtBudgetPrice(
  "group-price",
  priceTableId,
  priceStates,
  5,
  10,
  "2026-01-01",
  "2026-01-01",
  0.64,
  2,
);

assert(priceResult?.ok === true, priceResult?.error?.message ?? "price: expected ok=true");
assert(priceResult.data.operations.length === 1, "price: expected one operation");
assert(priceResult.data.operations[0].kind === "set-cell", `price: expected set-cell, got ${priceResult.data.operations[0].kind}`);

console.log("PASS budget scenario insert/replace ops smoke test");
