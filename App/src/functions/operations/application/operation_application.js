// Script to apply the calculations of Filters, Styles, Column views and Mutable operations.
// Calculations are acquired via functions of 'operation_calculation.js'. 

import * as utils from '../../utils.js';
import * as aq_pipelines from '../../arquero_pipelines.js';
import * as opComputation from '../computation/operation_computation.js'; 
import * as renderCallbacks from '../../callbacks/actions/render_callbacks.js';
import {normalizeExtension, normalizeText, isValidExtension, isValidSource, isNonEmptyString} from "../../utilities/type_utilities.js";
import {isObject, isNumeric, isTabulatorGrid} from "../../utilities/type_utilities.js";
import { allClassOperationTypes, allMutableOperationTypes } from '../generation/all_operation_types.js';


/**
 * Function to update the table on tableStates passing the initial table.
 * The table that we are going to pass to this function is not the mutated. (tablesStates[`Init${tableId}`], not the tablesStates[tableId] where the mutation operations have already been applied).  
 * @param {string} tableId id of the table that we want to modify on tablesStates (tablesStates[tableId] and tablesStates[`Init${tableId}`] should be an arquero table).
 * @param {object} tablesStates Object that contains the tables used by the program. tablesStates generally (with initMainTable, initModTable, ModTable and MainTable).
 * @returns {{ ok: boolean, error?: { message: string } }}
 */
export function updateTableOnTablesStates(tableId, tablesStates) {
    // Validate tableId
    if (!tableId || typeof tableId !== "string") {
        return { ok: false, error: { message: "Error in [updateTableOnTablesStates]: tableId must be a non-empty string." } };
    }

    // trim the tableId
    tableId = tableId.trim();

    // check the length of the tableId
    if (tableId.length === 0){
        return { ok: false, error: { message: "Error in [updateTableOnTablesStates]: tableId must be a non-empty string." } };
    }

    // check if the tableStates variable has the tableKey.
    if (!isObject(tablesStates)){ 
        return {
            ok: false, 
            error: {
                message: `Error in [updateTableOnTablesStates]: tablesStates is not an object.`}
        };
    };

    // check if it has tableId and `Init${tableId}`
    if (!(tableId in tablesStates)) {
        return {
            ok: false, 
            error: {
                message: `Error in [updateTableOnTablesStates]: ${tableId} is not a key in tablesStates.`}
            };
    };

    // show tablesStates
    console.log(`TablesStates: ${Object.keys(tablesStates).join(', ')}`);
    console.log(tablesStates);

    // get the init key table
    const initKey = `Init${tableId}`;

    console.log(`Updating table "${tableId}" on tablesStates by applying mutations to "${initKey}".`);

    // check if tablesStates has an `Init${tableId}`
    if (!(initKey in tablesStates)){ 
        return {
            ok: false, 
            error: {
                message: `Error in [updateTableOnTablesStates]: ${initKey} is not a key in tablesStates.`}
            };
    };

    // get the table
    const initTable = tablesStates[initKey];
    if (!initTable || typeof initTable.columnNames !== 'function') {
        return {
            ok: false, 
            error: {
                message: `Error in [updateTableOnTablesStates]: initTable is not an arquero table.`
            }
        }; 
    }; 

    
    // get the operation buffer
    const operationBuffer = tablesStates.op;
    if (!Array.isArray(operationBuffer)){
        return {
            ok: false, 
            error: {
                message: `Error in [updateTableOnTablesStates]: operationBuffer must be an array.`
            }
        };         
    }

    // define the variable
    let mutatedTable;
    // apply mutations
    try{
        mutatedTable = utils.unwrapSync(applyTableMutations(operationBuffer, tableId, initTable)); 
        // check the mutated table
        if (!mutatedTable || typeof mutatedTable.columnNames !== "function") {
            return { 
                ok: false, 
                error: { 
                    message: "Error in [updateTableOnTablesStates]: mutatedTable is not an arquero table." } 
            };
        };

    }catch(err){
        return {
            ok: false,
            error: {
                message:`Error caught in [updateTableOnTablesStates]: ${err?.message?? 'Error in the application of the mutation  operations to the initTable'}`}
        };
    }; 

    // Update the table.
    tablesStates[tableId] = mutatedTable;

    return { ok: true };
};



/**
 * Function to update the already mutated table on tableStates[tableId]. 
 * @param {string} tableId id of the table that we want to modify on tablesStates (tablesStates[tableId] and tablesStates[`Init${tableId}`] should be an arquero table).
 * @param {object} tablesStates Object that contains the tables used by the program. tablesStates generally (with initMainTable, initModTable, ModTable and MainTable).
 * @param {aq.Table} mutatedTable arquero table resulting of applying the mutable operations to tablesStates[`Init${tableId}`].
 * @returns {{ ok: boolean, error?: { message: string } }}
 */
export function updateMutatedTableOnTablesStates(tableId, tablesStates, mutatedTable) {
    // Validate tableId
    if (!tableId || typeof tableId !== "string") {
        return { ok: false, error: { message: "Error in [updateMutatedTableOnTablesStates]: tableId must be a non-empty string." } };
    }

    // trim the tableId
    tableId = tableId.trim();

    // check the length of the tableId
    if (tableId.length === 0){
        return { ok: false, error: { message: "Error in [updateMutatedTableOnTablesStates]: tableId must be a non-empty string." } };
    }

    // check if the tableStates variable has the tableKey
    if (!isObject(tablesStates)){ 
        return {
            ok: false, 
            error: {
                message: `Error in [updateMutatedTableOnTablesStates]: tablesStates is not an object.`}
        };
    };

    // check if it has tableId in tablesStates
    if (!(tableId in tablesStates)) {
        return {
            ok: false, 
            error: {
                message: `Error in [updateMutatedTableOnTablesStates]: ${tableId} is not a key in tablesStates.`}
            };
    };

    // check updated table
    if (!mutatedTable || typeof mutatedTable.columnNames !== 'function'){
        return {
            ok: false, 
            error: {
                message: `Error in [updateMutatedTableOnTablesStates]: mutatedTable is not an arquero table.`}
            };        
    }


    // Update the table.
    tablesStates[tableId] = mutatedTable;

    return { ok: true };
};


