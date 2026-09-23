import test from "node:test";
import assert from "node:assert/strict";

import {
  buildSkillGroupSkillsColumns,
} from "../src/pages/competenceMatrix/helpers/helpers.js";


const totalGroupWidth = (groupColumn) => groupColumn.columns.reduce(
  (total, column) => total + column.width,
  0
);


test("skill columns expand to make a long group title readable", () => {
  const title = "Electrical Maintenance";
  const [groupColumn] = buildSkillGroupSkillsColumns([{
    skillGroupId: 1,
    skillGroup: title,
    skills: [{skillId: 1, skillName: "Reading diagrams"}],
  }]);

  assert.ok(totalGroupWidth(groupColumn) >= title.length * 9);
  assert.equal(groupColumn.columns[0].width, groupColumn.columns[0].minWidth);
  assert.equal(groupColumn.columns[0].width, groupColumn.columns[0].maxWidth);
});


test("extra group-title width is distributed across its skill columns", () => {
  const title = "Long Group Title";
  const [groupColumn] = buildSkillGroupSkillsColumns([{
    skillGroupId: 1,
    skillGroup: title,
    skills: [
      {skillId: 1, skillName: "First"},
      {skillId: 2, skillName: "Second"},
      {skillId: 3, skillName: "Third"},
    ],
  }]);
  const widths = groupColumn.columns.map(column => column.width);

  assert.ok(totalGroupWidth(groupColumn) >= title.length * 9);
  assert.ok(Math.max(...widths) - Math.min(...widths) <= 1);
});


test("group-title sizing never shrinks configured skill widths", () => {
  const [groupColumn] = buildSkillGroupSkillsColumns([{
    skillGroupId: 1,
    skillGroup: "Short",
    skills: [
      {skillId: 1, skillName: "First"},
      {skillId: 2, skillName: "Second"},
    ],
  }], {
    skillColumn: {width: 64},
  });

  assert.deepEqual(
    groupColumn.columns.map(column => column.width),
    [64, 64]
  );
});
