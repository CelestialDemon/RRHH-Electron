import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


class FakeElement {
  constructor(classNames = []) {
    this.classNames = new Set(classNames);
    this.children = [];
    this.dataset = {};
    this.id = "";
    this.parentElement = null;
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

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  contains(element) {
    for (let candidate = element; candidate; candidate = candidate.parentElement) {
      if (candidate === this) return true;
    }
    return false;
  }

  matches(selector) {
    return selector === "input" && this instanceof FakeInputElement;
  }

  querySelector(selector) {
    if (selector === "input") {
      return this.children.find(child => child instanceof FakeInputElement) ?? null;
    }
    return null;
  }

  closest(selector) {
    for (let candidate = this; candidate; candidate = candidate.parentElement) {
      if (
        selector.includes("competence-matrix__score-selector-option")
        && candidate instanceof FakeButtonElement
        && candidate.classNames.has("competence-matrix__score-selector-option")
        && candidate.dataset.score !== undefined
      ) {
        return candidate;
      }
      if (
        selector.includes("competence-matrix__score-selector")
        && candidate instanceof FakeDivElement
        && candidate.classNames.has("competence-matrix__score-selector")
      ) {
        return candidate;
      }
      if (
        selector.includes("competence-matrix__score-cell")
        && candidate instanceof FakeDivElement
        && candidate.classNames.has("competence-matrix__score-cell")
        && candidate.dataset.rowId !== undefined
        && candidate.dataset.field !== undefined
      ) {
        return candidate;
      }
      if (selector === ".tabulator-cell" && candidate.classNames.has("tabulator-cell")) {
        return candidate;
      }
    }
    return null;
  }
}

class FakeDivElement extends FakeElement {}
class FakeButtonElement extends FakeElement {}
class FakeInputElement extends FakeElement {
  constructor(value = "") {
    super();
    this.value = value;
  }
}

globalThis.HTMLElement = FakeElement;
globalThis.HTMLDivElement = FakeDivElement;
globalThis.HTMLButtonElement = FakeButtonElement;
globalThis.HTMLInputElement = FakeInputElement;
globalThis.aq = aq;

const elementsById = new Map();
globalThis.document = {
  getElementById(id) {
    return elementsById.get(id) ?? null;
  },
};
globalThis.window = {
  aq,
  api: {
    async dbExecute(queryParams) {
      if (/SELECT\s+p\.positionId/i.test(queryParams?.sql ?? "")) {
        return {ok: true, data: {rows: [{positionId: 10}]}};
      }
      return {ok: true, data: {rows: [{AUTO_INCREMENT: 20}]}};
    },
  },
};

const {onMenuScoreClick} = await import(
  "../src/pages/competenceMatrix/callbacks/score_menu_callbacks.js"
);
const {onMenuScoreClick: onGlobalMenuScoreClick} = await import(
  "../src/pages/competenceMatrixGlobal/callbacks/score_menu_callbacks.js"
);


function makeTable(rows) {
  return aq.from(rows);
}


function makeCell(element, initialValue) {
  let value = initialValue;
  return {
    getElement: () => element,
    getValue: () => value,
    setValue: nextValue => {
      value = nextValue;
    },
  };
}


function makeScoreMenuScenario({
  cellScore = 2,
  buttonScore = 4,
  firstEvaluation = false,
  rowType = "E",
  employeeScore = cellScore,
  employeePlantCode = "P1",
} = {}) {
  elementsById.clear();
  rowType = rowType.toUpperCase();
  const isPositionRow = rowType === "P";
  const selectedRowId = isPositionRow ? "position-10" : "employee-e1";
  const plantInput = new FakeInputElement("P1");
  plantInput.id = "plantCodeSelectorInput";
  const departmentInput = new FakeInputElement("D1");
  departmentInput.id = "departmentNameSelectorInput";
  elementsById.set(plantInput.id, plantInput);
  elementsById.set(departmentInput.id, departmentInput);

  const tabulatorCellElement = new FakeDivElement(["tabulator-cell"]);
  const scoreCellElement = new FakeDivElement(["competence-matrix__score-cell"]);
  scoreCellElement.dataset.rowId = selectedRowId;
  scoreCellElement.dataset.field = "skill_101";
  tabulatorCellElement.appendChild(scoreCellElement);

  const scoreMenuElement = new FakeDivElement(["competence-matrix__score-selector"]);
  scoreMenuElement.id = "score-selector-employee-e1-skill-101";
  scoreCellElement.appendChild(scoreMenuElement);

  const button = new FakeButtonElement(["competence-matrix__score-selector-option"]);
  button.dataset.score = String(buttonScore);
  scoreMenuElement.appendChild(button);
  const icon = button.appendChild(new FakeElement(["icon"]));

  const selectedRowData = isPositionRow
    ? {
        _id: selectedRowId,
        positionId: 10,
        departmentName: "D1",
        plantCode: "P1",
        Type: "P",
        name: "Operator A",
        skill_101: cellScore,
      }
    : {
        _id: selectedRowId,
        employeeId: "e1",
        departmentName: "D1",
        plantCode: employeePlantCode,
        Type: "E",
        name: "Employee One",
        skill_101: cellScore,
        totalScore: cellScore ?? 0,
        totalRequiredScore: 3,
      };
  const flexibilityRowData = {
    _id: "flexibility-check",
    Type: "FC",
    name: "Flexibility Check",
    skill_101: 1,
  };
  const employeeCell = makeCell(tabulatorCellElement, cellScore);
  const employeeTotalScoreCell = makeCell(
    new FakeDivElement(["tabulator-cell"]),
    cellScore ?? 0
  );
  const employeeRequiredScoreCell = makeCell(
    new FakeDivElement(["tabulator-cell"]),
    3
  );
  const flexibilityCell = makeCell(new FakeDivElement(["tabulator-cell"]), 1);
  const selectedRow = {
    getData: () => selectedRowData,
    getCell: selectedField => {
      if (selectedField === "skill_101") return employeeCell;
      if (!isPositionRow && selectedField === "totalScore") {
        return employeeTotalScoreCell;
      }
      if (!isPositionRow && selectedField === "totalRequiredScore") {
        return employeeRequiredScoreCell;
      }
      return null;
    },
  };
  const employeeOneData = {
    _id: "employee-e1",
    employeeId: "e1",
    departmentName: "D1",
    plantCode: employeePlantCode,
    Type: "E",
    name: "Employee One",
    skill_101: employeeScore,
    totalScore: employeeScore ?? 0,
    totalRequiredScore: 3,
  };
  const employeeTwoData = {
    _id: "employee-e2",
    employeeId: "e2",
    departmentName: "D1",
    plantCode: "P1",
    Type: "E",
    name: "Employee Two",
    skill_101: 4,
    totalScore: 4,
    totalRequiredScore: 3,
  };
  const employeeOneTotalScoreCell = isPositionRow
    ? makeCell(new FakeDivElement(["tabulator-cell"]), employeeScore ?? 0)
    : employeeTotalScoreCell;
  const employeeOneRequiredScoreCell = isPositionRow
    ? makeCell(new FakeDivElement(["tabulator-cell"]), 3)
    : employeeRequiredScoreCell;
  const employeeTwoTotalScoreCell = makeCell(
    new FakeDivElement(["tabulator-cell"]),
    4
  );
  const employeeTwoRequiredScoreCell = makeCell(
    new FakeDivElement(["tabulator-cell"]),
    3
  );
  const makeEmployeeRow = (data, totalScoreCell, requiredScoreCell) => ({
    getData: () => data,
    getCell: selectedField => {
      if (selectedField === "totalScore") return totalScoreCell;
      if (selectedField === "totalRequiredScore") return requiredScoreCell;
      return null;
    },
  });
  const employeeOneRow = isPositionRow
    ? makeEmployeeRow(
        employeeOneData,
        employeeOneTotalScoreCell,
        employeeOneRequiredScoreCell
      )
    : selectedRow;
  const employeeTwoRow = makeEmployeeRow(
    employeeTwoData,
    employeeTwoTotalScoreCell,
    employeeTwoRequiredScoreCell
  );
  const flexibilityRow = {
    getData: () => flexibilityRowData,
    getCell: selectedField => selectedField === "skill_101" ? flexibilityCell : null,
  };
  const grid = {
    element: new FakeDivElement(),
    setData() {},
    destroy() {},
    getRow(id) {
      if (id === selectedRowId) return selectedRow;
      if (id === "flexibility-check") return flexibilityRow;
      if (id === "employee-e1") return employeeOneRow;
      if (id === "employee-e2") return employeeTwoRow;
      return null;
    },
  };
  const registry = {
    getGrid(gridId) {
      assert.equal(gridId, "competenceMatrix");
      return {ok: true, data: grid};
    },
  };

  const requirementRows = [
    {_id: 0, _search: "", positionId: 10, positionName: "Operator A", skillId: 101, skillName: "Skill A", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 1, departmentName: "D1", plantCode: "P1", requiredPeople: 2},
    {_id: 1, _search: "", positionId: 11, positionName: "Operator B", skillId: 101, skillName: "Skill A", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 1, departmentName: "D1", plantCode: "P1", requiredPeople: 2},
    {_id: 2, _search: "", positionId: 12, positionName: "Operator C", skillId: 101, skillName: "Skill A", skillGroupId: 1, skillGroup: "Core", requiredScore: 4, departmentId: 1, departmentName: "D1", plantCode: "P1", requiredPeople: 2},
    {_id: 3, _search: "", positionId: 20, positionName: "Operator A", skillId: 101, skillName: "Skill A", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 2, departmentName: "D1", plantCode: "P2", requiredPeople: 2},
    {_id: 4, _search: "", positionId: 22, positionName: "Operator C", skillId: 101, skillName: "Skill A", skillGroupId: 1, skillGroup: "Core", requiredScore: 4, departmentId: 2, departmentName: "D1", plantCode: "P2", requiredPeople: 2},
  ];
  const employeePositionAId = employeePlantCode === "P2" ? 20 : 10;
  const employeePositionCId = employeePlantCode === "P2" ? 22 : 12;
  const currentRows = [
    {_id: 0, _search: "", positionId: employeePositionAId, positionName: "Operator A", departmentName: "D1", plantCode: employeePlantCode, employeeId: "e1", FullName: "Employee One", skillId: 101, skillName: "Skill A", scoreId: firstEvaluation ? null : 5, score: firstEvaluation ? null : employeeScore},
    {_id: 1, _search: "", positionId: employeePositionCId, positionName: "Operator C", departmentName: "D1", plantCode: employeePlantCode, employeeId: "e1", FullName: "Employee One", skillId: 101, skillName: "Skill A", scoreId: firstEvaluation ? null : 5, score: firstEvaluation ? null : employeeScore},
    {_id: 2, _search: "", positionId: 11, positionName: "Operator B", departmentName: "D1", plantCode: "P1", employeeId: "e2", FullName: "Employee Two", skillId: 101, skillName: "Skill A", scoreId: 6, score: 4},
  ];
  const allScoreRows = [
    {_id: 0, _search: "", positionId: 11, positionName: "Operator B", employeeId: "e2", skillId: 101, skillName: "Skill A", scoreId: 6, evaluationDate: new Date("2026-01-01"), evaluatedBy: "manager", comments: null},
  ];
  if (!firstEvaluation) {
    allScoreRows.push({_id: 1, _search: "", positionId: employeePositionAId, positionName: "Operator A", employeeId: "e1", skillId: 101, skillName: "Skill A", scoreId: 5, evaluationDate: new Date("2026-01-02"), evaluatedBy: "manager", comments: null});
    allScoreRows.push({_id: 2, _search: "", positionId: employeePositionCId, positionName: "Operator C", employeeId: "e1", skillId: 101, skillName: "Skill A", scoreId: 5, evaluationDate: new Date("2026-01-02"), evaluatedBy: "manager", comments: null});
  }
  const flexibilityRows = [
    {_id: 0, _search: "", positionId: employeePositionAId, positionName: "Operator A", departmentId: employeePlantCode === "P2" ? 2 : 1, departmentName: "D1", plantCode: employeePlantCode, employeeId: "e1", FullName: "Employee One", skillId: 101, skillName: "Skill A", requiredScore: 3, requiredPeople: 2, currentScoreId: firstEvaluation ? null : 5, score: firstEvaluation ? null : employeeScore, evaluationDate: null, evaluatedBy: null, comments: null, scoreStatus: firstEvaluation ? "Not evaluated" : "Below requirement"},
    {_id: 1, _search: "", positionId: employeePositionCId, positionName: "Operator C", departmentId: employeePlantCode === "P2" ? 2 : 1, departmentName: "D1", plantCode: employeePlantCode, employeeId: "e1", FullName: "Employee One", skillId: 101, skillName: "Skill A", requiredScore: 4, requiredPeople: 2, currentScoreId: firstEvaluation ? null : 5, score: firstEvaluation ? null : employeeScore, evaluationDate: null, evaluatedBy: null, comments: null, scoreStatus: firstEvaluation ? "Not evaluated" : "Below requirement"},
    {_id: 2, _search: "", positionId: 11, positionName: "Operator B", departmentId: 1, departmentName: "D1", plantCode: "P1", employeeId: "e2", FullName: "Employee Two", skillId: 101, skillName: "Skill A", requiredScore: 3, requiredPeople: 2, currentScoreId: 6, score: 4, evaluationDate: null, evaluatedBy: null, comments: null, scoreStatus: "Meets requirement"},
  ];

  const ids = {
    requirements: "requirements",
    flexibility: "flexibility",
    currentScores: "currentScores",
    allScores: "allScores",
  };
  const tablesStates = {
    op: [],
    opCounter: 0,
    getOpCounter() {
      const current = this.opCounter;
      this.opCounter += 1;
      return current;
    },
  };
  const sourceTables = {
    [ids.requirements]: makeTable(requirementRows),
    [ids.flexibility]: makeTable(flexibilityRows),
    [ids.currentScores]: makeTable(currentRows),
    [ids.allScores]: makeTable(allScoreRows),
  };
  for (const [id, table] of Object.entries(sourceTables)) {
    tablesStates[id] = table;
    tablesStates[`Init${id}`] = table.reify();
  }

  const context = {
    dtSupervisedPositionRequirementSkillsTableId: ids.requirements,
    dtSupervisedPositionEmployeesFlexibilityCheckTableId: ids.flexibility,
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId: ids.currentScores,
    dtSupervisedPositionEmployeesAllScoresTableId: ids.allScores,
    plantCodeSelectorInputId: plantInput.id,
    departmentNameSelectorInputId: departmentInput.id,
    gridId: "competenceMatrix",
    tablesStates,
    registry,
    options: {},
  };
  const event = {
    target: icon,
    stopPropagation() {},
    preventDefault() {},
  };

  return {
    event,
    context,
    ids,
    employeeCell,
    employeeTotalScoreCell: employeeOneTotalScoreCell,
    employeeRequiredScoreCell: employeeOneRequiredScoreCell,
    flexibilityCell,
    scoreMenuElement,
    tablesStates,
  };
}


test("selecting the current score closes the menu and records only the class operation", async () => {
  const scenario = makeScoreMenuScenario({cellScore: 4, buttonScore: 4});
  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, true);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), true);
  assert.equal(scenario.tablesStates.op.length, 1);
  assert.equal(scenario.tablesStates.op[0].kind, "add-class");
});