/**
 * Function to compute the result of the mutated table through the operations. 
 * @param {Array[object]} operationBuffer array with all of the operations.
 * @param {string} tableId id of the table to search the corresponding filtering operations.
 * @param {aq.Table} initTable arquero table loaded directly from the database. 
 * @returns {object} with the message {ok: true, data:} | {ok: false, error: {message: ``}}  whatever it is actually right now.
 */
export function applyTableMutations(operationBuffer, tableId, initTable){
    // heloper function for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [applyTableMutations]: ${msg?? 'Unknown error.'}`}});

    // check for the operationBuffer.
    if (!Array.isArray(operationBuffer)) return fail(`operationBuffer should be an array of operations.`); 

    // check for tableId
    if (!isNonEmptyString(tableId)) return fail(`tableId must be a non-empty string.`);
    tableId = tableId.trim();
    
    // check for the initTable.
    if (!initTable || typeof initTable.columnNames !== 'function') return fail(`initTable variable should be an arquero table.`);

    // filter operation to get the ones that mutate the table.
    const operations = operationBuffer.filter((x) => (
        isObject(x) &&
        isNonEmptyString(x.kind) &&
        allMutableOperationTypes.has(x.kind) &&
        x.tableId === tableId
    ));

    // declare the varibale out of the try-catch (function scope stuff).
    let computedTable = initTable; 

    // iterate and apply the operations. 
    try{
        // iterate over the operations.
        for (let op of operations){
            // validate the op
            if (!isObject(op)) return fail(`Each operation should be a valid object.`);
            // get the kind of the operation.
            const kind = op.kind;
            // validate the kind 
            if (!isNonEmptyString(kind)) return fail(`Operation kind must be a valid non-empty string.`);

            // initialize the variables out of the block to be able to use it inside each case.
            let rowKey, colKey, newValue, payload, objectColumnsValues;
            
            // switch for the kind of operation. 
            switch(kind){
                // set-cell
                case 'set-cell':
                    // get payload from operation and validate it before reading fields.
                    payload = op.payload;
                    if (!isObject(payload)) return fail(`Payload in set-cell operation must be an object.`);

                    // get the values from the operation register.
                    rowKey = payload.rowKey; 
                    colKey = payload.colKey;
                    newValue = payload.newValue; 
                    // check the values read from the operation register.
                    if (!isNumeric(rowKey)) return fail(`rowKey in set-cell operation must be a numeric value.`);
                    if (!isNonEmptyString(colKey)) return fail(`colKey in set-cell operation must be a non-empty string.`);
                    if (newValue === undefined) return fail(`newValue in set-cell operation must be defined.`);
                    
                    // recompute the table per operation.
                    computedTable = aq_pipelines.updateCellById(computedTable, rowKey, colKey, newValue); 
                    console.log(`RowKey: ${rowKey}, ColKey: ${colKey}, NewValue: ${newValue}`);
                    break; 
                
                // insert-row
                case 'insert-row':
                    // get the payload from the operation register./
                    payload = op.payload;
                    // validate the payload
                    if (!isObject(payload)) return fail(`Payload in insert-row operation must be an object.`);
                    
                    // get the objectColumnsValues from the operation register.
                    objectColumnsValues = payload.objectColumnsValues;
                    if (!isObject(objectColumnsValues)) return fail(`objectColumnsValues in insert-row operation must be an object.`);

                    // insert the row with the payload values.
                    computedTable = utils.unwrapSync(aq_pipelines.insertRow(computedTable, objectColumnsValues));
                    break;
                
                // remove-row
                case 'remove-row':
                    // get the payload from the operation register./
                    payload = op.payload;
                    // validate the payload
                    if (!isObject(payload)) return fail(`Payload in remove-row operation must be an object.`);
                    // get the objectColumnsValues from the operation register.
                    objectColumnsValues = payload.objectColumnsValues;
                    if (!isObject(objectColumnsValues)) return fail(`objectColumnsValues in remove-row operation must be an object.`);
                    // remove the row with the payload values.
                    computedTable = utils.unwrapSync(aq_pipelines.removeRow(computedTable, objectColumnsValues));
                    break;

                case 'callback-mutation':
                    break;                      // LEFT for coding. 

                default: 
                    // return fail for unsopported operation kinds.
                    return fail(`Unsupported operation kind "${kind}". Support kinds are: ${Array.from(allMutableOperationTypes).join(', ')}.`);
            }
        }
    }catch(err){
        // return ok to true, false. 
        return {ok: false, error: {message: `Error caught in [applyTableMutations]: ${err?.message ?? 'Unknown error.'}`}}
    };
    
    // if all good and no errors, then we return the computed table.
    return {ok: true, data: computedTable};
};


