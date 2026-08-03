function assert(condition, message) {
  if (!condition) throw new Error(message);
}

class FakeElement {
  constructor(id) {
    this.id = id;
    this.listeners = new Map();
    this.clientWidth = 800;
    this.clientHeight = 400;
    this.classes = new Set();
    this.classList = {
      add: (...classes) => classes.forEach((className) => this.classes.add(className)),
      remove: (...classes) => classes.forEach((className) => this.classes.delete(className)),
      contains: (className) => this.classes.has(className),
    };
  }

  addEventListener(type, callback) {
    const callbacks = this.listeners.get(type) ?? [];
    callbacks.push(callback);
    this.listeners.set(type, callbacks);
  }

  dispatchEvent(event) {
    const callbacks = this.listeners.get(event.type) ?? [];
    for (const callback of callbacks) {
      callback({
        ...event,
        currentTarget: this,
        target: this,
      });
    }
  }
}

globalThis.HTMLElement = FakeElement;
const fakeElements = new Map();
globalThis.document = {
  documentElement: {
    dataset: {
      theme: "dark",
    },
  },
  getElementById(id) {
    if (!fakeElements.has(id)) {
      fakeElements.set(id, new FakeElement(id));
    }

    return fakeElements.get(id);
  },
};

function makeGraph(id, theme = null) {
  return {
    id,
    theme,
    lastOption: null,
    lastReplaceMerge: null,
    disposed: false,
    resizeCount: 0,
    setOption(option, replaceMerge) {
      this.lastOption = option;
      this.lastReplaceMerge = replaceMerge;
    },
    resize() {
      this.resizeCount += 1;
    },
    dispose() {
      this.disposed = true;
    },
    getDom() {
      return new FakeElement(`dom-${id}`);
    },
  };
}

globalThis.window = {
  requestAnimationFrame(callback) {
    callback();
  },
  echarts: {
    init(container, theme) {
      return makeGraph(container.id, theme);
    },
  },
};

function makeGrid(data, selectedData = []) {
  const rowElements = new Map();
  const cellElements = new Map();

  const getRowKey = (row, index) => row?._id ?? index;

  const getCellElement = (rowKey, colKey) => {
    const key = `${rowKey}:${colKey}`;
    if (!cellElements.has(key)) {
      cellElements.set(key, new FakeElement(`cell-${key}`));
    }

    return cellElements.get(key);
  };

  const getRowComponent = (row, index) => {
    const rowKey = getRowKey(row, index);
    if (!rowElements.has(rowKey)) {
      rowElements.set(rowKey, new FakeElement(`row-${rowKey}`));
    }

    return {
      getIndex() {
        return rowKey;
      },
      getData() {
        return row;
      },
      getElement() {
        return rowElements.get(rowKey);
      },
      getCell(colKey) {
        return {
          getElement() {
            return getCellElement(rowKey, colKey);
          },
        };
      },
    };
  };

  return {
    data,
    selectedData,
    redrawCount: 0,
    lastScrolledRowKey: null,
    element: new FakeElement("grid"),
    getData() {
      return this.data;
    },
    getElement() {
      return this.element;
    },
    getRows() {
      return this.data.map(getRowComponent);
    },
    getSelectedRows() {
      return this.selectedData.map((row) => getRowComponent(row, this.data.indexOf(row)));
    },
    redraw() {
      this.redrawCount += 1;
    },
    scrollToRow(rowKey) {
      this.lastScrolledRowKey = rowKey;
      return Promise.resolve();
    },
    getCellElement(rowKey, colKey) {
      return getCellElement(rowKey, colKey);
    },
  };
}

function makeRegistry(grids) {
  return {
    getGrid(tableId) {
      if (!grids.has(tableId)) {
        return { ok: false, error: { message: `Missing grid ${tableId}` } };
      }

      return { ok: true, data: grids.get(tableId) };
    },
  };
}

function makeGraphRegistry(graphs) {
  return {
    getGraph(graphId) {
      if (!graphs.has(graphId)) {
        return { ok: false, error: { message: `Missing graph ${graphId}` } };
      }

      return { ok: true, data: graphs.get(graphId) };
    },
    setGraph(graphId, graph) {
      graphs.set(graphId, graph);
      return { ok: true };
    },
    destroyAllGraphs() {
      graphs.clear();
      return { ok: true };
    },
  };
}

