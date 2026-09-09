/**
 * Callbacks used by the hierarchy page to manage position relationships.
 *
 * `linkSupervisorPositionToSupervisedPosition` creates hierarchy edges for the
 * selected positions. `unlinkSupervisorPositionToSupervisedPosition` validates
 * the inverse selection workflow, records one removable operation per existing
 * edge, and recomputes the hierarchy table from its initial state.
 */

import { insertHierarchyQueryParams } from "../../../queries/INSERT/queryWrappers.js";
import { deleteHierarchyForSupervisorAndSupervisedPositionIdQueryParams } from "../../../queries/DELETE/queryWrappers.js";
import {
    isObject,
    isNonEmptyString,
    isNumeric,
    isArqueroTable,
    isValidQueryParams,
    valuesMatch,
    normalizePositiveInteger,
    requireNonEmptyString
} from "../../../functions/utilities/type_utilities.js";
import {unwrap, unwrapSync} from "../../../functions/utils.js";
import { checkRecordExistsByColumns } from "../../../functions/arquero_pipelines.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import {
    makeInsertRowOpForComposedTable,
    makeRemoveRowOpForComposedTable
} from "../../../functions/operations/generation/mutable_ops.js";
import { createOperationGroupId } from "../../../functions/utilities/operation_utilities.js";
import {
    validateColumns
} from "../../../functions/utilities/arquero_utilities.js";
import { getSelectedRowData } from "../../../functions/utilities/grid_utilities.js";

/**
 * Normalize an error-like value into a readable message.
 *
 * @param {String|Error|any} error Error-like value.
 * @returns {String} Human-readable error message.
 */
const getErrorMessage = (error) => isNonEmptyString(error) ? error.trim() : (error?.message ?? "Unknown error.");

/**
 * Build the standard failure response for validation errors.
 *
 * @param {String} functionName Function where the error happened.
 * @param {String|Error|any} error Error-like value.
 * @returns {{ok: false, error: {message: String}}} Standard failure response.
 */
const fail = (functionName, error) => ({ok: false, error: {message: `Error in [${functionName}]: ${getErrorMessage(error)}`}});

/**
 * Build the standard failure response for caught exceptions.
 *
 * @param {String} functionName Function where the exception was caught.
 * @param {String|Error|any} error Error-like value.
 * @returns {{ok: false, error: {message: String}}} Standard failure response.
 */