/**
 * Apply the final direct cell mutations recorded for a Tabulator grid.
 *
 * Historical operations whose row or column is not present in the current
 * grid are ignored. This can legitimately happen when a derived grid has
 * been rebuilt with a different set of rows or columns.
 *
 * @param {Array<object>} operationBuffer All logged operations.
 * @param {string} gridId Id of the target grid in the registry.
 * @param {object} registry Grid registry exposing getGrid(gridId).
 * @param {'undo'|'redo'} [how='redo'] History direction to apply.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
export function applyGridCellValueMutations(operationBuffer, gridId, registry, how = 'redo') {
    const functionName = 'applyGridCellValueMutations';
    const fail = (message) => utils.fail(functionName, message);
    const failCatch = (error) => utils.failCatch(
        functionName,
        error?.message ?? 'Unknown error.'
    );

    if (!Array.isArray(operationBuffer)) {
        return fail('operationBuffer must be an array.');
    }
    if (!isNonEmptyString(gridId)) {
        return fail('gridId must be a non-empty string.');
    }
    if (!isObject(registry) || typeof registry.getGrid !== 'function') {
        return fail('registry must provide getGrid(gridId).');
    }

    how = typeof how === 'string' ? how.trim().toLowerCase() : how;

    // guard the how parameter
    if (how !== 'undo' && how !== 'redo') {
        return fail('how parameter must be either "undo" or "redo".');
    };

    gridId = gridId.trim();

    let grid;
    try {
        grid = utils.unwrapSync(registry.getGrid(gridId));
    } catch (err) {
        return failCatch(err);
    }

    if (!isTabulatorGrid(grid)) {
        return fail(
            `Failed to get a valid Tabulator grid from the registry for gridId "${gridId}".`
        );
    }
    if (typeof grid.getRow !== 'function') {
        return fail('The target grid must provide getRow(rowKey).');
    }

    // The computation functions validate matching operations and fold repeated
    // writes to the same cell according to the requested history direction.
    let mutationsByRow;
    try {
        if (how === 'undo'){
            mutationsByRow = utils.unwrapSync(
                opComputation.computeInverseGridCellValueSet(operationBuffer, gridId)
            );
        } else {
            mutationsByRow = utils.unwrapSync(
                opComputation.computeGridCellValueSet(operationBuffer, gridId)
            );
        }
    } catch (err) {
        return failCatch(err);
    }

    if (!isObject(mutationsByRow)) {
        return fail('The grid-cell computation must return an object.');
    }

    try {
        for (const [rowKey, columnMutations] of Object.entries(mutationsByRow)) {
            if (!isObject(columnMutations)) {
                return fail(`Mutations for row "${rowKey}" must be an object.`);
            }

            const row = grid.getRow(rowKey);
            if (!row || typeof row.getCell !== 'function') continue;

            for (const [colKey, value] of Object.entries(columnMutations)) {
                const cell = row.getCell(colKey);
                if (!cell || typeof cell.setValue !== 'function') continue;

                cell.setValue(value);
            }
        }
    } catch (err) {
        return failCatch(err);
    }

    return {ok: true, data: grid};
};


/**
 * Function to apply the creation of a grid based on the operation buffer that we pass.
 * Applies one callback-based grid creation operation for the given gridId.
 * @param {Array<Object>} operationBuffer array with the logged operations.
 * @param {string} targetGridId Id of the grid to create or destroy.
 * @param {Object} registry Grid registry exposing destroyGrid(gridId) for undo.
 * @param {'undo'|'redo'} how Whether to undo or redo the grid creation.
 *
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>}
*/
export async function applyGridCreation(operationBuffer, targetGridId, registry, how = 'redo'){
    // define the function name and utility functions for error handling.
    const functionName = 'applyGridCreation';
    const fail = (message) => utils.fail(functionName, message);
    const failCatch = (error) => utils.failCatch(functionName, error?.message ?? 'Unknown error.');

    // validate args
    if (!Array.isArray(operationBuffer)) return fail('operationBuffer must be an array.');
    if (!isNonEmptyString(targetGridId)) return fail('targetGridId must be a non-empty string.');
    if (!isObject(registry)) return fail('registry must be an object.');

    how = typeof how === 'string' ? how.trim().toLowerCase() : how;

    // check that it is a valid how value (either 'undo' or 'redo')
    if (how !== 'undo' && how !== 'redo') return fail('how must be either "undo" or "redo".');

    // get the operation
    targetGridId = targetGridId.trim();
    const operations = operationBuffer.filter(operation => (
        isObject(operation) &&
        operation.kind === 'create-grid-from-callback' &&
        isNonEmptyString(operation.gridId) &&
        operation.gridId.trim() === targetGridId
    ));
    if (operations.length !== 1) {
        return fail(`Expected exactly one create-grid-from-callback operation for gridId "${targetGridId}", found ${operations.length}.`);
    }

    // extract the necessary information from the operation
    const payload = operations[0].payload;
    if (!isObject(payload)) return fail('operation.payload must be an object.');
    if (payload.from !== 'callback') return fail('operation.payload.from must be "callback".');
    if (!isNonEmptyString(payload.containerId)) return fail('operation.payload.containerId must be a non-empty string.');
    if (typeof payload.callback !== 'function') return fail('operation.payload.callback must be a function.');
    if (!Array.isArray(payload.args)) return fail('operation.payload.args must be an array.');
    if (typeof payload.standardCallbackReturnFormat !== 'boolean') {
        return fail('operation.payload.standardCallbackReturnFormat must be a boolean.');
    }
    if (how === 'undo' && typeof registry.destroyGrid !== 'function') {
        return fail('registry must provide destroyGrid(gridId) to undo grid creation.');
    }

    try {
        if (how === 'redo') {
            const result = payload.callback(...payload.args);
            if (payload.standardCallbackReturnFormat) {
                await utils.unwrap(result);
            } else {
                await result;
            }
        }
        else {
            await utils.unwrap(registry.destroyGrid(targetGridId));
        }
    } catch (error) {
        return failCatch(error);
    }
    return {ok: true};
};


/**
 * Function to apply filters to a grid based on filterInstructions in the operations that applies over specific fields.
 * @param {Object[]} operationBuffer
 * @param {string} gridId
 * @param {Object} registry
 */
