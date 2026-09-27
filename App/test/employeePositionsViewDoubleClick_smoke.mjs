import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


globalThis.aq = aq;

const windowListeners = new Map();
globalThis.window = {
  aq,
  api: {},
  addEventListener(eventName, listener) {
    windowListeners.set(eventName, listener);
  },
  removeEventListener(eventName, listener) {
    if (windowListeners.get(eventName) === listener) windowListeners.delete(eventName);
  },
};

const {onDoubleClickEmployeePositionsViewTable} = await import(
  "../src/pages/employeeLinkPositions/callbacks/callbacks.js"
);
const {gridBehaviorProfiles} = await import(
  "../src/pages/employeeLinkPositions/table_behavior_profiles.js"
);


function makeScenario() {
  const initialEmployeePositions = aq.from([
    {
      _id: 0,
      employeeId: "E000001",
      positionId: 12,
      positionName: "Operator",
      departmentName: "Production",
      plantCode: "P1",
      specifications: "Old specification",
      _search: "",
    },
  ]);
  const tablesStates = {
    op: [],
    opCounter: 0,
    employeePositions: initialEmployeePositions,
    InitemployeePositions: initialEmployeePositions.reify(),
    getOpCounter() {
      const opId = this.opCounter;
      this.opCounter += 1;
      return opId;
    },
  };

  const listeners = new Map();
  const rowData = initialEmployeePositions.object(0);
  let cellValue = rowData.specifications;

  const grid = {
    element: {id: "employeePositionsView"},
    initialized: true,
    on(eventName, listener) {
      listeners.set(eventName, listener);
    },
    off(eventName, listener) {
      if (listeners.get(eventName) === listener) listeners.delete(eventName);
    },
  };
  const row = {
    getIndex: () => rowData._id,
    getData: () => rowData,
  };
  const cell = {
    getTable: () => grid,
    getRow: () => row,
    getField: () => "specifications",
    getValue: () => cellValue,
    setValue(value) {
      cellValue = value;
    },
    edit() {},
    cancelEdit() {},
    getElement: () => ({querySelector: () => null}),
  };
  const registry = {
    getGrid: () => ({ok: true, data: grid}),
    getGridUnsafe: () => grid,
    setGrid() {},
  };
  const tableData = {
    bases: {
      employeePositions: {
        tableId: "employeePositions",
        containerId: "no-render",
        render: false,
      },
    },
    views: {
      employeePositionsView: {
        tableId: "employeePositionsView",
        sourceTableId: "employeePositions",
        containerId: "unused",
        render: false,
      },
    },
  };
  const context = {
    sourceTableId: "employeePositionsView",
    sourceBaseTableId: "employeePositions",
    tablesStates,
    registry,
    tableData,
    blockedCols: [],
    options: {
      showChangeDialogs: false,
      employeePositionsView: {
        editable: false,
        columns: {
          specifications: {editable: true, editor: "input"},
        },
      },
    },
  };
  const event = {
    target: {closest: () => null},
    preventDefault() {},
    stopPropagation() {},
  };

  return {
    cell,
    context,
    event,
    listeners,
    tablesStates,
    setCellValue(value) {
      cellValue = value;
    },
  };
}


test("employeePositionsView specifications edit uses the employeePositions REPLACE query", async () => {
  const scenario = makeScenario();
  const result = await onDoubleClickEmployeePositionsViewTable(
    [scenario.event, scenario.cell],
    scenario.context
  );

  assert.equal(result.ok, true);
  assert.equal(typeof scenario.listeners.get("cellEdited"), "function");
  assert.equal(typeof windowListeners.get("keydown"), "function");

  windowListeners.get("keydown")({key: "Enter"});
  scenario.setCellValue("  New specification  ");
  scenario.listeners.get("cellEdited")(scenario.cell);
  await new Promise(resolve => setTimeout(resolve, 25));

  assert.equal(
    scenario.tablesStates.employeePositions.object(0).specifications,
    "New specification"
  );

  const editOperations = scenario.tablesStates.op.filter(operation => operation.kind === "set-cell");
  assert.equal(editOperations.length, 1);
  assert.equal(editOperations[0].tableId, "employeePositions");
  assert.equal(editOperations[0].payload.colKey, "specifications");

  const [queryParams] = editOperations[0].payload.queryParamsArray;
  assert.match(queryParams.sql, /REPLACE\s+INTO\s+employeePositions/i);
  assert.deepEqual(queryParams.params, ["E000001", 12, "New specification"]);
});


test("employeePositionsView profile binds the specifications callback to cellDblClick", () => {
  const profile = gridBehaviorProfiles.employeePositionsViewTable({
    tableId: "employeePositionsView",
  });
  const [binding] = profile.events.cellDblClick;

  assert.equal(binding.callback, onDoubleClickEmployeePositionsViewTable);
  assert.ok(binding.ctxSpec.some(spec => spec.name === "sourceBaseTableId"));
});
