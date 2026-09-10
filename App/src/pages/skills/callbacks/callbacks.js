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
import { deleteSkillQueryParams } from "../../../functions/callbacks/actions/CRUD_callbacks.js";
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

function getSkillIdFromRow(rowData, rowLabel) {
    let skillId = rowData?.skillId;

    if (!isNumeric(skillId) && !isNonEmptyString(skillId)) {
        throw new Error(`Selected row ${rowLabel} is missing a valid skillId.`);
    }

    skillId = Number(skillId);
    if (!Number.isInteger(skillId) || skillId <= 0) {
        throw new Error(`Selected row ${rowLabel} has an invalid skillId.`);
    }

    return skillId;
}

function getDeleteSkillBatch(deleteQueryParamsResult, rowLabel) {
    if (!isObject(deleteQueryParamsResult) || deleteQueryParamsResult.ok !== true) {
        throw new Error(deleteQueryParamsResult?.error?.message ?? `Could not build delete query params for ${rowLabel}.`);
    }

    const batch = Array.isArray(deleteQueryParamsResult.data)
        ? deleteQueryParamsResult.data
        : deleteQueryParamsResult.result;

    return normalizeQueryParamsBatch(batch, rowLabel);
}


/**
 * Remove the selected skill records from the skills table.
 *
 * Workflow:
 * 1. Stops the click event and validates the shared table state, table data,
 *    registry, metadata, behaviors, and optional UI parameters.
 * 2. Reads the selected Tabulator rows from the skills grid. If no rows are
 *    selected, it shows an error dialog and exits without mutating state.
 * 3. Extracts and validates each selected row's data, including `skillId`.
 * 4. Builds the delete query batch for each selected row using
 *    `deleteSkillQueryParams` from `CRUD_callbacks.js`.
 * 5. Creates one composed-table `remove-row` operation per selected row, storing
 *    each delete query batch in the operation payload for later commit.
 * 6. Pushes the remove operations into `tablesStates.op`, recomputes
 *    `tablesStates[skillsTableId]` from the init table plus pending mutations,
 *    and refreshes the rendered grid so active filters stay in sync.
 *
 * @param {MouseEvent} e click event from the remove button in the skills table.
 * @param {String} skillsTableId id of the loaded skills table in `tablesStates`, `tableData`, and the grid registry.
 * @param {Object} tableData base/view rendering metadata for the page. Must contain `bases` and `views` objects.
 * @param {Object} tablesStates shared table-state object containing `op`, `getOpCounter`, `skillsTableId`, and `Init${skillsTableId}`.
 * @param {Object} registry grid registry used to read the Tabulator instance for `skillsTableId`.
 * @param {Object} tablesInformation table metadata used by refresh/render helpers.
 * @param {Object} behaviors table behavior configuration used when refreshing the grid.
 * @param {Object} [cssClasses={}] optional CSS class mapping forwarded to the refresh workflow.
 * @param {Array} [syncElementInstructions=[]] optional UI synchronization instructions forwarded to the refresh workflow.
 * @param {Object} [options={}] optional render, refresh, and dialog options forwarded to downstream helpers.
 *
 * @returns {Promise<{ok: true, data?: {removedRows: Number, operations: Object[]}} | {ok: false, error: {message: String}}>} standard async callback response.
 */
export async function onClickRemoveSkills(e, skillsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}) {
    const functionName = "onClickRemoveSkills";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(skillsTableId)) return fail("skillsTableId must be a non-empty string.");
    skillsTableId = skillsTableId.trim();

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

    const skills = tablesStates[skillsTableId];
    if (!isArqueroTable(skills)) {
        const title = "Load skills table first";
        const message = "No skills table is currently loaded.";
        const detail = "Please load the skills table before trying to remove a skill.";
        await utils.unwrap(window.api.showErrorDialog(message, detail, title));
        return {ok: true};
    }

    const initSkills = tablesStates[`Init${skillsTableId}`];
    if (!isArqueroTable(initSkills)) return fail(`tablesStates.Init${skillsTableId} must be a valid Arquero table.`);

    const tableColumns = skills.columnNames();
    if (!tableColumns.includes("skillId")) return fail('The skills table must contain a "skillId" column.');

    let selectedRowData;
    try {
        const grid = utils.unwrapSync(registry.getGrid(skillsTableId));
        if (!grid) return fail(`No grid found in registry for table id "${skillsTableId}".`);

        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];
        if (selectedRows.length === 0) {
            const title = "No skill selected";
            const message = "Select one or more skills before removing them.";
            const detail = "Click the row or rows in the Skills table, then press the remove button again.";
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

    const confirmationDetails = selectedRowData
        .slice(0, 10)
        .map((rowData) => {
            const skillId = rowData.skillId ?? "";
            const skillName = rowData.skillName ?? "";
            const skillGroup = rowData.skillGroup ?? "";
            return `skillId: ${skillId} | skillName: ${skillName} | skillGroup: ${skillGroup}`;
        });

    if (selectedRowData.length > confirmationDetails.length) {
        confirmationDetails.push(`...and ${selectedRowData.length - confirmationDetails.length} more.`);
    }

    try {
        const title = selectedRowData.length === 1 ? "Remove skill" : "Remove skills";
        const message = selectedRowData.length === 1
            ? "Are you sure you want to remove the selected skill?"
            : "Are you sure you want to remove the selected skills?";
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
        const seenSkillIds = new Set();

        for (let index = 0; index < selectedRowData.length; index += 1) {
            const rowData = selectedRowData[index];
            const rowLabel = `#${index + 1}`;
            const skillId = getSkillIdFromRow(rowData, rowLabel);

            if (seenSkillIds.has(skillId)) continue;
            seenSkillIds.add(skillId);

            const objectColumnsValues = getRowDataForCurrentTable(rowData, tableColumns, rowLabel);
            const deleteBatchResult = await deleteSkillQueryParams(skillId, false);
            const queryParamsArray = getDeleteSkillBatch(deleteBatchResult, rowLabel);

            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) throw new Error(`Generated opId for selected row ${rowLabel} is not numeric.`);

            const op = makeRemoveRowOpForComposedTable(groupId, opId, skillsTableId, objectColumnsValues, queryParamsArray);
            if (!isObject(op)) throw new Error(`Could not create the remove-row operation for selected row ${rowLabel}.`);

            operations.push(op);
        }

        if (operations.length === 0) return fail("No valid selected skill rows were found to remove.");

        tablesStates.op.push(...operations);
        utils.unwrapSync(updateTableOnTablesStates(skillsTableId, tablesStates));
    } catch (err) {
        for (const op of operations) {
            const index = tablesStates.op.indexOf(op);
            if (index >= 0) tablesStates.op.splice(index, 1);
        }

        try {
            utils.unwrapSync(updateTableOnTablesStates(skillsTableId, tablesStates));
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
        utils.unwrapSync(updateTableOnTablesStates(skillsTableId, tablesStates));
        utils.unwrapSync(reRenderTable(tablesStates[skillsTableId], skillsTableId, tablesStates, tableData, registry, options));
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


export const onDoubleClickSkillsTable = createSingleFieldDoubleClickCallback({
    functionName: "onDoubleClickSkillsTable",
    databaseTableName: "skills",
    idColumn: "skillId",
    editableColumn: "skillName",
    duplicateColumns: ["skillName", "skillGroup"]
});
