// module with specific operations applying the operation buffer of tablesStates (tablesStates.op).

import { allOperationTypes, allMutableOperationTypes } from "../operations/generation/all_operation_types.js";
import { getViewsFromTableData } from "./table_data_utilities.js";
import { filterOperationBuffer, unwrapSync } from "../utils.js";
import { isObject, isBoolean, isNumeric, isNonEmptyString } from "./type_utilities.js";
import { getBaseTablesFromSet } from "./table_data_utilities.js";


// helper function to create a groupId for the operations that need to be grouped. It will try to use the crypto.randomUUID() if available, otherwise it will fallback to a combination of timestamp and random number. The function will return an empty string if the generated groupId is not a non-empty string.
export function createOperationGroupId() {
    const randomUuid = globalThis.crypto?.randomUUID?.();
    const groupId = isNonEmptyString(randomUuid) ? randomUuid : `${Date.now()}-${Math.random()}`;
    return isNonEmptyString(groupId) ? groupId.trim() : "";
}

/**
 * Function to get the mutable and commitable operations from the operation buffer.
 * Missing `commitable` is treated as true, matching the mutable operation factories.
 * 
 * @param {Array} operationBuffer buffer of operations to filter and get the commitable ones. 
 * @returns {{ok: true, data: Array} | {ok: false, error: {message: String}}} array of commitable operations or error object.
 */
export function getCommitableOperations(operationBuffer) {
    // wrap it in a try-catch block
    try{
        // get it using the filterOperationBuffer function.
        const mutableOps = unwrapSync(filterOperationBuffer(operationBuffer, allMutableOperationTypes, 'kind')); 
        // filter to get only the mutable ones that are not explicitly marked as non-commitable.
        const commitableOps = mutableOps.filter(op => (
            isObject(op) &&
            op.commitable !== false &&
            op.committable !== false
        ));
        // return the 
        return { ok: true, data: commitableOps };
        
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [getCommitableOperations]: ${err.message ?? 'Unknown error'}`
            }
        }
    }
}

/**
 * Function to get if in the operation contains the id on the following:
 * 1. op.tableId
 * 2. op.payload.sourceTableId
 * 3. op.payload.targetTableId
 * 
 * @param {object} op operation logged.
 * @param {string} tableId id of the table.
 * @returns {boolean} wether if the operation contains it or not.
 */
export function opContainsTableId(op, tableId) {
    if (!op || typeof op !== "object") return false;

    if (op.tableId === tableId) return true;

    const payload = op.payload;
    if (!payload || typeof payload !== "object") return false;

    return (
        payload.sourceTableId === tableId ||
        payload.targetTableId === tableId
    );
};


/**
 * Function to get all the ids contained in the operation and check if any of them is contained in the idSet. 
 * Function has to check in the fields tableId, payload.sourceTableId and payload.targetTableId.
 * 
 * @param {object} op operation logged.
 * @param {Set<string>} idSet set with all the ids we want to check if the operation contains any of them.
 * @return {boolean} whether if the operation contains any of the ids in the idSet or not.
 */
export function opContainedInSet(op, idSet) {
    // check the input args
    if (!op || typeof op !== "object") return false;
    if (!idSet || !(idSet instanceof Set)) return false;
    
    if (idSet.has(op.tableId)) return true;

    const payload = op.payload;
    if (!payload || typeof payload !== "object") return false;

    return (
        idSet.has(payload.sourceTableId) ||
        idSet.has(payload.targetTableId)
    );  
}



/**
 * Function to get the ids from the operation. 
 * Function modifies the outSet parameter in-place.
 * @param {object} op operation. 
 * @param {set} outSet set that contains the ids that we've suppressed. 
 * @returns 
 */
export function collectTableIdsFromOp(op, outSet) {
    // check for the presence of the args.
    if (!op || op instanceof Set) return;

    // check type of tableId and length before adding it to the set.
    if (typeof op.tableId === "string" && op.tableId.trim().length > 0) {
        outSet.add(op.tableId);
    }

    // get the payload
    const payload = op.payload;
    if (!payload || typeof payload !== "object") return;

    // check for the type and length of sourceTableId and targetTableId before adding them to the set.
    if (typeof payload.sourceTableId === "string" && payload.sourceTableId.trim().length > 0) {
        outSet.add(payload.sourceTableId);
    }

    if (typeof payload.targetTableId === "string" && payload.targetTableId.trim().length > 0) {
        outSet.add(payload.targetTableId);
    }
};


/**
 * Function to get the baseTableIds from a set of operations.
 * @param {Array | Set} ops operations to get the tableIds from. (can be an array or a set).  
 * @param {object} tableData object that contains the bases and the views.
 * @returns {{ok: boolean, data: Set} || {ok: boolean, error: {message: String}}} standard sync function.
 */
export function collectBaseTableIdsFromOps(ops, tableData){

    // declare a variable to get all the affected table ids.
    const allAffectedTableIds = new Set();
    
    // get the affected tableIds per operation. 
    // collectTableIdsFromOp will mutate the 'allAffectedTableIds' in-place.
    for (const op of ops){
        collectTableIdsFromOp(op, allAffectedTableIds);
    }; 

    // get the base tableIds from allAffectedTableIds.
    let allAffectedBaseTableIds;
    try{
        allAffectedBaseTableIds = unwrapSync(getBaseTablesFromSet(allAffectedTableIds, tableData));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [handleFilterStylesOperation] while collecting affected base table ids: ${err?.message ?? 'Unknown error.'}`
            }
        }
    }; 

    return {ok: true, data: allAffectedBaseTableIds};
}