const failCatch = (functionName, error) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${getErrorMessage(error)}`}});

/**
 * Show a hierarchy relationship error dialog when the renderer API is available.
 *
 * @param {String} message Main dialog message.
 * @param {String} [detail=""] Optional detailed message.
 * @param {String} [title="Error linking supervised position to supervisor position"] Dialog title.
 * @returns {Promise<{ok: true}>} Standard success response after the dialog attempt.
 */
async function showLinkError(message, detail = "", title = "Error linking supervised position to supervisor position") {
    if (globalThis.window?.api?.showErrorDialog) {
        await unwrap(window.api.showErrorDialog(message, detail, title));
    }

    return {ok: true};
}


/**
 * Show a hierarchy relationship success dialog when the renderer API is available.
 *
 * @param {String} message Main dialog message.
 * @param {String} [detail=""] Optional detailed message.
 * @param {String} [title="Supervised position linked to Supervisor Position"] Dialog title.
 * @returns {Promise<{ok: true}>} Standard success response after the dialog attempt.
 */
async function showLinkSuccess(message, detail = "", title = "Supervised position linked to Supervisor Position") {
    if (globalThis.window?.api?.showSuccessDialog) {
        await unwrap(window.api.showSuccessDialog(message, detail, title));
    }

    return {ok: true};
}


/**
 * Unwrap generated query params and validate the standard `{sql, params}` shape.
 *
 * @param {{ok: boolean, data?: Object, error?: Object}} queryParamsResult Standard result from a query-wrapper function.
 * @param {String} label Operation label used in validation errors.
 * @returns {Object} Valid query params object.
 * @throws {Error} Throws when unwrap fails or query params are invalid.
 */
function unwrapAndValidateQueryParams(queryParamsResult, label) {
    const queryParams = unwrapSync(queryParamsResult);
    if (!isValidQueryParams(queryParams)) throw new Error(`Generated query params for ${label} are not valid.`);

    return queryParams;
}

/**
 * Create an insert operation for a composed table after validating query params and operation id.
 *
 * @param {String} groupId Operation group id.
 * @param {Object} tablesStates Shared table state object with `getOpCounter`.
 * @param {String} tableId Target table id.
 * @param {Object} row Row object to insert into the in-memory table.
 * @param {Object[]} queryParamsArray Database query params executed for this operation.
 * @param {String} label Operation label used in validation errors.
 * @returns {Object} Insert-row operation object.
 * @throws {Error} Throws when query params, op id, or operation creation are invalid.
 */
function makeComposedInsertOperation(groupId, tablesStates, tableId, row, queryParamsArray, label) {
    if (!Array.isArray(queryParamsArray) || !queryParamsArray.every(isValidQueryParams)) {
        throw new Error(`queryParamsArray for ${label} contains invalid query params.`);
    }

    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) throw new Error(`Generated opId for ${label} is not numeric.`);

    const op = makeInsertRowOpForComposedTable(groupId, opId, tableId, row, queryParamsArray, true);
    if (!isObject(op)) throw new Error(`Could not create insert-row operation for ${label}.`);

    return op;
}

/**
 * Create a remove operation for a composed table after validating query params and operation id.
 *
 * @param {String} groupId Operation group id.
 * @param {Object} tablesStates Shared table state object with `getOpCounter`.
 * @param {String} tableId Target table id.
 * @param {Object} row Row object that identifies the in-memory row to remove.
 * @param {Object[]} queryParamsArray Database query params executed for this operation.
 * @param {String} label Operation label used in validation errors.
 * @returns {Object} Remove-row operation object.
 * @throws {Error} Throws when query params, op id, or operation creation are invalid.
 */
function makeComposedRemoveOperation(groupId, tablesStates, tableId, row, queryParamsArray, label) {
    if (!Array.isArray(queryParamsArray) || !queryParamsArray.every(isValidQueryParams)) {
        throw new Error(`queryParamsArray for ${label} contains invalid query params.`);
    }

    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) throw new Error(`Generated opId for ${label} is not numeric.`);

    const op = makeRemoveRowOpForComposedTable(groupId, opId, tableId, row, queryParamsArray);
    if (!isObject(op)) throw new Error(`Could not create remove-row operation for ${label}.`);

    return op;
}


/**
 * Build the in-memory hierarchy row for one supervisor-supervised pair.
 *
 * The hierarchy table may contain only its two database keys or may also contain
 * denormalized display columns returned by the hierarchy-details query. This
 * helper inspects the actual table schema and maps the selected position fields
 * to whichever hierarchy columns are present. Optional department ids are kept
 * as `null` when the position grids do not expose them.
 *
 * @param {Object} hierarchy Arquero hierarchy table whose columns define the row shape.
 * @param {Object} supervisorPositionData Selected supervisor-position row.
 * @param {Object} supervisedPositionData Selected supervised-position row.
 * @param {Number} supervisorPositionId Normalized supervisor position id.
 * @param {Number} supervisedPositionId Normalized supervised position id.
 * @returns {Object} Row shaped for insertion into the current hierarchy table.
 * @throws {Error} Throws when a required display value is missing or the schema contains an unsupported column.
 */
function buildHierarchyRow(
    hierarchy,
    supervisorPositionData,
    supervisorPositionId,
    supervisedPositionData,
    supervisedPositionId
) {
    const optionalPositionId = (value, fieldName) => (
        value == null || value === "" ? null : normalizePositiveInteger(value, fieldName)
    );
    const valueResolvers = {
        supervisorPositionId: () => supervisorPositionId,
        supervisorPositionName: () => requireNonEmptyString(supervisorPositionData.positionName, "supervisor positionName"),
        supervisorDepartmentId: () => optionalPositionId(supervisorPositionData.departmentId, "supervisor departmentId"),
        supervisorDepartmentName: () => requireNonEmptyString(supervisorPositionData.departmentName, "supervisor departmentName"),
        supervisorPlantCode: () => requireNonEmptyString(supervisorPositionData.plantCode, "supervisor plantCode"),
        supervisorCountry: () => requireNonEmptyString(supervisorPositionData.country, "supervisor country"),
        supervisedPositionId: () => supervisedPositionId,
        supervisedPositionName: () => requireNonEmptyString(supervisedPositionData.positionName, "supervised positionName"),
        supervisedDepartmentId: () => optionalPositionId(supervisedPositionData.departmentId, "supervised departmentId"),
        supervisedDepartmentName: () => requireNonEmptyString(supervisedPositionData.departmentName, "supervised departmentName"),
        supervisedPlantCode: () => requireNonEmptyString(supervisedPositionData.plantCode, "supervised plantCode"),
        supervisedCountry: () => requireNonEmptyString(supervisedPositionData.country, "supervised country")
    };

    const hierarchyRow = {};
    for (const columnName of hierarchy.columnNames()) {
        if (columnName === "_id" || columnName === "_search") continue;
        const resolveValue = valueResolvers[columnName];
        if (typeof resolveValue !== "function") {
            throw new Error(`Cannot build hierarchy value for unsupported column "${columnName}".`);
        }
        hierarchyRow[columnName] = resolveValue();
    }

    if (!("supervisorPositionId" in hierarchyRow) || !("supervisedPositionId" in hierarchyRow)) {
        throw new Error("The hierarchy row must contain supervisorPositionId and supervisedPositionId.");
    }

    return hierarchyRow;
}


/**
 * Link one or more supervised positions to one supervisor position.
 *
 * Workflow:
 * 1. Validate the table ids, shared state, registry, loaded Arquero tables,
 *    hierarchy init table, and composite hierarchy columns.
 * 2. Read the selected grids and require exactly one supervisor position plus
 *    at least one supervised position.
 * 3. Normalize the selected `positionId` values and discard duplicate
 *    supervised-position selections.
 * 4. Compare every selected pair with the current hierarchy table, separating
 *    missing edges from positions that are already linked.
 * 5. Return without operations when all pairs already exist. For a mixed
 *    selection, ask whether the missing subset should be linked.
 * 6. Build each missing in-memory hierarchy row from the selected position
 *    metadata, while adapting the row to the current hierarchy table schema.
 * 7. Generate the two-id hierarchy INSERT query and one composed insert-row
 *    operation for every missing edge.
 * 8. Append the batch and recompute the hierarchy table from its init table;
 *    restore the operation buffer and counter if generation or replay fails.
 *
 * @param {String} supervisorPositionsTableName Name of the table whose grid supplies the supervisor position.
 * @param {String} supervisedPositionsTableName Name of the table whose grid supplies supervised positions.
 * @param {String} hierarchyTableName Name of the hierarchy table in `tablesStates`.
 * @param {Object} tablesStates Shared table state and pending-operation buffer.
 * @param {Object} registry Registry used to retrieve the two selectable grids.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: String}}>} Standard callback response.
 */
export async function linkSupervisorPositionToSupervisedPosition(
    supervisorPositionsTableName,
    supervisedPositionsTableName,
    hierarchyTableName,
    tablesStates,
    registry
) {
    const functionName = "linkSupervisorPositionToSupervisedPosition";

    if (!isNonEmptyString(supervisorPositionsTableName)) return fail(functionName, "supervisorPositionsTableName must be a non-empty string.");
    if (!isNonEmptyString(supervisedPositionsTableName)) return fail(functionName, "supervisedPositionsTableName must be a non-empty string.");
    if (!isNonEmptyString(hierarchyTableName)) return fail(functionName, "hierarchyTableName must be a non-empty string.");

    supervisorPositionsTableName = supervisorPositionsTableName.trim();
    supervisedPositionsTableName = supervisedPositionsTableName.trim();
    hierarchyTableName = hierarchyTableName.trim();

    if (!isObject(tablesStates)) return fail(functionName, "tablesStates must be an object.");
    if (!isObject(registry)) return fail(functionName, "registry must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail(functionName, "tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, "tablesStates must have a getOpCounter function.");
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) {
        return fail(functionName, "registry must have getGrid and getGridUnsafe functions.");
    }

    const supervisorPositions = tablesStates[supervisorPositionsTableName];
    const supervisedPositions = tablesStates[supervisedPositionsTableName];
    const hierarchy = tablesStates[hierarchyTableName];

    if (!isArqueroTable(supervisorPositions)) return fail(functionName, "supervisorPositions must be an Arquero table.");
    if (!isArqueroTable(supervisedPositions)) return fail(functionName, "supervisedPositions must be an Arquero table.");
    if (!isArqueroTable(hierarchy)) return fail(functionName, "hierarchy must be an Arquero table.");

    const initHierarchyTableName = `Init${hierarchyTableName}`;
    if (!isArqueroTable(tablesStates[initHierarchyTableName])) {
        return fail(functionName, `tablesStates.${initHierarchyTableName} must be an Arquero table.`);
    }

    try {
        validateColumns(supervisorPositions, ["positionId"], supervisorPositionsTableName);
        validateColumns(supervisedPositions, ["positionId"], supervisedPositionsTableName);
        validateColumns(hierarchy, ["supervisorPositionId", "supervisedPositionId"], hierarchyTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    let supervisorPositionsGrid;
    let supervisedPositionsGrid;
    try {
        supervisorPositionsGrid = unwrapSync(registry.getGrid(supervisorPositionsTableName));
        supervisedPositionsGrid = unwrapSync(registry.getGrid(supervisedPositionsTableName));
    } catch (err) {
        return failCatch(functionName, err);
    }

    let selectedSupervisorPositionRows;
    let selectedSupervisedPositionRows;
    try {
        selectedSupervisorPositionRows = getSelectedRowData(supervisorPositionsGrid, supervisorPositionsTableName);
        selectedSupervisedPositionRows = getSelectedRowData(supervisedPositionsGrid, supervisedPositionsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    if (selectedSupervisorPositionRows.length === 0) {
        return await showLinkError(
            "Select one supervisor position before linking supervised positions.",
            "Click a single row in the Supervisor Positions table, then try again."
        );
    }
    if (selectedSupervisorPositionRows.length > 1) {
        return await showLinkError(
            "Only one supervisor position can be selected.",
            "Clear the extra selected supervisor rows and keep only the target supervisor position."
        );
    }
    if (selectedSupervisedPositionRows.length === 0) {
        return await showLinkError(
            "Select one or more supervised positions before linking.",
            "Click the supervised position rows you want to link to the selected supervisor position."
        );
    }

    const supervisorPositionData = selectedSupervisorPositionRows[0];
    let supervisorPositionId;
    let supervisedPositionsData;
    const existingHierarchyLinks = [];
    const missingHierarchyLinks = [];

    try {
        supervisorPositionId = normalizePositiveInteger(supervisorPositionData.positionId, "supervisorPositionId");

        const seenSupervisedPositionIds = new Set();
        supervisedPositionsData = [];
        for (const row of selectedSupervisedPositionRows) {
            const positionId = normalizePositiveInteger(row.positionId, "supervisedPositionId");
            if (seenSupervisedPositionIds.has(positionId)) continue;

            seenSupervisedPositionIds.add(positionId);
            supervisedPositionsData.push({...row, positionId});
        }

        for (const supervisedPositionData of supervisedPositionsData) {
            const supervisedPositionId = supervisedPositionData.positionId;
            const hierarchyLinkExists = unwrapSync(checkRecordExistsByColumns(
                hierarchy,
                {supervisorPositionId, supervisedPositionId},
                ["supervisorPositionId", "supervisedPositionId"]
            ));

            (hierarchyLinkExists ? existingHierarchyLinks : missingHierarchyLinks).push(supervisedPositionData);
        }
    } catch (err) {
        return await showLinkError(
            "The selected rows cannot be linked.",
            err?.message ?? "The selected supervisor or supervised positions are missing required ids."
        );
    }

    if (missingHierarchyLinks.length === 0) {
        await showLinkSuccess(
            "No new hierarchy links were created.",
            "All selected supervised positions are already linked to this supervisor position.",
            "Hierarchy links already exist"
        );

        return {
            ok: true,
            data: {
                groupId: null,
                operations: [],
                linkedHierarchyLinks: 0,
                skippedHierarchyLinks: existingHierarchyLinks.length
            }
        };
    }

    if (existingHierarchyLinks.length > 0 && globalThis.window?.api?.showCommitValidationDialog) {
        const existingPositionIds = existingHierarchyLinks.map(({positionId}) => positionId).join(", ");
        let confirmed;

        try {
            confirmed = await unwrap(window.api.showCommitValidationDialog(
                "Some selected positions are already linked. Continue with the missing links?",
                [
                    `Hierarchy links to create: ${missingHierarchyLinks.length}.`,
                    `Already linked positions (${existingHierarchyLinks.length}): ${existingPositionIds}.`
                ].join("\n"),
                "Confirm partial hierarchy link"
            ));
        } catch (err) {
            return failCatch(functionName, err);
        }

        if (!confirmed) {
            return {
                ok: true,
                data: {
                    groupId: null,
                    operations: [],
                    linkedHierarchyLinks: 0,
                    skippedHierarchyLinks: existingHierarchyLinks.length,
                    cancelled: true
                }
            };
        }
    }

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) return fail(functionName, "Could not generate a valid operation group id.");

    const previousOpCounter = Number.isInteger(tablesStates.opCounter) ? tablesStates.opCounter : 0;
    const operations = [];
    try {
        for (const missingLink of missingHierarchyLinks) {
            const supervisedPositionId = missingLink.positionId;
            const hierarchyRow = buildHierarchyRow(
                hierarchy,
                supervisorPositionData,
                supervisorPositionId,
                missingLink,
                supervisedPositionId
            );
            const label = `hierarchy link supervisorPositionId=${supervisorPositionId}, supervisedPositionId=${supervisedPositionId}`;
            const insertQueryParams = unwrapAndValidateQueryParams(
                insertHierarchyQueryParams(supervisorPositionId, supervisedPositionId),
                label
            );
            const operation = makeComposedInsertOperation(
                groupId,
                tablesStates,
                hierarchyTableName,
                hierarchyRow,
                [insertQueryParams],
                label
            );

            operations.push(operation);
        }
    } catch (err) {
        tablesStates.opCounter = previousOpCounter;
        return failCatch(functionName, err);
    }

    const previousOpLength = tablesStates.op.length;
    try {
        tablesStates.op.push(...operations);
        unwrapSync(updateTableOnTablesStates(hierarchyTableName, tablesStates));
    } catch (err) {
        tablesStates.op.splice(previousOpLength);
        tablesStates.opCounter = previousOpCounter;

        try {
            unwrapSync(updateTableOnTablesStates(hierarchyTableName, tablesStates));
        } catch (_) {}

        return failCatch(functionName, err);
    }

    await showLinkSuccess(
        missingHierarchyLinks.length === 1
            ? "The hierarchy link was created."
            : "The hierarchy links were created.",
        [
            `Created hierarchy links: ${missingHierarchyLinks.length}.`,
            `Already linked positions skipped: ${existingHierarchyLinks.length}.`
        ].join("\n"),
        missingHierarchyLinks.length === 1
            ? "Supervised position linked"
            : "Supervised positions linked"
    );

    return {
        ok: true,
        data: {
            groupId,
            operations,
            linkedHierarchyLinks: missingHierarchyLinks.length,
            skippedHierarchyLinks: existingHierarchyLinks.length
        }
    };
}


/**
 * Unlink one or more supervised positions from one supervisor position.
 *
 * Workflow:
 * 1. Validate the table ids, shared state, registry, loaded Arquero tables,
 *    hierarchy init table, and the columns used by the callback.
 * 2. Read the selected grid rows and require exactly one supervisor position
 *    plus at least one supervised position.
 * 3. Normalize the selected `positionId` values and discard duplicate
 *    supervised-position selections so an edge is never removed twice.
 * 4. Compare each composite hierarchy key with the current hierarchy table,
 *    separating existing edges from positions that are already unlinked and
 *    retaining each full hierarchy row for in-memory operation replay.
 * 5. Return without generating operations when no selected edge exists. If
 *    only some edges exist, ask whether the existing subset should be removed.
 * 6. Generate one composed remove-row operation and one matching database
 *    DELETE query for every existing hierarchy edge.
 * 7. Append the whole batch to `tablesStates.op` and recompute the hierarchy
 *    table from `Init${hierarchyTableName}` so the UI can render the new state.
 * 8. If operation generation or recomputation fails, restore the operation
 *    counter, remove the appended batch, and recompute the previous state.
 * @param {String} supervisorPositionsTableName Name of the table whose grid supplies the supervisor position.
 * @param {String} supervisedPositionsTableName Name of the table whose grid supplies supervised positions.
 * @param {String} hierarchyTableName Name of the hierarchy table in `tablesStates`.
 * @param {Object} tablesStates Shared table state and pending-operation buffer.
 * @param {Object} registry Registry used to retrieve the two selectable grids.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: String}}>} Standard callback response.
 */
export async function unlinkSupervisorPositionToSupervisedPosition(
    supervisorPositionsTableName,
    supervisedPositionsTableName,
    hierarchyTableName,
    tablesStates,
    registry
){
    const functionName = "unlinkSupervisorPositionToSupervisedPosition";

    // validate the args
    if (!isNonEmptyString(supervisorPositionsTableName)) return fail(functionName, "supervisorPositionsTableName must be a non-empty string.");
    if (!isNonEmptyString(supervisedPositionsTableName)) return fail(functionName, "supervisedPositionsTableName must be a non-empty string.");
    if (!isNonEmptyString(hierarchyTableName)) return fail(functionName, "hierarchyTableName must be a non-empty string.");

    // trim for safety before reading anything from shared state.
    supervisorPositionsTableName = supervisorPositionsTableName.trim();
    supervisedPositionsTableName = supervisedPositionsTableName.trim();
    hierarchyTableName = hierarchyTableName.trim();

    // validate that the tablesStates and registry are objects
    if (!isObject(tablesStates)) return fail(functionName, "tablesStates must be an object.");
    if (!isObject(registry)) return fail(functionName, "registry must be an object.");

    // validate that the tablesStates object has the required tables
    if (!Array.isArray(tablesStates.op)) return fail(functionName, "tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, "tablesStates must have a getOpCounter function.");
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) return fail(functionName, "registry must have getGrid and getGridUnsafe functions.");

    // get the tables
    const supervisorPositions = tablesStates[supervisorPositionsTableName];
    const supervisedPositions = tablesStates[supervisedPositionsTableName];
    const hierarchy = tablesStates[hierarchyTableName];

    // validate them
    if (!isArqueroTable(supervisorPositions)) return fail(functionName, "supervisorPositions must be an Arquero table.");
    if (!isArqueroTable(supervisedPositions)) return fail(functionName, "supervisedPositions must be an Arquero table.");
    if (!isArqueroTable(hierarchy)) return fail(functionName, "hierarchy must be an Arquero table.");

    // validate init table, since final state is recomputed from Init* + tablesStates.op.
    const initHierarchyTableName = `Init${hierarchyTableName}`;
    if (!isArqueroTable(tablesStates[initHierarchyTableName])) {
        return fail(functionName, `tablesStates.${initHierarchyTableName} must be an Arquero table.`);
    }

    try {
        validateColumns(supervisorPositions, ["positionId"], supervisorPositionsTableName);
        validateColumns(supervisedPositions, ["positionId"], supervisedPositionsTableName);
        validateColumns(hierarchy, ["supervisorPositionId", "supervisedPositionId"], hierarchyTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    // define the grids
    let supervisorPositionsGrid, supervisedPositionsGrid;

    // get the grids from the registry
    try {
        supervisorPositionsGrid = unwrapSync(registry.getGrid(supervisorPositionsTableName));
        supervisedPositionsGrid = unwrapSync(registry.getGrid(supervisedPositionsTableName));
    } catch (err) {
        return failCatch(functionName, err);
    }

    let selectedSupervisorPositionRows;
    let selectedSupervisedPositionRows;

    try {
        selectedSupervisorPositionRows = getSelectedRowData(supervisorPositionsGrid, supervisorPositionsTableName);
        selectedSupervisedPositionRows = getSelectedRowData(supervisedPositionsGrid, supervisedPositionsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    if (selectedSupervisorPositionRows.length === 0) {
        return await showLinkError(
            "Select one supervisor position before unlinking supervised positions.",
            "Click a single row in the Supervisor Positions table, then try again.",
            "Error unlinking supervised position from supervisor position"
        );
    }

    if (selectedSupervisorPositionRows.length > 1) {
        return await showLinkError(
            "Only one supervisor position can be selected.",
            "Clear the extra selected supervisor position rows and keep only the target supervisor position.",
            "Error unlinking supervised position from supervisor position"
        );
    }

    if (selectedSupervisedPositionRows.length === 0) {
        return await showLinkError(
            "Select one or more supervised positions before unlinking.",
            "Click the supervised position rows you want to unlink from the selected supervisor position.",
            "Error unlinking supervised position from supervisor position"
        );
    }

    const supervisorPositionData = selectedSupervisorPositionRows[0];
    let supervisorPositionId;
    let supervisedPositionsData;
    let existingHierarchyLinks;
    let unlinkedHierarchyLinks;

    const previousOpCounter = Number.isInteger(tablesStates.opCounter) ? tablesStates.opCounter : 0;

    try {
        supervisorPositionId = normalizePositiveInteger(
            supervisorPositionData.positionId,
            "supervisorPositionId"
        );

        const seenSupervisedPositionIds = new Set();
        supervisedPositionsData = [];

        for (const row of selectedSupervisedPositionRows) {
            const positionId = normalizePositiveInteger(row.positionId, "supervisedPositionId");
            if (seenSupervisedPositionIds.has(positionId)) continue;

            seenSupervisedPositionIds.add(positionId);
            supervisedPositionsData.push({...row, positionId});
        }

        existingHierarchyLinks = [];
        unlinkedHierarchyLinks = [];
        const hierarchyRows = hierarchy.objects();
        if (!Array.isArray(hierarchyRows)) throw new Error("hierarchy.objects() must return an array.");

        for (const supervisedPositionData of supervisedPositionsData) {
            const supervisedPositionId = supervisedPositionData.positionId;
            const hierarchyLinkExists = unwrapSync(checkRecordExistsByColumns(
                hierarchy,
                {supervisorPositionId, supervisedPositionId},
                ["supervisorPositionId", "supervisedPositionId"]
            ));

            if (!hierarchyLinkExists) {
                unlinkedHierarchyLinks.push(supervisedPositionData);
                continue;
            }

            const hierarchyRow = hierarchyRows.find(row => (
                valuesMatch(row.supervisorPositionId, supervisorPositionId) &&
                valuesMatch(row.supervisedPositionId, supervisedPositionId)
            ));
            if (!hierarchyRow) throw new Error(`Could not read hierarchy row ${supervisorPositionId} -> ${supervisedPositionId}.`);

            existingHierarchyLinks.push({...supervisedPositionData, hierarchyRow});
        }
    } catch (err) {
        return await showLinkError(
            "An error occurred while processing the selected supervisor and supervised positions.",
            err?.message ?? "The selected supervisor or supervised positions are missing required ids.",
            "Error unlinking supervised position from supervisor position"
        );
    }

    if (existingHierarchyLinks.length === 0) {
        await showLinkSuccess(
            "No existing hierarchy links were found.",
            "The selected supervised positions are already unlinked from this supervisor position.",
            "No hierarchy links to remove"
        );

        return {
            ok: true,
            data: {
                groupId: null,
                operations: [],
                unlinkedHierarchyLinks: 0,
                skippedHierarchyLinks: unlinkedHierarchyLinks.length
            }
        };
    }

    if (unlinkedHierarchyLinks.length > 0 && globalThis.window?.api?.showCommitValidationDialog) {
        const skippedPositionIds = unlinkedHierarchyLinks.map(({positionId}) => positionId).join(", ");
        let confirmed;

        try {
            confirmed = await unwrap(window.api.showCommitValidationDialog(
                "Some selected positions are already unlinked. Continue with the remaining links?",
                [
                    `Hierarchy links to remove: ${existingHierarchyLinks.length}.`,
                    `Already unlinked positions (${unlinkedHierarchyLinks.length}): ${skippedPositionIds}.`
                ].join("\n"),
                "Confirm partial hierarchy unlink"
            ));
        } catch (err) {
            return failCatch(functionName, err);
        }

        if (!confirmed) {
            return {
                ok: true,
                data: {
                    groupId: null,
                    operations: [],
                    unlinkedHierarchyLinks: 0,
                    skippedHierarchyLinks: unlinkedHierarchyLinks.length,
                    cancelled: true
                }
            };
        }
    }

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) return fail(functionName, "Could not generate a valid operation group id.");

    const operations = [];

    try {
        for (const existingLink of existingHierarchyLinks) {
            const supervisedPositionId = existingLink.positionId;
            const hierarchyRow = existingLink.hierarchyRow;
            const deleteQueryParams = unwrapAndValidateQueryParams(
                deleteHierarchyForSupervisorAndSupervisedPositionIdQueryParams(supervisorPositionId, supervisedPositionId),
                `hierarchy unlink supervisorPositionId=${supervisorPositionId}, supervisedPositionId=${supervisedPositionId}`
            );
            const operation = makeComposedRemoveOperation(
                groupId,
                tablesStates,
                hierarchyTableName,
                hierarchyRow,
                [deleteQueryParams],
                `hierarchy unlink supervisorPositionId=${supervisorPositionId}, supervisedPositionId=${supervisedPositionId}`
            );

            operations.push(operation);
        }
    } catch (err) {
        tablesStates.opCounter = previousOpCounter;
        return failCatch(functionName, err);
    }

    const previousOpLength = tablesStates.op.length;
    try {
        tablesStates.op.push(...operations);
        unwrapSync(updateTableOnTablesStates(hierarchyTableName, tablesStates));
    } catch (err) {
        tablesStates.op.splice(previousOpLength);
        tablesStates.opCounter = previousOpCounter;

        try {
            unwrapSync(updateTableOnTablesStates(hierarchyTableName, tablesStates));
        } catch (_) {}

        return failCatch(functionName, err);
    }

    await showLinkSuccess(
        existingHierarchyLinks.length === 1
            ? "The hierarchy link was removed."
            : "The hierarchy links were removed.",
        [
            `Removed hierarchy links: ${existingHierarchyLinks.length}.`,
            `Already unlinked positions skipped: ${unlinkedHierarchyLinks.length}.`
        ].join("\n"),
        existingHierarchyLinks.length === 1
            ? "Supervised position unlinked"
            : "Supervised positions unlinked"
    );

    return {
        ok: true,
        data: {
            groupId,
            operations,
            unlinkedHierarchyLinks: existingHierarchyLinks.length,
            skippedHierarchyLinks: unlinkedHierarchyLinks.length
        }
    };
}
