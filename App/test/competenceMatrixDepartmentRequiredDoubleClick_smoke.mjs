import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


class FakeElement {
  constructor(classNames = []) {
    this.id = "";
    this.classNames = new Set(classNames);
    this.classList = {
      add: (...names) => names.forEach(name => this.classNames.add(name)),
      remove: (...names) => names.forEach(name => this.classNames.delete(name)),
      contains: name => this.classNames.has(name),
      toggle: name => {
        if (this.classNames.has(name)) this.classNames.delete(name);
        else this.classNames.add(name);
      },
    };
  }
}
class FakeInputElement extends FakeElement {
  constructor(value) {
    super();
    this.value = value;
  }

  matches(selector) {
    return selector === "input";
  }
}


globalThis.HTMLElement = FakeElement;
globalThis.HTMLInputElement = FakeInputElement;
globalThis.aq = aq;

const elementsById = new Map([
  ["plant-input", new FakeInputElement("P1")],
  ["department-input", new FakeInputElement("D1")],
]);
const windowListeners = new Map();

globalThis.document = {
  getElementById(id) {
    return elementsById.get(id) ?? null;
  },
};
globalThis.window = {
  aq,
  addEventListener(eventName, listener) {
    windowListeners.set(eventName, listener);
  },
  removeEventListener(eventName, listener) {
    if (windowListeners.get(eventName) === listener) {
      windowListeners.delete(eventName);
    }
  },
  api: {},
};

const {
  onGridDepartmentRequiredCellDoubleClick,
} = await import(
  "../src/pages/competenceMatrix/callbacks/score_menu_callbacks.js"
);
const {gridBehaviorProfiles} = await import(
  "../src/pages/competenceMatrix/table_behavior_profiles.js"
);
const {handleOpsWithUIVisualOperations} = await import(
  "../src/functions/utilities/history_utilities.js"
);