/**
 * Function to purge the operations via 'tableId' field.
 * options will configure how the callback works:
 * 'has' parameter determines wether we want to purge the operations that 'have' (has=true) or 'not have' (has=false) the tableId in any of the fields (tableId, payload.sourceTableId or payload.targetTableId).
 * 'keepLoadOps' parameter determines if we want to keep the load-table operations or not, default to true.
 * 
 * Function should check for all operations in tablesStates.op that may have tableId or any of it's views an filter their groupId. 
 * Important -> Operations are logged in group and have to be kept atomic, so 'groupId' is the field we have to finally make the purge for.
 * Function should either select the operations of only these groups or the inverse, as a function of 'has' parameter.
 * 
 * Function to make the mutation in-place.
 * 
 * @param {object} tablesStates object that carries the states of the tables and instant values.
 * @param {string} tableId id of the table in the DOM.
 * @param {object} tableData object that contains the bases and the views.
 * @param {object} cfg object to select the way we want the helper to behave.
 * @param {boolean} cfg.keepLoadOps parameter to determine if we want to keep the load-table operations or not, default to true.
 * @param {boolean} cfg.has parameter to determine if we want to purge the operations that 'have' (has=true) or 'not have' (has=false) the tableId in any of the fields (tableId, payload.sourceTableId or payload.targetTableId), default to true.
 * @returns {{ok: boolean, data: <Set>} || {ok: boolean, error: {message: String}}} if all ok, should return all the ids affected by the suppression of the operation.
 */
