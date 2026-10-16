import test from "node:test";
import assert from "node:assert/strict";

import {
  competenceMatrixFormatter,
} from "../src/pages/competenceMatrix/helpers/formatters.js";


class FakeElement {
  constructor(tagName) {
    this.tagName = tagName;
    this.id = "";
    this.children = [];
    this.attributes = new Map();
    this.dataset = {};
    this.classList = {
      values: new Set(),
      add: (...names) => names.forEach(name => this.classList.values.add(name)),
      remove: (...names) => names.forEach(name => this.classList.values.delete(name)),
      contains: name => this.classList.values.has(name),
    };
  }

  appendChild(child) {
    this.children.push(child);
    return child;
  }

  setAttribute(name, value) {
    this.attributes.set(name, String(value));
  }

  querySelector(selector) {
    if (!selector.startsWith(".")) return null;
    const className = selector.slice(1);
    return this.children.find(child => child.classList.contains(className)) ?? null;
  }
}


globalThis.document = {
  createElement: tagName => new FakeElement(tagName),
  createElementNS: (_namespace, tagName) => new FakeElement(tagName),
};


test("score selector id combines the row index and formatted skill name", () => {
  const row = {
    getData: () => ({_id: "alice-example", Type: "E"}),
    getIndex: () => "alice-example",
  };
  const cell = {
    getValue: () => 3,
    getField: () => "skill_101",
    getRow: () => row,
    getColumn: () => ({
      getDefinition: () => ({title: "Problem Solving"}),
    }),
  };

  const scoreCell = competenceMatrixFormatter(cell);
  const selector = scoreCell.querySelector(
    ".competence-matrix__score-selector"
  );

  assert.equal(
    selector.id,
    "score-selector-alice-example-problem-solving"
  );
  assert.equal(scoreCell.dataset.rowId, "alice-example");
  assert.equal(scoreCell.dataset.field, "skill_101");
});


function makeTotalCell(totalScore, totalRequiredScore) {
  const element = new FakeElement("div");
  return {
    element,
    cell: {
      getValue: () => totalScore,
      getField: () => "totalScore",
      getElement: () => element,
      getRow: () => ({
        getData: () => ({Type: "E", totalScore, totalRequiredScore}),
      }),
    },
  };
}


test("employee total formatter uses the flexibility met and unmet colors", () => {
  const met = makeTotalCell(7, 7);
  assert.equal(competenceMatrixFormatter(met.cell), 7);
  assert.equal(
    met.element.classList.contains("competence-flexibility--met"),
    true
  );

  const unmet = makeTotalCell(6, 7);
  assert.equal(competenceMatrixFormatter(unmet.cell), 6);
  assert.equal(
    unmet.element.classList.contains("competence-flexibility--unmet"),
    true
  );
});


test("flexibility formatter assigns a stable row-and-column cell id", () => {
  const element = new FakeElement("div");
  const row = {
    getIndex: () => "flexibility-check",
    getData: () => ({Type: "FC", skill_101: 1}),
  };
  const cell = {
    getValue: () => 1,
    getField: () => "skill_101",
    getElement: () => element,
    getRow: () => row,
    getTable: () => ({
      getData: () => [
        {_id: "department-required", Type: "PR", skill_101: 2},
        {_id: "flexibility-check", Type: "FC", skill_101: 1},
      ],
    }),
  };

  assert.equal(competenceMatrixFormatter(cell), 1);
  assert.equal(
    element.id,
    "competence-matrix-cell-flexibility-check-skill_101"
  );
  assert.equal(
    element.classList.contains("competence-flexibility--unmet"),
    true
  );
});


test("required-total refresh recolors its employee total-score cell", () => {
  const scoreElement = new FakeElement("div");
  const requiredElement = new FakeElement("div");
  const rowData = {Type: "E", totalScore: 6, totalRequiredScore: 7};
  const scoreCell = {getElement: () => scoreElement};
  const row = {
    getData: () => rowData,
    getCell: field => field === "totalScore" ? scoreCell : null,
  };
  const requiredCell = {
    getValue: () => rowData.totalRequiredScore,
    getField: () => "totalRequiredScore",
    getElement: () => requiredElement,
    getRow: () => row,
  };

  competenceMatrixFormatter(requiredCell);
  assert.equal(
    scoreElement.classList.contains("competence-flexibility--unmet"),
    true
  );

  rowData.totalRequiredScore = 5;
  competenceMatrixFormatter(requiredCell);
  assert.equal(scoreElement.classList.contains("competence-flexibility--met"), true);
  assert.equal(
    scoreElement.classList.contains("competence-flexibility--unmet"),
    false
  );
});
