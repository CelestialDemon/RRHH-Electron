import {
    createOperationGroupId,
    fail,
    failCatch,
    unwrapSync
} from "../../../functions/utils.js";
import {
    isNonEmptyString,
    isObject,
    isNumeric,
    isTabulatorGrid,
    isArqueroTable
} from "../../../functions/utilities/type_utilities.js";
import {
    makeRemoveClassOp,
    makeAddClassOp
} from "../../../functions/operations/generation/class_ops.js";

import {
    makeSetCellValueOpForComposedTable,
    makeInsertRowOpForComposedTable
} from "../../../functions/operations/generation/mutable_ops.js"; 
import {makeSetGridCellValueOp} from "../../../functions/operations/generation/grid_ops.js";

import {
    filterTableByColumns
}from "../../../functions/arquero_pipelines.js";
import {getMaxIntegerColumnValue} from "../../../functions/utilities/arquero_utilities.js";
import {getNextAutoIncrementValue} from "../../../functions/utilities/database_utilities.js";
import {updateTableOnTablesStates} from "../../../functions/operations/application/operation_application.js";
import {generateCompetenceMatrixGridConfig} from "../helpers/helpers.js";


import { 
    getUpdateCurrentScoresQueryParams,
    replaceIntoPositionRequirementsQueryParams
} from "../../../queries/UPDATE/queryWrapper.js";

import {
    getInsertScoreQueryParams,
    insertCurrentScoreQueryParams
} from "../../../queries/INSERT/queryWrappers.js";

const MATRIX_TYPES_WITH_SCORE_MENU = new Set(["p", "e"]);
const DEFAULT_HIDDEN_CLASS = "hidden";
const SCORE_MENU_SELECTOR = ".competence-matrix__score-selector, .score-menu";
const SCORE_MENU_OPTION_SELECTOR =
    "button.competence-matrix__score-selector-option[data-score]";

// helper to convert to numeric 
function ensureNumeric(value) {
    if (value == null || (typeof value === "string" && value.trim().length === 0)) {
        throw new Error("Value is not numeric");
    }
    const number = isNumeric(value) ? value : Number(value);
    if (!Number.isFinite(number)) throw new Error("Value is not numeric");
    return number;
}; 


function ensureScore(value) {
    const score = ensureNumeric(value);
    if (!Number.isInteger(score) || score < 0 || score > 4) {
        throw new Error("Score must be an integer between 0 and 4");
    }
    return score;
}


function requireGeneratedOperation(operation, description) {
    if (!isObject(operation)) {
        throw new Error(`Could not create ${description}`);
    }
    return operation;
}


function getRowsMatching(table, filters, tableLabel) {
    const filteredTable = filterTableByColumns(table, filters);
    if (!isArqueroTable(filteredTable)) {
        throw new Error(`Could not filter ${tableLabel}`);
    }

    const rows = filteredTable.objects();
    if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error(`No matching rows were found in ${tableLabel}`);
    }
    return rows;
}


function addSetCellOperation({
    operations,
    groupId,
    tablesStates,
    tableId,
    row,
    column,
    newValue,
    queryParamsArray = [],
    commitable = true
}) {
    if (!Object.prototype.hasOwnProperty.call(row, column)) return null;
    if (!isNumeric(row._id)) {
        throw new Error(`Row in "${tableId}" does not have a numeric _id`);
    }
    if (row[column] === newValue) return null;

    const operation = requireGeneratedOperation(
        makeSetCellValueOpForComposedTable(
            groupId,
            tablesStates.getOpCounter(),
            tableId,
            row._id,
            column,
            row[column],
            newValue,
            row,
            queryParamsArray,
            commitable
        ),
        `the "${column}" update operation for "${tableId}"`
    );
    operations.push(operation);
    return operation;
}


function getSelectorValue(fieldInputId, label) {
    const fieldInput = document.getElementById(fieldInputId);
    if (!(fieldInput instanceof HTMLElement)) {
        throw new Error(`${label} selector was not found`);
    }

    const input = fieldInput.matches?.("input")
        ? fieldInput
        : fieldInput.querySelector?.("input");
    if (!(input instanceof HTMLInputElement)) {
        throw new Error(`${label} selector input was not found`);
    }
    return input.value.trim();
}

/**
 * Helper function to get the next score ID for the given table and database table.
 * @param {aq.Table} table arquero table containing the scores data.
 * @param {String} databaseTableName name of the scores table in the database.
 * @returns {{ok: true, data: number}|{ok: false, error: {message: string}}} The next score ID.
 */
async function getNextScoreId(table, databaseTableName = 'scores') {
    const functionName = "getNextScoreId";

    if (!isArqueroTable(table)) return fail(functionName, "Invalid Arquero table.");
    if (!isNonEmptyString(databaseTableName)) return fail(functionName, "Invalid database table name.");
    if (!table.columnNames().includes('scoreId')) return fail(functionName, "Table must have a 'scoreId' column.");

    try {
        const nextDBScoreId = await getNextAutoIncrementValue(databaseTableName.trim());
        const maxTableScoreId = getMaxIntegerColumnValue(table, 'scoreId');
        const nextTableScoreId = maxTableScoreId == null ? 1 : maxTableScoreId + 1;

        return {ok: true, data: Math.max(nextTableScoreId, nextDBScoreId)};
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }
};


/**
 * Toggle the score selector belonging to a clicked competence-matrix cell.
 * Any other open score selector is closed as part of the same operation group.
 *
 * @param {Array} eventArgs Tabulator's `[event, cell]` arguments.
 * @param {object} ctx callback context containing the shared `tablesStates`.
 * @returns {{ok: true}|{ok: false, error: {message: string}}}
 */
