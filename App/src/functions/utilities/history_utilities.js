// import from modules
import { reRenderTable, syncFilterInput, syncCheckboxColumnSelector } from "../callbacks/actions/render_callbacks.js";
import { isNonEmptyString, isObject, resolveElementSpecificOptions } from "./type_utilities.js";
import { collectBaseTableIdsFromOps } from "./operation_utilities.js";
import { applyTextContentOperations, updateTableOnTablesStates, applyGridCellValueMutations, applyGridCreation, applyGridFilters } from "../operations/application/operation_application.js";
import * as gridRegistryHelpers from "../callbacks/ui/grid/grid_registry_helpers.js";
import { initTableUI } from "../callbacks/ui/init_table_ui.js";
import * as aq_pipelines from "../arquero_pipelines.js";

import { allGridFilterOperationTypes, allMutableGridOperationTypes, allMutableOperationTypes } from "../operations/generation/all_operation_types.js";

// import modules
import * as utils from "../utils.js";

// import arquero module
const aq = (
    typeof window !== "undefined" && window?.aq
) ? window.aq : (typeof globalThis !== "undefined" ? globalThis.aq : undefined);

// global variables with all the possible groups of operations for the handling of undo and redo operations. 
const VALID_UNEFFECT_OPS = new Set(['upload-table', 'download-table']);
const VALID_LOAD_OPS = new Set(['load-table-from-name', 'load-table-from-cfg', 'load-table-from-query', 'load-table-from-callback']);
const VALID_CLASS_OPS = new Set(['toggle-class', 'add-class', 'remove-class']); 
const VALID_TEXT_CONTENT_OPS = new Set(['set-text-content', 'remove-text-content']);
const VALID_FILE_FORMATS = new Set(['csv', 'excel', 'xlsx']);
const VALID_MUTABLE_GRID_OPS = allMutableGridOperationTypes;
const VALID_GRID_FILTER_OPS = allGridFilterOperationTypes;
const VALID_RERENDER_SUPPORTED_OPS = new Set(['set-style', 'remove-style', 'set-filter', 'remove-filter', 'column-filter']);
const VALID_DATA_SOURCES = new Set(['database', 'file', 'callback']);
const VALID_FILTER_OPS = new Set(['set-filter', 'remove-filter']);
const VALID_COLUMN_SELECTOR_OPS = new Set(['column-filter']); 
const VALID_HISTORY_EVENTS = new Set(['undo', 'redo']);
const VALID_UI_OPS = new Set([...VALID_CLASS_OPS, ...VALID_TEXT_CONTENT_OPS]);
const VALID_CREATE_GRID_OPS = new Set(['create-grid-from-callback']);
/*
Explanation of the operations: 
As of today, I've got the following operations: 

1. set-cell
2. load-table
3. upload-table
4. set-style 
5. remove-style
6. set-filter
7. remove-filter
8. column-filter
9. add-class
10. remove-class
11. toggle-class
12. set-text-content
13. remove-text-content

Some of this operations, will be inside a group, others will be inside a group of operations identified with
groupId. 

The idea behind this, is the following:
1. reRendering process is associated with a tableId (base table id) and the reRenderTable functions, filters 
tablesStates.op to check for the operations related to that tableId and recomputes some of them. This operations are:
    - set-filter
    - remove-filter
    - set-style 
    - remove-style 
    - column-filter (also supported in the renderer)
    (Every time we reRender we recompute these operations for both, the base table and the view). 

2. There are other types of operations that are completely uneffective in terms of state and rendering, such as the 
upload-table and download-table, since we cannot un-unload a table from the database or un-download a file, so these type of
operations will be skipped.

3. Operations that require a change in the state and also in the UI. These can be the following: 
    - set-cell
    - load-table

    the set-cell operation, modifies the value of the table 'tablesStates[tableId]' and also modifies the grid.
    the load-table operation, modifies the value of the table 'tablesStates[tableId]', 'tablesStates[`Init${tableId}`] and also modifies the grid.

4. set-cell operation, can be done the same in both sides, 'undo' and 'redo'.
5. load-table operation, for the undo process, we can just destroy the grid and set the tablesStates[tableId] and tablesStates[`Init${tableId}`] to undefined
                                 redo process, we can just check the procedence of the loading (database or file) and load it back, assign values to tablesStates[tableId] and tablesStates[`Init${tableId}] and render the grid again.

6. operations that cannot be repeated in the same group of operations (only one of these per group): 
    1. set-cell
    2. load-table

7. operations that cannot go together in the same group: 
    1. set-cell with load-table.

8. operations that are purely visual (no apparent effect on the backend) it ONLY affects the UI, but they are used to keep it all synchronized.. 
    NOTE: It is possible that these operations 
    1. set-text-content
    2. remove-text-content

9. operations that are visual + mutation in the CSS (no apparent effect on the backend)
    1. remove-text-content
    2. add-class 
    3. remove-class 
    4. toggle-class
*/


/*
The dynamics will the the following: 
1. crt.l+Z or ctrl+Y is triggered, and the corresponding callback is called.
2. The callback will call the historyReRenderingOrchestrator with the operations to undo or redo, the tablesStates, the , the registry and the information of if it is undo or redo.
3. The historyReRenderingOrchestrator will analyze the operations and call the corresponding handlers depending on the operations found in the operations to undo or redo. 
4. The handlers will be in charge of performing the necessary actions to update the (state, UI and synchronization of elements of the DOM). 
5. In order to synchronize the elements of the DOM, the handlers will call the reRenderBaseTablesFrom ops, that will call the 'historySyncOrchestrator' with the operations, tablesStates, , registry and the syncElementInstructions, that will be in charge of synchronizing the elements of the DOM depending on the operations performed.

Callback on Ctrl+Z or Ctrl+Y 
|=> historyReRenderingOrchestrator (chooses what handler to call, and knows if the op is a 'undo' or a 'redo')
    |=> handleOpsWithDataLoadOperation (if there is a load-table operation)
    |   |=> handleReRenderSupportedOperations (for the operations supported by the re-rendering process that are in the same group of operations than the load-table operation, such as filter and style operations).
    |       |=> historySyncOrchestrator (to synchronize the elements of the DOM with the operations performed, depending on the syncElementInstructions received).
    |=> handleOpsWithSetCellOperation (if there is a set-cell operation)
    |   |=> handleReRenderSupportedOperations (for the operations supported by the re-rendering process that are in the same group of operations than the load-table operation, such as filter and style operations).
    |       |=> historySyncOrchestrator (to synchronize the elements of the DOM with the operations performed, depending on the syncElementInstructions received).
    |=> handleOpsWithReRenderSupport (if there are only operations supported by the re-rendering process, such as filter and style operations).
        |=> handleReRenderSupportedOperations (for the operations supported by the re-rendering process that are in the same group of operations than the load-table operation, such as filter and style operations).
            |=> historySyncOrchestrator (to synchronize the elements of the DOM with the operations performed, depending on the syncElementInstructions received).

In order to update the DOM element and synchronize them, they should be previously defined in the syncElementInstructions arg variable.
The structure should be like this: 

const syncElements = [
  {
    inputId: "searchFilterModTable",     // id of the element 'inputId'
    tableId: "ModTable",                 // id of the table to which the filter is applied.
    field : "_search"                    // id where they are generating the filter on. 
  }, 
  {
    inputId: "searchFilterMainTable",     // id of the element 'inputId'
    tableId: "MainTable",                 // id of the table to which the filter is applied.  
    field : "_search"                     // id where they are generating the filter on. 
  }
]


For example, the search bar is an input that logs a set-filter operation over the field _search, for this reson, what I need to do is to 
create a plain object that has the target tableId for the filtering, the field, and the inputId of the element, this way, the sync handler
will know what to do and perform the corresponding operation.
*/


