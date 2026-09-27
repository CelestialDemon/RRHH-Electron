/** 
 * Module with the possible callbacks that will be assigned to the departmentLinkSkills page.
 * 
 * linkSkillToDepartment: Callback to link a skill to a department.
 * unlinkSkillFromDepartment: Callback to unlink a skill from a department.
 * 
 */

import {
    insertCurrentScoreQueryParams,
    insertDepartmentSkillQueryParams,
    getInsertScoreQueryParams
} from "../../../queries/INSERT/queryWrappers.js";
import { deleteDepartmentSkillByDepartmentAndSkillQueryParams } from "../../../queries/DELETE/queryWrappers.js";
import {
    isObject,
    isNonEmptyString,
    isNumeric,
    isArqueroTable,
    isValidQueryParams,
    toMySQLDatetime,
    valuesMatch,
    normalizePositiveInteger,
    trimString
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
    getMaxIntegerColumnValue,
    validateColumns
} from "../../../functions/utilities/arquero_utilities.js";
import { getSelectedRowData } from "../../../functions/utilities/grid_utilities.js";
import { getNextAutoIncrementValue } from "../../../functions/utilities/database_utilities.js";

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

const DEFAULT_REQUIRED_PEOPLE = 1;
const DEFAULT_INITIAL_SCORE = 0;
const SCORE_INSERT_COMMENT = "Automatically created when linking a skill to a department.";

/**
 * Normalize an employee id into the trimmed string form used for comparisons and inserts.
 *
 * @param {String|Number} value Employee id from a selected row or table row.
 * @param {String} [fieldName="employeeId"] Field label used in validation errors.
 * @returns {String} Trimmed employee id.
 * @throws {Error} Throws when the value is neither numeric nor a non-empty string.
 */
function normalizeEmployeeId(value, fieldName = "employeeId") {
    if (!isNonEmptyString(value) && !isNumeric(value)) throw new Error(`${fieldName} must be a non-empty string or numeric value.`);
    return trimString(value);
}


/**
 * Show the standard link-skill error dialog when the renderer API is available.
 *
 * @param {String} message Main dialog message.
 * @param {String} [detail=""] Optional detailed message.
 * @param {String} [title="Error linking skill to department"] Dialog title.
 * @returns {Promise<{ok: true}>} Standard success response after the dialog attempt.
 */
async function showLinkError(message, detail = "", title = "Error linking skill to department") {
    if (globalThis.window?.api?.showErrorDialog) {
        await unwrap(window.api.showErrorDialog(message, detail, title));
    }

    return {ok: true};
}


/**
 * Show the standard link-skill success dialog when the renderer API is available.
 *
 * @param {String} message Main dialog message.
 * @param {String} [detail=""] Optional detailed message.
 * @param {String} [title="Skill linked to department"] Dialog title.
 * @returns {Promise<{ok: true}>} Standard success response after the dialog attempt.
 */
async function showLinkSuccess(message, detail = "", title = "Skill linked to department") {
    if (globalThis.window?.api?.showSuccessDialog) {
        await unwrap(window.api.showSuccessDialog(message, detail, title));
    }

    return {ok: true};
}


/**
 * Compute the next score id considering both the database AUTO_INCREMENT value and loaded local rows.
 * Computes the max value between both the next database AUTO_INCREMENT value and the highest loaded local score id.
 * @param {aq.Table} scores Loaded scores table.
 * @returns {Promise<Number>} Next score id that is safe for both database and in-memory inserts.
 */
async function getNextLocalScoreId(scores) {
    const nextDatabaseScoreId = await getNextAutoIncrementValue("scores");
    const maxLoadedScoreId = getMaxIntegerColumnValue(scores, "scoreId");
    const nextLoadedScoreId = maxLoadedScoreId == null ? 1 : maxLoadedScoreId + 1;

    return Math.max(nextDatabaseScoreId, nextLoadedScoreId);
}

/**
 * Resolve all position ids that belong to a selected department row.
 *
 * Matching prefers `departmentId` when available and can fall back to the
 * `departmentName` + `plantCode` pair for joined/extended position tables.
 *
 * @param {aq.Table} positions Positions table.
 * @param {Object} departmentData Selected department row data.
 * @returns {Set<String>} Set of normalized position ids.
 */
