import { generateOptionsForBudgetManagementBarGraph } from "../src/pages/budgetManagement/graphs/callbacks.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function getSeries(options, name) {
  return options.series.find((series) => series.name === name);
}

const rows = [
  {
    PartNumber: "A",
    "Qty 2025": 10,
    "Amount 2025": 100,
    "LTA 2025": 1,
    "TOKEN 2025": 2,
    "TOKEN1 2025": 3,
    "RM 2025": 4,
    "PRICE ERROR 2025": 5,
    "TECHNICAL MODIF 2025": 6,
    "Qty 2026": 20,
    "Amount 2026": 200,
    "LTA 2026": 2,
    "TOKEN 2026": 3,
    "TOKEN1 2026": 4,
    "RM 2026": 5,
    "PRICE ERROR 2026": 6,
    "TECHNICAL MODIF 2026": 7,
  },
  {
    PartNumber: "B",
    "Qty 2025": 1,
    "Amount 2025": 10,
    "LTA 2025": 1,
    "TOKEN 2025": 1,
    "TOKEN1 2025": 1,
    "RM 2025": 1,
    "PRICE ERROR 2025": 1,
    "TECHNICAL MODIF 2025": 1,
    "Qty 2026": 2,
    "Amount 2026": 20,
    "LTA 2026": 2,
    "TOKEN 2026": 2,
    "TOKEN1 2026": 2,
    "RM 2026": 2,
    "PRICE ERROR 2026": 2,
    "TECHNICAL MODIF 2026": 2,
  },
];

const result = generateOptionsForBudgetManagementBarGraph(rows, "Budget Bars", "#ffffff");
assert(result.ok === true, `expected ok=true, got ${result?.error?.message}`);

const options = result.data;
assert(options.title.text === "Budget Bars", "expected custom title to reach the builder.");
assert(options.backgroundColor === "#ffffff", "expected custom backgroundColor to reach the builder.");
assert(JSON.stringify(options.xAxis.data) === JSON.stringify(["2025", "2026"]), "expected sorted unique years.");
assert(getSeries(options, "Qty").data.join(",") === "11,22", "expected Qty series to aggregate by year.");
assert(getSeries(options, "PRICE ERROR").data.join(",") === "6,8", "expected PRICE ERROR series to use the final year suffix.");
assert(getSeries(options, "TECHNICAL MODIF").data.join(",") === "7,9", "expected TECHNICAL MODIF series to be present.");
assert(getSeries(options, "TOKEN1").data.join(",") === "4,6", "expected TOKEN1 series to be present.");
assert(!options.xAxis.data.includes("ERROR"), "PRICE ERROR must not create ERROR as a year.");
assert(!options.xAxis.data.includes("MODIF"), "TECHNICAL MODIF must not create MODIF as a year.");

const emptyResult = generateOptionsForBudgetManagementBarGraph([]);
assert(emptyResult.ok === true, `empty rows should return empty options: ${emptyResult?.error?.message}`);
assert(emptyResult.data.xAxis.data.length === 0, "empty rows should produce no year categories.");

const invalidResult = generateOptionsForBudgetManagementBarGraph([{ PartNumber: "A" }]);
assert(invalidResult.ok === false, "rows without yearly budget columns should fail validation.");

console.log("PASS budgetManagement bar graph options smoke test");
