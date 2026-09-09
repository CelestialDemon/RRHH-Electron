/**
 * Table behavior profiles for the budget management page.
 *
 * Exports:
 * - gridBehaviorProfiles: profile factories consumed by table initialization
 * - filterInstructionsDtBudgetManagement: cross-table filter propagation map
 * - filterInstructions: alias used by renderer modules
 */

// table_behavior_profiles.js
import { onlyCtrlClick, onlyNormalClick, delayClickUnlessDblclick, cancelClickThen } from "../../functions/utilities/callback_utilities.js";
import * as gridCallbacks from "../../functions/callbacks/tables/grid_callbacks.js";
import { unwrapSync } from "../../functions/utils.js";
import { onDoubleClickDtBudgetQtyTable } from "./callbacks/callbacks.js";

// filter instructions should be declared from there to not make the init_table_UI function too narrow.
// Format: { targetTableId: { sourceColName: targetColName } }.
export const filterInstructionsDtBudgetManagement = {
  dtBudgetQtyView: { IdDeftaParts: 'IdDeftaParts' },
  dtBudgetPriceView: { IdDeftaParts: 'IdDeftaParts' },
  dtBudgetPriceChangesAppView: { IdDeftaParts: 'IdDeftaParts' },
  dtBudgetQtyChangesAppView: { IdDeftaParts: 'IdDeftaParts' }
};
export const filterInstructions = filterInstructionsDtBudgetManagement;

// NOTA importante, filterInstructions are going to have to be imported from the renderer (100%)
// can be passed via the context of the tableInstructions.
// Tabulator grid behaviors have to be like this:
// we will pass a object with the arguments and decouple inside, making it safe for the later type check. (Great!!!).
export const gridBehaviorProfiles = {
  dtBudgetManagement: (ctx) => ({
    id: ctx.tableId,
    // event on the cell click for the filtering
    events: {
      rowClick: [
        { 
          key: "normalClick_filter", 
          when: "normal", 
          callback: gridCallbacks.selectRowAndApplyCellFilters,
          ctxSpec: [
            { name: "sourceTableId", type: "string", nonEmpty: true },
            { name: "filterInstructions", type: "object" },
            { name: "tablesStates", type: "object", requiredKeys: ['op'] },
            { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
            { name: "tableClasses", type: "object" },
            { name: "registry", type: "object" }, 
            { name: "tableClasses", type: "object", optional: true}, 
            { name: "options", type: "object", optional: true}
          ]
        },
        {
          key: "toggleRowSelection",
          when: "ctrl",
          callback: gridCallbacks.toggleRowSelection, 
          ctxSpec: [
            { name: "sourceTableId", type: "string", nonEmpty: true },
            { name: "tablesStates", type: "object" }
          ]
        },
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
  }),
  // This is the table that can be modified and adjusted.
  dtBudgetQty: (ctx) => ({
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
          when: "normal",
          callback: onDoubleClickDtBudgetQtyTable,  
          ctxSpec: [
            {name: "sourceTableId", type: "string", nonEmpty: true},
            {name: "dtBudgetPartsTableId", type: "string", nonEmpty: true},
            {name: "dtBudgetPriceTableId", type: "string", nonEmpty: true},
            {name: "dtBudgetPriceChangesAppTableId", type: "string", nonEmpty: true},
            {name: "dtBudgetQtyChangesAppTableId", type: "string", nonEmpty: true},
            {name: "dtBudgetQtyTableId", type: "string", nonEmpty: true},
            {name: "priceChangesTypesTableId", type: "string", nonEmpty: true},
            {name: "dtBudgetManagementTableId", type: "string", nonEmpty: true},
            {name: "tablesStates", type: "object", requiredKeys: ['op']}, 
            {name: "registry", type: "object"}, 
            {name: "tablesInformation", type: "object", requiredKeys: ["tables"]},
            {name: "behaviors", type: "object"},
            {name: "cssClasses", type: "object", optional: true},
            {name: "syncElementInstructions", type: "array", optional: true},
            {name: "tableData", type: "object", requiredKeys: ['bases', 'views']},
            {name: "blockedCols", type: "array", optional: true }, 
            {name: "enforcedTypes", type: "object", optional: true},
            {name: "options", type: "object", optional : true}
          ] 
        }
      ]
    }
  }),
  // This is just a dummy table that allows just for a simple click.
  dummyTable: (ctx) => ({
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
      ]
    }
  })
};


