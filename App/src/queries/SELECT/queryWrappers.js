/**
 * Module that contains most of the SELECT queries that are going to be used in the application.
 * Module contains query wrapper functions that build and return {sql, params} payloads.
 *
 * Functions in the module:
 * - getAllEmployeesQueryParams(): Full employees table.
 * - getSupervisedEmployeesQueryParams(employeeIds): Supervised employees by employeeIds.
 * - getSkillByIdQueryParams(skillIds): Skills filtered by skillIds.
 * - getAllPositionsQueryParams(): Full positions table.
 * - getAllEmployeePositionsQueryParams(): Full employee positions table.
 * - getSupervisedEmployeePositionsQueryParams(employeeIds): Employee positions filtered by supervised employeeIds.
 * - getSupervisedPositionsQueryParams(employeeId): Supervised positions for an employee.
 * - getAllSkillsQueryParams(): All skills with skill-group join.
 * - getAllDepartmentSkillsQueryParams(): All department-skill requirements.
 * - getAllDepartmentsSkillsExtendedQueryParams(): Extended department-skill requirements with joins.
 * - getAllDepartmentsQueryParams(): Full departments table.
 * - getSupervisedPositionIdsQueryParams(employeeId): Supervised position ids for an employee.
 * - getHierarchyPositionDetailsQueryParams(): Recursive position hierarchy details.
 * - getHierarchyPositionDetailsBySupervisorPositionQueryParams(employeeId): Recursive hierarchy filtered by supervisor scope.
 * - getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams(employeeId): Skill matrix by supervisor employeeId.
 * - getSupervisedEmployeeSkillMatrixWithEmployeeIdsQueryParams(positionIds): Skill matrix filtered by positionIds.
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
 * Build query params to read the next AUTO_INCREMENT value for a database table.
 *
 * @param {String} tableName table name whose next auto-increment value should be read.
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of the full employees table.
 * Functions should get the full employees table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
 */
export function getAllEmployeesQueryParams(){
    const functionName = 'getAllEmployeesQueryParams';

    // build the SQL payload for the full employees table.
    const queryParams = {sql: queries.getAllEmployeesQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of all the employees that are supervised.
 * Functions should get the employeeIds that are valid.
 * @param {String[] | Number[]} employeeIds list with all the employees.
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of the skills based on an id.
 * Functions should get the skillIds that are valid.
 * @param {String[] | Number[]} skillIds list with all the skill ids (must be a string or string convertible).
 * @returns {{ok: true, data: {sql: String, params: Number[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of the full positions table.
 * Functions should get the full positions table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
 */
export function getAllPositionsQueryParams(){
    const functionName = 'getAllPositionsQueryParams';

    const queryParams = {sql: queries.getAllPositionsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of the full employee positions table.
 * Functions should get the full employee positions table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
 */
export function getAllEmployeePositionsQueryParams(){
    const functionName = 'getAllEmployeePositionsQueryParams';

    const queryParams = {sql: queries.getAllEmployeePositionsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of all employee positions that are supervised.
 * Functions should get the employeeIds that are valid.
 * @param {String[] | Number[] | String | Number} employeeIds list with all the employees.
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of the full scores table table.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
 */
export function getAllScoresQueryParams(){
    const functionName = 'getAllScoresQueryParams';

    const queryParams = {sql: queries.getAllScoresQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of the supervised positions based on an employeeId.
 * Functions should get the employeeId that is valid.
 * @param {String | Number} employeeId Id of the employee.
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of all the skills with their corresponding skill group joined.
 * Functions should get the full skills table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of all the skill groups.
 * Functions should get the full skill groups table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of all the required skills by departments.
 * Functions should get the full departmentSkills table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of all required department skills with extended joins.
 * Functions should get the extended department skills rows that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of the full departments table.
 * Functions should get the full departments table that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
 */
export function getAllDepartmentsQueryParams(){
    const functionName = 'getAllDepartmentsQueryParams';

    const queryParams = {sql: queries.getAllDepartmentsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of the positions that are supervised by the user.
 * Functions should get the employeeId that is valid.
 * @param {String | Number} employeeId Id of the employee.
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to get the queryParams of the recursive position hierarchy details.
 * Functions should get the hierarchy details that are valid.
 * @returns {{ok: true, data: {sql: String, params: []}}} | {ok: false, error: {message: String}} standard response with {sql, params} as payload.
 */
export function getHierarchyPositionDetailsQueryParams(){
    const functionName = 'getHierarchyPositionDetailsQueryParams';

    const queryParams = {sql: queries.hierarchyPositionDetailsQuery, params: []};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of the recursive position hierarchy details based on a supervisor position.
 * Functions should get the employeeId that is valid.
 * @param {String | Number} employeeId Id of the employee.
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
 */
export function getHierarchyPositionDetailsBySupervisorPositionQueryParams(employeeId){
    const functionName = 'getHierarchyPositionDetailsBySupervisorPositionQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.hierarchyPositionDetailsBySupervisorPositionQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of the supervised employee skill matrix without employeeIds.
 * Functions should get the employeeId that is valid.
 * @param {String | Number} employeeId employeeId
 * @returns {{ok: true, data: {sql: String, params: String[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
 */
export function getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams(employeeId){
    const functionName = 'getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');

    try{
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.supervisedEmployeeSkillMatrixWithoutEmployeeIdsQuery, params: [employeeId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};


/**
 * Function to get the queryParams of the supervised employee skill matrix based on the accessible positionIds.
 * Functions should get the positionIds that are valid.
 * @param {String[]|Number[] | String | Number} positionIds ids of the positions to which the user has access to.
 * @returns {{ok: true, data: {sql: String, params: Number[]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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

    const queryParams = {sql: queries.supervisedEmployeeSkillMatrixWithEmployeeIdsQuery, params: [positionIds]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return {ok: true, data: queryParams};
};