export function purgeOpsByTableId(tablesStates, tableId, tableData, options = {has: true, keepLoadOps: true}){

    // guard the has and keepLoadOps options.
    options = isObject(options) ? options : {};
    // guard the args parameters.
    const has = (typeof options.has === "boolean") ? options.has : true;
    const keepLoadOps = (typeof options.keepLoadOps === "boolean") ? options.keepLoadOps : true;

    // we start with tableId (is always affected and we will add other tableIds or views depending on what we find on tablesStates.op and tableData).
    let affectedTableIds = new Set([tableId]);

    // get the views of the base as well
    let viewsBaseTable;
    try{

        // get the views and assign them to the variable
        viewsBaseTable = unwrapSync(getViewsFromTableData(tableId, tableData));

        // check viewsBaseTable
        if (!(viewsBaseTable instanceof Set)){
            return {
                ok: false, 
                error: {
                    message: `Error in [purgeOpsByTableId]: viewsBaseTable must be a Set variable.`
                }
            };
        };

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [purgeOpsByTableId]: ${err?.message?? 'Error getting the ids of the table views from the bases.'}`
            }
        };
    }; 

    // add each viewId to affectedTableIds
    for (const id of viewsBaseTable) affectedTableIds.add(id);

    // variable to get the groupIds of the operations that we have to purge. 
    const targetGroupIds = new Set();
    
    // get the groups.
    for (const op of tablesStates.op) {
        const canTriggerTargeting = !(keepLoadOps && op.kind === "load-table");
        if (canTriggerTargeting && opContainedInSet(op, affectedTableIds)) {
            targetGroupIds.add(op.groupId);
        }
    }

    // filter ops using ANY affected id
    tablesStates.op = tablesStates.op.filter((op) => {
        // If we want to keep load ops, always keep them
        if (keepLoadOps && op.kind === "load-table") return true;

        const matches = targetGroupIds.has(op.groupId);
        const remove = has ? matches : !matches;

        if (remove) collectTableIdsFromOp(op, affectedTableIds);

        return !remove;
    });


    // return ok and the data.
    return { ok: true, data: affectedTableIds };
}; 


/**
 * Function to filter the operations via 'groupId' field.
 * Function to make the mutation over tablesStates in-place.
 * 
 * Function returns the tables that are affected by the purge of the operations, so that can reRender them.
 * 
 * 'has' parameter allows to get the operations that 'have' (has=true) or 'not have' (has=false) the groupId.
 * 
 * @param {object} tablesStates object that carries the states of the tables and instant values.
 * @param {string} groupId id of the group of operations that we want to filter.
 * @param {object} options object to select the way we want the helper to behave.
 * @param {boolean} options.has parameter to determine if we want to purge the operations that 'have' (has=true) or 'not have' (has=false) the groupId, default to true.
 * @param {boolean} options.keepLoadOps parameter to determine if we want to keep the load-table operations or not, default to true.
 * 
 * @returns {{ok: true, data: Set} || {ok: false, error: {message: String}}} standard sync function with the data of the affected tableIds if all ok, or an error object if something went wrong.
 * 
 */
export function purgeOpsByGroupId(tablesStates, groupId, options = {has: true, keepLoadOps: true}){
    // helper for the fail
    const functionName = "purgeOpsByGroupId";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error.'}`}});
    // guard options
    options = isObject(options) ? options : {};
    // guard args
    const has = (typeof options.has === "boolean") ? options.has : true;
    const keepLoadOps = (typeof options.keepLoadOps === "boolean") ? options.keepLoadOps : true;

    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid Object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be a valid Array.`);

    if (!isNonEmptyString(groupId)) return fail(`groupId must be a non-empty string.`);
    groupId = groupId.trim();

    // create the affected tables of the purge operation.
    const affectedTableIds = new Set();

    // mutate operations in-place using has/keepLoadOps semantics.
    tablesStates.op = tablesStates.op.filter((op) => {
        // If we want to keep load ops, always keep them
        if (keepLoadOps && op.kind === "load-table") return true;

        const matches = op.groupId === groupId;
        const remove = has ? matches : !matches;

        if (remove) collectTableIdsFromOp(op, affectedTableIds);

        return !remove;
    });

    return {ok: true, data: affectedTableIds};
}; 


/**
 * Function to filter the operations via 'containerId' field.
 * 'has' parameter allows to get the operations that 'have' (has=true) or 'not have' (has=false). 
 * function to make the mutation over tablesStates in-place.
 * 
 * @param {object} tablesStates object that carries the states of the tables and instant values.
 * @param {string} containerId id of the container in the DOM.
 * @param {boolean} has 
 * @returns 
 */
export function purgeOpsByContainerId(tablesStates, containerId, options = {has: true, keepLoadOps: true}){

    // guard options 
    options = isObject(options) ? options : {};
    // guard args
    const has = (typeof options.has === "boolean") ? options.has : true;
    const keepLoadOps = (typeof options.keepLoadOps === "boolean") ? options.keepLoadOps : true;

    // create the affected tables of the purge operation.
    const affectedTableIds = new Set();

    // make the filtering 
    tablesStates.op = tablesStates.op.filter(op => {
    // If we want to keep load ops, always keep them
        if (keepLoadOps && op.kind === "load-table") return true;

        const matches = op.containerId === containerId;
        const remove = has ? matches : !matches;

        if (remove) collectTableIdsFromOp(op, affectedTableIds);

        return !remove;

    });

    // return
    return { ok: true, data: affectedTableIds };
};



/**
 * Function to filter operations by kind.
 * Function mutated the tablesStates variable on-site. 
 * 
 * @param {object} tablesStates object that carries the state of the table and the possible logged operations.
 * @param {string} kind type of operation that we want to filter.
 * @param {boolean} has wheter if we want to register to have the operation or not.
 */
export function purgeOpsByKind(tablesStates, kind, options = {has: true} ){
    
    // guard options 
    options =  isObject(options) ? options : {};
    // guard args
    const has = (typeof options.has === "boolean") ? options.has : true;

    // guard the has 
    const shouldPurgeMatching = (typeof options.has === "boolean") ? options.has : true;

    // check kind
    if (!kind || typeof kind !== 'string'){
        return {
            ok: false, 
            error: {
                message: `Error in [filterOpsByKind]: "kind" must be a string type variable.`
            }
        }
    }
    // safe trim
    kind = kind.trim();
    
    // check the length
    if (kind.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [filterOpsByKind]: "kind" must be a non-empty string.`
            }
        }
    };
    
    // check if kind is a valid operation type (variable imported from operations...)
    if (!allOperationTypes.has(kind)){
        return {
            ok: false, 
            error: {
                message: `Error in [filterOpsByKind]: ${kind} is not a valid operation.`
            }
        }
    }

    // mutate the tables operations
    tablesStates.op = tablesStates.op.filter(
        x => shouldPurgeMatching ? x.kind !== kind : x.kind === kind
    );

    // return ok if it is all good
    return {ok: true}
};


