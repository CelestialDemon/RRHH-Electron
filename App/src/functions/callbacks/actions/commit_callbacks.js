/**
 * Script for commit operations.
 * 
 * By commit we mean making a modification from one element to another. 
 * Generally for icons or elements that by clicking them, an operation will be setted.
 * 
 */


import { unwrap, unwrapSync, getTableNameFromColumns, filterOperationBuffer } from '../../utils.js';
import { updateTableOnTablesStates } from '../../operations/application/operation_application.js';
import { getQueryParamsByTableId, getQueryParamFromOperation } from '../../operations/query/query_from_ops.js';
import { purgeOpsByKind, getOpsByKindTableId, removeOpFromBuffer, getCommitableOperations, collectBaseTableIdsFromOps, isCommitableOperation } from '../../utilities/operation_utilities.js';
import { hasNotRepeatedValuesBetweenArrays, isSubsetOf } from "../../utilities/data_structure_utilities.js";
import { checkRecordExistsByColumns, insertRow} from "../../arquero_pipelines.js";
import { makeInsertRowOp } from "../../operations/generation/mutable_ops.js";
import { applyTableMutations } from '../../operations/application/operation_application.js';


import {
  makeSetCellValueOp
} from '../../operations/generation/mutable_ops.js';
import { isObject, isNumeric, isString, isNonEmptyString, isBoolean, resolveElementSpecificOptions } from '../../utilities/type_utilities.js';
import { reRenderBaseTablesFromOps } from '../../utilities/history_utilities.js';
import { reRenderTable } from './render_callbacks.js';
import { allMutableOperationTypes } from '../../operations/generation/all_operation_types.js';


/**
 * Helper arrow function to normalize for compare values 
 * This is because Tabulator allows for String, Number and more types of values, not only string as the DOM.
 * @param {*} v parameter to normalize for compare 
*/
const normalizeForCompare = (v) => (typeof v === "string" ? v.trim() : v);


/**
 * Function to normalize and compare values a and a.
 * @param {*} a first element to compare
 * @param {*} b second element to compare
 * @returns {boolean} if a and b normalized are the same or not.
 */
const valuesEqual = (a, b) => {
  const A = normalizeForCompare(a);
  const B = normalizeForCompare(b);
  return A === B;
};


/**
 * Commit button callback.
 * Links the selected row(s) from the mod table to a selected row
 * in one of the master tables by copying the value of `columnNameToFusion`.
 * 
 * Used for linking tables 1v2. 
 *
 * Tabulator version (applyFunctionalities compatible):
 * - Reads selected rows from Tabulator grids via registry
 * - Applies change via operation log + tablesStates update + grid cell update
 * - callback(e, ...args)
 * @param {MouseEvent} e mouse click event.
 * @param {string} sourceTableTopId id of the main top table.
 * @param {string} sourceTableBottomId id of the main bottom table.
 * @param {string} targetTableId id of the mod table.
 * @param {string} targetBaseTableId id of the base table that we target (can be the mod table itself or the base if it is a view).
 * @param {string} targetColumn column that we will fuse between the tables.
 * @param {object} tablesStates object with the info from the table and the operations.
 * @param {object} registry object that contains functions with access to the 'grids' (must provide getGrid(tableId)).
 * @param {boolean} [showChangeDialogs=true] if true, uses window.api.showErrorDialog for user-facing validation errors.
 * @returns {{ok: true} || {ok: false, error: {message: string}}}
 */
