/**
 * UPDATE and REPLACE query wrapper module.
 *
 * Each wrapper validates and normalizes input, then returns a standard {sql, params} payload for
 * the SQL constants in this folder. Schema-sensitive notes are based on databaseCreation.sql:
 * employeeId is VARCHAR(7), numeric ids are INT, and score/requiredScore values are constrained
 * to 0-4. MySQL REPLACE INTO uses delete-and-insert semantics for existing keys, so wrappers that
 * use REPLACE may trigger foreign-key restrictions or cascades.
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
 * Build query params to REPLACE one row in skillGroups.
 *
 * skillGroups.skillGroupId is an INT AUTO_INCREMENT primary key and skillGroup is unique and
 * non-null. Because skills.skillGroupId references this table with ON DELETE RESTRICT, replacing
 * an existing referenced row can fail under MySQL REPLACE delete-and-insert semantics.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value. Numeric strings are converted to integers.
 * @param {String} skillGroup skillGroups.skillGroup value; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: string, params: [Number, String]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [skillGroupId, skillGroup].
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
 * Build query params to REPLACE one row in plants.
 *
 * plants.plantCode is a VARCHAR(15) primary key and (plantName, country, city) must be unique.
 * departments.plantCode references plants with ON DELETE RESTRICT, so replacing an existing
 * referenced plantCode can fail under MySQL REPLACE delete-and-insert semantics.
 *
 * @param {String | Number} plantCode plants.plantCode value; strings are trimmed and numeric values are converted to strings.
 * @param {String} plantName plants.plantName value; it must be a non-empty string and is trimmed before use.
 * @param {String} country plants.country value; it must be a non-empty string and is trimmed before use.
 * @param {String} city plants.city value; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: string, params: [String, String, String, String]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [plantCode, plantName, country, city].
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
 * Build query params to REPLACE one row in departments.
 *
 * departments.departmentId is an INT AUTO_INCREMENT primary key, plantCode references
 * plants.plantCode, and (departmentName, plantCode) must remain unique. Because positions and
 * departmentSkills reference this table, replacing an existing department can fail under MySQL
 * REPLACE delete-and-insert semantics.
 *
 * @param {String | Number} departmentId departments.departmentId value. Numeric strings are converted to integers.
 * @param {String} departmentName departments.departmentName value; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} plantCode existing plants.plantCode value; strings are trimmed and numeric values are converted to strings.
 * @returns {{ok: true, data: {sql: string, params: [Number, String, String]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [departmentId, departmentName, plantCode].
 */
