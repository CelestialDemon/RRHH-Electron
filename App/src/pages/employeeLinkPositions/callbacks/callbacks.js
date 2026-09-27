/**
 * Callbacks used by the employee-position page to manage assignments.
 *
 * `linkEmployeeToPosition` creates missing employee-position assignments and
 * `unlinkEmployeeToPosition` removes the selected assignments that exist.
 */

import { insertEmployeePositionQueryParams } from "../../../queries/INSERT/queryWrappers.js";
import { deleteEmployeePositionsForEmployeeIdAndPositionIdQueryParams } from "../../../queries/DELETE/queryWrappers.js";
import { replaceIntoEmployeePositionsQueryParams } from "../../../queries/UPDATE/queryWrapper.js";
import {
    isObject,
    isNonEmptyString,
    isNumeric,
    isArqueroTable,
    isValidQueryParams,
    valuesMatch,
    normalizeValue,
    resolveElementSpecificOptions,
    normalizePositiveInteger,
    requireNonEmptyString,
    trimString
} from "../../../functions/utilities/type_utilities.js";
import {unwrap, unwrapSync} from "../../../functions/utils.js";
import { checkRecordExistsByColumns } from "../../../functions/arquero_pipelines.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import {
    makeInsertRowOpForComposedTable,
    makeRemoveRowOpForComposedTable,
    makeSetCellValueOpForComposedTable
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
 * Show an employee-position error dialog when the renderer API is available.
 *
 * @param {String} message Main dialog message.
 * @param {String} [detail=""] Optional detailed message.
 * @param {String} [title="Error linking employee to position"] Dialog title.
 * @returns {Promise<{ok: true}>} Standard success response after the dialog attempt.
 */
async function showLinkError(message, detail = "", title = "Error linking employee to position") {
    if (globalThis.window?.api?.showErrorDialog) {
        await unwrap(window.api.showErrorDialog(message, detail, title));
    }

    return {ok: true};
}


/**
 * Show an employee-position success dialog when the renderer API is available.
 *
 * @param {String} message Main dialog message.
 * @param {String} [detail=""] Optional detailed message.
 * @param {String} [title="Employee linked to position"] Dialog title.
 * @returns {Promise<{ok: true}>} Standard success response after the dialog attempt.
 */
