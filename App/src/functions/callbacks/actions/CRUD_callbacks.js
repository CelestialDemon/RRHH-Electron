/** 
 * 
 * Module that contains query wrapper grouping functions for inserting data into the database. 
 * 
 */

import {isObject, isNumeric, isString, isNonEmptyString, isBoolean } from "../../utilities/type_utilities.js";
import * as deleteQueries from "../../../queries/DELETE/queryWrappers.js";
import * as insertQueries from "../../../queries/INSERT/queryWrappers.js";
import * as updateQueries from "../../../queries/UPDATE/queryWrapper.js";
import * as selectQueries from "../../../queries/SELECT/queryWrappers.js";

// helper for the fail
const fail = (functionName, msg) => ({
    ok: false,
    error: { message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}` }
});

// helper for the catch block of the try-catch statements.
const catchFail = (functionName, msg) => ({
    ok: false,
    error: { message: `Error caught in [${functionName}]: ${msg ?? 'Unknown error'}` }
});


/**
 * Function to delete a skill by its id. It returns the query and the params to be used in the database operation.
 * @param {String | Number} skillId id of the skill to be deleted.
 * @param {Boolean} commit whether to commit the transaction immediately.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
 */
export async function deleteSkillQueryParams(skillId, commit = false){
    // define the name of the function for error handling
    const functionName = "deleteSkillQueryParams";

    // validate the input parameter
    if (!isNumeric(skillId) && !isNonEmptyString(skillId)) {
        return fail(functionName, 'skillId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    };

    if (!isBoolean(commit)) {
        return fail(functionName, 'commit must be a boolean value.');
    }; 

    // validate the skillId parameter and convert it to a number if it's a string
    try {
        skillId = isNumeric(skillId) ? skillId : Number(skillId);
        commit = isBoolean(commit) ? commit : false;
    } catch (err) { 
        return catchFail(functionName, err?.message);
    };

    // define the operation batch (batch of queryParams to perform the delete operation); 
    const operationBatch = []; 

    // generate the batch for the operations (queryParams)
    try{
        operationBatch.push(deleteQueries.deleteCurrentScoresBySkillIdQueryParams(skillId));
        operationBatch.push(deleteQueries.deleteScoresForSkillByIdQueryParams(skillId));
        operationBatch.push(deleteQueries.deletePositionRequirementsForSkillByIdQueryParams(skillId));
        operationBatch.push(deleteQueries.deleteDepartmentSkillsForSkillByIdQueryParams(skillId));
        operationBatch.push(deleteQueries.deleteSkillByIdQueryParams(skillId));
    }catch(err){
        return catchFail(functionName, err?.message);
    };

    // if commitable, execute the batch of operations in a transaction (commit or rollback) 
    if (commit) {
        try {
            // execute the batch of operations in a transaction (commit or rollback)
            const transactionResult = await window.api.dbExecuteBatch(operationBatch);
            return { ok: true, result: operationBatch };

        }catch(err){
            return catchFail(functionName, err?.message);
        };
    };

    // return the operation batch (queryParams) to be executed in a transaction (commit or rollback)
    return { ok: true, result: operationBatch };
}; 


/**
 * Function to delete a skill group by its id. It returns the query and the params to be used in the database operation.
 * @param {String | Number} skillGroupId id of the skill group to be deleted.
 * @param {Boolean} commit whether to commit the transaction immediately.
 * @returns {{ok: true, data: {sql: String, params: [String | Number]}} | {ok: false, error: {message: String}}} standard response with {sql, params} as payload.
 */
export async function deleteSkillGroupQueryParams(skillGroupId, commit = false){
    // define the name of the function for error handling
    const functionName = "deleteSkillGroupQueryParams";

    // validate the input parameter
    if (!isNumeric(skillGroupId) && !isNonEmptyString(skillGroupId)) {
        return fail(functionName, 'skillGroupId must be a numeric variable, a string convertible to a number, or a non-empty string.');
    };

    if (!isBoolean(commit)) {
        return fail(functionName, 'commit must be a boolean value.');
    }; 

    // validate the skillGroupId parameter and convert it to a number if it's a string
    try {
        skillGroupId = isNumeric(skillGroupId) ? skillGroupId : Number(skillGroupId);
        commit = isBoolean(commit) ? commit : false;
    } catch (err) { 
        return catchFail(functionName, err?.message);
    };

    // define the operation batch (batch of queryParams to perform the delete operation); 
    const operationBatch = []; 

    // generate the batch for the operations (queryParams)
    try{
        operationBatch.push(deleteQueries.deleteScoresForSkillGroupByIdQueryParams(skillGroupId));
        operationBatch.push(deleteQueries.deletePositionRequirementsForSkillGroupByIdQueryParams(skillGroupId));
        operationBatch.push(deleteQueries.deleteDepartmentSkillsForSkillGroupByIdQueryParams(skillGroupId));
        operationBatch.push(deleteQueries.deleteSkillsForSkillGroupByIdQueryParams(skillGroupId));
        operationBatch.push(deleteQueries.deleteSkillGroupByIdQueryParams(skillGroupId));
    }catch(err){
        return catchFail(functionName, err?.message);
    };
    // if commitable, execute the batch of operations in a transaction (commit or rollback) 
    if (commit) {
        try {
            // execute the batch of operations in a transaction (commit or rollback)
            const transactionResult = await window.api.dbExecuteBatch(operationBatch);
            return { ok: true, result: operationBatch };

        }catch(err){
            return catchFail(functionName, err?.message);
        };
    };

    // return the operation batch (queryParams) to be executed in a transaction (commit or rollback)
    return { ok: true, result: operationBatch };
};
    



/**
 * Function to delete a position by it's id. It returns the corresponding queryParams array. 
 * @param {Number | String} positionId must be a numeric convertible value or a non-empty string (convertible to a number if it's a string).
 * @param {Boolean} commit boolean parameter to wether we should commit or not.
 * 
 * @returns {{ok: true, result: Array<{sql: String, params: Array<any>}>} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export async function deletePositionsQueryParams(positionId, commit = false){
    const functionName = "deletePositionsQueryParams";

    // validate the variable
    if (!isNonEmptyString(positionId) && !isNumeric(positionId)) return fail(functionName, "Invalid positionId parameter, must be numeric-convertible");

    try{
        positionId = isNumeric(positionId) ? positionId : Number(positionId);
        if (!Number.isInteger(positionId) || positionId <= 0) return fail(functionName, "positionId must be a positive integer.");
        commit = isBoolean(commit) ? commit : false;        // guard the default parameter also.
    }catch(err){
        return catchFail(functionName, err?.message);
    };

    const queryParamsArray = [];

    try{
        const deletePositionRequirmentsQueryParams = deleteQueries.deletePositionRequirementsForPositionIdQueryParams(positionId);
        const deleteEmployeePositionsQueryParams = deleteQueries.deleteEmployeePositionsForPositionIdQueryParams(positionId);
        const deletePositionsQueryParams = deleteQueries.deletePositionsForPositionIdQueryParams(positionId);
        const deleteHierarchyQueryParams = deleteQueries.deleteHierarchyForSupervisorOrSupervisedPositionIdQueryParams(positionId);

        queryParamsArray.push(deletePositionRequirmentsQueryParams);
        queryParamsArray.push(deleteEmployeePositionsQueryParams);
        queryParamsArray.push(deletePositionsQueryParams);
        queryParamsArray.push(deleteHierarchyQueryParams);
        
    }catch(err){
        return catchFail(functionName, err?.message?? 'Unknown error');
    };

        // if commitable, execute the batch of operations in a transaction (commit or rollback) 
    if (commit) {
        try {
            // execute the batch of operations in a transaction (commit or rollback)
            const transactionResult = await window.api.dbExecuteBatch(queryParamsArray);
            return { ok: true, result: queryParamsArray };

        }catch(err){
            return catchFail(functionName, err?.message);
        };
    };

    // return the operation batch (queryParams) to be executed in a transaction (commit or rollback)
    return { ok: true, result: queryParamsArray };



}