export function replaceIntoDepartmentsQueryParams(departmentId, departmentName, plantCode) {
    const functionName = 'replaceIntoDepartmentsQueryParams';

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

    const queryParams = {sql: queries.replaceIntoDepartmentsQuery, params: [departmentId, departmentName, plantCode]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};


/**
 * Build query params to update the category label for one employeeCategories row.
 *
 * employeeCategories.categoryId is an INT AUTO_INCREMENT primary key and category is unique and
 * non-null. employees.categoryId references this table, but this UPDATE only changes the label.
 *
 * @param {String | Number} categoryId employeeCategories.categoryId value. Numeric strings are converted to integers.
 * @param {String} category employeeCategories.category value; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: string, params: [String, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [category, categoryId].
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
 * Build query params to update one departments row.
 *
 * departments.departmentId is an INT AUTO_INCREMENT primary key, plantCode references
 * plants.plantCode, and (departmentName, plantCode) must remain unique.
 *
 * @param {String | Number} departmentId departments.departmentId value. Numeric strings are converted to integers.
 * @param {String} departmentName departments.departmentName value; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} plantCode existing plants.plantCode value; strings are trimmed and numeric values are converted to strings.
 * @returns {{ok: true, data: {sql: string, params: [String, String, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [departmentName, plantCode, departmentId].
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
 * Build query params to REPLACE one row in employees.
 *
 * employees.employeeId is a VARCHAR(7) primary key and categoryId references
 * employeeCategories.categoryId. Existing employees may be referenced by employeePositions,
 * scores, currentScores, and scores.evaluatedBy, so MySQL REPLACE can trigger cascades or SET NULL
 * behavior when it replaces an existing employee row.
 *
 * @param {String | Number} employeeId employees.employeeId value; strings are trimmed and numeric values are converted to strings.
 * @param {String} name employees.Name value; it must be a non-empty string and is trimmed before use.
 * @param {String} surname employees.Surname value; it must be a non-empty string and is trimmed before use.
 * @param {String} fullName employees.FullName value; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} categoryId existing employeeCategories.categoryId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: string, params: [String, String, String, String, Number]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [employeeId, name, surname, fullName, categoryId].
 */
export function getReplaceIntoEmployeesQueryParams(employeeId, name, surname, fullName, categoryId) {
    const functionName = 'getReplaceIntoEmployeesQueryParams';

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');
    if (!isNonEmptyString(name)) return fail(functionName, 'name must be a non-empty string.');
    if (!isNonEmptyString(surname)) return fail(functionName, 'surname must be a non-empty string.');
    if (!isNonEmptyString(fullName)) return     fail(functionName, 'fullName must be a non-empty string.');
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
 * Build query params to update one positions row.
 *
 * positions.positionId is an INT AUTO_INCREMENT primary key, departmentId references
 * departments.departmentId, and (positionName, departmentId) must remain unique.
 *
 * @param {String | Number} positionId positions.positionId value. Numeric strings are converted to integers.
 * @param {String} positionName positions.positionName value; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} departmentId existing departments.departmentId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: string, params: [String, Number, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [positionName, departmentId, positionId].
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
 * Build query params to REPLACE one employeePositions assignment row.
 *
 * employeePositions uses (employeeId, positionId) as its composite primary key, references
 * employees and positions, and stores optional assignment specifications.
 *
 * @param {String | Number} employeeId existing employees.employeeId value; strings are trimmed and numeric values are converted to strings.
 * @param {String | Number} positionId existing positions.positionId value. Numeric strings are converted to integers.
 * @param {String | Number} [specifications] optional employeePositions.specifications value; null or undefined becomes an empty string.
 * @returns {{ok: true, data: {sql: string, params: [String, Number, String]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [employeeId, positionId, specifications].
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
 * Build query params to update the name of one skillGroups row.
 *
 * skillGroups.skillGroupId is an INT AUTO_INCREMENT primary key and skillGroup is unique and
 * non-null. This UPDATE changes only the skillGroup label.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value. Numeric strings are converted to integers.
 * @param {String} skillGroup skillGroups.skillGroup value; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: string, params: [String, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [skillGroup, skillGroupId].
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
 * Build query params to update one skills row.
 *
 * skills.skillId is an INT AUTO_INCREMENT primary key, skillGroupId references
 * skillGroups.skillGroupId, and (skillName, skillGroupId) must remain unique.
 *
 * @param {String | Number} skillId skills.skillId value. Numeric strings are converted to integers.
 * @param {String} skillName skills.skillName value; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} skillGroupId existing skillGroups.skillGroupId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: string, params: [String, Number, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [skillName, skillGroupId, skillId].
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
 * Build query params to REPLACE one departmentSkills requirement row.
 *
 * departmentSkills uses (departmentId, skillId) as its composite primary key, references
 * departments and skills, and requires requiredPeople to be greater than or equal to 0.
 *
 * @param {String | Number} departmentId existing departments.departmentId value. Numeric strings are converted to integers.
 * @param {String | Number} skillId existing skills.skillId value. Numeric strings are converted to integers.
 * @param {String | Number} requiredPeople departmentSkills.requiredPeople value. Numeric strings are converted to non-negative integers.
 * @returns {{ok: true, data: {sql: string, params: [Number, Number, Number]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [departmentId, skillId, requiredPeople].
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
 * Build query params to REPLACE one positionRequirements row.
 *
 * positionRequirements uses (positionId, skillId) as its composite primary key, references
 * positions and skills, and requires requiredScore to be an integer from 0 through 4.
 *
 * @param {String | Number} positionId existing positions.positionId value. Numeric strings are converted to integers.
 * @param {String | Number} skillId existing skills.skillId value. Numeric strings are converted to integers.
 * @param {String | Number} requiredScore positionRequirements.requiredScore value. Numeric strings are converted to integers and must be 0, 1, 2, 3, or 4.
 * @returns {{ok: true, data: {sql: string, params: [Number, Number, Number]}} | {ok: false, error: {message: string}}} standard response with REPLACE SQL and params ordered as [positionId, skillId, requiredScore].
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
 * Build query params to REPLACE one positionRequirements row in ALL plants (this is consequence of a post-modification due to standard group requirements).
 * Position requirements of positions that are in the same departmentName, should share the same skill requirements.  --> This part in crucial for maintaining consistency across all plants. (This was told LATER).
 * 
 * positionRequirements uses (positionId, skillId) as its composite primary key, references. 
 * 
 * @param {String | Number []} positionIds array of existing positions.positionId values. Numeric strings are converted to integers.
 * @param {String | Number} skillId existing skills.skillId value. Numeric strings are converted to integers.
 * @param {String | Number} requiredScore positionRequirements.requiredScore value. Numeric strings are converted to integers and must be 0, 1, 2, 3, or 4.
 * 
 * @returns {ok: true, data: Array<{sql: String, params: Array<Number>}>} standard response for sync functions. returns a query params array.
 */
export function replaceIntoPositionRequirementsInAllPlantsQueryParams(positionIds, skillId, requiredScore) {
    const functionName = 'replaceIntoPositionRequirementsInAllPlantsQueryParams';
    
    // validation of the parameters 
    if (!Array.isArray(positionIds) || positionIds.some(id => !isNumericLike(id))) return fail(functionName, 'positionIds must be an array of numeric variables or strings convertible to numbers.');
    if (!isNumericLike(skillId)) return fail(functionName, 'skillId must be a numeric variable or a string convertible to a number.');
    if (!isNumericLike(requiredScore)) return fail(functionName, 'requiredScore must be a numeric variable or a string convertible to a number.');

    // map all the existing positionIds to integers
    try{
        positionIds = positionIds.map(x=> normalizeInteger(x));
        skillId = normalizeInteger(skillId);
        requiredScore = normalizeInteger(requiredScore);
    }catch(error){
        return catchFail(functionName, error?.message?? 'Error mapping positionIds to integers.');
    };

    // iterate over all the positions to get all the queryParams
    const queryParamsArray = [];

    try{
        for (const positionId of positionIds) {
            const queryParams = {sql: queries.replaceIntoPositionRequirementsQuery, params: [positionId, skillId, requiredScore]};
            if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');
            queryParamsArray.push(queryParams);
        };
    }catch(error){
        return catchFail(functionName, error?.message?? 'Error iterating over positionIds.');
    }
    
    // returns a query params array.
    return { ok: true, data: queryParamsArray };
};


/**
 * Build query params to update one score history row by scoreId.
 *
 * scores.scoreId is an INT AUTO_INCREMENT primary key. The schema requires employeeId and skillId
 * to reference existing employees and skills, constrains score to 0-4, defaults evaluationDate on
 * insert only, allows evaluatedBy to be NULL, and stores optional comments up to VARCHAR(500).
 * This wrapper normalizes null evaluatedBy and comments values to empty strings.
 *
 * @param {String | Number} scoreId scores.scoreId value for the row to update. Numeric strings are converted to integers.
 * @param {String | Number} employeeId existing employees.employeeId value for the evaluated employee; strings are trimmed and numeric values are converted to strings.
 * @param {String | Number} skillId existing skills.skillId value. Numeric strings are converted to integers.
 * @param {String | Number} score scores.score value. Numeric strings are converted to integers and must be 0, 1, 2, 3, or 4.
 * @param {String | Date} evaluationDate scores.evaluationDate value; Date or date-like string normalized to a MySQL date string.
 * @param {String | Number} [evaluatedBy] optional employees.employeeId value for the evaluator; null or undefined becomes an empty string.
 * @param {String | Number} [comments] optional scores.comments value; null or undefined becomes an empty string.
 * @returns {{ok: true, data: {sql: string, params: [String, Number, Number, String, String, String, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [employeeId, skillId, score, evaluationDate, evaluatedBy, comments, scoreId].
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


/**
 * Build query params to update the score pointer for one currentScores row.
 *
 * currentScores uses (employeeId, skillId) as its composite primary key, enforces scoreId as
 * unique, and references employees, skills, and scores. The UPDATE changes only scoreId for the
 * existing employee and skill pair.
 *
 * @param {String | Number} scoreId existing scores.scoreId value that should become the current score. Numeric strings are converted to integers.
 * @param {String | Number} employeeId existing employees.employeeId value; strings are trimmed and numeric values are converted to strings.
 * @param {String | Number} skillId existing skills.skillId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: string, params: [Number, String, Number]}} | {ok: false, error: {message: string}}} standard response with UPDATE SQL and params ordered as [scoreId, employeeId, skillId].
 */
export function getUpdateCurrentScoresQueryParams(scoreId, employeeId, skillId) {
    const functionName = 'getUpdateCurrentScoresQueryParams';

    if (!isNumericLike(scoreId)) return fail(functionName, 'scoreId must be a numeric variable or a string convertible to a number.');
    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) return fail(functionName, 'employeeId must be a non-empty string or numeric value.');
    if (!isNumericLike(skillId)) return fail(functionName, 'skillId must be a numeric variable or a string convertible to a number.');

    try {
        scoreId = normalizeInteger(scoreId, 'scoreId');
        employeeId = normalizeIdentifierString(employeeId, 'employeeId');
        skillId = normalizeInteger(skillId, 'skillId');
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.updateCurrentScoresQuery, params: [scoreId, employeeId, skillId]};
    if (!isValidQueryParams(queryParams)) return fail(functionName, 'queryParams generated do not match the SQL parameter placeholders.');

    return { ok: true, data: queryParams };
};
