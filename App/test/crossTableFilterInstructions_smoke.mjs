import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { test } from "node:test";
import * as aq from "arquero";
globalThis.aq = aq;
globalThis.window = { aq };

const { selectRowAndApplyCellFilters, toggleRowSelectionContext } = await import("../src/functions/callbacks/tables/grid_callbacks.js");
const { applyFilters } = await import("../src/functions/operations/application/operation_application.js");
const { computeFilters } = await import("../src/functions/operations/computation/operation_computation.js");
const { unwrapSync } = await import("../src/functions/utils.js");
const { getCellFilterTargets } = await import("../src/functions/utilities/filter_instruction_utilities.js");

const instructions = {
  positionsView: { employeeId: "employee_id", department: "department_code" },
  auditTable: { employeeId: "personId" },
  employeesView: { employeeId: "employeeId" },
};
const click = { target: { closest: () => null } };
const nextTick = () => new Promise(resolve => setTimeout(resolve, 0));

function classList() {
  const classes = new Set();
  return {
    add: (...names) => names.forEach(name => classes.add(name)),
    remove: (...names) => names.forEach(name => classes.delete(name)),
    contains: name => classes.has(name),
  };
}

function fixture(filterInstructions = instructions) {
  const rows = [];
  const table = { element: { id: "sourceTable" }, getSelectedRows: () => rows.filter(row => row.isSelected()) };
  for (const [index, data] of [{ employeeId: 7, department: " Sales ", name: "Ana" }, { employeeId: 0, department: "QA", name: "Luis" }].entries()) {
    let selected = false;
    const cells = Object.entries(data).map(([field, value]) => {
      const element = { classList: classList() };
      return { getField: () => field, getValue: () => value, getElement: () => element };
    });
    rows.push({
      getIndex: () => index,
      getTable: () => table,
      getCells: () => cells,
      isSelected: () => selected,
      select: () => { selected = true; },
      deselect: () => { selected = false; },
    });
  }
  let opId = 0;
  const baseReads = [];
  const hooks = [];
  const tablesStates = { op: [], getOpCounter: () => ++opId };
  for (const tableId of ["positionsBase", "auditTable"]) {
    Object.defineProperty(tablesStates, tableId, { get() { baseReads.push(tableId); return null; } });
  }
  const ctx = {
    sourceTableId: "sourceTable", filterInstructions, tablesStates, registry: {},
    tableData: {
      bases: { positionsBase: {}, auditTable: {} },
      views: {
        positionsView: { tableId: "positionsView", sourceTableId: "positionsBase" },
        employeesView: { tableId: "employeesView", sourceTableId: "positionsBase" },
      },
    },
    options: { sourceTable: { hooks: [{
      when: "afterStyleApplication",
      callback: payload => {
        assert.ok(payload.operations.every(op => tablesStates.op.includes(op)));
        hooks.push(payload);
        return { ok: true };
      },
    }] } },
  };
  return { ctx, rows, baseReads, hooks };
}

function filters(f, targetTableId) {
  return unwrapSync(computeFilters(f.ctx.tablesStates.op, targetTableId));
}

function selectedFields(row) {
  return row.getCells().filter(cell => cell.getElement().classList.contains("tabulator-selected")).map(cell => cell.getField());
}

function filteredPositionIds(f) {
  const target = aq.from([
    { id: 1, employee_id: 7, department_code: "Sales" },
    { id: 2, employee_id: 7, department_code: "QA" },
    { id: 3, employee_id: 8, department_code: "Sales" },
    { id: 4, employee_id: 0, department_code: "QA" },
  ]);
  return unwrapSync(applyFilters(f.ctx.tablesStates.op, "positionsView", target)).objects().map(row => row.id);
}

test("normal click filters renamed fields across targets and styles only source cells", async () => {
  const f = fixture();
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
  assert.deepEqual(filters(f, "positionsView"), { employee_id: 7, department_code: "Sales" });
  assert.deepEqual(filters(f, "auditTable"), { personId: 7 });
  assert.deepEqual(filters(f, "employeesView"), { employeeId: 7 });
  assert.deepEqual(filteredPositionIds(f), [1]);
  assert.deepEqual(selectedFields(f.rows[0]), ["employeeId", "department"]);
  const styles = f.ctx.tablesStates.op.filter(op => op.kind === "set-style" && op.payload.scope === "cell");
  assert.deepEqual(styles.map(op => [op.tableId, op.payload.colKey]), [["sourceTable", "employeeId"], ["sourceTable", "department"]]);
  const employeeFilter = f.ctx.tablesStates.op.find(op => op.kind === "set-filter" && op.payload.field === "employee_id");
  assert.equal(employeeFilter.payload.raw, 7);
  assert.equal(employeeFilter.payload.sourceTableId, "sourceTable");
  assert.equal(f.hooks.length, 1);
  assert.equal(f.hooks[0].filterInstructions, instructions);
  assert.deepEqual(f.baseReads, [], "refresh must be deferred until after the click");
  await nextTick();
  assert.deepEqual(f.baseReads.sort(), ["auditTable", "positionsBase"], "resolve target keys to bases and refresh shared bases once, safely skipping unloaded data");
});

