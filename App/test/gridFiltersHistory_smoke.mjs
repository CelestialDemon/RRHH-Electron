import test from "node:test";
import assert from "node:assert/strict";

import {
  makeClearGridFilterOp,
  makeSetGridFilterOp,
} from "../src/functions/operations/generation/grid_ops.js";
import {
  allGridFilterOperationTypes,
  allOperationTypes,
} from "../src/functions/operations/generation/all_operation_types.js";
import {computeGridFilters} from "../src/functions/operations/computation/operation_computation.js";
import {applyGridFilters} from "../src/functions/operations/application/operation_application.js";
import {
  handleOpsWithGridFilterOperations,
  historyReRenderingOrchestrator,
} from "../src/functions/utilities/history_utilities.js";
import {
  redoOperations,
  undoOperations,
} from "../src/functions/utilities/operation_utilities.js";


class FakeHTMLElement {}
globalThis.HTMLElement = FakeHTMLElement;


function makeFakeGrid() {
  const state = {
    clearCalls: [],
    filter: undefined,
  };

  return {
    state,
    element: new FakeHTMLElement(),
    setData() {},
    destroy() {},
    setFilter(filter) {
      state.filter = filter;
    },
    clearFilter(includeHeaderFilters) {
      state.filter = undefined;
      state.clearCalls.push(includeHeaderFilters);
    },
  };
}


function makeOrchestratorArgs(tablesStates, registry) {
  return {
    tablesStates,
    tableData: {bases: {}, views: {}},
    registry,
    tablesInformation: {},
    behaviors: {},
  };
}


test("grid-filter factories validate and preserve Set-based instructions", () => {
  const statuses = new Set(["active", "pending"]);
  const operation = makeSetGridFilterOp(
    " filter-group ",
    " 1 ",
    " employees-grid ",
    {status: statuses},
    false
  );

  assert.equal(allOperationTypes.has("set-grid-filter"), true);
  assert.equal(allOperationTypes.has("clear-grid-filter"), true);
  assert.deepEqual(
    allGridFilterOperationTypes,
    new Set(["set-grid-filter", "clear-grid-filter"])
  );
  assert.deepEqual(operation, {
    kind: "set-grid-filter",
    gridId: "employees-grid",
    groupId: "filter-group",
    opId: "1",
    payload: {
      filterInstructions: {status: statuses},
      includeFields: false,
    },
  });
  assert.deepEqual(
    makeClearGridFilterOp(" clear-group ", 2, " employees-grid "),
    {
      kind: "clear-grid-filter",
      gridId: "employees-grid",
      groupId: "clear-group",
      opId: 2,
    }
  );

  assert.equal(makeSetGridFilterOp("g", "1", "grid", {}, true), null);
  assert.equal(makeSetGridFilterOp("g", "1", "grid", {status: ["active"]}, true), null);
  assert.equal(makeSetGridFilterOp("g", "1", "grid", {status: statuses}, "yes"), null);
  assert.equal(makeSetGridFilterOp("g", {}, "grid", {status: statuses}, true), null);
});


test("grid-filter computation returns the last set or clear operation", () => {
  const firstSet = makeSetGridFilterOp(
    "group-1",
    "1",
    "grid",
    {department: new Set(["engineering"])},
    true
  );
  const clear = makeClearGridFilterOp("group-2", "2", "grid");

  assert.deepEqual(computeGridFilters([], " grid "), {ok: true, data: undefined});
  assert.deepEqual(
    computeGridFilters([firstSet, {kind: "set-filter"}, clear], "grid"),
    {ok: true, data: clear}
  );
  assert.equal(
    computeGridFilters([
      {
        kind: "set-grid-filter",
        gridId: "grid",
        payload: {filterInstructions: {department: ["engineering"]}, includeFields: true},
      },
    ], "grid").ok,
    false
  );
});


test("grid-filter application includes or excludes Set values and clears all filters", () => {
  const grid = makeFakeGrid();
  const registry = {
    getGrid(gridId) {
      assert.equal(gridId, "grid");
      return {ok: true, data: grid};
    },
  };
  const include = makeSetGridFilterOp(
    "group-1",
    "1",
    "grid",
    {
      department: new Set(["engineering"]),
      status: new Set(["active"]),
    },
    true
  );

  assert.deepEqual(applyGridFilters([include], " grid ", registry), {ok: true, data: grid});
  assert.equal(grid.state.filter({department: "engineering", status: "active"}), true);
  assert.equal(grid.state.filter({department: "engineering", status: "inactive"}), false);
  assert.equal(grid.state.filter({department: "sales", status: "active"}), false);

  const exclude = makeSetGridFilterOp(
    "group-2",
    "2",
    "grid",
    {department: new Set(["engineering"])},
    false
  );
  assert.deepEqual(applyGridFilters([include, exclude], "grid", registry), {ok: true, data: grid});
  assert.equal(grid.state.filter({department: "engineering"}), false);
  assert.equal(grid.state.filter({department: "sales"}), true);

  const clear = makeClearGridFilterOp("group-3", "3", "grid");
  assert.deepEqual(applyGridFilters([include, clear], "grid", registry), {ok: true, data: grid});
  assert.deepEqual(grid.state.clearCalls, [true]);

  assert.deepEqual(applyGridFilters([], "grid", registry), {ok: true, data: grid});
  assert.deepEqual(grid.state.clearCalls, [true, true]);
});