function getPositionIdsForDepartment(positions, departmentData) {
    const positionIds = new Set();
    const positionColumns = new Set(positions.columnNames());

    const canMatchByDepartmentId = positionColumns.has("departmentId");
    const canMatchByDepartmentNamePlant = (
        positionColumns.has("departmentName") &&
        positionColumns.has("plantCode") &&
        departmentData.departmentName != null &&
        departmentData.plantCode != null
    );

    for (const position of positions.objects()) {
        const matchesDepartmentId = canMatchByDepartmentId && valuesMatch(position.departmentId, departmentData.departmentId);
        const matchesDepartmentNamePlant = canMatchByDepartmentNamePlant
            && valuesMatch(position.departmentName, departmentData.departmentName)
            && valuesMatch(position.plantCode, departmentData.plantCode);

        if (!matchesDepartmentId && !matchesDepartmentNamePlant) continue;
        if (position.positionId == null) continue;

        positionIds.add(trimString(position.positionId));
    }

    return positionIds;
}

/**
 * Resolve all employee ids attached to a department.
 * 
 * The function can match employee-position rows directly by `departmentId`
 * when the column exists, or indirectly through the provided position ids.
 *
 * @param {aq.Table} employeePositions Employee-position assignment table.
 * @param {Set<String>} positionIds Position ids resolved for the department.
 * @param {Object} departmentData Selected department row data.
 * @returns {String[]} Unique normalized employee ids.
 */
function getEmployeeIdsForDepartment(employeePositions, positionIds, departmentData) {
    const employeeIds = new Set();
    const employeePositionColumns = new Set(employeePositions.columnNames());
    const canMatchByDepartmentId = employeePositionColumns.has("departmentId");
    const canMatchByPositionId = employeePositionColumns.has("positionId") && positionIds.size > 0;

    for (const employeePosition of employeePositions.objects()) {
        const matchesDepartmentId = canMatchByDepartmentId && valuesMatch(employeePosition.departmentId, departmentData.departmentId);
        const matchesPositionId = canMatchByPositionId && positionIds.has(trimString(employeePosition.positionId));

        if (!matchesDepartmentId && !matchesPositionId) continue;
        if (employeePosition.employeeId == null) continue;

        employeeIds.add(normalizeEmployeeId(employeePosition.employeeId));
    }

    return Array.from(employeeIds);
}

/**
 * Find department employees that do not yet have a current score for a skill.
 *
 * @param {String[]} employeeIds Employee ids attached to the selected department.
 * @param {aq.Table} currentScores Current score pointer table.
 * @param {String|Number} skillId Skill id to check.
 * @returns {String[]} Employee ids missing a current score row for the skill.
 */
function getMissingEmployeeIdsForSkill(employeeIds, currentScores, skillId) {
    const currentScoreKeys = new Set();

    for (const currentScore of currentScores.objects()) {
        if (!valuesMatch(currentScore.skillId, skillId)) continue;
        if (currentScore.employeeId == null) continue;

        currentScoreKeys.add(normalizeEmployeeId(currentScore.employeeId));
    }

    return employeeIds.filter((employeeId) => !currentScoreKeys.has(normalizeEmployeeId(employeeId)));
}

/**
 * Copy a property from a source row into a target row only when the target table supports it.
 *
 * Example:
 * `addIfPresent(row, new Set(["departmentName"]), departmentData, "departmentName")`
 * copies `departmentData.departmentName` into `row.departmentName`.
 *
 * @param {Object} target Row object being built.
 * @param {Set<String>} targetColumnNames Columns available in the target table.
 * @param {Object} source Source row object.
 * @param {String} columnName Column to copy.
 * @returns {void}
 */
function addIfPresent(target, targetColumnNames, source, columnName) {
    if (targetColumnNames.has(columnName) && Object.prototype.hasOwnProperty.call(source, columnName)) {
        target[columnName] = source[columnName];
    }
}

/**
 * Build the row inserted into the department-skills table for one selected skill.
 *
 * Only denormalized display columns already present in the target table are copied.
 *
 * @param {aq.Table} departmentSkills Target department-skills table.
 * @param {Object} departmentData Selected department row data.
 * @param {Object} skillData Selected skill row data.
 * @param {Number} [requiredPeople=DEFAULT_REQUIRED_PEOPLE] Required people value for the link.
 * @returns {Object} Insertable department-skill row.
 */
