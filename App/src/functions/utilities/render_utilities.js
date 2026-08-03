// module with helper functions for the rendering process.

import {unwrapSync, unwrap} from "../utils.js";
import {isObject, isString , isNumeric, isNonEmptyString, isBoolean} from "../utilities/type_utilities.js";
import {makeLogTextContentOp, makeRemoveTextContentOp} from "../../functions/operations/generation/visual_ops.js"; 
import { makeAddClassOp, makeRemoveClassOp } from "../operations/generation/class_ops.js";

const NO_RENDER_KEYWORDS = new Set(["no-render"]);

/**
 * Helper arrow function that just checks if a keyword is a no-render keyword.
 * The result of this function should be unwrapperd before use.
 * @param {String} keyword keyword to check. 
 * @returns {{ok: true, data: boolean} || {ok: false, error: {message: string}}}
 */
export const isNoRenderKeyword = (keyword) => {
    if (!keyword || typeof keyword !== "string" || keyword.trim() === "") {
        return {
            ok: false,
            error: {
                message: `Error in [isNoRenderKeyword]: keyword must be a non-empty string.`
            }
        }
    };
    // check if it included
    const isIncluded = NO_RENDER_KEYWORDS.has(keyword.trim());
    return {ok: true, data: isIncluded}
}; 


/**
 * Function to safely toggle a class to an element. It performs various checks to ensure that parameters are valid
 * @param {HTMLElement} element element we want to toggle the class to in the DOM.
 * @param {String} className name of the class to toggle. 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const toggleClassToElement = (element, className) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [toggleClassToElement]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 

    // trim className for safety
    className = className.trim(); 

    // check for the length
    if (className.length === 0) return fail("className must be a non-empty string.");

    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement) && !(element instanceof SVGElement)) return fail("element must be an HTML or SVG element.");
    
    // toggle the class
    element.classList.toggle(className);

    // return success
    return {ok: true};

}


/**
 * Function to toggle the class to an element and OPTIONALLY but to also log it into the tablesStates inside the op.
 * 
 * The function has make the toggle to the element (this is compulsory).
 * The function can also make the operation logging if the element has an id and the groupId and tablesStates are provided and valid.
 * 
 * @param {HTMLElement} element HTML element to which we want to toggle the class in the DOM.
 * @param {String} className name of the DOM class we want to toggle to the element.
 * @param {Object} tablesStates object that contains the states of the tables and the 'op' register buffer.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response for async functions.
 */
export function toggleLogClassToElement(element, className, groupId, tablesStates){
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [toggleLogClassToElement]: ${msg?? "Unknown error."}`}});

    // check the element 
    if (!(element instanceof HTMLElement) && !(element instanceof SVGElement)) return fail("element must be an HTML or SVG element.");

    // check the className
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 
    className = className.trim();
    if (className.length === 0) return fail("className must be a non-empty string.");
    
    // make the toggle
    try{
        unwrapSync(toggleClassToElement(element, className));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [toggleLogClassToElement]: ${err?.message ?? "Unknown error."}`
            }
        }
    }; 

    // check the groupId
    if (!groupId || typeof groupId !== "string") return {ok: true};
    // check the tablesStates
    if (!tablesStates || typeof tablesStates !== "object" || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") return {ok: true};

    // get the element id for the operation
    const elementId = element.id;

    // if the element does not have an id, we cannot log the operation, so we will just return ok: true.
    if (!isNonEmptyString(elementId)) return {ok: true};

    // get the opId for the operation.
    const opId = tablesStates.getOpCounter();
    // check opId
    if (!isNumeric(opId)) return fail(`opId should be a number.`);

    try{
        // Build the corresponding operation based on post-toggle state.
        let op;
        if (element.classList.contains(className)) {
            // Class is present after toggle -> it was added.
            op = makeAddClassOp(groupId, opId, elementId, className);
        } else {
            // Class is absent after toggle -> it was removed.
            op = makeRemoveClassOp(groupId, opId, elementId, className);
        }

        // validate and push the operation
        if (!isObject(op) || !op.kind) return fail(`The generated operation is not valid.`);
        tablesStates.op.push(op);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [toggleLogClassToElement] while creating or pushing the operation: ${err?.message ?? "Unknown error."}`
            }
        }
    }; 

    // return success
    return {ok: true};

}; 


/**
 * Function to safely toggle a class to an element by its id.
 * 
 * @param {String} elementId id of the element we want to toggle the class to in the DOM.
 * @param {String} className name of the class to toggle.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const toggleClassToElementId = (elementId, className) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [toggleClassToElementId]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 
    if (!elementId || typeof elementId !== "string") return fail("elementId must be a non-empty string.");

    // trim className for safety
    className = className.trim(); 
    elementId = elementId.trim();

    // check for the length
    if (className.length === 0) return fail("className must be a non-empty string.");
    if (elementId.length === 0) return fail("elementId must be a non-empty string.");

    // get the element from the id
    const element = document.getElementById(elementId);

    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement)) return fail("element must be an HTML element.");
    
    // toggle the class
    element.classList.toggle(className);

    // return success
    return {ok: true};

}


/**
 * Function to toggle the class to an element and OPTIONALLY but to also log it into the tablesStates inside the op.
 * 
 * The function has make the toggle to the element (this is compulsory).
 * The function can also make the operation logging if the element has an id and the groupId and tablesStates are provided and valid.
 * 
 * @param {String} elementId id of the element we want to toggle the class to in the DOM.
 * @param {String} className name of the class to toggle.
 * @param {String} groupId optional group id for operation logging.
 * @param {Object} tablesStates optional operation state object with op buffer and getOpCounter.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const toggleLogClassToElementId = (elementId, className, groupId, tablesStates) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [toggleLogClassToElementId]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string.");
    if (!elementId || typeof elementId !== "string") return fail("elementId must be a non-empty string.");

    // trim for safety
    className = className.trim();
    elementId = elementId.trim();

    if (className.length === 0) return fail("className must be a non-empty string.");
    if (elementId.length === 0) return fail("elementId must be a non-empty string.");

    // get the element from the id
    const element = document.getElementById(elementId);

    // validate if it is an HTML/SVG element or not
    if (!(element instanceof HTMLElement) && !(element instanceof SVGElement)) return fail("element must be an HTML or SVG element.");

    // delegate toggle + optional logging behavior to the element-based helper.
    try {
        unwrapSync(toggleLogClassToElement(element, className, groupId, tablesStates));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [toggleLogClassToElementId]: ${err?.message ?? "Unknown error."}`
            }
        }
    }

    // return success 
    return {ok: true};
}