/**
 * Purges operations from `tablesStates.op` by matching both `kind` and `elementId`.
 *
 * This helper is intended for UI-related operations that are attached to a specific
 * DOM element. By default it removes the matching operations. If `options.has === false`,
 * it keeps only the matching operations and removes the rest.
 *
 * @param {Object} tablesStates Object that contains the operation buffer in `tablesStates.op`.
 * @param {string} kind Operation kind to match.
 * @param {string} elementId Element id to match against `op.elementId`.
 * @param {Object} [options={has: true}] Optional configuration object.
 * @param {boolean} [options.has=true] When `true`, remove matching operations. When `false`, keep only matching operations.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} Standard sync response.
 */
export function purgeOpsByKindElementId(tablesStates, kind, elementId, options = {has: true}){
    // helper for the function
    const fail = (msg) => ({ok: false, error: {message: `Error in [purgeOpsByKindElementId]: ${msg?? 'Unknown error.'}`}});

    // guard options 
    options =  isObject(options) ? options : {};
    // guard args
    const has = (typeof options.has === "boolean") ? options.has : true; 
    // guard the has 
    const shouldPurgeMatching = (typeof options.has === "boolean") ? options.has : true;

    // check kind
    if (!isNonEmptyString(kind)) return fail(`"kind" must be a non-empty string.`);
    if (!isNonEmptyString(elementId)) return fail(`"elementId" must be a non-empty string.`);
    // safe trim
    kind = kind.trim();
    elementId = elementId.trim();

    // check if kind is a valid operation type (variable imported from operations...)
    if (!allOperationTypes.has(kind)) return fail(`${kind} is not a valid operation.`);

    // mutate the tables operations
    tablesStates.op = tablesStates.op.filter(x=> shouldPurgeMatching ? !(x.kind === kind && x.elementId === elementId) : (x.kind === kind && x.elementId === elementId));


    return {ok: true}
}




/**
 * Function to filter operations by kind.
 * Function to return the filtered operations by kind without mutating the tablesStates variable on-site. 
 * If tableId is undefined, it will only filter by kind and apply the has parameter.
 * 
 * @param {object} tablesStates object that carries the state of the table and the possible logged operations.
 * @param {string} kind type of operation that we want to filter.
 * @param {boolean} has wheter if we want to register to have the operation or not.
 */
export function getOpsByKindTableId(tablesStates, kind, tableId = undefined, has = true){
    // guard the has 
    const shouldGetMatching = (typeof has === 'boolean')? has : true;

    // check kind
    if (!kind || typeof kind !== 'string'){
        return {
            ok: false, 
            error: {
                message: `Error in [getOpsByKindTableId]: "kind" must be a string type variable.`
            }
        }
    }
    // safe trim
    kind = kind.trim();
    
    // check the length
    if (kind.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [getOpsByKindTableId]: "kind" must be a non-empty string.`
            }
        }
    };
    
    // check if kind is a valid operation type (variable imported from operations...)
    if (!allOperationTypes.has(kind)){
        return {
            ok: false, 
            error: {
                message: `Error in [getOpsByKindTableId]: ${kind} is not a valid operation.`
            }
        }
    }

    // guard tableId
    tableId = typeof tableId === 'string' ? tableId.trim() : undefined;

    // mutate the tables operations
    const filteredOperations = tablesStates.op.filter((x)=> (shouldGetMatching ? x.kind === kind : x.kind !== kind) && (tableId ? x.tableId === tableId : true)); 

    // return ok if it is all good
    return {ok: true, data: filteredOperations};
}; 


/**
 * Function to filter an operation array by the opId field.
 * 
 * @param {object} tablesStates object that carries the state of the table and the possible logged operations.
 * @param {Numeric} opId id of the operation to filter.
 * @param {boolean} has wheter if we want to register to have the operation or not.
 * @returns {{ok: true, data: Array} || {ok: false, error: {message: String}}} standard sync function with data.
 */
export function purgeOpsByOpId(tablesStates, opId, has = true){
    // helper function to return the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [purgeOpsByOpId]: ${msg?? 'Unknown error.'}`}});

    // guard the options
    has = typeof has === 'boolean'? has : true;  

    // check tablesStates
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid Object`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be a valid Array.`);

    // check the opId
    if (!isNumeric(opId)) return fail(`opId must be a valid Numeric value.`); 

    // filter and get only those where the opId does not match
    const filteredOperations = tablesStates.op.filter(x => has ? x.opId !== opId : x.opId === opId);

    return {ok: true, data: filteredOperations};
};


