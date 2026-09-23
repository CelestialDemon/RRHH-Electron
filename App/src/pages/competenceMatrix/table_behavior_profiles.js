// module with the table behabiour definitions

// Purpose: 
// Generate the behaviour profiles of the tables so that we can later bind them to the table.
// behavior profile of the table would be the value of the tableBehavior exported .typeOfTable (sourceTable, targetTable... whatever).

// table_behavior_profiles.js
import { onlyCtrlClick, onlyNormalClick, delayClickUnlessDblclick, cancelClickThen } from "../../functions/utilities/callback_utilities.js";
import * as gridCallbacks from "../../functions/callbacks/tables/grid_callbacks.js";
import { unwrapSync } from "../../functions/utils.js";
import { onDoubleClickBudgetQtyChangesModificationValueColumn } from "./callbacks/callbacks.js";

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
      rowClick: [
        {
          key: "toggleRowSelection",
          when: "normal",
          callback: gridCallbacks.toggleCellSelection, 
          ctxSpec: [
            { name: "sourceTableId", type: "string", nonEmpty: true },
            { name: "tablesStates", type: "object" }
          ]
        },
        // {
        //   key: "hideShowScoreSelectionMenu",
        //   when: "normal",
        //   callback: ,
        //   ctxSpec: [
        //     {name: "sourceTableId", type: "string", nonEmpty: true},
        //     {name: "tablesStates", type: "object"}
        //   ]
        // }
      ],
      cellDblClick: [
        {
          key: "doubleClick_updateValue",
          when: "normal",
          callback: onDoubleClickBudgetQtyChangesModificationValueColumn,
          ctxSpec: [
            { name: "sourceTableId", type: "string", nonEmpty: true },
            { name: "budgetScenariosTableId", type: "string", nonEmpty: true },
            { name: "tablesStates", type: "object", requiredKeys: ["op"] },
            { name: "registry", type: "object" },
            { name: "tablesInformation", type: "object", requiredKeys: ["tables"] },
            { name: "tableData", type: "object", requiredKeys: ["bases", "views"] },
            { name: "blockedCols", type: "array", optional: true },
            { name: "enforcedTypes", type: "object", optional: true },
            { name: "options", type: "object", optional: true }
          ]
        }
      ], 
      // event on the cell click for the filtering
      cellContext: [
        {
          key: "rightClick_filter",
          when: "normal",
          callback: gridCallbacks.onClickCellTableFiltering,
          ctxSpec: [
            {name: "sourceTableId", type: "string", nonEmpty: true},
            {name: "tablesStates", type: "object", requiredKeys: ['op']},
            {name: "tableData", type: "object", requiredKeys: ['bases', 'views']},
            {name: "registry", type: "object"},
            {name: "options", type: "object", optional: true},
            {name: "onlyOnRightClick", type: "boolean", optional: true}
          ]
        }
      ]
    }
  })
};
