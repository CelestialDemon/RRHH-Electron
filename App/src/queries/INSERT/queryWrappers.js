/**
 * Module that contains most of the INSERT INTO queries that are going to be used in the application.
 * Module contains query wrapper functions that build and return {sql, params} payloads.
 *
 * Functions in the module:
 * - insertEmployeeCategoryQueryParams(categoryName): Insert an employee category.
 * - insertSkillGroupQueryParams(skillGroup): Insert a skill group.
 * - insertSkillQueryParams(skillName, skillGroupId): Insert a skill.
 * - insertScoreQueryParams(employeeId, skillId, score, evaluatedBy, comments): Insert a score.
 * - insertCurrentScoreQueryParams(employeeId, skillId, scoreId): Insert a current score reference.
 * - insertDepartmentSkillQueryParams(departmentId, skillId, requiredPeople): Insert a department skill requirement.
 * - insertDepartmentQueryParams(departmentName, plantCode): Insert a department.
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
 * Function to generate the queryWrappers for the insertion of a new employee.
 * 
 * @param {String} employeeId id of the employee in the employees table
 * @param {String} Name name of the employee 
 * @param {String} Surname surname of the employee 
 * @param {String} FullName full name of the employee
 * @param {String | Number} categoryId existing employeeCategories.categoryId value; numeric strings are converted to integers.
 * @param {String} [username] optional username; blank values are sent as NULL.
 * 
 * @returns {{ok: true, data: {sql: String, params: Array}} | {ok: false, error: {message: String}}} standard response for sync data. 
 */
export function insertEmployeeQueryParams(employeeId, Name, Surname, FullName, categoryId, username = " ") {
    // define the functionName
    const functionName = `insertEmployeeQueryParams`;

    // validate the variables
    if (!isNonEmptyString(employeeId)) return fail(functionName, "Invalid input: employeeId must be a non-empty string.");
    if (!isNonEmptyString(Name)) return fail(functionName, "Invalid input: Name must be a non-empty string.");
    if (!isNonEmptyString(Surname)) return fail(functionName, "Invalid input: Surname must be a non-empty string.");
    if (!isNonEmptyString(FullName)) return fail(functionName, "Invalid input: FullName must be a non-empty string.");
    if (!isNumericLike(categoryId)) return fail(functionName, "Invalid input: categoryId must be a numeric value.");
    if (username !== null && username !== undefined && typeof username !== "string") {
        return fail(functionName, "Invalid input: username must be a string when provided.");
    }

    // Normalize values to the employees table's column types and lengths.
    employeeId = employeeId.trim();
    Name = Name.trim();
    Surname = Surname.trim();
    FullName = FullName.trim();
    username = isNonEmptyString(username) ? username.trim() : null;

    if (employeeId.length > 7) return fail(functionName, "Invalid input: employeeId cannot exceed 7 characters.");
    if (Name.length > 20) return fail(functionName, "Invalid input: Name cannot exceed 20 characters.");
    if (Surname.length > 50) return fail(functionName, "Invalid input: Surname cannot exceed 50 characters.");
    if (FullName.length > 70) return fail(functionName, "Invalid input: FullName cannot exceed 70 characters.");
    if (username !== null && username.length > 50) return fail(functionName, "Invalid input: username cannot exceed 50 characters.");

    try {
        categoryId = normalizeInteger(categoryId, "categoryId");
    } catch (err) {
        return catchFail(functionName, `Failed to normalize categoryId. ${err?.message ?? "Unknown error"}`);
    }

    // build and return the query params
    const queryParams = {sql: queries.insertEmployeeQuery,
        params: [employeeId, Name, Surname, FullName, categoryId, username]
    };
    return {
        ok: true,
        data: queryParams
    };
}; 


/**
 * Build query params to insert a new row into the employeeCategories table.
 *
 * @param {String} categoryName employeeCategories.categoryName value to insert; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [categoryName].
 */
export function insertEmployeeCategoryQueryParams(categoryName) {
    const functionName = `insertEmployeeCategoryQueryParams`;

    if (!isNonEmptyString(categoryName)) {
        return fail(functionName, "Invalid input: categoryName must be a non-empty string.");
    }

    categoryName = categoryName.trim();

    const queryParams = {
        sql: queries.insertEmployeeCategoryQuery,
        params: [categoryName]
    };
    if (!isValidQueryParams(queryParams)) {
        return fail(functionName, "queryParams generated do not match the SQL parameter placeholders.");
    }

    return {ok: true, data: queryParams};
};


