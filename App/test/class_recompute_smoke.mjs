globalThis.window = { aq: {}, Tabulator: function TabulatorMock() {} };

class FakeHTMLElement {
  constructor(id, className = "") {
    this.id = id;
    this.className = className;
  }

  get classList() {
    return new Set(String(this.className).split(/\s+/).filter(Boolean));
  }
}

globalThis.HTMLElement = FakeHTMLElement;

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    return elements.get(id) ?? null;
  },
};

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function asSet(className) {
  return new Set(String(className).split(/\s+/).filter(Boolean));
}

async function main() {
  const { computeClassNames } = await import("../src/functions/operations/computation/operation_computation.js");
  const { applyClassOperations } = await import("../src/functions/operations/application/operation_application.js");

  // Scenario A: preserve unmanaged classes and apply only current-element class ops.
  const elA = new FakeHTMLElement("elA", "base keep selected");
  elements.set("elA", elA);

  const opsA = [
    { kind: "remove-class", elementId: "elA", payload: { className: "selected" } },
    { kind: "add-class", elementId: "elA", payload: { className: "active" } },
    { kind: "add-class", elementId: "elB", payload: { className: "keep" } },
  ];

  const computedA = computeClassNames(
    opsA,
    "elA",
    new Set(["base", "keep", "selected"]),
    new Set(["selected", "active"]),
  );

  assert(computedA?.ok === true, `Scenario A compute failed: ${computedA?.error?.message ?? "Unknown error"}`);
  const computedSetA = new Set(computedA.data);
  assert(computedSetA.has("base"), "Scenario A: missing class 'base'.");
  assert(computedSetA.has("keep"), "Scenario A: missing class 'keep'.");
  assert(computedSetA.has("active"), "Scenario A: missing class 'active'.");
  assert(!computedSetA.has("selected"), "Scenario A: class 'selected' should be removed.");

  const appliedA = applyClassOperations(opsA, "elA");
  assert(appliedA?.ok === true, `Scenario A apply failed: ${appliedA?.error?.message ?? "Unknown error"}`);

  const finalSetA = asSet(elA.className);
  assert(finalSetA.has("base"), "Scenario A final: missing class 'base'.");
  assert(finalSetA.has("keep"), "Scenario A final: missing class 'keep'.");
  assert(finalSetA.has("active"), "Scenario A final: missing class 'active'.");
  assert(!finalSetA.has("selected"), "Scenario A final: class 'selected' should be removed.");

  // Scenario B: deterministic replay toggles from operation history (starts from empty managed set),
  // while preserving unmanaged classes.
  const elB = new FakeHTMLElement("elB", "persistent selected highlighted");
  elements.set("elB", elB);

  const opsB = [
    { kind: "remove-class", elementId: "elB", payload: { className: "selected" } },
    { kind: "toggle-class", elementId: "elB", payload: { className: "highlighted" } },
  ];

  const appliedB = applyClassOperations(opsB, "elB");
  assert(appliedB?.ok === true, `Scenario B apply failed: ${appliedB?.error?.message ?? "Unknown error"}`);

  const finalSetB = asSet(elB.className);
  assert(finalSetB.has("persistent"), "Scenario B final: unmanaged class 'persistent' must be preserved.");
  assert(!finalSetB.has("selected"), "Scenario B final: class 'selected' should be removed.");
  assert(finalSetB.has("highlighted"), "Scenario B final: class 'highlighted' should be toggled on by replay semantics.");

  console.log("PASS class recomputation smoke test");
}

await main();