test("grid-filter history recomputes from the current operation buffer", async () => {
  const grid = makeFakeGrid();
  const registry = {getGrid: () => ({ok: true, data: grid})};
  const initialFilter = makeSetGridFilterOp(
    "group-1",
    "1",
    "grid",
    {status: new Set(["active", "pending"])},
    true
  );
  const replacementFilter = makeSetGridFilterOp(
    "group-2",
    "2",
    "grid",
    {status: new Set(["pending"])},
    true
  );
  const tablesStates = {
    op: [initialFilter, replacementFilter],
    stackRedo: [],
  };
  const orchestratorArgs = makeOrchestratorArgs(tablesStates, registry);

  assert.deepEqual(
    handleOpsWithGridFilterOperations({
      operations: [replacementFilter],
      tablesStates,
      registry,
      how: "redo",
    }),
    {ok: true}
  );
  assert.equal(grid.state.filter({status: "active"}), false);
  assert.equal(grid.state.filter({status: "pending"}), true);

  const undone = undoOperations(tablesStates);
  assert.deepEqual(undone, {ok: true, data: [replacementFilter]});
  assert.deepEqual(
    await historyReRenderingOrchestrator({
      ...orchestratorArgs,
      operations: undone.data,
      how: "undo",
    }),
    {ok: true}
  );
  assert.equal(grid.state.filter({status: "active"}), true);
  assert.equal(grid.state.filter({status: "pending"}), true);

  const redone = redoOperations(tablesStates);
  assert.deepEqual(redone, {ok: true, data: [replacementFilter]});
  assert.deepEqual(
    await historyReRenderingOrchestrator({
      ...orchestratorArgs,
      operations: redone.data,
      how: "redo",
    }),
    {ok: true}
  );
  assert.equal(grid.state.filter({status: "active"}), false);
  assert.equal(grid.state.filter({status: "pending"}), true);
});


test("redo computes from the supplied history chunk", () => {
  const grid = makeFakeGrid();
  const registry = {getGrid: () => ({ok: true, data: grid})};
  const redoneFilter = makeSetGridFilterOp(
    "group-2",
    2,
    "grid",
    {status: new Set(["pending"])},
    true
  );
  const unrelatedBufferFilter = makeSetGridFilterOp(
    "group-1",
    1,
    "grid",
    {status: new Set(["active"])},
    true
  );

  assert.deepEqual(
    handleOpsWithGridFilterOperations({
      operations: [redoneFilter],
      tablesStates: {op: [unrelatedBufferFilter]},
      registry,
      how: "redo",
    }),
    {ok: true}
  );
  assert.equal(grid.state.filter({status: "pending"}), true);
  assert.equal(grid.state.filter({status: "active"}), false);
});


test("undoing the first grid filter clears the grid", async () => {
  const grid = makeFakeGrid();
  const registry = {getGrid: () => ({ok: true, data: grid})};
  const operation = makeSetGridFilterOp(
    "group-1",
    "1",
    "grid",
    {status: new Set(["active"])},
    true
  );
  const tablesStates = {op: [operation], stackRedo: []};

  const undone = undoOperations(tablesStates);
  assert.deepEqual(
    await historyReRenderingOrchestrator({
      ...makeOrchestratorArgs(tablesStates, registry),
      operations: undone.data,
      how: "undo",
    }),
    {ok: true}
  );
  assert.deepEqual(grid.state.clearCalls, [true]);
});


test("undoing a clear-grid-filter restores the preceding filter", async () => {
  const grid = makeFakeGrid();
  const registry = {getGrid: () => ({ok: true, data: grid})};
  const filter = makeSetGridFilterOp(
    "group-1",
    1,
    "grid",
    {status: new Set(["active"])},
    true
  );
  const clear = makeClearGridFilterOp("group-2", 2, "grid");
  const tablesStates = {op: [filter, clear], stackRedo: []};

  assert.deepEqual(applyGridFilters(tablesStates.op, "grid", registry), {ok: true, data: grid});
  assert.deepEqual(grid.state.clearCalls, [true]);

  const undone = undoOperations(tablesStates);
  assert.deepEqual(
    await historyReRenderingOrchestrator({
      ...makeOrchestratorArgs(tablesStates, registry),
      operations: undone.data,
      how: "undo",
    }),
    {ok: true}
  );
  assert.equal(grid.state.filter({status: "active"}), true);
  assert.equal(grid.state.filter({status: "inactive"}), false);
});