/**
 * Funtion to be called by the crtl+Z ctrl+Y callbacks. 
 * 
 * Function should analyze the operations based on the conditions on top, and call the corresponding handlers for each cause.
 * Function has to validate the 'how' parameter to make sure it is 'undo' or 'redo'
 * Function has to validate the operations before performing filtering to skip possible type errors later on.
 * 
 * @param {Array<object>} operations array that contains all the operations that are going to be undone or redone.
 * @param {object} tablesStates object that contains the states of the tables and the operation buffer.
 * @param {object} tableData object that contains the data from the tables 'bases' and 'views'
 * @param {object} registry object that has the functions with access to the 'grids' variable local per page.
 * @param {object} tablesInformation object that contains the information of the tables to render (columns, types, etc...).
 * @param {object} behaviors object that contains the information of the behaviors to apply to the tables (clickable cells, etc...).
 * @param {object} options optional object with information for the handling of the operations.
 * @param {string} how string that tells wether we should undo, or redo these operations. Expected values are 'undo' and 'redo'.
 * @param {object} cssClasses object that contains the css classes to apply to elements related to the tables. (column checkbox selector, etc...)
 * @param {Array<object>} syncElementInstructions array with the instructions to synchronize the elements that are not tables (syncElements) with the operations performed. 
 *  const syncElements = [
  {
    inputId: "ModTableSearchFilter",     // id of the element 'inputId'
    tableId: "ModTable",                 // id of the table to which the filter is applied
    filters: "field"
  }, 
  {
    inputId: "MainTableSearchFilter",     // id of the element 'inputId'
    tableId: "MainTable",                 // id of the table to which the filter is applied.  
    field : "_search"                      // id where they are generating the filter on. 
  }, 
  {
    dropdownMenuId: "colPickerModTable",
    tableId: "ModTable"
  }, 
  {
    dropdownMenuId: "colPickerMainTable",
    tableId: "MainTable"
  }
];
 * @param {object} options object that contains options for the reRendering of the table.
 * @returns 
 */
