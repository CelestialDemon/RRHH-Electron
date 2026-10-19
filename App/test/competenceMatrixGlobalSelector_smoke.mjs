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
    this.owner._className = [...this.values].join(" ");
  }

  add(...values) {
    values.forEach(value => this.values.add(value));
    this.owner._className = [...this.values].join(" ");
  }

  remove(...values) {
    values.forEach(value => this.values.delete(value));
    this.owner._className = [...this.values].join(" ");
  }

  contains(value) {
    return this.values.has(value);
  }

  toggle(value, force) {
    if (force === true) this.values.add(value);
    else if (force === false) this.values.delete(value);
    else if (this.values.has(value)) this.values.delete(value);
    else this.values.add(value);
    this.owner._className = [...this.values].join(" ");
    return this.values.has(value);
  }
}


class FakeHTMLElement {
  constructor(tagName = "div") {
    this.tagName = String(tagName).toUpperCase();
    this.id = "";
    this.dataset = {};
    this.children = [];
    this.parentElement = null;
    this.style = {};
    this.attributes = new Map();
    this.listeners = new Map();
    this.textContent = "";
    this._className = "";
    this.classList = new FakeClassList(this);
  }

  get className() {
    return this._className;
  }

  set className(value) {
    this.classList.replace(value);
  }

  set innerHTML(value) {
    if (value === "") this.children = [];
  }

  appendChild(child) {
    child.parentElement = this;
    this.children.push(child);
    return child;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  getAttribute(name) {
    return this.attributes.get(name) ?? null;
  }

  matches(selector) {
    return String(selector).split(",").some(part => this.matchesOne(part.trim()));
  }

  matchesOne(selector) {
    if (selector === "[data-grid-host]") {
      return Object.hasOwn(this.dataset, "gridHost");
    }
    if (selector.startsWith('input[type="checkbox"]')) {
      if (this.tagName !== "INPUT" || this.type !== "checkbox") return false;
      if (selector.endsWith(":checked")) return this.checked;
      if (selector.endsWith(":not(:checked)")) return !this.checked;
      return true;
    }

    const match = selector.match(/^([a-zA-Z][\w-]*)?((?:\.[\w-]+)*)$/);
    if (!match) return false;
    const [, tagName, classSuffix] = match;
    if (tagName && this.tagName !== tagName.toUpperCase()) return false;
    return classSuffix.split(".").filter(Boolean)
      .every(className => this.classList.contains(className));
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
        if (child.matches?.(selector)) result.push(child);
        visit(child);
      }
    };
    visit(this);
    return result;
  }

  querySelector(selector) {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  addEventListener(name, callback) {
    if (!this.listeners.has(name)) this.listeners.set(name, []);
    this.listeners.get(name).push(callback);
  }
}


class FakeHTMLInputElement extends FakeHTMLElement {
  constructor() {
    super("input");
    this.value = "";
    this.checked = false;
    this.type = "text";
  }
}