function makeScenario() {
  const requirementsRows = [
    {
      _id: 0,
      positionId: 10,
      positionName: "Operator A",
      departmentId: 1,
      departmentName: "D1",
      plantCode: "P1",
      skillId: 101,
      skillName: "Skill A",
      skillGroupId: 1,
      skillGroup: "Core",
      requiredScore: 2,
      requiredPeople: 2,
    },
    {
      _id: 1,
      positionId: 11,
      positionName: "Operator B",
      departmentId: 1,
      departmentName: "D1",
      plantCode: "P1",
      skillId: 101,
      skillName: "Skill A",
      skillGroupId: 1,
      skillGroup: "Core",
      requiredScore: 2,
      requiredPeople: 2,
    },
    {
      _id: 2,
      positionId: 12,
      positionName: "Operator C",
      departmentId: 1,
      departmentName: "D1",
      plantCode: "P1",
      skillId: 102,
      skillName: "Skill B",
      skillGroupId: 1,
      skillGroup: "Core",
      requiredScore: 3,
      requiredPeople: 7,
    },
  ];
  const flexibilityRows = [
    {
      _id: 0,
      positionId: 10,
      departmentId: 1,
      departmentName: "D1",
      plantCode: "P1",
      employeeId: "e1",
      skillId: 101,
      requiredScore: 2,
      requiredPeople: 2,
      score: 3,
    },
    {
      _id: 1,
      positionId: 11,
      departmentId: 1,
      departmentName: "D1",
      plantCode: "P1",
      employeeId: "e2",
      skillId: 101,
      requiredScore: 2,
      requiredPeople: 2,
      score: 1,
    },
  ];
  const currentScoreRows = [
    {
      _id: 0,
      positionId: 10,
      positionName: "Operator A",
      departmentName: "D1",
      plantCode: "P1",
      employeeId: "e1",
      FullName: "Employee One",
      skillId: 101,
      skillName: "Skill A",
      score: 3,
    },
    {
      _id: 1,
      positionId: 11,
      positionName: "Operator B",
      departmentName: "D1",
      plantCode: "P1",
      employeeId: "e2",
      FullName: "Employee Two",
      skillId: 101,
      skillName: "Skill A",
      score: 1,
    },
  ];
  const initialRequirements = aq.from(requirementsRows);
  const initialFlexibility = aq.from(flexibilityRows);
  const initialCurrentScores = aq.from(currentScoreRows);
  const tablesStates = {
    op: [],
    opCounter: 0,
    requirements: initialRequirements,
    Initrequirements: initialRequirements.reify(),
    flexibility: initialFlexibility,
    Initflexibility: initialFlexibility.reify(),
    currentScores: initialCurrentScores,
    InitcurrentScores: initialCurrentScores.reify(),
    getOpCounter() {
      const current = this.opCounter;
      this.opCounter += 1;
      return current;
    },
  };

  const listeners = new Map();
  const rowData = {
    _id: "department-required",
    Type: "PR",
    name: "Department Required",
    skill_101: 2,
  };
  const flexibilityRowData = {
    _id: "flexibility-check",
    Type: "FC",
    name: "Flexibility Check",
    skill_101: 1,
  };
  let cellValue = 2;
  let flexibilityCellValue = 1;
  let flexibilityReformatCount = 0;
  const flexibilityCellElement = new FakeElement([
    "competence-flexibility--unmet",
  ]);
  const row = {
    getIndex: () => rowData._id,
    getData: () => rowData,
    getCell: field => field === "skill_101" ? cell : null,
  };
  const flexibilityCell = {
    getValue: () => flexibilityCellValue,
    setValue: value => {
      flexibilityCellValue = value;
    },
    reformat: () => {
      flexibilityReformatCount += 1;
      flexibilityCellElement.classList.remove(
        "competence-flexibility--met",
        "competence-flexibility--unmet"
      );
      flexibilityCellElement.classList.add(
        Number(flexibilityCellValue) >= Number(cellValue)
          ? "competence-flexibility--met"
          : "competence-flexibility--unmet"
      );
    },
    getElement: () => flexibilityCellElement,
  };
  const flexibilityRow = {
    getData: () => flexibilityRowData,
    getCell: field => field === "skill_101" ? flexibilityCell : null,
  };
  const grid = {
    element: Object.assign(new FakeElement(), {id: "competenceMatrix"}),
    setData() {},
    destroy() {},
    on(eventName, listener) {
      listeners.set(eventName, listener);
    },
    off(eventName, listener) {
      if (listeners.get(eventName) === listener) listeners.delete(eventName);
    },
    getRow(rowId) {
      if (rowId === rowData._id) return row;
      if (rowId === flexibilityRowData._id) return flexibilityRow;
      return null;
    },
  };
  const cell = {
    getTable: () => grid,
    getRow: () => row,
    getField: () => "skill_101",
    getValue: () => cellValue,
    setValue: value => {
      cellValue = value;
    },
    edit() {},
    cancelEdit() {},
    getElement: () => ({querySelector: () => null}),
  };
  const registry = {
    getGrid(gridId) {
      assert.equal(gridId, "competenceMatrix");
      return {ok: true, data: grid};
    },
  };
  const context = {
    gridId: "competenceMatrix",
    plantCodeSelectorInputId: "plant-input",
    departmentNameSelectorInputId: "department-input",
    requirementsTableId: "requirements",
    flexibilityTableId: "flexibility",
    currentScoresTableId: "currentScores",
    tablesStates,
    registry,
    tableData: {bases: {}, views: {}},
    options: {},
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
    grid,
    listeners,
    tablesStates,
    getCellValue: () => cellValue,
    getFlexibilityCellValue: () => flexibilityCellValue,
    flexibilityCellElement,
    getFlexibilityReformatCount: () => flexibilityReformatCount,
    setCellValue: value => {
      cellValue = value;
    },
  };
}


