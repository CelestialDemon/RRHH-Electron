import test from "node:test";
import assert from "node:assert/strict";

import {
  computeGridCellValueSet,
  computeInverseGridCellValueSet,
} from "../src/functions/operations/computation/operation_computation.js";
import {makeSetGridCellValueOp} from "../src/functions/operations/generation/grid_ops.js";
import {
  allMutableGridOperationTypes,
  allOperationTypes,
} from "../src/functions/operations/generation/all_operation_types.js";
import {applyGridCellValueMutations} from "../src/functions/operations/application/operation_application.js";
import {
  handleOpsWithMutableGridOperations,
  historyReRenderingOrchestrator,
} from "../src/functions/utilities/history_utilities.js";
import {
  redoOperations,
  undoOperations,
} from "../src/functions/utilities/operation_utilities.js";


class FakeHTMLElement {}
globalThis.HTMLElement = FakeHTMLElement;


const makeGridOperation = ({
  opId,
  gridId = "competenceMatrix",
  rowKey,
  colKey,
  oldValue,
  newValue,
}) => makeSetGridCellValueOp(
  "competence-score-change",
  opId,
  gridId,
  rowKey,
  colKey,
  oldValue,
  newValue,
  {name: rowKey},
  false
);


function makeFakeGrid(cellsByRow, values) {
  return {
    element: new FakeHTMLElement(),
    setData() {},
    destroy() {},
    getRow(rowKey) {
      const columns = cellsByRow[rowKey];
      if (!columns) return false;

      return {
        getCell(colKey) {
          if (!columns.has(colKey)) return false;
          return {
            setValue(value) {
              values.set(`${rowKey}:${colKey}`, value);
            },
          };
        },
      };
    },
  };
}


test("grid operation factory normalizes identifiers and preserves commitable", () => {
  assert.equal(allOperationTypes.has("set-grid-cell-value"), true);
  assert.equal(allMutableGridOperationTypes.has("set-grid-cell-value"), true);

  assert.deepEqual(
    makeSetGridCellValueOp(
      " group ", 1, " grid ", " row ", " column ", 1, 2,
      {name: "row"}, false
    ),
    {
      kind: "set-grid-cell-value",
      gridId: "grid",
      groupId: "group",
      opId: 1,
      commitable: false,
      payload: {
        rowKey: "row",
        colKey: "column",
        oldValue: 1,
        newValue: 2,
        objectColumnsValues: {name: "row"},
      },
    }
  );
});


test("forward grid computation keeps the latest new value per cell", () => {
  const operationBuffer = [
    makeGridOperation({opId: 1, rowKey: "alice-example", colKey: "skill_101", oldValue: 1, newValue: 2}),
    {kind: "set-filter", gridId: "competenceMatrix", payload: {}},
    makeGridOperation({opId: 2, rowKey: "alice-example", colKey: "skill_102", oldValue: 1, newValue: 0}),
    makeGridOperation({opId: 3, gridId: "anotherGrid", rowKey: "alice-example", colKey: "skill_101", oldValue: 2, newValue: 3}),
    makeGridOperation({opId: 4, rowKey: "bob-example", colKey: "skill_101", oldValue: 2, newValue: 3}),
    makeGridOperation({opId: 5, rowKey: "alice-example", colKey: "skill_101", oldValue: 2, newValue: 4}),
  ];

  assert.deepEqual(
    computeGridCellValueSet(operationBuffer, " competenceMatrix "),
    {
      ok: true,
      data: {
        "alice-example": {skill_101: 4, skill_102: 0},
        "bob-example": {skill_101: 3},
      },
    }
  );
});


test("inverse grid computation restores the earliest old value per cell", () => {
  const operationBuffer = [
    makeGridOperation({opId: 1, rowKey: "alice-example", colKey: "skill_101", oldValue: 1, newValue: 2}),
    makeGridOperation({opId: 2, rowKey: "alice-example", colKey: "skill_101", oldValue: 2, newValue: 4}),
  ];

  assert.deepEqual(
    computeInverseGridCellValueSet(operationBuffer, "competenceMatrix"),
    {ok: true, data: {"alice-example": {skill_101: 1}}}
  );
});


test("grid computations normalize operation grid, row, and column identifiers", () => {
  const operation = {
    kind: "set-grid-cell-value",
    gridId: " grid ",
    payload: {
      rowKey: " row ",
      colKey: " column ",
      oldValue: 1,
      newValue: 2,
    },
  };

  assert.deepEqual(
    computeGridCellValueSet([operation], "grid"),
    {ok: true, data: {row: {column: 2}}}
  );
  assert.deepEqual(
    computeInverseGridCellValueSet([operation], "grid"),
    {ok: true, data: {row: {column: 1}}}
  );
});