/**
 * Function to safely add a class to an element. It performs various checks to ensure that parameters are valid
 * @param {HTMLElement} element element we want to add the class to in the DOM.
 * @param {String} className name of the class to add. 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const addClassToElement = (element, className) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [addClassToElement]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 

    // trim className for safety
    className = className.trim(); 

    // check for the length
    if (className.length === 0) return fail("className must be a non-empty string.");

    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement)) return fail("element must be an HTML element.");
    
    // add the class
    if (element.classList.contains(className)) return {ok: true}; 
    // add the class to the element
    element.classList.add(className);

    // return success
    return {ok: true};

}


/**
 * Function to safely add a class to an element from its id. It performs various checks to ensure that parameters are valid
 * @param {String} elementId id of the element we want to add the class to in the DOM.
 * @param {String} className name of the class to add. 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const addClassToElementId = (elementId, className) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [addClassToElementId]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 
    if (!elementId || typeof elementId !== "string") return fail("elementId must be a non-empty string.");

    // trim className for safety
    className = className.trim(); 
    elementId = elementId.trim();

    // check for the length
    if (className.length === 0) return fail("className must be a non-empty string.");
    if (elementId.length === 0) return fail("elementId must be a non-empty string.");

    // get the element from the id
    const element = document.getElementById(elementId);

    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement)) return fail("element must be an HTML element.");
    
    // add the class
    if (element.classList.contains(className)) return {ok: true}; 
    // add the class to the element
    element.classList.add(className);

    // return success
    return {ok: true};

}; 


/**
 * Function to safely remove a class from an element. It performs various checks to ensure that parameters are valid
 * @param {HTMLElement} element element we want to remove the class from in the DOM.
 * @param {String} className name of the class to remove. 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const removeClassFromElement = (element, className) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [removeClassFromElement]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 

    // trim className for safety
    className = className.trim(); 

    // check for the length
    if (className.length === 0) return fail("className must be a non-empty string.");

    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement)) return fail("element must be an HTML element.");
    
    // remove the class
    if (!element.classList.contains(className)) return {ok: true}; 
    // remove the class from the element
    element.classList.remove(className);

    // return success
    return {ok: true};

}

/**
 * Function to safely remove a class from an element by its id. It performs various checks to ensure that parameters are valid
 * @param {String} elementId id of the element we want to remove the class from in the DOM.
 * @param {String} className name of the class to remove. 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export const removeClassFromElementId = (elementId, className) => {
    // helper to return the error
    const fail = (msg) => ({ok: false, error: {message: `Error in [removeClassFromElementId]: ${msg?? "Unknown error."}`}});

    // check the type of the parameters
    if (!className || typeof className !== "string") return fail("className must be a non-empty string."); 
    if (!elementId || typeof elementId !== "string") return fail("elementId must be a non-empty string.");

    // trim className for safety
    className = className.trim(); 
    elementId = elementId.trim();

    // check for the length
    if (className.length === 0) return fail("className must be a non-empty string.");
    if (elementId.length === 0) return fail("elementId must be a non-empty string.");

    // get the element from the id
    const element = document.getElementById(elementId);

    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement)) return fail("element must be an HTML element.");
    
    // remove the class
    if (!element.classList.contains(className)) return {ok: true}; 
    // remove the class from the element
    element.classList.remove(className);

    // return success
    return {ok: true};

}; 


/**
 * Function to render an avatar to an element in the DOM using the media component.
 * @param {String} elementId id of the element we want to render the avatar in the DOM.
 * @param {String} initials initials of the person.
 * @param {String} name name of the person.
 * @param {String} position position of the person 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export function renderAvatarToElement(elementId, initials, name, position){

    // make a helper to return the error 
    const fail = (msg) => ({ok: false, error: {message: `Error in [renderAvatarToElement]: ${msg?? "Unknown error."}`}});
    
    // validate the parameters
    if (!elementId || typeof elementId !== "string") return fail("elementId must be a non-empty string.");
    if (!initials || typeof initials !== "string") return fail("initials must be a non-empty string.");
    if (!name || typeof name !== "string") return fail("name must be a non-empty string.");
    if (!position || typeof position !== "string") return fail("position must be a non-empty string.");

    // trim parameters for safety
    elementId = elementId.trim();
    initials = initials.trim();
    name = name.trim();
    position = position.trim();

    // check the length of the parameters
    if (elementId.length === 0) return fail("elementId must be a non-empty string.");
    if (initials.length === 0) return fail("initials must be a non-empty string.");
    if (name.length === 0) return fail("name must be a non-empty string.");
    if (position.length === 0) return fail("position must be a non-empty string.");

    // get the element (media container)
    const element = document.getElementById(elementId);
    // validate if it is an HTML element or not
    if (!(element instanceof HTMLElement)) return fail("element must be an HTML element.");

    // make the queries and fill the elements
    try{
        // get the field to fill the data in the correct spots
        const avatarElement = element.querySelector(".media__avatar");
        const titleElement = element.querySelector(".media__title");
        const subtitleElement = element.querySelector(".media__subtitle");

        // check they are HTML DOM Elements
        if (!avatarElement) return fail("No element with class 'media__avatar' found in the container. Please check the structure of your media component.");
        if (!titleElement) return fail("No element with class 'media__title' found in the container. Please check the structure of your media component.");
        if (!subtitleElement) return fail("No element with class 'media__subtitle' found in the container. Please check the structure of your media component.");

        // update the values
        avatarElement.textContent = initials;
        titleElement.textContent = name;
        subtitleElement.textContent = position;
        
    } catch (error) {
        return {
            ok: false,
            error: {
                message: `Error caught in [renderAvatarToElement]: ${error?.message ?? "Unknown error."}`
            }
        };
    };

    return {ok: true}; 

}


/**
 * This is a function that actually calculates the width in pixels based on the length of the content of the column. 
 * 
 * @param {String} field Name of the column field.
 * @param {Number} minPx Minimum value in px for the column.
 * @param {Number} maxPx Maximum value in px for the column.
 * @param {Number} characterPixelRatio Pixel ratio per character.
 * @returns {{ok: true, data: Number} | {ok: false, error: {message: String}}} standard response for async functions.
 */