export async function onCommitButtonClick1v2(
    e, 
    sourceTableTopId, 
    sourceTableBottomId, 
    targetTableId, 
    targetBaseTableId, 
    targetColumn, 
    tablesStates, 
    registry, 
    showChangeDialogs=true
) {

    // stop propagation
    e?.preventDefault?.();
    e?.stopPropagation?.();

    // helper for standard response
    const fail = (msg) => ({
        ok: false,
        error: { message: `Error in [onCommitButtonClick1v2]: ${msg ?? "Unknown error"}` },
    });

    // helper to show a dialog if available/desired, and still return ok:false
    const failWithDialog = async (title, msg) => {
        if (showChangeDialogs && window?.api?.showErrorDialog) {
            try {
                await unwrap(window.api.showErrorDialog(msg, "", title));
            } catch (_) {
            // best-effort: dialog failing should not break logic
            }
        }
        return fail(msg);
    };


    // check the variables
    if (!isString(sourceTableTopId)) return fail("sourceTableTopId must be a string");
    if (!isString(sourceTableBottomId)) return fail("sourceTableBottomId must be a string");
    if (!isString(targetTableId)) return fail("targetTableId must be a string");
    if (!isString(targetBaseTableId)) return fail("targetBaseTableId must be a string");
    if (!isString(targetColumn)) return fail("targetColumn must be a string");

    if (!isObject(tablesStates)) return fail("tablesStates must be an object");
    if (!(`op` in tablesStates) || typeof tablesStates.getOpCounter !== "function") return fail("tablesStates does not have the standard structure/functions."); 

    if (!isObject(registry)) return fail("registry must be an object");

    // trim strings for safety
    sourceTableTopId = sourceTableTopId.trim();
    sourceTableBottomId = sourceTableBottomId.trim();
    targetTableId = targetTableId.trim();
    targetBaseTableId = targetBaseTableId.trim();
    targetColumn = targetColumn.trim();

    // check non-empty strings
    if (sourceTableBottomId.length === 0) return fail("sourceTableBottomId cannot be empty");
    if (sourceTableTopId.length === 0) return fail("sourceTableTopId cannot be empty");
    if (targetTableId.length === 0) return fail("targetTableId cannot be empty");
    if (targetBaseTableId.length === 0) return fail("targetBaseTableId cannot be empty");
    if (targetColumn.length === 0) return fail("targetColumn cannot be empty");
    
    // normalize column
    const targetCol = targetColumn.trim();

    // --- get grids from registry ---
    let targetGrid, topGrid, bottomGrid;
    try { 
        // get target grid 
        targetGrid = unwrapSync(registry.getGrid(targetTableId)); 
    } catch (err) { 
        return fail(`cannot get target grid "${targetTableId}" from registry: ${err?.message ?? "unknown error"}`); 
    }; 
    
    try {
        // get the top grid 
        topGrid = unwrapSync(registry.getGrid(sourceTableTopId))    ; 
    } catch (err) { 
        return fail(`cannot get top grid "${sourceTableTopId}" from registry: ${err?.message ?? "unknown error"}`); 
    }; 

    try { 
        // get the bottom grid
        bottomGrid = unwrapSync(registry.getGrid(sourceTableBottomId)); 
    } catch (err) { 
        return fail(`cannot get bottom grid "${sourceTableBottomId}" from registry: ${err?.message ?? "unknown error"}`); 
    }; 

    // console.log("Grids obtained from registry:", { targetGrid, topGrid, bottomGrid });

    // check they all are valid grids
    if (!targetGrid?.getSelectedRows || !topGrid?.getSelectedRows || !bottomGrid?.getSelectedRows) {
        return fail("one or more grids do not look like Tabulator instances (missing getSelectedRows)");
    }

    // get the rows that are selected.
    const modRows = Array.isArray(targetGrid.getSelectedRows?.()) ? targetGrid.getSelectedRows() : [];
    const mainRowsTop = Array.isArray(topGrid.getSelectedRows?.()) ? topGrid.getSelectedRows() : [];
    const mainRowsBottom = Array.isArray(bottomGrid.getSelectedRows?.()) ? bottomGrid.getSelectedRows() : [];

    // group id for all cell-change ops
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

    // validations (only 1 row can be selected in 1 of the master views, to many of the target's)
    if (modRows.length === 0) {
        return await failWithDialog(
            "Error linking the Master value.",
            "No rows selected in the modification table."
        );
    }

    if (mainRowsTop.length > 1 || mainRowsBottom.length > 1) {
        return await failWithDialog(
            "Error linking the Master value.",
            "Only one row of the master table can be selected."
        );
    }

    if (mainRowsTop.length === 1 && mainRowsBottom.length === 1) {
        return await failWithDialog(
            "Error linking the Master value.",
            "Only one of the master table views can be selected."
        );
    }

    if (mainRowsTop.length === 0 && mainRowsBottom.length === 0) {
        return await failWithDialog(
            "Error linking the Master value.",
            "You must select a row in the master table to link to."
        );
    }

    // read master value from the selected master row
    // get the row
    const masterRow = mainRowsTop.length === 1 ? mainRowsTop[0] : mainRowsBottom[0];
    // get the data from the row
    const masterData = masterRow?.getData?.() ?? {};
    
    if (!masterData || typeof masterData !== "object") {
        return await failWithDialog(
            "Error linking the Master value.",
            "Could not read master row data."
        );
    }

    if (!(targetCol in masterData)) {
        return await failWithDialog(
            "Error linking the Master value.",
            `Column "${targetCol}" was not found in the master row.`
        );
    }

    // get the master value raw.
    const masterValueRaw = masterData[targetCol];

    // check masterValueRaw
    if (masterValueRaw === undefined || masterValueRaw === null){
        return await failWithDialog(
            "Error linking the Master value.",
            `Cannot link and undefined or null value.`
        );
    };

    // apply the value to all selected mod rows
    for (const modRow of modRows) {
        // safety: get row data
        const rowData = modRow?.getData?.() ?? {};
        // check the raw data
        if (!rowData || typeof rowData !== "object") continue;

        // get old and new values
        const oldValueRaw = rowData[targetCol];
        const newValueRaw = masterValueRaw;

        if (valuesEqual(oldValueRaw, newValueRaw)) continue;

        // rowKey from Tabulator index (you configured index: "_id")
        const rowKey = modRow.getIndex?.();
        // check the rowKey
        if (rowKey == null) continue;

        // snapshot column-value pairs before modification (your old getColumnValueObjectFromTr)
        const objectColumnsValues = { ...rowData };

        // get the opId
        const opId = tablesStates.getOpCounter();
        // check it is numeric 
        if (!isNumeric(opId)) return fail(`opId must be a valid numeric value.`);

        // generate operation
        const op = makeSetCellValueOp(
            groupId,
            opId,
            targetBaseTableId,
            rowKey,
            targetCol,
            oldValueRaw,
            newValueRaw,
            objectColumnsValues
        );

        // check op
        if (!op) {
            // don’t abort the whole batch, just skip this row
            continue;
        }

        // push op and update state
        tablesStates.op.push(op);
        // console.log("Operation pushed to tablesStates:", op);

        try {
            // unwrapSync throws on ok:false
            unwrapSync(updateTableOnTablesStates(targetBaseTableId, tablesStates));
        } catch (err) {
            // rollback last op so history/state stays truthful
            tablesStates.op.pop();

            // revert UI (best-effort)
            try {
                const cell = modRow.getCell?.(targetCol);
                cell?.setValue?.(oldValueRaw);
            } catch (_) {}

            return fail(`Error updating tablesStates table "${targetBaseTableId}": ${err?.message ?? "unknown error"}`);
        }
        
        // update UI after state success
        try {
            const cell = modRow.getCell?.(targetCol);
            // setValue accepts raw; keep raw string so it matches your logs/undo nicely
            cell?.setValue?.(newValueRaw);
        } catch (_) {
            // best-effort UI update; state already updated
        }
    }

    return { ok: true };
}; 


/**
 * Commit button callback.
 * Links the selected row(s) from the mod table to a selected row
 * in one of the master tables by copying the value of `columnNameToFusion`.
 * 
 * Used for linking tables 1v1. 
 *
 * Tabulator version (applyFunctionalities compatible):
 * - Reads selected rows from Tabulator grids via registry
 * - Applies change via operation log + tablesStates update + grid cell update
 * - callback(e, ...args)
 * @param {MouseEvent} e mouse click event
 * @param {string} sourceTableId id of the main table.
 * @param {string} targetTableId id of the mod table.
 * @param {string} targetBaseTableId id of the base table that we target (can be the mod table itself or the base if it is a view).
 * @param {string} targetColumn column that we will fuse between the tables.
 * @param {object} tablesStates object with the info from the table and the operations.
 * @param {object} registry object that contains functions with access to the 'grids' (must provide getGrid(tableId)).
 * @param {boolean} [showChangeDialogs=true] if true, uses window.api.showErrorDialog for user-facing validation errors.
 * @returns {{ok: true} || {ok: false, error: {message: string}}}
 */
