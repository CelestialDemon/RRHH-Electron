// callbacks that will be used in the crtl+Z ctrl+V

import { isNonEmptyString, isObject, isString, resolveElementSpecificOptions, isArqueroTable } from "../../utilities/type_utilities.js";
import { purgeOpsByTableId, undoOperations, redoOperations} from "../../utilities/operation_utilities.js";
import { getBaseTablesFromSet } from "../../utilities/table_data_utilities.js";  
import { unwrap, unwrapSync } from "../../utils.js";
import { reRenderTable, syncCheckboxColumnSelector, syncFilterInput } from "./render_callbacks.js";
import { historyReRenderingOrchestrator } from "../../utilities/history_utilities.js";
import { allLoadOperationTypes, allMutableOperationTypes } from "../../operations/generation/all_operation_types.js";
import { updateTableOnTablesStates } from "../../operations/application/operation_application.js";



/**
 * Resets (purges) logged operations for a given table and performs a **global re-render**
 * of all base tables and their derived views.
 *
 * ---
 *
 * ## Purpose
 * This function is designed as a **safe, consistency-first reset mechanism**.
 * Since operations applied to one table may affect other tables (via filters,
 * derived views, or shared state), the function:
 *
 * 1. Removes all operations associated with the given `tableId`
 *    from `tablesStates.op`
 * 2. Re-renders **all base tables**, which in turn re-renders their derived views
 *
 * This guarantees that the UI and derived data return to a consistent state,
 * even if the operation graph spans multiple tables.
 *
 * ---
 *
 * ## Behavior
 * - Defensive: validates all critical inputs
 * - Atomic in intent: if purge or re-render fails, returns `{ ok: false, error }`
 * - Global re-render strategy (may be optimized later with dependency tracking)
 *
 * ---
 * @param {MouseEvent} e mouse event (click).
 * 
 *
 * @param {string} tableId
 * Identifier of the table whose operations should be purged.
 * Must be a non-empty string.
 * 
 * @param {string} searchFilterId
 * Identifier of the search filter input associated with the table (used for syncing filter state after reset).
 *
 * @param {string} columnSelectorId
 * Identifier of the column selector input associated with the table (used for syncing column selection state after reset).
 * 
 * @param {Object} tableData
 * Central table metadata object.
 * Must contain:
 * - `bases` {Object<string, any>} base table definitions
 * - `views` {Array} derived table definitions
 *
 * @param {Object} tablesStates
 * Runtime state container for tables.
 * Must contain:
 * - `op` {Array} operation log
 * - entries for base table Arquero tables, keyed by tableId
 * 
 * @param {object} registry
 * Variable that contains the helpers for accessing to the 'grids' variable.
 * 'grids' variable contains the grids of the whole local page.
 *
 * @param {Object} [cssClasses={}]
 * Optional CSS configuration object.
 * If provided, `cssClasses.classesTable` will be forwarded to the re-rendering
 * logic to style the tables.
 * 
 * @param {Object} options 
 * Optional configuration object that contains the options of the tables per table Id, in order to make the rendering an so forth.
 *
 * ---
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 * Returns `{ ok: true }` if the reset and re-render succeed.
 * Returns `{ ok: false, error }` if any validation, purge, or re-render step fails.
 *
 * ---
 *
 * 
 * );
 */

