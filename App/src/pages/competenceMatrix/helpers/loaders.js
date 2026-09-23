/**     
 * 
 * Module that will contain the loading of the tables.
 * 
 */

import { unwrap, unwrapSync, fail, failCatch } from "../../../functions/utils.js";
import { isNonEmptyString, isValidQueryParams, isObject } from "../../../functions/utilities/type_utilities.js";
import { 
  getSupervisedPositionsWithSkillsAndRequiredScoreQueryParams,
  getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams,
  getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams,
  getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams  
} from "../../../queries/SELECT/queryWrappers.js";

import { manualDatabaseLoadFromQuery } from "../../../functions/callbacks/actions/data_load_callbacks.js";


/**
 * Function loads the table containing supervised positions with the skills, skillGroups and the current score.
 * 
 * Table contains the following columns: 
 * - positionId
 * - positionName 
 * - skillId
 * - skillName
 * - skillGroupId
 * - skillGroup
 * - requiredScore
 * - departmentId
 * - departmentName
 * - plantCode
 * - requiredPeople 
 * - country
 * 
 * @param {string} employeeId id of the employee that we want to get the supervised info from.
 * @param {string} tableName name of the table that the loaded will be assigned to in the tablesStates.
 * @param {object} tablesStates object that contains the 'op' array with joined table states.
 * @param {object} tablesInformation object that contains metadata and configuration for the tables.
 * @param {object} tableData object that contains the configuration of the tables.
 * @param {object} registry object that contains the registry information.
 * @param {string} cssClasses string that contains the CSS classes to be applied.
 * @param {string} groupId id of the group to which the employee belongs.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: String}}} an object indicating the success or failure of the operation.
 *
*/
export async function loadSupervisedPositionsWithSkillsAndRequiredScore(
    employeeId, 
    tableName, 
    tablesStates,
    tablesInformation,
    tableData, 
    registry, 
    behaviors,
    cssClasses, 
    groupId, 
    options
) {
    // Implementation for loading supervised positions with skills and required score
    // define the function
    const functionName = "loadSupervisedPositionsWithSkillsAndRequiredScore";

    // validate the input parameters
    if (!isNonEmptyString(tableName)) return fail(functionName, 'Invalid tableName');
    if (!isNonEmptyString(employeeId)) return fail(functionName, 'Invalid employeeId');
    if (!isNonEmptyString(groupId)) return fail(functionName, 'Invalid groupId');
    if (!isObject(tablesStates)) return fail(functionName, 'Invalid tablesStates');

    // trim for safety
    tableName = tableName.trim();
    employeeId = employeeId.trim();
    groupId = groupId.trim();

    if (!(tableName in tablesStates)) return fail(functionName, 'tableName not found in tablesStates');

    try{
        // get the query parameters for the supervised positions with skills and required scores.
        const queryParams = unwrapSync(getSupervisedPositionsWithSkillsAndRequiredScoreQueryParams(employeeId));
        if(!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams does not have a structured query parameters');
        await unwrap(manualDatabaseLoadFromQuery(
            queryParams,
            tableName, 
            tablesStates, 
            tableData, 
            tablesInformation, 
            behaviors,
            registry, 
            groupId, 
            cssClasses,
            options
        ));
    }catch(err){
        return failCatch(functionName, err?.message?? "Unknown error");
    }
    return {ok: true};
}; 


/**
 * 
 * Function to load the supervised employee skill matrix data without the employee IDs.
 * Loads table with the following columns: 
 * - positionId
 * - positionName
 * - departmentId 
 * - departmentName
 * - plantCode 
 * - employeeId 
 * - FullName 
 * - skillId
 * - skillName
 * - requiredScore
 * - requiredPeople
 * - currentScoreId
 * - currentScore
 * - evaluationDate
 * - evaluatedBy
 * - comments
 * - scoreStatus
 * 
 * @param {string} employeeId id of the employee that we want to get the supervised info from.
 * @param {string} tableName name of the table that the loaded will be assigned to in the tablesStates.
 * @param {object} tablesStates object that contains the 'op' array with joined table states.
 * @param {object} tablesInformation object that contains metadata and configuration for the tables.
 * @param {object} tableData object that contains the configuration of the tables.
 * @param {object} registry object that contains the registry information.
 * @param {string} cssClasses string that contains the CSS classes to be applied.
 * @param {string} groupId id of the group to which the employee belongs.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: String}}} an object indicating the success or failure of the operation.
 */
export async function loadSupervisedEmployeeSkillMatrixWithoutEmployeeIds(
    employeeId, 
    tableName, 
    tablesStates,
    tablesInformation,
    tableData, 
    registry, 
    behaviors,
    cssClasses, 
    groupId,
    options
) {

    // Implementation for loading supervised positions with skills and required score
    // define the function
    const functionName = "loadSupervisedEmployeeSkillMatrixWithoutEmployeeIds";

    // validate the input parameters
    if (!isNonEmptyString(tableName)) return fail(functionName, 'Invalid tableName');
    if (!isNonEmptyString(employeeId)) return fail(functionName, 'Invalid employeeId');
    if (!isNonEmptyString(groupId)) return fail(functionName, 'Invalid groupId');
    if (!isObject(tablesStates)) return fail(functionName, 'Invalid tablesStates');

    // trim for safety
    tableName = tableName.trim();
    employeeId = employeeId.trim();
    groupId = groupId.trim();

    if (!(tableName in tablesStates)) return fail(functionName, 'tableName not found in tablesStates');

    try{
        // get the query parameters for the supervised positions with skills and required scores.
        const queryParams = unwrapSync(getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams(employeeId));
        if(!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams does not have a structured query parameters');
        await unwrap(manualDatabaseLoadFromQuery(
            queryParams,
            tableName, 
            tablesStates, 
            tableData, 
            tablesInformation, 
            behaviors,
            registry, 
            groupId, 
            cssClasses,
            options
        ));
    }catch(err){
        return failCatch(functionName, err?.message?? "Unknown error");
    }
    return {ok: true};
}; 


/**
 * 
 * Loads the supervised positions and employees along with their skills and current scores.
 * 
 * The loaded table has the following columns:
 * - positionId
 * - positionName
 * - departmentName
 * - plantCode
 * - employeeId
 * - FullName
 * - skillId
 * - skillName
 * - scoreId
 * - score
 * 
 * @param {string} employeeId id of the employee that we want to get the supervised info from.
 * @param {string} tableName name of the table that the loaded will be assigned to in the tablesStates.
 * @param {object} tablesStates object that contains the 'op' array with joined table states.
 * @param {object} tablesInformation object that contains metadata and configuration for the tables.
 * @param {object} tableData object that contains the configuration of the tables.
 * @param {object} registry object that contains the registry information.
 * @param {string} cssClasses string that contains the CSS classes to be applied.
 * @param {string} groupId id of the group to which the employee belongs.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for async functions
 */
export async function loadSupervisedPositionAndEmployeesWithSkillsCurrentScores(
    employeeId, 
    tableName, 
    tablesStates,
    tablesInformation,
    tableData, 
    registry, 
    behaviors,
    cssClasses, 
    groupId,
    options
) {    
    // Implementation for loading supervised positions with skills and required score
    // define the function
    const functionName = "loadSupervisedPositionAndEmployeesWithSkillsCurrentScores";

    // validate the input parameters
    if (!isNonEmptyString(tableName)) return fail(functionName, 'Invalid tableName');
    if (!isNonEmptyString(employeeId)) return fail(functionName, 'Invalid employeeId');
    if (!isNonEmptyString(groupId)) return fail(functionName, 'Invalid groupId');
    if (!isObject(tablesStates)) return fail(functionName, 'Invalid tablesStates');

    // trim for safety
    tableName = tableName.trim();
    employeeId = employeeId.trim();
    groupId = groupId.trim();

    if (!(tableName in tablesStates)) return fail(functionName, 'tableName not found in tablesStates');

    try{
        // get the query parameters for the supervised positions with skills and current scores.
        const queryParams = unwrapSync(getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams(employeeId));
        if(!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams does not have a structured query parameters');
        await unwrap(manualDatabaseLoadFromQuery(
            queryParams,
            tableName, 
            tablesStates, 
            tableData, 
            tablesInformation, 
            behaviors,
            registry, 
            groupId, 
            cssClasses,
            options
        ));
    }catch(err){
        return failCatch(functionName, err?.message?? "Unknown error");
    }
    return {ok: true};

}; 


/**
 * 
 * Query to get the all the scores for the skills registered for the users.
 * 
 * The loaded table has the following columns:
 * 
 * - positionId
 * - positionName
 * - employeeId
 * - skillId
 * - skillName
 * - scoreId
 * - evaluationDate
 * - evaluatedBy
 * - comments
 * 
 * @param {string} employeeId id of the employee that we want to get the supervised info from.
 * @param {string} tableName name of the table that the loaded will be assigned to in the tablesStates.
 * @param {object} tablesStates object that contains the 'op' array with joined table states.
 * @param {object} tablesInformation object that contains metadata and configuration for the tables.
 * @param {object} tableData object that contains the configuration of the tables.
 * @param {object} registry object that contains the registry information.
 * @param {string} cssClasses string that contains the CSS classes to be applied.
 * @param {string} groupId id of the group to which the employee belongs.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for async functions
 */
export async function loadSupervisedPositionsAndEmployeesWithSkillsAndAllScores(
    employeeId, 
    tableName, 
    tablesStates,
    tablesInformation,
    tableData, 
    registry,
    behaviors,
    cssClasses, 
    groupId,
    options
) {
    // Implementation for loading supervised positions with skills and required score
    // define the function
    const functionName = "loadSupervisedPositionsAndEmployeesWithSkillsAndAllScores";

    // validate the input parameters
    if (!isNonEmptyString(tableName)) return fail(functionName, 'Invalid tableName');
    if (!isNonEmptyString(employeeId)) return fail(functionName, 'Invalid employeeId');
    if (!isNonEmptyString(groupId)) return fail(functionName, 'Invalid groupId');
    if (!isObject(tablesStates)) return fail(functionName, 'Invalid tablesStates');

    // trim for safety
    tableName = tableName.trim();
    employeeId = employeeId.trim();
    groupId = groupId.trim();

    if (!(tableName in tablesStates)) return fail(functionName, 'tableName not found in tablesStates');

    try{
        // get the query parameters for the supervised positions with skills and all scores.
        const queryParams = unwrapSync(getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams(employeeId));
        if(!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams does not have a structured query parameters');
        await unwrap(manualDatabaseLoadFromQuery(
            queryParams,
            tableName, 
            tablesStates, 
            tableData, 
            tablesInformation, 
            behaviors,
            registry, 
            groupId, 
            cssClasses,
            options
        ));
    }catch(err){
        return failCatch(functionName, err?.message?? "Unknown error");
    }
    return {ok: true};
}; 