export function applyGridFilters(operationBuffer, gridId, registry) {
    const functionName = "applyGridFilters";
    const fail = (message) => utils.fail(functionName, message);
    const failCatch = (error) => utils.failCatch(
        functionName,
        error?.message ?? 'Unknown error.'
    );

    if (!Array.isArray(operationBuffer)) return fail("operationBuffer should be an array of operations.");
    if (!isNonEmptyString(gridId)) return fail("gridId must be a non-empty string.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail("registry must provide getGrid(gridId).");
    }

    gridId = gridId.trim();

    // get the grid
    let grid;
    try{
        grid = utils.unwrapSync(registry.getGrid(gridId));
        if (!isTabulatorGrid(grid)) return fail(`Grid with id "${gridId}" is not a valid Tabulator grid.`);
        if (typeof grid.setFilter !== 'function' || typeof grid.clearFilter !== 'function') {
            return fail('The target grid must provide setFilter() and clearFilter().');
        }
    }catch(err){
        return failCatch(err);
    };

    let lastFilterOperation;
    try{
        lastFilterOperation = utils.unwrapSync(opComputation.computeGridFilters(operationBuffer, gridId));
        if (!lastFilterOperation || lastFilterOperation.kind === 'clear-grid-filter') {
            // true also clears Tabulator header filters.
            grid.clearFilter(true);
            return {ok: true, data: grid};
        }

        const {filterInstructions, includeFields} = lastFilterOperation.payload;
        const instructionEntries = Object.entries(filterInstructions);
        grid.setFilter((rowData) => instructionEntries.every(([field, values]) => {
            const containsValue = values.has(rowData?.[field]);
            return includeFields ? containsValue : !containsValue;
        }));
    }catch(err){
        return failCatch(err);
    };

    return {ok: true, data: grid};
}





/**
 * Function to apply columns that we choose to see from the UI.
 * should be handled on a sync try/catch structure
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} tableId Id of the table we want to get the operations from * 
 * @param {aq.Table} initTable Initial arquero table, the one that we can apply transformations to
 * @returns {aq.Table} viewedTable, table with the columns that we want to view only.
 */
export function applyColumnViews(operationBuffer, tableId, initTable){
    
    // check for the operationBuffer.
    if (!Array.isArray(operationBuffer)) return {ok: false, error: {message: `Error in [operation_application.applyColumnViews]: operationBuffer should be an array of operations.`}}; 
    
    // check for tableId
    if(!tableId || typeof tableId !== "string") return {ok:false, error: {message: `Error in [operation_application.applyColumnViews]: tableId must be a string.`}};
    if(tableId.length === 0) return {ok: false, error: {message: `Error in [operation_application.applyColumnViews]: tableId should have a length greater than 0.`}};

    // check for iniTable 
    if(!initTable) return {ok:false, error: {message: `Error in [operation_application.applyColumnViews]: initTable is not defined.`}};
    if(typeof initTable.columnNames !== 'function') return {ok:false, error: {message: `Error in [operation_application.applyColumnViews]: tableId must be an aq.Table.`}};
    
    // variable of the table filtered
    let viewedTable;

    try{
        // get the visible columns from all the operations.
        const visibleCols = utils.unwrapSync(opComputation.computeColumnViews(operationBuffer, tableId));
        // check for the return of the visible columns
        if (!Array.isArray(visibleCols)) return {ok: false, error: {message: `Error in [operation_application.applyColumnViews]: visibleCols should be an array.`}};
        
        // if the length is 0, then just return the table without filtering
        if (visibleCols.length === 0) return {ok: true, data: initTable};
    
        // get the filtered table
        viewedTable = aq_pipelines.filterTableColumns(initTable, visibleCols); 

        // check the filtered table.
        if (typeof viewedTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [operation_application.applyColumnViews]: filteredTable must be an aq.Table.`}} 

    }catch(err){
        return {ok: false, error: {message: `Error caught in [operation_application.applyColumnViews]: ${err.message}`}};
    }
    
    return {ok: true, data: viewedTable};
}


/**
 * Function to apply filters to a table based on a column  contains(value) for _search 
 * or column has(value) for the rest of operations 
 * should be handled on a sync try/catch structure
 * @param {Array[object]} operationBuffer Buffer with all the logged operations
 * @param {string} tableId Id of the table we want to get the operations from * 
 * @param {aq.Table} initTable Initial arquero table, the one that we can apply transformations to
 * @returns {aq.Table} filteredTable, table with the applied filter operations. 
 */
export function applyFilters(operationBuffer, tableId, initTable){

    // check for the operationBuffer.
    if (!Array.isArray(operationBuffer)) return {ok: false, error: {message: `Error in [operation_application.applyFilters]: operationBuffer should be an array of operations.`}}; 
    
    // check for tableId
    if(!tableId || typeof tableId !== "string") return {ok:false, error: {message: `Error in [operation_application.applyFilters]: tableId must be a string.`}};
    if(tableId.length === 0) return {ok: false, error: {message: `Error in [operation_application.applyFilters]: tableId should have a length greater than 0.`}};

    // check for iniTable 
    if(!initTable) return {ok:false, error: {message: `Error in [operation_application.applyFilters]: initTable is not defined.`}};
    if(typeof initTable.columnNames !== 'function') return {ok:false, error: {message: `Error in [operation_application.applyFilters]: initTable must be an aq.Table.`}};

    let viewedTable = initTable;

    try{
        // get the filter object 
        const filterObject = utils.unwrapSync(opComputation.computeFilters(operationBuffer, tableId)); 
        
        // filterObject should always be an object, but just in case
        if (!filterObject || typeof filterObject !== "object") {return { ok: true, data: initTable};};

        // Split filters so we can apply all exact column filters in a single pass.
        const exactFilters = {};
        let searchValue;

        // get the filter object and split the _search from the rest of the filters that are exact match.
        for (const [column, value] of Object.entries(filterObject)) {
            if (column === '_search') searchValue = value;
            else exactFilters[column] = value;
        }

        // Single-pass exact filters across columns.
        viewedTable = aq_pipelines.filterTableByColumns(viewedTable, exactFilters);

        // Apply text search once after exact filters.
        if (searchValue != null && String(searchValue).trim() !== '') {
            viewedTable = aq_pipelines.filterTableBySearch(viewedTable, searchValue);
        }
        
    }catch(err){
        return {ok:false, error: {message: `Error caught in [operation_application.applyFilters]: ${err.message}`}};
    }

    // check again if it is an arquero table or not.
    if (!viewedTable || typeof viewedTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [operation_application.applyFilters]: viewedTable is not an aq.Table.`}};

    // if all went good, then just return the value.
    return {ok: true, data: viewedTable};
}

