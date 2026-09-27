import test from "node:test";
import assert from "node:assert/strict";
import * as aq from "arquero";


globalThis.aq = aq;

const {generateCompetenceMatrixGridConfig} = await import(
  "../src/pages/competenceMatrix/helpers/helpers.js"
);


test("employee totals use unique skills and the first encountered position", () => {
  const requirements = aq.from([
    {positionId: 10, positionName: "Role A", skillId: 1, skillName: "A", skillGroupId: 1, skillGroup: "Core", requiredScore: 3, departmentId: 1, departmentName: "D", requiredPeople: 1, plantCode: "P"},
    {positionId: 10, positionName: "Role A", skillId: 2, skillName: "B", skillGroupId: 1, skillGroup: "Core", requiredScore: 2, departmentId: 1, departmentName: "D", requiredPeople: 1, plantCode: "P"},
    {positionId: 20, positionName: "Role B", skillId: 1, skillName: "A", skillGroupId: 1, skillGroup: "Core", requiredScore: 4, departmentId: 1, departmentName: "D", requiredPeople: 1, plantCode: "P"},
    {positionId: 20, positionName: "Role B", skillId: 2, skillName: "B", skillGroupId: 1, skillGroup: "Core", requiredScore: 4, departmentId: 1, departmentName: "D", requiredPeople: 1, plantCode: "P"},
  ]);
  const employees = aq.from([
    {positionId: 20, positionName: "Role B", employeeId: "e1", FullName: "One", skillId: 1, skillName: "A", score: 3},
    {positionId: 20, positionName: "Role B", employeeId: "e1", FullName: "One", skillId: 2, skillName: "B", score: 4},
    {positionId: 10, positionName: "Role A", employeeId: "e1", FullName: "One", skillId: 1, skillName: "A", score: 3},
    {positionId: 10, positionName: "Role A", employeeId: "e1", FullName: "One", skillId: 2, skillName: "B", score: 4},
    {positionId: 10, positionName: "Role A", employeeId: "e2", FullName: "Two", skillId: 1, skillName: "A", score: 3},
    {positionId: 10, positionName: "Role A", employeeId: "e2", FullName: "Two", skillId: 2, skillName: "B", score: 2},
  ]);
  const flexibility = aq.from([
    {departmentId: 1, employeeId: "e1", positionId: 20, skillId: 1, requiredScore: 4, score: 3},
    {departmentId: 1, employeeId: "e1", positionId: 20, skillId: 2, requiredScore: 4, score: 4},
    {departmentId: 1, employeeId: "e2", positionId: 10, skillId: 1, requiredScore: 3, score: 3},
    {departmentId: 1, employeeId: "e2", positionId: 10, skillId: 2, requiredScore: 2, score: 2},
  ]);

  const result = generateCompetenceMatrixGridConfig(
    requirements,
    employees,
    flexibility
  );
  assert.equal(result.ok, true);

  const employeeOne = result.data.data.find(row => row.employeeId === "e1");
  const employeeTwo = result.data.data.find(row => row.employeeId === "e2");
  assert.equal(employeeOne.totalScore, 7);
  assert.equal(employeeOne.totalRequiredScore, 8);
  assert.equal(employeeTwo.totalScore, 5);
  assert.equal(employeeTwo.totalRequiredScore, 5);
});