export function onGridScoreCellClick(eventArgs, ctx) {
    const functionName = "onGridScoreCellClick";

    if (!Array.isArray(eventArgs)) {
        return fail(functionName, "eventArgs must be an array");
    }

    const [event, cell] = eventArgs;
    if (
        !cell
        || typeof cell.getValue !== "function"
        || typeof cell.getRow !== "function"
        || typeof cell.getElement !== "function"
    ) {
        return fail(functionName, "cell must be a Tabulator cell component");
    }

    try {
        const row = cell.getRow();
        if (!row || typeof row.getData !== "function") {
            return fail(functionName, "cell row must provide getData()");
        }

        const type = row.getData()?.Type;
        if (!isNonEmptyString(type)) {
            return fail(functionName, "type is not a non-empty string");
        }

        // Only position and employee rows expose editable score selectors.
        if (!MATRIX_TYPES_WITH_SCORE_MENU.has(type.trim().toLowerCase())) {
            return {ok: true};
        }

        const cellElement = cell.getElement();
        if (!cellElement) {
            return fail(functionName, "cell.getElement() did not return an element");
        }

        // A cellClick listener runs for the identity columns too. Those cells do
        // not contain a score selector and are intentionally ignored.
        const eventMenu = event?.target?.closest?.(SCORE_MENU_SELECTOR);

        // Menu-item interactions are handled by their own callbacks. Letting
        // this table-level cellClick handler continue would close the selector
        // before those specialized callbacks can manage their interaction.
        if (eventMenu) {
            const scoreButton = event?.target?.closest?.(
                SCORE_MENU_OPTION_SELECTOR
            );
            if (!scoreButton) return {ok: true};

            return onMenuScoreClick(event, ctx);
        }

        const scoreMenuElement = (
            cellElement.matches?.(SCORE_MENU_SELECTOR)
                ? cellElement
                : cellElement.querySelector?.(SCORE_MENU_SELECTOR)
                    ?? cellElement.closest?.(SCORE_MENU_SELECTOR)
        );
        if (!scoreMenuElement) return {ok: true};

        const {tablesStates} = ctx ?? {};
        if (
            !isObject(tablesStates)
            || !Array.isArray(tablesStates.op)
            || typeof tablesStates.getOpCounter !== "function"
        ) {
            return fail(
                functionName,
                "tablesStates must contain an op array and getOpCounter() function"
            );
        }

        if (
            !isNonEmptyString(scoreMenuElement.id)
            || typeof scoreMenuElement.classList?.contains !== "function"
            || typeof scoreMenuElement.classList?.toggle !== "function"
        ) {
            return fail(functionName, "score menu must have an id and a classList");
        }

        const ownerDocument = cellElement.ownerDocument ?? globalThis.document;
        if (typeof ownerDocument?.querySelectorAll !== "function") {
            return fail(functionName, "a document is required to find open score menus");
        }

        const groupId = createOperationGroupId();
        if (!isNonEmptyString(groupId)) {
            return fail(functionName, "Could not generate a valid operation group id");
        }

        const operations = [];
        const menusToClose = [];
        const allScoreMenus = ownerDocument.querySelectorAll(SCORE_MENU_SELECTOR);

        for (const menu of allScoreMenus) {
            if (
                menu === scoreMenuElement
                || menu?.classList?.contains?.(DEFAULT_HIDDEN_CLASS)
            ) {
                continue;
            }
            if (!isNonEmptyString(menu?.id) || typeof menu.classList?.add !== "function") {
                return fail(functionName, "every visible score menu must have an id and a classList");
            }

            const operation = makeAddClassOp(
                groupId,
                tablesStates.getOpCounter(),
                menu.id.trim(),
                DEFAULT_HIDDEN_CLASS
            );
            if (!operation) {
                return fail(functionName, `Could not create the close operation for "${menu.id}"`);
            }

            menusToClose.push(menu);
            operations.push(operation);
        }

        const currentMenuIsHidden = scoreMenuElement.classList.contains(
            DEFAULT_HIDDEN_CLASS
        );
        const currentMenuOperation = currentMenuIsHidden
            ? makeRemoveClassOp(
                groupId,
                tablesStates.getOpCounter(),
                scoreMenuElement.id.trim(),
                DEFAULT_HIDDEN_CLASS
            )
            : makeAddClassOp(
                groupId,
                tablesStates.getOpCounter(),
                scoreMenuElement.id.trim(),
                DEFAULT_HIDDEN_CLASS
            );

        if (!currentMenuOperation) {
            return fail(functionName, "Could not create the score-menu toggle operation");
        }
        operations.push(currentMenuOperation);

        // Apply the DOM changes only after every operation has been generated.
        for (const menu of menusToClose) {
            menu.classList.add(DEFAULT_HIDDEN_CLASS);
        }
        scoreMenuElement.classList.toggle(DEFAULT_HIDDEN_CLASS);
        tablesStates.op.push(...operations);

        return {ok: true};
    } catch (error) {
        return failCatch(
            functionName,
            `An error occurred while toggling the score menu: ${error?.message ?? "Unknown error"}`
        );
    }
}

/**
 * Helper function that will make the updating process of the employee's score more streamlined and consistent.
 * @param {Object} ctx object that contains all the required args 
 * @returns {{ok: true} | {ok: false, error: string}} standard response for sync functions.
 */