/**
 * Function to apply the styles to a grid instance from Tabulator.
 * 
 * @param {Array[object]} operationBuffer array with all of the operations logged.
 * @param {string} tableId id of the table that we are going to query actually.
 * @param {object} registry object that contains functions with access to 'grids' variable.
 * Must expose getGrid(tableId) (or getGridUnsafe if that is what you use).
 * @returns {{ok: true, data: object} || {ok: false, error: {message: String}}} standard format, returns the grid if ok.
 */
export function applyStyles(operationBuffer, tableId, registry) {
    // Validate operationBuffer
    if (!Array.isArray(operationBuffer)) { return { ok: false, error: { message: "Error in [operation_application.applyStyles]: operationBuffer should be an array of operations."}};};

    // Validate tableId
    if (!tableId || typeof tableId !== "string") {
        return {
            ok: false,
            error: {
            message:
                "Error in [operation_application.applyStyles]: tableId must be a valid string.",
            },
        };
    };

    // trim the tableId
    tableId = tableId.trim();

    // validate tableId
    if (tableId.length === 0){
        return {
            ok: false,
            error: {
                message: `Error in [operation_application.applyStyles]: tableId must be a non-empty string.`
            }
        };
    };

    // validate registry
    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return { 
            ok:false, 
            error:{
                message:"Error in [operation_application.applyStyles]: registry must provide getGrid(tableId)"
            } 
        };
    };

    // Get grid
    let grid;
    try {
        grid = utils.unwrapSync(registry.getGrid(tableId));
       
    } catch (err) {
        return {
        ok: false,
        error: { message: `Error in [operation_application.applyStyles]: ${err?.message ?? "Error getting grid from registry."}` },
        };
    }

    // validate grid (minimal structural check)
    const gridEl = (typeof grid?.getElement === "function" ? grid.getElement() : null) ?? grid?.element;

    // validate grid
    // We do a minimal structural check instead of instanceof because Tabulator class may not be directly accessible here.
    if (!grid || (typeof grid.getRows !== "function" && typeof grid.getRow !== "function") || !gridEl) {
        return {
            ok: false,
            error: {
                message: "Error in [operation_application.applyStyles]: grid must be a valid Tabulator instance.",
            },
        };
    }; 


    // Get styles from op log
    // Compute styles from op log: expected output: [rowStyles, cellStyles]
    let styles;
    try {
        styles = utils.unwrapSync(opComputation.computeStyles(operationBuffer, tableId));
    } catch (err) {
        return {
            ok: false,
            error: { message: `Error caught in [operation_application.applyStyles]: ${err?.message ?? "Error computing styles."}` },
        };
    }

    // check styles.
    if (!styles || !Array.isArray(styles) || styles.length !== 2) {
        return {
            ok: false,
            error: { message: "Error in [operation_application.applyStyles]: computeStyles did not return [rowStyles, cellStyles]." },
        };
    }

    // decouple to get both styles from styles.
    const [rowStyles, cellStyles] = styles;

    const normalizeTabulatorStyleClass = (className) => {
        if (typeof className !== "string") return className;
        return className.trim() === "selected" ? "tabulator-selected" : className;
    };

    // Build a stable lookup from rendered rows to avoid Tabulator warnings when querying missing row keys.
    const rowLookup = new Map();
    try {
        const visibleRows = Array.isArray(grid.getRows?.("active"))
            ? grid.getRows("active")
            : (Array.isArray(grid.getRows?.()) ? grid.getRows() : []);

        for (const row of visibleRows) {
            const idx = row?.getIndex?.();
            if (idx != null) rowLookup.set(String(idx), row);
        }
    } catch (_) {}

    const resolveRow = (rowKey) => {
        if (rowKey == null) return null;
        return rowLookup.get(String(rowKey)) ?? null;
    };

    // Apply row styles
    for (const [rowKey, className] of Object.entries(rowStyles ?? {})) {
        if (!className) continue;
        const normalizedClassName = normalizeTabulatorStyleClass(className);

        try {
            const row = resolveRow(rowKey);
            const el = row?.getElement?.();
            if (el) el.classList.add(normalizedClassName);
        } catch (_) {
            // if row not found (filtered out, paged out, etc.), skip silently
        }; 
    }

    // Apply cell styles
    for (const [rowKey, colMap] of Object.entries(cellStyles ?? {})) {
        if (!colMap || typeof colMap !== "object") continue;

        const row = resolveRow(rowKey);
        if (!row) continue;

        for (const [colKey, className] of Object.entries(colMap)) {
            if (!className) continue;
            const normalizedClassName = normalizeTabulatorStyleClass(className);

            try {
                const cell = row.getCell?.(colKey);
                const el = cell?.getElement?.();
                if (el) el.classList.add(normalizedClassName);
            } catch (_) {
                // best-effort: skip if cell is not available
            }
        }
    }

    // Let the caller decide what to do with the grid
    return { ok: true, data: grid };
}


/**
 * Function to apply the loading operation (will be used for the crtl+Z crtl+V) if a loading operation is inside the popped group on Z or in the pushed group on Y and so forth.
 * Table should be loaded and rendered into a grid inside containerId.
 * @param {Array[object]} operationBuffer array with all of the operations logged.
 * @param {string} tableId id of the table that we are going to query actually.
 * @param {String} tablesInformation object result from the reading of tables_info.js
 * @param {String} tableClasses object with the classes of the table
 * @param {object} registry object that contains functions with access to the 'grids' 
 * page local variable that contains the grids of the local page.
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard format for the return.
 */