test("clicking the selected row again clears mapped filters and restores target rows", async () => {
  const f = fixture();
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
  for (const target of Object.keys(instructions)) assert.deepEqual(filters(f, target), {});
  assert.deepEqual(filteredPositionIds(f), [1, 2, 3, 4]);
  assert.equal(f.rows[0].isSelected(), false);
  assert.deepEqual(selectedFields(f.rows[0]), []);
  assert.equal(f.ctx.tablesStates.op.filter(op => op.kind === "remove-filter").length, 4);
  await nextTick();
});

test("switching rows replaces every mapped filter and preserves zero values", async () => {
  const f = fixture();
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
  const firstGroupLength = f.ctx.tablesStates.op.length;
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[1]], f.ctx));
  assert.equal(f.rows[0].isSelected(), false);
  assert.deepEqual(selectedFields(f.rows[0]), []);
  assert.deepEqual(filters(f, "positionsView"), { employee_id: 0, department_code: "QA" });
  assert.deepEqual(filteredPositionIds(f), [4]);
  const switchOps = f.ctx.tablesStates.op.slice(firstGroupLength);
  assert.equal(switchOps.filter(op => op.kind === "remove-filter").length, 4);
  assert.equal(switchOps.filter(op => op.kind === "set-filter").length, 4);
  assert.equal(new Set(switchOps.map(op => op.groupId)).size, 1, "row switching stays one undo group");
  assert.deepEqual(unwrapSync(computeFilters(f.ctx.tablesStates.op.slice(0, firstGroupLength), "positionsView")), { employee_id: 7, department_code: "Sales" });
  await nextTick();
});

test("Ctrl-click deselection clears mapped filters and schedules target refresh", async () => {
  const f = fixture();
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
  await nextTick();
  f.baseReads.length = 0;
  unwrapSync(await toggleRowSelectionContext([click, f.rows[0]], f.ctx));
  for (const target of Object.keys(instructions)) assert.deepEqual(filters(f, target), {});
  assert.deepEqual(filteredPositionIds(f), [1, 2, 3, 4]);
  assert.deepEqual(selectedFields(f.rows[0]), []);
  assert.equal(f.rows[0].isSelected(), false);
  assert.equal(f.hooks.length, 2);
  assert.equal(f.hooks[1].appliedFilters, true);
  await nextTick();
  assert.deepEqual(f.baseReads.sort(), ["auditTable", "positionsBase"]);
});

test("Ctrl-click selection keeps current filters until a normal click selects that row", async () => {
  const f = fixture();
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
  unwrapSync(await toggleRowSelectionContext([click, f.rows[1]], f.ctx));
  assert.deepEqual(filteredPositionIds(f), [1]);
  assert.deepEqual(selectedFields(f.rows[1]), []);
  assert.equal(f.hooks[1].appliedFilters, false);
  unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[1]], f.ctx));
  assert.deepEqual(filteredPositionIds(f), [4]);
  assert.equal(f.rows[0].isSelected(), false);
  assert.deepEqual(selectedFields(f.rows[1]), ["employeeId", "department"]);
  await nextTick();
});

test("empty mappings, input clicks, and other source tables leave filters untouched", async () => {
  for (const mapping of [{}, { positionsView: {} }]) {
    const f = fixture(mapping);
    unwrapSync(await selectRowAndApplyCellFilters([click, f.rows[0]], f.ctx));
    assert.equal(f.rows[0].isSelected(), false);
    assert.deepEqual(f.ctx.tablesStates.op, []);
    unwrapSync(await toggleRowSelectionContext([click, f.rows[0]], f.ctx));
    assert.equal(f.rows[0].isSelected(), true, "Ctrl-click remains available without filters");
    await nextTick();
  }
  for (const callback of [selectRowAndApplyCellFilters, toggleRowSelectionContext]) {
    const f = fixture();
    unwrapSync(await callback([{ target: { closest: () => ({}) } }, f.rows[0]], f.ctx));
    unwrapSync(await callback([click, f.rows[0]], { ...f.ctx, sourceTableId: "anotherTable" }));
    assert.deepEqual(f.ctx.tablesStates.op, []);
  }
});

test("invalid or legacy mappings fail before changing selection or operations", async () => {
  for (const mapping of [[], { employeeId: ["positionsView"] }, { positionsView: null }, { positionsView: "employee_id" }, { positionsView: { employeeId: [] } }, { positionsView: { employeeId: " " } }, { " ": { employeeId: "id" } }]) {
    for (const callback of [selectRowAndApplyCellFilters, toggleRowSelectionContext]) {
      const f = fixture(mapping);
      const result = await callback([click, f.rows[0]], f.ctx);
      assert.equal(result.ok, false, JSON.stringify(mapping));
      assert.equal(f.rows[0].isSelected(), false);
      assert.deepEqual(f.ctx.tablesStates.op, []);
    }
  }
});