test("employee score change updates every source table and recalculates flexibility", async () => {
  const scenario = makeScoreMenuScenario({cellScore: 2, buttonScore: 4});
  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, true);
  assert.equal(scenario.employeeCell.getValue(), 4);
  assert.equal(scenario.employeeTotalScoreCell.getValue(), 4);
  assert.equal(scenario.flexibilityCell.getValue(), 2);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), true);

  const currentEmployee = scenario.tablesStates[scenario.ids.currentScores]
    .objects().filter(row => row.employeeId === "e1" && row.skillId === 101);
  assert.equal(currentEmployee.length, 2);
  assert.ok(currentEmployee.every(row => row.score === 4 && row.scoreId === 20));

  const flexibilityEmployee = scenario.tablesStates[scenario.ids.flexibility]
    .objects().filter(row => row.employeeId === "e1" && row.skillId === 101);
  assert.equal(flexibilityEmployee.length, 2);
  assert.ok(flexibilityEmployee.every(row => row.score === 4 && row.currentScoreId === 20));
  assert.ok(flexibilityEmployee.every(row => row.scoreStatus === "Meets requirement"));

  const insertedHistory = scenario.tablesStates[scenario.ids.allScores]
    .objects().filter(row => row.employeeId === "e1" && row.scoreId === 20);
  assert.equal(insertedHistory.length, 2);

  const groupedOperations = scenario.tablesStates.op;
  assert.ok(groupedOperations.length > 5);
  assert.equal(new Set(groupedOperations.map(operation => operation.groupId)).size, 1);
  assert.ok(groupedOperations.some(operation => operation.kind === "set-grid-cell-value" && operation.payload.rowKey === "flexibility-check"));
  assert.ok(groupedOperations.some(operation => (
    operation.kind === "set-grid-cell-value"
    && operation.payload.rowKey === "employee-e1"
    && operation.payload.colKey === "totalScore"
  )));
  assert.ok(groupedOperations.some(operation => operation.kind === "insert-row" && operation.tableId === scenario.ids.allScores));
  const sqlStatements = groupedOperations.flatMap(operation => (
    operation.payload?.queryParamsArray ?? []
  )).map(queryParams => queryParams.sql);
  assert.equal(sqlStatements.filter(sql => /INSERT INTO scores/i.test(sql)).length, 1);
  assert.equal(sqlStatements.filter(sql => /UPDATE currentScores/i.test(sql)).length, 1);
});


