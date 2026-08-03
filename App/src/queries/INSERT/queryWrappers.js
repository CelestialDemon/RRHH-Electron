/**
 * Module that contains most of the INSERT INTO queries that are going to be used in the application.
 * Module contains query wrapper functions that build and return {sql, params} payloads.
 *
 * Functions in the module:
 * - 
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
 * Inserts a new skill group into the database inside the skillGroups table.
 * 
 * @param {String} skillGroup name of the skill group to insert
 * @returns {{ok: true, data: {sql: String, params: any[]}} || {ok: false, error: {message: String}}} standard response object containing the query and parameters for inserting a skill group.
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
 * Insert a new skill into the database inside the skills table.
 * 
 * @param {String} skillName name of the skill that we are going to insert  
 * @param {String | Number} skillGroupId id of the skill group to which the skill belongs.
 * @returns {{ok: true, data: {sql: String, params: any[]}}} standard format for the response to return some query parameters.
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