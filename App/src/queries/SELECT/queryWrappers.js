/**
 * SELECT query wrapper module.
 *
 * Each wrapper validates and normalizes its input, then returns a standard {sql, params} payload
 * for the SQL constants in this folder. Schema-sensitive notes are based on databaseCreation.sql:
 * employeeId is VARCHAR(7), employee username is stored on employees.username, and most other
 * identifiers are INT.
 *
 * Functions in the module:
 * - getAutoIncrementValueForTableQueryParams(tableName): next AUTO_INCREMENT value for a table.
 * - getAllEmployeesQueryParams(): employees joined with employeeCategories.
 * - getEmployeeByUsernameQueryParams(username): employee lookup by username used by current SQL.
 * - getSupervisedEmployeesQueryParams(employeeIds): employees filtered by employeeId values.
 * - getSkillByIdQueryParams(skillIds): skills filtered by skillId values.
 * - getAllPositionsQueryParams(): positions joined with departments.
 * - getAllEmployeePositionsQueryParams(): employeePositions joined with position, department, and plant data.
 * - getEmployeePositionsByEmployeeIdQueryParams(employeeIds): employee positions filtered by employeeId values.
 * - getAllScoresQueryParams(): full score history table.
 * - getSupervisedPositionsQueryParams(employeeId): recursive supervised positions for one employee.
 * - getAllSkillsQueryParams(): skills joined with skillGroups.
 * - getAllSkillGroupsQueryParams(): full skillGroups table.
 * - getAllDepartmentSkillsQueryParams(): full departmentSkills table.
 * - getAllDepartmentsSkillsExtendedQueryParams(): departmentSkills with department, plant, skill, and group data.
 * - getAllDepartmentsQueryParams(): full departments table.
 * - getSupervisedPositionIdsQueryParams(employeeId): recursive supervised position ids for one employee.
 * - getHierarchyPositionDetailsQueryParams(): full hierarchy relationship details.
 * - getHierarchyPositionDetailsBySupervisorPositionQueryParams(employeeId): hierarchy details under one employee's positions.
 * - getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams(employeeId): skill matrix under one employee's supervised positions.
 * - getSupervisedEmployeeSkillMatrixWithEmployeeIdsQueryParams(positionIds): current wrapper passes numeric ids to the matrix SQL placeholder.
 */

import * as queries from './queries.js';
import {
    isNumeric,
    isNonEmptyString,
    isValidQueryParams,
} from '../../functions/utilities/type_utilities.js';