export function onResetButtonClick(e, tableId, searchFilterId, columnSelectorId, tableData, tablesStates, registry, options = {}){
    // check the tableId
    if (!tableId || typeof tableId !== 'string'){
        return {
            ok: false,
            error: {
                message: `Error in [onResetButtonClick]: tableId must be a string type variable.`
            }
        };
    }; 
    // trim the tableId
    tableId = tableId.trim();

    // check length 
    if (tableId.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [onResetButtonClick]: tableId must be a non-empty string.`
            }
        };
    }; 

    // check tablesStates
    if (!isObject(tablesStates)){
        return {
            ok: false, 
            error: {
                message: `Error in [onResetButtonClick]: tablesStates must be a valid object.`
            }
        }; 
    }; 

    // check if tablesStates has 'op' on it.
    if (!('op' in tablesStates)){
        return {
            ok: false,
            error: {
                message: `Error in [onResetButtonClick]: tablesStates should contain 'op'.`
            }
        };
    };

    if (!Array.isArray(tablesStates.op)){
        return {
            ok: false,
            error: {
                message: `Error in [onResetButtonClick]: tablesStates.op must be an array.`
            }
        };
    };

    // check searchFilterId 
    if (typeof searchFilterId !== 'string'){
        return {
            ok: false, 
            error: {
                message: `Error in [onResetButtonClick]: searchFilterId must be a string type variable.`
            }
        };
    };

    // guard it
    searchFilterId = searchFilterId.trim();


    if (typeof columnSelectorId !== 'string'){
        return {
            ok: false,
            error: {
                message: `Error in [onResetButtonClick]: columnSelectorId must be a string type variable.`
            }
        };
    }; 

    // guard it
    columnSelectorId = columnSelectorId.trim();
    

    // check tableData 
    if (!isObject(tableData)){
        return {
            ok: false, 
            error: {
                message: `Error in [onResetButtonClick]: tableData must be a valid object.`
            }
        }; 
    }; 

    // check if tablesStates has 'op' on it.
    if (!('bases' in tableData) || !('views' in tableData)){
        return {
            ok: false,
            error: {
                message: `Error in [onResetButtonClick]: tableData should contain 'bases' and 'views'.`
            }
        };
    };

    // check registry
    if (!isObject(registry) || (typeof registry.getGrid !== 'function')){
        return {
            ok: false, 
            error: {
                message: `Error in [onResetButtonClick]: registry must be a valid object with getGrid() function.`
            }
        }
    }

    // guard options
    options = isObject(options) ? options : {};

    // filter
    let affectedTables;
    try{
        // this function also returns the affected tables, so we can re-render only those ones.
        // function takes all the groupIds where any of affectedTables appears as tableId, sourceTableId or targetTableId, 
        // and then purge all the operations with those groupIds. Finally, it returns the set of affected tables by those purged operations.
        affectedTables = unwrapSync(purgeOpsByTableId(tablesStates, tableId, tableData, {has: true, keepLoadOps: true}));

        if (!(affectedTables instanceof Set)){
            return {
                ok: false, 
                error: {
                    message: `Error in [onResetButtonClick]: "affectedTables" must be a Set type variable.`
                }
            }
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onResetButtonClick]: ${err?.message?? 'Error during the operation purge process'}`
            }
        }
    }

    // re-render
    try{
        // get the baseIds of those tables, from both the views.
        const baseTablesIds = unwrapSync(getBaseTablesFromSet(affectedTables, tableData)); 

        // check baseTables after the function return.
        if (!(baseTablesIds instanceof Set)){
            return {
                ok: false, 
                error: {
                    message: `Error in [onResetButtonClick]: "baseTablesIds" must be a Set type variable.`
                }
            };
        };
        
        // if no tables found for the re-render
        if (baseTablesIds.size === 0){
            return { ok: true }
        }

        // run the baseTables for re-rendering
        for (let baseTableId of baseTablesIds){
            // update the tablesStates
            const initTable = tablesStates[`Init${baseTableId}`];
            
            // check initTableId
            if (!initTable || typeof initTable.columnNames !== 'function'){
                return {
                    ok: false, 
                    error: {
                        message: `Error in [onResetButtonClick]: tablesStates[Init${baseTableId}] must be a valid arquero table`
                    }
                };
            }; 

            // check baseTable 
            if (!baseTableId || typeof baseTableId !== 'string') return { ok: false, error: {message: `Error in [onResetButtonClick]: tableData.bases keys should be strings.`}};
            // trim baseTable for safety
            baseTableId = baseTableId.trim();
            
            // re-render baseTables -> this function also re-renders the derived views (it takes it from the tableData).
            // not necessary to check tablesStates[baseTable] as aqTable because reRenderTable already does that an throws in that case.
            unwrapSync(reRenderTable(initTable, baseTableId, tablesStates, tableData, registry, options));

            // reset the init table.
            tablesStates[baseTableId] = initTable;
        }

        // sync the filter and the columns
        unwrapSync(syncFilterInput(searchFilterId, tableId, tablesStates.op, "_search"));
        // sync column selector
        unwrapSync(syncCheckboxColumnSelector(columnSelectorId, tableId, tablesStates));

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onResetButtonClick]: ${err?.message?? 'Error somewhere in the re-rendering process'}`
            }
        };
    }; 

    return {ok: true};

};


/**
 * Refreshes only one target base table by replaying its load op and the mutable ops
 * that reference that table, then delegating to historyReRenderingOrchestrator.
 *
 * @param {string} targetTableId target base table id.
 * @param {Object} tableData object that contains all the information of the tables 'bases' and 'views'.
 * @param {Object} tablesStates object that contains the current state of the table rendered in the UI. "op" array should be inside this object.
 * @param {Object} registry object that contains the functions with access to the 'grids' variable local per page.
 * @param {Object} tablesInformation object that contains the information of the tables of the page, including the derived ones.
 * @param {Object} behaviors object with configured behavior callbacks.
 * @param {Object} cssClasses optional css classes.
 * @param {Array<object>} syncElementInstructions array of instructions to sync DOM elements after refresh.
 * @param {Object} options general and table-specific options for the re-rendering process.
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: string}}>} standard response for async function.
 */
export async function refreshTable(targetTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}){
    const fail = (msg) => ({ok: false, error: {message: `Error in [refreshTable]: ${msg ?? 'Error in the refresh process'}.`}});
    
    if (!isString(targetTableId)) return fail(`targetTableId must be a string.`);
    targetTableId = targetTableId.trim();
    if (targetTableId.length === 0) return fail(`targetTableId must be a non-empty string.`);

    // check tableData
    if (!isObject(tableData)) return fail(`tableData must be a valid object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`tableData should contain 'bases' and 'views'.`);
    if (!isObject(tableData.bases) || !isObject(tableData.views)) return fail(`tableData.bases and tableData.views must be valid objects.`);
    if (!(targetTableId in tableData.bases)) return fail(`targetTableId must be a valid base table id present in tableData.bases.`);

    // check tablesStates
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object.`);
    if (!('op' in tablesStates)) return fail(`tablesStates should contain 'op'.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);
    if (!(targetTableId in tablesStates) && !(`Init${targetTableId}` in tablesStates)) {
        return fail(`tablesStates must contain '${targetTableId}' or 'Init${targetTableId}'.`);
    }

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be a valid object.`);

    // check behaviors
    if (!isObject(behaviors)) return fail(`behaviors must be a valid object.`);

    // check registry
    if (!isObject(registry) || (typeof registry.getGrid !== 'function')) {
        return fail(`registry must be a valid object with getGrid() function.`);
    }

    // guard the parameters that can be empty
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // filter the loadOps and mutableOps for the tableId.
    let loadOps = tablesStates.op.filter(op => allLoadOperationTypes.has(op?.kind) && isString(op?.tableId) && op.tableId.trim() === targetTableId);
    const mutableOps = tablesStates.op.filter(op => allMutableOperationTypes.has(op?.kind) && isString(op?.tableId) && op.tableId.trim() === targetTableId);

    // validate the loadOps before any mutation or re-rendering
    const normalizedLoadOps = [];
    for (const loadOp of loadOps) {
        if (!isObject(loadOp)) return fail(`loadOp must be a valid object.`);

        let { tableId } = loadOp;
        if (!isString(tableId)) return fail(`tableId in loadOp must be a string.`);

        tableId = tableId.trim();
        if (tableId.length === 0) return fail(`tableId in loadOp must be a non-empty string.`);
        if (tableId !== targetTableId) return fail(`loadOp tableId must match targetTableId.`);
        if (!(tableId in tableData.bases)) return fail(`tableId in loadOp must be a valid base table id present in tableData.bases.`);

        normalizedLoadOps.push({ loadOp, tableId });
    }

    // fallback when there is no load operation for the target table.
    if (normalizedLoadOps.length === 0) {
        const currentTable = tablesStates[targetTableId];
        const initTable = tablesStates[`Init${targetTableId}`];

        if (!isArqueroTable(currentTable) && isArqueroTable(initTable)) {
            unwrapSync(updateTableOnTablesStates(targetTableId, tablesStates));
        }

        const tableToRender = tablesStates[targetTableId];
        if (!isArqueroTable(tableToRender)) {
            return fail(`Could not resolve an Arquero table for targetTableId in tablesStates.`);
        }

        unwrapSync(reRenderTable(tableToRender, targetTableId, tablesStates, tableData, registry, options));
        return {ok: true};
    }

    // use the same logic as onClickRefreshAllTables.
    const how = 'redo';
    try {
        // make default showLoadDialogs = false
        let tableReloadOptions = options;
        for (const { tableId } of normalizedLoadOps) {
            const baseOptions = resolveElementSpecificOptions(tableReloadOptions, tableId);
            tableReloadOptions = {
                ...tableReloadOptions,
                [tableId]: {
                    ...baseOptions,
                    showLoadDialogs: false,
                },
            };
        }

        // call the historyReRenderingOrchestrator with the mutable.
        await unwrap(historyReRenderingOrchestrator({
            operations: [...normalizedLoadOps.map(n => n.loadOp), ...mutableOps],
            tablesStates,
            tableData,
            registry,
            behaviors,
            tablesInformation,
            cssClasses,
            how,
            syncElementInstructions,
            options: tableReloadOptions,
        }));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [refreshTable]: ${err?.message ?? 'Error during the target table reloading process'}`
            }
        };
    }

    return {ok: true};
}


