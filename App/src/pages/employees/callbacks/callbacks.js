/**
 * Page-specific callbacks for the Employees page.
 */

import {
    isObject,
    isNumeric,
    isNonEmptyString,
    isArqueroTable
} from "../../../functions/utilities/type_utilities.js";
import * as utils from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { makeRemoveRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";

import { deleteEmployeeByIdQueryParams} from "../../../queries/DELETE/queryWrappers.js";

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

function getEmployeeIdFromRow(rowData, rowLabel) {
    let employeeId = rowData?.employeeId;

    if (!isNumeric(employeeId) && !isNonEmptyString(employeeId)) {
        throw new Error(`Selected row ${rowLabel} is missing a valid employeeId.`);
    }

    employeeId = String(employeeId);
    if (!isNonEmptyString(employeeId)) {
        throw new Error(`Selected row ${rowLabel} has an invalid employeeId.`);
    }

    return employeeId;
}



/**
 * Remove the selected employee records from the employees table.
 *
 * Workflow:
 * 1. Get the rows that are selected
 * 2. Show the dialog
 * 3. Generate the operation for the row deletion.
 * 4. Since the datbabase was built on cascade above the employeeId, query execution will eliminate all the rest.
 *
 * @param {MouseEvent} e click event from the remove button in the employees table.
 * @param {String} employeesTableId id of the loaded employees table in `tablesStates`, `tableData`, and the grid registry.
 * @param {Object} tableData base/view rendering metadata for the page. Must contain `bases` and `views` objects.
 * @param {Object} tablesStates shared table-state object containing `op`, `getOpCounter`, `employeesTableId`, and `Init${employeesTableId}`.
 * @param {Object} registry grid registry used to read the Tabulator instance for `employeesTableId`.
 * @param {Object} tablesInformation table metadata used by refresh/render helpers.
 * @param {Object} behaviors table behavior configuration used when refreshing the grid.
 * @param {Object} [cssClasses={}] optional CSS class mapping forwarded to the refresh workflow.
 * @param {Array} [syncElementInstructions=[]] optional UI synchronization instructions forwarded to the refresh workflow.
 * @param {Object} [options={}] optional render, refresh, and dialog options forwarded to downstream helpers.
 *
 * @returns {Promise<{ok: true, data?: {removedRows: Number, operations: Object[]}} | {ok: false, error: {message: String}}>} standard async callback response.
 */
export async function onClickRemoveEmployees(e, employeesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}) {
    const functionName = "onClickRemoveEmployees";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(employeesTableId)) return fail("employeesTableId must be a non-empty string.");
    employeesTableId = employeesTableId.trim();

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

    const employees = tablesStates[employeesTableId];
    if (!isArqueroTable(employees)) {
        const title = "Load employees table first";
        const message = "No employees table is currently loaded.";
        const detail = "Please load the employees table before trying to remove an employee.";
        await utils.unwrap(window.api.showErrorDialog(message, detail, title));
        return {ok: true};
    }

    const initialEmployees = tablesStates[`Init${employeesTableId}`];
    if (!isArqueroTable(initialEmployees)) return fail(`tablesStates.Init${employeesTableId} must be a valid Arquero table.`);

    const tableColumns = employees.columnNames();
    if (!tableColumns.includes("employeeId")) return fail('The employees table must contain a "employeeId" column.');

    let selectedRowData;
    try {
        const grid = utils.unwrapSync(registry.getGrid(employeesTableId));
        if (!grid) return fail(`No grid found in registry for table id "${employeesTableId}".`);

        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];
        if (selectedRows.length === 0) {
            const title = "No employee selected";
            const message = "Select one or more employees before removing them.";
            const detail = "Click the row or rows in the Employees table, then press the remove button again.";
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
    }; 

    const confirmationDetails = selectedRowData
        .slice(0, 10)
        .map((rowData) => {
            const employeeId = rowData.employeeId ?? "";
            const name = rowData.Name ?? "";
            const surname = rowData.Surname ?? "";
            const fullName = rowData.FullName ?? "";
            const username = rowData.username ?? "";
            return `employeeId: ${employeeId} | Name: ${name} | Surname: ${surname} | FullName: ${fullName} | username: ${username}`;
        });

    if (selectedRowData.length > confirmationDetails.length) {
        confirmationDetails.push(`...and ${selectedRowData.length - confirmationDetails.length} more.`);
    }

    try {
        const title = selectedRowData.length === 1 ? "Remove employee" : "Remove employees";
        const message = selectedRowData.length === 1
            ? "Are you sure you want to remove the selected employee?"
            : "Are you sure you want to remove the selected employees?";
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
        const seenEmployeeIds = new Set();

        for (let index = 0; index < selectedRowData.length; index += 1) {
            const rowData = selectedRowData[index];
            const rowLabel = `#${index + 1}`;
            const employeeId = getEmployeeIdFromRow(rowData, rowLabel);

            if (seenEmployeeIds.has(employeeId)) continue;
            seenEmployeeIds.add(employeeId);

            const objectColumnsValues = getRowDataForCurrentTable(rowData, tableColumns, rowLabel);
            const queryParamArray = [utils.unwrapSync(deleteEmployeeByIdQueryParams(employeeId, false))];

            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) throw new Error(`Generated opId for selected row ${rowLabel} is not numeric.`);

            const op = makeRemoveRowOpForComposedTable(groupId, opId, employeesTableId, objectColumnsValues, queryParamArray);
            if (!isObject(op)) throw new Error(`Could not create the remove-row operation for selected row ${rowLabel}.`);

            operations.push(op);
        }

        if (operations.length === 0) return fail("No valid selected employee rows were found to remove.");

        tablesStates.op.push(...operations);
        utils.unwrapSync(updateTableOnTablesStates(employeesTableId, tablesStates));
    } catch (err) {
        for (const op of operations) {
            const index = tablesStates.op.indexOf(op);
            if (index >= 0) tablesStates.op.splice(index, 1);
        }

        try {
            utils.unwrapSync(updateTableOnTablesStates(employeesTableId, tablesStates));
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
        utils.unwrapSync(updateTableOnTablesStates(employeesTableId, tablesStates));
        utils.unwrapSync(reRenderTable(tablesStates[employeesTableId], employeesTableId, tablesStates, tableData, registry, options));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error re-rendering the table after deletion."}`
            }
        };
    }

    return {ok: true, data: {removedRows: operations.length, operations}};
}
