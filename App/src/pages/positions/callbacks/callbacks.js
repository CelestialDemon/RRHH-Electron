/**
 * Page-specific callbacks for the Skills page.
 */

import {
    isObject,
    isNumeric,
    isNonEmptyString,
    isArqueroTable,
    isValidQueryParams
} from "../../../functions/utilities/type_utilities.js";
import * as utils from "../../../functions/utils.js";
import { deletePositionsQueryParams } from "../../../functions/callbacks/actions/CRUD_callbacks.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { makeRemoveRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { createSingleFieldDoubleClickCallback } from "../../../functions/callbacks/tables/single_field_edit_callback.js";


function createOperationGroupId() {
    const randomUuid = globalThis.crypto?.randomUUID?.();
    const groupId = isNonEmptyString(randomUuid) ? randomUuid : `${Date.now()}-${Math.random()}`;
    return isNonEmptyString(groupId) ? groupId.trim() : "";
}

function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}

function normalizeQueryParamsBatch(batch, rowLabel) {
    const normalizedBatch = [];

    if (!Array.isArray(batch)) {
        throw new Error(`Delete query batch for ${rowLabel} must be an array.`);
    }

    for (const queryParamsResponse of batch) {
        const queryParams = isValidQueryParams(queryParamsResponse)
            ? queryParamsResponse
            : queryParamsResponse?.data;

        if (!isValidQueryParams(queryParams)) {
            throw new Error(`Delete query batch for ${rowLabel} contains invalid query params.`);
        }

        normalizedBatch.push(queryParams);
    }

    return normalizedBatch;
}

function getRowDataForCurrentTable(rowData, tableColumns, rowLabel) {
    const objectColumnsValues = {};

    for (const columnName of tableColumns) {
        if (!Object.prototype.hasOwnProperty.call(rowData, columnName)) {
            throw new Error(`Selected row ${rowLabel} is missing column "${columnName}".`);
        }

        objectColumnsValues[columnName] = rowData[columnName];
    }

    return objectColumnsValues;
}

function getPositionIdFromRow(rowData, rowLabel) {
    let positionId = rowData?.positionId;

    if (!isNumeric(positionId) && !isNonEmptyString(positionId)) {
        throw new Error(`Selected row ${rowLabel} is missing a valid positionId.`);
    }

    positionId = Number(positionId);
    if (!Number.isInteger(positionId) || positionId <= 0) {
        throw new Error(`Selected row ${rowLabel} has an invalid positionId.`);
    }

    return positionId;
}

function getDeletePositionBatch(deleteQueryParamsResult, rowLabel) {
    if (!isObject(deleteQueryParamsResult) || deleteQueryParamsResult.ok !== true) {
        throw new Error(deleteQueryParamsResult?.error?.message ?? `Could not build delete query params for ${rowLabel}.`);
    }

    const batch = Array.isArray(deleteQueryParamsResult.data)
        ? deleteQueryParamsResult.data
        : deleteQueryParamsResult.result;

    return normalizeQueryParamsBatch(batch, rowLabel);
}


/**
 * Remove the selected position records from the positions table.
 *
 * Workflow:
 * 
 * (since the  only table that the UI is going to show is 'positions', we only need to update its state and can ignore the states of the other tables 
 * in the database that are dependent. For this reason, the state in tablesStates of 'employeesTable' and 'positionRequirementsTable' and 'hierarchy' can be ignored BECAUSE we 
 * are storing the sql operation that will perform the change), and on the execution of the change, the dependent tables will also be updated properly.
 * 
 * 1. Stops the click event and validates the shared table state and basic parameter variables.
 * 2. Positions table contains the following columns: `positionId`, `positionName`, `departmentId`.      (this is the only table that will be mutated directly).
 * 3. Employee positions table contains the following columns: `employeeId`, `positionId`       (won't be mutated but in the database, it is affected).
 * 4. Hierarchy table contains the following columns: `supervisorPositionId`, `supervisedPositionId`       (won't be mutated but in the database, it is affected).
 * 6. Position Requirements table contains the following fields: `positionRequirementId`, `positionId`, `requirement`.      (won't be mutated but in the database, it is affected).
 * 7. Get the selected rows from the positions table that are selected.
 * 8. Get the corresponding positionId's.
 * 9. Create an operation groupId.
 * 10. Call a function that stores the sql operations in order into a batch.
 * 11. Remove the selected registers from the positions table.
 * 12. Once the operations are logged, try to perform the updateTableOnTableStates or perform the operation directly
 * 13. If the updating and filtering/removal works well, we continue, otherwise, we remove all the operations with that groupId and updateTableOnTableStates() -> keeps the state.
 * 
 * @param {MouseEvent} e click event from the remove button in the skills table.
 * @param {String} positionsTableId id of the loaded positions table in `tablesStates`, `tableData`, and the grid registry.
 * @param {Object} tableData base/view rendering metadata for the page. Must contain `bases` and `views` objects.
 * @param {Object} tablesStates shared table-state object containing `op`, `getOpCounter`, `positionsTableId`, and `Init${positionsTableId}`.
 * @param {Object} registry grid registry used to read the Tabulator instance for `positionsTableId`.
 * @param {Object} tablesInformation table metadata used by refresh/render helpers.
 * @param {Object} behaviors table behavior configuration used when refreshing the grid.
 * @param {Object} [cssClasses={}] optional CSS class mapping forwarded to the refresh workflow.
 * @param {Array} [syncElementInstructions=[]] optional UI synchronization instructions forwarded to the refresh workflow.
 * @param {Object} [options={}] optional render, refresh, and dialog options forwarded to downstream helpers.
 *
 * @returns {Promise<{ok: true, data?: {removedRows: Number, operations: Object[]}} | {ok: false, error: {message: String}}>} standard async callback response.
 */
