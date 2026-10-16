import {
    createOperationGroupId,
    fail,
    failCatch,
    unwrap,
    unwrapSync
} from "../../../functions/utils.js";
import {
    isNonEmptyString,
    isObject,
    isNumeric,
    isTabulatorGrid,
    isArqueroTable,
    resolveElementSpecificOptions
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
import {
    applyGridCellValueMutations,
    updateTableOnTablesStates
} from "../../../functions/operations/application/operation_application.js";
import {generateCompetenceMatrixGridConfig} from "../helpers/helpers.js";
import {getCompetenceMatrixCellElementId} from "../helpers/formatters.js";

import {
    getAllPositionsFromDepartmentNameAndPositionNameQueryParams
} from "../../../queries/SELECT/queryWrappers.js";

import { 
    getUpdateCurrentScoresQueryParams,
    replaceIntoDepartmentSkillsQueryParams,
    replaceIntoPositionRequirementsInAllPlantsQueryParams
} from "../../../queries/UPDATE/queryWrapper.js";

import {
    getInsertScoreQueryParams,
    insertCurrentScoreQueryParams
} from "../../../queries/INSERT/queryWrappers.js";

const MATRIX_TYPES_WITH_SCORE_MENU = new Set(["p", "e"]);
const DEFAULT_HIDDEN_CLASS = "hidden";
const FLEXIBILITY_MET_CLASS = "competence-flexibility--met";
const FLEXIBILITY_UNMET_CLASS = "competence-flexibility--unmet";
const SCORE_MENU_SELECTOR = ".competence-matrix__score-selector, .score-menu";
const SCORE_MENU_OPTION_SELECTOR =
    "button.competence-matrix__score-selector-option[data-score]";

// helper to wait for the grid interaction to settle
function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}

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

    const tablesStates = ctx?.tablesStates;
    if (!isObject(tablesStates)) return fail(functionName, "Invalid tablesStates object.");

    try {
        const row = cell.getRow();
        if (!row || typeof row.getData !== "function") {
            return fail(functionName, "cell row must provide getData()");
        }

        const type = row.getData()?.Type;
        if (!isNonEmptyString(type)) {
            return fail(functionName, "type is not a non-empty string");
        }

        if (!tablesStates?.hasAccess && type.trim().toLowerCase() === 'p') return {ok: true};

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
    const recalculatedEmployeeRow = recalculatedGridData.find(dataRow => (
        dataRow._id === rowId && dataRow.Type === "E"
    ));
    if (!isObject(recalculatedEmployeeRow)) {
        throw new Error("Could not recalculate the employee row");
    }
    const recalculatedTotalScore = recalculatedEmployeeRow.totalScore;
    if (!isNumeric(recalculatedTotalScore)) {
        throw new Error("Could not recalculate the employee total score");
    }

    const employeeGridRow = grid.getRow(rowId);
    if (!employeeGridRow || typeof employeeGridRow.getCell !== "function") {
        throw new Error("Employee grid row was not found");
    }
    const employeeTotalScoreCell = employeeGridRow.getCell("totalScore");
    if (
        !employeeTotalScoreCell
        || typeof employeeTotalScoreCell.getValue !== "function"
        || typeof employeeTotalScoreCell.setValue !== "function"
    ) {
        throw new Error("Employee total-score cell was not found");
    }
    const previousTotalScore = employeeTotalScoreCell.getValue();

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
    if (previousTotalScore !== recalculatedTotalScore) {
        gridOperations.push(requireGeneratedOperation(
            makeSetGridCellValueOp(
                groupId,
                tablesStates.getOpCounter(),
                gridId,
                rowId,
                "totalScore",
                previousTotalScore,
                recalculatedTotalScore,
                rowData,
                false
            ),
            "the employee total-score grid operation"
        ));
    }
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
        if (previousTotalScore !== recalculatedTotalScore) {
            employeeTotalScoreCell.setValue(recalculatedTotalScore);
        }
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
        try {
            if (previousTotalScore !== recalculatedTotalScore) {
                employeeTotalScoreCell.setValue(previousTotalScore);
            }
        } catch (_) {}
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

    // Get every equivalent position so the requirement stays consistent
    // across plants.
    const positionName = rowData.name;

    if (!isNonEmptyString(positionName)) {
        throw new Error(`Invalid position name for requirement row with _id ${requirementRow._id}`);
    }
    if (!isNonEmptyString(departmentName)) {
        throw new Error(`Invalid department name for requirement row with _id ${requirementRow._id}`);
    }

    const selectQueryParams = unwrapSync(
        getAllPositionsFromDepartmentNameAndPositionNameQueryParams(
            departmentName,
            positionName
        )
    );
    if (typeof globalThis.window?.api?.dbExecute !== "function") {
        throw new Error("window.api.dbExecute is not available");
    }

    const dbResult = await unwrap(window.api.dbExecute(selectQueryParams, true));
    const positionRows = dbResult?.rows;
    if (!Array.isArray(positionRows)) {
        throw new Error("Position query did not return a rows array");
    }

    const positionIdsToModify = positionRows.map(row => row?.positionId);
    if (positionIdsToModify.length === 0) {
        throw new Error(
            `No positions found for department "${departmentName}" and position "${positionName}"`
        );
    }

    const positionRequirementQueries = unwrapSync(
        replaceIntoPositionRequirementsInAllPlantsQueryParams(
            positionIdsToModify,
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
            positionRequirementQueries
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

    const employeeRequiredScoreUpdates = [];
    for (const recalculatedEmployeeRow of recalculatedGridData.filter(
        dataRow => dataRow.Type === "E"
    )) {
        const employeeGridRow = grid.getRow(recalculatedEmployeeRow._id);
        if (!employeeGridRow || typeof employeeGridRow.getCell !== "function") {
            throw new Error(
                `Employee grid row "${recalculatedEmployeeRow._id}" was not found`
            );
        }

        const requiredScoreCell = employeeGridRow.getCell("totalRequiredScore");
        const totalScoreCell = employeeGridRow.getCell("totalScore");
        if (
            !requiredScoreCell
            || typeof requiredScoreCell.getValue !== "function"
            || typeof requiredScoreCell.setValue !== "function"
            || !totalScoreCell
        ) {
            throw new Error(
                `Employee total cells for "${recalculatedEmployeeRow._id}" were not found`
            );
        }

        const previousValue = requiredScoreCell.getValue();
        const recalculatedValue = recalculatedEmployeeRow.totalRequiredScore;
        if (!isNumeric(recalculatedValue)) {
            throw new Error(
                `Could not recalculate the required-score total for "${recalculatedEmployeeRow._id}"`
            );
        }
        if (previousValue === recalculatedValue) continue;

        employeeRequiredScoreUpdates.push({
            row: employeeGridRow,
            rowData: employeeGridRow.getData?.() ?? recalculatedEmployeeRow,
            requiredScoreCell,
            totalScoreCell,
            previousValue,
            recalculatedValue,
            recalculatedEmployeeRow
        });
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
    for (const update of employeeRequiredScoreUpdates) {
        gridOperations.push(requireGeneratedOperation(
            makeSetGridCellValueOp(
                groupId,
                tablesStates.getOpCounter(),
                gridId,
                update.recalculatedEmployeeRow._id,
                "totalRequiredScore",
                update.previousValue,
                update.recalculatedValue,
                update.rowData,
                false
            ),
            "the employee required-score total grid operation"
        ));
    }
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
        for (const update of employeeRequiredScoreUpdates) {
            update.requiredScoreCell.setValue(update.recalculatedValue);
            if (typeof update.totalScoreCell.reformat === "function") {
                update.totalScoreCell.reformat();
            } else {
                update.row.reformat?.();
            }
        }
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
        for (const update of employeeRequiredScoreUpdates) {
            try {
                update.requiredScoreCell.setValue(update.previousValue);
                if (typeof update.totalScoreCell.reformat === "function") {
                    update.totalScoreCell.reformat();
                } else {
                    update.row.reformat?.();
                }
            } catch (_) {}
        }
        try { flexibilityGridCell.setValue(previousFlexibilityValue); } catch (_) {}
        if (!menuWasHidden) scoreMenuElement.classList.remove?.(DEFAULT_HIDDEN_CLASS);
        throw err;
    }

    return {ok: true};
}


/**
 * Function that will be assigned as a callback the the selector menu of the score options.
 * Function has to keep the updated data, and then the rest may come.
 *
 * @param {MouseEvent} event mouse event.
 * @param {Object} ctx The context object containing various table IDs, selectors, and state information.
 * @returns {Object} An object indicating the success or failure of the operation.
 */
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


/**
 * Callback that will be assigned to the double-click event of a cell in the department required grid.
 * @param {MouseEvent} event The mouse event triggered by the double-click.
 * @param {*} ctx The context of the grid cell.
 * @returns {{ok: true} | {ok: false, error: string }} An object indicating the success or failure of the operation.
 */
export function onGridDepartmentRequiredCellDoubleClick(eventArgs, ctx){
    const functionName = "onGridDepartmentRequiredCellDoubleClick";
    const sessionKey = "__editing__";

    const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];
    if (!cell || e?.target?.closest?.("input, textarea, select, [contenteditable='true']")) return {ok: true};

    e?.preventDefault?.();
    e?.stopPropagation?.();

    let {
        gridId,
        plantCodeSelectorInputId,
        departmentNameSelectorInputId,
        requirementsTableId,
        flexibilityTableId,
        currentScoresTableId,
        tablesStates,
        registry,
        tableData,
        blockedCols = [],
        options = {}
    } = ctx ?? {};

    if (!isNonEmptyString(gridId)) return fail(functionName, "gridId must be a non-empty string.");
    if (!isNonEmptyString(plantCodeSelectorInputId)) return fail(functionName, "plantCodeSelectorInputId must be a non-empty string.");
    if (!isNonEmptyString(departmentNameSelectorInputId)) return fail(functionName, "departmentNameSelectorInputId must be a non-empty string.");
    if (!isNonEmptyString(requirementsTableId)) return fail(functionName, "requirementsTableId must be a non-empty string.");
    if (!isNonEmptyString(flexibilityTableId)) return fail(functionName, "flexibilityTableId must be a non-empty string.");
    if (!isNonEmptyString(currentScoresTableId)) return fail(functionName, "currentScoresTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "tablesStates must contain an op array and getOpCounter() function.");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) {
        return fail(functionName, "tableData must contain bases and views objects.");
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "registry must provide getGrid().");
    }

    gridId = gridId.trim();
    plantCodeSelectorInputId = plantCodeSelectorInputId.trim();
    departmentNameSelectorInputId = departmentNameSelectorInputId.trim();
    requirementsTableId = requirementsTableId.trim();
    flexibilityTableId = flexibilityTableId.trim();
    currentScoresTableId = currentScoresTableId.trim();
    blockedCols = Array.isArray(blockedCols) ? blockedCols : [];
    options = isObject(options) ? options : {};

    const requirementsTable = tablesStates[requirementsTableId];
    const flexibilityTable = tablesStates[flexibilityTableId];
    const currentScoresTable = tablesStates[currentScoresTableId];
    const initialRequirementsTable = tablesStates[`Init${requirementsTableId}`];
    const initialFlexibilityTable = tablesStates[`Init${flexibilityTableId}`];
    if (!isArqueroTable(requirementsTable)) {
        return fail(functionName, `tablesStates.${requirementsTableId} must be an Arquero table.`);
    }
    if (!isArqueroTable(initialRequirementsTable)) {
        return fail(functionName, `tablesStates.Init${requirementsTableId} must be an Arquero table.`);
    }
    if (!isArqueroTable(flexibilityTable)) {
        return fail(functionName, `tablesStates.${flexibilityTableId} must be an Arquero table.`);
    }
    if (!isArqueroTable(initialFlexibilityTable)) {
        return fail(functionName, `tablesStates.Init${flexibilityTableId} must be an Arquero table.`);
    }
    if (!isArqueroTable(currentScoresTable)) {
        return fail(functionName, `tablesStates.${currentScoresTableId} must be an Arquero table.`);
    }

    const requiredSourceColumns = [
        "_id",
        "departmentId",
        "departmentName",
        "plantCode",
        "skillId",
        "requiredPeople"
    ];
    const missingSourceColumns = requiredSourceColumns.filter(
        columnName => !requirementsTable.columnNames().includes(columnName)
    );
    if (missingSourceColumns.length > 0) {
        return fail(
            functionName,
            `Requirements table is missing columns: ${missingSourceColumns.join(", ")}.`
        );
    }

    const requiredFlexibilityColumns = [
        "_id",
        "departmentId",
        "departmentName",
        "plantCode",
        "employeeId",
        "positionId",
        "skillId",
        "requiredScore",
        "requiredPeople",
        "score"
    ];
    const missingFlexibilityColumns = requiredFlexibilityColumns.filter(
        columnName => !flexibilityTable.columnNames().includes(columnName)
    );
    if (missingFlexibilityColumns.length > 0) {
        return fail(
            functionName,
            `Flexibility table is missing columns: ${missingFlexibilityColumns.join(", ")}.`
        );
    }

    const table = cell.getTable?.();
    const tableId = table?.element?.id;
    if (!tableId) return {ok: true};
    if (tableId !== gridId) {
        return fail(functionName, "gridId does not match the clicked grid table id.");
    }

    const row = cell.getRow?.();
    const rowKey = row?.getIndex?.();
    const colKey = cell.getField?.();
    if (rowKey == null || !isNonEmptyString(colKey)) return {ok: true};
    const normalizedRowKey = String(rowKey).trim();
    if (!isNonEmptyString(normalizedRowKey)) {
        return fail(functionName, "The selected row must have a non-empty row index.");
    }

    const normalizedColKey = colKey.trim();
    const blockedColsSet = new Set(blockedCols.map(columnName => String(columnName).trim()));
    const skillFieldMatch = /^skill_(\d+)$/.exec(normalizedColKey);
    if (!skillFieldMatch || blockedColsSet.has(normalizedColKey)) return {ok: true};

    const skillId = Number(skillFieldMatch[1]);
    if (!Number.isSafeInteger(skillId) || skillId <= 0) {
        return fail(functionName, `Invalid skill field "${normalizedColKey}".`);
    }

    const rowData = {...(row.getData?.() ?? {})};
    if (!isObject(rowData) || Object.keys(rowData).length === 0) {
        return fail(functionName, "Could not read the selected row data.");
    }

    // This editor only applies to the derived "Department Required" summary row.
    const rowType = rowData.Type;
    if (!isNonEmptyString(rowType) || rowType.trim().toLowerCase() !== "pr") {
        return {ok: true};
    }

    const rowId = rowData._id;
    if (!isNonEmptyString(rowId) || rowId.trim() !== normalizedRowKey) {
        return fail(functionName, "The selected row has an invalid or inconsistent _id.");
    }

    const oldValue = cell.getValue?.();
    if (table[sessionKey]) return {ok: true};

    const tableOptions = resolveElementSpecificOptions(options, gridId);
    const showChangeDialogs = isObject(tableOptions) && typeof tableOptions.showChangeDialogs === "boolean"
        ? tableOptions.showChangeDialogs
        : true;

    // Read the active filters before locking an edit session so a validation
    // failure cannot leave the grid permanently marked as editing.
    let plantCode, departmentName;
    try{
        plantCode = getSelectorValue(plantCodeSelectorInputId, "Plant code");
        departmentName = getSelectorValue(departmentNameSelectorInputId, "Department name");

        if (!isNonEmptyString(plantCode)) throw new Error("Plant code is required.");
        if (!isNonEmptyString(departmentName)) throw new Error("Department name is required.");
    }catch(err){
        return failCatch(
            functionName,
            err?.message ?? "Could not read the active plant and department selectors."
        );
    }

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
        const message = resultOrError?.error?.message
            ?? resultOrError?.message
            ?? "Unknown department requirement edit error.";
        console.error(message, resultOrError);
        if (showChangeDialogs && globalThis.window?.api?.showErrorDialog) {
            try { await utils.unwrap(globalThis.window.api.showErrorDialog(message)); } catch (_) {}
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

    async function commitEdit(newValueRaw) {
        if (committed) return {ok: true};

        const normalizedRawValue = typeof newValueRaw === "string"
            ? newValueRaw.trim()
            : newValueRaw;
        if (normalizedRawValue == null || normalizedRawValue === "") {
            return rollbackAndFail("Required people cannot be empty.");
        }

        const newValue = Number(normalizedRawValue);
        if (!Number.isSafeInteger(newValue) || newValue < 0) {
            return rollbackAndFail("Required people must be a non-negative integer.");
        }

        if (oldValue == null || (typeof oldValue === "string" && oldValue.trim() === "")) {
            return rollbackAndFail("The current required-people value is invalid.");
        }
        const oldValueNumber = Number(oldValue);
        if (!Number.isSafeInteger(oldValueNumber) || oldValueNumber < 0) {
            return rollbackAndFail("The current required-people value is invalid.");
        }
        if (oldValueNumber === newValue) {
            committed = true;
            revertUI();
            cleanup();
            return {ok: true};
        }

        let matchingRows;
        let matchingFlexibilityRows;
        let departmentId;
        try{
            const requirementsTableFiltered = filterTableByColumns(
                requirementsTable,
                {departmentName, plantCode, skillId}
            );
            if (!isArqueroTable(requirementsTableFiltered)) {
                throw new Error("Filtered requirements table is not a valid Arquero table.");
            }

            matchingRows = requirementsTableFiltered.objects();
            if (!Array.isArray(matchingRows) || matchingRows.length === 0) {
                throw new Error("No requirement rows match the selected department and skill.");
            }

            const departmentIds = new Set();
            for (const sourceRow of matchingRows) {
                if (!isNumeric(sourceRow?._id)) {
                    throw new Error("A matching requirement row has an invalid _id.");
                }

                const normalizedDepartmentId = Number(sourceRow.departmentId);
                if (!Number.isSafeInteger(normalizedDepartmentId) || normalizedDepartmentId <= 0) {
                    throw new Error("A matching requirement row has an invalid departmentId.");
                }
                departmentIds.add(normalizedDepartmentId);

                const sourceOldValue = Number(sourceRow.requiredPeople);
                if (!Number.isSafeInteger(sourceOldValue) || sourceOldValue < 0) {
                    throw new Error("A matching requirement row has an invalid requiredPeople value.");
                }
                if (sourceOldValue !== oldValueNumber) {
                    throw new Error("The grid value is out of sync with the requirements table.");
                }
            }

            if (departmentIds.size !== 1) {
                throw new Error("The selected department name resolves to multiple department IDs.");
            }
            [departmentId] = departmentIds;

            const filteredFlexibilityTable = filterTableByColumns(
                flexibilityTable,
                {departmentName, plantCode, skillId}
            );
            if (!isArqueroTable(filteredFlexibilityTable)) {
                throw new Error("Filtered flexibility table is not a valid Arquero table.");
            }
            matchingFlexibilityRows = filteredFlexibilityTable.objects();
            if (!Array.isArray(matchingFlexibilityRows)) {
                throw new Error("Filtered flexibility table does not contain valid rows.");
            }
            for (const flexibilityRow of matchingFlexibilityRows) {
                if (!isNumeric(flexibilityRow?._id)) {
                    throw new Error("A matching flexibility row has an invalid _id.");
                }
                if (Number(flexibilityRow.departmentId) !== departmentId) {
                    throw new Error("A matching flexibility row has an inconsistent departmentId.");
                }
                if (Number(flexibilityRow.requiredPeople) !== oldValueNumber) {
                    throw new Error("The flexibility table is out of sync with the requirements table.");
                }
            }
        }catch(err){
            return rollbackAndFail(
                err?.message ?? "Failed to resolve the selected department and skill."
            );
        }

        const groupId = createOperationGroupId();
        if (!isNonEmptyString(groupId)) {
            return rollbackAndFail("Could not generate a valid operation group ID.");
        }

        let tableOperations;
        let gridOperations;
        let classOperations;
        let stagedTablesStates;
        let flexibilityGridRow;
        let flexibilityGridCell;
        let previousFlexibilityValue;
        let recalculatedFlexibilityValue;
        try {
            const queryParams = unwrapSync(
               replaceIntoDepartmentSkillsQueryParams(
                    departmentId,
                    skillId,
                    newValue
               )
            );

            // The joined requirements query can repeat one department/skill
            // once per position. Update each local row, but commit the single
            // departmentSkills REPLACE query only on the first operation.
            tableOperations = matchingRows.map((sourceRow, index) => (
                requireGeneratedOperation(
                    makeSetCellValueOpForComposedTable(
                        groupId,
                        tablesStates.getOpCounter(),
                        requirementsTableId,
                        sourceRow._id,
                        "requiredPeople",
                        sourceRow.requiredPeople,
                        newValue,
                        sourceRow,
                        index === 0 ? [queryParams] : [],
                        index === 0
                    ),
                    `the required-people table operation for row ${sourceRow._id}`
                )
            ));

            // requiredPeople is repeated in the joined flexibility source as
            // well. Keep those rows synchronized locally without generating
            // additional database writes.
            for (const flexibilityRow of matchingFlexibilityRows) {
                addSetCellOperation({
                    operations: tableOperations,
                    groupId,
                    tablesStates,
                    tableId: flexibilityTableId,
                    row: flexibilityRow,
                    column: "requiredPeople",
                    newValue,
                    commitable: false
                });
            }

            stagedTablesStates = {
                ...tablesStates,
                op: [...tablesStates.op, ...tableOperations]
            };
            for (const affectedTableId of [requirementsTableId, flexibilityTableId]) {
                unwrapSync(updateTableOnTablesStates(
                    affectedTableId,
                    stagedTablesStates
                ));
            }

            // Recalculate through the same matrix pipeline used by the other
            // score callbacks. Although changing requiredPeople normally
            // leaves the qualified-person count unchanged, the FC formatter
            // compares that count against the PR value and must be refreshed.
            const selectedDepartmentFilters = {plantCode, departmentName};
            const selectedRequirementTable = filterTableByColumns(
                stagedTablesStates[requirementsTableId],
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
            const {data: recalculatedGridData} = unwrapSync(
                generateCompetenceMatrixGridConfig(
                    selectedRequirementTable,
                    selectedCurrentScoresTable,
                    selectedFlexibilityTable,
                    options
                )
            );

            const recalculatedRequiredRow = recalculatedGridData.find(
                dataRow => dataRow._id === normalizedRowKey && dataRow.Type === "PR"
            );
            if (
                !isObject(recalculatedRequiredRow)
                || Number(recalculatedRequiredRow[normalizedColKey]) !== newValue
            ) {
                throw new Error(
                    `Could not recalculate the department requirement for "${normalizedColKey}".`
                );
            }

            const recalculatedFlexibilityRow = recalculatedGridData.find(
                dataRow => dataRow.Type === "FC"
            );
            if (!isObject(recalculatedFlexibilityRow)) {
                throw new Error("Could not recalculate the flexibility-check row.");
            }
            recalculatedFlexibilityValue = recalculatedFlexibilityRow[normalizedColKey];
            if (!isNumeric(recalculatedFlexibilityValue)) {
                throw new Error(
                    `Could not recalculate flexibility for "${normalizedColKey}".`
                );
            }

            flexibilityGridRow = table.getRow?.(recalculatedFlexibilityRow._id);
            if (!flexibilityGridRow || typeof flexibilityGridRow.getCell !== "function") {
                throw new Error("Flexibility-check grid row was not found.");
            }
            flexibilityGridCell = flexibilityGridRow.getCell(normalizedColKey);
            if (
                !flexibilityGridCell
                || typeof flexibilityGridCell.getValue !== "function"
                || typeof flexibilityGridCell.setValue !== "function"
            ) {
                throw new Error(
                    `Flexibility-check cell "${normalizedColKey}" was not found.`
                );
            }
            const flexibilityGridRowData = flexibilityGridRow.getData?.();
            if (!isObject(flexibilityGridRowData)) {
                throw new Error("Could not read flexibility-check grid row data.");
            }

            previousFlexibilityValue = flexibilityGridCell.getValue();
            gridOperations = [requireGeneratedOperation(
                makeSetGridCellValueOp(
                    groupId,
                    tablesStates.getOpCounter(),
                    gridId,
                    normalizedRowKey,
                    normalizedColKey,
                    oldValue,
                    newValue,
                    rowData,
                    false
                ),
                "the department-required grid operation"
            )];
            if (previousFlexibilityValue !== recalculatedFlexibilityValue) {
                gridOperations.push(requireGeneratedOperation(
                    makeSetGridCellValueOp(
                        groupId,
                        tablesStates.getOpCounter(),
                        gridId,
                        recalculatedFlexibilityRow._id,
                        normalizedColKey,
                        previousFlexibilityValue,
                        recalculatedFlexibilityValue,
                        flexibilityGridRowData,
                        false
                    ),
                    "the flexibility-check grid operation"
                ));
            }

            classOperations = [];
            const previousFlexibilityClass = (
                Number(previousFlexibilityValue) >= oldValueNumber
            )
                ? FLEXIBILITY_MET_CLASS
                : FLEXIBILITY_UNMET_CLASS;
            const recalculatedFlexibilityClass = (
                Number(recalculatedFlexibilityValue) >= newValue
            )
                ? FLEXIBILITY_MET_CLASS
                : FLEXIBILITY_UNMET_CLASS;

            if (previousFlexibilityClass !== recalculatedFlexibilityClass) {
                const flexibilityCellElement = flexibilityGridCell.getElement?.();
                if (!flexibilityCellElement?.classList) {
                    throw new Error(
                        `Flexibility-check cell "${normalizedColKey}" does not have a valid DOM element.`
                    );
                }

                if (!isNonEmptyString(flexibilityCellElement.id)) {
                    flexibilityCellElement.id = getCompetenceMatrixCellElementId(
                        recalculatedFlexibilityRow._id,
                        normalizedColKey
                    );
                }
                if (!isNonEmptyString(flexibilityCellElement.id)) {
                    throw new Error(
                        `Could not assign an id to flexibility-check cell "${normalizedColKey}".`
                    );
                }

                classOperations.push(
                    requireGeneratedOperation(
                        makeRemoveClassOp(
                            groupId,
                            tablesStates.getOpCounter(),
                            flexibilityCellElement.id.trim(),
                            previousFlexibilityClass
                        ),
                        "the previous flexibility-color class operation"
                    ),
                    requireGeneratedOperation(
                        makeAddClassOp(
                            groupId,
                            tablesStates.getOpCounter(),
                            flexibilityCellElement.id.trim(),
                            recalculatedFlexibilityClass
                        ),
                        "the new flexibility-color class operation"
                    )
                );
            }
        } catch (err) {
            return rollbackAndFail(
                err?.message ?? "Could not build the department requirement operations."
            );
        }

        committed = true;
        const operationStart = tablesStates.op.length;
        const previousTables = new Map([
            [requirementsTableId, tablesStates[requirementsTableId]],
            [flexibilityTableId, tablesStates[flexibilityTableId]]
        ]);

        try {
            tablesStates.op.push(
                ...tableOperations,
                ...gridOperations,
                ...classOperations
            );
            tablesStates[requirementsTableId] = stagedTablesStates[requirementsTableId];
            tablesStates[flexibilityTableId] = stagedTablesStates[flexibilityTableId];

            // Let Tabulator finish closing its editor before replaying the
            // normalized values through the grid-operation layer.
            await waitForGridInteractionToSettle();
            unwrapSync(applyGridCellValueMutations(
                gridOperations,
                gridId,
                registry,
                "redo"
            ));

            // The FC numeric count can remain equal while its met/unmet state
            // changes because the PR threshold changed. Force its formatter to
            // run even when no FC value operation was necessary.
            if (typeof flexibilityGridCell.reformat === "function") {
                flexibilityGridCell.reformat();
            } else {
                flexibilityGridRow.reformat?.();
            }
        } catch (err) {
            tablesStates.op.splice(operationStart);
            for (const [affectedTableId, previousTable] of previousTables) {
                tablesStates[affectedTableId] = previousTable;
            }
            const failure = rollbackAndFail(
                err?.message ?? "Could not apply the department requirement edit."
            );
            try {
                if (previousFlexibilityValue !== recalculatedFlexibilityValue) {
                    flexibilityGridCell.setValue(previousFlexibilityValue);
                }
                if (typeof flexibilityGridCell.reformat === "function") {
                    flexibilityGridCell.reformat();
                } else {
                    flexibilityGridRow.reformat?.();
                }
            } catch (_) {}
            return failure;
        }

        cleanup();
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
};