test("application applies redo and undo values to matching cells", () => {
  const values = new Map();
  const grid = makeFakeGrid(
    {
      "alice-example": new Set(["skill_101"]),
      "bob-example": new Set(["skill_101"]),
    },
    values
  );
  const registry = {
    getGrid(gridId) {
      assert.equal(gridId, "competenceMatrix");
      return {ok: true, data: grid};
    },
  };
  const operationBuffer = [
    makeGridOperation({opId: 1, rowKey: "alice-example", colKey: "skill_101", oldValue: 1, newValue: 2}),
    makeGridOperation({opId: 2, rowKey: "alice-example", colKey: "skill_101", oldValue: 2, newValue: 4}),
    makeGridOperation({opId: 3, rowKey: "bob-example", colKey: "skill_101", oldValue: 0, newValue: 3}),
    makeGridOperation({opId: 4, rowKey: "missing-row", colKey: "skill_101", oldValue: 0, newValue: 1}),
  ];

  assert.deepEqual(
    applyGridCellValueMutations(operationBuffer, " competenceMatrix ", registry, "REDO"),
    {ok: true, data: grid}
  );
  assert.deepEqual(
    Object.fromEntries(values),
    {"alice-example:skill_101": 4, "bob-example:skill_101": 3}
  );

  values.clear();
  assert.deepEqual(
    applyGridCellValueMutations(operationBuffer, "competenceMatrix", registry, "undo"),
    {ok: true, data: grid}
  );
  assert.deepEqual(
    Object.fromEntries(values),
    {"alice-example:skill_101": 1, "bob-example:skill_101": 0}
  );
});


test("mutable-grid handler accepts empty work and batches operations by grid", () => {
  assert.deepEqual(handleOpsWithMutableGridOperations({operations: []}), {ok: true});

  const valuesByGrid = new Map();
  const grids = new Map([
    ["grid-a", makeFakeGrid({row: new Set(["score"])}, {
      set(key, value) { valuesByGrid.set(`grid-a:${key}`, value); },
    })],
    ["grid-b", makeFakeGrid({row: new Set(["score"])}, {
      set(key, value) { valuesByGrid.set(`grid-b:${key}`, value); },
    })],
  ]);
  const registry = {
    getGrid(gridId) {
      return {ok: true, data: grids.get(gridId)};
    },
  };
  const operations = [
    makeGridOperation({opId: 1, gridId: "grid-a", rowKey: "row", colKey: "score", oldValue: 0, newValue: 1}),
    makeGridOperation({opId: 2, gridId: "grid-b", rowKey: "row", colKey: "score", oldValue: 1, newValue: 2}),
  ];

  assert.deepEqual(
    handleOpsWithMutableGridOperations({operations, registry, how: "REDO"}),
    {ok: true}
  );
  assert.deepEqual(
    Object.fromEntries(valuesByGrid),
    {"grid-a:row:score": 1, "grid-b:row:score": 2}
  );
});


test("history orchestrator routes mutable-grid operations end to end", async () => {
  const values = new Map();
  const grid = makeFakeGrid({row: new Set(["score"])}, values);
  const registry = {getGrid: () => ({ok: true, data: grid})};
  const operation = makeGridOperation({
    opId: 1,
    gridId: "grid",
    rowKey: "row",
    colKey: "score",
    oldValue: 0,
    newValue: 3,
  });

  assert.deepEqual(
    await historyReRenderingOrchestrator({
      operations: [operation],
      tablesStates: {op: [operation]},
      tableData: {bases: {}, views: {}},
      registry,
      tablesInformation: {},
      behaviors: {},
      how: "redo",
    }),
    {ok: true}
  );
  assert.equal(values.get("row:score"), 3);
});


test("undo and redo history chunks restore the correct grid values", async () => {
  const values = new Map();
  const grid = makeFakeGrid({row: new Set(["score"])}, values);
  const registry = {getGrid: () => ({ok: true, data: grid})};
  const operations = [
    makeGridOperation({opId: 1, gridId: "grid", rowKey: "row", colKey: "score", oldValue: 1, newValue: 2}),
    makeGridOperation({opId: 2, gridId: "grid", rowKey: "row", colKey: "score", oldValue: 2, newValue: 4}),
  ];
  const tablesStates = {op: [...operations], stackRedo: []};
  const orchestratorArgs = {
    tablesStates,
    tableData: {bases: {}, views: {}},
    registry,
    tablesInformation: {},
    behaviors: {},
  };

  const undone = undoOperations(tablesStates);
  assert.deepEqual(undone, {ok: true, data: operations});
  assert.deepEqual(
    await historyReRenderingOrchestrator({
      ...orchestratorArgs,
      operations: undone.data,
      how: "undo",
    }),
    {ok: true}
  );
  assert.equal(values.get("row:score"), 1);

  const redone = redoOperations(tablesStates);
  assert.deepEqual(redone, {ok: true, data: operations});
  assert.deepEqual(
    await historyReRenderingOrchestrator({
      ...orchestratorArgs,
      operations: redone.data,
      how: "redo",
    }),
    {ok: true}
  );
  assert.equal(values.get("row:score"), 4);
});


test("grid mutation errors identify the current application function", () => {
  assert.deepEqual(
    applyGridCellValueMutations(null, "competenceMatrix", {}),
    {
      ok: false,
      error: {
        message: "Error in [applyGridCellValueMutations]: operationBuffer must be an array."
      }
    }
  );
});