async function showLinkSuccess(message, detail = "", title = "Employee linked to position") {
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
 * Normalize an employee id into the string form used by employee-position keys.
 *
 * @param {String|Number} value Employee id from a selected or stored row.
 * @param {String} [fieldName="employeeId"] Field label used in validation errors.
 * @returns {String} Trimmed employee id.
 * @throws {Error} Throws when the id is empty or has an unsupported type.
 */
function normalizeEmployeeId(value, fieldName = "employeeId") {
    if (!isNonEmptyString(value) && !isNumeric(value)) {
        throw new Error(`${fieldName} must be a non-empty string or numeric value.`);
    }

    return trimString(value);
}


/**
 * Build the in-memory employee-position row for one employee-position pair.
 *
 * The employee-position table may contain only its two database keys or may also contain
 * denormalized display columns returned by the employee-position-details query. This
 * helper inspects the actual table schema and maps the selected position fields
 * to whichever employee-position columns are present.
 *
 * @param {Object} employeePositionTable Arquero employee-positions table whose columns define the row shape.
 * @param {String} employeeId Normalized employee id.
 * @param {Object} positionData Selected position row.
 * @param {Number} positionId Normalized position id.
 * @returns {Object} Row shaped for insertion into the current employee-position table.
 * @throws {Error} Throws when a required display value is missing or the schema contains an unsupported column.
 */
function buildEmployeePositionRow(
    employeePositionTable,
    employeeId,
    positionData,
    positionId
) {
    const valueResolvers = {
        employeeId: () => employeeId,
        positionId: () => positionId,
        positionName: () => requireNonEmptyString(positionData.positionName, "positionName"),
        departmentName: () => requireNonEmptyString(positionData.departmentName, "departmentName"),
        plantCode: () => requireNonEmptyString(positionData.plantCode, "plantCode"),
        specifications: () => isNonEmptyString(positionData.specifications)
            ? positionData.specifications.trim()
            : " "
    };

    const employeePositionsRow = {};
    for (const columnName of employeePositionTable.columnNames()) {
        if (columnName === "_id" || columnName === "_search") continue;
        const resolveValue = valueResolvers[columnName];
        if (typeof resolveValue !== "function") {
            throw new Error(`Cannot build an employee-position value for unsupported column "${columnName}".`);
        }
        employeePositionsRow[columnName] = resolveValue();
    }

    if (!("employeeId" in employeePositionsRow) || !("positionId" in employeePositionsRow)) {
        throw new Error("The employee-position row must contain employeeId and positionId.");
    }

    return employeePositionsRow;
}


/**
 * Link one or more positions to one employee.
 *
 * Workflow:
 * 1. Validate the table ids, shared state, registry, loaded Arquero tables,
 *    employee-positions init table, and composite employee-position columns.
 * 2. Read the selected grids and require exactly one employee plus at least
 *    one position.
 * 3. Normalize the selected ids and discard duplicate position selections.
 * 4. Compare every selected pair with the current employee-positions table, separating
 *    missing edges from positions that are already linked.
 * 5. Return without operations when all pairs already exist. For a mixed
 *    selection, ask whether the missing subset should be linked.
 * 6. Build each missing in-memory employee-position row from the selected position
 *    metadata, while adapting the row to the current employee-position schema.
 * 7. Generate the two-id employee-positions INSERT query and one composed insert-row
 *    operation for every missing edge.
 * 8. Append the batch and recompute the employee-position table from its init table;
 *    restore the operation buffer and counter if generation or replay fails.
 *
 * @param {String} employeesTableName Name of the table whose grid supplies the employee.
 * @param {String} positionsTableName Name of the table whose grid supplies the positions.
 * @param {String} employeePositionsTableName Name of the table whose grid supplies the employeePosition links.
 * @param {Object} tablesStates Shared table state and pending-operation buffer.
 * @param {Object} registry Registry used to retrieve the two selectable grids.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: String}}>} Standard callback response.
 */
export async function linkEmployeeToPosition(
    employeesTableName,
    positionsTableName,
    employeePositionsTableName,
    tablesStates,
    registry
) {
    const functionName = "linkEmployeeToPosition";

    if (!isNonEmptyString(employeesTableName)) return fail(functionName, "employeesTableName must be a non-empty string.");
    if (!isNonEmptyString(positionsTableName)) return fail(functionName, "positionsTableName must be a non-empty string.");
    if (!isNonEmptyString(employeePositionsTableName)) return fail(functionName, "employeePositionsTableName must be a non-empty string.");

    employeesTableName = employeesTableName.trim();
    positionsTableName = positionsTableName.trim();
    employeePositionsTableName = employeePositionsTableName.trim();

    if (!isObject(tablesStates)) return fail(functionName, "tablesStates must be an object.");
    if (!isObject(registry)) return fail(functionName, "registry must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail(functionName, "tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, "tablesStates must have a getOpCounter function.");
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) {
        return fail(functionName, "registry must have getGrid and getGridUnsafe functions.");
    }

    const employees = tablesStates[employeesTableName];
    const positions = tablesStates[positionsTableName];
    const employeePositions = tablesStates[employeePositionsTableName];

    if (!isArqueroTable(employees)) return fail(functionName, "employees must be an Arquero table.");
    if (!isArqueroTable(positions)) return fail(functionName, "positions must be an Arquero table.");
    if (!isArqueroTable(employeePositions)) return fail(functionName, "employeePositions must be an Arquero table.");

    const initEmployeePositionsTableName = `Init${employeePositionsTableName}`;
    if (!isArqueroTable(tablesStates[initEmployeePositionsTableName])) {
        return fail(functionName, `tablesStates.${initEmployeePositionsTableName} must be an Arquero table.`);
    }

    try {
        validateColumns(employees, ["employeeId"], employeesTableName);
        validateColumns(positions, ["positionId"], positionsTableName);
        validateColumns(employeePositions, ["employeeId", "positionId"], employeePositionsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    let employeesGrid;
    let positionsGrid;
    try {
        employeesGrid = unwrapSync(registry.getGrid(employeesTableName));
        positionsGrid = unwrapSync(registry.getGrid(positionsTableName));
    } catch (err) {
        return failCatch(functionName, err);
    }

    let selectedEmployeesRows;
    let selectedPositionsRows;
    try {
        selectedEmployeesRows = getSelectedRowData(employeesGrid, employeesTableName);
        selectedPositionsRows = getSelectedRowData(positionsGrid, positionsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    if (selectedEmployeesRows.length === 0) {
        return await showLinkError(
            "Select one employee before linking positions.",
            "Click a single row in the Employees table, then try again."
        );
    }
    if (selectedEmployeesRows.length > 1) {
        return await showLinkError(
            "Only one employee can be selected.",
            "Clear the extra selected employee rows and keep only the target employee."
        );
    }
    if (selectedPositionsRows.length === 0) {
        return await showLinkError(
            "Select one or more positions before linking.",
            "Click the position rows you want to link to the selected employee."
        );
    }

    const employeesData = selectedEmployeesRows[0];
    let employeeId;
    let positionsData;
    const existingEmployeePositionsLinks = [];
    const missingEmployeePositionsLinks = [];

    try {
        employeeId = normalizeEmployeeId(employeesData.employeeId);

        const seenPositionIds = new Set();
        positionsData = [];
        for (const row of selectedPositionsRows) {
            const positionId = normalizePositiveInteger(row.positionId, "positionId");
            if (seenPositionIds.has(positionId)) continue;

            seenPositionIds.add(positionId);
            positionsData.push({...row, positionId});
        }

        for (const positionData of positionsData) {
            const positionId = positionData.positionId;
            const employeePositionLinkExists = unwrapSync(checkRecordExistsByColumns(
                employeePositions,
                {employeeId, positionId},
                ["employeeId", "positionId"]
            ));

            (employeePositionLinkExists ? existingEmployeePositionsLinks : missingEmployeePositionsLinks).push({...positionData, specifications: ""});
        }
    } catch (err) {
        return await showLinkError(
            "The selected rows cannot be linked.",
            err?.message ?? "The selected employee or positions are missing required ids.",
            "Error linking employee to position"
        );
    }

    if (missingEmployeePositionsLinks.length === 0) {
        await showLinkSuccess(
            "No new employee-position links were created.",
            "All selected positions are already linked to this employee.",
            "Employee-position links already exist"
        );

        return {
            ok: true,
            data: {
                groupId: null,
                operations: [],
                linkedEmployeePositionLinks: 0,
                skippedEmployeePositionLinks: existingEmployeePositionsLinks.length
            }
        };
    }

    if (existingEmployeePositionsLinks.length > 0 && globalThis.window?.api?.showCommitValidationDialog) {
        const existingPositionIds = existingEmployeePositionsLinks.map(({positionId}) => positionId).join(", ");
        let confirmed;

        try {
            confirmed = await unwrap(window.api.showCommitValidationDialog(
                "Some selected positions are already linked. Continue with the missing links?",
                [
                    `Employee-position links to create: ${missingEmployeePositionsLinks.length}.`,
                    `Already linked positions (${existingEmployeePositionsLinks.length}): ${existingPositionIds}.`
                ].join("\n"),
                "Confirm partial employee-position link"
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
                    linkedEmployeePositionLinks: 0,
                    skippedEmployeePositionLinks: existingEmployeePositionsLinks.length,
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
        for (const missingLink of missingEmployeePositionsLinks) {
            const positionId = missingLink.positionId;
            const employeePositionRow = buildEmployeePositionRow(
                employeePositions,
                employeeId,
                missingLink,
                positionId
            );
            const label = `employee-position link employeeId=${employeeId}, positionId=${positionId}`;
            const insertQueryParams = unwrapAndValidateQueryParams(
                insertEmployeePositionQueryParams(employeeId, positionId, employeePositionRow.specifications),
                label
            );
            const operation = makeComposedInsertOperation(
                groupId,
                tablesStates,
                employeePositionsTableName,
                employeePositionRow,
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
        unwrapSync(updateTableOnTablesStates(employeePositionsTableName, tablesStates));
    } catch (err) {
        tablesStates.op.splice(previousOpLength);
        tablesStates.opCounter = previousOpCounter;

        try {
            unwrapSync(updateTableOnTablesStates(employeePositionsTableName, tablesStates));
        } catch (_) {}

        return failCatch(functionName, err);
    }

    await showLinkSuccess(
        missingEmployeePositionsLinks.length === 1
            ? "The employee-position link was created."
            : "The employee-position links were created.",
        [
            `Created employee-position links: ${missingEmployeePositionsLinks.length}.`,
            `Already linked positions skipped: ${existingEmployeePositionsLinks.length}.`
        ].join("\n"),
        missingEmployeePositionsLinks.length === 1
            ? "Employee-position link created"
            : "Employee-position links created"
    );

    return {
        ok: true,
        data: {
            groupId,
            operations,
            linkedEmployeePositionLinks: missingEmployeePositionsLinks.length,
            skippedEmployeePositionLinks: existingEmployeePositionsLinks.length
        }
    };
}


/**
 * Unlink one or more positions from one employee.
 *
 * Workflow:
 * 1. Validate the table ids, shared state, registry, loaded Arquero tables,
 *    employee-position init table, and composite key columns.
 * 2. Read the selected grids and require exactly one employee plus at least
 *    one position.
 * 3. Normalize the selected ids and discard duplicate position selections.
 * 4. Separate existing employee-position assignments from selections that are
 *    already unlinked, retaining the full existing rows for operation replay.
 * 5. Return without operations when none of the selected links exists. For a
 *    mixed selection, ask whether the existing subset should be removed.
 * 6. Generate one composed remove-row operation and matching DELETE query for
 *    every existing employee-position assignment.
 * 7. Append the batch and recompute the employee-position table from its init
 *    table; restore the operation buffer and counter if generation or replay fails.
 *
 * @param {String} employeesTableName Name of the table whose grid supplies the employee.
 * @param {String} positionsTableName Name of the table whose grid supplies positions.
 * @param {String} employeePositionsTableName Name of the employee-position table in `tablesStates`.
 * @param {Object} tablesStates Shared table state and pending-operation buffer.
 * @param {Object} registry Registry used to retrieve the two selectable grids.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: String}}>} Standard callback response.
 */
export async function unlinkEmployeeToPosition(
    employeesTableName,
    positionsTableName,
    employeePositionsTableName,
    tablesStates,
    registry
) {
    const functionName = "unlinkEmployeeToPosition";

    if (!isNonEmptyString(employeesTableName)) return fail(functionName, "employeesTableName must be a non-empty string.");
    if (!isNonEmptyString(positionsTableName)) return fail(functionName, "positionsTableName must be a non-empty string.");
    if (!isNonEmptyString(employeePositionsTableName)) return fail(functionName, "employeePositionsTableName must be a non-empty string.");

    employeesTableName = employeesTableName.trim();
    positionsTableName = positionsTableName.trim();
    employeePositionsTableName = employeePositionsTableName.trim();

    if (!isObject(tablesStates)) return fail(functionName, "tablesStates must be an object.");
    if (!isObject(registry)) return fail(functionName, "registry must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail(functionName, "tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, "tablesStates must have a getOpCounter function.");
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) {
        return fail(functionName, "registry must have getGrid and getGridUnsafe functions.");
    }

    const employees = tablesStates[employeesTableName];
    const positions = tablesStates[positionsTableName];
    const employeePositions = tablesStates[employeePositionsTableName];

    if (!isArqueroTable(employees)) return fail(functionName, "employees must be an Arquero table.");
    if (!isArqueroTable(positions)) return fail(functionName, "positions must be an Arquero table.");
    if (!isArqueroTable(employeePositions)) return fail(functionName, "employeePositions must be an Arquero table.");

    const initEmployeePositionsTableName = `Init${employeePositionsTableName}`;
    if (!isArqueroTable(tablesStates[initEmployeePositionsTableName])) {
        return fail(functionName, `tablesStates.${initEmployeePositionsTableName} must be an Arquero table.`);
    }

    try {
        validateColumns(employees, ["employeeId"], employeesTableName);
        validateColumns(positions, ["positionId"], positionsTableName);
        validateColumns(employeePositions, ["employeeId", "positionId"], employeePositionsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    let employeesGrid;
    let positionsGrid;
    try {
        employeesGrid = unwrapSync(registry.getGrid(employeesTableName));
        positionsGrid = unwrapSync(registry.getGrid(positionsTableName));
    } catch (err) {
        return failCatch(functionName, err);
    }

    let selectedEmployeeRows;
    let selectedPositionRows;
    try {
        selectedEmployeeRows = getSelectedRowData(employeesGrid, employeesTableName);
        selectedPositionRows = getSelectedRowData(positionsGrid, positionsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    if (selectedEmployeeRows.length === 0) {
        return await showLinkError(
            "Select one employee before unlinking positions.",
            "Click a single row in the Employees table, then try again.",
            "Error unlinking employee from position"
        );
    }
    if (selectedEmployeeRows.length > 1) {
        return await showLinkError(
            "Only one employee can be selected.",
            "Clear the extra selected employee rows and keep only the target employee.",
            "Error unlinking employee from position"
        );
    }
    if (selectedPositionRows.length === 0) {
        return await showLinkError(
            "Select one or more positions before unlinking.",
            "Click the position rows you want to unlink from the selected employee.",
            "Error unlinking employee from position"
        );
    }

    let employeeId;
    const existingEmployeePositionLinks = [];
    const missingEmployeePositionLinks = [];
    const previousOpCounter = Number.isInteger(tablesStates.opCounter) ? tablesStates.opCounter : 0;

    try {
        employeeId = normalizeEmployeeId(selectedEmployeeRows[0].employeeId);

        const seenPositionIds = new Set();
        const employeePositionRows = employeePositions.objects();
        if (!Array.isArray(employeePositionRows)) {
            throw new Error("employeePositions.objects() must return an array.");
        }

        for (const selectedPosition of selectedPositionRows) {
            const positionId = normalizePositiveInteger(selectedPosition.positionId, "positionId");
            if (seenPositionIds.has(positionId)) continue;
            seenPositionIds.add(positionId);

            const linkExists = unwrapSync(checkRecordExistsByColumns(
                employeePositions,
                {employeeId, positionId},
                ["employeeId", "positionId"]
            ));

            if (!linkExists) {
                missingEmployeePositionLinks.push({...selectedPosition, positionId});
                continue;
            }

            const employeePositionRow = employeePositionRows.find(row => (
                valuesMatch(row.employeeId, employeeId) &&
                valuesMatch(row.positionId, positionId)
            ));
            if (!employeePositionRow) {
                throw new Error(`Could not read employee-position row ${employeeId} -> ${positionId}.`);
            }

            existingEmployeePositionLinks.push({positionId, employeePositionRow});
        }
    } catch (err) {
        return await showLinkError(
            "The selected rows cannot be unlinked.",
            err?.message ?? "The selected employee or positions are missing required ids.",
            "Error unlinking employee from position"
        );
    }

    if (existingEmployeePositionLinks.length === 0) {
        await showLinkSuccess(
            "No existing employee-position links were found.",
            "The selected positions are already unlinked from this employee.",
            "No employee-position links to remove"
        );

        return {
            ok: true,
            data: {
                groupId: null,
                operations: [],
                unlinkedEmployeePositionLinks: 0,
                skippedEmployeePositionLinks: missingEmployeePositionLinks.length
            }
        };
    }

    if (missingEmployeePositionLinks.length > 0 && globalThis.window?.api?.showCommitValidationDialog) {
        const skippedPositionIds = missingEmployeePositionLinks.map(({positionId}) => positionId).join(", ");
        let confirmed;

        try {
            confirmed = await unwrap(window.api.showCommitValidationDialog(
                "Some selected positions are already unlinked. Continue with the existing links?",
                [
                    `Employee-position links to remove: ${existingEmployeePositionLinks.length}.`,
                    `Already unlinked positions (${missingEmployeePositionLinks.length}): ${skippedPositionIds}.`
                ].join("\n"),
                "Confirm partial employee-position unlink"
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
                    unlinkedEmployeePositionLinks: 0,
                    skippedEmployeePositionLinks: missingEmployeePositionLinks.length,
                    cancelled: true
                }
            };
        }
    }

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) return fail(functionName, "Could not generate a valid operation group id.");

    const operations = [];
    try {
        for (const existingLink of existingEmployeePositionLinks) {
            const positionId = existingLink.positionId;
            const label = `employee-position unlink employeeId=${employeeId}, positionId=${positionId}`;
            const deleteQueryParams = unwrapAndValidateQueryParams(
                deleteEmployeePositionsForEmployeeIdAndPositionIdQueryParams(employeeId, positionId),
                label
            );
            const operation = makeComposedRemoveOperation(
                groupId,
                tablesStates,
                employeePositionsTableName,
                existingLink.employeePositionRow,
                [deleteQueryParams],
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
        unwrapSync(updateTableOnTablesStates(employeePositionsTableName, tablesStates));
    } catch (err) {
        tablesStates.op.splice(previousOpLength);
        tablesStates.opCounter = previousOpCounter;

        try {
            unwrapSync(updateTableOnTablesStates(employeePositionsTableName, tablesStates));
        } catch (_) {}

        return failCatch(functionName, err);
    }

    await showLinkSuccess(
        existingEmployeePositionLinks.length === 1
            ? "The employee-position link was removed."
            : "The employee-position links were removed.",
        [
            `Removed employee-position links: ${existingEmployeePositionLinks.length}.`,
            `Already unlinked positions skipped: ${missingEmployeePositionLinks.length}.`
        ].join("\n"),
        existingEmployeePositionLinks.length === 1
            ? "Employee unlinked from position"
            : "Employee unlinked from positions"
    );

    return {
        ok: true,
        data: {
            groupId,
            operations,
            unlinkedEmployeePositionLinks: existingEmployeePositionLinks.length,
            skippedEmployeePositionLinks: missingEmployeePositionLinks.length
        }
    };
}


/**
 * Wait until Tabulator has finished the edit interaction before replacing the
 * view data during the base-table re-render.
 *
 * @returns {Promise<void>}
 */
function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}


/**
 * Edit `employeePositions.specifications` from the `employeePositionsView` grid.
 *
 * The callback is bound directly as a Tabulator `cellDblClick` handler. Only the
 * specifications column enters edit mode. Enter records a composed set-cell
 * operation carrying the page-specific REPLACE INTO query; Escape or blur
 * restores the previous value.
 *
 * @param {Array} eventArgs Tabulator callback arguments: [MouseEvent, CellComponent].
 * @param {Object} ctx Grid behavior context.
 * @returns {Promise<{ok: boolean, error?: {message: String}}>} Standard callback response.
 */
export async function onDoubleClickEmployeePositionsViewTable(eventArgs, ctx) {
    const functionName = "onDoubleClickEmployeePositionsViewTable";
    const viewTableId = "employeePositionsView";
    const baseTableId = "employeePositions";
    const editableColumn = "specifications";
    const sessionKey = "__editingEmployeePositionSpecifications__";

    const [event, cell] = Array.isArray(eventArgs) ? eventArgs : [];
    if (!cell || event?.target?.closest?.("input, textarea, select, [contenteditable='true']")) {
        return {ok: true};
    }

    event?.preventDefault?.();
    event?.stopPropagation?.();

    let {
        sourceTableId,
        sourceBaseTableId,
        tablesStates,
        registry,
        tableData,
        blockedCols = [],
        options = {}
    } = isObject(ctx) ? ctx : {};

    if (!isNonEmptyString(sourceTableId)) return fail(functionName, "sourceTableId must be a non-empty string.");
    if (!isNonEmptyString(sourceBaseTableId)) return fail(functionName, "sourceBaseTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "tablesStates must contain an op array and getOpCounter() function.");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) {
        return fail(functionName, "tableData must contain bases and views objects.");
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "registry must provide getGrid().");
    }

    sourceTableId = sourceTableId.trim();
    sourceBaseTableId = sourceBaseTableId.trim();
    blockedCols = Array.isArray(blockedCols) ? blockedCols : [];
    options = isObject(options) ? options : {};

    if (sourceTableId !== viewTableId) {
        return fail(functionName, `This callback must be bound to the "${viewTableId}" grid.`);
    }
    if (sourceBaseTableId !== baseTableId) {
        return fail(functionName, `The source base table must be "${baseTableId}".`);
    }

    const viewConfig = tableData.views[viewTableId];
    if (!isObject(viewConfig) || viewConfig.sourceTableId !== baseTableId) {
        return fail(functionName, `tableData.views.${viewTableId} must derive from "${baseTableId}".`);
    }
    if (!isObject(tableData.bases[baseTableId])) {
        return fail(functionName, `tableData.bases must contain "${baseTableId}".`);
    }

    const sourceTable = tablesStates[baseTableId];
    if (!isArqueroTable(sourceTable)) {
        return fail(functionName, `tablesStates.${baseTableId} must be an Arquero table.`);
    }

    const sourceColumns = new Set(sourceTable.columnNames());
    for (const requiredColumn of ["_id", "employeeId", "positionId", editableColumn]) {
        if (!sourceColumns.has(requiredColumn)) {
            return fail(functionName, `The ${baseTableId} table is missing column "${requiredColumn}".`);
        }
    }

    const grid = cell.getTable?.();
    const clickedGridId = grid?.element?.id;
    if (!clickedGridId) return fail(functionName, "The clicked cell does not belong to an identified grid.");
    if (clickedGridId !== viewTableId) {
        return fail(functionName, `The clicked cell must belong to the "${viewTableId}" grid.`);
    }

    const row = cell.getRow?.();
    const rowKey = row?.getIndex?.();
    const columnName = cell.getField?.();
    if (rowKey == null || !isNonEmptyString(columnName)) return {ok: true};
    if (!isNumeric(rowKey)) return fail(functionName, "The selected row must have a numeric _id index.");

    const blockedColumnSet = new Set(blockedCols.map(value => String(value).trim()));
    if (columnName.trim() !== editableColumn || blockedColumnSet.has(editableColumn)) {
        return {ok: true};
    }

    const rowData = row?.getData?.();
    if (!isObject(rowData)) return fail(functionName, "The selected row must expose row data.");
    for (const requiredColumn of ["employeeId", "positionId", editableColumn]) {
        if (!Object.prototype.hasOwnProperty.call(rowData, requiredColumn)) {
            return fail(functionName, `The selected row is missing column "${requiredColumn}".`);
        }
    }

    let employeeId;
    let positionId;
    try {
        employeeId = normalizeEmployeeId(rowData.employeeId);
        positionId = normalizePositiveInteger(rowData.positionId, "positionId");
    } catch (err) {
        return fail(functionName, err?.message ?? "The selected employee-position key is invalid.");
    }

    if (grid[sessionKey]) return {ok: true};

    const oldValue = cell.getValue?.();
    const tableOptions = resolveElementSpecificOptions(options, viewTableId);
    const showChangeDialogs = typeof tableOptions.showChangeDialogs === "boolean"
        ? tableOptions.showChangeDialogs
        : true;

    let committed = false;
    let enterPressed = false;
    let reverting = false;
    let editorElement = null;
    grid[sessionKey] = true;

    const cleanup = () => {
        try { grid.off("cellEdited", onCellEdited); } catch (_) {}
        try { grid.off("cellEditCancelled", onCellEditCancelled); } catch (_) {}
        try { globalThis.window?.removeEventListener?.("keydown", onGlobalKeyDown, true); } catch (_) {}
        try { editorElement?.removeEventListener?.("keydown", onEditorKeyDown, true); } catch (_) {}
        editorElement = null;
        try { delete grid[sessionKey]; } catch (_) { grid[sessionKey] = false; }
    };

    const revertUI = () => {
        if (reverting) return;
        reverting = true;
        try { cell.setValue?.(oldValue); } catch (_) {}
        setTimeout(() => { reverting = false; }, 0);
    };

    const rollbackAndFail = (message) => {
        revertUI();
        cleanup();
        return fail(functionName, message);
    };

    const reportAsyncFailure = async (resultOrError) => {
        const message = resultOrError?.error?.message
            ?? resultOrError?.message
            ?? "Unknown specifications edit error.";
        console.error(message, resultOrError);

        if (showChangeDialogs && globalThis.window?.api?.showErrorDialog) {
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

    const didChange = (left, right) => normalizeValue(left) !== normalizeValue(right);

    async function commitEdit(newValueRaw) {
        if (committed) return {ok: true};

        const newValue = String(newValueRaw ?? "").trim();
        if (!didChange(oldValue, newValue)) {
            committed = true;
            revertUI();
            cleanup();
            return {ok: true};
        }
        committed = true;

        let queryParams;
        try {
            queryParams = unwrapAndValidateQueryParams(
                replaceIntoEmployeePositionsQueryParams(employeeId, positionId, newValue),
                `${baseTableId} specifications replacement`
            );
        } catch (err) {
            return rollbackAndFail(err?.message ?? `Could not build the ${baseTableId} REPLACE query.`);
        }

        const groupId = createOperationGroupId();
        let opId;
        try {
            opId = tablesStates.getOpCounter();
        } catch (err) {
            return rollbackAndFail(err?.message ?? "Could not generate the edit operation identifier.");
        }
        if (!isNonEmptyString(groupId) || !isNumeric(opId)) {
            return rollbackAndFail("Could not generate valid operation identifiers.");
        }

        const operation = makeSetCellValueOpForComposedTable(
            groupId,
            opId,
            baseTableId,
            rowKey,
            editableColumn,
            oldValue,
            newValue,
            {...rowData},
            [queryParams]
        );
        if (!isObject(operation)) return rollbackAndFail("Could not create the specifications edit operation.");

        tablesStates.op.push(operation);
        try {
            unwrapSync(updateTableOnTablesStates(baseTableId, tablesStates));
        } catch (err) {
            const operationIndex = tablesStates.op.indexOf(operation);
            if (operationIndex >= 0) tablesStates.op.splice(operationIndex, 1);
            try { unwrapSync(updateTableOnTablesStates(baseTableId, tablesStates)); } catch (_) {}
            return rollbackAndFail(err?.message ?? `Could not update the ${baseTableId} table state.`);
        }

        cleanup();
        await waitForGridInteractionToSettle();

        try {
            unwrapSync(reRenderTable(
                tablesStates[baseTableId],
                baseTableId,
                tablesStates,
                tableData,
                registry,
                options
            ));
        } catch (err) {
            return fail(functionName, err?.message ?? `Could not re-render the ${baseTableId} table.`);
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
            .then(result => {
                if (result?.ok === false) return reportAsyncFailure(result);
            })
            .catch(reportAsyncFailure);
    }

    function onCellEditCancelled(cancelledCell) {
        if (cancelledCell === cell) cancelEdit();
    }

    function onEditorKeyDown(editorEvent) {
        if (committed) return;
        if (editorEvent.key === "Enter") enterPressed = true;
        if (editorEvent.key === "Escape") {
            editorEvent.stopPropagation?.();
            cancelEdit();
        }
    }

    function onGlobalKeyDown(keyboardEvent) {
        if (committed) return;
        if (keyboardEvent.key === "Enter") enterPressed = true;
        if (keyboardEvent.key === "Escape") {
            keyboardEvent.stopPropagation?.();
            cancelEdit();
        }
    }

    const bindEditorKeydown = () => {
        const cellElement = cell.getElement?.();
        editorElement = cellElement?.querySelector?.("input, textarea, select, [contenteditable='true']") ?? null;
        if (!editorElement) return false;
        editorElement.addEventListener?.("keydown", onEditorKeyDown, true);
        editorElement.focus?.();
        editorElement.select?.();
        return true;
    };

    try { grid.on("cellEdited", onCellEdited); }
    catch (_) { cleanup(); return fail(functionName, "Could not bind the cellEdited listener."); }

    try { grid.on("cellEditCancelled", onCellEditCancelled); }
    catch (_) { cleanup(); return fail(functionName, "Could not bind the cellEditCancelled listener."); }

    try { globalThis.window?.addEventListener?.("keydown", onGlobalKeyDown, true); }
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
