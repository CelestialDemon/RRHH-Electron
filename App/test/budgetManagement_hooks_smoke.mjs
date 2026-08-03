function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertOk(result, label) {
  assert(result && result.ok === true, `${label}: expected ok=true.`);
  assert(result.data && typeof result.data.objects === "function", `${label}: expected Arquero table data.`);
}

function assertFail(result, expectedMessagePart, label) {
  assert(result && result.ok === false, `${label}: expected ok=false.`);
  const msg = String(result?.error?.message ?? "");
  assert(msg.includes(expectedMessagePart), `${label}: expected '${expectedMessagePart}' in '${msg}'.`);
}

function assertFirstRow(result, expected, label) {
  const row = result.data.objects()[0] ?? {};
  for (const [k, v] of Object.entries(expected)) {
    assert(row[k] === v, `${label}: expected first row ${k}=${v}, got ${row[k]}.`);
  }
}

async function main() {
  const aq = await import("arquero");
  const {
    orderDtBudgetPriceChangesByPartFromDateAndIdDefta,
    orderDtBudgetQtyChangesByFromDateAndIdDeftaParts,
    orderDtBudgetPriceByIdDeftaPartsAndDate,
    orderDtBudgetQtyByIdDeftaPartsAndDate,
  } = await import("../src/pages/budgetManagement/callbacks/hooks.js");

  // Positive: price changes sort by IdDeftaParts then FromDate.
  const dtBudgetPriceChanges = aq.from([
    { IdDeftaParts: 2, FromDate: "2025-02-01" },
    { IdDeftaParts: 1, FromDate: "2025-01-01" },
    { IdDeftaParts: 1, FromDate: "2024-01-01" },
  ]);
  const r1 = orderDtBudgetPriceChangesByPartFromDateAndIdDefta({ dtBudgetPriceChanges });
  assertOk(r1, "price changes positive");
  assertFirstRow(r1, { IdDeftaParts: 1, FromDate: "2024-01-01" }, "price changes positive");

  // Positive: applied price changes can arrive through the dynamic tableId key
  // and use Date instead of FromDate.
  const dtBudgetPriceChangesApp = aq.from([
    { IdDeftaParts: 2, Date: "2025-02-01" },
    { IdDeftaParts: 1, Date: "2025-01-01" },
    { IdDeftaParts: 1, Date: "2024-01-01" },
  ]);
  const r2 = orderDtBudgetPriceChangesByPartFromDateAndIdDefta({
    tableId: "dtBudgetPriceChangesApp",
    dtBudgetPriceChangesApp,
  });
  assertOk(r2, "price changes app positive");
  assertFirstRow(r2, { IdDeftaParts: 1, Date: "2024-01-01" }, "price changes app positive");

  // Positive: qty changes sort by IdDeftaParts then FromDate.
  const dtBudgetQtyChanges = aq.from([
    { IdDeftaParts: 3, FromDate: "2025-01-01" },
    { IdDeftaParts: 2, FromDate: "2024-01-01" },
    { IdDeftaParts: 1, FromDate: "2024-01-01" },
  ]);
  const r3 = orderDtBudgetQtyChangesByFromDateAndIdDeftaParts({ dtBudgetQtyChanges });
  assertOk(r3, "qty changes positive");
  assertFirstRow(r3, { IdDeftaParts: 1, FromDate: "2024-01-01" }, "qty changes positive");

  // Negative: qty changes invalid table type.
  const r4 = orderDtBudgetQtyChangesByFromDateAndIdDeftaParts({ dtBudgetQtyChanges: [] });
  assertFail(r4, "not a valid Arquero table", "qty changes invalid type");

  // Positive: price sort by IdDeftaParts then Date.
  const dtBudgetPrice = aq.from([
    { IdDeftaParts: 3, Date: "2026-02-01", Price: 10 },
    { IdDeftaParts: 2, Date: "2025-01-01", Price: 11 },
    { IdDeftaParts: 2, Date: "2024-01-01", Price: 12 },
  ]);
  const r5 = orderDtBudgetPriceByIdDeftaPartsAndDate({ dtBudgetPrice });
  assertOk(r5, "price positive");
  assertFirstRow(r5, { IdDeftaParts: 2, Date: "2024-01-01" }, "price positive");

  // Negative: price missing required Date.
  const dtBudgetPriceMissingDate = aq.from([{ IdDeftaParts: 1, FromDate: "2024-01-01" }]);
  const r6 = orderDtBudgetPriceByIdDeftaPartsAndDate({ dtBudgetPrice: dtBudgetPriceMissingDate });
  assertFail(r6, "missing required fields", "price missing field");

  // Positive: qty sort by IdDeftaParts then Date.
  const dtBudgetQty = aq.from([
    { IdDeftaParts: 2, Date: "2026-02-01", Qty: 100 },
    { IdDeftaParts: 1, Date: "2025-01-01", Qty: 110 },
    { IdDeftaParts: 1, Date: "2024-01-01", Qty: 120 },
  ]);
  const r7 = orderDtBudgetQtyByIdDeftaPartsAndDate({ dtBudgetQty });
  assertOk(r7, "qty positive");
  assertFirstRow(r7, { IdDeftaParts: 1, Date: "2024-01-01" }, "qty positive");

  // Negative: invalid context object.
  const r8 = orderDtBudgetQtyByIdDeftaPartsAndDate(null);
  assertFail(r8, "Invalid context object", "qty invalid ctx");

  console.log("PASS budgetManagement hooks smoke test");
}

await main();
