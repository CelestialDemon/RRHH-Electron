/**
 * Page-specific callbacks for the Employees page.
 */

import {
    isObject,
    isNumeric,
    isNonEmptyString,
    isArqueroTable,
    normalizeValue,
    resolveElementSpecificOptions
} from "../../../functions/utilities/type_utilities.js";
import * as utils from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { makeRemoveRowOpForComposedTable, makeSetCellValueOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";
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
 * Helper for the name capitalization.
 * @param {String} name the name string to be capitalized.
 * @returns {String} the capitalized name string.
*/
const capitalizeName = (name) =>
  name
    .trim()
    .split(/\s+/)
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");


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
};



/**
 * Callback to be assigned to the double-click event of the employees table.
 * Callback should be able to modify on the fly the Name and Surname of the field of Employees.
 *
 * @param {Array} eventArgs Tabulator arguments: [MouseEvent, CellComponent].
 * @param {Object} ctx behavior context.
 * @param {String} ctx.sourceTableId Source table ID.
 * @param {String} ctx.sourceBaseTableId Source base table ID.
 * @param {Object} ctx.tablesStates Current state of all tables.
 * @param {Object} ctx.registry Registry providing access to table grids.
 * @param {Object} ctx.tableData Data for the tables, including bases and views.
 * @param {Array} [ctx.blockedCols] Columns that are blocked from editing.
 * @param {Object} [ctx.options] Additional options for the table behavior.
 * @returns {Promise<{ok: boolean, error?: {message: string}}>} standard response.
 */