function buildDepartmentSkillRow(departmentSkills, departmentData, skillData, requiredPeople = DEFAULT_REQUIRED_PEOPLE) {
    const targetColumns = new Set(departmentSkills.columnNames());
    const row = {
        departmentId: normalizePositiveInteger(departmentData.departmentId, "departmentId"),
        skillId: normalizePositiveInteger(skillData.skillId, "skillId"),
        requiredPeople
    };

    addIfPresent(row, targetColumns, departmentData, "departmentName");
    addIfPresent(row, targetColumns, departmentData, "plantCode");
    addIfPresent(row, targetColumns, skillData, "skillName");
    addIfPresent(row, targetColumns, skillData, "skillGroup");
    addIfPresent(row, targetColumns, skillData, "skillGroupId");

    return row;
}

/**
 * Build a score history row for an employee-skill pair.
 *
 * The row is filtered to the columns available in the loaded scores table, which
 * lets the same helper work with base or extended score schemas.
 *
 * @param {aq.Table} scores Target scores table.
 * @param {String|Number} employeeId Employee id that receives the new score.
 * @param {String|Number} skillId Skill id being initialized.
 * @param {String|Number} scoreId Score id assigned to the row.
 * @returns {Object} Insertable score row.
 */
function buildScoreRow(scores, employeeId, skillId, scoreId) {
    const targetColumns = new Set(scores.columnNames());
    const normalizedEmployeeId = normalizeEmployeeId(employeeId);
    const row = {
        scoreId: normalizePositiveInteger(scoreId, "scoreId"),
        employeeId: normalizedEmployeeId,
        skillId: normalizePositiveInteger(skillId, "skillId"),
        score: DEFAULT_INITIAL_SCORE,
        evaluationDate: toMySQLDatetime(new Date()),
        evaluatedBy: normalizedEmployeeId,
        comments: SCORE_INSERT_COMMENT
    };

    for (const columnName of Object.keys(row)) {
        if (!targetColumns.has(columnName)) delete row[columnName];
    }

    return row;
}

/**
 * Build the current-score pointer row for an employee-skill pair.
 *
 * @param {String|Number} employeeId Employee id that owns the score.
 * @param {String|Number} skillId Skill id being linked.
 * @param {String|Number} scoreId Score history row id to point at.
 * @returns {{employeeId: String, skillId: Number, scoreId: Number}} Insertable current-score row.
 */