export async function applyLoadings(operationBuffer, tableId, tablesInformation, registry) {
    // Validate operationBuffer
    if (!Array.isArray(operationBuffer)) {
        return { ok: false, error: { message: "Error in [applyLoadings]: operationBuffer should be an array of operations." } };
    }

    // Validate tableId
    if (typeof tableId !== "string" || tableId.trim().length === 0) {
        return { ok: false, error: { message: "Error in [applyLoadings]: tableId must be a non-empty string." } };
    }
    // trim tableId
    tableId = tableId.trim();

    // Validate tablesInformation
    if (!isObject(tablesInformation)) {
        return { ok: false, error: { message: "Error in [applyLoadings]: tablesInformation must be an object." } 
        };
    };

    // validate tables inside object
    if (!isObject(tablesInformation.tables)){
        return { ok: false, error: { message: "Error in [applyLoadings]: tablesInformation.tables must be an object." }
        };
    };
    
    // Compute last load operation
    let loadOperation;
    try {
        loadOperation = utils.unwrapSync(opComputation.computeLoadings(operationBuffer, tableId));
    } catch (err) {
        return {
            ok: false,
            error: { message: `Error caught in [applyLoadings]: ${err?.message ?? "Unknown Error."}` },
        };
    }

    // No load op to apply (your computeLoadings returns {})
    if (!loadOperation || typeof loadOperation !== "object" || Object.keys(loadOperation).length === 0) {
        return { ok: true };
    }

    // get the 'from' and the 'payload' from the operation
    const from = normalizeText(loadOperation.from);
    const payload = loadOperation.payload;

    // check if from is a valid source
    if (!isValidSource(from)) {
        return { ok: false, error: { message: `Error in [applyLoadings]: invalid source "${loadOperation.from}".` } };
    }

    // check if payload is a valid source
    if (!payload || typeof payload !== "object") {
        return { ok: false, error: { message: "Error in [applyLoadings]: load operation payload must be an object." } };
    }

    // Helper: ensure container exists
    const getContainer = (containerId) => {
        if (typeof containerId !== "string" || containerId.trim().length === 0) return null;
        const el = document.getElementById(containerId.trim());
        return el instanceof HTMLElement ? el : null;
    };

    // Helper: apply optional view reorder
    const maybeReorderForView = async (table, databaseTableName) => {
        const dbName = typeof databaseTableName === "string" ? databaseTableName.trim() : "";
        if (dbName.length === 0) return table;

        const view = tablesInformation.tables?.[dbName]?.view;
        if (!view) return table;

        return await utils.unwrap(aq_pipelines.reorderTableColumns(table, view));
    };

    try {
        // DATABASE LOADING
        if (from === "database") {
            // get the containerId and databaseTableName from the payload
            let containerId = payload.containerId;
            let databaseTableName = payload.databaseTableName;

            // check the type of databaseTableName
            if (typeof databaseTableName !== "string") {
                return { ok: false, error: { message: "Error in [applyLoadings]: databaseTableName must be a string." } };
            };

            if (typeof containerId !== 'string'){
                return { ok: false, error: { message: "Error in [applyLoadings]: containerId must be a non-empty string." } };
            };

            // trim both string names
            containerId = containerId.trim();
            databaseTableName = databaseTableName.trim();

            // check their lengths
            if (databaseTableName.length === 0){
                return { ok: false, error: { message: "Error in [applyLoadings]: databaseTableName must be a non-empty string." } };
            };

            if (containerId.length === 0){
                return { ok: false, error: { message: "Error in [applyLoadings]: containerId must be a non-empty string." } };
            };

            // get the container and check it with the helper
            const container = getContainer(containerId);
            if (!container) {
                return { ok: false, error: { message: `Error in [applyLoadings]: containerId "${containerId}" not found in DOM.` } };
            }

            // define the table
            let table;

            try{
                // get the table from the database reading
                table = await utils.unwrap(utils.readDatabaseTableFromName(databaseTableName.trim()));
                // re-order the columns of the table with the helper
                table = await maybeReorderForView(table, databaseTableName);

                // generate the grid, render it and save it in the registry
                utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerId, tableId, tableData, registry));

            }catch(err){
                return {
                    ok: false,
                    error: {
                        message: `Error caught in [applyLoadings]: ${err?.message?? "Unknown error"}`
                    }
                };
            }; 
        
            return { ok: true };
        }

        // ---- FILE LOAD ----
        if (from === "file") {
            // get all the different attributes from the payload
            const { filepath, containerId, databaseTableName, fileExtension } = payload;

            // check filepath
            if (!filepath || typeof filepath !== "string" || filepath.trim().length === 0) {
                return { ok: false, error: { message: "Error in [applyLoadings]: filepath must be a non-empty string." } };
            }
            // check databaseTableName
            if (!databaseTableName || typeof databaseTableName !== "string" || databaseTableName.trim().length === 0) {
                return { ok: false, error: { message: "Error in [applyLoadings]: databaseTableName must be a non-empty string." } };
            }

            // get the container and check it with the helper
            const container = getContainer(containerId);
            if (!container) {
                return { ok: false, error: { message: `Error in [applyLoadings]: containerId "${containerId}" not found in DOM.` } };
            }

            // check if the fileExtension is valid
            if (!isValidExtension(fileExtension)) {
                return {
                    ok: false,
                    error: { message: `Error in [applyLoadings]: unsupported fileExtension "${fileExtension}".` },
                };
            }

            // normalize the extension for the loading seletion
            const ext = normalizeExtension(fileExtension);

            // declare the table variable
            let table;

            try{
                // check the extension type and load the table
                if (ext === "csv") {
                    table = await utils.unwrap(window.api.readCSV(filepath.trim()));
                } else if (ext === "xlsx" || ext === "excel") {
                    table = await utils.unwrap(window.api.readExcel(filepath.trim()));
                } else {
                    return { ok: false, error: { message: `Error in [applyLoadings]: unsupported fileExtension "${fileExtension}".` } };
                }

                // reorder the table for the view
                table = await maybeReorderForView(table, databaseTableName);

                // generate the grid, render it and save it in the registry
                utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerId, tableId, tableData, registry));

            }catch(err){
                return {
                    ok: false,
                    error: {
                        message: `Error caught in [applyLoadings]: ${err?.message?? "Error somewhere in the table loading and grid rendering process"}`
                    }
                };
            }; 
            
            return { ok: true };
        }

        // should be unreachable due to isValidSource check
        return { ok: false, error: { message: `Error in [applyLoadings]: unsupported source "${from}".` } };

    } catch (err) {
        return {
            ok: false,
            error: { message: `Error caught in [applyLoadings]: ${err?.message ?? "Error somewhere in the applyLoadings process."}` },
        };
    }
};




