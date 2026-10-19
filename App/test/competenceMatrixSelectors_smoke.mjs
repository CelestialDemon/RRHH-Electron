import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


class FakeClassList {
  constructor(owner) {
    this.owner = owner;
    this.values = new Set();
  }

  replace(value = "") {
    this.values = new Set(String(value).split(/\s+/).filter(Boolean));
    this.sync();
  }

  sync() {
    this.owner._className = [...this.values].join(" ");
  }

  add(...classNames) {
    classNames.filter(Boolean).forEach(className => this.values.add(className));
    this.sync();
  }

  remove(...classNames) {
    classNames.forEach(className => this.values.delete(className));
    this.sync();
  }

  contains(className) {
    return this.values.has(className);
  }

  toggle(className, force) {
    if (force === true) this.values.add(className);
    else if (force === false) this.values.delete(className);
    else if (this.values.has(className)) this.values.delete(className);
    else this.values.add(className);
    this.sync();
    return this.values.has(className);
  }
}


class FakeHTMLElement {
  constructor(tagName = "div") {
    this.tagName = String(tagName).toUpperCase();
    this.id = "";
    this.dataset = {};
    this.attributes = new Map();
    this.children = [];
    this.parentElement = null;
    this.style = {};
    this.value = "";
    this.textContent = "";
    this._className = "";
    this.classList = new FakeClassList(this);
    this.listeners = new Map();
  }

  get className() {
    return this._className;
  }

  set className(value) {
    this.classList.replace(value);
  }

