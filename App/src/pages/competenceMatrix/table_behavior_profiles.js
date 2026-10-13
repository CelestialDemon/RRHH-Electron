// module with the table behabiour definitions

// Purpose: 
// Generate the behaviour profiles of the tables so that we can later bind them to the table.
// behavior profile of the table would be the value of the tableBehavior exported .typeOfTable (sourceTable, targetTable... whatever).

// table_behavior_profiles.js
import {
  onGridDepartmentRequiredCellDoubleClick,
  onGridScoreCellClick
} from "./callbacks/score_menu_callbacks.js";
import { onDoubleClickEmployeeRenderGraphPopUp } from "./graphs/callbacks.js";

// filter instructions should be declared from there to not make the init_table_UI function too narrow.
// Format: { targetTableId: { sourceColName: targetColName } }.
export const filterInstructions = {};

// NOTA importante, filterInstructions are going to have to be imported from the renderer (100%)
// can be passed via the context of the tableInstructions.
// Tabulator grid behaviors have to be like this:
// we will pass a object with the arguments and decouple inside, making it safe for the later type check. (Great!!!).
export const gridBehaviorProfiles = {
  targetTable: (ctx) => ({}),

  sourceTable: (ctx) => ({
    id: ctx.tableId,
    events: {
      cellClick: [
        {
          key: "hideShowScoreSelectionMenu",
          when: "normal",
          callback: onGridScoreCellClick,
          ctxSpec: [
            {name: "tablesStates", type: "object", requiredKeys: ["op", "getOpCounter"]},
            {name: "registry", type: "object", requiredKeys: ["getGrid"]},
            {name: "gridId", type: "string", nonEmpty: true},
            {name: "dtSupervisedPositionRequirementSkillsTableId", type: "string", nonEmpty: true},
            {name: "dtSupervisedPositionEmployeesFlexibilityCheckTableId", type: "string", nonEmpty: true},
            {name: "dtSupervisedPositionEmployeesSkillCurrentScoresTableId", type: "string", nonEmpty: true},
            {name: "dtSupervisedPositionEmployeesAllScoresTableId", type: "string", nonEmpty: true},
            {name: "plantCodeSelectorInputId", type: "string", nonEmpty: true},
            {name: "departmentNameSelectorInputId", type: "string", nonEmpty: true}
          ]
        }
      ],
      cellDblClick: [
        {
          key: "editDepartmentRequired",
          when: "normal",
          callback: onGridDepartmentRequiredCellDoubleClick,
          ctxSpec: [
            {name: "gridId", type: "string", nonEmpty: true},
            {name: "requirementsTableId", type: "string", nonEmpty: true},
            {name: "flexibilityTableId", type: "string", nonEmpty: true},
            {name: "currentScoresTableId", type: "string", nonEmpty: true},
            {name: "plantCodeSelectorInputId", type: "string", nonEmpty: true},
            {name: "departmentNameSelectorInputId", type: "string", nonEmpty: true},
            {name: "tablesStates", type: "object", requiredKeys: ["op", "getOpCounter"]},
            {name: "tableData", type: "object", requiredKeys: ["bases", "views"]},
            {name: "registry", type: "object", requiredKeys: ["getGrid"]},
            {name: "blockedCols", type: "array", optional: true},
            {name: "options", type: "object", optional: true}
          ]
        },
        {
          key: "renderEmployeeRadarGraph",
          when: "normal",
          callback: onDoubleClickEmployeeRenderGraphPopUp,
          ctxSpec: [
            {name: "gridId", type: "string", nonEmpty: true},
            {name: "dtSupervisedPositionEmployeesFlexibilityCheckTableId", type: "string", nonEmpty: true},
            {name: "departmentNameSelectorInputId", type: "string", nonEmpty: true},
            {name: "graphPopupContainerId", type: "string", nonEmpty: true},
            {name: "graphContainerId", type: "string", nonEmpty: true},
            {name: "graphSkillMapId", type: "string", nonEmpty: true},
            {name: "graphPopupTitleId", type: "string", nonEmpty: true},
            {name: "tablesStates", type: "object", requiredKeys: ["op", "getOpCounter"]},
            {name: "registry", type: "object", requiredKeys: ["getGrid"]},
            {name: "graphRegistry", type: "object", requiredKeys: ["getGraph", "setGraph", "destroyGraph", "destroyAllGraphs"]}
          ]
        }
      ]
    }
  })
};