test("department-required edit updates joined rows and recalculates flexibility", async () => {
  const scenario = makeScenario();
  const result = onGridDepartmentRequiredCellDoubleClick(
    [scenario.event, scenario.cell],
    scenario.context
  );

  assert.equal(result.ok, true);
  assert.equal(typeof scenario.listeners.get("cellEdited"), "function");
  assert.equal(typeof windowListeners.get("keydown"), "function");

  windowListeners.get("keydown")({key: "Enter"});
  scenario.setCellValue("1");
  scenario.listeners.get("cellEdited")(scenario.cell);
  await new Promise(resolve => setTimeout(resolve, 25));

  const rows = scenario.tablesStates.requirements.objects();
  assert.deepEqual(
    rows.filter(row => row.skillId === 101).map(row => row.requiredPeople),
    [1, 1]
  );
  assert.equal(rows.find(row => row.skillId === 102).requiredPeople, 7);
  assert.equal(scenario.getCellValue(), 1);

  const flexibilityRows = scenario.tablesStates.flexibility.objects();
  assert.deepEqual(
    flexibilityRows.map(row => row.requiredPeople),
    [1, 1]
  );
  assert.equal(scenario.getFlexibilityCellValue(), 1);
  assert.equal(scenario.getFlexibilityReformatCount(), 1);
  assert.equal(
    scenario.flexibilityCellElement.classList.contains("competence-flexibility--met"),
    true
  );

  const tableOperations = scenario.tablesStates.op.filter(
    operation => operation.kind === "set-cell"
  );
  const gridOperations = scenario.tablesStates.op.filter(
    operation => operation.kind === "set-grid-cell-value"
  );
  const classOperations = scenario.tablesStates.op.filter(
    operation => operation.kind === "remove-class" || operation.kind === "add-class"
  );
  assert.equal(tableOperations.length, 4);
  assert.equal(gridOperations.length, 1);
  assert.equal(classOperations.length, 2);
  assert.equal(tableOperations.filter(operation => operation.commitable).length, 1);
  assert.equal(gridOperations[0].commitable, false);
  assert.equal(new Set(scenario.tablesStates.op.map(operation => operation.groupId)).size, 1);
  assert.equal(
    scenario.flexibilityCellElement.id,
    "competence-matrix-cell-flexibility-check-skill_101"
  );
  assert.deepEqual(
    classOperations.map(operation => [operation.kind, operation.payload.className]),
    [
      ["remove-class", "competence-flexibility--unmet"],
      ["add-class", "competence-flexibility--met"],
    ]
  );
  assert.ok(classOperations.every(operation => (
    operation.elementId === scenario.flexibilityCellElement.id
  )));

  elementsById.set(
    scenario.flexibilityCellElement.id,
    scenario.flexibilityCellElement
  );
  assert.equal(handleOpsWithUIVisualOperations({
    operations: classOperations,
    tablesStates: scenario.tablesStates,
    how: "undo",
  }).ok, true);
  assert.equal(
    scenario.flexibilityCellElement.classList.contains("competence-flexibility--unmet"),
    true
  );
  assert.equal(handleOpsWithUIVisualOperations({
    operations: classOperations,
    tablesStates: scenario.tablesStates,
    how: "redo",
  }).ok, true);
  assert.equal(
    scenario.flexibilityCellElement.classList.contains("competence-flexibility--met"),
    true
  );

  const queries = tableOperations.flatMap(
    operation => operation.payload.queryParamsArray
  );
  assert.equal(queries.length, 1);
  assert.match(queries[0].sql, /REPLACE INTO departmentSkills/i);
  assert.deepEqual(queries[0].params, [1, 101, 1]);
});


test("competence-matrix behavior profile binds the handler to cellDblClick", () => {
  const profile = gridBehaviorProfiles.sourceTable({tableId: "competenceMatrix"});
  const handlers = profile.events.cellDblClick;

  assert.ok(Array.isArray(handlers));
  assert.equal(handlers.length, 2);
  assert.equal(handlers[0].callback, onGridDepartmentRequiredCellDoubleClick);
  assert.ok(handlers[0].ctxSpec.some(spec => spec.name === "requirementsTableId"));
  assert.ok(handlers[0].ctxSpec.some(spec => spec.name === "flexibilityTableId"));
  assert.ok(handlers[0].ctxSpec.some(spec => spec.name === "currentScoresTableId"));
  assert.equal(handlers[1].key, "renderEmployeeRadarGraph");
  assert.ok(handlers[1].ctxSpec.some(spec => spec.name === "graphRegistry"));
  assert.ok(handlers[1].ctxSpec.some(spec => spec.name === "graphPopupContainerId"));
});