export async function onDoubleClickEmployeesTable(eventArgs, ctx) {
    const functionName = "onDoubleClickEmployeesTable";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});
    const sessionKey = "__editing__";
    const editableColumns = new Set(["Name", "Surname"]);

    const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];
    if (!cell || e?.target?.closest?.("input, textarea, select, [contenteditable='true']")) return {ok: true};

    e?.preventDefault?.();
    e?.stopPropagation?.();

    let {
        sourceTableId,
        sourceBaseTableId,
        tablesStates,
        registry,
        tableData,
        blockedCols = [],
        options = {}
    } = ctx ?? {};

    if (!isNonEmptyString(sourceTableId)) return fail("sourceTableId must be a non-empty string.");
    if (!isNonEmptyString(sourceBaseTableId)) return fail("sourceBaseTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates must contain an op array and getOpCounter() function.");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) {
        return fail("tableData must contain bases and views objects.");
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must provide getGrid().");

    sourceTableId = sourceTableId.trim();
    sourceBaseTableId = sourceBaseTableId.trim();
    blockedCols = Array.isArray(blockedCols) ? blockedCols : [];
    options = isObject(options) ? options : {};

    const employeesTable = tablesStates[sourceBaseTableId];
    if (!isArqueroTable(employeesTable)) return fail(`tablesStates.${sourceBaseTableId} must be an Arquero table.`);

    const table = cell.getTable?.();
    const tableId = table?.element?.id;
    if (!tableId) return {ok: true};
    if (tableId !== sourceTableId) return fail("sourceTableId does not match the clicked grid table id.");

    const row = cell.getRow?.();
    const rowKey = row?.getIndex?.();
    const colKey = cell.getField?.();
    if (rowKey == null || !isNonEmptyString(colKey)) return {ok: true};
    if (!isNumeric(rowKey)) return fail("The selected employee row must have a numeric row index.");

    const normalizedColKey = colKey.trim();
    const blockedColsSet = new Set(blockedCols.map((col) => String(col).trim()));
    if (!editableColumns.has(normalizedColKey) || blockedColsSet.has(normalizedColKey)) return {ok: true};

    const rowData = {...(row.getData?.() ?? {})};
    for (const requiredColumn of ["employeeId", "Name", "Surname", "FullName"]) {
        if (!Object.prototype.hasOwnProperty.call(rowData, requiredColumn)) {
            return fail(`The selected employee row is missing column "${requiredColumn}".`);
        }
    }
    if (!isNonEmptyString(rowData.Name) || !isNonEmptyString(rowData.Surname) || !isNonEmptyString(rowData.FullName)) {
        return fail("The selected employee row must contain valid Name, Surname, and FullName values.");
    }

    let employeeId;
    try {
        employeeId = getEmployeeIdFromRow(rowData, "clicked");
    } catch (err) {
        return fail(err?.message);
    }

    const oldValue = cell.getValue?.();
    if (table[sessionKey]) return {ok: true};

    const tableOptions = resolveElementSpecificOptions(options, sourceTableId);
    const showChangeDialogs = isObject(tableOptions) && typeof tableOptions.showChangeDialogs === "boolean"
        ? tableOptions.showChangeDialogs
        : true;

    let committed = false;
    let enterPressed = false;
    let reverting = false;
    let editorEl = null;
    table[sessionKey] = true;

    const cleanup = () => {
        try { table.off("cellEdited", onCellEdited); } catch (_) {}
        try { table.off("cellEditCancelled", onCellEditCancelled); } catch (_) {}
        try { window.removeEventListener("keydown", onGlobalKeyDown, true); } catch (_) {}
        try { editorEl?.removeEventListener?.("keydown", onEditorKeyDown, true); } catch (_) {}
        editorEl = null;
        try { delete table[sessionKey]; } catch (_) { table[sessionKey] = false; }
    };

    const revertUI = () => {
        if (reverting) return;
        reverting = true;
        try { cell.setValue?.(oldValue); } catch (_) {}
        setTimeout(() => { reverting = false; }, 0);
    };

    const rollbackAndFail = (msg) => {
        revertUI();
        cleanup();
        return fail(msg);
    };

    const reportAsyncFailure = async (resultOrError) => {
        const message = resultOrError?.error?.message ?? resultOrError?.message ?? "Unknown employee edit error.";
        console.error(message, resultOrError);
        if (showChangeDialogs && window?.api?.showErrorDialog) {
            try { await utils.unwrap(window.api.showErrorDialog(message)); } catch (_) {}
        }
    };

    const cancelEdit = () => {
        if (committed) return {ok: true};
        committed = true;
        try { cell.cancelEdit?.(); } catch (_) {}
        revertUI();
        cleanup();
        return {ok: true};
    };

    const didChange = (a, b) => normalizeValue(a) !== normalizeValue(b);

    async function commitEdit(newValueRaw) {
        if (committed) return {ok: true};
        if (!didChange(oldValue, newValueRaw)) {
            committed = true;
            revertUI();
            cleanup();
            return {ok: true};
        }
        if (!isNonEmptyString(newValueRaw)) return rollbackAndFail("Name and Surname cannot be empty.");

        const newValue = capitalizeName(newValueRaw);
        if (!didChange(oldValue, newValue)) {
            committed = true;
            revertUI();
            cleanup();
            return {ok: true};
        }
        committed = true;

        const nextName = normalizedColKey === "Name" ? newValue : String(rowData.Name).trim();
        const nextSurname = normalizedColKey === "Surname" ? newValue : String(rowData.Surname).trim();
        const nextFullName = `${nextSurname}, ${nextName}`;

        let queryParams;
        try {
            if (!window?.api?.db_getUpdateQuery) throw new Error("window.api.db_getUpdateQuery is not available.");
            queryParams = await utils.unwrap(window.api.db_getUpdateQuery({
                tableName: "employees",
                data: {
                    [normalizedColKey]: newValue,
                    FullName: nextFullName
                },
                filters: {employeeId},
                allowedCols: ["employeeId", "Name", "Surname", "FullName"]
            }));
        } catch (err) {
            return rollbackAndFail(err?.message ?? "Could not build the employee update query.");
        }

        const groupId = createOperationGroupId();
        let editOpId;
        try {
            editOpId = tablesStates.getOpCounter();
        } catch (err) {
            return rollbackAndFail(err?.message ?? "Could not generate the employee edit operation identifier.");
        }
        if (!isNonEmptyString(groupId) || !isNumeric(editOpId)) {
            return rollbackAndFail("Could not generate valid operation identifiers.");
        }

        const editOperation = makeSetCellValueOpForComposedTable(
            groupId,
            editOpId,
            sourceBaseTableId,
            rowKey,
            normalizedColKey,
            oldValue,
            newValue,
            rowData,
            [queryParams]
        );
        if (!editOperation) return rollbackAndFail("Could not create the employee edit operation.");

        const addedOperations = [editOperation];
        if (didChange(rowData.FullName, nextFullName)) {
            let fullNameOpId;
            try {
                fullNameOpId = tablesStates.getOpCounter();
            } catch (err) {
                return rollbackAndFail(err?.message ?? "Could not generate the FullName operation identifier.");
            }
            if (!isNumeric(fullNameOpId)) return rollbackAndFail("Could not generate a valid FullName operation identifier.");

            const fullNameOperation = makeSetCellValueOpForComposedTable(
                groupId,
                fullNameOpId,
                sourceBaseTableId,
                rowKey,
                "FullName",
                rowData.FullName,
                nextFullName,
                rowData,
                [],
                false
            );
            if (!fullNameOperation) return rollbackAndFail("Could not create the FullName synchronization operation.");
            addedOperations.push(fullNameOperation);
        }

        tablesStates.op.push(...addedOperations);
        try {
            utils.unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates));
        } catch (err) {
            for (const operation of addedOperations) {
                const index = tablesStates.op.indexOf(operation);
                if (index >= 0) tablesStates.op.splice(index, 1);
            }
            try { utils.unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates)); } catch (_) {}
            return rollbackAndFail(err?.message ?? "Could not update the employees table state.");
        }

        cleanup();
        await waitForGridInteractionToSettle();

        try {
            utils.unwrapSync(reRenderTable(
                tablesStates[sourceBaseTableId],
                sourceBaseTableId,
                tablesStates,
                tableData,
                registry,
                options
            ));
        } catch (err) {
            return fail(err?.message ?? "Could not re-render the employees table.");
        }

        return {ok: true};
    }

    function onCellEdited(editedCell) {
        if (editedCell !== cell || reverting) return;
        if (!enterPressed) {
            committed = true;
            revertUI();
            cleanup();
            return;
        }

        enterPressed = false;
        void commitEdit(editedCell.getValue?.())
            .then((result) => {
                if (result?.ok === false) return reportAsyncFailure(result);
            })
            .catch(reportAsyncFailure);
    }

    function onCellEditCancelled(cancelledCell) {
        if (cancelledCell === cell) cancelEdit();
    }

    function onEditorKeyDown(evt) {
        if (committed) return;
        if (evt.key === "Enter") enterPressed = true;
        if (evt.key === "Escape") {
            evt.stopPropagation();
            cancelEdit();
        }
    }

    function onGlobalKeyDown(evt) {
        if (committed) return;
        if (evt.key === "Enter") enterPressed = true;
        if (evt.key === "Escape") {
            evt.stopPropagation();
            cancelEdit();
        }
    }

    const bindEditorKeydown = () => {
        const cellEl = cell.getElement?.();
        editorEl = cellEl?.querySelector?.("input, textarea, select, [contenteditable='true']") ?? null;
        if (!editorEl) return false;
        editorEl.addEventListener("keydown", onEditorKeyDown, true);
        editorEl.focus?.();
        editorEl.select?.();
        return true;
    };

    try { table.on("cellEdited", onCellEdited); }
    catch (_) { cleanup(); return fail("Could not bind the cellEdited listener."); }

    try { table.on("cellEditCancelled", onCellEditCancelled); }
    catch (_) { cleanup(); return fail("Could not bind the cellEditCancelled listener."); }

    try { window.addEventListener("keydown", onGlobalKeyDown, true); }
    catch (_) { cleanup(); return fail("Could not bind the editor keyboard listener."); }

    setTimeout(() => {
        if (committed) return;
        try {
            cell.edit?.();
            setTimeout(() => {
                if (!committed && !bindEditorKeydown()) cleanup();
            }, 0);
        } catch (err) {
            cleanup();
            void reportAsyncFailure(err);
        }
    }, 0);

    return {ok: true};
}