const {
  recreateGraphsForBudgetManagementPage,
  destroyAndRecreateGraphs,
} = await import("../src/pages/budgetManagement/graphs/hooks.js");
const { bindRecreationOfGraphs, bindRedrawTablesOnClick } = await import("../src/pages/budgetManagement/binders/binders.js");
const { runTableHooks } = await import("../src/functions/utilities/hook_utilities.js");

const qtyId = "dtBudgetQtyView";
const priceId = "dtBudgetPriceView";
const managementId = "dtBudgetManagement";
const amountId = "dtBudgetAmountGraph";

const qtyRows = [
  { Date: "2026-01-01", Qty: 2 },
  { Date: "2026-02-01", Qty: 3 },
];
const priceRows = [
  { Date: "2026-01-01", Price: 10 },
  { Date: "2026-02-01", Price: 20 },
];
const managementRows = [
  {
    PartNumber: "A",
    "Qty 2026": 5,
    "Amount 2026": 50,
    "LTA 2026": 1,
    "TOKEN 2026": 2,
    "TOKEN1 2026": 3,
    "RM 2026": 4,
    "PRICE ERROR 2026": 0,
    "TECHNICAL MODIF 2026": 1,
  },
  {
    PartNumber: "B",
    "Qty 2026": 7,
    "Amount 2026": 70,
    "LTA 2026": 2,
    "TOKEN 2026": 3,
    "TOKEN1 2026": 4,
    "RM 2026": 5,
    "PRICE ERROR 2026": 1,
    "TECHNICAL MODIF 2026": 2,
  },
];

const oneSelectedManagementGrid = makeGrid(managementRows, [managementRows[0]]);
const grids = new Map([
  [qtyId, makeGrid(qtyRows)],
  [priceId, makeGrid(priceRows)],
  [managementId, oneSelectedManagementGrid],
]);
const graphs = new Map([
  [qtyId, makeGraph(qtyId)],
  [priceId, makeGraph(priceId)],
  [managementId, makeGraph(managementId)],
  [amountId, makeGraph(amountId)],
]);

let result = recreateGraphsForBudgetManagementPage(
  {},
  qtyId,
  priceId,
  "unusedPriceContainer",
  managementId,
  amountId,
  makeGraphRegistry(graphs),
  makeRegistry(grids)
);

assert(result.ok === true, `expected recreate ok=true, got ${result?.error?.message}`);
assert(graphs.get(qtyId).lastOption.series[0].data.join(",") === "2,3", "one selected row should render the qty line graph.");
assert(graphs.get(amountId).lastOption.series[0].data.join(",") === "20,60", "one selected row should render the amount line graph.");
assert(graphs.get(priceId).lastOption.series[0].data.join(",") === "10,20", "one selected row should render the price line graph.");
assert(graphs.get(managementId).lastOption.series.find((series) => series.name === "Qty").data.join(",") === "5", "bar graph should use selected management rows.");

oneSelectedManagementGrid.selectedData = [];
result = recreateGraphsForBudgetManagementPage(
  {},
  qtyId,
  priceId,
  "unusedPriceContainer",
  managementId,
  amountId,
  makeGraphRegistry(graphs),
  makeRegistry(grids)
);

assert(result.ok === true, `expected recreate empty-selection ok=true, got ${result?.error?.message}`);
assert(graphs.get(qtyId).lastOption.xAxis.data.length === 0, "no selected management row should clear the qty line graph.");
assert(graphs.get(amountId).lastOption.xAxis.data.length === 0, "no selected management row should clear the amount line graph.");
assert(graphs.get(priceId).lastOption.xAxis.data.length === 0, "no selected management row should clear the price line graph.");
assert(graphs.get(managementId).lastOption.series.find((series) => series.name === "Qty").data.join(",") === "12", "bar graph should use all management rows when none are selected.");

result = destroyAndRecreateGraphs(
  {},
  qtyId,
  "containerQuantityGraph",
  priceId,
  "containerPriceViewGraph",
  managementId,
  "containerdtBudgetManagementBarGraph",
  amountId,
  "containerAmountGraph",
  makeGraphRegistry(graphs),
  makeRegistry(grids)
);

assert(result.ok === true, `expected destroy/recreate ok=true, got ${result?.error?.message}`);
assert(graphs.size === 4, "destroy/recreate should register four graphs.");
assert(graphs.get(qtyId).theme === "dark", "destroy/recreate should use the current dark theme.");
assert(graphs.get(managementId).lastOption.series.find((series) => series.name === "Qty").data.join(",") === "12", "destroy/recreate should rerender the management bar graph.");

