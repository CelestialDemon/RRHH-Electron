import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


class FakeElement {
  constructor(id = "", classes = []) {
    this.id = id;
    this.clientWidth = 800;
    this.clientHeight = 480;
    this.textContent = "";
    this.value = "";
    this.dataset = {};
    this.children = [];
    this.listeners = new Map();
    this.classes = new Set(classes);
    this.classList = {
      add: (...names) => names.forEach(name => this.classes.add(name)),
      remove: (...names) => names.forEach(name => this.classes.delete(name)),
      contains: name => this.classes.has(name),
    };
  }

  querySelector() {
    return null;
  }

  replaceChildren(...children) {
    this.children = children;
  }

  addEventListener(eventName, callback) {
    this.listeners.set(eventName, callback);
  }
}


globalThis.HTMLElement = FakeElement;
globalThis.aq = aq;

const popup = new FakeElement("graphPopupContainer", ["hidden"]);
const graphHost = new FakeElement("graphContainer");
const graphSkillMap = new FakeElement("graphSkillMap");
const graphTitle = new FakeElement("infoGraphPopupTitle");
const departmentInput = new FakeElement("departmentNameSelectorInput");
departmentInput.value = "Quality";
const elements = new Map([
  [popup.id, popup],
  [graphHost.id, graphHost],
  [graphSkillMap.id, graphSkillMap],
  [graphTitle.id, graphTitle],
  [departmentInput.id, departmentInput],
]);

globalThis.document = {
  documentElement: {dataset: {theme: "light"}},
  getElementById(id) {
    return elements.get(id) ?? null;
  },
  createElement() {
    return new FakeElement();
  },
};
globalThis.getComputedStyle = () => ({getPropertyValue: () => ""});

let graphInitCount = 0;
let currentGraph = null;
function makeGraph(container, theme) {
  return {
    container,
    theme,
    options: [],
    disposed: false,
    resizeCount: 0,
    setOption(option) {
      this.options.push(option);
    },
    resize() {
      this.resizeCount += 1;
    },
    dispose() {
      this.disposed = true;
    },
    getDom() {
      return container;
    },
  };
}

globalThis.window = {
  aq,
  api: {},
  echarts: {
    init(container, theme) {
      graphInitCount += 1;
      currentGraph = makeGraph(container, theme);
      return currentGraph;
    },
  },
};

const {
  onDoubleClickEmployeeRenderGraphPopUp,
  onClickCloseRadarGraphPopup,
  recreateActiveRadarGraphForTheme,
} = await import("../src/pages/competenceMatrix/graphs/callbacks.js");
const {
  onDoubleClickEmployeeRenderGraphPopUp: onDoubleClickGlobalEmployeeRenderGraphPopUp,
} = await import("../src/pages/competenceMatrixGlobal/graphs/callbacks.js");
const {
  generateGraphIndexForRegistry,
  getEmployeeIdFromFormattedIndex,
} = await import("../src/pages/competenceMatrix/graphs/helpers.js");


function makeSkillCell(field, title, getValue) {
  return {
    getField: () => field,
    getValue,
    getColumn: () => ({getDefinition: () => ({title})}),
  };
}


function makeGraphRegistry() {
  const graphs = new Map();
  return {
    graphs,
    getGraph(graphId) {
      const graph = graphs.get(graphId);
      return graph
        ? {ok: true, data: graph}
        : {ok: false, error: {message: "Missing graph"}};
    },
    getGraphUnsafe(graphId) {
      return graphs.get(graphId) ?? null;
    },
    setGraph(graphId, graph) {
      graphs.set(graphId, graph);
      return {ok: true};
    },
    destroyGraph(graphId) {
      graphs.get(graphId)?.dispose();
      graphs.delete(graphId);
      return {ok: true};
    },
    destroyAllGraphs() {
      for (const graph of graphs.values()) graph.dispose();
      graphs.clear();
      return {ok: true};
    },
  };
}