test("position requirement change updates its sources and recalculates flexibility", async () => {
  const scenario = makeScoreMenuScenario({
    rowType: "P",
    cellScore: 3,
    buttonScore: 1,
    employeeScore: 2,
  });
  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, true);
  assert.equal(scenario.employeeCell.getValue(), 1);
  assert.equal(scenario.employeeRequiredScoreCell.getValue(), 1);
  assert.equal(scenario.flexibilityCell.getValue(), 2);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), true);

  const requirementRow = scenario.tablesStates[scenario.ids.requirements]
    .objects().find(row => row.positionId === 10 && row.skillId === 101);
  assert.equal(requirementRow.requiredScore, 1);

  const affectedFlexibility = scenario.tablesStates[scenario.ids.flexibility]
    .objects().filter(row => row.positionId === 10 && row.skillId === 101);
  assert.equal(affectedFlexibility.length, 1);
  assert.equal(affectedFlexibility[0].requiredScore, 1);
  assert.equal(affectedFlexibility[0].scoreStatus, "Meets requirement");

  const groupedOperations = scenario.tablesStates.op;
  assert.equal(new Set(groupedOperations.map(operation => operation.groupId)).size, 1);
  assert.ok(groupedOperations.some(operation => (
    operation.kind === "set-grid-cell-value"
    && operation.payload.rowKey === "position-10"
  )));
  assert.ok(groupedOperations.some(operation => (
    operation.kind === "set-grid-cell-value"
    && operation.payload.rowKey === "flexibility-check"
  )));
  assert.ok(groupedOperations.some(operation => (
    operation.kind === "set-grid-cell-value"
    && operation.payload.rowKey === "employee-e1"
    && operation.payload.colKey === "totalRequiredScore"
  )));
  const sqlStatements = groupedOperations.flatMap(operation => (
    operation.payload?.queryParamsArray ?? []
  )).map(queryParams => queryParams.sql);
  assert.equal(
    sqlStatements.filter(sql => /REPLACE INTO positionRequirements/i.test(sql)).length,
    1
  );
  assert.ok(groupedOperations.filter(operation => (
    operation.tableId === scenario.ids.flexibility
  )).every(operation => operation.commitable === false));
});


