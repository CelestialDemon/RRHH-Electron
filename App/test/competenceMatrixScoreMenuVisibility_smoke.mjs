import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


globalThis.aq = aq;
globalThis.window = {aq, api: {}};

const {createTablesStates, setTablesStateMetadata} = await import(
  "../src/functions/tables_states.js"
);
const {onGridScoreCellClick} = await import(
  "../src/pages/competenceMatrix/callbacks/score_menu_callbacks.js"
);
const {onGridScoreCellClick: onGlobalGridScoreCellClick} = await import(
  "../src/pages/competenceMatrixGlobal/callbacks/score_menu_callbacks.js"
);


function makeClassList(initialClasses = []) {
  const classes = new Set(initialClasses);
  return {
    add: (...names) => names.forEach(name => classes.add(name)),
    contains: name => classes.has(name),
    toggle(name) {
      if (classes.has(name)) classes.delete(name);
      else classes.add(name);
    },
  };
}


function makePositionSkillScenario(hasAccess = true) {
  const menu = {
    id: "score-selector-position-10-safety",
    classList: makeClassList(["hidden"]),
  };
  const ownerDocument = {
    querySelectorAll: () => [menu],
  };
  const cellElement = {
    ownerDocument,
    matches: () => false,
    querySelector: selector => (
      selector.includes("competence-matrix__score-selector") ? menu : null
    ),
    closest: () => null,
  };
  const row = {
    getData: () => ({Type: "P"}),
  };
  const cell = {
    getValue: () => 3,
    getRow: () => row,
    getElement: () => cellElement,
  };
  const tablesStates = createTablesStates();
  setTablesStateMetadata(tablesStates, "hasAccess", hasAccess);

  return {
    eventArgs: [{target: {closest: () => null}}, cell],
    context: {tablesStates},
    menu,
    tablesStates,
  };
}


for (const [pageName, callback] of [
  ["competenceMatrix", onGridScoreCellClick],
  ["competenceMatrixGlobal", onGlobalGridScoreCellClick],
]) {
  test(`${pageName} opens the position skill selector for an authorized user`, () => {
    const scenario = makePositionSkillScenario(true);
    const result = callback(scenario.eventArgs, scenario.context);

    assert.equal(result.ok, true, result.error?.message);
    assert.equal(scenario.menu.classList.contains("hidden"), false);
    assert.equal(scenario.tablesStates.op.length, 1);
    assert.equal(scenario.tablesStates.op[0].kind, "remove-class");
  });
}


test("position-requirement access survives a table-state reset", () => {
  const tablesStates = createTablesStates({tableIds: ["requirements"]});
  setTablesStateMetadata(tablesStates, "hasAccess", true);

  tablesStates.reset();

  assert.equal(tablesStates.hasAccess, true);
  assert.equal(Object.keys(tablesStates).includes("hasAccess"), false);
});
