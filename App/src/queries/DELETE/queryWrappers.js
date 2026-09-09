import {
    isNonEmptyString,
    isObject,
    isNumeric,
    isValidQueryParams,
} from "../../functions/utilities/type_utilities.js";
import * as queries from "./queries.js";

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

const normalizeInteger = (value, fieldName) => {
    if (!isNumericLike(value)) throw new Error(`${fieldName} must be a numeric variable or a string convertible to a number.`);
    const numericValue = isNumeric(value) ? value : Number(value);
    if (!Number.isInteger(numericValue)) throw new Error(`${fieldName} must be an integer.`);
    return numericValue;
};



/**
 * Builld the queryParams to delete an employee by their ID.
 * employeePositions, scores, and currentScores reference employees with ON DELETE CASCADE;
 * evaluator references in scores use ON DELETE SET NULL. No dependent DELETE queries are needed.
 * @param {String | Number} employeeId employees.employeeId VARCHAR(7) value.
 * @returns {{ok: true, data: {sql: String, params: [String]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [employeeId].
 */
export function deleteEmployeeByIdQueryParams(employeeId) {
    const functionName = "deleteEmployeeByIdQueryParams";
    
    if (!isNonEmptyString(employeeId) && !isNumericLike(employeeId)) return fail(functionName, 'employeeId must be a numeric variable, a string convertible to a number, or a non-empty string.');

    try{
        if (!isNumericLike(employeeId)) employeeId = String(employeeId);
        employeeId = employeeId.trim(); 
        if (employeeId.length === 0) return fail(functionName, 'employeeId cannot be an empty string after trimming.');
        if (employeeId.length > 7) return fail(functionName, 'employeeId cannot exceed 7 characters.');
    }catch(err){
        return catchFail(functionName, err?.message);
    }; 

    const queryParams = {sql: queries.deleteEmployeeByIdQuery, params: [employeeId]};
    return {ok: true, data: queryParams};
}; 



/**
 * Build query params to delete one row from the skills table by primary key.
 *
 * The database schema defines skills.skillId as an INT AUTO_INCREMENT primary key. Because
 * scores, departmentSkills, positionRequirements, and currentScores reference skills, callers
 * should remove dependent rows first when deleting a skill directly.
 *
 * @param {String | Number} skillId skills.skillId value. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillId].
 */