async function updateEmployeeScore({
    buttonScore,
    cellScore,
    field,
    rowId,
    rowData,
    cell,
    grid,
    gridId,
    scoreMenuElement,
    plantCode,
    departmentName,
    evaluatedByEmployeeId,
    requirementTable,
    flexibilityTable,
    currentScoresTable,
    allScoresTable,
    flexibilityTableId,
    currentScoresTableId,
    allScoresTableId,
    tablesStates,
    options
}) {
    const fieldMatch = /^skill_(\d+)$/.exec(field);
    if (!fieldMatch) throw new Error(`Invalid skill field "${field}"`);

    const skillId = Number(fieldMatch[1]);
    if (!Number.isSafeInteger(skillId) || skillId <= 0) {
        throw new Error(`Invalid skill id in field "${field}"`);
    }

    const targetEmployeeId = rowData.employeeId;
    if (!isNonEmptyString(targetEmployeeId) && !isNumeric(targetEmployeeId)) {
        throw new Error("Employee row does not contain a valid employeeId");
    }

    const requiredColumnsByTable = new Map([
        [currentScoresTableId, ["_id", "positionId", "positionName", "employeeId", "skillId", "skillName", "scoreId", "score"]],
        [flexibilityTableId, ["_id", "departmentId", "departmentName", "plantCode", "employeeId", "skillId", "requiredScore", "currentScoreId", "score"]],
        [allScoresTableId, ["_id", "positionId", "positionName", "employeeId", "skillId", "skillName", "scoreId"]]
    ]);
    for (const [tableId, requiredColumns] of requiredColumnsByTable) {
        const table = tableId === currentScoresTableId
            ? currentScoresTable
            : tableId === flexibilityTableId
                ? flexibilityTable
                : allScoresTable;
        const missingColumns = requiredColumns.filter(column => !table.columnNames().includes(column));
        if (missingColumns.length > 0) {
            throw new Error(`Table "${tableId}" is missing columns: ${missingColumns.join(", ")}`);
        }
        if (!isArqueroTable(tablesStates[`Init${tableId}`])) {
            throw new Error(`Initial Arquero table "Init${tableId}" is missing or invalid`);
        }
    }

    const rowFilters = {employeeId: targetEmployeeId, skillId};
    const currentRows = getRowsMatching(
        currentScoresTable,
        rowFilters,
        currentScoresTableId
    );
    const flexibilityRows = getRowsMatching(
        flexibilityTable,
        rowFilters,
        flexibilityTableId
    );

    const currentScoreValues = new Set(currentRows.map(currentRow => (
        currentRow.score == null ? null : ensureScore(currentRow.score)
    )));
    if (currentScoreValues.size !== 1) {
        throw new Error("Current-score rows disagree for the selected employee and skill");
    }
    const [sourceCurrentScore] = currentScoreValues;
    if (sourceCurrentScore !== cellScore) {
        throw new Error("The grid score is out of sync with the current-score table");
    }

    const currentScoreIdValues = new Set(currentRows.map(currentRow => (
        currentRow.scoreId == null ? null : ensureNumeric(currentRow.scoreId)
    )));
    if (currentScoreIdValues.size !== 1) {
        throw new Error("Current-score rows disagree on scoreId");
    }
    const [existingScoreId] = currentScoreIdValues;

    const nextScoreId = unwrapSync(await getNextScoreId(allScoresTable, "scores"));
    const comments = null;
    const evaluationDate = new Date();
    const insertScoreQuery = unwrapSync(getInsertScoreQueryParams(
        targetEmployeeId,
        skillId,
        buttonScore,
        evaluatedByEmployeeId,
        comments
    ));
    const currentScoreQuery = existingScoreId == null
        ? unwrapSync(insertCurrentScoreQueryParams(targetEmployeeId, skillId, nextScoreId))
        : unwrapSync(getUpdateCurrentScoresQueryParams(nextScoreId, targetEmployeeId, skillId));

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) {
        throw new Error("Failed to create a valid operation group ID");
    }

    const tableOperations = [];
    const positionTemplates = new Map();
    for (const currentRow of currentRows) {
        const positionKey = `${String(currentRow.positionId)}\u0000${String(currentRow.positionName)}`;
        if (!positionTemplates.has(positionKey)) positionTemplates.set(positionKey, currentRow);
    }

    let nextTableRowId = getMaxIntegerColumnValue(allScoresTable, "_id");
    nextTableRowId = nextTableRowId == null ? 0 : nextTableRowId + 1;
    let insertQueryAttached = false;
    for (const template of positionTemplates.values()) {
        const candidateRow = {
            _id: nextTableRowId,
            positionId: template.positionId,
            positionName: template.positionName,
            employeeId: targetEmployeeId,
            skillId,
            skillName: template.skillName,
            scoreId: nextScoreId,
            score: buttonScore,
            evaluationDate,
            evaluatedBy: evaluatedByEmployeeId,
            comments
        };
        const newScoreRow = Object.fromEntries(
            Object.entries(candidateRow).filter(([column]) => (
                allScoresTable.columnNames().includes(column)
            ))
        );
        const insertOperation = requireGeneratedOperation(
            makeInsertRowOpForComposedTable(
                groupId,
                tablesStates.getOpCounter(),
                allScoresTableId,
                newScoreRow,
                insertQueryAttached ? [] : [insertScoreQuery]
            ),
            `the score-history insert operation for "${allScoresTableId}"`
        );
        tableOperations.push(insertOperation);
        insertQueryAttached = true;
        nextTableRowId += 1;
    }
    if (!insertQueryAttached) throw new Error("Could not create a score-history row");

    let currentScoreQueryAttached = false;
    for (const currentRow of currentRows) {
        addSetCellOperation({
            operations: tableOperations,
            groupId,
            tablesStates,
            tableId: currentScoresTableId,
            row: currentRow,
            column: "score",
            newValue: buttonScore
        });
        const scoreIdOperation = addSetCellOperation({
            operations: tableOperations,
            groupId,
            tablesStates,
            tableId: currentScoresTableId,
            row: currentRow,
            column: "scoreId",
            newValue: nextScoreId,
            queryParamsArray: currentScoreQueryAttached ? [] : [currentScoreQuery]
        });
        if (scoreIdOperation) currentScoreQueryAttached = true;
    }
    if (!currentScoreQueryAttached) {
        throw new Error("Could not create the current-score database operation");
    }

    for (const flexibilityRow of flexibilityRows) {
        const scoreStatus = buttonScore >= ensureNumeric(flexibilityRow.requiredScore)
            ? "Meets requirement"
            : "Below requirement";
        for (const [column, newValue] of Object.entries({
            currentScoreId: nextScoreId,
            score: buttonScore,
            evaluationDate,
            evaluatedBy: evaluatedByEmployeeId,
            comments,
            scoreStatus
        })) {
            addSetCellOperation({
                operations: tableOperations,
                groupId,
                tablesStates,
                tableId: flexibilityTableId,
                row: flexibilityRow,
                column,
                newValue
            });
        }
    }

    // Rebuild each affected Arquero table against its Init snapshot in an
    // isolated state. Shared state is not published until the full operation
    // group and the derived flexibility value have both been validated.
    const stagedTablesStates = {
        ...tablesStates,
        op: [...tablesStates.op, ...tableOperations]
    };
    for (const tableId of [allScoresTableId, currentScoresTableId, flexibilityTableId]) {
        unwrapSync(updateTableOnTablesStates(tableId, stagedTablesStates));
    }

    const selectedDepartmentFilters = {plantCode, departmentName};
    const selectedRequirementTable = filterTableByColumns(
        requirementTable,
        selectedDepartmentFilters
    );
    const selectedCurrentScoresTable = filterTableByColumns(
        stagedTablesStates[currentScoresTableId],
        selectedDepartmentFilters
    );
    const selectedFlexibilityTable = filterTableByColumns(
        stagedTablesStates[flexibilityTableId],
        selectedDepartmentFilters
    );
    const {data: recalculatedGridData} = unwrapSync(generateCompetenceMatrixGridConfig(
        selectedRequirementTable,
        selectedCurrentScoresTable,
        selectedFlexibilityTable,
        options
    ));
    const recalculatedFlexibilityRow = recalculatedGridData.find(dataRow => dataRow.Type === "FC");
    if (!isObject(recalculatedFlexibilityRow)) {
        throw new Error("Could not recalculate the flexibility-check row");
    }
    const recalculatedFlexibilityValue = recalculatedFlexibilityRow[field];
    if (!isNumeric(recalculatedFlexibilityValue)) {
        throw new Error(`Could not recalculate flexibility for "${field}"`);
    }

    const flexibilityGridRow = grid.getRow(recalculatedFlexibilityRow._id);
    if (!flexibilityGridRow || typeof flexibilityGridRow.getCell !== "function") {
        throw new Error("Flexibility-check grid row was not found");
    }
    const flexibilityGridCell = flexibilityGridRow.getCell(field);
    if (
        !flexibilityGridCell
        || typeof flexibilityGridCell.getValue !== "function"
        || typeof flexibilityGridCell.setValue !== "function"
    ) {
        throw new Error(`Flexibility-check cell "${field}" was not found`);
    }
    const flexibilityGridRowData = flexibilityGridRow.getData?.();
    if (!isObject(flexibilityGridRowData)) {
        throw new Error("Could not read flexibility-check grid row data");
    }

    const gridOperations = [requireGeneratedOperation(
        makeSetGridCellValueOp(
            groupId,
            tablesStates.getOpCounter(),
            gridId,
            rowId,
            field,
            cellScore,
            buttonScore,
            rowData,
            false
        ),
        "the employee grid-cell operation"
    )];
    const previousFlexibilityValue = flexibilityGridCell.getValue();
    if (previousFlexibilityValue !== recalculatedFlexibilityValue) {
        gridOperations.push(requireGeneratedOperation(
            makeSetGridCellValueOp(
                groupId,
                tablesStates.getOpCounter(),
                gridId,
                recalculatedFlexibilityRow._id,
                field,
                previousFlexibilityValue,
                recalculatedFlexibilityValue,
                flexibilityGridRowData,
                false
            ),
            "the flexibility grid-cell operation"
        ));
    }

    if (!isNonEmptyString(scoreMenuElement.id)) {
        throw new Error("Score menu element does not have a valid ID");
    }
    const closeMenuOperation = requireGeneratedOperation(
        makeAddClassOp(
            groupId,
            tablesStates.getOpCounter(),
            scoreMenuElement.id.trim(),
            DEFAULT_HIDDEN_CLASS
        ),
        "the close-menu operation"
    );

    const operationStart = tablesStates.op.length;
    const previousTables = new Map([
        [allScoresTableId, tablesStates[allScoresTableId]],
        [currentScoresTableId, tablesStates[currentScoresTableId]],
        [flexibilityTableId, tablesStates[flexibilityTableId]]
    ]);
    const menuWasHidden = scoreMenuElement.classList.contains(DEFAULT_HIDDEN_CLASS);

    try {
        tablesStates.op.push(...tableOperations, ...gridOperations, closeMenuOperation);
        for (const tableId of [allScoresTableId, currentScoresTableId, flexibilityTableId]) {
            tablesStates[tableId] = stagedTablesStates[tableId];
        }

        cell.setValue(buttonScore);
        if (previousFlexibilityValue !== recalculatedFlexibilityValue) {
            flexibilityGridCell.setValue(recalculatedFlexibilityValue);
        }
        scoreMenuElement.classList.add(DEFAULT_HIDDEN_CLASS);
    } catch (err) {
        tablesStates.op.splice(operationStart);
        for (const [tableId, previousTable] of previousTables) {
            tablesStates[tableId] = previousTable;
        }
        try { cell.setValue(cellScore); } catch (_) {}
        try { flexibilityGridCell.setValue(previousFlexibilityValue); } catch (_) {}
        if (!menuWasHidden) scoreMenuElement.classList.remove?.(DEFAULT_HIDDEN_CLASS);
        throw err;
    }

    return {ok: true};
}