export async function historyReRenderingOrchestrator({
    operations, 
    tablesStates, 
    tableData, 
    registry, 
    tablesInformation, 
    behaviors, 

    how = 'undo', 
    cssClasses = {}, 
    syncElementInstructions = [], 
    options = {} 
}) {
    // we need to guard the operations because we are filtering and we cannot get uncrontrolled errors.
    if (!Array.isArray(operations)) return {ok: false, error: {message: `Error in [historyReRenderingOrchestrator]: "operations" must be an array.`}};

    // guard the how 
    how = typeof how === "string" ? how.trim().toLowerCase() : "undo";

    // guard the sync elements
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard the cssClasses 
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    
    // check if it is undo or redo
    if (!VALID_HISTORY_EVENTS.has(how)) return {ok: false, error: {message: `Error in [historyReRenderingOrchestrator]: "how" must be either "undo" or "redo".`}};

    // filter the operations to suppress the opreations that don't have an affect on the UI. 
    const filteredOps = operations.filter(op => !VALID_UNEFFECT_OPS.has(op?.kind));

    // check filteredOps
    if (filteredOps.length === 0) return {ok: true};

    // split UI ops from state/render ops so core handlers receive only kinds they support.
    const UIOps = filteredOps.filter(op => VALID_UI_OPS.has(op?.kind));
    const nonUIOps = filteredOps.filter(op => !VALID_UI_OPS.has(op?.kind));

    // get the ops that have set cell
    const mutableOps = nonUIOps.filter(op => allMutableOperationTypes.has(op?.kind));
    // get the ops that have the load table 
    const loadTableOps = nonUIOps.filter(op => VALID_LOAD_OPS.has(op?.kind));
    // get the reRender Supported ops
    const reRenderOps = nonUIOps.filter(op => VALID_RERENDER_SUPPORTED_OPS.has(op?.kind));
    // get the operations that are direct grid operations
    const mutableGridOps = nonUIOps.filter(op => VALID_MUTABLE_GRID_OPS.has(op?.kind));
    // get the grid creation operations
    const createGridOps = nonUIOps.filter(op => VALID_CREATE_GRID_OPS.has(op?.kind));
    // get grid filter operations. The chunk identifies affected grids; the
    // current tablesStates.op buffer determines their resulting filter state.
    const gridFilterOps = nonUIOps.filter(op => VALID_GRID_FILTER_OPS.has(op?.kind));

    // handle the data load operations that are in the same group of operations.
    try{
        // iterate over the load table ops and apply the data load operation handler for each of them.
        for (const loadTableOp of loadTableOps){
            await utils.unwrap(handleOpsWithDataLoadOperation({operations: [loadTableOp], tablesStates, tableData, registry, behaviors, tablesInformation, syncElementInstructions, options, how, cssClasses}));
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error filtering the operations to analyze the casuistic.'}`
            }
        }
    }

    // handle the mutable operations that are in the same group of oeprations.
    try{
        // iterate over the mutable ops and them one by one.
        for (const mutableOp of mutableOps){  
            await utils.unwrap(handleOpsWithMutableOperation({operations: [mutableOp], tablesStates, tableData, registry, syncElementInstructions, options, how}));
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error filtering the operations to analyze the casuistic.'}`
            }
        }
    };

    // handle the reRender supported operations that are in the same group of operations.
    try{
        await utils.unwrap(handleOpsWithReRenderSupport({operations: reRenderOps, tablesStates, tableData, registry, syncElementInstructions, options, how}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error filtering the operations to analyze the casuistic.'}`
            }
        }
    }

    if (how === 'redo' && createGridOps.length > 0) {
        try {
            await utils.unwrap(handleOpsWithGridCreation({operations: createGridOps, registry, how}));
        } catch (err) {
            return {
                ok: false,
                error: {message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error creating grids from callbacks.'}`}
            };
        }
    }

    // handle direct grid operations
    if (mutableGridOps.length > 0) {
        try {
            await utils.unwrap(handleOpsWithMutableGridOperations({operations: mutableGridOps, registry, how}));
        } catch (err) {
            return {
                ok: false,
                error: {message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error handling the mutable grid operations.'}`}
            };
        }
    }

    if (gridFilterOps.length > 0) {
        try {
            utils.unwrapSync(handleOpsWithGridFilterOperations({
                operations: gridFilterOps,
                tablesStates,
                registry,
                how
            }));
        } catch (err) {
            return {
                ok: false,
                error: {message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error handling grid filter operations.'}`}
            };
        }
    }

    if (how === 'undo' && createGridOps.length > 0) {
        try {
            await utils.unwrap(handleOpsWithGridCreation({operations: createGridOps, registry, how}));
        } catch (err) {
            return {
                ok: false,
                error: {message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error undoing grid creation.'}`}
            };
        }
    }

    // handle the UIOps (class toggling and text content register and removal operations).
    try{
       if (UIOps.length > 0){
            utils.unwrapSync(handleOpsWithUIVisualOperations({operations: UIOps, tablesStates, how}));
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [historyReRenderingOrchestrator]: ${err?.message ?? 'Error applying the UI operations.'}`
            }
        }
    };

    return {ok: true };
}; 


/**
 * Orchestrator to choose what to do with the syncElementInstructions depending on the operations performed.
 *
 * operations has the exact order of execution [earliest -> latest].
 * 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array<object>} param0.operations array that contains all the operations. 
 * @param {object} param0.tablesStates object that contains the states of the tables and the operation buffer.
 * @param {object} param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {Array<object>} param0.syncElementInstructions array that contains the instructions for synchronizing elements.
 * const syncElements = [
    {
        inputId: "ModTableSearchFilter",     // id of the element 'inputId'
        tableId: "ModTable",                 // id of the table to which the filter is applied
        filters: "field"
    }, 
    {
        inputId: "MainTableSearchFilter",     // id of the element 'inputId'
        tableId: "MainTable",                 // id of the table to which the filter is applied.  
        field : "_search"                      // id where they are generating the filter on. 
    }, 
    {
        dropdownMenuId: "colPickerModTable",
        tableId: "ModTable"
    }, 
    {
        dropdownMenuId: "colPickerMainTable",
        tableId: "MainTable"
    }
    ];
 * @param {string} param0.how string that tells wether we should undo, or redo these operations. Expected values are 'undo' and 'redo'.
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} Standard response for async functions.
 */
export async function historySyncOrchestrator(
{
    operations, 
    tablesStates, 
    tableData, 
    syncElementInstructions = [], 
    how = 'undo'
}) {

    // fail helper 
    const fail = (msg) => ({ok: false, error: {message: `Error in [historySyncOrchestrator]: ${msg ?? 'Unknown error.'}`}});

    // check operations 
    if (!Array.isArray(operations)) return fail(`"operations" must be an array.`);
    if (operations.length === 0) return {ok: true};

    // check tablesStates
    if(!isObject(tablesStates)) return fail(`"tablesStates" must be an object.`);
    if(!('op' in tablesStates) || !Array.isArray(tablesStates.op)) return fail(`"tablesStates" must have an "op" property that is an array.`);

    //  check tableData
    if (!isObject(tableData)) return fail(`"tableData" must be an object.`);
    if(!('bases' in tableData) || !isObject(tableData.bases)) return fail(`"tableData" must have a "bases" property that is an object.`);
    if(!('views' in tableData) || !isObject(tableData.views)) return fail(`"tableData" must have a "views" property that is an object.`);

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard the how parameter
    how = typeof how === "string" ? how.trim().toLowerCase() : "undo";
    
    // validate if it is undo or redo
    if (!VALID_HISTORY_EVENTS.has(how)) return fail(`"how" parameter must be either "undo" or "redo".`);

    // check the length of syncElementInstructions
    if (syncElementInstructions.length === 0) return {ok: true}; 

    // get the kinds of operations performed. 
    try{
        // set with all operation kinds.
        const opKinds = new Set(); 

        // iterate the operations from bottom 
        for (const op of operations) {            
            // check op. 
            if (!isObject(op)) return fail(`Each operation in the "operations" array must be an object.`);
            
            // get the kind.
            let {kind} = op; 

            // check kind 
            if (typeof kind !== 'string') return fail(`Each operation in the "operations" array must have a "kind" property that is a string.`);
            // trim it for safety
            kind = kind.trim();
            // check it's length
            if (kind.length === 0) return fail(`Each operation in the "operations" array must have a "kind" property that is a non-empty string.`);

            // add the kind of operation to opKinds.
            opKinds.add(kind);
        }; 

        // iterate over the kinds and call corresponding handlers.
        for (const kind of opKinds){
            // for the moment we are only appliying sync for the filter ops. 
            if (VALID_FILTER_OPS.has(kind)){
                utils.unwrapSync(handleInputSync({operations, tablesStates, tableData, syncElementInstructions}));
            }

            if (VALID_COLUMN_SELECTOR_OPS.has(kind)){
                console.log(`Entered this part of the code`); 
                utils.unwrapSync(handleColumnSelectorSync({operations, tablesStates, tableData, syncElementInstructions}));
            }
            // 
            // 
            // Here for adding more element to synchronize (newarby future). 
            //
            //
        };

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [historySyncOrchestrator]: ${err?.message ?? 'while synchronizing search filter input.'}`
            }
        };
    }; 

    return {ok: true}; 

}; 


/**
 * Handler to synchronize the inputs from the DOM for specific fields.. Search bar specifically.
 * 
 * Function should get the tableIds affected from operations. 
 * Function should compute the filters from the operations to get an array with the final filter to apply per tableId and field.
 * Function should iterate over these computed operations.
 * Function should check if the field is '_search'. 
 * Function should check if there is any element to synchronize with this operation via (tableId and field).
 * Function should get the inputId of the sync element
 * Function should call the syncSearchFilterInput to update the DOM element.
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array<object>} param0.operations array that contains all the operations. 
 * @param {object} param0.tablesStates object that contains the states of the tables and the operation buffer.
 * @param {object} param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {Array<object>} param0.syncElementInstructions array that contains the instructions for synchronizing elements.
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard response without data return.
 */
export function handleInputSync(
{
    operations, 
    tablesStates, 
    tableData, 
    syncElementInstructions = []
}) {
    // make a fail helper 
    const fail = (msg) => ({ok: false, error: {message: `Error in [handleInputSync]: ${msg ?? 'error handling input syncs.'}`}});

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    
    // get the affected table ids from the operations.
    const affectedTableIds = new Set(operations.filter(op => VALID_FILTER_OPS.has(op.kind)).map(op => op.tableId)); 

    // check the length of the affected tables 
    if (affectedTableIds.size === 0) return {ok: true};

    try{
        // otherwise, we iterate over the tableIds
        for (let tableId of affectedTableIds){
            // computing the filters is not a good option to get the final filter, because if I have a remove-filter, it wont appear as a key in the computedFilter map, and these 
            // final operation should be performed over the top final operation. So I will just use the fields and get all the fields to which filters are applied. 
            let affectedFields = new Set(
                operations.filter(
                    op => (VALID_FILTER_OPS.has(op?.kind)) && op.tableId === tableId).map(op => op?.payload?.field).filter(field => typeof field === 'string' && field.trim().length > 0).map(field => field.trim()
                )
            );
            
            // if there are no affected fields, we will just return
            if (affectedFields.size === 0) continue; // if there are no affected fields, we skip the synchronization for this tableId, since there is no change related to any field in the operations performed.

            // check for the _search field in the computed filters. 
            // if (!(`_search` in computedFilters)) continue; // if there is no filter related to the _search field, we skip the synchronization for this tableId, since for now we only want to synchronize the search filter input. We can add more fields to synchronize in the future if needed.
            if (typeof tableId !== 'string') return fail(`Invalid computed filter for synchronization. "tableId" must be a string.`);
            // trim the data for safety
            tableId = tableId.trim(); 
            // check the length 
            if (tableId.length === 0) return fail(`Invalid computed filter for synchronization. "tableId" must be a non-empty string.`);

            // validate if tableId is in bases or views, otherwise the operation is not valid at all, so error throwing is justified.
            if (!(tableId in tableData.bases) && !(tableId in tableData.views)) return fail(`Invalid computed filter for synchronization. "tableId" does not exist in tableData.`);

            // we filter the op to those where the tableId is the same, where the field is in the affected fields and where there is an 'inputId',
            // since this is the handler of searchFilterINPUTS.
            const syncElementsForTableFiltering = syncElementInstructions.filter(
                elem => (elem.tableId === tableId) && (`inputId` in elem) && (affectedFields.has(elem.field))
            );
            
            // check for the length
            if (syncElementsForTableFiltering.length === 0) continue; // if there is no element to synchronize with this filter, we skip it.

            // otherwise, we iterate over the elements to synchronize and we synchronize them with the computed filter value.
            for (const syncElement of syncElementsForTableFiltering){
                // we get the inputId, tableId is not necessary because it has to be the same.
                let {
                    inputId,
                    field 
                } = syncElement;

                // validate field
                if (typeof field !== 'string') return fail(`Invalid sync element instruction for synchronization. "field" must be a string.`);
                // trim for safety
                field = field.trim();   
                // validate the length
                if (field.length === 0) return fail(`Invalid sync element instruction for synchronization. "field" must be a non-empty string.`);

                // these way we support any input that generates a filter over a specific field.
                utils.unwrapSync(syncFilterInput(inputId, tableId, tablesStates.op, field));
            }
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [handleInputSync]: ${err?.message ?? 'while synchronizing input.'}`
            }
        }
    }; 

    return {ok: true};
};


/**
 * Handler to synchronize the selection of the columns in the column selector dropdown menu.
 * 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array<object>} param0.operations array that contains all the operations.
 * @param {object} param0.tablesStates object that contains the states of the tables and the operation buffer 'op'.
 * @param {object}  param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {Array<object>} param0.syncElementInstructions array that contains the instructions for synchronizing elements.
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard response without data return.
 */
export function handleColumnSelectorSync(    
{
    operations, 
    tablesStates, 
    tableData, 
    syncElementInstructions = [] 
}){
    // make a fail helper 
    const fail = (msg) => ({ok: false, error: {message: `Error in [handleColumnSelectorSync]: ${msg ?? 'error handling column selector syncs.'}`}});

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    
    // get the affected table ids from the operations.
    const affectedTableIds = new Set(operations.filter(op => VALID_COLUMN_SELECTOR_OPS.has(op.kind)).map(op => op.tableId));

    console.log(`AffectedTableIds: `); 
    console.log(affectedTableIds);

    try{
        // otherwise, we iterate over the tableIds
        for (let tableId of affectedTableIds){
            // computing the filters is not a good option to get the final filter, because if I have a remove-filter, it wont appear as a key in the computedFilter map, and these 
            // final operation should be performed over the top final operation. So I will just use the fields and get all the fields to which filters are applied. 
            let affectedOps = new Set(operations.filter(op => (VALID_COLUMN_SELECTOR_OPS.has(op?.kind)) && op.tableId === tableId));
            
            // if there are no affected fields, we will just return
            if (affectedOps.size === 0) continue; // if there are no affected fields, we skip the synchronization for this tableId, since there is no change related to any field in the operations performed.

            // check for the _search field in the computed filters. 
            // if (!(`_search` in computedFilters)) continue; // if there is no filter related to the _search field, we skip the synchronization for this tableId, since for now we only want to synchronize the search filter input. We can add more fields to synchronize in the future if needed.
            if (typeof tableId !== 'string') return fail(`Invalid computed filter for synchronization. "tableId" must be a string.`);
            // trim the data for safety
            tableId = tableId.trim(); 
            // check the length 
            if (tableId.length === 0) return fail(`Invalid computed filter for synchronization. "tableId" must be a non-empty string.`);

            // validate if tableId is in bases or views, otherwise the operation is not valid at all, so error throwing is justified.
            if (!(tableId in tableData.bases) && !(tableId in tableData.views)) return fail(`Invalid computed filter for synchronization. "tableId" does not exist in tableData.`);

            // we filter the op to those where the tableId is the same, where the field is in the affected fields and where there is an 'inputId',
            // since this is the handler of searchFilterINPUTS.
            const syncElementsForTableFiltering = syncElementInstructions.filter(
                elem => (elem.tableId === tableId) && (`dropdownMenuId` in elem)
            ); 
            
            // check for the length
            if (syncElementsForTableFiltering.length === 0) continue; // if there is no element to synchronize with this filter, we skip it.

            // otherwise, we iterate over the elements to synchronize and we synchronize them with the computed filter value.
            for (const syncElement of syncElementsForTableFiltering){
                // we get the inputId, tableId is not necessary because it has to be the same.
                let {
                    dropdownMenuId,
                } = syncElement;

                // these way we support any input that generates a filter over a specific field.
                utils.unwrapSync(syncCheckboxColumnSelector(dropdownMenuId, tableId, tablesStates));
            }
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [handleInputSync]: ${err?.message ?? 'while synchronizing input.'}`
            }
        }
    }; 

    return {ok: true};
};


/**
 * Helper to reRender all the base tables affected by a group of operations. 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array} param0.operations array that contains all the operations. 
 * @param {object} param0.tablesStates object that contains the states of the tables and the operation buffer.
 * @param {object} param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {object} param0.registry object that has the functions with access to the 'grids' variable local per page.
 * @param {Array} param0.syncElementInstructions array of instructions for synchronizing elements. (generally inputs for filtering, etc...).
 * @param {object} param0.options optional object with information for the handling of the operations.
 * @param {String} param0.how string that tells wether we should undo, or redo these operations. Expected values are 'undo' and 'redo'.
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} Standard response for async functions. 
 */
export async function reRenderBaseTablesFromOps(
{
    operations, 
    tablesStates, 
    tableData, 
    registry, 
    syncElementInstructions = [], 
    options = {}, 
    how = 'undo'
}){
    // guard options and align with standard loader defaults.
    options = isObject(options) ? options : {};

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard the how parameter
    how = typeof how === "string" ? how.trim().toLowerCase() : "undo";

    // validate the how. 
    if (!VALID_HISTORY_EVENTS.has(how)) return {
        ok: false, 
        error: {
            message: `Error in [reRenderBaseTablesFromOps]: "how" parameter must be either "undo" or "redo".`
        }
    };
    
    
    // get the baseTableIds affected
    let allAffectedBaseTableIds; 

    try{ 
        // grab all the tableids that are part of the 'bases' from all the ids that are bases and views in 'operations'.
        allAffectedBaseTableIds = utils.unwrapSync(collectBaseTableIdsFromOps(operations, tableData));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleReRenderSupportedOperations] while collecting affected table ids from operations: ${err?.message ?? 'Unknown error.'}`
            }
        }
    }

    // iterate all the affected base table ids and reRender them.
    let currentBaseTableId = null;
    try{
        for (const baseTableId of allAffectedBaseTableIds) {
            currentBaseTableId = baseTableId;
            // reRender the table and its views.
            utils.unwrapSync(reRenderTable(tablesStates[baseTableId], baseTableId, tablesStates, tableData, registry, options));
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleReRenderSupportedOperations] while re-rendering affected base table "${currentBaseTableId ?? 'unknown'}": ${err?.message ?? 'Unknown error.'}`
            }
        };
    }; 

    
    // synchronizarion of the elements
    try{
        // if there are no defined elements for the synchronization, we can just return success. 
        if (syncElementInstructions.length === 0) return {ok: true};
        // call the orchestrator for the synchronization of the elements depending on the operations performed and the syncElementIntructions. 
        await utils.unwrap(historySyncOrchestrator({operations, tablesStates, tableData, syncElementInstructions, how})); 
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleReRenderSupportedOperations]: ${err?.message ?? 'while synchronizing elements. '}`
            }
        }; 
    }; 

    // if all good, just return true.
    return {ok : true}; 

};


/**
 * Function to handle filter and style operations (All covered by the reRender function).
 * Function is valid for both undo and redo, since both of them are supported by reRenderTable.
 * 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array} param0.operations array of filter operations that have all the same baseId.
 * @param {object} param0.tablesStates object that contains the current state of the table rendered in the UI. 
 * @param {object} param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {object} param0.registry object that has the functions with access to the 'grids' variable local per page.
 * @param {Array} param0.syncElementInstructions array of instructions for synchronizing elements. (generally inputs for filtering, etc...).
 * @param {object} param0.options optional object with information for the handling of the operations. 
 * @param {String} param0.how string that tells wether we should undo, or redo these operations. Expected values are 'undo' and 'redo'.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} Standard response. 
 * 
*/
export async function handleOpsWithReRenderSupport(
{
    operations, 
    tablesStates, 
    tableData, 
    registry, 
    syncElementInstructions = [], 
    options = {}, 
    how = 'undo'
}){

    // helper for the fail
    const fail = (msg) => {return {ok: false, error: {message: `Error in [handleOpsWithReRenderSupport]: ${msg?? 'Error somewhere in the handling of a filter or style operation.'}`}}};

    // check for operations
    if (!Array.isArray(operations)) return fail(`"operations" must be an array.`);
    if (operations.length === 0) return { ok: true }; 

    // check tablesStates
    if (!isObject(tablesStates)) return fail(`"tablesStates" must be a plain object.`);
    if (!(`op` in tablesStates)) return fail(`"tablesStates" must have an "op" property.`);
    
    // check tableData
    if (!isObject(tableData)) return fail(`"tableData" must be a plain object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`"tableData" must have "bases" and "views" properties.`);
    
    // check registry
    if (!isObject(registry)) return fail(`"registry" must be a plain object.`);
    if (typeof registry.getGrid !== 'function') return fail(`"registry" must have a "getGrid" function.`);

    // guard options
    options = isObject(options) ? options : {};

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard the how parameter
    how = typeof how === 'string' ? how.trim().toLowerCase() : 'undo';

    // validate if it is a history operation. 
    if (!VALID_HISTORY_EVENTS.has(how)) return fail(`"how" parameter must be either "undo" or "redo".`);

    // get the valid operations are styles or filter operations.
    const validOps = [...VALID_RERENDER_SUPPORTED_OPS];

    // check for valid operations and make the filter.
    const areValidOps = operations.every(op => isObject(op)? validOps.includes(op.kind) : false);

    // if all operations are not valid, we return an error.
    if (!areValidOps) return fail(`All operations in the array must be one of the following kinds: ${validOps.join(', ')}.`);

    // reRender all base tableIds found in the operations.
    try{
        // render the base tables
        await utils.unwrap(reRenderBaseTablesFromOps({operations, tablesStates, tableData, registry, syncElementInstructions, options, how}));
     
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithReRenderSupport]: ${err?.message ?? 'While re-rendering the baseTableIds'}`
            }
        }
    }

    return {ok: true}; 

};


/**
 * 
 * Handler for operations that have set-cell inside.
 * 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array} param0.operations array of filter operations that have all the same baseId.
 * @param {object} param0.tablesStates object that contains the current state of the table rendered in the UI. 
 * @param {object} param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {object} param0.registry object that has the functions with access to the 'grids' variable local per page.
 * @param {Array} param0.syncElementInstructions array of instructions for synchronizing elements. (generally inputs for filtering, etc...). e
 * @param {object} param0.options optional object with information for the handling of the operations. 
 * @param {String} param0.how string that tells wether we should undo, or redo these operations. Expected values are 'undo' and 'redo'.
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} Standard response for async functions.
 * @returns 
 */    
export async function handleOpsWithMutableOperation(
{
    operations, 
    tablesStates, 
    tableData,
    registry, 
    syncElementInstructions = [], 
    options = {}, 
    how = 'undo'
}){        
    // helper for the fail
    const fail = (msg) => {return {ok: false, error: {message: `Error in [handleOpsWithMutableOperation]: ${msg?? 'Unknown error.'}`}};};

    // check for operations
    if (!Array.isArray(operations)) return fail(`"operations" must be an array.`);
    if (operations.length === 0) return { ok: true }; 

    // check tablesStates
    if (!isObject(tablesStates)) return fail(`"tablesStates" must be a plain object.`);
    if (!(`op` in tablesStates)) return fail(`"tablesStates" must have an "op" property.`);
    
    // check tableData
    if (!isObject(tableData)) return fail(`"tableData" must be a plain object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`"tableData" must have "bases" and "views" properties.`);
    
    // check registry
    if (!isObject(registry)) return fail(`"registry" must be a plain object.`);
    if (typeof registry.getGrid !== 'function') return fail(`"registry" must have a "getGrid" function.`);

    // guard options
    options = isObject(options) ? options : {};

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard the how parameter
    how = typeof how ===  "string" ? how.trim().toLowerCase() : 'undo';

    // validate if it is a valid history event. 
    if (!VALID_HISTORY_EVENTS.has(how)) return fail(`"how" parameter must be either "undo" or "redo".`);

    // all operations must be either mutable or re-render-supported companions from the same atomic group.
    const validOps = [...allMutableOperationTypes, ...VALID_RERENDER_SUPPORTED_OPS];
    const areValidOps = operations.every(op => isObject(op) && validOps.includes(op.kind));
    if (!areValidOps) return fail(`All operations in the array must be one of the following kinds: ${validOps.join(', ')}.`);

    // find the single mutable op in this atomic group.
    const mutableOps = operations.filter(op => allMutableOperationTypes.has(op?.kind));
    if (mutableOps.length === 0) return fail(`No mutable operation found in the operations array.`);
    if (mutableOps.length > 1) return fail(`Multiple mutable operations found in the operations array. Expected only one.`);

    const mutableOp = mutableOps[0];
    const kind = mutableOp.kind;

    // de-structure and validate shared operation fields.
    let {
        tableId,
        groupId,
        payload
    } = mutableOp;

    if (!tableId || typeof tableId !== 'string') return fail(`"tableId" must be a valid string in the mutable operation.`);
    if (!groupId || typeof groupId !== 'string') return fail(`"groupId" must be a valid string in the mutable operation.`);
    if (!isObject(payload)) return fail(`"payload" must be a valid object in the mutable operation.`);

    // check if tableId and InitTableId are in tablesStates. 
    if (!(tableId in tablesStates)) return fail(`"tableId" '${tableId}' is not present in tablesStates in the mutable operation.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`"Init${tableId}" is not present in tablesStates in the mutable operation.`);

    // trim string variables
    tableId = tableId.trim();
    groupId = groupId.trim();

    // check lengths 
    if (tableId.length === 0) return fail(`"tableId" must be a non-empty string in the mutable operation.`);
    if (groupId.length === 0) return fail(`"groupId" must be a non-empty string in the mutable operation.`);

    // validate mutable payload dynamically by kind.
    const mutablePayloadValidators = {
        'set-cell': (currentPayload) => {
            const rowKey = currentPayload.rowKey;
            let colKey = currentPayload.colKey;

            if (rowKey == null) return `"rowKey" is required in the "set-cell" operation payload.`;
            if (typeof colKey !== 'string') return `"colKey" must be a valid string in the "set-cell" operation payload.`;

            colKey = colKey.trim();
            if (colKey.length === 0) return `"colKey" must be a non-empty string in the "set-cell" operation payload.`;

            return null;
        },

        'insert-row': (currentPayload) => {
            const objectColumnsValues = currentPayload.objectColumnsValues;
            if (!isObject(objectColumnsValues)) return `"objectColumnsValues" must be a valid object in the "insert-row" operation payload.`;
            if (Object.keys(objectColumnsValues).length === 0) return `"objectColumnsValues" must be a non-empty object in the "insert-row" operation payload.`;

            return null;
        },

        'remove-row': (currentPayload) => {
            const objectColumnsValues = currentPayload.objectColumnsValues;
            if (!isObject(objectColumnsValues)) return `"objectColumnsValues" must be a valid object in the "remove-row" operation payload.`;
            if (Object.keys(objectColumnsValues).length === 0) return `"objectColumnsValues" must be a non-empty object in the "remove-row" operation payload.`;

            return null;
        }
    };

    // get the payload validator for the specific kind of mutable operation and validate the payload.
    const validatePayload = mutablePayloadValidators[kind];
    if (typeof validatePayload !== 'function') return fail(`Unsupported mutable operation kind "${kind}, code the validation of the current payload".`);

    // if there is any error in the payload validation, we return it.
    const payloadValidationError = validatePayload(payload);
    if (payloadValidationError) return fail(payloadValidationError);

    // update the table on tablesStates
    try{
        // re-compute and apply the value again to tablesStates[tableId]. 
        // tablesStates[tableId] -> tablesStates[InitTableId] passed by ( op pipeline) -> reassigned.
        utils.unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
    }
    catch(error){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithMutableOperation]: ${error?.message ?? 'while updating the table on tablesStates error.'}`
            }
        };
    };

    // get affected baseTables from operations (for the re-rendering).
    try{
        // reRender all base tableIds from all the id's found in the operations (and corresponding views).
        await utils.unwrap(reRenderBaseTablesFromOps({operations, tablesStates, tableData, registry, syncElementInstructions, options, how}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithMutableOperation]: ${err?.message ?? 'Error while collecting affected base table ids from operations and reRendering.'}`
            }
        }
    }

    return {ok: true};
}; 




/**
 * Handler for operations with a load-table operation. 
 * 
 * When we create a load-table operation for a specific id, all the past operations related to tableId are 
 * removed from the tablesStates.op.
 * 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array} param0.operations array of filter operations that have all the same baseId.
 * @param {object} param0.tablesStates object that contains the current state of the table rendered in the UI. 
 * @param {object} param0.tableData object that contains the data from the tables 'bases' and 'views'
 * @param {object} param0.registry object that has the functions with access to the 'grids' variable local per page.
 * @param {object} param0.behaviors object with the behaviors of the tables.
 * @param {object} param0.tablesInformation object that contains the information about the tables (keys, fields, type of fields, etc...). e
 * @param {Array<object>} param0.syncElementInstructions array of instructions for synchronizing elements. (generally inputs for filtering, etc...). In the case of a load-table operation, it is expected that there are some elements to synchronize, since the table is going to be re-rendered and we may need to synchronize some inputs with the new table state.
 * @param {object} param0.options optional object with information for the handling of the operations. 
 * @param {string} param0.how string that tells the type of operation that we are doing. Expected values are 'undo' and 'redo' and the ones supported in VALID_HISTORY_EVENTS. 
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} Standard response for async functions. 
 */
export async function handleOpsWithDataLoadOperation({
    operations,
    tablesStates,
    tableData,
    registry,
    behaviors,
    tablesInformation,

    syncElementInstructions = [],
    options = {},
    how = 'undo', 
    cssClasses = {}
}) {
    // make a helper for the fail response to avoid repetition.
    const fail = (msg) => ({
        ok: false,
        error: {
            message: `Error in [handleOpsWithDataLoadOperation]: ${
            msg ?? "Error somewhere in the load-table operation."
            }`,
        },
    });

    // Guard inputs (lightweight)
    if (!Array.isArray(operations)) return fail(`"operations" must be an array.`);
    if (!isObject(tablesStates)) return fail(`"tablesStates" must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`"tablesStates.op" must be an array.`);
    if (!isObject(tableData)) return fail(`"tableData" must be an object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`"tableData" must contain both "bases" and "views".`);

    // guard behaviors and tablesInformation
    if (!isObject(behaviors)) return fail(`"behaviors" must be a valid object a object.`);
    if (!isObject(tablesInformation)) return fail(`"tablesInformation" must be a valid object a object.`);

    // guard options
    options = isObject(options) ? options : {};

    // guard the syncElementInstructions 
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : []; 

    // guard how parameter
    how = typeof how === "string" ? how.trim().toLowerCase() : "undo";

    // validate how (undo or redo)
    if (!VALID_HISTORY_EVENTS.has(how)) return fail(`Invalid "how" parameter: '${how}'. Expected ${[...VALID_HISTORY_EVENTS].join(" or ")}.`);

    // make an array with all the valid kinds of operations (load-table and all the re-render supported operations, since they can be part of the same group of operations with the load-table operation, but they will be re-rendered at the end of the process).
    const validKinds = new Set([...VALID_LOAD_OPS, ...VALID_RERENDER_SUPPORTED_OPS]);

    // get boolean if ops are valid or not (are all the operations in the array of the valid kinds of operations).
    const areValidOps = operations.every((op) => isObject(op) ? validKinds.has(op.kind) : false);

    // check areValidOps
    if (!areValidOps) return fail(`All operations in the array must be one of the following kinds: ${Array.from(validKinds).join(", ")}.`);

    // Find exactly one load-table op
    const tableLoadOps = operations.filter((op) => op.kind && VALID_LOAD_OPS.has(op.kind));

    if (tableLoadOps.length === 0) return fail(`No load operation found in the operations array.`);
    if (tableLoadOps.length > 1) return fail(`Multiple load operations found in the operations array. Expected only one. Must be atomic.`);

    // validate the operation
    const op = tableLoadOps[0];

    // validate op shape
    if (!isObject(op)) return fail(`Operation must be a plain object.`);
    if (typeof op.kind !== "string") return fail(`"kind" must be a valid string.`);
    if (typeof op.tableId !== "string") return fail(`"tableId" must be a valid string.`);

    // get the variables from the operation. 
    let {kind, tableId} = op;

    // trim the variables for safety.
    kind = kind.trim();
    tableId = tableId.trim();

    // check their lenghts
    if (kind.length === 0) return fail(`"kind" must be a non-empty string.`);
    if (tableId.length === 0) return fail(`"tableId" must be a non-empty string.`);
    if (!validKinds.has(kind)) return fail(`All operations must be one of: ${Array.from(validKinds).join(", ")}.`);

    // get the payload and validate it
    const payload = isObject(op.payload) ? op.payload : {};

    // de-structure payload
    let {
        from,
        filepath,
        containerId,
        databaseTableName,
        fileExtension
    } = payload;

    // validate the from 
    if (typeof from !== "string") return fail(`"from" must be a valid string in the operation payload.`);

    // normalize source and check if it is valid
    from = from.trim().toLowerCase();
    if (!VALID_DATA_SOURCES.has(from)) return fail(`Invalid "from" value in operation payload: '${from}'. Expected ${Array.from(VALID_DATA_SOURCES).join(", ")}.`);

    // ensure table exists
    if (!(tableId in tableData.bases)) return fail(`"tableId" '${tableId}' is not a base table in tableData.`);
    if (!(tableId in tablesStates)) return fail(`"tableId" '${tableId}' is not present in tablesStates.`);

    // if the function is undo, we cut from here.
    if (how === "undo") {
        // reset tablesStates[tableId] and tablesStates[`Init${tableId}`] to undefined.
        tablesStates[tableId] = undefined;
        tablesStates[`Init${tableId}`] = undefined;

        // destroy the grid from the registry (base and views).
        try{
            // destroy all grids related to the tableId from the bases.
            utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [handleOpsWithDataLoadOperation] for the undo process: ${err?.message ?? ' while destroying the grid.'}`
                }
            }
        }; 
        return {ok: true };
    }

    // validate containerId
    if (typeof containerId !== "string") return fail(`"containerId" must be a valid string in the operation payload.`);
    // trim it 
    containerId = containerId.trim();
    if (typeof databaseTableName === "string") databaseTableName = databaseTableName.trim();

    // check the from
    if (!from) return fail(`"from" must be a non-empty string.`);
    if (!VALID_DATA_SOURCES.has(from)) {
        return fail(`Invalid "from" value: '${from}'. Expected ${Array.from(VALID_DATA_SOURCES).join(" or ")}.`);
    }

    // define a table variable. 
    let table;

    // switch the from.
    switch (from) {
        case "database": {
            // we will de-structure the common params of the three operations
            let {
                tableId, 
                groupId, 
                opId, 
                payload
            } = op; 

            // validate the parameters
             if (!isNonEmptyString(tableId)) return fail(`"tableId" must be a non-empty string in the operation payload.`);
            if (!isNonEmptyString(groupId)) return fail(`"groupId" must be a non-empty string in the operation payload.`);
            if (opId == null) return fail(`"opId" is missing in the operation payload.`);
            if (!isObject(payload)) return fail(`"payload" must be a valid object in the operation payload.`);

            // inside the database, we should be able to handle the 3 types of loading:
            // - loading from table name
            // - loading from a query 
            // - loading from a view configuration
            // define a rows parameter that will be used to get the arquero table from scratch.
            let rows;
            switch (kind){
                // case we load from table name
                case 'load-table-from-name': 
                    // check and trim for safety
                    if (!isNonEmptyString(databaseTableName)) return fail(`"databaseTableName" must be a non-empty string.`);
                    databaseTableName = databaseTableName.trim();
                    
                    // read the database table and get the arquero table from the rows.
                    rows = await utils.unwrap(utils.readDatabaseTableFromName(databaseTableName));
                    // guard it is an array
                    if (!Array.isArray(rows)) return fail(`The result of reading the database table must be an array of rows.`);

                    break;


                case 'load-table-from-query':
                    let {
                        queryParams
                    } = payload; 

                    // validate queryParams
                    if (!isObject(queryParams)) return fail(`"queryParams" must be a valid object in the operation payload.`);
                    if (!isNonEmptyString(queryParams.sql)) return fail(`"queryParams.sql" must be a non-empty string in the operation payload.`);
                    if (!Array.isArray(queryParams.params)) return fail(`"queryParams.params" must be an array in the operation payload.`);

                    // get the rows
                    const queryResult = await utils.unwrap(window.api.dbExecute(queryParams, true));
                    rows = queryResult?.rows;
                    // guard it is an array
                    if (!Array.isArray(rows)) return fail(`The result of reading the database table from the query must be an array of rows.`);

                    break;
                

                case 'load-table-from-cfg': 
                    let {
                        viewCfg
                    } = payload; 

                    // validate viewCfg
                    if (!isObject(viewCfg)) return fail(`"viewCfg" must be a valid object in the operation payload.`);
                    if (!isNonEmptyString(databaseTableName) && isNonEmptyString(viewCfg?.from?.table)) {
                        databaseTableName = viewCfg.from.table.trim();
                    }

                    // get the rows
                    rows = await utils.unwrap(utils.readDatabaseTableFromCfg(viewCfg));
                    // guard it is an array
                    if (!Array.isArray(rows)) return fail(`The result of reading the database table from the view configuration must be an array of rows.`);

                    break; 

                default:
                    return fail(`Invalid load operation kind '${kind}' for source 'database'.`);

            }

            // form the table from the rows.
            table = aq.from(rows);
            // validate it is an arquero table 
            if (typeof table.columnNames !== "function") return fail(`"table" must be an Arquero table.`);

            break;
        }

        case "file": {
            // validate the info that comes from the payload for the file loading.
            if (!filepath || typeof filepath !== "string") return fail(`"filepath" must be a valid string in the operation payload.`);
            if (!fileExtension || typeof fileExtension !== "string") return fail(`"fileExtension" must be a valid string in the operation payload.`);
            
            // trim it for safety 
            filepath = filepath.trim();
            fileExtension = fileExtension.trim().toLowerCase();

            // check length
            if (filepath.length === 0) return fail(`"filepath" must be a non-empty string in the operation payload.`);
            if (fileExtension.length === 0) return fail(`"fileExtension" must be a non-empty string in the operation payload.`);
            
            // check if the file extension is valid.
            if (!VALID_FILE_FORMATS.has(fileExtension)) {
                return fail(
                    `Invalid file extension '${fileExtension}'. Expected one of: ${Array.from(
                    VALID_FILE_FORMATS
                    ).join(", ")}.`
                );
            }; 

            if (fileExtension === "xlsx" || fileExtension === "excel") {
                // read the excel file
                const rows = await utils.unwrap(window.api.readExcel(filepath));
                // generate the table from the rows
                table = aq.from(rows);
                break;
            }

            if (fileExtension === "csv") {
                // read the csv file
                const rows = await utils.unwrap(window.api.readCSV(filepath));
                // generate the table from the rows
                table = aq.from(rows);
                break;
            }

            // Should be unreachable if VALID_FILE_EXTENSIONS is correct, but keep it safe.
            return fail(`Unsupported file extension '${fileExtension}'. Expected one of: ${Array.from(
                    VALID_FILE_FORMATS
                    ).join(", ")}.`);
        }; 


        case "callback": {

            if (kind !== 'load-table-from-callback') {
                return fail(`Invalid load operation kind '${kind}' for source 'callback'.`);
            }

            let {
                callback,
                args
            } = payload;

            if (typeof callback !== 'function') return fail(`"callback" must be a valid function in the operation payload.`);
            if (!Array.isArray(args)) return fail(`"args" must be an array in the operation payload.`);

            const callbackResult = await callback(...args);
            if (!isObject(callbackResult) || callbackResult.ok !== true) {
                return fail(`The callback must return a standard response object with ok=true and data containing an Arquero table.`);
            }
            table = await utils.unwrap(callbackResult);

            if (!table || typeof table.columnNames !== 'function') {
                return fail(`The callback must return a valid Arquero table.`);
            }

            break;
        }

        default:
            // unreachable because we validate `from`, but keep for safety
            return fail(`Invalid "from" value: '${from}'. Expected ${Array.from(VALID_DATA_SOURCES).join(", ")}.`);
    }; 

    // normalize loaded table as in standard load flow (order + helper columns).
    if (from !== 'callback') {
        try {
            const view = tablesInformation.tables?.[databaseTableName]?.view;
            if (view) table = await utils.unwrap(aq_pipelines.reorderTableColumns(table, view));
            table = aq_pipelines.addIdAndSearchColumnsToTable(table);
            // check the table
            if (!table || typeof table.columnNames !== "function") return fail(`The loaded table is not a valid Arquero table after normalization.`);
        } catch (err) {
            return {
                ok: false,
                error: {
                    message: `Error caught in [handleOpsWithDataLoadOperation] while normalizing loaded table: ${err?.message ?? 'Unknown error.'}`
                }
            };
        }
    }

    // At this point, `table` is loaded.
    // Now we should update tablesStates. 
    try{
        tablesStates[tableId] = table;
        tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithDataLoadOperation] while updating tablesStates with the loaded table: ${err?.message ?? 'Unknown error.'}`
            }
        };
    };

    // Now we will render the grid to container.
    try{
        // destroy the grid before rendering a new grid to the container
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));

        // Recompute from Init snapshot and render once (base + views) so refresh flow
        // does not need a second re-render pass from the caller.
        utils.unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
        utils.unwrapSync(reRenderTable(tablesStates[tableId], tableId, tablesStates, tableData, registry, options));

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithDataLoadOperation] while rendering the table to grid: ${err?.message ?? 'Unknown error.'}`
            }
        };
    };

    // initialize the table UI & bind functionalities to the tables (base and views).   
    try{
        await utils.unwrap(initTableUI({tableId, containerTableId: containerId, tablesStates, tablesInformation, tableData, baseTableId: tableId, registry, behaviors, options, context: "Load from DB"}));

        console.log(`Successfully initialized the table UI and functionalities for the loaded table with id "${tableId}".`);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithDataLoadOperation]: ${err?.message ?? "Error initializing the table UI and functionality application."}`
            }
        }; 
    }; 

    // And re-render all the operations from the possible group.    
    try{
        // if operations only has the load-table operation, we can just return after rendering the container to grid of the main one.
        if (operations.length === 1) return { ok: true }; 
        await utils.unwrap(reRenderBaseTablesFromOps({operations, tablesStates, tableData, registry, syncElementInstructions, options, how}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithDataLoadOperation]: ${err?.message ?? 'Error while reRendering the base tables from operations.'}`
            }
        };
    };


    return { ok: true, data: table };
}