// helpers for the parameter validation fails
const fail = (functionName, msg) => ({
    ok: false,
    error: { message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}` }
});

// helper for the catch block of the try-catch statements.
const catchFail = (functionName, msg) => ({
    ok: false,
    error: { message: `Error caught in [${functionName}]: ${msg ?? 'Unknown error'}` }
});

const isNumericLike = (value) => isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));

const normalizeIdentifierString = (value, fieldName) => {
    if (!isNonEmptyString(value) && !isNumeric(value)) throw new Error(`${fieldName} must be a non-empty string or numeric value.`);
    return String(value).trim();
};

const normalizeIdentifierList = (values, fieldName) => {
    const sourceValues = Array.isArray(values) ? values : [values];
    if (sourceValues.length === 0) throw new Error(`${fieldName} must not be empty.`);
    return sourceValues.map((value) => normalizeIdentifierString(value, fieldName));
};

const normalizeInteger = (value, fieldName) => {
    if (!isNumericLike(value)) throw new Error(`${fieldName} must be a numeric variable or a string convertible to a number.`);
    const numericValue = isNumeric(value) ? value : Number(value);
    if (!Number.isInteger(numericValue)) throw new Error(`${fieldName} must be an integer.`);
    return numericValue;
};

const normalizeIntegerList = (values, fieldName) => {
    const sourceValues = Array.isArray(values) ? values : [values];
    if (sourceValues.length === 0) throw new Error(`${fieldName} must not be empty.`);
    return sourceValues.map((value) => normalizeInteger(value, fieldName));
};


/**
 * Build query params to read the next AUTO_INCREMENT value for a table in the active schema.
 *
 * The SQL reads information_schema.TABLES for DATABASE() and filters by TABLE_NAME. This is useful
 * for tables with INT AUTO_INCREMENT primary keys such as employeeCategories, departments,
 * positions, skillGroups, skills, and scores.
 *
 * @param {String} tableName table name to inspect; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [tableName].
 */
export function getAutoIncrementValueForTableQueryParams(tableName){
    const functionName = 'getAutoIncrementValueForTableQueryParams'; 

    // guard the tableName 
    if (!isNonEmptyString(tableName)) return fail(functionName, `tableName must be a valid non-empty string`);

    // trim for safety
    tableName = tableName.trim();

    // build the SQL payload
    const queryParams = {sql: queries.getAutoIncrementValueForTableQuery, params: [tableName]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    // return the standard format
    return {ok: true, data: queryParams};
}


/**
 * Build query params to select all employees with their category name.
 *
 * The schema defines employees.employeeId as VARCHAR(7), employees.categoryId as a foreign key to
 * employeeCategories.categoryId, employeeCategories.category as the category label, and
 * employees.username as the login username.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllEmployeesQueryParams(){
    const functionName = 'getAllEmployeesQueryParams';

    // build the SQL payload for the full employees table.
    const queryParams = {sql: queries.getAllEmployeesQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select employee and position information for a given employee ID.
 * 
 * @param {String} employeeId id of the employee we want to request info from.
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and the employeeId as a parameter.
 */
export function getEmployeeAndPositionInformationForEmployeeIdQueryParams(employeeId){
    const functionName = 'getEmployeeAndPositionInformationForEmployeeIdQueryParams';
    
    // validate the employeeId
    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, `employeeId must be a valid non-empty string or numeric value`);
    try{
        employeeId = !isNumeric(employeeId) ? String(employeeId).trim() : employeeId.trim();
    }catch(err){
        return failCatch(functionName, err?.message?? 'Error converting employeeId to valid format string');
    };
    
    // build the SQL payload for the specific employee ID.
    const queryParams = {sql: queries.getEmployeeAndPositionInformationForEmployeeIdQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};

}


/**
 * Function to build query params for selecting all employee categories.
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllEmployeeCategoriesQueryParams(){
    const functionName = 'getAllEmployeeCategoriesQueryParams';

    // build the SQL payload for the full employee categories table.
    const queryParams = {sql: queries.getAllEmployeeCategoriesQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};



/**
 * Build query params to select employees whose primary keys are in the provided list.
 *
 * employees.employeeId is a VARCHAR(7) primary key. The wrapper accepts a single id or an array,
 * trims each id, and passes the normalized array to the SQL IN (?) placeholder.
 *
 * @param {String[] | Number[] | String | Number} employeeIds one employee id or a list of employee ids from employees.employeeId.
 * @returns {{ok: true, data: {sql: String, params: [String[]]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeIds].
 */
export function getSupervisedEmployeesQueryParams(employeeIds){
    const functionName = 'getSupervisedEmployeesQueryParams';

    // check the input parameters
    if (!Array.isArray(employeeIds) && !isNonEmptyString(employeeIds) && !isNumeric(employeeIds)) {
        return fail(functionName, 'employeeIds must be a non-empty string, number, or array of valid ids.');
    }

    // map the variables
    try{
        employeeIds = normalizeIdentifierList(employeeIds, 'employeeIds');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    // generate the queryParams
    const queryParams = {sql: queries.getSupervisedEmployeesQuery, params: [employeeIds]};

    // return it in a standard object 
    return {ok: true, data: queryParams};
};


/**
 * Build query params to select one employee by username.
 *
 * The wrapper validates and trims an employees.username value, then returns the current query
 * payload for looking up the matching employee.
 *
 * @param {String} username username value expected by the current SQL; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [username].
 */
export function getEmployeeByUsernameQueryParams(username){
    const functionName = 'getEmployeeByUsernameQueryParams';

    if (!isNonEmptyString(username)) return fail(functionName, 'username must be a non-empty string.');

    // trim for safety
    username = username.trim();

    const queryParams = {sql: queries.getEmployeeByUsernameQuery, params: [username]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select skills by primary key and include their skill group name.
 *
 * skills.skillId is an INT AUTO_INCREMENT primary key and skills.skillGroupId references
 * skillGroups.skillGroupId. The wrapper accepts a single id or an array and converts every value
 * to an integer before passing it to the SQL IN (?) placeholder.
 *
 * @param {String[] | Number[] | String | Number} skillIds one skill id or a list of skill ids from skills.skillId.
 * @returns {{ok: true, data: {sql: String, params: [Number[]]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [skillIds].
 */
export function getSkillByIdQueryParams(skillIds){
    const functionName = 'getSkillByIdQueryParams';

    if (!Array.isArray(skillIds) && !isNumericLike(skillIds)) {
        return fail(functionName, 'skillIds must be a numeric variable, a string convertible to a number, or an array of valid ids.');
    }

    try{
        skillIds = normalizeIntegerList(skillIds, 'skillIds');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSkillByIdQuery, params: [skillIds]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all positions with their department and plant code.
 *
 * positions.positionId is an INT AUTO_INCREMENT primary key and positions.departmentId references
 * departments.departmentId. The SQL joins departments to expose departmentName and plantCode.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllPositionsQueryParams(){
    const functionName = 'getAllPositionsQueryParams';

    const queryParams = {sql: queries.getAllPositionsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Helper function to get all the queryParams for selecting all plants.
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllPlantsQueryParams(){
    const functionName = 'getAllPlantsQueryParams';

    const queryParams = {sql: queries.getAllPlantsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all employee-position assignments with position, department, and plant data.
 *
 * employeePositions uses (employeeId, positionId) as its composite primary key and stores optional
 * specifications for the assignment. The SQL joins positions, departments, and plants.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllEmployeePositionsQueryParams(){
    const functionName = 'getAllEmployeePositionsQueryParams';

    const queryParams = {sql: queries.getAllEmployeePositionsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select employee-position assignments for specific employees.
 *
 * The SQL filters employees.employeeId with IN (?) and joins employees, positions, departments,
 * and plants to include employee names, position names, department names, plant codes, and
 * employeePositions.specifications.
 *
 * @param {String[] | Number[] | String | Number} employeeIds one employee id or a list of employee ids from employees.employeeId.
 * @returns {{ok: true, data: {sql: String, params: [String[]]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeIds].
 */
export function getEmployeePositionsByEmployeeIdQueryParams(employeeIds){
    const functionName = 'getEmployeePositionsByEmployeeIdQueryParams';

    if (!Array.isArray(employeeIds) && !isNonEmptyString(employeeIds) && !isNumeric(employeeIds)) {
        return fail(functionName, 'employeeIds must be a non-empty string, number, or array of valid ids.');
    }

    try{
        employeeIds = normalizeIdentifierList(employeeIds, 'employeeIds');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getEmployeePositionsByEmployeeIdQuery, params: [employeeIds]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select every row from the scores history table.
 *
 * scores contains scoreId, employeeId, skillId, score, evaluationDate, evaluatedBy, and comments.
 * The database CHECK constraint limits score to 0, 1, 2, 3, or 4.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllScoresQueryParams(){
    const functionName = 'getAllScoresQueryParams';

    const queryParams = {sql: queries.getAllScoresQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select every row from the currentScores pointer table.
 *
 * currentScores stores the current scoreId for each employee-skill pair.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllCurrentScoresQueryParams(){
    const functionName = 'getAllCurrentScoresQueryParams';

    const queryParams = {sql: queries.getAllCurrentScoresQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all positions from a given department name and position name for all plants.
 * 
 * @param {String} departmentName Name of the department.
 * @param {String} positionName Name of the position.
 * @returns {{ok: true, data: {sql: String, params: [String, String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [departmentName, positionName].
 */
export function getAllPositionsFromDepartmentNameAndPositionNameQueryParams(departmentName, positionName){
    const functionName = 'getAllPositionsFromDepartmentNameAndPositionNameQueryParams';
    
    if (!isNonEmptyString(departmentName)) return fail(functionName, 'departmentName must be a non-empty string.');
    if (!isNonEmptyString(positionName)) return fail(functionName, 'positionName must be a non-empty string.');

    const queryParams = {sql: queries.getAllPositionsFromDepartmentNameAndPositionNameQuery, params: [departmentName, positionName]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
}; 


/**
 * Build query params to select positions supervised by an employee through the hierarchy table.
 *
 * The SQL starts from every employeePositions row for the supplied employees.employeeId, walks the
 * hierarchy table recursively, and returns distinct supervised positions with department, plant,
 * and country data.
 *
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getSupervisedPositionsQueryParams(employeeId){
    const functionName = 'getSupervisedPositionsQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSupervisedPositionsQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * QueryWrapper to get all the supervised positions with the department they correspond and exploded with the skills and requiredScore
 * for each skill, this way we can generate the top part of the table with the positions and their required skills. 
 *
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getSupervisedPositionsWithSkillsAndRequiredScoreQueryParams(employeeId){
    const functionName = 'getSupervisedPositionsWithSkillsAndRequiredScoreQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSupervisedPositionsWithSkillsAndRequiredScoreQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Query wrapper to get all the supervised positions with the department they correspond and exploded with the skills and requiredScore
 * for each skill, this way we can generate the top part of the table with the positions and their required skills. 
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams(employeeId){
    const functionName = 'getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Query wrapper to get all the supervised positions with the employees occupying them and all the skills corresponding the position and
 * all the scores associated with those skills and that employee.
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams(employeeId){
    const functionName = 'getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};

/**
 * Build query params to select all skills with their skill group names.
 *
 * The SQL joins skills.skillGroupId to skillGroups.skillGroupId and orders by skills.skillId.
 * skills has a uniqueness constraint on (skillName, skillGroupId).
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllSkillsQueryParams(){
    // define the function name for error handling
    const functionName = 'getAllSkillsQueryParams';

    // generate the queryParams
    const queryParams = {sql: queries.getAllSkillsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all rows from skillGroups.
 *
 * skillGroups.skillGroupId is an INT AUTO_INCREMENT primary key and skillGroup is unique and
 * non-null.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllSkillGroupsQueryParams(){
    // define the function name for error handling
    const functionName = 'getAllSkillGroupsQueryParams';

    // generate the queryParams 
    const queryParams = {sql: queries.getAllSkillGroupsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all department skill requirements.
 *
 * departmentSkills uses (departmentId, skillId) as its composite primary key, references
 * departments and skills, and stores requiredPeople with a non-negative CHECK constraint.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllDepartmentSkillsQueryParams(){
    // define the function name for error handling
    const functionName = 'getAllDepartmentSkillsQueryParams';

    // generate the queryParams
    const queryParams = {sql: queries.getAllDepartmentSkillsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select department skill requirements with descriptive joined data.
 *
 * The SQL joins departmentSkills to departments, plants, skills, and skillGroups, returning
 * department, plant, skill, skill group, and requiredPeople fields for display-oriented tables.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllDepartmentsSkillsExtendedQueryParams(){
    // define the function name for error handling
    const functionName = 'getAllDepartmentsSkillsExtendedQueryParams';

    // generate the queryParams
    const queryParams = {sql: queries.getAllDepartmentsSkillsExtendedQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all rows from departments.
 *
 * departments.departmentId is an INT AUTO_INCREMENT primary key, plantCode references
 * plants.plantCode, and (departmentName, plantCode) is unique.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getAllDepartmentsQueryParams(){
    const functionName = 'getAllDepartmentsQueryParams';

    const queryParams = {sql: queries.getAllDepartmentsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select only the ids of positions supervised by an employee.
 *
 * The SQL starts from every employeePositions row for the supplied employees.employeeId, walks the
 * hierarchy table recursively, and returns distinct positions.positionId values.
 *
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getSupervisedPositionIdsQueryParams(employeeId){
    // define the function name for error handling
    const functionName = 'getSupervisedPositionIdsQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSupervisedPositionIdsQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select all direct hierarchy relationships with position context.
 *
 * hierarchy uses (supervisorPositionId, supervisedPositionId) as its composite primary key and
 * references positions for both sides. The SQL joins departments and plants for both supervisor
 * and supervised positions.
 *
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and no params.
 */
export function getHierarchyPositionDetailsQueryParams(){
    const functionName = 'getHierarchyPositionDetailsQueryParams';

    const queryParams = {sql: queries.getHierarchyPositionDetailsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select recursive hierarchy details under one employee's assigned positions.
 *
 * The SQL starts from positions assigned to the supplied employees.employeeId, recursively walks
 * hierarchy, and returns supervisor and supervised position details with department and plant data.
 *
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getHierarchyPositionDetailsBySupervisorPositionQueryParams(employeeId){
    const functionName = 'getHierarchyPositionDetailsBySupervisorPositionQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getHierarchyPositionDetailsBySupervisorPositionQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params to select the skill matrix for employees under one supervisor employee.
 *
 * The SQL resolves supervised positions recursively from employeePositions and hierarchy, joins
 * employees, positionRequirements, departmentSkills, skills, currentScores, and scores, and returns
 * each current score with a derived scoreStatus.
 *
 * @param {String | Number} employeeId employees.employeeId value for the supervisor employee; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [employeeId].
 */
export function getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams(employeeId){
    const functionName = 'getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Build query params for the second supervised employee skill matrix query.
 *
 * The current SQL body filters supervisorEp.employeeId = ? just like the "without employeeIds"
 * query, while this wrapper accepts numeric positionIds and passes them as a single parameter. Keep
 * that mismatch in mind when using this wrapper against the schema, where employeeId is VARCHAR(7)
 * and positionId is INT.
 *
 * @param {String[] | Number[] | String | Number} positionIds one position id or a list of position ids; values are converted to integers before use.
 * @returns {{ok: true, data: {sql: String, params: [Number[]]}} | {ok: false, error: {message: String}}} standard response with SELECT SQL and params ordered as [positionIds].
 */
export function getSupervisedEmployeeSkillMatrixWithEmployeeIdsQueryParams(positionIds){
    const functionName = 'getSupervisedEmployeeSkillMatrixWithEmployeeIdsQueryParams';

    if (!Array.isArray(positionIds) && !isNumericLike(positionIds)){
        return fail(functionName, 'positionIds must be a numeric variable, a string convertible to a number, or an array of valid ids.');
    }

    try{
        positionIds = normalizeIntegerList(positionIds, 'positionIds');
    }catch(err){
        return catchFail(functionName, err?.message);   
    }

    const queryParams = {sql: queries.getSupervisedEmployeeSkillMatrixWithEmployeeIdsQuery, params: [positionIds]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};