  appendChild(child) {
    if (child.parentElement) child.remove();
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  remove() {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    const index = siblings.indexOf(this);
    if (index >= 0) siblings.splice(index, 1);
    this.parentElement = null;
  }

  contains(candidate) {
    if (candidate === this) return true;
    return this.children.some(child => child.contains(candidate));
  }

  setAttribute(name, value) {
    if (name === "class") {
      this.className = value;
      return;
    }
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    if (name === "class") return this.className;
    return this.attributes.get(name) ?? null;
  }

  matches(selector) {
    return String(selector).split(",").some(part => this.matchesOne(part.trim()));
  }

  matchesOne(selector) {
    if (selector === "[data-grid-host]") {
      return Object.prototype.hasOwnProperty.call(this.dataset, "gridHost");
    }

    const match = selector.match(/^([a-zA-Z][\w-]*)?((?:\.[\w-]+)*)$/);
    if (!match) return false;
    const [, tagName, classSuffix] = match;
    if (tagName && this.tagName !== tagName.toUpperCase()) return false;
    const classes = classSuffix.split(".").filter(Boolean);
    return classes.every(className => this.classList.contains(className));
  }

  closest(selector) {
    let candidate = this;
    while (candidate) {
      if (candidate.matches(selector)) return candidate;
      candidate = candidate.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const result = [];
    const visit = element => {
      for (const child of element.children) {
        if (child.matches(selector)) result.push(child);
        visit(child);
      }
    };
    visit(this);
    return result;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  addEventListener(eventName, callback) {
    if (!this.listeners.has(eventName)) this.listeners.set(eventName, []);
    this.listeners.get(eventName).push(callback);
  }

  async dispatch(eventName, target = this) {
    const event = {
      target,
      currentTarget: this,
      preventDefault() {},
      stopPropagation() {}
    };
    for (const callback of this.listeners.get(eventName) ?? []) {
      await callback(event);
    }
    return event;
  }
}


class FakeHTMLInputElement extends FakeHTMLElement {
  constructor() {
    super("input");
    this.readOnly = false;
  }
}


class FakeHTMLButtonElement extends FakeHTMLElement {
  constructor() {
    super("button");
  }
}


class FakeSVGElement extends FakeHTMLElement {
  constructor(tagName = "svg") {
    super(tagName);
  }
}


class FakeDocument {
  constructor() {
    this.body = new FakeHTMLElement("body");
  }

  createElement(tagName) {
    if (tagName === "input") return new FakeHTMLInputElement();
    if (tagName === "button") return new FakeHTMLButtonElement();
    return new FakeHTMLElement(tagName);
  }

  createElementNS(_namespace, tagName) {
    return new FakeSVGElement(tagName);
  }

  getElementById(id) {
    if (this.body.id === id) return this.body;
    return findById(this.body, id);
  }
}


function findById(element, id) {
  for (const child of element.children) {
    if (child.id === id) return child;
    const nested = findById(child, id);
    if (nested) return nested;
  }
  return null;
}


globalThis.aq = aq;
globalThis.window = {aq};
globalThis.Element = FakeHTMLElement;
globalThis.HTMLElement = FakeHTMLElement;
globalThis.HTMLInputElement = FakeHTMLInputElement;
globalThis.HTMLButtonElement = FakeHTMLButtonElement;
globalThis.SVGElement = FakeSVGElement;
globalThis.document = new FakeDocument();

const {
  onClickDepartmentNameFieldInputSelectorsSubMenu,
  onClickPlantCodeFieldInputSelectorsSubMenu,
  renderDepartmentNameSelector,
  renderPlantCodeSelector
} = await import("../src/pages/competenceMatrix/callbacks/callbacks.js");
const {computeFilters} = await import(
  "../src/functions/operations/computation/operation_computation.js"
);
const {createTablesStates} = await import("../src/functions/tables_states.js");
const {
  getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQuery,
  getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQuery
} = await import("../src/queries/SELECT/queries.js");


const DEP_TABLE = "requirements";
const EMP_TABLE = "employees";
const FLEX_TABLE = "flexibility";


function selectorCfg(fieldInputId, inputId, dropdownId, callback, context) {
  return {
    render: {
      fieldInput: {id: fieldInputId, classes: ["field-input"]},
      fieldInputControl: {classes: ["field-input__control"]},
      fieldInputInput: {id: inputId, classes: ["field-input__input"]},
      fieldInputLabel: {classes: ["field-input__label"]},
      fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
      fieldInputDropdown: {
        id: dropdownId,
        classes: ["dropdown", "dropdown--field--toolbar", "hidden"]
      },
      fieldInputDropdownButton: {classes: ["cell-option"]},
      fieldInputDropdownSelectBox: {classes: ["selectbox"]}
    },
    dynamics: {
      fieldInputDropdown: {
        click: {toggleClasses: ["hidden"]},
        selector: "div.dropdown--field--toolbar"
      },
      fieldInput: {selector: "div.field-input"},
      bindInputWritingEnabled: false
    },
    events: {
      click: [{
        key: `${fieldInputId}-click`,
        callback,
        args: [context],
        argsSpec: [{name: "selectorContext", type: "object"}],
        selector: "div.selectbox"
      }]
    }
  };
}


function makeFixture() {
  document.body.children = [];

  const plantContainer = document.createElement("div");
  plantContainer.id = "plant-container";
  const departmentContainer = document.createElement("div");
  departmentContainer.id = "department-container";
  const matrixContainer = document.createElement("div");
  matrixContainer.id = "matrix-container";
  document.body.appendChild(plantContainer);
  document.body.appendChild(departmentContainer);
  document.body.appendChild(matrixContainer);

  const requirementRows = [
    {
      positionId: 10, positionName: "Role A", skillId: 101,
      skillName: "Skill A", skillGroupId: 1, skillGroup: "Group",
      requiredScore: 2, departmentId: 1, departmentName: "Alpha",
      requiredPeople: 1, plantCode: "P1"
    },
    {
      positionId: 20, positionName: "Role B", skillId: 101,
      skillName: "Skill A", skillGroupId: 1, skillGroup: "Group",
      requiredScore: 3, departmentId: 2, departmentName: "Beta",
      requiredPeople: 1, plantCode: "P2"
    },
    {
      positionId: 30, positionName: "Role C", skillId: 102,
      skillName: "Skill B", skillGroupId: 1, skillGroup: "Group",
      requiredScore: 4, departmentId: 3, departmentName: "Gamma",
      requiredPeople: 1, plantCode: "P2"
    }
  ];
  const employeeRows = [
    {positionId: 10, positionName: "Role A", departmentName: "Alpha", plantCode: "P1", employeeId: "E1", FullName: "Alice", skillId: 101, skillName: "Skill A", scoreId: 1, score: 2},
    {positionId: 20, positionName: "Role B", departmentName: "Beta", plantCode: "P2", employeeId: "E2", FullName: "Bob", skillId: 101, skillName: "Skill A", scoreId: 2, score: 3},
    {positionId: 30, positionName: "Role C", departmentName: "Gamma", plantCode: "P2", employeeId: "E3", FullName: "Cara", skillId: 102, skillName: "Skill B", scoreId: 3, score: 4}
  ];
  const flexibilityRows = [
    {departmentId: 1, departmentName: "Alpha", plantCode: "P1", employeeId: "E1", positionId: 10, skillId: 101, requiredScore: 2, score: 2},
    {departmentId: 2, departmentName: "Beta", plantCode: "P2", employeeId: "E2", positionId: 20, skillId: 101, requiredScore: 3, score: 3},
    {departmentId: 3, departmentName: "Gamma", plantCode: "P2", employeeId: "E3", positionId: 30, skillId: 102, requiredScore: 4, score: 4}
  ];

  const tablesStates = createTablesStates({
    tableIds: [DEP_TABLE, EMP_TABLE, FLEX_TABLE]
  });
  tablesStates[DEP_TABLE] = aq.from(requirementRows);
  tablesStates[EMP_TABLE] = aq.from(employeeRows);
  tablesStates[FLEX_TABLE] = aq.from(flexibilityRows);
  tablesStates[`Init${DEP_TABLE}`] = tablesStates[DEP_TABLE];
  tablesStates[`Init${EMP_TABLE}`] = tablesStates[EMP_TABLE];
  tablesStates[`Init${FLEX_TABLE}`] = tablesStates[FLEX_TABLE];

  const grid = {
    initialized: true,
    columnCalls: 0,
    dataCalls: 0,
    columns: [],
    data: [],
    setColumns(columns) {
      this.columnCalls += 1;
      this.columns = columns;
    },
    setData(data) {
      this.dataCalls += 1;
      this.data = data;
    }
  };
  const registry = {
    getGrid() { return {ok: true, data: grid}; },
    getGridUnsafe() { return grid; },
    setGrid() { return {ok: true}; }
  };
  const tablesInformation = {tables: {}};
  const tableData = {bases: {}, views: {}};
  const behaviors = {};
  const cssClasses = {};
  const options = {};
  const context = {};
  const plantCfg = selectorCfg(
    "plant-selector",
    "plant-input",
    "plant-dropdown",
    onClickPlantCodeFieldInputSelectorsSubMenu,
    context
  );
  const departmentCfg = selectorCfg(
    "department-selector",
    "department-input",
    "department-dropdown",
    onClickDepartmentNameFieldInputSelectorsSubMenu,
    context
  );

  Object.assign(context, {
    plantCodeFieldInputId: "plant-selector",
    departmentNameFieldInputId: "department-selector",
    departmentNameSelectorContainerId: "department-container",
    depTableName: DEP_TABLE,
    empTableName: EMP_TABLE,
    flexibilityCheckTableName: FLEX_TABLE,
    competenceMatrixContainerId: "matrix-container",
    competenceMatrixGridName: "matrix",
    tablesStates,
    registry,
    cssClasses,
    options,
    bindingContext: {tablesInformation, tableData, behaviors, registry},
    cfgDepartmentNameSelector: departmentCfg
  });

  const renderArgs = [
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses,
    options
  ];
  assert.equal(renderPlantCodeSelector(
    "plant-container", DEP_TABLE, ...renderArgs, plantCfg
  ).ok, true);
  assert.equal(renderDepartmentNameSelector(
    "department-container", DEP_TABLE, ...renderArgs, departmentCfg
  ).ok, true);

  return {grid, tablesStates};
}


function optionEvent(dropdownId, value) {
  const dropdown = document.getElementById(dropdownId);
  const button = dropdown.querySelectorAll("button").find(
    candidate => candidate.textContent === value
  );
  assert.ok(button, `Expected option ${value} in ${dropdownId}`);
  return {
    target: button,
    currentTarget: button.parentElement,
    preventDefault() {},
    stopPropagation() {}
  };
}


function activeFilters(tablesStates, tableId) {
  const result = computeFilters(tablesStates.op, tableId);
  assert.equal(result.ok, true);
  return result.data;
}


test("competence-matrix source queries expose both selector fields", () => {
  for (const query of [
    getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQuery,
    getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQuery
  ]) {
    assert.match(query, /d\.departmentName/);
    assert.match(query, /d\.plantCode/);
  }
  assert.match(
    getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQuery,
    /JOIN departments AS d\s+ON d\.departmentId = p\.departmentId/
  );
});


test("competence-matrix selectors cascade plant changes and isolate department changes", async () => {
  const fixture = makeFixture();
  const {grid, tablesStates} = fixture;

  assert.deepEqual(
    document.getElementById("plant-dropdown").querySelectorAll("button")
      .map(button => button.textContent),
    ["P1", "P2"]
  );
  assert.deepEqual(
    document.getElementById("department-dropdown").querySelectorAll("button")
      .map(button => button.textContent),
    ["Alpha", "Beta", "Gamma"]
  );

  document.getElementById("plant-input").value = "P1";
  document.getElementById("department-input").value = "Alpha";
  document.getElementById("plant-dropdown").classList.remove("hidden");
  const plantEvent = optionEvent("plant-dropdown", "P2");
  await plantEvent.currentTarget.dispatch("click", plantEvent.target);

  assert.equal(document.getElementById("plant-input").value, "P2");
  assert.equal(document.getElementById("department-input").value, "Beta");
  assert.deepEqual(
    document.getElementById("department-dropdown").querySelectorAll("button")
      .map(button => button.textContent),
    ["Beta", "Gamma"]
  );
  for (const tableId of [DEP_TABLE, EMP_TABLE, FLEX_TABLE]) {
    assert.deepEqual(activeFilters(tablesStates, tableId), {
      plantCode: "P2",
      departmentName: "Beta"
    });
  }
  assert.equal(grid.dataCalls, 1);
  assert.ok(grid.data.some(row => row.name === "Bob"));
  assert.ok(grid.data.every(row => row.name !== "Alice" && row.name !== "Cara"));
  assert.equal(grid.data.find(row => row.name === "Role B")?._id, "position-20");
  assert.equal(grid.data.find(row => row.name === "Bob")?._id, "employee-e2");
  assert.equal(
    grid.data.find(row => row.name === "Department Required")?._id,
    "department-required"
  );
  assert.equal(
    grid.data.find(row => row.name === "Flexibility Check")?._id,
    "flexibility-check"
  );
  assert.equal(tablesStates.op.length, 10);
  assert.equal(
    tablesStates.op.filter(operation => (
      operation.kind === "set-filter"
      && operation.payload.field === "plantCode"
    )).length,
    3
  );
  assert.equal(
    tablesStates.op.filter(operation => (
      operation.kind === "set-filter"
      && operation.payload.field === "departmentName"
    )).length,
    3
  );
  const plantGridCreationOperation = tablesStates.op.find(
    operation => operation.kind === "create-grid-from-callback"
  );
  assert.equal(plantGridCreationOperation.gridId, "matrix");
  assert.equal(plantGridCreationOperation.payload.containerId, "matrix-container");
  assert.equal(typeof plantGridCreationOperation.payload.callback, "function");
  assert.equal(plantGridCreationOperation.payload.args.length, 1);
  assert.equal(plantGridCreationOperation.payload.args[0].tablesStates, tablesStates);
  assert.equal(plantGridCreationOperation.payload.standardCallbackReturnFormat, true);
  assert.equal(new Set(tablesStates.op.map(operation => operation.groupId)).size, 1);

  const departmentSelectorAfterPlant = document.getElementById("department-selector");
  const operationsBeforeSamePlant = tablesStates.op.length;
  const rendersBeforeSamePlant = grid.dataCalls;
  document.getElementById("plant-dropdown").classList.remove("hidden");
  const samePlantEvent = optionEvent("plant-dropdown", "P2");
  await samePlantEvent.currentTarget.dispatch("click", samePlantEvent.target);
  assert.equal(grid.dataCalls, rendersBeforeSamePlant);
  assert.equal(tablesStates.op.length, operationsBeforeSamePlant + 1);
  assert.equal(tablesStates.op.at(-1).kind, "add-class");
  assert.equal(
    document.getElementById("department-selector"),
    departmentSelectorAfterPlant
  );

  const operationsBeforeDepartment = tablesStates.op.length;
  document.getElementById("department-dropdown").classList.remove("hidden");
  const departmentEvent = optionEvent("department-dropdown", "Gamma");
  await departmentEvent.currentTarget.dispatch("click", departmentEvent.target);

  assert.equal(document.getElementById("plant-input").value, "P2");
  assert.equal(document.getElementById("department-input").value, "Gamma");
  for (const tableId of [DEP_TABLE, EMP_TABLE, FLEX_TABLE]) {
    assert.deepEqual(activeFilters(tablesStates, tableId), {
      plantCode: "P2",
      departmentName: "Gamma"
    });
  }
  assert.equal(grid.dataCalls, 2);
  assert.ok(grid.data.some(row => row.name === "Cara"));
  assert.ok(grid.data.every(row => row.name !== "Alice" && row.name !== "Bob"));
  assert.equal(grid.data.find(row => row.name === "Role C")?._id, "position-30");
  assert.equal(grid.data.find(row => row.name === "Cara")?._id, "employee-e3");
  assert.equal(tablesStates.op.length - operationsBeforeDepartment, 6);
  const departmentOperations = tablesStates.op.slice(operationsBeforeDepartment);
  const departmentGridCreationOperation = departmentOperations.find(
    operation => operation.kind === "create-grid-from-callback"
  );
  assert.ok(departmentGridCreationOperation);
  assert.equal(
    departmentGridCreationOperation.groupId,
    departmentOperations[0].groupId
  );
  assert.equal(
    tablesStates.op.filter(operation => operation.kind === "create-grid-from-callback").length,
    2
  );
  assert.equal(
    new Set(
      tablesStates.op.slice(operationsBeforeDepartment)
        .map(operation => operation.groupId)
    ).size,
    1
  );

  const operationsBeforeSameValue = tablesStates.op.length;
  const rendersBeforeSameValue = grid.dataCalls;
  document.getElementById("department-dropdown").classList.remove("hidden");
  const sameValueEvent = optionEvent("department-dropdown", "Gamma");
  await sameValueEvent.currentTarget.dispatch("click", sameValueEvent.target);
  assert.equal(grid.dataCalls, rendersBeforeSameValue);
  assert.equal(tablesStates.op.length, operationsBeforeSameValue + 1);
  assert.equal(tablesStates.op.at(-1).kind, "add-class");
  assert.equal(typeof tablesStates.op.at(-1).groupId, "string");
  assert.ok(tablesStates.op.at(-1).groupId.length > 0);
});


test("competence-matrix selectors discard pending changes and continue when save is cancelled", async () => {
  const {grid, tablesStates} = makeFixture();
  let dialogCalls = 0;
  let dialogArgs;
  window.api = {
    async showCommitValidationDialog(...args) {
      dialogCalls += 1;
      dialogArgs = args;
      return {ok: true, data: false};
    }
  };
  tablesStates.op.push({
    kind: "set-cell",
    tableId: DEP_TABLE,
    groupId: "pending-edit",
    opId: tablesStates.getOpCounter(),
    commitable: true
  });

  document.getElementById("department-input").value = "Alpha";
  document.getElementById("department-dropdown").classList.remove("hidden");
  const departmentEvent = optionEvent("department-dropdown", "Beta");
  await departmentEvent.currentTarget.dispatch("click", departmentEvent.target);
  await new Promise(resolve => setTimeout(resolve, 0));

  assert.equal(dialogCalls, 1);
  assert.deepEqual(dialogArgs, []);
  assert.equal(document.getElementById("department-input").value, "Beta");
  assert.equal(
    tablesStates.op.some(operation => operation.groupId === "pending-edit"),
    false
  );
  assert.deepEqual(activeFilters(tablesStates, DEP_TABLE), {departmentName: "Beta"});
  assert.equal(grid.dataCalls, 1);
  assert.ok(grid.data.some(row => row.name === "Bob"));
});
