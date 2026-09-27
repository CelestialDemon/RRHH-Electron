// module with the table behabiour definitions

// Purpose: 
// Generate the behaviour profiles of the tables so that we can later bind them to the table.
// behavior profile of the table would be the value of the tableBehavior exported .typeOfTable (sourceTable, targetTable... whatever).

// table_behavior_profiles.js
import { onlyCtrlClick, onlyNormalClick, delayClickUnlessDblclick, cancelClickThen } from "../../functions/utilities/callback_utilities.js";
import * as gridCallbacks from "../../functions/callbacks/tables/grid_callbacks.js";
import { unwrapSync } from "../../functions/utils.js";
import { onDoubleClickEmployeePositionsViewTable } from "./callbacks/callbacks.js";

// filter instructions should be declared from there to not make the init_table_UI function too narrow.
// Format: { targetTableId: { sourceColName: targetColName } }.
export const filterInstructionsTableEmployees = {
  employeePositionsView: { employeeId: 'employeeId' }
};

const createSourceTableProfile = (ctx) => ({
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
});

// NOTA importante, filterInstructions are going to have to be imported from the renderer (100%)
// can be passed via the context of the tableInstructions.
// Tabulator grid behaviors have to be like this:
// we will pass a object with the arguments and decouple inside, making it safe for the later type check. (Great!!!).
export const gridBehaviorProfiles = {
  targetTable: (ctx) => ({
    id: ctx.tableId,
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
          key: "ctrlClick_selectRow",
          when: "ctrl", 
          callback: gridCallbacks.toggleRowSelectionContext,
          ctxSpec: [
            { name: "sourceTableId", type: "string", nonEmpty : true},
            { name: "filterInstructions", type: "object" },
            { name: "tablesStates", type: "object" }, 
            { name: "tableData", type: "object", requiredKeys: ['bases', 'views']},
            { name: "registry", type: "object" }, 
            { name: "tableClasses", type: "object", optional: true}, 
            { name: "options", type: "object", optional: true}
          ]
        }
      ],
      // cellDblClick: [
      //   {
      //     key: "doubleClick_insert",
      //     callback: gridCallbacks.onCellDoubleClick,  
      //     ctxSpec: [
      //       {name: "sourceTableId", type: "string", nonEmpty: true},
      //       {name: "sourceBaseTableId", type: "string", nonEmpty: true},
      //       {name: "tablesStates", type: "object", requiredKeys: ['op']}, 
      //       {name: "blockedCols", type: "array", optional: true }, 
      //       {name: "columnLinks", type: "object", optional : true}
      //     ] 
      //   }
      // ], 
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

  sourceTable: createSourceTableProfile,

  employeePositionsViewTable: (ctx) => {
    const profile = createSourceTableProfile(ctx);

    return {
      ...profile,
      events: {
        ...profile.events,
        cellDblClick: [
          {
            key: "doubleClick_editSpecifications",
            when: "normal",
            callback: onDoubleClickEmployeePositionsViewTable,
            ctxSpec: [
              {name: "sourceTableId", type: "string", nonEmpty: true},
              {name: "sourceBaseTableId", type: "string", nonEmpty: true},
              {name: "tablesStates", type: "object", requiredKeys: ['op', 'getOpCounter']},
              {name: "registry", type: "object", requiredKeys: ['getGrid']},
              {name: "tableData", type: "object", requiredKeys: ['bases', 'views']},
              {name: "blockedCols", type: "array", optional: true},
              {name: "options", type: "object", optional: true}
            ]
          }
        ]
      }
    };
  }
};