export async function onClickRemovePosition(e, positionsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}) {
    const functionName = "onClickRemovePosition";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(positionsTableId)) return fail("positionsTableId must be a non-empty string.");
    positionsTableId = positionsTableId.trim();         

    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates must be an object with an op array and getOpCounter function.");
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");

    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    options = isObject(options) ? options : {};

    const positions = tablesStates[positionsTableId];
    if (!isArqueroTable(positions)) {
        const title = "Load positions table first";
        const message = "No positions table is currently loaded.";
        const detail = "Please load the positions table before trying to remove a position.";
        await utils.unwrap(window.api.showErrorDialog(message, detail, title));
        return {ok: true};
    };

    const initPositions = tablesStates[`Init${positionsTableId}`];
    if (!isArqueroTable(initPositions)) return fail(`tablesStates.Init${positionsTableId} must be a valid Arquero table.`);

    const tableColumns = positions.columnNames();
    if (!tableColumns.includes("positionId")) return fail('The positions table must contain a "positionId" column.');

    let selectedRowData;
    try {
        const grid = utils.unwrapSync(registry.getGrid(positionsTableId));
        if (!grid) return fail(`No grid found in registry for table id "${positionsTableId}".`);

        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];
        if (selectedRows.length === 0) {
            const title = "No position selected";
            const message = "Select one or more positions before removing them.";
            const detail = "Click the row or rows in the Positions table, then press the remove button again.";
            await utils.unwrap(window.api.showErrorDialog(message, detail, title));
            return {ok: true};
        }

        selectedRowData = selectedRows.map((row) => row?.getData?.()).filter(isObject);
        if (selectedRowData.length !== selectedRows.length) return fail("Every selected row must expose valid row data.");
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while reading selected rows: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    // create the confirmation details that will be shown.
    const confirmationDetails = selectedRowData
        .slice(0, 10)
        .map((rowData) => {
            const positionId = rowData.positionId ?? "";
            const positionName = rowData.positionName ?? "";
            const departmentId = rowData.departmentId ?? "";
            return `positionId: ${positionId} | positionName: ${positionName} | departmentId: ${departmentId}`;
        });

    if (selectedRowData.length > confirmationDetails.length) {
        confirmationDetails.push(`...and ${selectedRowData.length - confirmationDetails.length} more.`);
    }

    try {
        const title = selectedRowData.length === 1 ? "Remove position" : "Remove positions";
        const message = selectedRowData.length === 1
            ? "Are you sure you want to remove the selected position?"
            : "Are you sure you want to remove the selected positions?";
        const confirmed = await utils.unwrap(window.api.showCommitValidationDialog(message, confirmationDetails.join("\n"), title));
        if (!confirmed) return {ok: true};
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while confirming removal: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) return fail("Could not generate a valid operation group id.");

    const operations = [];
    try {
        const seenPositionIds = new Set();

        for (let index = 0; index < selectedRowData.length; index += 1) {
            const rowData = selectedRowData[index];
            const rowLabel = `#${index + 1}`;
            const positionId = getPositionIdFromRow(rowData, rowLabel);

            if (seenPositionIds.has(positionId)) continue;
            seenPositionIds.add(positionId);

            const objectColumnsValues = getRowDataForCurrentTable(rowData, tableColumns, rowLabel);
            const deleteBatchResult = await deletePositionsQueryParams(positionId, false);
            const queryParamsArray = getDeletePositionBatch(deleteBatchResult, rowLabel);

            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) throw new Error(`Generated opId for selected row ${rowLabel} is not numeric.`);

            // since the table that we see is positions and there is no state check of the rest of the tables, we can directly remove it from the positions table 
            // and we don't need to mutate the state of the employeePositions and positionRequirements tables, so we just log the sql operations for removal and 
            // don't mutate the state of any other table in the application.
            const op = makeRemoveRowOpForComposedTable(groupId, opId, positionsTableId, objectColumnsValues, queryParamsArray);

            if (!isObject(op)) throw new Error(`Could not create the remove-row operation for selected row ${rowLabel}.`);

            operations.push(op);
        }

        if (operations.length === 0) return fail("No valid selected position rows were found to remove.");

        tablesStates.op.push(...operations);
        utils.unwrapSync(updateTableOnTablesStates(positionsTableId, tablesStates));
    } catch (err) {
        for (const op of operations) {
            const index = tablesStates.op.indexOf(op);
            if (index >= 0) tablesStates.op.splice(index, 1);
        }

        try {
            utils.unwrapSync(updateTableOnTablesStates(positionsTableId, tablesStates));
        } catch (_) {}

        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while removing selected rows: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    try {
        await waitForGridInteractionToSettle();
        utils.unwrapSync(updateTableOnTablesStates(positionsTableId, tablesStates));
        utils.unwrapSync(reRenderTable(tablesStates[positionsTableId], positionsTableId, tablesStates, tableData, registry, options));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error re-rendering the table after deletion."}`
            }
        };
    }

    return {ok: true, data: {removedRows: operations.length, operations}};
};


export const onDoubleClickPositionsTable = createSingleFieldDoubleClickCallback({
    functionName: "onDoubleClickPositionsTable",
    databaseTableName: "positions",
    idColumn: "positionId",
    editableColumn: "positionName",
    duplicateColumns: ["positionName", "departmentName", "plantCode"]
});