/**
 * Function used to reload the tables and reRender them.
 * Function has to destroy the grid first
 * Function has to reload it and re-assing the functionality
 * Function has to re-render the table to put it up to date.
 * 
 * Function has to get the tableId and remove the grid from the variable in 'registry'.
 * Function will call historyReRenderingOrchestrator which internally iterates over each load operation one by one.
 * 
 * @param {MouseEvent} e Mouse event
 * @param {Object} tableData object that contains all the information of the tables 'bases' and 'views'. 
 * @param {Object} tablesStates object that contains the current state of the table rendered in the UI. "op" array should be inside this object. 
 * @param {Object} registry object that contains the functions with access to the 'grids' variable local per page.
 * @param {Object} tablesInformation object that contains the information of the tables of the page, including the derived ones. This is used to get the sourceTableId for the load operations, since they are not included in the operations but we need them for the re-rendering process.
 * @param {Array<object>} syncElementInstructions array that contains the information of the elements that we want to sync after the undo - redo operations.
 * parameter to sync elements from the DOM based on the operations. 
 * It should be an object with the following structure: 
 * [
 * {
 *   type: 'searchFilter',
 *   tableId, 
 *   inputId?,
 *   dropDownMenuId?,
 *   whatever the field we are using depending on the element
 * }
 * , {...}, {...}, ...]
 * 
 * @param {String[]} skipRefreshElementIds array of element ids that we want to skip the refreshing process. This is used for example for the search filters, since we want to keep the value of the search filter after the refresh, so we skip the refreshing of that element and then we sync it with the current state of the tablesStates.op.
 * @param {Object} cssClasses object that contains the classes of specific elements (tables, menus, dropdown selectors, etc...). This is used to pass the css classes to the re-rendering process in case we want to keep the same styling after the refresh.
 * @param {Object} options object that contains the general and table-specific options for the re-rendering process.
 * 
 * allTableOptions should be something like this:
 * 
 * {
 *  tableId1: optionsTable1,
 *  tableId2: optionsTable2,
 *  ... 
 * }
 * 
 * @param {String[]} tableIds array of tableIds that we want to refresh. If it is empty, we refresh all the tables that are in the tablesStates.op with load operations. This is used for example for the refresh button, since we want to refresh only the tables that are in the current view, so we pass the tableIds of those tables and we skip the rest.
 * 
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: string}}>} standard response for async function.
 * 
 */