test("global employee score change uses the row plant without a plant selector", async () => {
  const scenario = makeScoreMenuScenario({
    cellScore: 2,
    buttonScore: 4,
    employeePlantCode: "P2",
  });
  delete scenario.context.plantCodeSelectorInputId;

  const result = await onGlobalMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, true, result.error?.message);
  assert.equal(scenario.employeeCell.getValue(), 4);
  assert.equal(scenario.employeeTotalScoreCell.getValue(), 4);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), true);
  assert.equal(
    scenario.tablesStates.op.some(operation => (
      operation.kind === "set-grid-cell-value"
      && operation.payload.rowKey === "flexibility-check"
    )),
    false
  );
  assert.ok(scenario.tablesStates[scenario.ids.currentScores]
    .objects()
    .filter(row => row.employeeId === "e1" && row.skillId === 101)
    .every(row => row.score === 4));
});


test("global position requirement change updates the model without a flexibility row", async () => {
  const scenario = makeScoreMenuScenario({
    rowType: "P",
    cellScore: 3,
    buttonScore: 1,
    employeeScore: 2,
  });
  delete scenario.context.plantCodeSelectorInputId;

  const originalDbExecute = window.api.dbExecute;
  window.api.dbExecute = async queryParams => {
    if (/SELECT\s+p\.positionId/i.test(queryParams?.sql ?? "")) {
      return {ok: true, data: {rows: [{positionId: 10}, {positionId: 20}]}};
    }
    return originalDbExecute(queryParams);
  };
  let result;
  try {
    result = await onGlobalMenuScoreClick(scenario.event, scenario.context);
  } finally {
    window.api.dbExecute = originalDbExecute;
  }

  assert.equal(result.ok, true, result.error?.message);
  assert.equal(scenario.employeeCell.getValue(), 1);
  assert.equal(scenario.employeeRequiredScoreCell.getValue(), 1);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), true);
  assert.equal(
    scenario.tablesStates.op.some(operation => (
      operation.kind === "set-grid-cell-value"
      && operation.payload.rowKey === "flexibility-check"
    )),
    false
  );
  assert.equal(
    scenario.tablesStates[scenario.ids.requirements]
      .objects()
      .find(row => row.positionId === 10 && row.skillId === 101)
      .requiredScore,
    1
  );
  assert.equal(
    scenario.tablesStates[scenario.ids.requirements]
      .objects()
      .find(row => row.positionId === 20 && row.skillId === 101)
      .requiredScore,
    1
  );
});