/**
 * Helper function that will make the updating of position requirements more streamlined and consistent.
 * @param {*} ctx object that contains all the variables required for the function.
 */
async function updatePositionRequirements({
    buttonScore,
    cellScore,
    field,
    rowId,
    rowData,
    cell,
    grid,
    gridId,
    scoreMenuElement,
    plantCode,
    departmentName,
    requirementTable,
    flexibilityTable,
    currentScoresTable,
    requirementTableId,
    flexibilityTableId,
    tablesStates,
    options
}){
    const fieldMatch = /^skill_(\d+)$/.exec(field);
    if (!fieldMatch) throw new Error(`Invalid skill field "${field}"`);

    const skillId = Number(fieldMatch[1]);
    if (!Number.isSafeInteger(skillId) || skillId <= 0) {
        throw new Error(`Invalid skill id in field "${field}"`);
    }

    const targetPositionId = rowData.positionId;
    if (!isNonEmptyString(targetPositionId) && !isNumeric(targetPositionId)) {
        throw new Error("Position row does not contain a valid positionId");
    }

    const requiredColumnsByTable = new Map([
        [requirementTableId, [
            "_id", "positionId", "skillId", "requiredScore",
            "departmentName", "plantCode"
        ]],
        [flexibilityTableId, [
            "_id", "positionId", "departmentName", "plantCode",
            "employeeId", "skillId", "requiredScore", "score", "scoreStatus"
        ]]
    ]);
    for (const [tableId, requiredColumns] of requiredColumnsByTable) {
        const table = tableId === requirementTableId
            ? requirementTable
            : flexibilityTable;
        const missingColumns = requiredColumns.filter(
            column => !table.columnNames().includes(column)
        );
        if (missingColumns.length > 0) {
            throw new Error(
                `Table "${tableId}" is missing columns: ${missingColumns.join(", ")}`
            );
        }
        if (!isArqueroTable(tablesStates[`Init${tableId}`])) {
            throw new Error(`Initial Arquero table "Init${tableId}" is missing or invalid`);
        }
    }

    const rowFilters = {
        positionId: targetPositionId,
        skillId,
        departmentName,
        plantCode
    };
    const requirementRows = getRowsMatching(
        requirementTable,
        rowFilters,
        requirementTableId
    );
    if (requirementRows.length !== 1) {
        throw new Error(
            `Expected exactly one requirement row for position ${targetPositionId} and skill ${skillId}`
        );
    }
    const requirementRow = requirementRows[0];
    if (!isNumeric(requirementRow._id)) {
        throw new Error(`Requirement row in "${requirementTableId}" does not have a numeric _id`);
    }
    const oldRequiredScore = ensureScore(requirementRow.requiredScore);
    if (ensureScore(cellScore) !== oldRequiredScore) {
        throw new Error("The grid score is out of sync with the requirement table");
    }

    const filteredFlexibilityTable = filterTableByColumns(
        flexibilityTable,
        rowFilters
    );
    if (!isArqueroTable(filteredFlexibilityTable)) {
        throw new Error(`Could not filter table "${flexibilityTableId}"`);
    }
    const flexibilityRows = filteredFlexibilityTable.objects();

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) {
        throw new Error("Failed to create a valid operation group ID");
    }

    const requirementQuery = unwrapSync(
        replaceIntoPositionRequirementsQueryParams(
            targetPositionId,
            skillId,
            buttonScore
        )
    );
    const tableOperations = [requireGeneratedOperation(
        makeSetCellValueOpForComposedTable(
            groupId,
            tablesStates.getOpCounter(),
            requirementTableId,
            requirementRow._id,
            "requiredScore",
            oldRequiredScore,
            buttonScore,
            requirementRow,
            [requirementQuery]
        ),
        `the requirement update operation for "${requirementTableId}"`
    )];

    // The flexibility source is a derived joined table. Keep its requirement
    // and status columns synchronized, but never commit these mirror updates.
    for (const flexibilityRow of flexibilityRows) {
        const scoreStatus = flexibilityRow.score == null
            ? "Not evaluated"
            : ensureScore(flexibilityRow.score) >= buttonScore
                ? "Meets requirement"
                : "Below requirement";
        for (const [column, newValue] of Object.entries({
            requiredScore: buttonScore,
            scoreStatus
        })) {
            addSetCellOperation({
                operations: tableOperations,
                groupId,
                tablesStates,
                tableId: flexibilityTableId,
                row: flexibilityRow,
                column,
                newValue,
                commitable: false
            });
        }
    }

    const stagedTablesStates = {
        ...tablesStates,
        op: [...tablesStates.op, ...tableOperations]
    };
    for (const tableId of [requirementTableId, flexibilityTableId]) {
        unwrapSync(updateTableOnTablesStates(tableId, stagedTablesStates));
    }

    const selectedDepartmentFilters = {plantCode, departmentName};
    const selectedRequirementTable = filterTableByColumns(
        stagedTablesStates[requirementTableId],
        selectedDepartmentFilters
    );
    const selectedCurrentScoresTable = filterTableByColumns(
        currentScoresTable,
        selectedDepartmentFilters
    );
    const selectedFlexibilityTable = filterTableByColumns(
        stagedTablesStates[flexibilityTableId],
        selectedDepartmentFilters
    );
    const {data: recalculatedGridData} = unwrapSync(generateCompetenceMatrixGridConfig(
        selectedRequirementTable,
        selectedCurrentScoresTable,
        selectedFlexibilityTable,
        options
    ));
    const recalculatedPositionRow = recalculatedGridData.find(dataRow => (
        dataRow._id === rowId && dataRow.Type === "P"
    ));
    if (!isObject(recalculatedPositionRow)) {
        throw new Error("Could not recalculate the position requirement row");
    }
    if (recalculatedPositionRow[field] !== buttonScore) {
        throw new Error(`Could not recalculate the requirement for "${field}"`);
    }

    const recalculatedFlexibilityRow = recalculatedGridData.find(
        dataRow => dataRow.Type === "FC"
    );
    if (!isObject(recalculatedFlexibilityRow)) {
        throw new Error("Could not recalculate the flexibility-check row");
    }
    const recalculatedFlexibilityValue = recalculatedFlexibilityRow[field];
    if (!isNumeric(recalculatedFlexibilityValue)) {
        throw new Error(`Could not recalculate flexibility for "${field}"`);
    }

    const flexibilityGridRow = grid.getRow(recalculatedFlexibilityRow._id);
    if (!flexibilityGridRow || typeof flexibilityGridRow.getCell !== "function") {
        throw new Error("Flexibility-check grid row was not found");
    }
    const flexibilityGridCell = flexibilityGridRow.getCell(field);
    if (
        !flexibilityGridCell
        || typeof flexibilityGridCell.getValue !== "function"
        || typeof flexibilityGridCell.setValue !== "function"
    ) {
        throw new Error(`Flexibility-check cell "${field}" was not found`);
    }
    const flexibilityGridRowData = flexibilityGridRow.getData?.();
    if (!isObject(flexibilityGridRowData)) {
        throw new Error("Could not read flexibility-check grid row data");
    }

    const gridOperations = [requireGeneratedOperation(
        makeSetGridCellValueOp(
            groupId,
            tablesStates.getOpCounter(),
            gridId,
            rowId,
            field,
            cellScore,
            buttonScore,
            rowData,
            false
        ),
        "the position grid-cell operation"
    )];
    const previousFlexibilityValue = flexibilityGridCell.getValue();
    if (previousFlexibilityValue !== recalculatedFlexibilityValue) {
        gridOperations.push(requireGeneratedOperation(
            makeSetGridCellValueOp(
                groupId,
                tablesStates.getOpCounter(),
                gridId,
                recalculatedFlexibilityRow._id,
                field,
                previousFlexibilityValue,
                recalculatedFlexibilityValue,
                flexibilityGridRowData,
                false
            ),
            "the flexibility grid-cell operation"
        ));
    }

    if (!isNonEmptyString(scoreMenuElement.id)) {
        throw new Error("Score menu element does not have a valid ID");
    }
    const closeMenuOperation = requireGeneratedOperation(
        makeAddClassOp(
            groupId,
            tablesStates.getOpCounter(),
            scoreMenuElement.id.trim(),
            DEFAULT_HIDDEN_CLASS
        ),
        "the close-menu operation"
    );

    const operationStart = tablesStates.op.length;
    const previousTables = new Map([
        [requirementTableId, tablesStates[requirementTableId]],
        [flexibilityTableId, tablesStates[flexibilityTableId]]
    ]);
    const menuWasHidden = scoreMenuElement.classList.contains(DEFAULT_HIDDEN_CLASS);

    try {
        tablesStates.op.push(...tableOperations, ...gridOperations, closeMenuOperation);
        tablesStates[requirementTableId] = stagedTablesStates[requirementTableId];
        tablesStates[flexibilityTableId] = stagedTablesStates[flexibilityTableId];

        cell.setValue(buttonScore);
        if (previousFlexibilityValue !== recalculatedFlexibilityValue) {
            flexibilityGridCell.setValue(recalculatedFlexibilityValue);
        }
        scoreMenuElement.classList.add(DEFAULT_HIDDEN_CLASS);
    } catch (err) {
        tablesStates.op.splice(operationStart);
        for (const [tableId, previousTable] of previousTables) {
            tablesStates[tableId] = previousTable;
        }
        try { cell.setValue(cellScore); } catch (_) {}
        try { flexibilityGridCell.setValue(previousFlexibilityValue); } catch (_) {}
        if (!menuWasHidden) scoreMenuElement.classList.remove?.(DEFAULT_HIDDEN_CLASS);
        throw err;
    }

    return {ok: true};
}