/**
 * Build query params to insert a new row into the skillGroups table.
 *
 * The database schema generates skillGroups.skillGroupId automatically and requires skillGroup to
 * be a unique, non-null VARCHAR(150).
 *
 * @param {String} skillGroup skillGroups.skillGroup value to insert; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [skillGroup].
 */
export function insertSkillGroupQueryParams(skillGroup) {
    // define the functionName 
    const functionName = `insertSkillGroupQueryParams`; 

    // validate the skillGroup parameter
    if (!isNonEmptyString(skillGroup)) {
        return fail(functionName, "Invalid input: skillGroup must be a non-empty string.");
    }; 

    // trim the skillGroup for safety
    skillGroup = skillGroup.trim();

    // return the query and params
    return {
        ok: true,
        data: {
            sql: queries.insertSkillGroupQuery,
            params: [skillGroup]
        }
    };
};


/**
 * Build query params to insert a new row into the skills table.
 *
 * The database schema generates skills.skillId automatically, requires skillName to be non-null,
 * links skillGroupId to skillGroups.skillGroupId, and enforces uniqueness on
 * (skillName, skillGroupId).
 *
 * @param {String} skillName skills.skillName value to insert; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} skillGroupId existing skillGroups.skillGroupId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: String, params: [String, Number]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [skillName, skillGroupId].
 */
export function insertSkillQueryParams(skillName, skillGroupId) {
    // define the functionName 
    const functionName = `insertSkillQueryParams`;

    // validate the skillName and skillGroupId parameters 
    if (!isNonEmptyString(skillName)) {
        return fail(functionName, "Invalid input: skillName must be a non-empty string.");
    }
    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, "Invalid input: skillGroupId must be a numeric value or a string convertible to a number.");
    }
    try{
        // normalize the skillGroupId
        skillGroupId = normalizeInteger(skillGroupId, "skillGroupId");
    }catch(err){
        return catchFail(functionName, `Failed to normalize skillGroupId. ${err?.message ?? "Unknown error"}`);
    }; 
    // trim the skillName for safety
    skillName = skillName.trim();

    // return the query and params
    return {
        ok: true,
        data: {
            sql: queries.insertSkillQuery,
            params: [skillName, skillGroupId]
        }
    };
};


/**
 * Build query params to insert a new row into the positions table.
 *
 * The database schema generates positions.positionId automatically, requires positionName to be non-null,
 * links departmentId to departments.departmentId, and enforces uniqueness on
 * (positionName, departmentId).
 *
 * @param {String} positionName positions.positionName value to insert; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} departmentId existing departments.departmentId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: String, params: [String, Number]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [positionName, departmentId].
 */
export function insertPositionQueryParams(positionName, departmentId) {
    // define the functionName 
    const functionName = `insertPositionQueryParams`;

    // validate the positionName and departmentId parameters 
    if (!isNonEmptyString(positionName)) {
        return fail(functionName, "Invalid input: positionName must be a non-empty string.");
    }
    if (!isNumericLike(departmentId)) {
        return fail(functionName, "Invalid input: departmentId must be a numeric value or a string convertible to a number.");
    }
    try{
        // normalize the departmentId
        departmentId = normalizeInteger(departmentId, "departmentId");
    }catch(err){
        return catchFail(functionName, `Failed to normalize departmentId. ${err?.message ?? "Unknown error"}`);
    }; 
    // trim the positionName for safety
    positionName = positionName.trim();

    // return the query and params
    return {
        ok: true,
        data: {
            sql: queries.insertPositionQuery,
            params: [positionName, departmentId]
        }
    };
};



/**
 * Function to generate the queryParams for the insertion of a new row into the employee_positions table.
 * @param {String | Number} employeeId existing employees.employeeId value. Numeric values are converted to strings.
 * @param {String | Number} positionId existing positions.positionId value. Numeric strings are converted to integers.
 * @param {String} specifications optional specifications for the employee's position. Defaults to a single space if not provided or empty.
 * @returns {{ok: true, data: {sql: String, params: [String, Number, String]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [employeeId, positionId, specifications].
 */