export function deleteSkillByIdQueryParams(skillId) {
    const functionName = "deleteSkillByIdQueryParams";

    if (!isNumericLike(skillId)) {
        return fail(functionName, 'skillId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteSkillByIdQuery, params: [skillId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete score history rows associated with one skill.
 *
 * The database schema defines scores.skillId as a foreign key to skills.skillId. Deleting these
 * scores also removes related currentScores rows through the currentScores.scoreId ON DELETE
 * CASCADE relationship.
 *
 * @param {String | Number} skillId skills.skillId value used to match rows in scores. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillId].
 */
export function deleteScoresForSkillByIdQueryParams(skillId) {
    const functionName = "deleteScoresForSkillByIdQueryParams";

    if (!isNumericLike(skillId)) {
        return fail(functionName, 'skillId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteScoresForSkillByIdQuery, params: [skillId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete current score rows associated with one skill. 
 * 
 * @param {Number } skillId id of the skill that we want to delete current score rows for.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function deleteCurrentScoresBySkillIdQueryParams(skillId) {

    const functionName = "deleteCurrentScoresBySkillIdQueryParams";

    if (!isNumericLike(skillId)) {
        return fail(functionName, 'skillId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteCurrentScoresByScoreIdQuery, params: [skillId]};
    return {ok: true, data: queryParams};

}; 

/**
 * Build query params to delete position rows associated with one position. 
 * 
 * @param {Number } positionId id of the position that we want to delete position rows for.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function deletePositionsForPositionIdQueryParams(positionId) {

    const functionName = "deletePositionsForPositionIdQueryParams";

    if (!isNumericLike(positionId)) {
        return fail(functionName, 'positionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        positionId = isNumeric(positionId) ? positionId : Number(positionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deletePositionsForPositionIdQuery, params: [positionId]};
    return {ok: true, data: queryParams};

}; 


/**
 * Build query params to delete employee position rows associated with one position ID. 
 * 
 * @param {Number } positionId id of the position that we want to delete position rows for.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function deleteEmployeePositionsForPositionIdQueryParams(positionId) {

    const functionName = "deleteEmployeePositionsForPositionIdQueryParams";

    if (!isNumericLike(positionId)) {
        return fail(functionName, 'positionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        positionId = isNumeric(positionId) ? positionId : Number(positionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteEmployeePositionsForPositionIdQuery, params: [positionId]};
    return {ok: true, data: queryParams};

}; 


/**
 * Build query params to delete one employee-position assignment by its composite key.
 *
 * employeePositions uses (employeeId, positionId) as its composite primary key.
 *
 * @param {String | Number} employeeId employees.employeeId value. Numeric values are converted to strings.
 * @param {String | Number} positionId positions.positionId value. Numeric strings are converted to integers.
 * @returns {{ok: true, data: {sql: String, params: [String, Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [employeeId, positionId].
 */
export function deleteEmployeePositionsForEmployeeIdAndPositionIdQueryParams(employeeId, positionId) {
    const functionName = "deleteEmployeePositionsForEmployeeIdAndPositionIdQueryParams";

    if (!isNonEmptyString(employeeId) && !isNumeric(employeeId)) {
        return fail(functionName, "employeeId must be a non-empty string or numeric value.");
    }
    if (!isNumericLike(positionId)) {
        return fail(functionName, "positionId must be a numeric value or a string convertible to a number.");
    }

    try {
        employeeId = normalizeIdentifierString(employeeId, "employeeId");
        if (employeeId.length > 7) return fail(functionName, "employeeId cannot exceed 7 characters.");
        positionId = normalizeInteger(positionId, "positionId");
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {
        sql: queries.deleteEmployeePositionsForEmployeeIdAndPositionIdQuery,
        params: [employeeId, positionId]
    };
    if (!isValidQueryParams(queryParams)) {
        return fail(functionName, "queryParams generated do not match the SQL parameter placeholders.");
    }

    return {ok: true, data: queryParams};
}




/**
 * Build query params to delete position requirement rows associated with one skill.
 *
 * positionRequirements has a composite primary key (positionId, skillId) and references
 * skills.skillId with ON DELETE RESTRICT, so these rows must be removed before deleting the skill.
 *
 * @param {String | Number} skillId skills.skillId value used to match rows in positionRequirements. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillId].
 */
export function deletePositionRequirementsForSkillByIdQueryParams(skillId) {
    const functionName = "deletePositionRequirementsForSkillByIdQueryParams";

    if (!isNumericLike(skillId)) {
        return fail(functionName, 'skillId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deletePositionRequirementsForSkillByIdQuery, params: [skillId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete department skill requirement rows associated with one skill.
 *
 * departmentSkills has a composite primary key (departmentId, skillId), stores requiredPeople,
 * and references skills.skillId with ON DELETE RESTRICT.
 *
 * @param {String | Number} skillId skills.skillId value used to match rows in departmentSkills. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillId].
 */
export function deleteDepartmentSkillsForSkillByIdQueryParams(skillId) {
    const functionName = "deleteDepartmentSkillsForSkillByIdQueryParams";

    if (!isNumericLike(skillId)) {
        return fail(functionName, 'skillId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteDepartmentSkillsForSkillByIdQuery, params: [skillId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete one department-skill requirement row.
 *
 * departmentSkills uses (departmentId, skillId) as its composite primary key,
 * so both identifiers are required to remove a single department link without
 * affecting other departments that use the same skill.
 *
 * @param {String | Number} departmentId departments.departmentId value. Numeric strings are converted to numbers.
 * @param {String | Number} skillId skills.skillId value. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number, Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [departmentId, skillId].
 */
export function deleteDepartmentSkillByDepartmentAndSkillQueryParams(departmentId, skillId) {
    const functionName = "deleteDepartmentSkillByDepartmentAndSkillQueryParams";

    if (!isNumericLike(departmentId)) {
        return fail(functionName, "departmentId must be a numeric variable or a string convertible to a number.");
    }
    if (!isNumericLike(skillId)) {
        return fail(functionName, "skillId must be a numeric variable or a string convertible to a number.");
    }

    try {
        departmentId = isNumeric(departmentId) ? departmentId : Number(departmentId);
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {
        sql: queries.deleteDepartmentSkillByDepartmentAndSkillQuery,
        params: [departmentId, skillId]
    };

    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete score history rows for every skill in one skill group.
 *
 * The query resolves skills by skills.skillGroupId, then deletes matching rows from scores.
 * Related currentScores rows are removed by the currentScores.scoreId ON DELETE CASCADE foreign key.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value used to find child skills. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deleteScoresForSkillGroupByIdQueryParams(skillGroupId) {
    const functionName = "deleteScoresForSkillGroupByIdQueryParams";

    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteScoresForSkillGroupByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
};


/**
 * Build query params to delete score history rows for every skill in one skill group.
 *
 * The query resolves skills by skills.skillGroupId, then deletes matching rows from scores.
 * Related currentScores rows are removed by the currentScores.scoreId ON DELETE CASCADE foreign key.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value used to find child skills. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deletePositionRequirementsForPositionIdQueryParams(positionId) {
    const functionName = "deletePositionRequirementsForPositionIdQueryParams";

    if (!isNumericLike(positionId)) {
        return fail(functionName, 'positionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        positionId = isNumeric(positionId) ? positionId : Number(positionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deletePositionRequirementsForPositionIdQuery, params: [positionId]};
    return {ok: true, data: queryParams};
};



/**
 * Build query params to delete position requirements for every skill in one skill group.
 *
 * The query resolves skills by skills.skillGroupId, then deletes matching rows from
 * positionRequirements, whose skillId foreign key restricts skill deletion.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value used to find child skills. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deletePositionRequirementsForSkillGroupByIdQueryParams(skillGroupId) {
    const functionName = "deletePositionRequirementsForSkillGroupByIdQueryParams";

    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deletePositionRequirementsForSkillGroupByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete department skill requirement rows for every skill in one skill group.
 *
 * The query resolves skills by skills.skillGroupId, then deletes matching rows from
 * departmentSkills, whose skillId foreign key restricts skill deletion.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value used to find child skills. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deleteDepartmentSkillsForSkillGroupByIdQueryParams(skillGroupId) {
    const functionName = "deleteDepartmentSkillsForSkillGroupByIdQueryParams";

    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteDepartmentSkillsForSkillGroupByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete all skills that belong to one skill group.
 *
 * skills.skillGroupId references skillGroups.skillGroupId with ON DELETE RESTRICT. Callers should
 * delete dependent score, current score, department skill, and position requirement rows first.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value used to match rows in skills. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deleteSkillsForSkillGroupByIdQueryParams(skillGroupId) {
    const functionName = "deleteSkillsForSkillGroupByIdQueryParams";

    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteSkillsForSkillGroupByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete one row from the skillGroups table by primary key.
 *
 * This is an alias-style wrapper for deleting a skill group record. The schema prevents deleting
 * a skill group while skills still reference it, so callers should remove child skills and their
 * dependent rows first.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deleteSkillGroupRecordByIdQueryParams(skillGroupId) {
    const functionName = "deleteSkillGroupRecordByIdQueryParams";

    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteSkillGroupByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
}; 


/**
 * Build query params to delete one row from the skillGroups table by primary key.
 *
 * The database schema defines skillGroups.skillGroupId as an INT AUTO_INCREMENT primary key and
 * skills.skillGroupId as an ON DELETE RESTRICT foreign key, so this wrapper should be used after
 * deleting or moving every skill in the target group.
 *
 * @param {String | Number} skillGroupId skillGroups.skillGroupId value. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [skillGroupId].
 */
export function deleteSkillGroupByIdQueryParams(skillGroupId) {
    const functionName = "deleteSkillGroupByIdQueryParams";

    if (!isNumericLike(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {sql: queries.deleteSkillGroupByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete a single hierarchy edge by its composite primary key.
 *
 * hierarchy uses (supervisorPositionId, supervisedPositionId) as its composite primary key,
 * so both identifiers are required to remove exactly one relationship without affecting siblings.
 *
 * @param {String | Number} supervisorPositionId positions.positionId value for the manager side of the relationship. Numeric strings are converted to numbers.
 * @param {String | Number} supervisedPositionId positions.positionId value for the subordinate side of the relationship. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number, Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [supervisorPositionId, supervisedPositionId].
 */
export function deleteHierarchyForSupervisorAndSupervisedPositionIdQueryParams(supervisorPositionId, supervisedPositionId) {
    const functionName = "deleteHierarchyForSupervisorAndSupervisedPositionIdQueryParams";

    if (!isNumericLike(supervisorPositionId)) {
        return fail(functionName, 'supervisorPositionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }
    if (!isNumericLike(supervisedPositionId)) {
        return fail(functionName, 'supervisedPositionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        supervisorPositionId = isNumeric(supervisorPositionId) ? supervisorPositionId : Number(supervisorPositionId);
        supervisedPositionId = isNumeric(supervisedPositionId) ? supervisedPositionId : Number(supervisedPositionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {
        sql: queries.deleteHierarchyForSupervisorAndSupervisedPositionIdQuery,
        params: [supervisorPositionId, supervisedPositionId]
    };

    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete all hierarchy edges where either side matches the supplied position ID.
 *
 * This is the OR variant for deleting all relationships involving a specific position, regardless of
 * whether it appears as the supervisor or the supervised member.
 *
 * @param {String | Number} positionId positions.positionId value to match on the supervisor side. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number, Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [supervisorPositionId, supervisedPositionId].
 */
export function deleteHierarchyForSupervisorOrSupervisedPositionIdQueryParams(positionId) {
    const functionName = "deleteHierarchyForSupervisorOrSupervisedPositionIdQueryParams";

    if (!isNumericLike(positionId)) {
        return fail(functionName, 'positionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        positionId = isNumeric(positionId) ? positionId : Number(positionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {
        sql: queries.deleteHierarchyForSupervisorOrSupervisedPositionIdQuery,
        params: [positionId, positionId]
    };

    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete every hierarchy edge where the supplied position is the supervised member.
 *
 * @param {String | Number} supervisedPositionId positions.positionId value to match in the supervisedPositionId column. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [supervisedPositionId].
 */
export function deleteHierarchyForSupervisedPositionIdQueryParams(supervisedPositionId) {
    const functionName = "deleteHierarchyForSupervisedPositionIdQueryParams";

    if (!isNumericLike(supervisedPositionId)) {
        return fail(functionName, 'supervisedPositionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        supervisedPositionId = isNumeric(supervisedPositionId) ? supervisedPositionId : Number(supervisedPositionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {
        sql: queries.deleteHierarchyForSupervisedPositionIdQuery,
        params: [supervisedPositionId]
    };

    return {ok: true, data: queryParams};
}


/**
 * Build query params to delete every hierarchy edge where the supplied position is the supervisor.
 *
 * @param {String | Number} supervisorPositionId positions.positionId value to match in the supervisorPositionId column. Numeric strings are converted to numbers.
 * @returns {{ok: true, data: {sql: String, params: [Number]}} | {ok: false, error: {message: String}}} standard response with DELETE SQL and params ordered as [supervisorPositionId].
 */
export function deleteHierarchyForSupervisorPositionIdQueryParams(supervisorPositionId) {
    const functionName = "deleteHierarchyForSupervisorPositionIdQueryParams";

    if (!isNumericLike(supervisorPositionId)) {
        return fail(functionName, 'supervisorPositionId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    }

    try {
        supervisorPositionId = isNumeric(supervisorPositionId) ? supervisorPositionId : Number(supervisorPositionId);
    } catch (err) {
        return catchFail(functionName, err?.message);
    }

    const queryParams = {
        sql: queries.deleteHierarchyForSupervisorPositionIdQuery,
        params: [supervisorPositionId]
    };

    return {ok: true, data: queryParams};
}