function buildCurrentScoreRow(employeeId, skillId, scoreId) {
    return {
        employeeId: normalizeEmployeeId(employeeId),
        skillId: normalizePositiveInteger(skillId, "skillId"),
        scoreId: normalizePositiveInteger(scoreId, "scoreId")
    };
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
 * Find the loaded department-skill row for a department and skill pair.
 *
 * @param {aq.Table} departmentSkills Department-skills table, possibly with extended display columns.
 * @param {String|Number} departmentId Department id to match.
 * @param {String|Number} skillId Skill id to match.
 * @returns {Object|null} Full loaded row object, or null when no link exists.
 */
function getDepartmentSkillRow(departmentSkills, departmentId, skillId) {
    for (const row of departmentSkills.objects()) {
        if (
            valuesMatch(row?.departmentId, departmentId) &&
            valuesMatch(row?.skillId, skillId)
        ) {
            return {...row};
        }
    }

    return null;
}


/**
 * Function to link a skill to a department.
 * The function has to do the following.
 * 0. Get the grids of the tables and check that the department table only has 1 row selected and that the skills table has 1 or more.
 *      -> show the corresponding error dialog if conditions are not satisfied.
 * 1. Get the selected rows from the grids and get the id of the selected department and the id of the selected skill/s.
 *      -> if no ids show the corresponding error dialog.
 * 2. Get the id of the employee that is performing the operation (bypass for now). 
 *      -> if not found, we through and error dialog screen showing that the user is not identified properly.
 * 3. Get all the positions linked to that department searching in the 'positions' table.
 * 4. Get all the employees linked to those positions searching in the 'employeePositionsTable' table.
 * 5. Get all the employees that don't have any record for that skill in the 'currentScores' table.
 * 6. Get the last scoreId from the 'scores' table in tablesStates and check if that value + 1 fits with calling the database call to get it with the 
 *    'getAutoIncrementValueForTableQuery'. (Then we should increment this number on the iteration).
 * 7. Insert the new records in the 'scores' table for those employees that don't have any record for that skill.
 *    and generate the queryParams corresponding to that insertion.
 *      -> get the corresponding id for the insertion in the aq table (query does not have it).
 *      -> generate the queryParams with the ''.
 * 8. Insert the new records in the 'currentScores' table for those employees that don't have any record for that skill before.
 * 
 * @param {String} departmentsTableName name of the departments table in the tablesStates object.
 * @param {String} skillsTableName name of the skills table in the tablesStates object.
 * @param {String} departmentSkillsTableName name of the departmentSkills table in the tablesStates object.
 * @param {String} positionsTableName name of the positions table in the tablesStates object.
 * @param {String} scoresTableName name of the scores table in the tablesStates object.
 * @param {String} currentScoresTableName name of the currentScores table in the tablesStates object.
 * @param {Object} tablesStates 
 * @param {Object} registry
 * 
 * @returns {{Promise<{ok: true, data: {}}> || Promise<{ok: false, error: {message: String}}>}} standard output for async funtions
 * 
 * The data output is not used, so data is basically lost actually.
 * 
 */
export async function linkSkillToDepartment(
    departmentsTableName, 
    skillsTableName,
    departmentSkillsTableName,
    positionsTableName,
    scoresTableName,
    currentScoresTableName,
    tablesStates,
    registry                            // contains the grids corresponding to the tables
) {
    const functionName = 'linkSkillToDepartment';

    // validate the args
    if (!isNonEmptyString(departmentsTableName)) return fail(functionName, 'departmentsTableName must be a non-empty string.');
    if (!isNonEmptyString(skillsTableName)) return fail(functionName, 'skillsTableName must be a non-empty string.');
    if (!isNonEmptyString(departmentSkillsTableName)) return fail(functionName, 'departmentSkillsTableName must be a non-empty string.');
    if (!isNonEmptyString(positionsTableName)) return fail(functionName, 'positionsTableName must be a non-empty string.');
    if (!isNonEmptyString(scoresTableName)) return fail(functionName, 'scoresTableName must be a non-empty string.');
    if (!isNonEmptyString(currentScoresTableName)) return fail(functionName, 'currentScoresTableName must be a non-empty string.');

    // trim for safety before reading anything from shared state.
    departmentsTableName = departmentsTableName.trim();
    skillsTableName = skillsTableName.trim();
    departmentSkillsTableName = departmentSkillsTableName.trim();
    positionsTableName = positionsTableName.trim();
    scoresTableName = scoresTableName.trim();
    currentScoresTableName = currentScoresTableName.trim();

    // validate that the tablesStates and registry are objects
    if (!isObject(tablesStates)) return fail(functionName, 'tablesStates must be an object.');
    if (!isObject(registry)) return fail(functionName, 'registry must be an object.');

    // validate that the tablesStates object has the required tables
    if (!Array.isArray(tablesStates.op)) return fail(functionName, `tablesStates.op must be an array.`);
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, `tablesStates must have a getOpCounter function.`);
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) return fail(functionName, 'registry must have getGrid and getGridUnsafe functions.');


    // get the tables 
    const departments = tablesStates[departmentsTableName];
    const skills = tablesStates[skillsTableName];
    const departmentSkills = tablesStates[departmentSkillsTableName];
    const positions = tablesStates[positionsTableName];
    const employeePositionsTableName = "employeePositions";
    const employeePositions = tablesStates[employeePositionsTableName];
    const scores = tablesStates[scoresTableName];
    const currentScores = tablesStates[currentScoresTableName];


    // validate them 
    if (!isArqueroTable(departments)) return fail(functionName, `departments must be an Arquero table.`);
    if (!isArqueroTable(skills)) return fail(functionName, `skills must be an Arquero table.`);
    if (!isArqueroTable(departmentSkills)) return fail(functionName, `departmentSkills must be an Arquero table.`);
    if (!isArqueroTable(positions)) return fail(functionName, `positions must be an Arquero table.`);
    if (!isArqueroTable(employeePositions)) return fail(functionName, `employeePositions must be an Arquero table.`);
    if (!isArqueroTable(scores)) return fail(functionName, `scores must be an Arquero table.`);
    if (!isArqueroTable(currentScores)) return fail(functionName, `currentScores must be an Arquero table.`);   

    // validate init tables, since final state is recomputed from Init* + tablesStates.op.
    for (const tableName of [departmentSkillsTableName, scoresTableName, currentScoresTableName]) {
        const initTableName = `Init${tableName}`;
        if (!isArqueroTable(tablesStates[initTableName])) return fail(functionName, `tablesStates.${initTableName} must be an Arquero table.`);
    }

    // check that the columns exist
    try {
        validateColumns(departments, ["departmentId"], departmentsTableName);
        validateColumns(skills, ["skillId"], skillsTableName);
        validateColumns(departmentSkills, ["departmentId", "skillId", "requiredPeople"], departmentSkillsTableName);
        validateColumns(positions, ["positionId"], positionsTableName);
        validateColumns(employeePositions, ["employeeId"], employeePositionsTableName);
        validateColumns(scores, ["scoreId", "employeeId", "skillId", "score"], scoresTableName);
        validateColumns(currentScores, ["employeeId", "skillId", "scoreId"], currentScoresTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    // define the grids
    let departmentsGrid, skillsGrid;

    // get the grids from the registry
    try{
        departmentsGrid = unwrapSync(registry.getGrid(departmentsTableName));
        skillsGrid = unwrapSync(registry.getGrid(skillsTableName));
    } catch(err) {
        return failCatch(functionName, err);
    };
 
    let selectedDepartmentRows;
    let selectedSkillRows;

    try {
        selectedDepartmentRows = getSelectedRowData(departmentsGrid, departmentsTableName);
        selectedSkillRows = getSelectedRowData(skillsGrid, skillsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    if (selectedDepartmentRows.length === 0) {
        return await showLinkError(
            "Select one department before linking skills.",
            "Click a single row in the Departments table, then try again."
        );
    }

    if (selectedDepartmentRows.length > 1) {
        return await showLinkError(
            "Only one department can be selected.",
            "Clear the extra selected department rows and keep only the target department."
        );
    }

    if (selectedSkillRows.length === 0) {
        return await showLinkError(
            "Select one or more skills before linking.",
            "Click the skill rows you want to link to the selected department."
        );
    }

    const departmentData = selectedDepartmentRows[0];
    let departmentId;
    let selectedSkills;

    // get the department id from the selected grid and the {skillData(all the row), skillId}.
    try {
        departmentId = normalizePositiveInteger(departmentData.departmentId, "departmentId");

        const seenSkillIds = new Set();
        selectedSkills = [];

        for (const skillData of selectedSkillRows) {
            const skillId = normalizePositiveInteger(skillData.skillId, "skillId");
            const skillKey = trimString(skillId);
            if (seenSkillIds.has(skillKey)) continue;

            seenSkillIds.add(skillKey);
            selectedSkills.push({...skillData, skillId});
        }

        if (selectedSkills.length === 0) {
            return await showLinkError(
                "No valid skill ids were found.",
                "The selected skills must contain a valid skillId."
            );
        }
    } catch (err) {
        return await showLinkError(
            "The selected rows cannot be linked.",
            err?.message ?? "The selected department or skills are missing required ids."
        );
    }

    // get the 
    let employeeIds;
    try {
        const positionIds = getPositionIdsForDepartment(positions, departmentData);
        employeeIds = getEmployeeIdsForDepartment(employeePositions, positionIds, departmentData);
    } catch (err) {
        return failCatch(functionName, err);
    }

    // generate the operation group id for this batch of operations
    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) return fail(functionName, "Could not generate a valid operation group id.");

    const operations = [];
    const affectedTableIds = new Set();
    const previousOpCounter = Number.isInteger(tablesStates.opCounter) ? tablesStates.opCounter : 0;
    let linkedDepartmentSkills = 0;
    let skippedDepartmentSkills = 0;
    let insertedScores = 0;
    let insertedCurrentScores = 0;
    let nextScoreId;

    try {
        for (const skillData of selectedSkills) {
            const skillId = normalizePositiveInteger(skillData.skillId, "skillId");
            const departmentSkillRow = buildDepartmentSkillRow(departmentSkills, {...departmentData, departmentId}, skillData);
            const departmentSkillExists = unwrapSync(checkRecordExistsByColumns(
                departmentSkills,
                {departmentId, skillId},
                ["departmentId", "skillId"]
            ));

            if (departmentSkillExists) {
                skippedDepartmentSkills += 1;
            } else {
                const queryParamsDepartmentSkill = unwrapAndValidateQueryParams(
                    insertDepartmentSkillQueryParams(departmentId, skillId, departmentSkillRow.requiredPeople),
                    `department skill link departmentId=${departmentId}, skillId=${skillId}`
                );
                const opDepartmentSkill = makeComposedInsertOperation(
                    groupId,
                    tablesStates,
                    departmentSkillsTableName,
                    departmentSkillRow,
                    [queryParamsDepartmentSkill],
                    `department skill link departmentId=${departmentId}, skillId=${skillId}`
                );

                operations.push(opDepartmentSkill);
                affectedTableIds.add(departmentSkillsTableName);
                linkedDepartmentSkills += 1;
            }

            const missingEmployeeIds = getMissingEmployeeIdsForSkill(employeeIds, currentScores, skillId);
            if (missingEmployeeIds.length === 0) continue;

            if (nextScoreId == null) nextScoreId = await getNextLocalScoreId(scores);

            for (const employeeId of missingEmployeeIds) {
                const scoreId = nextScoreId;
                nextScoreId += 1;

                const scoreRow = buildScoreRow(scores, employeeId, skillId, scoreId);
                console.log(scoreRow); // log the score row for debugging purposes  
                // Bypass evaluator lookup for now with an existing employee FK.
                const queryParamsScore = unwrapAndValidateQueryParams(
                    getInsertScoreQueryParams(employeeId, skillId, DEFAULT_INITIAL_SCORE, normalizeEmployeeId(employeeId), SCORE_INSERT_COMMENT),
                    `score employeeId=${employeeId}, skillId=${skillId}`
                );
                const opScore = makeComposedInsertOperation(
                    groupId,
                    tablesStates,
                    scoresTableName,
                    scoreRow,
                    [queryParamsScore],
                    `score employeeId=${employeeId}, skillId=${skillId}`
                );

                operations.push(opScore);
                affectedTableIds.add(scoresTableName);
                insertedScores += 1;

                const currentScoreRow = buildCurrentScoreRow(employeeId, skillId, scoreId);
                const queryParamsCurrentScore = unwrapAndValidateQueryParams(
                    insertCurrentScoreQueryParams(employeeId, skillId, scoreId),
                    `current score employeeId=${employeeId}, skillId=${skillId}`
                );
                const opCurrentScore = makeComposedInsertOperation(
                    groupId,
                    tablesStates,
                    currentScoresTableName,
                    currentScoreRow,
                    [queryParamsCurrentScore],
                    `current score employeeId=${employeeId}, skillId=${skillId}`
                );

                operations.push(opCurrentScore);
                affectedTableIds.add(currentScoresTableName);
                insertedCurrentScores += 1;
            }
        }
    } catch (err) {
        tablesStates.opCounter = previousOpCounter;
        return failCatch(functionName, err);
    }

    if (operations.length === 0) {
        if (skippedDepartmentSkills > 0) {
            await showLinkError(
                "The selected skills are already linked to this department.",
                "No missing employee score rows were found, so no new operations were generated."
            );
        }

        return {
            ok: true,
            data: {
                groupId,
                operations,
                linkedDepartmentSkills,
                skippedDepartmentSkills,
                insertedScores,
                insertedCurrentScores,
                employeeCount: employeeIds.length
            }
        };
    }

    const previousOpLength = tablesStates.op.length;
    try {
        tablesStates.op.push(...operations);

        for (const tableId of affectedTableIds) {
            unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
        }
    } catch (err) {
        tablesStates.op.splice(previousOpLength);
        tablesStates.opCounter = previousOpCounter;

        for (const tableId of affectedTableIds) {
            try {
                unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
            } catch (_) {}
        }

        return failCatch(functionName, err);
    }

    await showLinkSuccess(
        "The selected skills were linked to the department.",
        [
            `New department-skill links: ${linkedDepartmentSkills}.`,
            `Already linked skills skipped: ${skippedDepartmentSkills}.`,
            `New score rows: ${insertedScores}.`,
            `New current score rows: ${insertedCurrentScores}.`,
            `Employees checked: ${employeeIds.length}.`
        ].join("\n")
    );

    return {
        ok: true,
        data: {
            groupId,
            operations,
            linkedDepartmentSkills,
            skippedDepartmentSkills,
            insertedScores,
            insertedCurrentScores,
            employeeCount: employeeIds.length
        }
    };
}; 


/**
 * Function to unlink one or more skills from a selected department.
 *
 * The function follows the same workflow and validation style as
 * `linkSkillToDepartment`:
 *
 * 0. Validate table ids, shared state, registry, loaded tables, init tables, and required columns.
 * 1. Read selected rows from the department and skills grids.
 * 2. Require exactly one selected department and at least one selected skill.
 * 3. Normalize and deduplicate selected skill ids.
 * 4. For each selected skill, find the matching departmentSkills row for the selected department.
 * 5. Generate a composed remove-row operation with the precise database DELETE query.
 * 6. Push operations into `tablesStates.op` and recompute the affected table.
 * 7. Roll back pushed operations and op counter if recomputation fails.
 *
 * @param {String} departmentTableName Name of the departments table in `tablesStates`.
 * @param {String} skillsTableName Name of the skills table in `tablesStates`.
 * @param {String} departmentSkillsTableName Name of the departmentSkills table in `tablesStates`.
 * @param {Object} tablesStates Shared table state object.
 * @param {Object} registry Grid registry.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: String}}>} Standard callback response.
 */
export async function unlinkSkillToDepartment(
    departmentTableName,
    skillsTableName,
    departmentSkillsTableName,
    tablesStates,
    registry
){
    const functionName = "unlinkSkillToDepartment";

    // validate the args
    if (!isNonEmptyString(departmentTableName)) return fail(functionName, "departmentTableName must be a non-empty string.");
    if (!isNonEmptyString(skillsTableName)) return fail(functionName, "skillsTableName must be a non-empty string.");
    if (!isNonEmptyString(departmentSkillsTableName)) return fail(functionName, "departmentSkillsTableName must be a non-empty string.");

    // trim for safety before reading anything from shared state.
    departmentTableName = departmentTableName.trim();
    skillsTableName = skillsTableName.trim();
    departmentSkillsTableName = departmentSkillsTableName.trim();

    // validate that the tablesStates and registry are objects
    if (!isObject(tablesStates)) return fail(functionName, "tablesStates must be an object.");
    if (!isObject(registry)) return fail(functionName, "registry must be an object.");

    // validate that the tablesStates object has the required tables
    if (!Array.isArray(tablesStates.op)) return fail(functionName, "tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, "tablesStates must have a getOpCounter function.");
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) return fail(functionName, "registry must have getGrid and getGridUnsafe functions.");

    // get the tables
    const departments = tablesStates[departmentTableName];
    const skills = tablesStates[skillsTableName];
    const departmentSkills = tablesStates[departmentSkillsTableName];

    // validate them
    if (!isArqueroTable(departments)) return fail(functionName, "departments must be an Arquero table.");
    if (!isArqueroTable(skills)) return fail(functionName, "skills must be an Arquero table.");
    if (!isArqueroTable(departmentSkills)) return fail(functionName, "departmentSkills must be an Arquero table.");

    // validate init table, since final state is recomputed from Init* + tablesStates.op.
    const initDepartmentSkillsTableName = `Init${departmentSkillsTableName}`;
    if (!isArqueroTable(tablesStates[initDepartmentSkillsTableName])) {
        return fail(functionName, `tablesStates.${initDepartmentSkillsTableName} must be an Arquero table.`);
    }

    try {
        validateColumns(departments, ["departmentId"], departmentTableName);
        validateColumns(skills, ["skillId"], skillsTableName);
        validateColumns(departmentSkills, ["departmentId", "skillId"], departmentSkillsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    // define the grids
    let departmentsGrid, skillsGrid;

    // get the grids from the registry
    try {
        departmentsGrid = unwrapSync(registry.getGrid(departmentTableName));
        skillsGrid = unwrapSync(registry.getGrid(skillsTableName));
    } catch (err) {
        return failCatch(functionName, err);
    }

    let selectedDepartmentRows;
    let selectedSkillRows;

    try {
        selectedDepartmentRows = getSelectedRowData(departmentsGrid, departmentTableName);
        selectedSkillRows = getSelectedRowData(skillsGrid, skillsTableName);
    } catch (err) {
        return failCatch(functionName, err);
    }

    if (selectedDepartmentRows.length === 0) {
        return await showLinkError(
            "Select one department before unlinking skills.",
            "Click a single row in the Departments table, then try again.",
            "Error unlinking skill from department"
        );
    }

    if (selectedDepartmentRows.length > 1) {
        return await showLinkError(
            "Only one department can be selected.",
            "Clear the extra selected department rows and keep only the target department.",
            "Error unlinking skill from department"
        );
    }

    if (selectedSkillRows.length === 0) {
        return await showLinkError(
            "Select one or more skills before unlinking.",
            "Click the skill rows you want to unlink from the selected department.",
            "Error unlinking skill from department"
        );
    }

    const departmentData = selectedDepartmentRows[0];
    let departmentId;
    let selectedSkills;

    try {
        departmentId = normalizePositiveInteger(departmentData.departmentId, "departmentId");

        const seenSkillIds = new Set();
        selectedSkills = [];

        for (const skillData of selectedSkillRows) {
            const skillId = normalizePositiveInteger(skillData.skillId, "skillId");
            const skillKey = trimString(skillId);
            if (seenSkillIds.has(skillKey)) continue;

            seenSkillIds.add(skillKey);
            selectedSkills.push({...skillData, skillId});
        }

        if (selectedSkills.length === 0) {
            return await showLinkError(
                "No valid skill ids were found.",
                "The selected skills must contain a valid skillId.",
                "Error unlinking skill from department"
            );
        }
    } catch (err) {
        return await showLinkError(
            "The selected rows cannot be unlinked.",
            err?.message ?? "The selected department or skills are missing required ids.",
            "Error unlinking skill from department"
        );
    }

    const groupId = createOperationGroupId();
    if (!isNonEmptyString(groupId)) return fail(functionName, "Could not generate a valid operation group id.");

    const operations = [];
    const affectedTableIds = new Set();
    const previousOpCounter = Number.isInteger(tablesStates.opCounter) ? tablesStates.opCounter : 0;
    let unlinkedDepartmentSkills = 0;
    let skippedDepartmentSkills = 0;

    try {
        for (const skillData of selectedSkills) {
            const skillId = normalizePositiveInteger(skillData.skillId, "skillId");
            const departmentSkillRow = getDepartmentSkillRow(departmentSkills, departmentId, skillId);

            if (!departmentSkillRow) {
                skippedDepartmentSkills += 1;
                continue;
            }

            const queryParamsDepartmentSkill = unwrapAndValidateQueryParams(
                deleteDepartmentSkillByDepartmentAndSkillQueryParams(departmentId, skillId),
                `department skill unlink departmentId=${departmentId}, skillId=${skillId}`
            );
            const opDepartmentSkill = makeComposedRemoveOperation(
                groupId,
                tablesStates,
                departmentSkillsTableName,
                departmentSkillRow,
                [queryParamsDepartmentSkill],
                `department skill unlink departmentId=${departmentId}, skillId=${skillId}`
            );

            operations.push(opDepartmentSkill);
            affectedTableIds.add(departmentSkillsTableName);
            unlinkedDepartmentSkills += 1;
        }
    } catch (err) {
        tablesStates.opCounter = previousOpCounter;
        return failCatch(functionName, err);
    }

    if (operations.length === 0) {
        if (skippedDepartmentSkills > 0) {
            await showLinkError(
                "The selected skills are not linked to this department.",
                "No department-skill rows were found, so no new operations were generated.",
                "Error unlinking skill from department"
            );
        }

        return {
            ok: true,
            data: {
                groupId,
                operations,
                unlinkedDepartmentSkills,
                skippedDepartmentSkills
            }
        };
    }

    const previousOpLength = tablesStates.op.length;
    try {
        tablesStates.op.push(...operations);

        for (const tableId of affectedTableIds) {
            unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
        }
    } catch (err) {
        tablesStates.op.splice(previousOpLength);
        tablesStates.opCounter = previousOpCounter;

        for (const tableId of affectedTableIds) {
            try {
                unwrapSync(updateTableOnTablesStates(tableId, tablesStates));
            } catch (_) {}
        }

        return failCatch(functionName, err);
    }

    return {
        ok: true,
        data: {
            groupId,
            operations,
            unlinkedDepartmentSkills,
            skippedDepartmentSkills
        }
    };
}