export function insertEmployeePositionQueryParams(employeeId, positionId, specifications) {
    // define the functionName 
    const functionName = `insertEmployeePositionQueryParams`;

    // validate the employeeId, positionId, and specifications parameters
    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) {
        return fail(functionName, "Invalid input: employeeId must be a non-empty string or numeric value.");
    }
    if (!isNumericLike(positionId)) {
        return fail(functionName, "Invalid input: positionId must be a numeric value or a string convertible to a number.");
    }
    if (specifications !== undefined && specifications !== null && typeof specifications !== "string") {
        return fail(functionName, "Invalid input: specifications must be a string when provided.");
    }

    try{
        employeeId = normalizeIdentifierString(employeeId, "employeeId");
        positionId = normalizeInteger(positionId, "positionId");
        specifications = isNonEmptyString(specifications) ? specifications.trim() : " ";

    }catch(err){
        return catchFail(functionName, `Failed to normalize input parameters. ${err?.message ?? "Unknown error"}`);
    };

    const queryParams = {
        sql: queries.insertEmployeePositionQuery,
        params: [employeeId, positionId, specifications]
    };
    if (!isValidQueryParams(queryParams)) {
        return fail(functionName, "queryParams generated do not match the SQL parameter placeholders.");
    }

    return {ok: true, data: queryParams};

};




/**
 * Build query params to insert a new score history row into the scores table.
 *
 * The database schema generates scores.scoreId automatically, defaults evaluationDate to the
 * current timestamp, enforces score values in the range 0-4, and links employeeId, skillId, and
 * evaluatedBy to their referenced rows. This wrapper requires evaluatedBy even though the schema
 * allows scores.evaluatedBy to be NULL.
 *
 * @param {String | Number} employeeId employees.employeeId value for the evaluated employee; values are trimmed and passed as strings.
 * @param {String | Number} skillId skills.skillId value for the evaluated skill; values are trimmed and passed as strings.
 * @param {Number | String} score scores.score value. Numeric strings are converted to numbers; the database CHECK constraint enforces 0, 1, 2, 3, or 4.
 * @param {String | Number} evaluatedBy employees.employeeId value for the evaluator; values are trimmed and passed as strings.
 * @param {String} [comments] optional scores.comments value. Blank, null, or undefined values are sent as NULL.
 * @returns {{ok: true, data: {sql: String, params: [String, String, Number, String, String | null]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [employeeId, skillId, score, evaluatedBy, comments].
 */
export function getInsertScoreQueryParams(employeeId, skillId, score, evaluatedBy, comments) {
    // define the functionName
    const functionName = `getInsertScoreQueryParams`;

    // validate the employeeId, skillId, score and evaluatedBy parameters
    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) {
        return fail(functionName, "Invalid input: employeeId must be a non-empty string or numeric value.");
    }
    if (!isNonEmptyString(skillId) && !isNumeric(skillId)) {
        return fail(functionName, "Invalid input: skillId must be a non-empty string or numeric value.");
    }
    if (!isNumericLike(score)) {
        return fail(functionName, "Invalid input: score must be a numeric value or a string convertible to a number.");
    }
    if (!isNonEmptyString(evaluatedBy) && !isNumeric(evaluatedBy)) {
        return fail(functionName, "Invalid input: evaluatedBy must be a non-empty string or numeric value.");
    }
    // comments are optional, default to null when not provided
    if (comments !== undefined && comments !== null && typeof comments !== "string") {
        return fail(functionName, "Invalid input: comments must be a string when provided.");
    }

    try{
        // normalize the identifiers and the score
        employeeId = normalizeIdentifierString(employeeId, "employeeId");
        skillId = normalizeIdentifierString(skillId, "skillId");
        evaluatedBy = normalizeIdentifierString(evaluatedBy, "evaluatedBy");
        score = isNumeric(score) ? score : Number(score);
    }catch(err){
        return catchFail(functionName, `Failed to normalize the score parameters. ${err?.message ?? "Unknown error"}`);
    };

    // trim the comments for safety, default to null when not provided
    comments = isNonEmptyString(comments) ? comments.trim() : null;

    // return the query and params
    return {
        ok: true,
        data: {
            sql: queries.insertScoreQuery,
            params: [employeeId, skillId, score, evaluatedBy, comments]
        }
    };
};


/**
 * Build query params to insert a current score pointer into the currentScores table.
 *
 * currentScores uses (employeeId, skillId) as its composite primary key, requires scoreId to be
 * unique, and references employees, skills, and scores. The referenced score row should describe
 * the same employee and skill pair.
 *
 * @param {String | Number} employeeId employees.employeeId value for the evaluated employee; values are trimmed and passed as strings.
 * @param {String | Number} skillId skills.skillId value for the evaluated skill; values are trimmed and passed as strings.
 * @param {String | Number} scoreId scores.scoreId value that should be treated as the current score; values are trimmed and passed as strings.
 * @returns {{ok: true, data: {sql: String, params: [String, String, String]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [employeeId, skillId, scoreId].
 */
