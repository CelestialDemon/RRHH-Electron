import { isNonEmptyString, isObject, isNumeric } from "../../functions/utilities/type_utilities.js";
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


/**
 * Function to delete a skill by its id. It returns the query and the params to be used in the database operation.
 * @param {String | Number} skillId id of the skill to be deleted. 
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete all scores associated with a skill id.
 * @param {String | Number} skillId id of the skill whose scores should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete all position requirements associated with a skill id.
 * @param {String | Number} skillId id of the skill whose position requirements should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete all department-skill relations associated with a skill id.
 * @param {String | Number} skillId id of the skill whose department-skill relations should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete all scores associated with all skills in a skill group.
 * @param {String | Number} skillGroupId id of the skill group whose related scores should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
}


/**
 * Function to delete all position requirements associated with all skills in a skill group.
 * @param {String | Number} skillGroupId id of the skill group whose related position requirements should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete all department-skill links associated with all skills in a skill group.
 * @param {String | Number} skillGroupId id of the skill group whose related department-skill links should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete all skills associated with a skill group id.
 * @param {String | Number} skillGroupId id of the skill group whose skills should be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
 * Function to delete a skill group by its id using the alias query constant.
 * @param {String | Number} skillGroupId id of the skill group to be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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

    const queryParams = {sql: queries.deleteSkillGroupRecordByIdQuery, params: [skillGroupId]};
    return {ok: true, data: queryParams};
}; 


/**
 * Function to delete a skillGroup by its id.
 * @param {String | Number} skillGroupId id of the skill group to be deleted.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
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