class FakeHTMLButtonElement extends FakeHTMLElement {
  constructor() {
    super("button");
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

  createTextNode(textContent) {
    const node = new FakeHTMLElement("span");
    node.textContent = textContent;
    return node;
  }

  getElementById(id) {
    const visit = element => {
      if (element.id === id) return element;
      for (const child of element.children) {
        const match = visit(child);
        if (match) return match;
      }
      return null;
    };
    return visit(this.body);
  }
}


globalThis.aq = aq;
globalThis.window = {aq};
globalThis.Element = FakeHTMLElement;
globalThis.HTMLElement = FakeHTMLElement;
globalThis.HTMLInputElement = FakeHTMLInputElement;
globalThis.HTMLButtonElement = FakeHTMLButtonElement;
globalThis.document = new FakeDocument();

const {
  onClickDepartmentNameFieldInputSelectorsSubMenu,
  onClickPlantCodeCheckboxSelectors
} = await import(
  "../src/pages/competenceMatrixGlobal/callbacks/callbacks.js"
);
const {createTablesStates} = await import("../src/functions/tables_states.js");
const {undoOperations, redoOperations} = await import(
  "../src/functions/utilities/operation_utilities.js"
);
const {historyReRenderingOrchestrator} = await import(
  "../src/functions/utilities/history_utilities.js"
);


test("global department selection replaces filters, rebuilds plants, and rerenders", async () => {
  const departmentField = document.createElement("div");
  departmentField.id = "department-selector";
  departmentField.className = "field-input";
  const departmentInput = document.createElement("input");
  departmentInput.id = "department-input";
  departmentInput.className = "field-input__input";
  departmentInput.value = "Old";
  const dropdown = document.createElement("div");
  dropdown.id = "department-dropdown";
  dropdown.className = "dropdown";
  const selectbox = document.createElement("div");
  selectbox.className = "selectbox";
  const button = document.createElement("button");
  button.textContent = "Assembly";
  selectbox.appendChild(button);
  dropdown.appendChild(selectbox);
  departmentField.appendChild(departmentInput);
  departmentField.appendChild(dropdown);

  const plantContainer = document.createElement("div");
  plantContainer.id = "plant-container";
  const matrixContainer = document.createElement("div");
  matrixContainer.id = "matrix-container";
  document.body.appendChild(departmentField);
  document.body.appendChild(plantContainer);
  document.body.appendChild(matrixContainer);

  const requirements = aq.from([
    {positionId: 10, positionName: "Operator", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 1, departmentName: "Assembly", requiredPeople: 1, plantCode: "P1"},
    {positionId: 20, positionName: "Operator", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 2, departmentName: "Assembly", requiredPeople: 1, plantCode: "P2"},
    {positionId: 30, positionName: "Other", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 2, departmentId: 3, departmentName: "Other", requiredPeople: 1, plantCode: "P3"}
  ]);
  const employees = aq.from([
    {positionId: 10, positionName: "Operator", departmentName: "Assembly", plantCode: "P1", employeeId: "E1", FullName: "Alice", skillId: 1, skillName: "Safety", score: 3},
    {positionId: 20, positionName: "Operator", departmentName: "Assembly", plantCode: "P2", employeeId: "E2", FullName: "Bob", skillId: 1, skillName: "Safety", score: 2},
    {positionId: 30, positionName: "Other", departmentName: "Other", plantCode: "P3", employeeId: "E3", FullName: "Cara", skillId: 1, skillName: "Safety", score: 2}
  ]);
  const tablesStates = createTablesStates({tableIds: ["requirements", "employees"]});
  tablesStates.requirements = requirements;
  tablesStates.Initrequirements = requirements;
  tablesStates.employees = employees;
  tablesStates.Initemployees = employees;
  tablesStates.op.push(
    {kind: "load-table-from-query", groupId: "load", tableId: "requirements"},
    {kind: "load-table-from-query", groupId: "load", tableId: "employees"},
    {kind: "set-filter", groupId: "old-filter", tableId: "employees", payload: {field: "departmentName", value: "Old"}}
  );

  const grid = {
    initialized: true,
    columns: [],
    data: [],
    dataCalls: 0,
    element: matrixContainer,
    setColumns(columns) { this.columns = columns; },
    setData(data) { this.dataCalls += 1; this.data = data; },
    getData() { return this.data; },
    setFilter(predicate) { this.filter = predicate; },
    clearFilter() { this.filter = null; },
    destroy() {}
  };
  const registry = {
    getGrid() { return {ok: true, data: grid}; },
    getGridUnsafe() { return grid; },
    setGrid() { return {ok: true}; }
  };
  const context = {
    departmentNameFieldInputId: "department-selector",
    plantCodeSelectorContainerId: "plant-container",
    depTableName: "requirements",
    empTableName: "employees",
    competenceMatrixContainerId: "matrix-container",
    competenceMatrixGridName: "matrix",
    tablesStates,
    registry,
    cssClasses: {classesMenu: {div: ["checkbox"], label: ["col-option"]}},
    options: {},
    bindingContext: {},
    cfgDepartmentNameSelector: {
      dynamics: {
        fieldInputDropdown: {click: {toggleClasses: ["hidden"]}}
      }
    }
  };

  const result = await onClickDepartmentNameFieldInputSelectorsSubMenu({
    target: button,
    currentTarget: selectbox,
    preventDefault() {},
    stopPropagation() {}
  }, context, "selection");

  assert.equal(result.ok, true);
  assert.equal(departmentInput.value, "Assembly");
  assert.equal(dropdown.classList.contains("hidden"), true);
  assert.deepEqual(
    tablesStates.requirements.array("departmentName"),
    ["Assembly", "Assembly"]
  );
  assert.deepEqual(
    tablesStates.employees.array("employeeId"),
    ["E1", "E2"]
  );
  assert.deepEqual(
    plantContainer.querySelectorAll('input[type="checkbox"]')
      .map(input => input.dataset.col),
    ["P1", "P2"]
  );
  assert.deepEqual(
    grid.data.filter(row => row.Type === "P").map(row => row.positionId),
    [10]
  );
  assert.deepEqual(
    grid.data.filter(row => row.Type === "E").map(row => row.employeeId),
    ["E1", "E2"]
  );
  assert.equal(tablesStates.op.some(operation => operation.groupId === "old-filter"), false);
  assert.equal(
    tablesStates.op.filter(operation => operation.kind === "load-table-from-query").length,
    2
  );
  assert.equal(
    tablesStates.op.filter(operation => operation.kind === "set-filter").length,
    2
  );
  assert.equal(
    tablesStates.op.filter(operation => operation.kind === "set-text-content").length,
    1
  );
  assert.equal(
    tablesStates.op.filter(operation => operation.kind === "add-class").length,
    1
  );
  const gridCreationOperation = tablesStates.op.find(
    operation => operation.kind === "create-grid-from-callback"
  );
  assert.equal(gridCreationOperation.groupId, "selection");
  assert.equal(gridCreationOperation.gridId, "matrix");
  assert.equal(gridCreationOperation.payload.containerId, "matrix-container");
  assert.equal(typeof gridCreationOperation.payload.callback, "function");
  assert.equal(gridCreationOperation.payload.args.length, 1);
  assert.equal(gridCreationOperation.payload.args[0].tablesStates, tablesStates);
  assert.equal(gridCreationOperation.payload.args[0].registry, registry);
  assert.deepEqual(
    gridCreationOperation.payload.args[0].tableIds,
    ["requirements", "employees"]
  );
  assert.equal(gridCreationOperation.payload.standardCallbackReturnFormat, true);
  assert.deepEqual(
    tablesStates.op
      .filter(operation => operation.groupId === "selection")
      .map(operation => operation.kind),
    [
      "set-text-content",
      "add-class",
      "set-filter",
      "set-filter",
      "create-grid-from-callback"
    ]
  );

  const rendersBeforeSameSelection = grid.dataCalls;
  const operationsBeforeSameSelection = tablesStates.op.length;
  dropdown.classList.remove("hidden");
  const sameSelectionResult = await onClickDepartmentNameFieldInputSelectorsSubMenu({
    target: button,
    currentTarget: selectbox,
    preventDefault() {},
    stopPropagation() {}
  }, context, "same-selection");
  assert.equal(sameSelectionResult.ok, true);
  assert.equal(grid.dataCalls, rendersBeforeSameSelection);
  assert.equal(tablesStates.op.length, operationsBeforeSameSelection + 1);
  assert.equal(tablesStates.op.at(-1).kind, "add-class");
  assert.equal(dropdown.classList.contains("hidden"), true);

  const plantInputs = plantContainer.querySelectorAll('input[type="checkbox"]');
  plantInputs.find(input => input.dataset.col === "P2").checked = false;
  const plantResult = await onClickPlantCodeCheckboxSelectors({
    target: plantInputs.find(input => input.dataset.col === "P2")
  }, {
    competenceMatrixGridName: "matrix",
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId: "employees",
    plantCodeSelectorContainerId: "plant-container",
    tablesStates,
    registry
  }, "plant-selection");

  assert.equal(plantResult.ok, true, plantResult.error?.message);
  const gridFilterOperation = tablesStates.op.findLast(
    operation => operation.kind === "set-grid-filter"
  );
  const checkboxStyleOperation = tablesStates.op.findLast(
    operation => operation.kind === "toggle-class"
  );
  assert.deepEqual(
    [...gridFilterOperation.payload.filterInstructions._id],
    ["position-10", "employee-e1"]
  );
  assert.equal(checkboxStyleOperation.elementId, "plant-code-P2");
  assert.equal(checkboxStyleOperation.payload.className, "selected");
  assert.equal(checkboxStyleOperation.payload.previousChecked, true);
  assert.equal(checkboxStyleOperation.payload.checked, false);
  assert.equal(plantInputs.find(input => input.dataset.col === "P2").checked, false);
  assert.equal(
    plantInputs.find(input => input.dataset.col === "P2").classList.contains("selected"),
    true
  );

  const historyContext = {
    tablesStates,
    tableData: {bases: {}, views: {}},
    registry,
    tablesInformation: {},
    behaviors: {}
  };
  const undone = undoOperations(tablesStates);
  assert.equal(undone.ok, true);
  assert.equal((await historyReRenderingOrchestrator({
    ...historyContext,
    operations: undone.data,
    how: "undo"
  })).ok, true);
  assert.equal(plantInputs.find(input => input.dataset.col === "P2").checked, true);
  assert.equal(
    plantInputs.find(input => input.dataset.col === "P2").classList.contains("selected"),
    false
  );

  const redone = redoOperations(tablesStates);
  assert.equal(redone.ok, true);
  assert.equal((await historyReRenderingOrchestrator({
    ...historyContext,
    operations: redone.data,
    how: "redo"
  })).ok, true);
  assert.equal(plantInputs.find(input => input.dataset.col === "P2").checked, false);
  assert.equal(
    plantInputs.find(input => input.dataset.col === "P2").classList.contains("selected"),
    true
  );
});