test("first employee evaluation logs an INSERT for currentScores", async () => {
  const scenario = makeScoreMenuScenario({cellScore: null, buttonScore: 3, firstEvaluation: true});
  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, true);
  const currentScoreOperation = scenario.tablesStates.op.find(operation => (
    operation.kind === "set-cell"
    && operation.tableId === scenario.ids.currentScores
    && operation.payload.colKey === "scoreId"
  ));
  assert.ok(currentScoreOperation);
  assert.match(currentScoreOperation.payload.queryParamsArray[0].sql, /INSERT INTO currentScores/i);
  assert.equal(scenario.flexibilityCell.getValue(), 2);
});


test("invalid score metadata fails without mutating state", async () => {
  const scenario = makeScoreMenuScenario({cellScore: 2, buttonScore: "not-a-score"});
  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, false);
  assert.match(result.error.message, /not numeric/i);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), false);
  assert.equal(scenario.tablesStates.op.length, 0);
});


test("missing Init table fails before publishing any operation", async () => {
  const scenario = makeScoreMenuScenario({cellScore: 2, buttonScore: 4});
  delete scenario.tablesStates[`Init${scenario.ids.flexibility}`];
  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, false);
  assert.match(result.error.message, /initial arquero table/i);
  assert.equal(scenario.employeeCell.getValue(), 2);
  assert.equal(scenario.flexibilityCell.getValue(), 1);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), false);
  assert.equal(scenario.tablesStates.op.length, 0);
});


