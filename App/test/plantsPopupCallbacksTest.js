import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";
import locationValidation from "../preload/location_validation.cjs";
import { createTablesStates } from "../src/functions/tables_states.js";

globalThis.locationValidation = locationValidation;
globalThis.aq = aq;

class FakeClassList {
  #classes = new Set();

  add(...classNames) {
    for (const className of classNames) this.#classes.add(className);
  }

  remove(...classNames) {
    for (const className of classNames) this.#classes.delete(className);
  }

  toggle(className, force) {
    if (force === true) {
      this.#classes.add(className);
      return true;
    }
    if (force === false) {
      this.#classes.delete(className);
      return false;
    }
    if (this.#classes.has(className)) {
      this.#classes.delete(className);
      return false;
    }
    this.#classes.add(className);
    return true;
  }

  contains(className) {
    return this.#classes.has(className);
  }
}

class FakeHTMLElement {
  constructor(id = "") {
    this.id = id;
    this.dataset = {};
    this.classList = new FakeClassList();
    this.parentElement = null;
  }

  closest() {
    return null;
  }

  querySelector() {
    return null;
  }

  querySelectorAll() {
    return [];
  }
}

class FakeHTMLInputElement extends FakeHTMLElement {
  constructor(value = "") {
    super();
    this.value = value;
    this.name = "";
  }
}

globalThis.HTMLElement = FakeHTMLElement;
globalThis.HTMLInputElement = FakeHTMLInputElement;

const { onClickConfirmButtonInsertPlantsPopUp } = await import(
  "../src/pages/plants/popUp/callbacks.js"
);

const existingPlant = {
  plantCode: "MAD-01",
  plantName: "Madrid Plant",
  country: "Spain",
  city: "Madrid",
};

function createFixture(values, rows = [existingPlant]) {
  const popupContainer = new FakeHTMLElement("insertPlantPopUpContainer");
  const popup = new FakeHTMLElement("insertPlantPopup");
  popup.parentElement = popupContainer;

  const fields = Object.entries(values).map(([fieldName, value], index) => {
    const field = new FakeHTMLElement(`plant-field-${index}`);
    const input = new FakeHTMLInputElement(value);
    field.dataset.sourceFieldName = fieldName;
    field.querySelector = () => input;
    return { fieldName, field, input };
  });

  popup.querySelectorAll = () => fields.map(({ field }) => field);

  const target = new FakeHTMLElement("confirmPlantButton");
  target.closest = () => popup;

  const event = {
    target,
    stopPropagation() {},
    preventDefault() {},
  };

  const initialTable = aq.from(rows);
  const tablesStates = createTablesStates({ tableIds: ["plants"] });
  tablesStates.plants = initialTable;
  tablesStates.Initplants = initialTable;

  const dialogs = { errors: [], successes: [] };
  globalThis.window = {
    api: {
      showErrorDialog: async (...args) => {
        dialogs.errors.push(args);
        return { ok: true };
      },
      showSuccessDialog: async (...args) => {
        dialogs.successes.push(args);
        return { ok: true };
      },
    },
  };

  const args = [
    event,
    "plants",
    { bases: { plants: { tableId: "plants", render: false } }, views: {} },
    tablesStates,
    { getGrid() { return null; } },
    {},
    {},
  ];

  return {
    args,
    dialogs,
    fields: Object.fromEntries(fields.map(item => [item.fieldName, item])),
    popupContainer,
    tablesStates,
  };
}

test("plant popup marks every missing required field red", async () => {
  const fixture = createFixture({
    plantCode: " ",
    plantName: "New Plant",
    country: "",
    city: "Madrid",
  });

  const result = await onClickConfirmButtonInsertPlantsPopUp(...fixture.args);

  assert.equal(result.ok, true);
  assert.deepEqual(result.data.missingFields, ["plantCode", "country"]);
  assert.deepEqual(result.data.wrongFields, []);
  assert.equal(fixture.fields.plantCode.field.classList.contains("missing-field"), true);
  assert.equal(fixture.fields.country.field.classList.contains("missing-field"), true);
  assert.equal(fixture.fields.plantName.field.classList.contains("missing-field"), false);
  assert.equal(fixture.tablesStates.op.length, 0);
});

test("plant popup marks a city that does not belong to the country red", async () => {
  const fixture = createFixture({
    plantCode: "PAR-ES",
    plantName: "Wrong Location",
    country: "Spain",
    city: "Paris",
  });

  const result = await onClickConfirmButtonInsertPlantsPopUp(...fixture.args);

  assert.equal(result.ok, true);
  assert.deepEqual(result.data.missingFields, []);
  assert.deepEqual(result.data.wrongFields, ["city"]);
  assert.equal(fixture.fields.country.field.classList.contains("missing-field"), false);
  assert.equal(fixture.fields.city.field.classList.contains("missing-field"), true);
  assert.equal(fixture.tablesStates.op.length, 0);
});

test("plant popup shows an error dialog for duplicate plant codes or names", async () => {
  const duplicateCode = createFixture({
    plantCode: "MAD-01",
    plantName: "Another Plant",
    country: "Spain",
    city: "Barcelona",
  });
  const codeResult = await onClickConfirmButtonInsertPlantsPopUp(...duplicateCode.args);

  assert.deepEqual(codeResult.data.duplicateFields, ["plantCode"]);
  assert.equal(duplicateCode.dialogs.errors.length, 1);
  assert.equal(duplicateCode.tablesStates.op.length, 0);

  const duplicateName = createFixture({
    plantCode: "MAD-02",
    plantName: "Madrid Plant",
    country: "Spain",
    city: "Barcelona",
  });
  const nameResult = await onClickConfirmButtonInsertPlantsPopUp(...duplicateName.args);

  assert.deepEqual(nameResult.data.duplicateFields, ["plantName"]);
  assert.equal(duplicateName.dialogs.errors.length, 1);
  assert.equal(duplicateName.tablesStates.op.length, 0);
});

test("plant popup stores a valid insertion operation and updated plants table", async () => {
  const fixture = createFixture({
    plantCode: " BCN-01 ",
    plantName: " Barcelona Plant ",
    country: " Spain ",
    city: " Barcelona ",
  });

  const result = await onClickConfirmButtonInsertPlantsPopUp(...fixture.args);

  assert.deepEqual(result, { ok: true });
  assert.equal(fixture.dialogs.errors.length, 0);
  assert.equal(fixture.dialogs.successes.length, 1);
  assert.equal(fixture.tablesStates.op.length, 1);
  assert.equal(fixture.tablesStates.op[0].kind, "insert-row");
  assert.deepEqual(
    fixture.tablesStates.op[0].payload.objectColumnsValues,
    {
      plantCode: "BCN-01",
      plantName: "Barcelona Plant",
      country: "Spain",
      city: "Barcelona",
    }
  );
  assert.deepEqual(
    fixture.tablesStates.op[0].payload.queryParamsArray[0].params,
    ["BCN-01", "Barcelona Plant", "Spain", "Barcelona"]
  );
  assert.deepEqual(fixture.tablesStates.plants.objects().at(-1), {
    plantCode: "BCN-01",
    plantName: "Barcelona Plant",
    country: "Spain",
    city: "Barcelona",
  });
  assert.equal(fixture.popupContainer.classList.contains("hidden"), true);
  for (const { input } of Object.values(fixture.fields)) {
    assert.equal(input.value, "");
  }
});