export async function onCommitButtonClick1v1(
    e,
    sourceTableId, 
    targetTableId, 
    targetBaseTableId, 
    targetColumn, 
    tablesStates,
    registry, 
    showChangeDialogs=true
) {

    // stop propagation
    e?.preventDefault?.();
    e?.stopPropagation?.();

    // helper for standard response
    const fail = (msg) => ({
        ok: false,
        error: { message: `Error in [onCommitButtonClick1v1]: ${msg ?? "Unknown error"}` },
    });

    // helper to show a dialog if available/desired, and still return ok:false
    const failWithDialog = async (title, msg) => {
        if (showChangeDialogs && window?.api?.showErrorDialog) {
            try {
                await unwrap(window.api.showErrorDialog(msg, "", title));
            } catch (_) {
            // best-effort: dialog failing should not break logic
            }
        }
        return fail(msg);
    };

    // check the variables
    if (!isString(sourceTableId)) return fail("sourceTableId must be a string");
    if (!isString(targetTableId)) return fail("targetTableId must be a string");
    if (!isString(targetBaseTableId)) return fail("targetBaseTableId must be a string");
    if (!isString(targetColumn)) return fail("targetColumn must be a string");

    if (!isObject(tablesStates)) return fail("tablesStates must be an object");
    if (!(`op` in tablesStates) || typeof tablesStates.getOpCounter !== "function") return fail("tablesStates does not have the standard structure/functions."); 

    if (!isObject(registry)) return fail("registry must be an object");

    // trim strings for safety
    sourceTableId = sourceTableId.trim();
    targetTableId = targetTableId.trim();
    targetBaseTableId = targetBaseTableId.trim();
    targetColumn = targetColumn.trim();

    // check non-empty strings
    if (sourceTableId.length === 0) return fail("sourceTableId cannot be empty");
    if (targetTableId.length === 0) return fail("targetTableId cannot be empty");
    if (targetBaseTableId.length === 0) return fail("targetBaseTableId cannot be empty");
    if (targetColumn.length === 0) return fail("targetColumn cannot be empty");
    
    // trim for safety
    const targetCol = targetColumn.trim();
    // check the length
    if (targetCol.length === 0) return fail("targetColumn cannot be empty");

    // get grids from registry
    let targetGrid, sourceGrid
    try { 
        // get target grid 
        targetGrid = unwrapSync(registry.getGrid(targetTableId)); 
    } catch (err) { 
        return fail(`cannot get target grid "${targetTableId}" from registry: ${err?.message ?? "unknown error"}`); 
    }; 
    
    try {
        // get the top grid 
        sourceGrid = unwrapSync(registry.getGrid(sourceTableId)); 
    } catch (err) { 
        return fail(`cannot get top grid "${sourceTableId}" from registry: ${err?.message ?? "unknown error"}`); 
    }; 

    // check they all are valid grids
    if (!targetGrid?.getSelectedRows || !sourceGrid?.getSelectedRows) {
        return fail("one or more grids do not look like Tabulator instances (missing getSelectedRows)");
    }

    // get the rows that are selected.
    const modRows = Array.isArray(targetGrid.getSelectedRows?.()) ? targetGrid.getSelectedRows() : [];
    const mainRows = Array.isArray(sourceGrid.getSelectedRows?.()) ? sourceGrid.getSelectedRows() : [];

    // group id for all cell-change ops
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

    // validations (only 1 row can be selected in 1 of the master views, to many of the target's)
    if (modRows.length === 0) {
        return await failWithDialog(
            "Error linking the Master value.",
            "No rows selected in the modification table."
        );
    }

    if (mainRows.length > 1) {
        return await failWithDialog(
            "Error linking the Master value.",
            "Only one row of the master table can be selected."
        );
    }

    if (mainRows.length === 0) {
        return await failWithDialog(
            "Error linking the Master value.",
            "You must select a row in the master table to link to."
        );
    }

    // read master value from the selected master row
    // get the row
    const masterRow = mainRows[0];
    // get the data from the row
    const masterData = masterRow?.getData?.() ?? {};
    
    if (!masterData || typeof masterData !== "object") {
        return await failWithDialog(
            "Error linking the Master value.",
            "Could not read master row data."
        );
    }

    // if the targetColumn is not in masterData
    if (!(targetCol in masterData)) {
        return await failWithDialog(
            "Error linking the Master value.",
            `Column "${targetCol}" was not found in the master row.`
        );
    }

    // get the master value raw.
    const masterValueRaw = masterData[targetCol];
    
    // check masterValueRaw
    if (masterValueRaw === undefined || masterValueRaw === null){
        return await failWithDialog(
            "Error linking the Master value.",
            `Cannot link and undefined or null value.`
        );
    };

    // apply the value to all selected mod rows
    for (const modRow of modRows) {
        // safety: get row data
        const rowData = modRow?.getData?.() ?? {};
        // check the raw data
        if (!rowData || typeof rowData !== "object") continue;

        // get old and new values
        const oldValueRaw = rowData[targetCol];
        const newValueRaw = masterValueRaw;


        // early return (skip) if no change
        if (valuesEqual(oldValueRaw, newValueRaw)) continue;

        // rowKey from Tabulator index (you configured index: "_id")
        const rowKey = modRow.getIndex?.();
        // check the rowKey
        if (rowKey == null) continue;

        // snapshot column-value pairs before modification (your old getColumnValueObjectFromTr)
        const objectColumnsValues = { ...rowData };

        // get the opId
        const opId = tablesStates.getOpCounter();
        // check if it is numeric 
        if (!isNumeric(opId)) return fail(`opId must be a valid numeric value.`);

        // generate operation
        const op = makeSetCellValueOp(
            groupId,
            opId,
            targetBaseTableId,
            rowKey,
            targetCol,
            oldValueRaw,
            newValueRaw,
            objectColumnsValues
        );

        // check op
        if (!op) {
            // don’t abort the whole batch, just skip this row
            continue;
        }

        // push op and update state
        tablesStates.op.push(op);

        try {
            // unwrapSync throws on ok:false
            unwrapSync(updateTableOnTablesStates(targetBaseTableId, tablesStates));
        } catch (err) {
            // rollback last op so history/state stays truthful
            tablesStates.op.pop();

            // revert UI (best-effort)
            try {
                const cell = modRow.getCell?.(targetCol);
                cell?.setValue?.(oldValueRaw);
            } catch (_) {}

            return fail(`Error updating tablesStates table "${targetBaseTableId}": ${err?.message ?? "unknown error"}`);
        }
        
        // update UI after state success
        try {
            const cell = modRow.getCell?.(targetCol);
            // setValue accepts raw; keep raw string so it matches your logs/undo nicely
            cell?.setValue?.(newValueRaw);
        } catch (_) {
            // best-effort UI update; state already updated
        }
    }

    return { ok: true };
}; 


/**
 * Resolve pending database changes before replacing the current page view.
 * Uses the same dialog semantics as the return arrow: Accept saves the
 * pending changes; Cancel discards their complete operation groups and lets
 * the caller continue with the requested transition.
 *
 * @param {Event} e Event that initiated the transition.
 * @param {Object} tablesStates State containing source tables and operations.
 * @param {Object} tablesInformation Metadata required when changes are saved.
 * @returns {Promise<{ok: true, data: {hadPendingChanges: boolean, committed: boolean, discarded: boolean}} |
 *     {ok: false, error: {message: string}}>} Resolution result.
 */
export async function resolvePendingChangesBeforeTransition(
    e,
    tablesStates,
    tablesInformation
) {
    const functionName = 'resolvePendingChangesBeforeTransition';
    const fail = (message) => ({
        ok: false,
        error: {message: `Error in [${functionName}]: ${message ?? 'Unknown error.'}`}
    });

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) {
        return fail('tablesStates.op must be an array.');
    }
    if (typeof tablesStates.getOpCounter !== 'function') {
        return fail('tablesStates.getOpCounter must be a function.');
    }
    let pendingOperations;
    try {
        pendingOperations = unwrapSync(getCommitableOperations(tablesStates.op));
    } catch (err) {
        return fail(`Could not read pending changes: ${err?.message ?? 'Unknown error.'}`);
    }

    if (pendingOperations.length === 0) {
        return {
            ok: true,
            data: {hadPendingChanges: false, committed: false, discarded: false}
        };
    }

    if (!isObject(tablesInformation) || !isObject(tablesInformation.tables)) {
        return fail('tablesInformation.tables must be an object.');
    }

    let confirmed;
    try {
        confirmed = await unwrap(window.api.showCommitValidationDialog());
    } catch (err) {
        return fail(`Could not resolve the save confirmation: ${err?.message ?? 'Unknown error.'}`);
    }

    if (confirmed) {
        try {
            await unwrap(commitAllPendingOps(
                pendingOperations,
                tablesStates,
                tablesInformation
            ));
        } catch (err) {
            return fail(`Could not commit pending changes: ${err?.message ?? 'Unknown error.'}`);
        }
        return {
            ok: true,
            data: {hadPendingChanges: true, committed: true, discarded: false}
        };
    }

    const pendingGroupIds = new Set();
    for (const operation of pendingOperations) {
        if (!isNonEmptyString(operation?.groupId)) {
            return fail('Every pending operation must have a non-empty groupId.');
        }
        pendingGroupIds.add(operation.groupId.trim());
    }

    const discardedOperations = tablesStates.op.filter(operation => (
        isNonEmptyString(operation?.groupId)
        && pendingGroupIds.has(operation.groupId.trim())
    ));
    const affectedTableIds = new Set(
        discardedOperations
            .filter(operation => (
                allMutableOperationTypes.has(operation?.kind)
                && isNonEmptyString(operation?.tableId)
            ))
            .map(operation => operation.tableId.trim())
    );
    const previousOperations = [...tablesStates.op];
    const previousTables = new Map(
        [...affectedTableIds].map(tableId => [tableId, tablesStates[tableId]])
    );

    try {
        tablesStates.op = tablesStates.op.filter(operation => !(
            isNonEmptyString(operation?.groupId)
            && pendingGroupIds.has(operation.groupId.trim())
        ));

        for (const tableId of affectedTableIds) {
            unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
        }
    } catch (err) {
        tablesStates.op = previousOperations;
        for (const [tableId, table] of previousTables) {
            tablesStates[tableId] = table;
        }
        return fail(`Could not discard pending changes: ${err?.message ?? 'Unknown error.'}`);
    }

    return {
        ok: true,
        data: {hadPendingChanges: true, committed: false, discarded: true}
    };
}