test("grid write failure rolls back the operation group and Arquero state", async () => {
  const scenario = makeScoreMenuScenario({cellScore: 2, buttonScore: 4});
  const previousCurrentScores = scenario.tablesStates[scenario.ids.currentScores];
  const previousFlexibility = scenario.tablesStates[scenario.ids.flexibility];
  const previousAllScores = scenario.tablesStates[scenario.ids.allScores];
  scenario.employeeCell.setValue = () => {
    throw new Error("simulated grid failure");
  };

  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, false);
  assert.match(result.error.message, /simulated grid failure/i);
  assert.equal(scenario.tablesStates.op.length, 0);
  assert.equal(scenario.tablesStates[scenario.ids.currentScores], previousCurrentScores);
  assert.equal(scenario.tablesStates[scenario.ids.flexibility], previousFlexibility);
  assert.equal(scenario.tablesStates[scenario.ids.allScores], previousAllScores);
  assert.equal(scenario.flexibilityCell.getValue(), 1);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), false);
});


test("position grid write failure rolls back requirement and flexibility state", async () => {
  const scenario = makeScoreMenuScenario({
    rowType: "P",
    cellScore: 3,
    buttonScore: 1,
    employeeScore: 2,
  });
  const previousRequirements = scenario.tablesStates[scenario.ids.requirements];
  const previousFlexibility = scenario.tablesStates[scenario.ids.flexibility];
  scenario.employeeCell.setValue = () => {
    throw new Error("simulated position grid failure");
  };

  const result = await onMenuScoreClick(scenario.event, scenario.context);

  assert.equal(result.ok, false);
  assert.match(result.error.message, /simulated position grid failure/i);
  assert.equal(scenario.tablesStates.op.length, 0);
  assert.equal(scenario.tablesStates[scenario.ids.requirements], previousRequirements);
  assert.equal(scenario.tablesStates[scenario.ids.flexibility], previousFlexibility);
  assert.equal(scenario.flexibilityCell.getValue(), 1);
  assert.equal(scenario.scoreMenuElement.classList.contains("hidden"), false);
});