export function insertCurrentScoreQueryParams(employeeId, skillId, scoreId) {
    // define the functionName
    const functionName = `insertCurrentScoreQueryParams`;

    // validate the employeeId, skillId and scoreId parameters
    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) {
        return fail(functionName, "Invalid input: employeeId must be a non-empty string or numeric value.");
    }
    if (!isNonEmptyString(skillId) && !isNumeric(skillId)) {
        return fail(functionName, "Invalid input: skillId must be a non-empty string or numeric value.");
    }
    if (!isNonEmptyString(scoreId) && !isNumeric(scoreId)) {
        return fail(functionName, "Invalid input: scoreId must be a non-empty string or numeric value.");
    }

    try{
        // normalize the identifiers
        employeeId = normalizeIdentifierString(employeeId, "employeeId");
        skillId = normalizeIdentifierString(skillId, "skillId");
        scoreId = normalizeIdentifierString(scoreId, "scoreId");
    }catch(err){
        return catchFail(functionName, `Failed to normalize the identifier parameters. ${err?.message ?? "Unknown error"}`);
    };

    // return the query and params
    return {
        ok: true,
        data: {
            sql: queries.insertCurrentScoreQuery,
            params: [employeeId, skillId, scoreId]
        }
    };
};


/**
 * Build query params to insert a department skill requirement into departmentSkills.
 *
 * departmentSkills uses (departmentId, skillId) as its composite primary key, references
 * departments and skills, and requires requiredPeople to be greater than or equal to 0.
 *
 * @param {String | Number} departmentId departments.departmentId value. Numeric strings are converted to integers.
 * @param {String | Number} skillId skills.skillId value. Numeric strings are converted to integers.
 * @param {String | Number} requiredPeople departmentSkills.requiredPeople value. Numeric strings are converted to integers; the database CHECK constraint enforces non-negative values.
 * @returns {{ok: true, data: {sql: String, params: [Number, Number, Number]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [departmentId, skillId, requiredPeople].
 */
export function insertDepartmentSkillQueryParams(departmentId, skillId, requiredPeople) {
    // define the functionName
    const functionName = `insertDepartmentSkillQueryParams`;

    // validate the departmentId, skillId and requiredPeople parameters
    if (!isNumericLike(departmentId)) {
        return fail(functionName, "Invalid input: departmentId must be a numeric value or a string convertible to a number.");
    }
    if (!isNumericLike(skillId)) {
        return fail(functionName, "Invalid input: skillId must be a numeric value or a string convertible to a number.");
    }
    if (!isNumericLike(requiredPeople)) {
        return fail(functionName, "Invalid input: requiredPeople must be a numeric value or a string convertible to a number.");
    }

    try{
        // normalize the identifiers and the requiredPeople count
        departmentId = normalizeInteger(departmentId, "departmentId");
        skillId = normalizeInteger(skillId, "skillId");
        requiredPeople = normalizeInteger(requiredPeople, "requiredPeople");
    }catch(err){
        return catchFail(functionName, `Failed to normalize the parameters. ${err?.message ?? "Unknown error"}`);
    };

    // return the query and params
    return {
        ok: true,
        data: {
            sql: queries.insertDepartmentSkillQuery,
            params: [departmentId, skillId, requiredPeople]
        }
    };
};


/**
 * Build query params to insert a new row into departments.
 *
 * The database schema generates departments.departmentId automatically, requires departmentName
 * and plantCode to be non-null, links plantCode to plants.plantCode, and enforces uniqueness on
 * (departmentName, plantCode).
 *
 * @param {String} departmentName departments.departmentName value to insert; it must be a non-empty string and is trimmed before use.
 * @param {String | Number} plantCode existing plants.plantCode value; strings are trimmed and numeric values are converted to strings.
 * @returns {{ok: true, data: {sql: String, params: [String, String]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [departmentName, plantCode].
 */