/**
 * Function to return to the main page.
 * 
 * Function does not need for input validation cause it is called by a binder.
 * 
 * @param {MouseEvent} e event from the click on the return button.
 * @param {Object} tablesStates object that contains the states of the tables, including the operation buffer (tablesStates.op) and the tables data (tablesStates[tableId]).
 * @param {Object} tablesInformation structural and relational information about the tables, views, keys, column-types, etc...
 * @param {Object} tableData object that contains the 'views' and the 'bases' with all the information of the tables, their relations, etc...
 * @param {object} registry object that contains basically all the functions with access to the 'grids' variable.
 * @param {string} targetHTMLPath string with the path of the target HTML (main page).
 * @param {Object} options object with table specific options and general options for other purposes.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {Object} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response object.
 */
export async function pageReturnCommitChangesDialog(e, tablesStates, tablesInformation, tableData, registry, targetHTMLPath, options = {}) {

    // check for the emptiness of targetHTMLPath
    if (!targetHTMLPath || typeof targetHTMLPath !== "string" || targetHTMLPath.trim().length === 0){
        return {
            ok: false, 
            error: {
                message: "Error in [pageReturnCommitChangesDialog]: targetHTMLPath is required and must be a non-empty string."
            }
        }; 
    };
    
    // trim it to make it safer
    targetHTMLPath = targetHTMLPath.trim();

    // guard the options 
    options = isObject(options) ? options : {};

    /**
     * Funtion to clean up the tablesStates and return to the main page (or the target HTML).
     * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response object.
     */
    function cleanupAndRedirect() {

        try{

        // refresh all grids, operations, tablesInformation, etc... 
        const baseTableIds = Object.keys(tableData.bases);

        // iterate over the base tables
        for (const baseTableId of baseTableIds){
            if (baseTableId in tablesStates){
                tablesStates[baseTableId] = undefined;
            }
        }

        // we reset the tablesStates.
        tablesStates.reset(); 

        // clear all the grids from registry.
        unwrapSync(registry.destroyAllGrids());

        // redirect to target location where HTML is located. 
        // console.log("direct would be performed");
        window.location.replace(targetHTMLPath); 

        return { ok: true }; 

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [cleanupAndRedirect]: ${err?.message ?? "Unknown error"}`
            }
        }
    }

    }; 

    // check if we have changes to commit
    let commitableOperations, mutableOperations, hasCommitOps; 
    try{
        // get the commitable operations to decide if the user needs a database-save confirmation.
        commitableOperations = unwrapSync(getCommitableOperations(tablesStates.op));
        // get all mutable operations so non-commitable companion updates can be finalized after confirmation too.
        mutableOperations = unwrapSync(filterOperationBuffer(tablesStates.op, allMutableOperationTypes, 'kind'));
        // check if there are database operations to commit.
        hasCommitOps = commitableOperations.length > 0;
    } catch (err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [returnCommitChangesDialog] while filtering mutable operations: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 

    try{
        // now we check tablesStates operations
        if (!hasCommitOps) {
            // change to the target HTML or something (I think this is done making the HTML element an href). 
            unwrapSync(cleanupAndRedirect());
            return { ok: true }
        }
        // show a dialog to the user asking if they want to commit the changes, otherwise they will be lost.
        const confirmed = await unwrap(window.api.showCommitValidationDialog());
        // if user asks to save the changes
        if (confirmed){
            // get the tableIds from the tablesStates.op.
            const tableIds = new Set(); 
            
            // iterate over all mutable operations so non-commitable table updates are finalized too.
            for (const op of mutableOperations){
                if (op.tableId && !tableIds.has(op.tableId)) tableIds.add(op.tableId);
            };

            // iterate over the tableIds that have pending mutable operations.
            for (const tableId of tableIds){
                // console.log("Uploading a table to the database with tableId: ", tableId); 
                await unwrap(commitPendingMutableOpsForTable(e, tableId, tablesStates, tablesInformation, options));
            }

            // clean up and redirect
            unwrapSync(cleanupAndRedirect());
        }
        // if user says no, we just clean up and redirect.
        else {
            // clean up and redirect
            unwrapSync(cleanupAndRedirect());
        }
        
        return { ok: true }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [returnCommitChangesDialog] while showing confirmation dialog: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 
}; 


/**
 * Function to be applied as a callback over an event to redirect to another HTML window.
 * Function will be called from binder, so no input validation is needed.
 * 
 * Function has to validate the targetHTMLPath and the event.
 * 
 * (This callback will be applied to the cards in the selection menus).
 * 
 * @param {MouseEvent} e Mouse event generated over the specific action we triggered. 
 * @param {String} targetHTMLPath Path to the new HTML that we should redirect to.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard sync response object.
 */
export function pageReturnWithoutCommitChanges(e, tablesStates, targetHTMLPath){
    
    // make a helper function for the fail response
    const fail = (msg) => ({ok: false, error: { message: `Error in [pageReturnWithoutCommitChanges]: ${msg ?? "Unknown error"}` }});

    // stop propagation
    e?.preventDefault?.();
    e?.stopPropagation?.();
    
    // check for the emptiness of targetHTMLPath
    if (!targetHTMLPath || typeof targetHTMLPath !== "string" || targetHTMLPath.trim().length === 0) return fail("targetHTMLPath is required and must be a non-empty string.");
    
    // trim it to make it safer
    targetHTMLPath = targetHTMLPath.trim();
    
    // validate the length
    if (targetHTMLPath.length === 0) return fail("targetHTMLPath must be a non-empty string after trimming."); 

    // clear the tablesStates
    tablesStates.reset();

    // redirect to target location where HTML is located. 
    try{
        // replace the location with the new one.
        window.location.replace(targetHTMLPath);
    }catch(err){
        return{
            ok: false, 
            error: {
                message: `Error caught in [pageReturnWithoutCommitChanges] while redirecting: ${err?.message ?? "Unknown error"}`
            }
        };
    ; }


    return {ok: true};

}


/**
 * Function to make a link between tables by clicking a button.
 * Function should read a series of fields from the source tables, and join them to make an insertion in the targetTable. 
 * 
 * Function's behavior is atomic:
 * |-> Function calculates the resulting table from the insertion operation.  
 * |-> Function validates the resulting table and if it is valid, it updates it in tablesStates.
 * |-> Function get's the SQL statement and params for that operation and commits it (if instantCommit is true) or leaves it in the buffer to be committed later by the user.
 * |-> If the commit is successful, the operation is removed from the buffer and the tablesStates init table is also updated to the new calculated table.
 * |-> Function get's the resulting table from the operation and updates the state and the UI with it.
 * 
 * @param {MouseEvent} e Mouse Event generated over the specific action we triggered.
 * @param {Object} sourceTablesInfo Object that contains the information of the source tables, including the tableId and an array with the columns that i should link per table.
 * @param {String} targetTableId Id of the target table where we want to insert the new linked row.
 * @param {Object} registry object that contains the functions to get the grids and other useful functions over it.
 * @param {Object} tablesInformation Object that contains the information of the tables, keys and so forth.
 * @param {Object} tablesStates Object that contains the states of the tables + the operation buffer.
 * @param {Object} tableData object that contains the 'views' and the 'bases' and the information of the tables, containers, etc...
 * @param {Object} options Configuration object that can contain the table-specific options like instantCommit, showChangeDialogs, and strictBehavior and also general ones.
 * @param {object} options[targetTableId] object with the options specific for the targetTableId, in case we want to configure some behavior specifically for that table. It can contain the same options as the general ones (instantCommit, showChangeDialogs, and strictBehavior), but they will only affect the targetTableId operations. If an option is defined both in the general options and in the targetTableId options, the targetTableId option will take precedence over the general one.
 * @param {boolean} options[targetTableId].instantCommit if true, the changes will be committed to the database immediately after being made, otherwise they will stay in the buffer until the user decides to commit them. Default is false.
 * @param {boolean} options[targetTableId].showChangeDialogs if true, the function will use window.api.showErrorDialog to show user-facing validation errors. Default is true.
 * @param {boolean} options[targetTableId].strictBehavior if true, the function will be more strict with the validations and will return errors instead of trying to fix them or continue with possible issues. Default is true. If false, the function will try to continue even if it finds some issues, and will try to fix them if possible, but it may lead to unexpected results if the input is not correct. Use with caution.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard sync response object.
 */
export async function onClickLinkButton(e, sourceTablesInfo, targetTableId, registry, tablesInformation, tablesStates, tableData, options = {}){
    // helper function for the fail response
    const fail = (msg) => ({ok: false, error: {message: `${msg?? 'Unknown error.'}`}});

    // stop propagation
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // get the target element 
    const target = e?.target;

    // guard the options just for safety
    options = isObject(options) ? options : {};

    // get the specific options for the targetTableId.
    let tableOptions = resolveElementSpecificOptions(options, targetTableId);

    // unwrap the config with default values
    let {
        instantCommit = false, 
        showChangeDialogs = true,
        strictBehavior = true, // if true, the function will be more strict with the validations and will return errors instead of trying to fix them or continue with possible issues. 
    } = tableOptions ?? {};

    // guard the predefined variables (instantCommit, showChangeDialogs, strictBehavior) to be booleans, otherwise, set them to default values.
    if (!isBoolean(instantCommit)) instantCommit = false;
    if (!isBoolean(showChangeDialogs)) showChangeDialogs = true;
    if (!isBoolean(strictBehavior)) strictBehavior = true;

    // validate targetTableId
    if (typeof targetTableId !== "string") return fail("targetTableId must be a string.");
    // trim for safety
    targetTableId = targetTableId.trim();
    // validate the length
    if (targetTableId.trim().length === 0) return fail("targetTableId must be a non-empty string.");
    
    // validate the sourceTablesInfo
    if (!isObject(sourceTablesInfo)) return fail("sourceTablesInfo must be an object.");

    // validate the registry
    if (!isObject(registry)) return fail(`registry must be a valid object`);
    if (typeof registry.getGrid !== "function") return fail("registry must provide getGrid(tableId).");

    // validate tables information
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be an object.`);
    if (!(`tables` in tablesInformation)) return fail(`tablesInformation must contain 'tables' as a key.`);

    // validate tablesStates
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);

    // check if targetTableId is in tablesStates
    if (!(targetTableId in tablesStates)) return fail(`targetTableId "${targetTableId}" not found in tablesStates.`);

    // validate the tableData 
    if (!isObject(tableData)) return fail(`tableData must be an object.`);
    if (!isObject(tableData.views) || !isObject(tableData.bases)) return fail(`tableData must contain 'views' and 'bases' as keys with objects as values.`);

    // lets get the targetTable 
    const targetTable = tablesStates[targetTableId]; 
    // check the targetTable 
    if (typeof targetTable.columnNames !== 'function') return fail(`tablesStates.${targetTableId} is not a valid arquero table`);

    // get the columns from the targetTable
    const targetTableColumnNames = targetTable.columnNames();
    // check that it is not empty
    if (targetTableColumnNames.length === 0) return fail(`tablesStates.${targetTableId} arquero table has no columns`);
 
    // get the database tableName 
    let targetDatabaseTableName = unwrapSync(getTableNameFromColumns(targetTableColumnNames, tablesInformation));
    // check if it is a valid string
    if (typeof targetDatabaseTableName !== "string") return fail(`Could not determine a valid database table name for targetTableId "${targetTableId}".`);
    // trim for safety
    targetDatabaseTableName = targetDatabaseTableName.trim();
    // check the length
    if (targetDatabaseTableName.length === 0) return fail(`Could not determine a valid database table name for targetTableId "${targetTableId}".`);
    

    // get the sourceTableId keys (tables that we will read the fields from to make the insertion in the targetTable).
    let sourceTableIds = Object.keys(sourceTablesInfo);
    // map and trim for safety
    sourceTableIds = sourceTableIds.map(id => typeof id === "string" ? id.trim() : String(id));

    // get the fields
    let sourceTableFields = Object.values(sourceTablesInfo);
    // map the fields for safety (should all be arrays)
    sourceTableFields = sourceTableFields.map(fields => !Array.isArray(fields) ? [fields] : fields);

    // check that the sourceKeys are in sourceTableIds
    for (const sourceTableId of sourceTableIds){
        if (!sourceTableId || typeof sourceTableId !== "string" || sourceTableId.trim().length === 0) return fail(`invalid sourceTableId "${sourceTableId}" in sourceTablesInfo keys.`);
        if (!(sourceTableId in tablesStates)) return fail(`sourceTableId "${sourceTableId}" not found in tablesStates.`);
    }; 

    // map the fields just in case
    sourceTableFields = sourceTableFields.map(fields => !Array.isArray(fields) ? [fields] : fields);

    // validate that we have source tables
    if (sourceTableIds.length === 0) return fail("there are no sourceTableIds for field selection in order to make the import.");

    // check that there are no repeated fields between the tableId
    try{
        unwrapSync(hasNotRepeatedValuesBetweenArrays(...sourceTableFields));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickLinkButton]: ${err?.message?? 'Error checking for repeated keys inside the sourceTablesInfo keys'}`
            }
        }
    }; 

    // get all the fields that we need in a single array
    let allInsertionFieldNames;
    try{
        // try to flat the fields from all the arrays into one
        allInsertionFieldNames = new Set(sourceTableFields.flat());
        // check the length
        if (allInsertionFieldNames.size === 0) return {ok: true};
    }catch(err){
        return {
            ok: false, 
            error: {
                message:`Error caught in [onClickLinkButton] while flattening the sourceTableFields into one only set: ${err?.message ?? "Unknown error"}`
            }
        }; 
    }; 


    // get the grids for each sourceTableId. (we map the sourceTableIds and get the grids from the registry + validation).
    // it will have the structure {id: grid} --> just like this.
    let sourceGrids = {};   
    // iterate the sourceTableIds and get the grids from the registry.
    try{
        
        for (const sourceTableId of sourceTableIds){
            // get the grid
            const grid = unwrapSync(registry.getGrid(sourceTableId));
            // check the grid
            if (!grid?.getSelectedRows) return fail(`grid for sourceTableId "${sourceTableId}" does not look like a Tabulator instance (missing getSelectedRows).`);
            // add the grid to the sourceGrids object with the id as key
            sourceGrids[sourceTableId] = grid;
        }

    

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickLinkButton] while getting the grids for the sourceTableIds: ${err?.message ?? "Unknown error"}`
            }
        }; 
    }; 
    

    // dictionary to store the values to insert, we will build it iterating over the sourceGrids and getting the selected rows and the values of the fields we need for the insertion.
    // the keys will be the field names and the values will be arrays with the values to insert for each row (we can have multiple rows selected in each source grid, so we need to store them in arrays to make the combinations later).
    let insertDict = {}; 

    // from the sourceGrids, get the selectedRows and get the fields from that selected row.
    try{
        // iterate over the sourceGrids to get the selected rows 
        for (const [sourceTableId, sourceGrid] of Object.entries(sourceGrids)){
            // get the selected rows.
            const selectedRows = sourceGrid.getSelectedRows?.();
            // fields that will be inserted from this grid
            const fieldsToInsert = sourceTablesInfo[sourceTableId];
            // if there are no fields, just continue to the next (skip table with missing columns)
            if (!Array.isArray(fieldsToInsert) || fieldsToInsert.length === 0) continue;
            
            // if no rows are selected (throw error)
            if (selectedRows.length === 0){
                // we throw error if strictBehavior
                // depending if we show dialog or not
                if (strictBehavior && showChangeDialogs){
                    await unwrap(window.api.showErrorDialog("No rows selected in one of the source tables.", "", "Error linking the tables"));
                    return {ok: true}; 
                }
                else if (strictBehavior && !showChangeDialogs){
                    return {ok: true};
                }
                continue; 
            }
            // more than one row is selected (throw error)
            else if (selectedRows.length > 1){
                if (showChangeDialogs){
                    await unwrap(window.api.showErrorDialog("Maximum one row of each source table can be selected.", "", "Error linking the tables"));
                }
                return {ok: true}; 
            }
            // good case
            else if (selectedRows.length === 1){
                // get the selected row and get the values of the fields we need for the insertion.
                const selectedRow = selectedRows[0];
                const rowDict = selectedRow.getData?.() ?? {};
                // get the insertion dict for this table
                const insertionDict = Object.fromEntries(Object.entries(rowDict).filter(([key, _]) => fieldsToInsert.includes(key)));
                // add the new values to the dictionary
                insertDict = {...insertDict, ...insertionDict};
                continue;
            }
            // not contemplated case, we will (throw error)
            else {
                if (showChangeDialogs) await unwrap(window.api.showErrorDialog("Only one row of each source table can be selected.", "", "Error linking the tables"));
                return {ok: true}
            }
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickLinkButton]: ${err?.message ?? "while iterating over the sourceGrids to get the selected rows and the values for the insertion."}`
            }
        };
    }; 

    // check if the insertion dictionary is empty, if it is, we cannot proceed with the insertion part (return silent).
    if (Object.keys(insertDict).length === 0) return {ok: true};

    // get the keys of the targetTable to check if there is already an existing value
    const targetTableKeys = tablesInformation.tables[targetDatabaseTableName].keys;
    // get the columns object (key: datatype)
    const validFieldsObject = tablesInformation.tables[targetDatabaseTableName].columns;
    // check that it is an object
    if (!isObject(validFieldsObject)) return fail(`tablesInformation.tables[${targetDatabaseTableName}] must be an object {columName: datatype}`); 

    // check that the targetTableKeys are included in the insertDict keys.
    let hasAllKeys = isSubsetOf(targetTableKeys, Object.keys(insertDict));
    // if keys are missing, we cannot proceed with the insertion.
    if (!hasAllKeys){
        if (showChangeDialogs) await unwrap(window.api.showErrorDialog("The selected rows do not contain all the key fields required for the target table.", `Required keys: ${targetTableKeys.join(", ")}. \nProvided fields: ${Object.keys(insertDict).join(", ")}.`, "Error linking the tables"));
        return {ok: true};
    }; 

    // check if the insertion already exists in the target table inside tablesStates.
    // get the table from the tablesStates
    let table = tablesStates[targetTableId]; 

    // check that the table is an arquero table
    if (typeof table.columnNames !== "function") return fail(`tablesStates[${targetTableId}] is not a valid Arquero table.`);

    // variable to store wether the row already exists or not. Initialization at false. 
    let rowAlreadyExists = false; 
    // check if the column is duplicated in the target table or not. 
    try{
        // get if there is a repeated register with the same key as insertDic.
        rowAlreadyExists = unwrapSync(checkRecordExistsByColumns(table, insertDict, targetTableKeys));
        // if the row already exists, we cannot proceed with the insertion.
        if (rowAlreadyExists){
            if (showChangeDialogs) await unwrap(window.api.showErrorDialog("The row already exists in the target table.", `Key fields for this table are ${targetTableKeys.join(", ")}. \nProvided values for the keys: ${targetTableKeys.map(key => `${key}: ${insertDict[key]}`).join(", ")}.`, "Error linking the tables"));
            return {ok: true}; 
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickLinkButton] while checking for the existence of the row to insert in the target table: ${err?.message ?? "Unknown error"}`
            }
        };
    };

    // generate the groupId for the operation before the insertion. 
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    
    // otherwise, we will make the insertion in the target table and log the operation in the tablesStates.op buffer
    let updatedTable; 

    // op declared outside of the try-catch scope cause it will also be used outside of it.
    let op; 

    try{
        // update them on the database call the function possibly. 
        updatedTable = unwrapSync(insertRow(table, insertDict)); 

        // validate updatedTable to be an arquero table
        if (!updatedTable || typeof updatedTable.columnNames !== "function") return fail(`The updated table after insertion does not look like a valid Arquero table.`);
        // check that the table is not empty. 
        if (updatedTable.numRows() === 0) return fail(`The updated table after insertion has no rows, something went wrong with the insertion.`);

        // reify the behaviors
        updatedTable = updatedTable.reify();

        // get the opId 
        const opId = tablesStates.getOpCounter();
        // check is numeric value 
        if (!isNumeric(opId)) return fail(`The operation counter in tablesStates is not a numeric value, got "${opId}".`);

        // log the operation in the tablesStates.op
        op = makeInsertRowOp(groupId, opId, targetTableId, insertDict); 
        // check the op
        if (!isObject(op) || !op.kind || !op.tableId || !op.groupId) return fail(`Generated operation for the insertion does not look valid: ${JSON.stringify(op)}`);
        // register it into the tablesStates
        tablesStates.op.push(op);

        // update the table in tablesStates
        tablesStates[targetTableId] = updatedTable;

        // re-rendering functions
        unwrapSync(reRenderTable(updatedTable, targetTableId, tablesStates, tableData, registry, options));

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickLinkButton]: ${err?.message ?? "While making the insertion in the target table and logging the operation"}`
            }
        };
    }; 


    // if instant commit
    if (instantCommit){
        // get the query for the operation we just made.
        try{
            const queryParamsArray = await unwrap(getQueryParamFromOperation(op, tablesInformation));
            if (!Array.isArray(queryParamsArray)) return fail(`getQueryParamFromOperation must return an array of queryParams.`);
            // execute the queries for the insertion operation. 
            for (const queryParam of queryParamsArray){
                await unwrap(window.api.dbExecute(queryParam));
            }
            // remove the operation from the buffer
            unwrapSync(removeOpFromBuffer(tablesStates, op));
            
            // updated table will also be now
            tablesStates[`Init${targetTableId}`] = updatedTable;

        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [onClickLinkButton]: ${err?.message ?? "while getting the query for the insertion operation during instant commit."}`
                }
            }
        };
    };

    // returns ok: true
    return { ok: true };    
}