test("employee Name double-click creates and updates the radar popup graph", async () => {
  let employeeSafetyScore = 2;
  const positionRow = {
    getCells: () => [
      makeSkillCell("name", "Name", () => "Quality Specialist"),
      makeSkillCell("skill_101", "Safety", () => 4),
      makeSkillCell("skill_102", "Auditing", () => 3),
      makeSkillCell("totalScore", "TS", () => 7),
    ],
  };
  const employeeData = {
    _id: "employee-1/0087",
    employeeId: "1/0087",
    Type: "E",
    name: "Ada Employee",
  };
  const employeeRow = {
    getIndex: () => employeeData._id,
    getData: () => employeeData,
    getCells: () => [
      makeSkillCell("name", "Name", () => employeeData.name),
      makeSkillCell("skill_102", "Auditing", () => 1),
      makeSkillCell("skill_101", "Safety", () => employeeSafetyScore),
      makeSkillCell("Type", "Type", () => "E"),
    ],
  };
  const grid = {
    element: new FakeElement("competenceMatrix"),
    setData() {},
    destroy() {},
    getRow(rowId) {
      return rowId === "position-10" ? positionRow : null;
    },
  };
  const cell = {
    getRow: () => employeeRow,
    getField: () => "name",
  };
  const tablesStates = {
    op: [],
    opCounter: 0,
    flexibility: aq.from([
      {
        employeeId: "1/0087",
        departmentName: "Quality",
        positionId: 10,
        positionName: "Quality Specialist",
      },
    ]),
    getOpCounter() {
      return this.opCounter++;
    },
  };
  const graphRegistry = makeGraphRegistry();
  const context = {
    dtSupervisedPositionEmployeesFlexibilityCheckTableId: "flexibility",
    departmentNameSelectorInputId: departmentInput.id,
    gridId: "competenceMatrix",
    graphPopupContainerId: popup.id,
    graphContainerId: graphHost.id,
    graphSkillMapId: graphSkillMap.id,
    graphPopupTitleId: graphTitle.id,
    registry: {getGrid: () => ({ok: true, data: grid})},
    graphRegistry,
    tablesStates,
  };
  const event = {target: {closest: () => null}};

  let result = await onDoubleClickEmployeeRenderGraphPopUp([event, cell], context);
  assert.equal(result.ok, true, result.error?.message);
  assert.equal(popup.classList.contains("hidden"), false);
  assert.equal(graphTitle.textContent, "Quality Specialist - Ada Employee - 1/0087");
  assert.equal(graphInitCount, 1);
  assert.deepEqual(currentGraph.options.at(-1).series[0].data[0].value, [4, 3]);
  assert.deepEqual(currentGraph.options.at(-1).series[0].data[1].value, [2, 1]);
  assert.deepEqual(
    currentGraph.options.at(-1).radar.indicator.map(indicator => indicator.name),
    ["1", "2"],
  );
  assert.equal(graphSkillMap.children[0].value, 1);
  assert.equal(graphSkillMap.children[0].textContent, "Safety");
  assert.equal(graphSkillMap.children[1].value, 2);
  assert.equal(graphSkillMap.children[1].textContent, "Auditing");
  graphSkillMap.children[0].listeners.get("mouseenter")();
  assert.equal(currentGraph.options.at(-1).graphic.length, 3);
  graphSkillMap.children[0].listeners.get("mouseleave")();
  assert.ok(currentGraph.options.at(-1).graphic.every(item => item.$action === "remove"));
  assert.equal(tablesStates.op.at(-1).kind, "remove-class");

  employeeSafetyScore = 3;
  result = await onDoubleClickEmployeeRenderGraphPopUp([event, cell], context);
  assert.equal(result.ok, true, result.error?.message);
  assert.equal(graphInitCount, 1);
  assert.deepEqual(currentGraph.options.at(-1).series[0].data[1].value, [3, 1]);

  result = onClickCloseRadarGraphPopup({}, popup.id, tablesStates);
  assert.equal(result.ok, true);
  assert.equal(popup.classList.contains("hidden"), true);
  assert.equal(tablesStates.op.at(-1).kind, "add-class");

  graphHost.clientWidth = 0;
  document.documentElement.dataset.theme = "dark";
  result = recreateActiveRadarGraphForTheme({}, graphRegistry);
  assert.equal(result.ok, true);
  assert.equal(graphRegistry.graphs.size, 0);
});


test("radar graph identifiers preserve non-numeric employee ids", () => {
  assert.equal(getEmployeeIdFromFormattedIndex("employee-1/0087").data, "1/0087");
  assert.equal(
    generateGraphIndexForRegistry("1/0087", 10, "radar").data,
    "1/0087_10_radar",
  );
});


test("global radar graph uses the displayed equivalent position from the representative plant", async () => {
  popup.classList.add("hidden");
  graphHost.clientWidth = 800;
  graphHost.clientHeight = 480;

  const positionRow = {
    getCells: () => [
      makeSkillCell("name", "Name", () => "Quality Specialist"),
      makeSkillCell("skill_101", "Safety", () => 4),
    ],
  };
  const employeeData = {
    _id: "employee-2/0042",
    employeeId: "2/0042",
    Type: "E",
    name: "Global Employee",
  };
  const employeeRow = {
    getIndex: () => employeeData._id,
    getData: () => employeeData,
    getCells: () => [
      makeSkillCell("name", "Name", () => employeeData.name),
      makeSkillCell("skill_101", "Safety", () => 3),
    ],
  };
  const grid = {
    element: new FakeElement("competenceMatrix"),
    setData() {},
    destroy() {},
    getData() {
      return [{
        _id: "position-10",
        positionId: 10,
        Type: "P",
        name: "Quality Specialist",
      }];
    },
    getRow(rowId) {
      return rowId === "position-10" ? positionRow : null;
    },
  };
  const tablesStates = {
    op: [],
    opCounter: 0,
    flexibility: aq.from([{
      employeeId: "2/0042",
      departmentName: "Quality",
      positionId: 20,
      positionName: "Quality Specialist",
    }]),
    getOpCounter() {
      return this.opCounter++;
    },
  };
  const context = {
    dtSupervisedPositionEmployeesFlexibilityCheckTableId: "flexibility",
    departmentNameSelectorInputId: departmentInput.id,
    gridId: "competenceMatrix",
    graphPopupContainerId: popup.id,
    graphContainerId: graphHost.id,
    graphSkillMapId: graphSkillMap.id,
    graphPopupTitleId: graphTitle.id,
    registry: {getGrid: () => ({ok: true, data: grid})},
    graphRegistry: makeGraphRegistry(),
    tablesStates,
  };
  const cell = {
    getRow: () => employeeRow,
    getField: () => "name",
  };

  const result = await onDoubleClickGlobalEmployeeRenderGraphPopUp(
    [{target: {closest: () => null}}, cell],
    context,
  );

  assert.equal(result.ok, true, result.error?.message);
  assert.equal(popup.classList.contains("hidden"), false);
  assert.equal(
    graphTitle.textContent,
    "Quality Specialist - Global Employee - 2/0042",
  );
  assert.deepEqual(currentGraph.options.at(-1).series[0].data[0].value, [4]);
  assert.deepEqual(currentGraph.options.at(-1).series[0].data[1].value, [3]);
});