oneSelectedManagementGrid.selectedData = [managementRows[0]];
result = bindRecreationOfGraphs(
  "themeToggle",
  {
    dtBudgetQtyViewTableId: qtyId,
    dtBudgetQtyViewContainerId: "containerQuantityGraph",
    dtBudgetPriceViewTableId: priceId,
    dtBudgetPriceContainerId: "containerPriceViewGraph",
    dtBudgetManagementTableId: managementId,
    dtBudgetManagementContainerId: "containerdtBudgetManagementBarGraph",
    dtBudgetAmountGraphId: amountId,
    dtBudgetAmountContainerId: "containerAmountGraph",
    graphRegistry: makeGraphRegistry(graphs),
    registry: makeRegistry(grids),
  }
);

assert(result.ok === true, `expected bindRecreationOfGraphs ok=true, got ${result?.error?.message}`);
document.getElementById("themeToggle").dispatchEvent({ type: "click" });
assert(graphs.get(amountId).lastOption.series[0].data.join(",") === "20,60", "bindRecreationOfGraphs should render the amount graph on click.");
assert(graphs.get(managementId).lastOption.series.find((series) => series.name === "Qty").data.join(",") === "5", "bindRecreationOfGraphs should render the selected management bar graph on click.");
assert(graphs.get(amountId).resizeCount === 1, "bindRecreationOfGraphs should resize graphs after recreating them.");

const filterCellStyleOps = [
  {
    kind: "set-style",
    tableId: managementId,
    opId: 1,
    groupId: "selected-cell-test",
    payload: {
      scope: "cell",
      tableId: managementId,
      rowKey: 0,
      colKey: "PartNumber",
      className: "selected",
    },
  },
];

result = bindRedrawTablesOnClick("analysisToggle", [managementId, qtyId, priceId], makeRegistry(grids), filterCellStyleOps);
assert(result.ok === true, `expected bindRedrawTablesOnClick ok=true, got ${result?.error?.message}`);
document.getElementById("analysisToggle").dispatchEvent({ type: "click" });
await Promise.resolve();
assert(grids.get(managementId).redrawCount === 1, "bindRedrawTablesOnClick should redraw the management table.");
assert(grids.get(qtyId).redrawCount === 1, "bindRedrawTablesOnClick should redraw the quantity view table.");
assert(grids.get(managementId).lastScrolledRowKey === 0, "bindRedrawTablesOnClick should scroll the selected management row into frame.");
assert(grids.get(managementId).getCellElement(0, "PartNumber").classList.contains("tabulator-selected"), "bindRedrawTablesOnClick should restore selected filter cell styling.");

oneSelectedManagementGrid.selectedData = [managementRows[0]];
result = await runTableHooks(
  {
    [managementId]: {
      hooks: [
        {
          when: "afterGraphContainersShown",
          callback: recreateGraphsForBudgetManagementPage,
          args: [
            qtyId,
            priceId,
            "unusedPriceContainer",
            managementId,
            amountId,
            makeGraphRegistry(graphs),
            makeRegistry(grids),
          ],
        },
      ],
    },
  },
  managementId,
  "afterGraphContainersShown",
  {
    registry: makeRegistry(grids),
  }
);

assert(result.ok === true, `expected runTableHooks recreate ok=true, got ${result?.error?.message}`);
assert(graphs.get(managementId).lastOption.series.find((series) => series.name === "Qty").data.join(",") === "5", "runTableHooks should pass payload before recreate args.");

oneSelectedManagementGrid.selectedData = [];
result = await runTableHooks(
  {
    [managementId]: {
      hooks: [
        {
          when: "afterGraphContainersShown",
          callback: destroyAndRecreateGraphs,
          args: [
            qtyId,
            "containerQuantityGraph",
            priceId,
            "containerPriceViewGraph",
            managementId,
            "containerdtBudgetManagementBarGraph",
            amountId,
            "containerAmountGraph",
            makeGraphRegistry(graphs),
            makeRegistry(grids),
          ],
        },
      ],
    },
  },
  managementId,
  "afterGraphContainersShown",
  {
    graphRegistry: makeGraphRegistry(graphs),
    registry: makeRegistry(grids),
  }
);

assert(result.ok === true, `expected runTableHooks destroy/recreate ok=true, got ${result?.error?.message}`);
assert(graphs.get(qtyId).theme === "dark", "runTableHooks destroy/recreate should pass payload before stable args.");
assert(graphs.get(managementId).lastOption.series.find((series) => series.name === "Qty").data.join(",") === "12", "runTableHooks destroy/recreate should rerender all management rows when none are selected.");

console.log("PASS budgetManagement graph hooks smoke test");
