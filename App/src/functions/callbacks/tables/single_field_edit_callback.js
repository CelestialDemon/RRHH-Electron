import {
    isArqueroTable,
    isNonEmptyString,
    isNumeric,
    isObject,
    normalizeValue,
    resolveElementSpecificOptions
} from "../../utilities/type_utilities.js";
import * as utils from "../../utils.js";
import { reRenderTable } from "../actions/render_callbacks.js";
import { makeSetCellValueOpForComposedTable } from "../../operations/generation/mutable_ops.js";
import { updateTableOnTablesStates } from "../../operations/application/operation_application.js";


function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}


function normalizeComparisonValue(value) {
    return String(value ?? "").trim().toLocaleLowerCase();
}


function hasDuplicateRecord(table, currentId, idColumn, duplicateColumns, nextRowData) {
    if (typeof table?.objects !== "function") return false;

    return table.objects().some((candidate) => {
        if (String(candidate?.[idColumn]) === String(currentId)) return false;

        return duplicateColumns.every((columnName) => (
            normalizeComparisonValue(candidate?.[columnName])
                === normalizeComparisonValue(nextRowData[columnName])
        ));
    });
}


/**
 * Create a Tabulator double-click handler for one editable text column.
 *
 * The generated handler accepts changes only with Enter, restores the old value
 * on Escape/blur, prevents duplicate values in the configured uniqueness scope,
 * records an explicit database query, updates local state, and re-renders the grid.
 */
export function createSingleFieldDoubleClickCallback(config) {
    const {
        functionName,
        databaseTableName,
        idColumn,
        editableColumn,
        duplicateColumns = [editableColumn]
    } = isObject(config) ? config : {};

    if (!isNonEmptyString(functionName)) throw new Error("functionName must be a non-empty string.");
    if (!isNonEmptyString(databaseTableName)) throw new Error("databaseTableName must be a non-empty string.");
    if (!isNonEmptyString(idColumn)) throw new Error("idColumn must be a non-empty string.");
    if (!isNonEmptyString(editableColumn)) throw new Error("editableColumn must be a non-empty string.");
    if (!Array.isArray(duplicateColumns) || duplicateColumns.length === 0 || !duplicateColumns.every(isNonEmptyString)) {
        throw new Error("duplicateColumns must be a non-empty array of non-empty strings.");
    }

    const safeFunctionName = functionName.trim();
    const safeDatabaseTableName = databaseTableName.trim();
    const safeIdColumn = idColumn.trim();
    const safeEditableColumn = editableColumn.trim();
    const safeDuplicateColumns = [...new Set(duplicateColumns.map(columnName => columnName.trim()))];
    const requiredRowColumns = [...new Set([safeIdColumn, safeEditableColumn, ...safeDuplicateColumns])];
    const allowedDatabaseColumns = [safeIdColumn, safeEditableColumn];
    const sessionKey = "__editing__";

    return async function onDoubleClickSingleFieldTable(eventArgs, ctx) {
        const fail = (msg) => ({
            ok: false,
            error: {message: `Error in [${safeFunctionName}]: ${msg ?? "Unknown error."}`}
        });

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

        const sourceTable = tablesStates[sourceBaseTableId];
        if (!isArqueroTable(sourceTable)) return fail(`tablesStates.${sourceBaseTableId} must be an Arquero table.`);

        const table = cell.getTable?.();
        const tableId = table?.element?.id;
        if (!tableId) return {ok: true};
        if (tableId !== sourceTableId) return fail("sourceTableId does not match the clicked grid table id.");

        const row = cell.getRow?.();
        const rowKey = row?.getIndex?.();
        const colKey = cell.getField?.();
        if (rowKey == null || !isNonEmptyString(colKey)) return {ok: true};
        if (!isNumeric(rowKey)) return fail("The selected row must have a numeric row index.");

        const normalizedColKey = colKey.trim();
        const blockedColsSet = new Set(blockedCols.map(columnName => String(columnName).trim()));
        if (normalizedColKey !== safeEditableColumn || blockedColsSet.has(normalizedColKey)) return {ok: true};

        const rowData = {...(row.getData?.() ?? {})};
        for (const requiredColumn of requiredRowColumns) {
            if (!Object.prototype.hasOwnProperty.call(rowData, requiredColumn)) {
                return fail(`The selected row is missing column "${requiredColumn}".`);
            }
        }

        const rowId = rowData[safeIdColumn];
        if (!isNumeric(rowId) && !isNonEmptyString(rowId)) {
            return fail(`The selected row has an invalid ${safeIdColumn}.`);
        }
        for (const duplicateColumn of safeDuplicateColumns) {
            if (!isNonEmptyString(rowData[duplicateColumn])) {
                return fail(`The selected row has an invalid ${duplicateColumn} value.`);
            }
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
            const message = resultOrError?.error?.message ?? resultOrError?.message ?? `Unknown ${safeEditableColumn} edit error.`;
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

        const didChange = (left, right) => normalizeValue(left) !== normalizeValue(right);

        async function commitEdit(newValueRaw) {
            if (committed) return {ok: true};
            if (!didChange(oldValue, newValueRaw)) {
                committed = true;
                revertUI();
                cleanup();
                return {ok: true};
            }
            if (!isNonEmptyString(newValueRaw)) return rollbackAndFail(`${safeEditableColumn} cannot be empty.`);

            const newValue = newValueRaw.trim();
            if (!didChange(oldValue, newValue)) {
                committed = true;
                revertUI();
                cleanup();
                return {ok: true};
            }

            const nextRowData = {...rowData, [safeEditableColumn]: newValue};
            if (hasDuplicateRecord(sourceTable, rowId, safeIdColumn, safeDuplicateColumns, nextRowData)) {
                return rollbackAndFail(`A record with the same ${safeDuplicateColumns.join(", ")} already exists.`);
            }
            committed = true;

            let queryParams;
            try {
                if (!window?.api?.db_getUpdateQuery) throw new Error("window.api.db_getUpdateQuery is not available.");
                queryParams = await utils.unwrap(window.api.db_getUpdateQuery({
                    tableName: safeDatabaseTableName,
                    data: {[safeEditableColumn]: newValue},
                    filters: {[safeIdColumn]: rowId},
                    allowedCols: allowedDatabaseColumns
                }));
            } catch (err) {
                return rollbackAndFail(err?.message ?? `Could not build the ${safeDatabaseTableName} update query.`);
            }

            const groupId = utils.createOperationGroupId();
            let opId;
            try {
                opId = tablesStates.getOpCounter();
            } catch (err) {
                return rollbackAndFail(err?.message ?? "Could not generate the edit operation identifier.");
            }
            if (!isNonEmptyString(groupId) || !isNumeric(opId)) return rollbackAndFail("Could not generate valid operation identifiers.");

            const operation = makeSetCellValueOpForComposedTable(
                groupId,
                opId,
                sourceBaseTableId,
                rowKey,
                safeEditableColumn,
                oldValue,
                newValue,
                rowData,
                [queryParams]
            );
            if (!operation) return rollbackAndFail("Could not create the edit operation.");

            tablesStates.op.push(operation);
            try {
                utils.unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates));
            } catch (err) {
                const operationIndex = tablesStates.op.indexOf(operation);
                if (operationIndex >= 0) tablesStates.op.splice(operationIndex, 1);
                try { utils.unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates)); } catch (_) {}
                return rollbackAndFail(err?.message ?? `Could not update the ${sourceBaseTableId} table state.`);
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
                return fail(err?.message ?? `Could not re-render the ${sourceBaseTableId} table.`);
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
    };
}
