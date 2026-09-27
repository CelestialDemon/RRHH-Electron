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