export function insertDepartmentQueryParams(departmentName, plantCode) {
    const functionName = `insertDepartmentQueryParams`;

    if (!isNonEmptyString(departmentName)) {
        return fail(functionName, "Invalid input: departmentName must be a non-empty string.");
    }
    if (!isNonEmptyString(plantCode) && !isNumeric(plantCode)) {
        return fail(functionName, "Invalid input: plantCode must be a non-empty string or numeric value.");
    }

    try{
        departmentName = departmentName.trim();
        plantCode = normalizeIdentifierString(plantCode, "plantCode");
    }catch(err){
        return catchFail(functionName, `Failed to normalize the department parameters. ${err?.message ?? "Unknown error"}`);
    };

    const queryParams = {
        sql: queries.insertDepartmentQuery,
        params: [departmentName, plantCode]
    };
    if (!isValidQueryParams(queryParams)) {
        return fail(functionName, "queryParams generated do not match the SQL parameter placeholders.");
    }

    return {ok: true, data: queryParams};
};


/**
 * Build query params to insert a new row into plants.
 *
 * plants.plantCode is the primary key, and the combination of plantName, country, and city
 * must be unique.
 *
 * @param {String | Number} plantCode plants.plantCode value to insert; strings are trimmed and numeric values are converted to strings.
 * @param {String} plantName plants.plantName value to insert; it must be a non-empty string and is trimmed before use.
 * @param {String} country plants.country value to insert; it must be a non-empty string and is trimmed before use.
 * @param {String} city plants.city value to insert; it must be a non-empty string and is trimmed before use.
 * @returns {{ok: true, data: {sql: String, params: [String, String, String, String]}} | {ok: false, error: {message: String}}} standard response with INSERT SQL and params ordered as [plantCode, plantName, country, city].
 */
export function insertPlantQueryParams(plantCode, plantName, country, city) {
    const functionName = `insertPlantQueryParams`;

    if (!isNonEmptyString(plantCode) && !isNumeric(plantCode)) {
        return fail(functionName, "Invalid input: plantCode must be a non-empty string or numeric value.");
    }
    if (!isNonEmptyString(plantName)) {
        return fail(functionName, "Invalid input: plantName must be a non-empty string.");
    }
    if (!isNonEmptyString(country)) {
        return fail(functionName, "Invalid input: country must be a non-empty string.");
    }
    if (!isNonEmptyString(city)) {
        return fail(functionName, "Invalid input: city must be a non-empty string.");
    }

    try{
        plantCode = normalizeIdentifierString(plantCode, "plantCode");
        plantName = plantName.trim();
        country = country.trim();
        city = city.trim();
    }catch(err){
        return catchFail(functionName, `Failed to normalize the plant parameters. ${err?.message ?? "Unknown error"}`);
    };

    const queryParams = {
        sql: queries.insertPlantQuery,
        params: [plantCode, plantName, country, city]
    };
    if (!isValidQueryParams(queryParams)) {
        return fail(functionName, "queryParams generated do not match the SQL parameter placeholders.");
    }

    return {ok: true, data: queryParams};
};


/**
 * Function to get the query parameters for inserting a hierarchy relationship in the 'hierarchy' table.
 * @param {String | Number} supervisorPositionId id of the supervisor position.
 * @param {String | Number} supervisedPositionId id of the supervised position.
 * @returns {ok: return, data: Object<{sql: String, params: Array}>} standard response for sync functions.
 */
export function insertHierarchyQueryParams(supervisorPositionId, supervisedPositionId){
    const functionName = `insertHierarchyQueryParams`;

    // validate the input parameters
    if (!isNonEmptyString(supervisorPositionId) && !isNumeric(supervisorPositionId)) {
        return fail(functionName, "Invalid input: supervisorPositionId must be a non-empty string or numeric value.");
    }
    if (!isNonEmptyString(supervisedPositionId) && !isNumeric(supervisedPositionId)) {
        return fail(functionName, "Invalid input: supervisedPositionId must be a non-empty string or numeric value.");
    }

    try{
        supervisorPositionId = isNumeric(supervisorPositionId)? supervisorPositionId : Number(supervisorPositionId);
        supervisedPositionId = isNumeric(supervisedPositionId)? supervisedPositionId : Number(supervisedPositionId);
    }catch(err){
        return catchFail(functionName, `Failed to normalize the hierarchy parameters. ${err?.message ?? "Unknown error"}`);
    };

    // generate the query parameters for inserting a hierarchy relationship
    const queryParams = {sql: queries.insertHierarchyQuery, params: [supervisorPositionId, supervisedPositionId]};

    if (!isValidQueryParams(queryParams)) {
        return fail(functionName, "queryParams generated do not match the SQL parameter placeholders.");
    }

    return {ok: true, data: queryParams};
};

