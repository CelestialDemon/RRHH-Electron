import test from "node:test";
import assert from "node:assert/strict";


class FakeHTMLElement {
  constructor(id, classNames = []) {
    this.id = id;
    this.classes = new Set(classNames);
    this.classList = {
      add: (...names) => names.forEach(name => this.classes.add(name)),
      remove: (...names) => names.forEach(name => this.classes.delete(name)),
      contains: name => this.classes.has(name),
      toggle: name => {
        if (this.classes.has(name)) this.classes.delete(name);
        else this.classes.add(name);
      },
    };
  }
}


globalThis.HTMLElement = FakeHTMLElement;
globalThis.HTMLInputElement = class extends FakeHTMLElement {};
globalThis.window = {Tabulator: function TabulatorMock() {}};

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    return elements.get(id) ?? null;
  },
};

const {makeAddClassOp, makeRemoveClassOp} = await import(
  "../src/functions/operations/generation/class_ops.js"
);
const {undoOperations, redoOperations} = await import(
  "../src/functions/utilities/operation_utilities.js"
);
const {
  handleOpsWithUIVisualOperations,
  historyReRenderingOrchestrator,
} = await import(
  "../src/functions/utilities/history_utilities.js"
);


function makeTablesStates(operations) {
  return {op: [...operations], stackRedo: []};
}


test("undoing a menu-only open hides it and restores the previously open menu", async () => {
  elements.clear();
  const openedMenu = new FakeHTMLElement("score-selector-employee-1-skill-1");
  const clickedMenu = new FakeHTMLElement(
    "score-selector-employee-2-skill-1",
    ["hidden"]
  );
  elements.set(openedMenu.id, openedMenu);
  elements.set(clickedMenu.id, clickedMenu);

  const groupId = "open-score-menu";
  const operations = [
    makeAddClassOp(groupId, 1, openedMenu.id, "hidden"),
    makeRemoveClassOp(groupId, 2, clickedMenu.id, "hidden"),
  ];
  const tablesStates = makeTablesStates(operations);
  const historyContext = {
    tablesStates,
    tableData: {bases: {}, views: {}},
    registry: {getGrid() {}},
    tablesInformation: {},
    behaviors: {},
  };

  openedMenu.classList.add("hidden");
  clickedMenu.classList.remove("hidden");

  const undone = undoOperations(tablesStates);
  assert.equal(undone.ok, true);
  const replayResult = await historyReRenderingOrchestrator({
    ...historyContext,
    operations: undone.data,
    how: "undo",
  });

  assert.equal(replayResult.ok, true);
  assert.equal(clickedMenu.classList.contains("hidden"), true);
  assert.equal(openedMenu.classList.contains("hidden"), false);

  const redone = redoOperations(tablesStates);
  assert.equal(redone.ok, true);
  assert.equal((await historyReRenderingOrchestrator({
    ...historyContext,
    operations: redone.data,
    how: "redo",
  })).ok, true);
  assert.equal(clickedMenu.classList.contains("hidden"), false);
  assert.equal(openedMenu.classList.contains("hidden"), true);
});


test("undoing a score selection reopens its menu", () => {
  elements.clear();
  const menu = new FakeHTMLElement("score-selector-employee-1-skill-1");
  elements.set(menu.id, menu);

  const operation = makeAddClassOp(
    "select-score",
    1,
    menu.id,
    "hidden"
  );
  const tablesStates = makeTablesStates([operation]);
  menu.classList.add("hidden");

  const undone = undoOperations(tablesStates);
  assert.equal(undone.ok, true);
  assert.equal(handleOpsWithUIVisualOperations({
    operations: undone.data,
    tablesStates,
    how: "undo",
  }).ok, true);
  assert.equal(menu.classList.contains("hidden"), false);
});