export async function onMenuScoreClick(event, ctx) {
    // define the function name for logging and error handling purposes
    const functionName = "onMenuScoreClick";

    // event should give a button 
    event?.stopPropagation?.();
    event?.preventDefault?.();

    // This is delegated from Tabulator's cellClick event. The event target may
    // be the SVG/use nested inside the score button.
    const buttonElement = event?.target?.closest?.(
        SCORE_MENU_OPTION_SELECTOR
    );
    if (!(buttonElement instanceof HTMLButtonElement)) {
        return fail(functionName, "Button element not found or invalid");
    }

    // Get the div container that has all the score menu options
    const scoreMenuElement = buttonElement.closest(SCORE_MENU_SELECTOR);
    if (!(scoreMenuElement instanceof HTMLDivElement)) {
        return fail(functionName, "Score menu element not found");
    }; 

    // get the button value
    let buttonScore = buttonElement.dataset.score;
    try{
        buttonScore = ensureScore(buttonScore);
    }catch(err){
        return failCatch(functionName, `An error occurred while handling the menu score click: ${err?.message ?? "Unknown error"}`);
    }; 

    // unwrap the ctx object 
    let {
        dtSupervisedPositionRequirementSkillsTableId,
        dtSupervisedPositionEmployeesFlexibilityCheckTableId, 
        dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
        dtSupervisedPositionEmployeesAllScoresTableId,
        plantCodeSelectorInputId,
        departmentNameSelectorInputId,
        gridId,
        tablesStates,
        registry,
        options = {}
    } = isObject(ctx) ? ctx : {};

    // get the departmentName and plantCode from the top selectors.

    // validate the required context properties
    if (!isNonEmptyString(dtSupervisedPositionRequirementSkillsTableId)) return fail(functionName, "Invalid or missing dtSupervisedPositionRequirementSkillsTableId");
    if (!isNonEmptyString(dtSupervisedPositionEmployeesFlexibilityCheckTableId)) return fail(functionName, "Invalid or missing dtSupervisedPositionEmployeesFlexibilityCheckTableId");
    if (!isNonEmptyString(dtSupervisedPositionEmployeesSkillCurrentScoresTableId)) return fail(functionName, "Invalid or missing dtSupervisedPositionEmployeesSkillCurrentScoresTableId");
    if (!isNonEmptyString(dtSupervisedPositionEmployeesAllScoresTableId)) return fail(functionName, "Invalid or missing dtSupervisedPositionEmployeesAllScoresTableId");
    if (!isNonEmptyString(plantCodeSelectorInputId)) return fail(functionName, "Invalid or missing plantCodeSelectorInputId");
    if (!isNonEmptyString(departmentNameSelectorInputId)) return fail(functionName, "Invalid or missing departmentNameSelectorInputId");
    if (!isNonEmptyString(gridId)) return fail(functionName, "Invalid or missing gridId");
    if (
        !isObject(tablesStates)
        || !Array.isArray(tablesStates.op)
        || typeof tablesStates.getOpCounter !== "function"
    ) {
        return fail(
            functionName,
            "tablesStates must contain an op array and getOpCounter() function"
        );
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail(functionName, "Invalid or missing registry.getGrid");
    if (!isObject(options)) return fail(functionName, "Invalid or missing options");

    // trim strings for safety
    dtSupervisedPositionRequirementSkillsTableId = dtSupervisedPositionRequirementSkillsTableId?.trim();
    dtSupervisedPositionEmployeesFlexibilityCheckTableId = dtSupervisedPositionEmployeesFlexibilityCheckTableId?.trim();
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId = dtSupervisedPositionEmployeesSkillCurrentScoresTableId?.trim();
    dtSupervisedPositionEmployeesAllScoresTableId = dtSupervisedPositionEmployeesAllScoresTableId?.trim();
    plantCodeSelectorInputId = plantCodeSelectorInputId.trim();
    departmentNameSelectorInputId = departmentNameSelectorInputId.trim();
    gridId = gridId?.trim();

    let plantCode, departmentName;
    try {
        plantCode = getSelectorValue(plantCodeSelectorInputId, "Plant code");
        departmentName = getSelectorValue(departmentNameSelectorInputId, "Department name");
    } catch (err) {
        return failCatch(functionName, err?.message ?? "Could not read the active selectors");
    }

    // validate them (if they are not selected, we silently return early)
    if (!isNonEmptyString(plantCode) || !isNonEmptyString(departmentName)) {
        try{
            const closeGroupId = createOperationGroupId();
            if (!isNonEmptyString(closeGroupId)) throw new Error("Could not generate a valid operation group id");
            const classOperation = requireGeneratedOperation(
                makeAddClassOp(
                    closeGroupId,
                    tablesStates.getOpCounter(),
                    scoreMenuElement.id,
                    DEFAULT_HIDDEN_CLASS
                ),
                "the close-menu operation"
            );
            scoreMenuElement.classList.add(DEFAULT_HIDDEN_CLASS);
            tablesStates.op.push(classOperation);

            return {ok: true};
        }catch(err){
            return failCatch(functionName, err?.message?? 'Unknown error');
        }
    };

    const scoreCellElement = buttonElement.closest(
        ".competence-matrix__score-cell[data-row-id][data-field]"
    );
    if (!(scoreCellElement instanceof HTMLDivElement)) {
        return fail(functionName, "Score cell metadata element not found");
    }

    const rowId = scoreCellElement.dataset.rowId;
    const field = scoreCellElement.dataset.field;
    if (!isNonEmptyString(rowId)) {
        return fail(functionName, "Score cell data-row-id is missing or invalid");
    }
    if (!isNonEmptyString(field)) {
        return fail(functionName, "Score cell data-field is missing or invalid");
    }

    let grid;
    try {
        grid = unwrapSync(registry.getGrid(gridId.trim()));
        if (!isTabulatorGrid(grid)) return fail(functionName, `Grid "${gridId}" is not a valid Tabulator grid`);
        if (typeof grid.getRow !== "function") return fail(functionName, `Grid "${gridId}" does not provide getRow()`);
    } catch (err) {
        return failCatch(
            functionName,
            `Could not get grid "${gridId}": ${err?.message ?? "Unknown error"}`
        );
    }
    // get the row 
    const row = grid.getRow(rowId.trim());
    if (!row || typeof row.getCell !== "function") {
        return fail(functionName, `Row "${rowId}" was not found in grid "${gridId}"`);
    }

    // get the object representing the row's data
    const rowData = row.getData();
    if (!isObject(rowData)) {
        return fail(functionName, `Could not retrieve data for row "${rowId}" in grid "${gridId}"`);
    }

    // get the cell
    const cell = row.getCell(field.trim());
    if (
        !cell
        || typeof cell.getElement !== "function"
        || typeof cell.getValue !== "function"
        || typeof cell.setValue !== "function"
    ) {
        return fail(
            functionName,
            `Cell "${field}" was not found in row "${rowId}"`
        );
    }

    // verify that the clicked score menu belongs to the resolved cell
    if (cell.getElement() !== scoreCellElement.closest(".tabulator-cell")) {
        return fail(functionName, "Resolved Tabulator cell does not own the clicked score menu");
    }
    // get the value of the cell
    let cellScore; 
    try{
        cellScore = cell.getValue();
        cellScore = cellScore == null ? null : ensureScore(cellScore);
    }catch(err){
        return failCatch(
            functionName,
            `Could not get value of cell "${field}" in row "${rowId}": ${err?.message ?? "Unknown error"}`
        );
    };

    if (cellScore === buttonScore) {
        const groupId = createOperationGroupId();
        if (!isNonEmptyString(groupId)) {
            return fail(functionName, "Failed to create a valid operation group ID");
        }
        // generate the class operation to the menu to hide it
        const scoreMenuElementId = scoreMenuElement.id;
        if (!isNonEmptyString(scoreMenuElementId)) {
            return fail(functionName, "Score menu element does not have a valid ID");
        };
        // generate the operation
        const op = makeAddClassOp(
            groupId,
            tablesStates.getOpCounter(),
            scoreMenuElementId,
            DEFAULT_HIDDEN_CLASS
        );
        if (!op) {
            return fail(functionName, "Could not create the close-menu operation");
        }

        // add the class operation to the table's operation queue
        scoreMenuElement.classList.add(DEFAULT_HIDDEN_CLASS);
        // push it to the tablesStates
        tablesStates.op.push(op);

        return {ok: true}
    };

    // get the type of the row 
    let rowType, colName;
    try{
        rowType = row.getData()?.Type ?? null;
        colName = field.trim().toLowerCase();
        if (!isNonEmptyString(rowType) || !isNonEmptyString(colName)) {
            return fail(functionName, `Invalid row or column data: rowType="${rowType}", colName="${colName}"`);
        };
        rowType = rowType.trim().toLowerCase();
    }catch(err){
        return failCatch(
            functionName,
            `Could not get type of row "${rowId}": ${err?.message ?? "Unknown error"}`
        );
    };

    // get the tables from the current state
    let dtSupervisedPositionRequirementSkillsTable = tablesStates[dtSupervisedPositionRequirementSkillsTableId];
    let dtSupervisedPositionEmployeesFlexibilityCheckTable = tablesStates[dtSupervisedPositionEmployeesFlexibilityCheckTableId];
    let dtSupervisedPositionEmployeesSkillCurrentScoresTable = tablesStates[dtSupervisedPositionEmployeesSkillCurrentScoresTableId];
    let dtSupervisedPositionEmployeesAllScoresTable = tablesStates[dtSupervisedPositionEmployeesAllScoresTableId];
  
    // validate as arquero tables
    if (!isArqueroTable(dtSupervisedPositionRequirementSkillsTable)) {
        return fail(functionName, "Invalid Arquero table: dtSupervisedPositionRequirementSkillsTable");
    }
    if (!isArqueroTable(dtSupervisedPositionEmployeesFlexibilityCheckTable)) {
        return fail(functionName, "Invalid Arquero table: dtSupervisedPositionEmployeesFlexibilityCheckTable");
    }
    if (!isArqueroTable(dtSupervisedPositionEmployeesSkillCurrentScoresTable)) {
        return fail(functionName, "Invalid Arquero table: dtSupervisedPositionEmployeesSkillCurrentScoresTable");
    }
    if (!isArqueroTable(dtSupervisedPositionEmployeesAllScoresTable)) {
        return fail(functionName, "Invalid Arquero table: dtSupervisedPositionEmployeesAllScoresTable");
    }

    // get the user
    let evaluatedByEmployeeId;
    try{
        evaluatedByEmployeeId = '1/0087'; // bypassed for the moment
        // for the moment, this gets BYPASSED
        // evaluatedByEmployeeId = await unwrap(window.api.getEmployeeIdFromUsername('employees'));
    }catch(err){
        return failCatch(
            functionName,
            `Could not get user: ${err?.message ?? "Unknown error"}`
        );
    };

    // switch the type
    switch(rowType){
        case 'e': 
            try{
                return await updateEmployeeScore({
                    buttonScore,
                    cellScore,
                    field: field.trim().toLowerCase(),
                    rowId: rowId.trim(),
                    rowData,
                    cell,
                    grid,
                    gridId,
                    scoreMenuElement,
                    plantCode,
                    departmentName,
                    evaluatedByEmployeeId,
                    requirementTable: dtSupervisedPositionRequirementSkillsTable,
                    flexibilityTable: dtSupervisedPositionEmployeesFlexibilityCheckTable,
                    currentScoresTable: dtSupervisedPositionEmployeesSkillCurrentScoresTable,
                    allScoresTable: dtSupervisedPositionEmployeesAllScoresTable,
                    flexibilityTableId: dtSupervisedPositionEmployeesFlexibilityCheckTableId,
                    currentScoresTableId: dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
                    allScoresTableId: dtSupervisedPositionEmployeesAllScoresTableId,
                    tablesStates,
                    options
                });

            }catch(err){
                return failCatch(
                    functionName,
                    `Error processing row of type "e": ${err?.message ?? "Unknown error"}`
                );
            }
            
        case 'p':
            try {
                return await updatePositionRequirements({
                    buttonScore,
                    cellScore,
                    field: field.trim().toLowerCase(),
                    rowId: rowId.trim(),
                    rowData,
                    cell,
                    grid,
                    gridId,
                    scoreMenuElement,
                    plantCode,
                    departmentName,
                    requirementTable: dtSupervisedPositionRequirementSkillsTable,
                    flexibilityTable: dtSupervisedPositionEmployeesFlexibilityCheckTable,
                    currentScoresTable: dtSupervisedPositionEmployeesSkillCurrentScoresTable,
                    requirementTableId: dtSupervisedPositionRequirementSkillsTableId,
                    flexibilityTableId: dtSupervisedPositionEmployeesFlexibilityCheckTableId,
                    tablesStates,
                    options
                });
            } catch (err) {
                return failCatch(
                    functionName,
                    `Error processing row of type "p": ${err?.message ?? "Unknown error"}`
                );
            }
        
        default: 
            return fail(functionName, `Unknown row type: "${rowType}"`);
    }
}; 
