/**
 * REPLACE INTO queries for the following tables:
 * - skillGroups
 * - skills
 * - plants
 * - employeeCategories
 * - departments
 * - employees
 * - positions
 * - employeePositions
 * - departmentSkills
 * - positionRequirements
 * - scores
 * - hierarchy
 * - currentScores

 * Module that contains wrapper functions for the REPLACE INTO queries used throughout the application.
 * Each wrapper builds and returns a {sql, params} payload.
 * The wrapper functions also perform type checking and validation on the input parameters.
*/

import * as queries from './queries.js';
import {
    isNumeric,
    isNonEmptyString,
    isString,
    isDate,
    normalizeDateToMySQLString,
    isValidQueryParams,
} from '../../functions/utilities/type_utilities.js';

/**
 * Helper for the fail function to build the error object.
 * @param {String} functionName
 * @param {any} msg 
 * @returns {{ok: false, error: {message: string}}} standard error object for the failing
 */
const fail = (functionName, msg) => ({
    ok: false,
    error: { message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}` }
});

/**
 * Helper for the catch function to build the error object.
 * @param {String} functionName
 * @param {any} msg
 * @returns {{ok: false, error: {message: string}}} standard error object for the caught error
 */
const catchFail = (functionName, msg) => ({
    ok: false,
    error: { message: `Error caught in [${functionName}]: ${msg ?? 'Unknown error'}` }
});

const isNumericLike = (value) => isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));

const normalizeIdentifierString = (value, fieldName) => {
    if (!isNonEmptyString(value) && !isNumeric(value)) throw new Error(`${fieldName} must be a non-empty string or numeric value.`);
    return String(value).trim();
};

const normalizeRequiredString = (value, fieldName) => {
    if (!isNonEmptyString(value)) throw new Error(`${fieldName} must be a non-empty string.`);
    return value.trim();
};

const normalizeOptionalString = (value, fieldName) => {
    if (value == null) return '';
    if (!isString(value) && !isNumeric(value)) throw new Error(`${fieldName} must be a string or numeric value when provided.`);
    return String(value).trim();
};

const normalizeInteger = (value, fieldName) => {
    if (!isNumericLike(value)) throw new Error(`${fieldName} must be a numeric variable or a string convertible to a number.`);
    const numericValue = isNumeric(value) ? value : Number(value);
    if (!Number.isInteger(numericValue)) throw new Error(`${fieldName} must be an integer.`);
    return numericValue;
};

const normalizeNonNegativeInteger = (value, fieldName) => {
    const numericValue = normalizeInteger(value, fieldName);
    if (numericValue < 0) throw new Error(`${fieldName} must be greater than or equal to 0.`);
    return numericValue;
};

const normalizeIntegerInRange = (value, fieldName, min, max) => {
    const numericValue = normalizeInteger(value, fieldName);
    if (numericValue < min || numericValue > max) throw new Error(`${fieldName} must be an integer between ${min} and ${max}.`);
    return numericValue;
};

const normalizeDate = (value, fieldName) => {
    if (!isDate(value) && !isNonEmptyString(value)) throw new Error(`${fieldName} must be a Date or a non-empty string in format YYYY-MM-DD.`);
    const date = isDate(value) ? value : new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error(`${fieldName} must be a valid date.`);
    return normalizeDateToMySQLString(date);
};


/**
 * Build query params for the skillGroups REPLACE INTO query.
 * @param {String | Number} skillGroupId
 * @param {String} skillGroup
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function replaceIntoSkillGroupQueryParams(skillGroupId, skillGroup) {
    const functionName = 'replaceIntoSkillGroupQueryParams';

    if (!isNumericLike(skillGroupId)) return fail(functionName, 'skillGroupId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(skillGroup)) return fail(functionName, 'skillGroup must be a non-empty string.');

    try {
        skillGroupId = normalizeInteger(skillGroupId, 'skillGroupId');
        skillGroup = normalizeRequiredString(skillGroup, 'skillGroup');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.replaceIntoSkillGroupQuery, params: [skillGroupId, skillGroup]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the plants REPLACE INTO query.
 * @param {String | Number} plantCode can be a string or a number, but must be non-empty and function converts to string.
 * @param {String} plantName 
 * @param {String} country 
 * @param {String} city
 * @returns {{ok: true, data: {sql: string, params: String[]}} | {ok: false, error: {message: string}}}
 */
export function replaceIntoPlantsQueryParams(plantCode, plantName, country, city) {
    const functionName = 'replaceIntoPlantsQueryParams';

    if (!isNonEmptyString(plantCode) && !isNumeric(plantCode)) {
        return fail(functionName, 'plantCode must be a non-empty string or numeric value');
    }
    if (!isNonEmptyString(plantName)) {
        return fail(functionName, 'plantName must be a non-empty string');
    }
    if (!isNonEmptyString(country)) {
        return fail(functionName, 'country must be a non-empty string');
    }
    if (!isNonEmptyString(city)) {
        return fail(functionName, 'city must be a non-empty string');
    }

    try{
        plantCode = normalizeIdentifierString(plantCode, 'plantCode');
        plantName = normalizeRequiredString(plantName, 'plantName');
        country = normalizeRequiredString(country, 'country');
        city = normalizeRequiredString(city, 'city');
    }catch(err){
        return catchFail(functionName, err?.message);
    }

    // generate the queryParams 
    const queryParams = {sql: queries.replaceIntoPlantsQuery, params: [plantCode, plantName, country, city]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the employeeCategories UPDATE query.
 * @param {String | Number} categoryId
 * @param {String} category
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function updateEmployeeCategoriesQueryParams(categoryId, category) {
    const functionName = 'updateEmployeeCategoriesQueryParams';

    if (!isNumericLike(categoryId)) return fail(functionName, 'categoryId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(category)) return fail(functionName, 'category must be a non-empty string.');

    try {
        categoryId = normalizeInteger(categoryId, 'categoryId');
        category = normalizeRequiredString(category, 'category');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updateEmployeeCategoriesQuery, params: [category, categoryId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the departments UPDATE query.
 * @param {String | Number} departmentId
 * @param {String} departmentName
 * @param {String | Number} plantCode
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function updateDepartmentsQueryParams(departmentId, departmentName, plantCode) {
    const functionName = 'updateDepartmentsQueryParams';

    if (!isNumericLike(departmentId)) return fail(functionName, 'departmentId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(departmentName)) return fail(functionName, 'departmentName must be a non-empty string.');
    if (!isNonEmptyString(plantCode) && !isNumeric(plantCode)) return fail(functionName, 'plantCode must be a non-empty string or numeric value.');

    try {
        departmentId = normalizeInteger(departmentId, 'departmentId');
        departmentName = normalizeRequiredString(departmentName, 'departmentName');
        plantCode = normalizeIdentifierString(plantCode, 'plantCode');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updateDepartmentsQuery, params: [departmentName, plantCode, departmentId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the employees REPLACE INTO query.
 * @param {String | Number} employeeId
 * @param {String} name
 * @param {String} surname
 * @param {String} fullName
 * @param {String | Number} categoryId
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function replaceIntoEmployeesQueryParams(employeeId, name, surname, fullName, categoryId) {
    const functionName = 'replaceIntoEmployeesQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');
    if (!isNonEmptyString(name)) return fail(functionName, 'name must be a non-empty string.');
    if (!isNonEmptyString(surname)) return fail(functionName, 'surname must be a non-empty string.');
    if (!isNonEmptyString(fullName)) return fail(functionName, 'fullName must be a non-empty string.');
    if (!isNumericLike(categoryId)) return fail(functionName, 'categoryId must be a numeric variable or a string convertible to a number.');

    try {
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
        name = normalizeRequiredString(name, 'name');
        surname = normalizeRequiredString(surname, 'surname');
        fullName = normalizeRequiredString(fullName, 'fullName');
        categoryId = normalizeInteger(categoryId, 'categoryId');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.replaceIntoEmployeesQuery, params: [employeeId, name, surname, fullName, categoryId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the positions UPDATE query.
 * @param {String | Number} positionId
 * @param {String} positionName
 * @param {String | Number} departmentId
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function updatePositionsQueryParams(positionId, positionName, departmentId) {
    const functionName = 'updatePositionsQueryParams';

    if (!isNumericLike(positionId)) return fail(functionName, 'positionId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(positionName)) return fail(functionName, 'positionName must be a non-empty string.');
    if (!isNumericLike(departmentId)) return fail(functionName, 'departmentId must be a numeric variable or a string convertible to a number.');

    try {
        positionId = normalizeInteger(positionId, 'positionId');
        positionName = normalizeRequiredString(positionName, 'positionName');
        departmentId = normalizeInteger(departmentId, 'departmentId');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updatePositionsQuery, params: [positionName, departmentId, positionId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the employeePositions REPLACE INTO query.
 * @param {String | Number} employeeId
 * @param {String | Number} positionId
 * @param {String} specifications
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function replaceIntoEmployeePositionsQueryParams(employeeId, positionId, specifications) {
    const functionName = 'replaceIntoEmployeePositionsQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');
    if (!isNumericLike(positionId)) return fail(functionName, 'positionId must be a numeric variable or a string convertible to a number.');
    if (specifications != null && !isString(specifications) && !isNumeric(specifications)) return fail(functionName, 'specifications must be a string or numeric value when provided.');

    try {
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
        positionId = normalizeInteger(positionId, 'positionId');
        specifications = normalizeOptionalString(specifications, 'specifications');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.replaceIntoEmployeePositionsQuery, params: [employeeId, positionId, specifications]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the skillGroups UPDATE query.
 * @param {String | Number} skillGroupId
 * @param {String} skillGroup
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function updateSkillGroupsQueryParams(skillGroupId, skillGroup) {
    const functionName = 'updateSkillGroupsQueryParams';

    if (!isNumericLike(skillGroupId)) return fail(functionName, 'skillGroupId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(skillGroup)) return fail(functionName, 'skillGroup must be a non-empty string.');

    try {
        skillGroupId = normalizeInteger(skillGroupId, 'skillGroupId');
        skillGroup = normalizeRequiredString(skillGroup, 'skillGroup');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updateSkillGroupsQuery, params: [skillGroup, skillGroupId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the skills UPDATE query.
 * @param {String | Number} skillId
 * @param {String} skillName
 * @param {String | Number} skillGroupId
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function updateSkillsQueryParams(skillId, skillName, skillGroupId) {
    const functionName = 'updateSkillsQueryParams';

    if (!isNumericLike(skillId)) return fail(functionName, 'skillId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(skillName)) return fail(functionName, 'skillName must be a non-empty string.');
    if (!isNumericLike(skillGroupId)) return fail(functionName, 'skillGroupId must be a numeric variable or a string convertible to a number.');

    try {
        skillId = normalizeInteger(skillId, 'skillId');
        skillName = normalizeRequiredString(skillName, 'skillName');
        skillGroupId = normalizeInteger(skillGroupId, 'skillGroupId');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updateSkillsQuery, params: [skillName, skillGroupId, skillId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the departmentSkills REPLACE INTO query.
 * @param {String | Number} departmentId
 * @param {String | Number} skillId
 * @param {String | Number} requiredPeople
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function replaceIntoDepartmentSkillsQueryParams(departmentId, skillId, requiredPeople) {
    const functionName = 'replaceIntoDepartmentSkillsQueryParams';

    if (!isNumericLike(departmentId)) return fail(functionName, 'departmentId must be a numeric variable or a string convertible to a number.');
    if (!isNumericLike(skillId)) return fail(functionName, 'skillId must be a numeric variable or a string convertible to a number.');
    if (!isNumericLike(requiredPeople)) return fail(functionName, 'requiredPeople must be a numeric variable or a string convertible to a number.');

    try {
        departmentId = normalizeInteger(departmentId, 'departmentId');
        skillId = normalizeInteger(skillId, 'skillId');
        requiredPeople = normalizeNonNegativeInteger(requiredPeople, 'requiredPeople');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.replaceIntoDepartmentSkillsQuery, params: [departmentId, skillId, requiredPeople]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the positionRequirements REPLACE INTO query.
 * @param {String | Number} positionId
 * @param {String | Number} skillId
 * @param {String | Number} requiredScore
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function replaceIntoPositionRequirementsQueryParams(positionId, skillId, requiredScore) {
    const functionName = 'replaceIntoPositionRequirementsQueryParams';

    if (!isNumericLike(positionId)) return fail(functionName, 'positionId must be a numeric variable or a string convertible to a number.');
    if (!isNumericLike(skillId)) return fail(functionName, 'skillId must be a numeric variable or a string convertible to a number.');
    if (!isNumericLike(requiredScore)) return fail(functionName, 'requiredScore must be a numeric variable or a string convertible to a number.');

    try {
        positionId = normalizeInteger(positionId, 'positionId');
        skillId = normalizeInteger(skillId, 'skillId');
        requiredScore = normalizeIntegerInRange(requiredScore, 'requiredScore', 0, 4);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.replaceIntoPositionRequirementsQuery, params: [positionId, skillId, requiredScore]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params for the scores UPDATE query for specific query id
 * @param {String | Number} scoreId 
 * @param {String | Number} employeeId
 * @param {String | Number} skillId
 * @param {String | Number} score
 * @param {String} evaluationDate
 * @param {String | Number} evaluatedBy
 * @param {String} comments
 * @returns {{ok: true, data: {sql: string, params: any[]}} | {ok: false, error: {message: string}}}
 */
export function updateScoresQueryParams(scoreId, employeeId, skillId, score, evaluationDate, evaluatedBy, comments) {
    const functionName = 'updateScoresQueryParams';

    if (!isNumericLike(scoreId)) return fail(functionName, 'scoreId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');
    if (!isNumericLike(skillId)) return fail(functionName, 'skillId must be a numeric variable or a string convertible to a number.');
    if (!isNumericLike(score)) return fail(functionName, 'score must be a numeric variable or a string convertible to a number.');
    if (!isDate(evaluationDate) && !isNonEmptyString(evaluationDate)) return fail(functionName, 'evaluationDate must be a Date or a non-empty string in format YYYY-MM-DD.');
    if (evaluatedBy != null && !isString(evaluatedBy) && !isNumeric(evaluatedBy)) return fail(functionName, 'evaluatedBy must be a string or numeric value when provided.');
    if (comments != null && !isString(comments) && !isNumeric(comments)) return fail(functionName, 'comments must be a string or numeric value when provided.');

    try {
        scoreId = normalizeInteger(scoreId, 'scoreId');
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
        skillId = normalizeInteger(skillId, 'skillId');
        score = normalizeIntegerInRange(score, 'score', 0, 4);
        evaluationDate = normalizeDate(evaluationDate, 'evaluationDate');
        evaluatedBy = normalizeOptionalString(evaluatedBy, 'evaluatedBy');
        comments = normalizeOptionalString(comments, 'comments');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updateScoresQuery, params: [employeeId, skillId, score, evaluationDate, evaluatedBy, comments, scoreId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};
