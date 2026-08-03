class FakeHTMLElement {
  constructor(id) {
    this.id = id;
    this.className = "";
  }
}

globalThis.HTMLElement = FakeHTMLElement;
globalThis.window = { Tabulator: function TabulatorMock() {} };

const elements = new Map();
globalThis.document = {
  getElementById(id) {
    return elements.get(id) ?? null;
  },
};

function unwrapOrThrow(result, label) {
  if (!result || result.ok !== true) {
    throw new Error(`${label} failed: ${result?.error?.message ?? "Unknown error"}`);
  }
  return result.data;
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function runScenario(ops, elementId, computeClassNames, applyClassOperations) {
  const classNames = unwrapOrThrow(computeClassNames(ops, elementId), "computeClassNames");
  const applyResult = applyClassOperations(ops, elementId);
  if (!applyResult || applyResult.ok !== true) {
    throw new Error(`applyClassOperations failed: ${applyResult?.error?.message ?? "Unknown error"}`);
  }
  return classNames;
}

async function main() {
  const { makeAddClassOp, makeRemoveClassOp, makeToggleClassOp } = await import("../src/functions/operations/generation/class_ops.js");
  const { computeClassNames } = await import("../src/functions/operations/computation/operation_computation.js");
  const { applyClassOperations } = await import("../src/functions/operations/application/operation_application.js");

  const elementId = "demo-el";
  const el = new FakeHTMLElement(elementId);
  elements.set(elementId, el);

  const opsA = [
    makeAddClassOp("g1", "1", elementId, "selected"),
    makeAddClassOp("g1", "2", elementId, "active"),
    makeToggleClassOp("g1", "3", elementId, "selected"),
    makeRemoveClassOp("g1", "4", elementId, "active"),
  ].filter(Boolean);

  const resultA = runScenario(opsA, elementId, computeClassNames, applyClassOperations);
  assert(Array.isArray(resultA), "Scenario A: computed classes should be an array.");
  assert(resultA.length === 0, `Scenario A: expected empty class list, got ${JSON.stringify(resultA)}`);
  assert(el.className === "", `Scenario A: expected empty className, got '${el.className}'`);

  const opsB = [
    makeAddClassOp("g2", "1", elementId, "alpha"),
    makeToggleClassOp("g2", "2", elementId, "beta"),
    makeToggleClassOp("g2", "3", elementId, "beta"),
    makeAddClassOp("g2", "4", elementId, "gamma"),
  ].filter(Boolean);

  const resultB = runScenario(opsB, elementId, computeClassNames, applyClassOperations);
  assert(resultB.includes("alpha"), "Scenario B: expected alpha in computed classes.");
  assert(resultB.includes("gamma"), "Scenario B: expected gamma in computed classes.");
  assert(!resultB.includes("beta"), "Scenario B: expected beta removed by toggle pair.");

  const classSet = new Set(el.className.split(" ").filter(Boolean));
  assert(classSet.has("alpha") && classSet.has("gamma"), `Scenario B: className mismatch '${el.className}'`);
  assert(!classSet.has("beta"), `Scenario B: beta should not be in className '${el.className}'`);

  console.log("PASS class ops replay check");
}

await main();