/**
 * Function to remove an operation from the buffer.
 * 
 * @param {object} tablesStates object that carries the state of the table and the possible logged operations.
 * @param {object} op operation object to be removed from the buffer.
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard sync function.
 */
export function removeOpFromBuffer(tablesStates, op){
    // helper function to return the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [removeOpFromBuffer]: ${msg?? 'Unknown error.'}`}});

    // check tablesStates
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid Object`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be a valid Array.`);

    // check the op
    if (!isObject(op)) return fail(`op must be a valid Object.`);
    
    // get the opId from the op
    const opId = op.opId;

    // check the opId
    if (!isNumeric(opId)) return fail(`op.opId must be a valid Numeric value.`);

    // declare a variable to store the filter.
    let filteredBuffer;
    // try the filtering.
    try{
        // get the filtered buffer using purgeOpsByOpId, we want to purge the op with the same opId, so we set has to true.
        filteredBuffer = unwrapSync(purgeOpsByOpId(tablesStates, opId, true)); // we want to purge the op with the same opId, so we set has to true.
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [removeOpFromBuffer]: ${err?.message?? 'Unknown error while filtering the operation from the buffer.'}`
            }
        }
    }

    // update the tablesStates.op with the filtered buffer
    tablesStates.op = filteredBuffer;

    // return success
    return {ok: true};
}; 


/**
 * Function to pop operations from tablesStates.op and put them into a chunck.
 * Function reverses the chunk to store operations in order.
 * Function pushes the chunk into tablesStates.stackRedo to keep track of the undone operations for redo purposes.
 * 
 * Both tablesStates.op and tablesStates.stackRedo are mutated in-place.
 * 
 * @param tablesStates Object that contains the states of the tables and the operation register 'op'.
 * @return {{ok: boolean, data: Array} || {ok: boolean, error: {message: String}}} if all ok, should return the operations popped as 'data' in order of operation [earliest -> latest].
 */
export function undoOperations(tablesStates) {
    // check tableStates 
    if (!tablesStates || typeof tablesStates !== "object") return { ok: false, error: { message: `Error in [undoOperations]: tablesStates is not defined`}};
    
    // get the operations
    const operations = tablesStates.op;
    if (!Array.isArray(operations)) return { ok: false, error: { message: `Error in [undoOperations]: operations should be an array type variable.`}};

    // check the length of the operations, if there are no operations, we just return true and an empty array.
    if (operations.length === 0) return { ok: true, data: []};

    // get the last element
    const lastElement = operations[operations.length - 1];
    // get groupId from the last element
    const groupId = lastElement?.groupId;

    // declare a variable to get the undone, operation.
    const chunk = []; 

    // check the type of groupId
    if (typeof groupId !== "string" || groupId.length === 0) {
        return { ok: false, error: { message: "Error in [undoOperations]: groupId must be a non-empty string" } };
    }

    // check if there is a undoStack, otherwise we create it
    if (!Array.isArray(tablesStates.stackRedo)) tablesStates.stackRedo = [];

    // Pop only the operations with the same groupId
    // operations.pop() will mutate the length of operations, making the while work. O(1) operation execution.
    while (operations.length > 0 && operations.at(-1)?.groupId === groupId) {
        chunk.push(operations.pop()); 
         // we push the last element of the stackRedo, which is the one we just popped from operations and we will evaluate from here.
    }
    // put it in correct order to iterate from 0 position to the end later in the redoOperations function.
    const reversedChunk = chunk.slice().reverse(); // we create a reversed copy of the chunk to push it into stackRedo in the correct order without mutating the original chunk.
    tablesStates.stackRedo.push(reversedChunk); // we push the last element of the chunk, which is the first operation we popped from operations, to stackRedo to keep track of the last undone operation for redo purposes. We reverse the chunk because we want to keep the original order in stackRedo.

    // return ok if all went good.
    // original order.

    console.log("[undoOperations] was completed successfully. Undone operations:", reversedChunk);
    return { ok: true, data: reversedChunk };
};


/**
 * Function to redo the last undone group of operations.
 * Function pops the last chunk from tablesStates.stackRedo and pushes its operations back into tablesStates.op in order.
 *
 * Both tablesStates.op and tablesStates.stackRedo are mutated in-place.
 *
 * @param tablesStates Object that contains the states of the tables and the operation register 'op'.
 * @return {{ok: boolean, data: Array} || {ok: boolean, error: {message: String}}}
 *   If ok, returns the operations redone as 'data' in order [earliest -> latest].
 */
export function redoOperations(tablesStates) {
    // check tablesStates
    if (!tablesStates || typeof tablesStates !== "object") {
        return {
            ok: false,
            error: { message: `Error in [redoOperations]: tablesStates is not defined` },
        };
    }

    // get operations
    const operations = tablesStates.op;
    if (!Array.isArray(operations)) {
        return {
            ok: false,
            error: {
            message: `Error in [redoOperations]: operations should be an array type variable.`,
            },
        };
    }

    // get redo stack (array of chunks)
    const redoStack = tablesStates.stackRedo;
    if (!Array.isArray(redoStack)) {
        return {
            ok: false,
            error: {
            message: `Error in [redoOperations]: stackRedo should be an array type variable.`,
            },
        };
    }

    // nothing to redo
    if (redoStack.length === 0) return { ok: true, data: [] };

    // pop the last undone chunk (expected in order [earliest -> latest])
    const chunk = redoStack.pop();
    if (!Array.isArray(chunk)) {
        return {
            ok: false,
            error: {
            message: `Error in [redoOperations]: invalid chunk in stackRedo (expected an array).`,
            },
        };
    }

    // optional sanity check: ensure it has a valid groupId if non-empty
    if (chunk.length > 0) {
        const groupId = chunk[0]?.groupId;
        if (typeof groupId !== "string" || groupId.length === 0) {
            return {
            ok: false,
            error: { message: `Error in [redoOperations]: invalid groupId in chunk` },
            };
        }
        // ensure chunk is a single group (helps catch accidental misuse)
        for (let i = 0; i < chunk.length; i++) {
            if (chunk[i]?.groupId !== groupId) {
            return {
                ok: false,
                error: {
                message: `Error in [redoOperations]: chunk contains multiple groupId values`,
                },
            };
            }
        }
    }

    // push back in correct order
    for (let i = 0; i < chunk.length; i++) {
        operations.push(chunk[i]);
    }

    return { ok: true, data: chunk };
}


/**
 * Function to check if an operation is valid or not
 * 
 * @param {Object} op operation object to be checked. 
 * 
 * @returns {boolean} true if the operation is valid, false otherwise.
 */
export const isValidOperation = (op) => {
    if (!isObject(op)) return false;
    if (!isNonEmptyString(op.kind)) return false;
    if (!allOperationTypes.has(op.kind)) return false;
    return true;
}

/**
 * Function to check if an operation is commitable or not
 * Missing `commitable` is treated as true, matching the mutable operation factories.
 * @param {Object} op operation object to be checked.
 * @returns {boolean} true if the operation is commitable, false otherwise.
 */
export const isCommitableOperation = (op) => {
    if (!isValidOperation(op)) throw new Error(`Error in helper [isCommitableOperation]: Invalid operation object: ${JSON.stringify(op)}`);
    if (('commitable' in op) && !isBoolean(op.commitable)) throw new Error(`Error in helper [isCommitableOperation]: Operation object has invalid 'commitable' property: ${JSON.stringify(op)}`);
    if (('committable' in op) && !isBoolean(op.committable)) throw new Error(`Error in helper [isCommitableOperation]: Operation object has invalid 'committable' property: ${JSON.stringify(op)}`);
    return op.commitable !== false && op.committable !== false;
}; 