/**
 * Handler for UI operations that don't mutate the data and that generally affects either the styles or the text content or value of inputs.
 * 
 * Function should be able to handle a group of operations that contain UI operations. 
 * From the operations, the function gets the group that are class ops and the group that are style ops.
 * Function will map the filtered operations (both class and text) to get the corresponding elementIds.
 * 
 * Since the tablesStates.op is updated before this function is called, we will recalculate over the tablesStates.
 * 
 * The function will iterate over the elementIds corresponding to each type and then call the applicator functions for each type of operation.e
 * 
 * @param {object} param0 object that contains all the variables required for the args.
 * @param {Array} param0.operations array of operations that have all the same baseId and that contain at least one UI operation (class or text content/value).
 * @param {object} param0.tablesStates object that contains the current state of the tables and the tablesStates.op (operation buffer).
 * @param {'undo'|'redo'} param0.how direction in which the history chunk is being applied.
 * 
 * @return {{ok: true} || {ok: false, error: {message: string}}} standard response for the function.
 * 
 */
export function handleOpsWithUIVisualOperations({
    operations,
    tablesStates,
    how = 'redo'
}){
    // make a helper for the fail response to avoid repetition.
    const fail = (msg) => ({
        ok: false,
        error: {
            message: `Error in [handleOpsWithUIVisualOperations]: ${
            msg ?? "Error while applying UI visual operations."
            }`,
        },
    });

    // Guard inputs (lightweight)
    if (!Array.isArray(operations)) return fail(`"operations" must be an array.`);
    if (!isObject(tablesStates)) return fail(`"tablesStates" must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`"tablesStates.op" must be an array.`);
    how = isNonEmptyString(how) ? how.trim().toLowerCase() : how;
    if (!VALID_HISTORY_EVENTS.has(how)) {
        return fail(`"how" must be either "undo" or "redo".`);
    }
    
    // filter the operations to only have the UI operations.
    operations = operations.filter(op => isObject(op) && VALID_UI_OPS.has(op.kind));
    if (operations.length === 0) return {ok: true};

    // get the text operations 
    let textOperations = operations.filter(op => isObject(op) && VALID_TEXT_CONTENT_OPS.has(op.kind));
    let textOperationsAffectedElementIds = textOperations.map(op => op.elementId); 
    // filter elements that are strings
    textOperationsAffectedElementIds = [...new Set(textOperationsAffectedElementIds.filter(id => isNonEmptyString(id)))];

    // get the class operations
    const classOperations = operations.filter(op => isObject(op) && VALID_CLASS_OPS.has(op.kind));

    // iterate over the ids and call the applicators for the text content operations and the class operations.
    try{
        for (const elementId of textOperationsAffectedElementIds) {
            utils.unwrapSync(applyTextContentOperations(tablesStates.op, elementId));
        }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [handleOpsWithUIOperations]: ${err?.message ?? 'while applying the UI text content operations.'}`
            }
        }
    };

    // Replay the class-operation chunk itself. Recomputing from tablesStates.op
    // cannot restore an element's initial class when its first operation is
    // removed by undo (for example, opening an initially hidden score menu).
    try{
        const operationsToApply = how === 'undo'
            ? [...classOperations].reverse()
            : classOperations;

        for (const operation of operationsToApply) {
            const elementId = isNonEmptyString(operation.elementId)
                ? operation.elementId.trim()
                : '';
            const className = isNonEmptyString(operation.payload?.className)
                ? operation.payload.className.trim()
                : '';
            if (!elementId || !className) {
                throw new Error('Class operations require non-empty elementId and className values.');
            }

            const element = document.getElementById(elementId);
            if (!(element instanceof HTMLElement) || !element.classList) {
                throw new Error(`No DOM element found with id "${elementId}".`);
            }

            const operationKind = how === 'undo'
                ? operation.kind === 'add-class'
                    ? 'remove-class'
                    : operation.kind === 'remove-class'
                        ? 'add-class'
                        : operation.kind
                : operation.kind;

            if (operationKind === 'add-class') {
                element.classList.add(className);
            } else if (operationKind === 'remove-class') {
                element.classList.remove(className);
            } else {
                element.classList.toggle(className);
            }

            // A native checkbox does not derive its checked property from CSS.
            // Checkbox class operations may opt in to restoring that property
            // by recording both sides of the state transition in their payload.
            const checkedState = how === 'undo'
                ? operation.payload?.previousChecked
                : operation.payload?.checked;
            if (
                typeof HTMLInputElement !== 'undefined'
                && element instanceof HTMLInputElement
                && element.type === 'checkbox'
                && typeof checkedState === 'boolean'
            ) {
                element.checked = checkedState;
            }
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [handleOpsWithUIOperations]: ${err?.message ?? ' while applying the UI class operations.'}`
            }
        }
    };

    return {ok: true};

};


/**
 * Function to handle the operations related to mutable grid changes.
 *
 * Operations are grouped by grid and passed to the application layer in their
 * original order. The computation layer folds repeated writes for redo and
 * restores the earliest old value for undo.
 *
 * @param {object} param0
 * @param {Array<object>} param0.operations Direct grid operations in chronological order.
 * @param {object} param0.registry Grid registry exposing getGrid(gridId).
 * @param {'undo'|'redo'} [param0.how='undo'] History direction.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function handleOpsWithMutableGridOperations({
    operations,
    registry,
    how = 'undo'
} = {}) {
    const functionName = 'handleOpsWithMutableGridOperations';
    const fail = utils.fail;
    const failCatch = utils.failCatch;

    if (!Array.isArray(operations)) return fail(functionName, `"operations" must be an array.`);
    if (operations.length === 0) return {ok: true};

    how = isNonEmptyString(how) ? how.trim().toLowerCase() : how;
    if (!VALID_HISTORY_EVENTS.has(how)) {
        return fail(
            functionName,
            `"how" must be one of the valid history events: ${[...VALID_HISTORY_EVENTS].join(', ')}.`
        );
    }
    if (!isObject(registry) || typeof registry.getGrid !== 'function') {
        return fail(functionName, `"registry.getGrid" must be a function.`);
    }

    const operationsByGridId = new Map();
    for (const operation of operations) {
        if (!isObject(operation)) {
            return fail(functionName, `Every operation must be an object.`);
        }
        if (!VALID_MUTABLE_GRID_OPS.has(operation.kind)) {
            return fail(functionName, `Invalid mutable grid operation: ${operation.kind}.`);
        }
        if (!isNonEmptyString(operation.gridId)) {
            return fail(functionName, `Every operation must have a non-empty "gridId".`);
        }

        const gridId = operation.gridId.trim();
        if (!operationsByGridId.has(gridId)) operationsByGridId.set(gridId, []);
        operationsByGridId.get(gridId).push(operation);
    }

    for (const [gridId, gridOperations] of operationsByGridId) {
        try {
            utils.unwrapSync(
                applyGridCellValueMutations(gridOperations, gridId, registry, how)
            );
        } catch (err) {
            return failCatch(
                functionName,
                `Error while processing grid ID "${gridId}": ${err?.message ?? 'Unknown error.'}`
            );
        }
    }

    return {ok: true};
}


/**
 * Recompute filters for the grids affected by a history chunk.
 *
 * On undo, the history callback has already removed the latest group, so the
 * remaining tablesStates.op buffer is replayed. On redo, the supplied history
 * chunk is replayed and its last matching grid-filter operation wins.
 *
 * @param {object} param0
 * @param {Array<object>} param0.operations Grid-filter history chunk.
 * @param {object} param0.tablesStates State containing the current op buffer.
 * @param {object} param0.registry Grid registry exposing getGrid(gridId).
 * @param {'undo'|'redo'} [param0.how='redo'] History direction.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function handleOpsWithGridFilterOperations({
    operations,
    tablesStates,
    registry,
    how = 'redo'
} = {}) {
    const functionName = 'handleOpsWithGridFilterOperations';
    const fail = (message) => utils.fail(functionName, message);
    const failCatch = (error) => utils.failCatch(
        functionName,
        error?.message ?? 'Unknown error.'
    );

    if (!Array.isArray(operations)) return fail('"operations" must be an array.');
    if (operations.length === 0) return {ok: true};
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) {
        return fail('"tablesStates.op" must be an array.');
    }
    if (!isObject(registry) || typeof registry.getGrid !== 'function') {
        return fail('"registry.getGrid" must be a function.');
    }

    how = isNonEmptyString(how) ? how.trim().toLowerCase() : how;
    if (!VALID_HISTORY_EVENTS.has(how)) {
        return fail('"how" must be either "undo" or "redo".');
    }

    const affectedGridIds = new Set();
    for (const operation of operations) {
        if (!isObject(operation) || !VALID_GRID_FILTER_OPS.has(operation.kind)) {
            return fail('Every operation must be a grid-filter operation.');
        }
        if (!isNonEmptyString(operation.gridId)) {
            return fail('Every grid-filter operation must have a non-empty "gridId".');
        }
        affectedGridIds.add(operation.gridId.trim());
    }

    const operationBuffer = how === 'undo' ? tablesStates.op : operations;

    for (const gridId of affectedGridIds) {
        try {
            utils.unwrapSync(applyGridFilters(operationBuffer, gridId, registry));
        } catch (err) {
            return failCatch(err);
        }
    }

    return {ok: true};
};


/**
 * Apply or undo callback-generated grids in history order.
 *
 * @param {object} param0
 * @param {Array<object>} param0.operations Grid creation operations from one history group.
 * @param {object} param0.registry Grid registry exposing destroyGrid(gridId).
 * @param {'undo'|'redo'} [param0.how='undo'] History direction.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export async function handleOpsWithGridCreation({
    operations,
    registry,
    how = 'undo'
} = {}) {
    const functionName = 'handleOpsWithGridCreation';
    const fail = utils.fail;
    const failCatch = utils.failCatch;

    if (!Array.isArray(operations)) return fail(functionName, '"operations" must be an array.');
    if (operations.length === 0) return {ok: true};
    if (!isObject(registry)) return fail(functionName, '"registry" must be an object.');

    how = isNonEmptyString(how) ? how.trim().toLowerCase() : how;
    if (!VALID_HISTORY_EVENTS.has(how)) {
        return fail(functionName, '"how" must be either "undo" or "redo".');
    }

    const operationsToApply = how === 'undo' ? [...operations].reverse() : operations;
    for (const operation of operationsToApply) {
        if (!isObject(operation) || !VALID_CREATE_GRID_OPS.has(operation.kind)) {
            return fail(functionName, 'Every operation must be a callback grid creation operation.');
        }
        if (!isNonEmptyString(operation.gridId)) {
            return fail(functionName, 'Every grid creation operation must have a non-empty "gridId".');
        }

        try {
            await utils.unwrap(
                applyGridCreation([operation], operation.gridId, registry, how)
            );
        } catch (err) {
            return failCatch(
                functionName,
                `Error processing grid "${operation.gridId}": ${err?.message ?? 'Unknown error.'}`
            );
        }
    }

    return {ok: true};
}