export function estimateColumnPx(field, minPx = 50, maxPx = 120, characterPixelRatio = 7.3) {
    // helper for the fail
    const fail = (msg) => ({ok: false, error: {message: `${msg?? 'Unknown error.'}`}});

    // validate the fields
    if (typeof field !== 'string') return fail(`field must be a valid string`);
    // trim for safety
    field = field.trim();
    // get the length of the field 
    const fieldLength = field.length; 
    // validate the length of the field
    if (fieldLength === 0) return fail(`field must be a non-empty string`);

    // guard the min and max
    minPx = Number.isFinite(minPx) ? minPx : 80;
    maxPx = Number.isFinite(maxPx) ? maxPx : 120;

    // round just in case the number can actually be a decimal.
    minPx = Math.round(minPx);
    maxPx = Math.round(maxPx);

    // now we make the calculation based on that.
    // we round the result cause the ratio can actually be a decimal number, but the pixels should be an integer.
    const maxLen = Math.round(fieldLength * characterPixelRatio); 

    // check and get the correct value;
    if (maxLen > maxPx) return {ok: true, data: maxPx};
    else if (maxLen == maxPx)  return {ok: true, data: maxPx};
    else if ((maxLen >= minPx && maxLen < maxPx)) return {ok: true, data: maxLen};
    else return {ok: true, data: minPx};

}; 