test("legacy HTML callbacks apply and clear the same target column mappings", async (t) => {
  // Isolate the two callbacks from obsolete database imports in this unused module.
  const moduleURL = new URL("../src/functions/callbacks/tables/table_callbacks_html.js", import.meta.url);
  const source = await readFile(moduleURL, "utf8");
  const callbackSource = source.slice(source.indexOf("export async function selectRowAndApplyCellFilters("), source.indexOf("export function toggleRowSelection("));
  const imports = [
    `import * as utils from ${JSON.stringify(new URL("../src/functions/utils.js", import.meta.url).href)};`,
    `import { getCellFilterTargets } from ${JSON.stringify(new URL("../src/functions/utilities/filter_instruction_utilities.js", import.meta.url).href)};`,
    `import { makeSetRowStyleOp, makeRemoveRowStyleOp, makeSetCellStyleOp, makeRemoveCellStyleOp } from ${JSON.stringify(new URL("../src/functions/operations/generation/style_ops.js", import.meta.url).href)};`,
    `import { makeSetCellFilterToTargetTableOp, makeRemoveCellFilterToTargetTableOp } from ${JSON.stringify(new URL("../src/functions/operations/generation/filter_ops.js", import.meta.url).href)};`,
  ].join("\n");
  const html = await import(`data:text/javascript,${encodeURIComponent(imports + "\n" + callbackSource)}`);
  t.mock.method(console, "log", () => {});
  let opId = 0;
  const tablesStates = { op: [], getOpCounter: () => ++opId };
  const cells = Object.entries({ employeeId: "7", department: " Sales ", name: "Ana" }).map(([col, textContent]) => ({ dataset: { col }, textContent, classList: classList() }));
  const row = {
    rowIndex: 1, classList: classList(),
    querySelectorAll: selector => selector === "td" ? cells : cells.filter(cell => cell.classList.contains("selected")),
  };
  const table = { id: "sourceTable", querySelectorAll: () => row.classList.contains("selected") ? [row] : [] };
  const event = { target: { closest: selector => ({ tr: row, table })[selector] ?? null } };
  for (const clear of [html.selectRowAndApplyCellFilters, html.toggleRowSelectionContext]) {
    await html.selectRowAndApplyCellFilters(event, table.id, instructions, tablesStates, {});
    assert.deepEqual(unwrapSync(computeFilters(tablesStates.op, "positionsView")), { employee_id: "7", department_code: "sales" });
    assert.deepEqual(unwrapSync(computeFilters(tablesStates.op, "auditTable")), { personId: "7" });
    assert.deepEqual(cells.filter(cell => cell.classList.contains("selected")).map(cell => cell.dataset.col), ["employeeId", "department"]);
    await clear(event, table.id, instructions, tablesStates, {});
    for (const target of Object.keys(instructions)) assert.deepEqual(unwrapSync(computeFilters(tablesStates.op, target)), {});
    assert.equal(row.classList.contains("selected"), false);
  }
});

test("every page profile uses the target-table mapping contract", async () => {
  const pagesURL = new URL("../src/pages/", import.meta.url);
  let count = 0;
  for (const page of await readdir(pagesURL, { withFileTypes: true })) {
    if (!page.isDirectory()) continue;
    if (!(await readdir(new URL(`${page.name}/`, pagesURL))).includes("table_behavior_profiles.js")) continue;
    // Load only configuration exports: unrelated page callbacks may require Electron
    // or modules missing from this checkout (budgetScenarioLoads/queryWrappers.js).
    const source = await readFile(new URL(`${page.name}/table_behavior_profiles.js`, pagesURL), "utf8");
    const declarations = source.match(/^export const filterInstructions\w* = (?:\{[\s\S]*?\};|filterInstructions\w*;)/gm) ?? [];
    assert.ok(declarations.length > 0, page.name);
    const profile = await import(`data:text/javascript,${encodeURIComponent(declarations.join("\n"))}`);
    for (const [name, mapping] of Object.entries(profile)) {
      if (!name.startsWith("filterInstructions")) continue;
      const result = getCellFilterTargets(mapping);
      assert.equal(result.ok, true, `${page.name}.${name}: ${result.error?.message}`);
      count++;
    }
  }
  assert.ok(count >= 20, "checked all existing page profiles");
  const employeeProfile = await import("../src/pages/employeeLinkPositions/table_behavior_profiles.js");
  assert.deepEqual(employeeProfile.filterInstructionsTableEmployees, { employeePositionsView: { employeeId: "employeeId" } });
});