export async function onClickRefreshAllTables(e, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, tableIds = []){
    // helper for the fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickRefreshAllTables]: ${msg?? 'Error in the refresh process'}.`}});

    // check tableData 
    if (!isObject(tableData)) return fail(`tableData must be a valid object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`tableData should contain 'bases' and 'views'.`);

    // check tablesStates 
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object.`);
    if (!('op' in tablesStates)) return fail(`tablesStates should contain 'op'.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be a valid object.`);

    // check behaviors
    if (!isObject(behaviors)) return fail(`behaviors must be a valid object.`);
    
    // check registry (function check is not contempled at the beginning).
    if (!isObject(registry) || (typeof registry.getGrid !== 'function')) {
        return fail(`registry must be a valid object with getGrid() function.`);
    }

    // guard all options
    options = isObject(options)? options : {};

    // guard the cssClasses
    cssClasses = isObject(cssClasses)? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions)? syncElementInstructions : [];

    // guard the tableIds
    if (!Array.isArray(tableIds) && !(tableIds instanceof Set)) return fail(`tableIds must be an array or a Set.`);

    // normalize tableIds into a Set for O(1) lookups; null means "refresh all".
    const rawIds = tableIds instanceof Set ? [...tableIds] : tableIds;
    const cleanedIds = rawIds.filter(d => isNonEmptyString(d)).map(d => d.trim());
    const tableIdsSet = cleanedIds.length > 0 ? new Set(cleanedIds) : null;

    // get the load operations from the tablesStates.op
    let loadOps = tablesStates.op.filter(op => allLoadOperationTypes.has(op?.kind));
    let mutableOps = tablesStates.op.filter(op => allMutableOperationTypes.has(op?.kind));

    // if tableIds is not empty, we check which ones are base tables and we filter the loadOps to keep only the ones that are in the tableIds.
    if (tableIdsSet !== null){
        // only base tables are allowed, so we should filter that
        loadOps = loadOps.filter(op => tableData.bases[op.tableId] && tableIdsSet.has(op.tableId)); 
    }

    // validate and normalize load operations before any grid mutation.
    const normalizedLoadOps = [];
    for (const loadOp of loadOps) {
        if (!isObject(loadOp)) return fail(`loadOp must be a valid object.`);

        let { tableId } = loadOp;
        if (!isString(tableId)) return fail(`tableId in loadOp must be a string.`);

        // these tableIds always have to be base tables, because they are the ones that are loaded 
        tableId = tableId.trim();
        if (tableId.length === 0) return fail(`tableId in loadOp must be a non-empty string.`);

        // check if the tableId is in the tableData.bases, because the views are actually rendered from the view.
        if (!(tableId in tableData.bases)) return fail(`tableId in loadOp must be a valid base table id present in tableData.bases.`);

        normalizedLoadOps.push({ loadOp, tableId });        
    }

    // if there are no load operations, still refresh the currently available base tables so
    // visual state (styles, filters, derived views) is rebuilt from tablesStates + op buffer.
    if (normalizedLoadOps.length === 0) {
        const fallbackBaseTableIds = tableIdsSet !== null
            ? [...tableIdsSet].filter(tableId => tableId in tableData.bases)
            : Object.keys(tableData.bases).filter(tableId => {
                const currentTable = tablesStates[tableId];
                const initTable = tablesStates[`Init${tableId}`];
                return isArqueroTable(currentTable) || isArqueroTable(initTable);
            });

        for (const baseTableId of fallbackBaseTableIds) {
            const currentTable = tablesStates[baseTableId];
            const initTable = tablesStates[`Init${baseTableId}`];

            if (!isArqueroTable(currentTable) && isArqueroTable(initTable)) {
                unwrapSync(updateTableOnTablesStates(baseTableId, tablesStates));
            }

            const tableToRender = tablesStates[baseTableId];
            if (!isArqueroTable(tableToRender)) continue;

            unwrapSync(reRenderTable(tableToRender, baseTableId, tablesStates, tableData, registry, options));
        }

        return {ok: true};
    }

    // reload the tables and re-assign the functionality.
    // handler should use how = 'redo' to remake it.
    const how = 'redo';
    try{
        // default options and then we modify each option for tableId with showLoadDialogs = false.
        let tableReloadOptions = options; 
        // iterate over the load operations.
        for (const { loadOp, tableId } of normalizedLoadOps){

            // keep the full options object so related views keep their own config (header, search, etc.).
            // we only override the reloaded base table options for this refresh call.
            const baseOptions = resolveElementSpecificOptions(tableReloadOptions, tableId);
            // skip the load dialogs that the tables have been re-rendered, since we want to avoid the popups of the loading process all the time.
            tableReloadOptions = {
                ...tableReloadOptions,
                [tableId]: {
                    ...baseOptions,
                    showLoadDialogs: false,
                },
            };
        };

        // with the modified options to not shown the rendering. 
        // await unwrap(historyReRenderingOrchestrator({operations: normalizedLoadOps.map(n => n.loadOp), tablesStates, tableData, registry, behaviors, tablesInformation, cssClasses, how, syncElementInstructions, options: tableReloadOptions}));
        
        // Do not replay style operations as a separate refresh phase. Each table render
        // already reads tablesStates.op and reapplies styles, so replaying them here causes
        // an extra immediate Tabulator rebuild/style pass over the same grids.
        await unwrap(historyReRenderingOrchestrator({operations: [...normalizedLoadOps.map(n => n.loadOp), ...mutableOps], tablesStates, tableData, registry, behaviors, tablesInformation, cssClasses, how, syncElementInstructions, options: tableReloadOptions}));
        

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickRefreshAllTables]: ${err?.message?? 'Error during the tables reloading process'}`
            }
        };
    };

    return {ok: true};
}


/**
 * Function to undo operations. 
 * 
 * @param {MouseEvent} e Mouse event
 * @param {Object} tableData object that contains all the information of the tables 'bases' and 'views'. 
 * @param {Object} tablesStates object that contains the current state of the table rendered in the UI. "op" array should be inside this object. 
 * @param {Object} registry object that contains the functions with access to the 'grids' variable local per page.
 * @param {Array<object>} syncElementInstructions array that contains the information of the elements that we want to sync after the undo - redo operations.
 * parameter to sync elements from the DOM based on the operations. 
 * It should be an object with the following structure: 
 * [
 * {
 *   type: 'searchFilter',
 *   tableId, 
 *   inputId?,
 *   dropDownMenuId?,
 *   whatever the field we are using depending on the element
 * }
 * , {...}, {...}, ...]
 * @param {object} options Object that contains optional generic and table-specific parameters for the reRendering process.
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} standard response for async function.
 */
export async function onCrtlZ(e, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}){
    // fail return helper 
    const fail = (msg) => ({ ok: false, error: { message: `Error in [onCrtlZ]: ${msg?? 'Error somewhere in the ctrlZ process.'}` }});

    // guard options parameter
    options = isObject(options) ? options : {};

    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard cssClasses
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    
    // check tableData 
    if (!isObject(tableData)) return fail(`tableData must be a valid object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`tableData should contain 'bases' and 'views'.`);

    // check tablesStates 
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object.`);
    if (!('op' in tablesStates)) return fail(`tablesStates should contain 'op'.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be a valid object.`);

    // check behaviors
    if (!isObject(behaviors)) return fail(`behaviors must be a valid object.`);
    
    // check registry (function check is not contempled at the beginning).
    if (!isObject(registry) || (typeof registry.getGrid !== 'function')) return fail(`registry must be a valid object with getGrid() function.`);

    // since this callback is for crtl+z, we will make the following: 
    const how = "undo";

    // here we get the operations that we remove from the tablesStates.op and push into the redo stack [earliestOp -> lastestOp].
    let undoneOps; 
    try{
        // get the undone operations and remove them from the op stack. (undoOperations mutates tablesStates.op and tablesStates.stackRedo in-place).
        undoneOps = unwrapSync(undoOperations(tablesStates));

        // check undoneOps
        if (!Array.isArray(undoneOps)) return fail(`undoneOps must be an array.`);
        if (undoneOps.length === 0) return { ok: true};

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onCrtlZ]: ${err?.message?? 'Error during the undoing process'}`
            }
        }; 
    };

    // call the orchestrator to handle the undo - redo operations.
    try{       
        await unwrap(historyReRenderingOrchestrator({operations: undoneOps, tablesStates, tableData, registry, behaviors, tablesInformation, cssClasses, how, syncElementInstructions, options}));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onCrtlZ]: ${err?.message?? 'Error during the loading tables re-rendering process'}`
            }
        }
    }
    
    return { ok: true }
};


/**
 * Function to redo operations. 
 * 
 * @param {MouseEvent} e Mouse event
 * @param {Object} tableData object that contains all the information of the tables 'bases' and 'views'. 
 * @param {Object} tablesStates object that contains the current state of the table rendered in the UI. "op" array should be inside this object. 
 * @param {Object} registry object that contains the functions with access to the 'grids' variable local per page.
 * @param {Array<object>} syncElementInstructions array that contains the information of the elements that we want to sync after the undo - redo operations.
 * parameter to sync elements from the DOM based on the operations. 
 * It should be an object with the following structure: 
 * [
 * {
 *   type: 'searchFilter',
 *   tableId, 
 *   inputId?,
 *   dropDownMenuId?,
 *   whatever the field we are using depending on the element
 * }
 * , {...}, {...}, ...]
 * @param {object} options Object that contains optional parameters for the reRendering process.
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} standard response for async function.
 */
export async function onCrtlY(e, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}){
    // fail return helper 
    const fail = (msg) => ({ ok: false, error: { message: `Error in [onCrtlY]: ${msg?? 'Error somewhere in the ctrlY process.'}` }});
    
    // guard optional types
    options = isObject(options) ? options : {};

    // guard sync elements
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // guard cssClasses
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    
    // check tableData 
    if (!isObject(tableData)) return fail(`tableData must be a valid object.`);
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail(`tableData should contain 'bases' and 'views'.`);

    // check tablesStates 
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object.`);
    if (!('op' in tablesStates)) return fail(`tablesStates should contain 'op'.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be a valid object.`);
    
    // check behaviors
    if (!isObject(behaviors)) return fail(`behaviors must be a valid object.`);
    
    // check registry (function check is not contempled at the beginning).
    if (!isObject(registry) || (typeof registry.getGrid !== 'function')) return fail(`registry must be a valid object with getGrid() function.`);

    // since this callback is for crtl+y, we set how to 'redo'
    const how = "redo"; 

    // here we get the operations that we remove from the tablesStates.op and push into the redo stack [earliestOp -> lastestOp].
    let redoneOps; 
    try{
        // get the undone operations and remove them from the op stack. (undoOperations mutates tablesStates.op and tablesStates.stackRedo in-place).
        redoneOps = unwrapSync(redoOperations(tablesStates));

        // check if it is an array
        if (!Array.isArray(redoneOps)) return fail(`redoneOps must be an array.`);
        // if the length is 0, no operations to redo, return true. 
        if (redoneOps.length === 0) return { ok: true }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onCrtlY]: ${err?.message?? 'Error during the redoing process'}`
            }
        }; 
    }; 

    // call the orchestrator to handle the undo - redo operations.
    try{       
        await unwrap(historyReRenderingOrchestrator({operations: redoneOps, tablesStates, tableData, registry, tablesInformation, behaviors, cssClasses, how, syncElementInstructions, options}));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onCrtlY]: ${err?.message?? 'Error during the loading tables re-rendering process'}`
            }
        }; 
    }; 
     
    return { ok: true }; 
}
