// module with the table behabiour definitions

// Purpose: 
// Generate the behaviour profiles of the tables so that we can later bind them to the table.
// behavior profile of the table would be the value of the tableBehavior exported .typeOfTable (sourceTable, targetTable... whatever).

// table_behavior_profiles.js
import { onlyCtrlClick, onlyNormalClick, delayClickUnlessDblclick, cancelClickThen } from "../../functions/utilities/callback_utilities.js";
import * as gridCallbacks from "../../functions/callbacks/tables/grid_callbacks.js";
import { unwrapSync } from "../../functions/utils.js";

// filter instructions should be declared from there to not make the init_table_UI function too narrow.
// it should be structured like: {columnName : 'id of the table that's being applied the filter'}
export const filterInstructions = {
  'MGFSite' : ['MainTableSite'],
  'ProjectCode': ['MainTableProject']
};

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
          callback: gridCallbacks.toggleRowSelection, 
          ctxSpec: [
            { name: "sourceTableId", type: "string", nonEmpty: true },
            { name: "tablesStates", type: "object" }
          ]
        }
      ],       
      cellDblClick: [
        {
          key: "doubleClick_insert",
          callback: gridCallbacks.onCellDoubleClick,  
          ctxSpec: [
            {name: "sourceTableId", type: "string", nonEmpty: true},
            {name: "sourceBaseTableId", type: "string", nonEmpty: true},
            {name: "tablesStates", type: "object", requiredKeys: ['op']}, 
            {name: "blockedCols", type: "array", optional: true }, 
            {name: "columnLinks", type: "object", optional : true}
          ] 
        }
      ]
    }
  })
};