/**
 * Function to commit the mutable operations associated to a targetTableId.
 * Function keeps tablesStates and the database aligned after each successful operation,
 * but it is not globally atomic because each query is executed independently.
 * |-> 1. Get an array with all the operations and queries. [{op, queryParamsArray}, {}, ...]
 * |-> 2. For each operation:
 *      |-> a. Compute the next Init table after applying the operation.
 *      |-> b. Execute the query in the database to keep it updated with the changes, if the operation is commitable.
 *      |-> c. Remove the operation from the buffer to keep it clean and avoid re-applying it again.
 *      |-> d. Advance the Init table and recompute the live table from the remaining buffer.
 *
 * @param {MouseEvent} e Event that triggered the callback.
 * @param {String} targetTableId id of the table we want to commit the changes to.
 * @param {Object} tablesStates object that contains the states of the tables, including the operation buffer (tablesStates.op) and the tables data (tablesStates[tableId]).
 * @param {Object} tablesInformation object that contains the information of the tables, keys, etc...
 * @param {Object} options object that can contain the table-specific options like showChangeDialogs and also general ones.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @returns {Promise<{ok: true}> || Promise<{ok: false, error: {message: string}}>} standard response object for async functions with no return data.
 */
export async function commitPendingMutableOpsForTable(e, targetTableId, tablesStates, tablesInformation, options = {}){
    // helper function for the fail response
    const fail = (msg) => ({ok: false, error: {message: `Error in [commitPendingMutableOpsForTable]: ${msg?? 'Unknown error.'}`}});
    // stop propagation
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // guard the options parameter
    options = isObject(options) ? options : {};

    // get the table specific options from the options parameter.
    const tableOptions = resolveElementSpecificOptions(options, targetTableId);

    // de-sctructure the options parameter
    let {
        showChangeDialogs = true
    } = tableOptions || {};

    // guard the showChangeDialogs parameter
    showChangeDialogs = isBoolean(showChangeDialogs) ? showChangeDialogs : true;

    // validate the input variables
    if (typeof targetTableId !== "string") return fail("targetTableId must be a string.");
    // trim for safety
    targetTableId = targetTableId.trim();
    // validate the length
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string.");

    // validate tablesStates 
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") return fail(`tablesStates does not have the standard valid format (functions and op).`);
    
    // validate tablesInformation
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be an object.`)
    
    // get the initTable
    let initTable = tablesStates[`Init${targetTableId}`];
    // check that it is an arquero table
    if (!initTable || typeof initTable.columnNames !== "function") return fail(`tablesStates.Init${targetTableId} is not a valid Arquero table.`);

    // commit the operations one by one so partial failures still leave Init + buffer in a consistent state.
    let updatedInitTable;
    try{
        // we start with the init table and start applying changes. 
        updatedInitTable = initTable;
        // get the query params for the mutable operations currently buffered for this table.
        const opQueryData = await unwrap(getQueryParamsByTableId(tablesStates.op, tablesInformation, targetTableId));
        
        // check the length of the opQueryData.
        if (!Array.isArray(opQueryData)) return fail(`'getQueriesForTableId' did not return an array element for tableId:"${targetTableId}" during instant commit.`);
        // if the length is 0, we just return {ok: true} beacause we have no work to do left.
        if (opQueryData.length === 0) return {ok: true};

        // iterate over the operations and execute all query params for each one.
        for (const {op, queryParamsArray} of opQueryData){
            // get a boolean parameter to check if it is a commitable operation.
            const isCommitable = isCommitableOperation(op);
            // if is commitable, queryParamsArray must be an array, otherwise, it has to be null.
            if (isCommitable && !Array.isArray(queryParamsArray)) return fail(`Each opQueryData element must include queryParamsArray.`);
            if (!isCommitable && queryParamsArray !== null) return fail(`Each opQueryData element with non-commitable operation must have queryParamsArray set to null.`);

            // compute the next Init snapshot for this operation before mutating shared state.
            const nextInitTable = unwrapSync(applyTableMutations([op], targetTableId, updatedInitTable));
            // execute every query for the operation before advancing local state. 
            if (isCommitable) await unwrap(window.api.dbExecuteBatch(queryParamsArray));
            // remove the operation from the buffer
            unwrapSync(removeOpFromBuffer(tablesStates, op));
            // advance the Init table and recompute the live table from the remaining buffered ops.
            updatedInitTable = nextInitTable;
            // update the init table in the tablesStates to keep it aligned with the database after the query insertion.
            tablesStates[`Init${targetTableId}`] = updatedInitTable;
        }
        // update it on tablesStates
        // tablesStates[targetTableId] is the result of all applied operations on tablesStates[`Init${targetTableId}`]
        // since no operation will be left, init table will equal the live table.
        unwrapSync(updateTableOnTablesStates(targetTableId, tablesStates));

    }catch(err){
        // keep derived state aligned with the current Init snapshot + remaining buffer after partial commits.
        try {
            unwrapSync(updateTableOnTablesStates(targetTableId, tablesStates));
        } catch (_) {}

        if (showChangeDialogs) {
            const title = "Error committing the changes";
            const message = `An error occurred while committing the changes to the database for tableId "${targetTableId}". Please try again.`;
            const detail = `Error details: ${err?.message ?? "Unknown error"}`;
            await unwrap(window.api.showErrorDialog(message, detail, title));
        }
        return {
            ok: false, 
            error: {
                message: `Error caught in [commitPendingMutableOpsForTable] during instant commit: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 

    return {ok: true}; 
}


