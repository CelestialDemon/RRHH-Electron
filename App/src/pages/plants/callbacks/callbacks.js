import {
    isObject,
    isNonEmptyString,
    isNumeric,
    isArqueroTable,
    normalizeValue,
    resolveElementSpecificOptions
} from "../../../functions/utilities/type_utilities.js";
import { createOperationGroupId, unwrap, unwrapSync, fail, failCatch } from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeSetCellValueOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";



/**
 * Helper function to get the plant code from a row.
 * @param {Object} rowData 
 * @param {String} rowLabel 
 * @returns {String} the plant code extracted from the row.
 */
function getPlantCodeFromRow(rowData, rowLabel) {
    let plantCode = rowData?.plantCode;

    if (!isNumeric(plantCode) && !isNonEmptyString(plantCode)) {
        throw new Error(`Selected row ${rowLabel} is missing a valid plantCode.`);
    }

    plantCode = String(plantCode);
    if (!isNonEmptyString(plantCode)) {
        throw new Error(`Selected row ${rowLabel} has an invalid plantCode.`);
    }

    return plantCode;
};


/**
 * Function to check if the inserted value in the country and city columns is valid or not.
 * 
 * @param {String} colKey name of the column (e.g., "country" or "city")
 * @param {String} rawValue value of the new insertion
 * @param {Object} oldRowData the previous data of the row before the insertion
 * 
 * @returns {boolean} true if the input parameter is valid, otherwise an error is thrown.
 */
