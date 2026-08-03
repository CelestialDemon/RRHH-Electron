/**
 * 
 * Module to bind the callbacks related to classes and the style of elements.
 * 
 */

import {unwrapSync, unwrap} from "../../utils.js";
import {isNumeric, isString, isNonEmptyString, isObject} from "../../utilities/type_utilities.js";
import {makeToggleClassOp, makeRemoveClassOp, makeAddClassOp} from "../../operations/generation/class_ops.js"; 


/**
 * Callback function to toggle a class to a DOM element when it is clicked. If the class is toggled on, it creates an operation to remove the class and logs it.
 * Function has to validate the parameters and the element.
 * Function checks if element toggled has an id: 
 *  - If it has an id, it creates the operation to toggle the class and logs it.
 *  - If it doesn't have an id, it just toggles the class without logging the operation.
 * 
 * @param {MouseEvent} e mouse event (contains the clicked element via 'target' property). 
 * @param {HTMLElement} element DOM element to toggle the class on (clicked one generally).
 * @param {string} className class name to toggle.
 * @param {Object} tablesStates object containing the state of the tables.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function onClickLogToggleClass(e, element, className, tablesStates){            
    // helper for the fail response 
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickToggleClass]: ${msg?? "Unknown error."}`}});

    // guard table state object used for operation logging
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a valid array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // validate the element
    if (!element || !(element instanceof HTMLElement)) return fail("element must be an HTML element.");

    // validate the className
    if (!isString(className)) return fail("className must be a string.");
    // trim for safety
    className = className.trim();
    // check the length of the className
    if (className.length === 0) return fail("className must be a non-empty string.");

    // boolean constant for validId (default to false)
    let validId = false;

    // get id if available; callbacks still work without id (just no operation log).
    let id = isString(element.id) ? element.id.trim() : "";
    if (id.length > 0) validId = true;

    // get the groupId
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    // check if it is a valid string 
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");

    // get the operationId from tablesStates
    const opId = tablesStates.getOpCounter();
    // check it is numeric 
    if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

    // toggle the class to the element
    try{
        if (element.classList.contains(className)){
            // remove the class from the element
            element.classList.remove(className);
            // create the operation for the toggle class and log it
            if (validId){
                // get the operation from the generator
                const op = makeToggleClassOp(groupId, opId, id, className); 
                // validate as object
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                // log the operation in the tablesStates
                tablesStates.op.push(op);
            }
            
        } else {
            // add the class to the element
            element.classList.add(className);
            // create the operation for the toggle class and log it
            if (validId){
                // get the operation from the generator
                const op = makeRemoveClassOp(groupId, opId, id, className); 
                // validate as object
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                // log the operation in the tablesStates
                tablesStates.op.push(op);
            }
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickToggleClass]: ${err?.message ?? "Unknown error."}`
            }
        }
    }

    return {ok: true}
}


/**
 * 
 * Callback function to add/remove a class to/from a list of container elements mutually exclusively (add to some and remove from others) when an element is clicked. 
 * If the containers have an id, it creates the corresponding operations and logs them.
 * 
 * @param {MouseEvent} e mouse event (contains the clicked element via 'target' property).
 * @param {Object} tablesStates object that contains the state of the tables and the operations log. 
 * @param {HTMLElement[]} containersToAddClass list with all the container elements to which the class will be added.
 * @param {HTMLElement[]} containersToRemoveClass list with all the container elements from which the class will be removed.
 * @param {string} className the class name to be added or removed.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for a sync function.
 */
export function OnClickAddRemoveLogMutuallyExclusiveOnContainerElements(e, tablesStates, containersToAddClass, containersToRemoveClass,  className = 'hidden'){
    // helper for the fail 
    const functionName = 'OnClickAddRemoveLogMutuallyExclusiveOnContainerElements';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});
    
    // we just guard the className, but it will all be checked in the binder that calls this function.
    className = isNonEmptyString(className) ? className.trim() : 'hidden';

    // generate a groupId
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    // check if it is a valid string 
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");

    // iterate over the containersToAddClass
    for (const container of containersToAddClass){
        if (!isNonEmptyString(container.id)) continue; // if it doesn't have a valid id, skip it (no operation log).
        if (container.classList.contains(className)) continue; // if it already has the class, skip it.
        container.classList.add(className);
        // create the operation for the toggle class and log it
        const op = makeAddClassOp(groupId, tablesStates.getOpCounter(), container.id, className);
        tablesStates.op.push(op);
    }
    
    // iterate over the containerToRemoveClass
    for (const container of containersToRemoveClass){
        if (!isNonEmptyString(container.id)) continue; // if it doesn't have a valid id, skip it (no operation log).
        if (!container.classList.contains(className)) continue; // if it doesn't have the class, skip it.
        container.classList.remove(className);
        // create the operation for the toggle class and log it
        const op = makeRemoveClassOp(groupId, tablesStates.getOpCounter(), container.id, className);
        tablesStates.op.push(op);
    }

    return {ok: true};

}