/**
 * Commits all pending mutable operations in the same order they appear in the operation buffer.
 *
 * Each operation is converted to its query params array, every query is executed, and only then
 * the operation is removed from the buffer and the matching Init table is advanced.
 *
 * @param {Array<object>} operationBuffer ordered operation buffer to commit.
 * @param {Object} tablesStates object that contains the table states and the canonical `op` buffer.
 * @param {Object} tablesInformation table metadata object; must contain a `tables` key.
 * 
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} standard async result object.
 */
export async function commitAllPendingOps(operationBuffer, tablesStates, tablesInformation){
    // helper function for the fail 
    const fail = (msg) => ({ok: false, error: {message: `Error in [commitAllPendingOps]: ${msg ?? "Unknown error."}`}});

    // check the args
    if (!Array.isArray(operationBuffer)) return fail(`operationBuffer must be an array.`);
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be an object.`);
    if (!(`tables` in tablesInformation)) return fail(`tablesInformation must contain 'tables' as a key.`);
    if (!Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") return fail(`tablesStates does not have the standard valid format (functions and op).`);

    let pendingOps;
    try{
        // Keep only mutable operations that should hit the database.
        // getCommitableOperations preserves the original array order, which is the core rule here.
        pendingOps = unwrapSync(getCommitableOperations(operationBuffer));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [commitAllPendingOps]: ${err?.message ?? "while filtering commitable mutable operations."}`
            }
        };
    }

    // no mutable operations to commit.
    if (pendingOps.length === 0) return {ok: true};

    // Track which tables need to be recomputed after one or more operations commit successfully.
    const affectedTableIds = new Set();

    // iterate over the mutable operations in buffer order and commit them one by one.
    try{
        for (const op of pendingOps){
            // check the operation
            if (!isObject(op)) return fail(`Each operation must be an object.`);
            // get the tableId from the op
            let {
                tableId
            } = op;

            if (!isNonEmptyString(tableId)) return fail(`Each mutable operation must have a valid tableId.`);
            tableId = tableId.trim();

            // every committed operation advances the Init table for its own tableId.
            // the live table is recomputed after the batch from these Init snapshots plus any remaining ops.
            const initTableKey = `Init${tableId}`;
            const initTable = tablesStates[initTableKey];
            if (!initTable || typeof initTable.columnNames !== "function") return fail(`tablesStates.${initTableKey} is not a valid Arquero table.`);

            // joined-table operations can produce several query params; normal table operations still return an array with one.
            const queryParamsArray = await unwrap(getQueryParamFromOperation(op, tablesInformation));
            if (!Array.isArray(queryParamsArray)) return fail(`getQueryParamFromOperation must return an array of queryParams.`);

            // compute the next local database snapshot before mutating shared state.
            // it is assigned only after every SQL query for this operation succeeds.
            const nextInitTable = unwrapSync(applyTableMutations([op], tableId, initTable));

            // execute all SQL statements that represent this single operation.
            for (const queryParams of queryParamsArray){
                await unwrap(window.api.dbExecute(queryParams));
            }

            // once the database write is complete, remove the operation and advance local state.
            unwrapSync(removeOpFromBuffer(tablesStates, op));
            tablesStates[initTableKey] = nextInitTable;
            affectedTableIds.add(tableId);
            unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
        }

        // recompute live tables once at the end, after all affected Init tables have been advanced.
        for (const tableId of affectedTableIds){
            unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
        }

    }catch(err){
        // keep live tables aligned with the Init snapshots that were advanced before the failure.
        for (const tableId of affectedTableIds){
            try {
                unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
            } catch (err) {
                console.error(`Error updating tablesStates after error caught in [commitAllPendingOps] for tableId ${tableId} during commiting operations process: ${err?.message ?? "Unknown error"}`);
            }
        }

        return {
            ok: false, 
            error: {
                message: `Error caught in [commitAllPendingOps]: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    return {ok: true}; 
};


/**
 * 
 * Callback function to commit all pending mutable operations in the buffer with user confirmation.
 * 
 * @param {MouseEvent} e click event that triggered the commit; propagation and default are stopped. 
 * @param {Object} tablesStates object that contains the information from the tables and the operation buffer (tablesStates.op)
 * @param {Object} tablesInformation object that contains the information from the tables and the (`tablesInformation.tables` key is required).
 * @param {Object} tableData object that contains the base and view tables of the application.
 * 
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: string}}>} standard async response object.
 */
export async function onClickCommitAllOps(e, tablesStates, tablesInformation, tableData){
    // helper for the fail response
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickCommitAllOps]: ${msg ?? "Unknown error."}`}});
    // stop propagation
    e?.stopPropagation?.();
    e?.preventDefault?.();
    
    // guard args
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be an object.`);
    if (!isObject(tableData)) return fail(`tableData must be an object.`);

    // guard attributes the args should have
    if (!Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") return fail(`tablesStates does not have the standard valid format (functions and op).`);
    if (!(`tables` in tablesInformation)) return fail(`tablesInformation must contain 'tables' as a key.`);
    if (!(`views` in tableData) || !(`bases` in tableData)) return fail(`tableData must contain 'views' and 'bases' as keys.`);

    // show a dialog with the pending changes and ask for confirmation before committing
    let mutableOpsToCommit;
    try{
        mutableOpsToCommit = unwrapSync(getCommitableOperations(tablesStates.op));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickCommitAllOps] while preparing the commit confirmation dialog: ${err?.message ?? "Unknown error"}`
            }
        };
    };

    // define the variables and then set them inside the block
    let title, message, detail;

    try{
        // if the amount of pending mutable operations to commit is 0, then we just show a dialog of success
        if (mutableOpsToCommit.length === 0){
            title = "Updating the database"; 
            message = "There are no pending changes to commit. Your database is already up to date with the current tables.";
            detail = "No pending mutable operations were found in the buffer for the current tables, so there are no changes to commit to the database. If you expected changes to be committed, please check that your operations are being registered as mutable and that they are correctly added to the buffer.";
            await unwrap(window.api.showSuccessDialog(message, detail, title));
            return {ok: true};
        }

        // show a dialog with the pending operations to perform
        title = "Confirm changes to commit";
        message = `You are about to commit ${mutableOpsToCommit.length} pending change${mutableOpsToCommit.length > 1 ? "s" : ""} to the database. Do you want to proceed?`;
        detail = `The following operations will be committed to the database:\n${mutableOpsToCommit.map(op => `- ${op.kind} on tableId "${op.tableId}"`).join("\n")}\n\nPlease confirm that you want to proceed with committing these changes to the database. This action cannot be undone. If you have any doubts, please review the pending changes before confirming.`;
        
        // show a dialog to perform the operation or not
        const confirmed = await unwrap(window.api.showCommitValidationDialog(message, detail, title));
        if (!confirmed) return {ok: true};

        // if the user confirms the commit, we execute the commit operations
        await unwrap(commitAllPendingOps(mutableOpsToCommit, tablesStates, tablesInformation));

        // after committing, we show a success dialog
        title = "Changes committed successfully";
        message = `All pending changes have been successfully committed to the database.`;
        detail = `The database has been updated with the ${mutableOpsToCommit.length} change${mutableOpsToCommit.length > 1 ? "s" : ""} that you committed. Your tables are now up to date with the database. If you want to see the changes reflected in your tables, please check that your tables are correctly linked to the database and that they are set to re-render after changes are committed.`;
        await unwrap(window.api.showSuccessDialog(message, detail, title));
        
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickCommitAllOps] while checking for pending mutable operations to commit: ${err?.message ?? "Unknown error"}`
            }
        }
    }

    return {ok: true}; 
}