function checkPlantTableInputParameter(colKey, rawValue, rowData){
    // validate the oldRowData
    if (!isObject(rowData)) {
        throw new Error(`Old row data must be a valid object.`);
    }; 
    
    // cols that are going to be required by the plant table
    const requiredCols = ["plantCode", "plantName", "country", "city"];
    for (const col of requiredCols) {
        if (!Object.prototype.hasOwnProperty.call(rowData, col)) {
            throw new Error(`Old row data is missing required column "${col}".`);
        }
    };
    
    if (!isNonEmptyString(colKey)) {
        throw new Error(`Column key must be a non-empty string.`);
    }
    if (!isNonEmptyString(rawValue)) {
        throw new Error(`Raw value for column "${colKey}" must be a non-empty string.`);
    }

    // trim both
    colKey = colKey.trim();
    const trimmedValue = rawValue.trim();

    if (colKey === "country" || colKey === "city") {
        const locationApi = globalThis.api;
        if (!locationApi) throw new Error("Location validation API is not available.");

        if (colKey === "country") {
            if (typeof locationApi.isValidCountryName !== "function" || !locationApi.isValidCountryName(trimmedValue)) {
                throw new Error(`Raw value for column "country" must be a valid country.`);
            }
        }

        if (colKey === "city") {
            const country = rowData.country.trim();
            if (!isNonEmptyString(country)) {
                throw new Error(`Country must be a non-empty string when validating city.`);
            }

            const countryCode = locationApi.getCountryCodeFromName?.(country);
            if (!isNonEmptyString(countryCode) || !locationApi.isValidCity?.(trimmedValue, countryCode)) {
                throw new Error(`Raw value for column "city" must be a valid city.`);
            }
        }
    }

    return true;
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


function normalizePlantComparisonValue(value) {
    return String(value ?? "").trim().toLocaleLowerCase();
}


function hasDuplicatePlantLocation(plantsTable, currentPlantCode, nextRowData) {
    if (typeof plantsTable?.objects !== "function") return false;

    const nextPlantName = normalizePlantComparisonValue(nextRowData.plantName);
    const nextCountry = normalizePlantComparisonValue(nextRowData.country);
    const nextCity = normalizePlantComparisonValue(nextRowData.city);

    return plantsTable.objects().some((rowData) => {
        if (String(rowData?.plantCode) === String(currentPlantCode)) return false;

        return normalizePlantComparisonValue(rowData?.plantName) === nextPlantName
            && normalizePlantComparisonValue(rowData?.country) === nextCountry
            && normalizePlantComparisonValue(rowData?.city) === nextCity;
    });
}


/**
 * Open an editor for plantName, country, or city on a plants-table double-click.
 * Changes are accepted only with Enter and recorded as a pending database-backed
 * operation. Escape or blur restores the original value.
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
export async function onDoubleClickPlantsTable(eventArgs, ctx) {
    const functionName = "onDoubleClickPlantsTable";
    const sessionKey = "__editing__";
    const editableColumns = new Set(["plantName", "country", "city"]);          // define the columns that are going to be editable.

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

    if (!isNonEmptyString(sourceTableId)) return fail(functionName, "sourceTableId must be a non-empty string.");
    if (!isNonEmptyString(sourceBaseTableId)) return fail(functionName, "sourceBaseTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "tablesStates must contain an op array and getOpCounter() function.");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) {
        return fail(functionName, "tableData must contain bases and views objects.");
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail(functionName, "registry must provide getGrid().");

    sourceTableId = sourceTableId.trim();
    sourceBaseTableId = sourceBaseTableId.trim();
    blockedCols = Array.isArray(blockedCols) ? blockedCols : [];
    options = isObject(options) ? options : {};

    const plantsTable = tablesStates[sourceBaseTableId];
    if (!isArqueroTable(plantsTable)) return fail(functionName, `tablesStates.${sourceBaseTableId} must be an Arquero table.`);

    const table = cell.getTable?.();
    const tableId = table?.element?.id;
    if (!tableId) return {ok: true};
    if (tableId !== sourceTableId) return fail(functionName, "sourceTableId does not match the clicked grid table id.");

    const row = cell.getRow?.();
    const rowKey = row?.getIndex?.();
    const colKey = cell.getField?.();
    if (rowKey == null || !isNonEmptyString(colKey)) return {ok: true};
    if (!isNumeric(rowKey)) return fail(functionName, "The selected plant row must have a numeric row index.");

    const normalizedColKey = colKey.trim();
    const blockedColsSet = new Set(blockedCols.map((col) => String(col).trim()));
    if (!editableColumns.has(normalizedColKey) || blockedColsSet.has(normalizedColKey)) return {ok: true};

    const rowData = {...(row.getData?.() ?? {})};
    for (const requiredColumn of ["plantCode", "plantName", "country", "city"]) {
        if (!Object.prototype.hasOwnProperty.call(rowData, requiredColumn)) {
            return fail(functionName, `The selected plant row is missing column "${requiredColumn}".`);
        }
    }
    if ((!isNumeric(rowData.plantCode) && !isNonEmptyString(rowData.plantCode)) || !isNonEmptyString(rowData.plantName) || !isNonEmptyString(rowData.country) || !isNonEmptyString(rowData.city)) {
        return fail(functionName, "The selected plant row must contain valid plantCode, plantName, country, and city values.");
    }


    let plantCode;
    try {
        plantCode = getPlantCodeFromRow(rowData, "clicked");
    } catch (err) {
        return failCatch(functionName, err?.message);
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
        return fail(functionName, msg);
    };

    const reportAsyncFailure = async (resultOrError) => {
        const message = resultOrError?.error?.message ?? resultOrError?.message ?? "Unknown plant edit error.";
        console.error(message, resultOrError);
        if (showChangeDialogs && window?.api?.showErrorDialog) {
            try { await unwrap(window.api.showErrorDialog(message)); } catch (_) {}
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
        if (!isNonEmptyString(newValueRaw)) return rollbackAndFail("Plant values cannot be empty.");

        const newValue = newValueRaw.trim();
        if (!didChange(oldValue, newValue)) {
            committed = true;
            revertUI();
            cleanup();
            return {ok: true};
        }

        // checke if the new value is a valid one.
        try{
            checkPlantTableInputParameter(normalizedColKey, newValue, rowData);
        }catch(err){
            return rollbackAndFail(err?.message ?? "Invalid new value.");
        }

        const nextRowData = {...rowData, [normalizedColKey]: newValue};
        if (hasDuplicatePlantLocation(plantsTable, plantCode, nextRowData)) {
            return rollbackAndFail("A plant with the same plant name, country, and city already exists.");
        }
        
        committed = true;

        let queryParams;
        try {
            if (!window?.api?.db_getUpdateQuery) throw new Error("window.api.db_getUpdateQuery is not available.");
            queryParams = await unwrap(window.api.db_getUpdateQuery({
                tableName: "plants",
                data: {
                    [normalizedColKey]: newValue,
                },
                filters: {plantCode},
                allowedCols: ["plantCode", "plantName", "country", "city"]
            }));
        } catch (err) {
            return rollbackAndFail(err?.message ?? "Could not build the plant update query for plantCode: " + plantCode);
        }

        const groupId = createOperationGroupId();
        let editOpId;
        try {
            editOpId = tablesStates.getOpCounter();
        } catch (err) {
            return rollbackAndFail(err?.message ?? "Could not generate the plant edit operation identifier.");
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
        if (!editOperation) return rollbackAndFail("Could not create the plant edit operation.");

        tablesStates.op.push(editOperation);
        try {
            unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates));
        } catch (err) {
            const operationIndex = tablesStates.op.indexOf(editOperation);
            if (operationIndex >= 0) tablesStates.op.splice(operationIndex, 1);
            try { unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates)); } catch (_) {}
            return rollbackAndFail(err?.message ?? "Could not update the plants table state.");
        }

        cleanup();
        await waitForGridInteractionToSettle();

        try {
            unwrapSync(reRenderTable(
                tablesStates[sourceBaseTableId],
                sourceBaseTableId,
                tablesStates,
                tableData,
                registry,
                options
            ));
        } catch (err) {
            return failCatch(functionName, err?.message ?? "Could not re-render the plants table.");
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
    catch (_) { cleanup(); return fail(functionName, "Could not bind the cellEdited listener."); }

    try { table.on("cellEditCancelled", onCellEditCancelled); }
    catch (_) { cleanup(); return fail(functionName, "Could not bind the cellEditCancelled listener."); }

    try { window.addEventListener("keydown", onGlobalKeyDown, true); }
    catch (_) { cleanup(); return fail(functionName, "Could not bind the editor keyboard listener."); }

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