/**
 * All operations combined over a table with a specific tableId. 
 * Function to apply all of the mutable + filter operations in one function (mutable operations + column filter + column view). 
 * @param {string} tableId id of the table we are going to apply changes to (used to manage the filtering process). 
 * @param {aq.Table} initTable aq.Table that we want to apply the changes to.
 * @param {object} tablesStates Object that carries the state of the tables in the frame + operation. 
 * @returns {{ ok: boolean, data?: aq.Table, error?: { message: string } }} arquero table with all of the mutable + filtering operations and modifies the tableStates variable.
 */
export function applyMutationFilterColumnViewOperations(tableId, initTable, tablesStates){

    // validate tablesStates
    if (!isObject(tablesStates)){ 
        return {
            ok: false,
            error: {
                message: `Error in [applyMutationFilterColumnViewOperations]: tablesStates must be an object`
            }
        };
    };

    // get the operation buffer from the tablesStates object
    const operationBuffer = tablesStates.op;

    // check the operationBuffer
    if (!(Array.isArray(operationBuffer))){
        return {
            ok: false,
            error: {
                message: `Error in [applyMutationFilterColumnViewOperations]: operationBuffer must be an array.`
            }
        }; 
    };
    
    // Validate tableId
    if (!tableId || typeof tableId !== "string") {
        return {
            ok: false,
            error: {
            message:
                "Error in [applyMutationFilterColumnViewOperations]: tableId must be a string.",
            },
        };
    }

    tableId = tableId.trim();

    if (tableId.length === 0){
        return {
            ok: false,
            error: {
            message:
                "Error in [applyMutationFilterColumnViewOperations]: tableId must be a non-empty string.",
            },
        };        
    }

    // validate initTable
    if (!initTable || typeof initTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [applyMutationFilterColumnViewOperations]: initTable should be an arquero table.`}};

    try{
        // get the table applying mutable ops, filter ops and view ops.
        // calculate mutations
        const mutatedTable = utils.unwrapSync(applyTableMutations(operationBuffer, tableId, initTable));
        // check table return
        if (!mutatedTable || typeof mutatedTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [applyMutationFilterColumnViewOperations]: mutatedTable should be an arquero table.`}};

        // update the table on tableStates
        utils.unwrapSync(updateMutatedTableOnTablesStates(tableId, tablesStates, mutatedTable));
        
        // calculated filtering
        const filteredTable = utils.unwrapSync(applyFilters(operationBuffer, tableId, mutatedTable)); 
        // check filter return
        if (!filteredTable || typeof filteredTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [applyMutationFilterColumnViewOperations]: filteredTable should be an arquero table.`}};
        
        // calculate column views from the filtered table
        const viewedTable = utils.unwrapSync(applyColumnViews(operationBuffer, tableId, filteredTable));
        // check column views return
        if (!viewedTable || typeof viewedTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [applyMutationFilterColumnViewOperations]: viewedTable should be an arquero table.`}};

        // return the table after every mutation
        return {ok:true, data:viewedTable};

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [applyMutationFilterColumnViewOperations]: ${err?.message?? 'Error somwehere in the mutation or filter application.'}`}}
    };
}; 


/**
 * Function to apply filter operations and column views to the table that is already initially mutated.
 * Function to apply all of the filter operations in one function (column filter + column view). 
 * Filtering the columns using arquero can be an option.
 * 
 * @param {object[]} operationBuffer array with all of the operations logged.
 * @param {string} tableId id of the table that we want to get the operations from.
 * @param {aq.Table} table mutated table that we want to apply the filters and column views to.
 * @returns {{ ok: boolean, data?: aq.Table, error?: { message: string } }}
 */
export function applyFilterOperations(operationBuffer, tableId, table, includeColumnViews = false){
    // Validate operationBuffer
    if (!Array.isArray(operationBuffer)) { 
        return { 
            ok: false, 
            error: { message: "Error in [applyFilterOperations]: operationBuffer should be an array of operations."}
        };
    };

    // Validate tableId
    if (!tableId || typeof tableId !== "string") {
        return {
            ok: false,
            error: {
                message: "Error in [applyFilterOperations]: tableId must be a non-empty string."}
        };
    };

    // trim the tableId variable
    tableId = tableId.trim();

    if (tableId.length === 0) {
        return {
            ok: false,
            error: {
                message: "Error in [applyFilterOperations]: tableId must be a non-empty string"
            }
        }; 
    };

    // validate initTable
    if (!table || typeof table.columnNames !== 'function') {
        return {
            ok: false, 
            error: {
                message: `Error in [applyFilterOperations]: table should be an arquero table.`}
        };
    }; 

    // guard applyColumnViews (default to false), columnView applied from the grid.
    includeColumnViews = typeof includeColumnViews === 'boolean' ? includeColumnViews : false; 

    try{
        // get the table applying mutable ops, filter ops and view ops.
        const filteredTable = utils.unwrapSync(applyFilters(operationBuffer, tableId, table)); 
        // check filter return
        if (!filteredTable || typeof filteredTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [applyFilterOperations]: filteredTable should be an arquero table.`}};
        // calculate column views
        if (includeColumnViews){
            const viewedTable = utils.unwrapSync(applyColumnViews(operationBuffer, tableId, filteredTable));
            // check column views return
            if (!viewedTable || typeof viewedTable.columnNames !== 'function') return {ok: false, error: {message: `Error in [applyFilterOperations]: viewedTable should be an arquero table.`}};
            // returned the viewed table
            return {ok: true, data: viewedTable}; 
        }; 
        // return the filtered table.
        return {ok:true, data:filteredTable};

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [applyFilterOperations]: ${err?.message?? 'Error somewhere in the filtering and column view process.'}`
            }
        };
    };
};


/**
 * Function to apply the text content operations to an element with a specific id. 
 * Function summons the computeTextContent function from the operation computation module to get the last available value.
 * Function gets the element from the DOM using the elementId and the sets the .textContent to the value returned from the computeTextContent function.    
 * 
 * @param {Array[object]} operationBuffer array with all of the operations logged.
 * @param {string} elementId id of the element that we are going to update.
 * @returns {{ ok: true } || {ok: false, error?: { message: String } }}
 * 
 */
export function applyTextContentOperations(operationBuffer, elementId){
    // helper for the failure 
    const fail = (msg) => ({ok: false, error: {message: `Error in [applyTextContentOperations]: ${msg?? 'Unknown error.'}`}});

    // check the operation buffer
    if (!Array.isArray(operationBuffer)) return fail(`operationBuffer should be an array of operations.`);
    
    // check for elementId
    if (!elementId || typeof elementId !== "string") return fail(`elementId must be a non-empty string.`);
    // trim for safety
    elementId = elementId.trim();
    // check the length
    if (elementId.length === 0)  return fail(`elementId must be a non-empty string.`);

    // get the element by the id and that it is a valid HTMLElement 
    const element = document.getElementById(elementId);
    
    // check it out 
    if (!element || !(element instanceof HTMLElement)) return fail(`No DOM element found with id "${elementId}".`);

    let lastValue;
    try{
        // get the last value operation for that elementId
        lastValue = utils.unwrapSync(opComputation.computeTextContent(operationBuffer, elementId));
        // check if lastValue is a valid primitive for textContent
        if (lastValue != null && typeof lastValue !== "string" && typeof lastValue !== "number" && typeof lastValue !== "boolean") return fail(`Computed value for elementId "${elementId}" must be a string, number or boolean.`);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [applyTextContentOperations]: ${err?.message ?? 'Error getting the last value operation.'}`
            }
        }
    }

    // set the textContent on the element
    try{
        // check if it is an input
        if (element instanceof HTMLInputElement) element.value = lastValue == null ? '' : String(lastValue);
        else element.textContent = lastValue == null ? '' : String(lastValue);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [applyTextContentOperations]: ${err?.message ?? 'Error setting textContent on the element.'}`
            }
        }
    }

    return {ok: true}

};


/**
 * Function to apply the corresponding classes to an element based on the logged operations in the operation buffer.
 * Function summons the computeClassNames function from the operation computation module to get the last available classNames.
 * Function gets the element from the DOM using the elementId and sets the .className to the value returned from the computeClassNames function.    
 * 
 * 
 * @param {object[]} operationBuffer Array that contains all the operations.
 * @param {string} elementId Id of the element that we want to apply the classes to.
 * @returns {{ ok: true } || {ok: false, error?: { message: String } }} 
 */
export function applyClassOperations(operationBuffer, elementId){
    // helper for the failure\
    const fail = (msg) => ({ok: false, error: {message: `Error in [applyClassOperations]: ${msg?? 'Unknown error.'}`}});

    // check the operation buffer
    if (!Array.isArray(operationBuffer)) return fail(`operationBuffer should be an array of operations.`);

    // check for elementId
    if (!elementId || typeof elementId !== "string") return fail(`elementId must be a non-empty string.`); 
    // trim for safety
    elementId = elementId.trim();
    // check the length 
    if (elementId.length === 0) return fail(`elementId must be a non-empty string.`);

    // get the element by the id and that it is a valid HTMLElement
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) return fail(`No DOM element found with id "${elementId}".`);

    // keep current classes as iterable array.
    const elementClasses = Array.from(element.classList ?? []);

    // include only operation-managed classes for this specific element.
    const elementClassesFromOps = operationBuffer
        .filter(op => (
            isObject(op) &&
            isNonEmptyString(op.kind) &&
            allClassOperationTypes.has(op.kind) &&
            op.elementId === elementId
        ))
        .map(op => op.payload?.className)
        .filter(cls => isNonEmptyString(cls))
        .map(cls => cls.trim());

    // get the array with all the classNames assigned to the element from the operations in the operation buffer.
    let classNames;
    try{
        classNames = utils.unwrapSync(opComputation.computeClassNames(operationBuffer, elementId, elementClasses, elementClassesFromOps));
        // check if classNames is an array of strings
        if (!Array.isArray(classNames)) return fail(`Computed styles for elementId "${elementId}" should be an array of class names.`);

        // no active classes for this element: clear previous classes to keep replay deterministic.
        if (classNames.length === 0) {
            element.className = '';
            return {ok: true};
        }

        // join all the classes into a single string to be applied to the element.
        let joinedClasses = classNames.join(' ').trim();

        // check the length of th joined classes string
        if (joinedClasses.length === 0) return {ok: true};

        // apply the styles to the element using the className property.
        element.className = joinedClasses;

        return {ok: true};

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [applyClassOperations]: ${err?.message ?? 'Error computing or applying classes to the element.'}`
            }
        }

    }   
};
