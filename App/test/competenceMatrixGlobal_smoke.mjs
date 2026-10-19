import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


globalThis.aq = aq;

const {generateCompetenceMatrixGridConfig} = await import(
  "../src/pages/competenceMatrixGlobal/helpers/helpers.js"
);


test("global matrix uses one plant model and employees from every plant", () => {
  const requirements = aq.from([
    {positionId: 10, positionName: "Operator", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 1, departmentName: "Assembly", requiredPeople: 1, plantCode: "P1"},
    {positionId: 11, positionName: "Leader", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 4, departmentId: 1, departmentName: "Assembly", requiredPeople: 1, plantCode: "P1"},
    {positionId: 20, positionName: "Operator", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 2, departmentName: "Assembly", requiredPeople: 1, plantCode: "P2"},
    {positionId: 21, positionName: "Leader", skillId: 1, skillName: "Safety", skillGroupId: 1, skillGroup: "Core", requiredScore: 4, departmentId: 2, departmentName: "Assembly", requiredPeople: 1, plantCode: "P2"}
  ]);
  const employees = aq.from([
    {positionId: 10, positionName: "Operator", departmentName: "Assembly", plantCode: "P1", employeeId: "E1", FullName: "Alice", skillId: 1, skillName: "Safety", score: 3},
    {positionId: 20, positionName: "Operator", departmentName: "Assembly", plantCode: "P2", employeeId: "E2", FullName: "Bob", skillId: 1, skillName: "Safety", score: 2},
    {positionId: 21, positionName: "Leader", departmentName: "Assembly", plantCode: "P2", employeeId: "E3", FullName: "Cara", skillId: 1, skillName: "Safety", score: 4}
  ]);

  const result = generateCompetenceMatrixGridConfig(requirements, employees);
  assert.equal(result.ok, true);

  const positionRows = result.data.data.filter(row => row.Type === "P");
  const employeeRows = result.data.data.filter(row => row.Type === "E");

  assert.deepEqual(positionRows.map(row => row.positionId), [10, 11]);
  assert.deepEqual(employeeRows.map(row => row.employeeId), ["E1", "E2", "E3"]);
  assert.equal(
    employeeRows.find(row => row.employeeId === "E2").totalRequiredScore,
    3
  );
  assert.equal(
    employeeRows.find(row => row.employeeId === "E3").totalRequiredScore,
    4
  );
  assert.equal(result.data.data.some(row => row.Type === "PR"), false);
  assert.equal(result.data.data.some(row => row.Type === "FC"), false);
});
