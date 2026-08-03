import { unwrap, unwrapSync } from "../utils.js";
import { actualTheme, validThemes } from "../../pages/theme.js";
import { onClickThemeIcon } from "../callbacks/ui/menus.js";
import { addClassToElement, removeClassFromElement } from "../utilities/render_utilities.js";
import { isObject, isNonEmptyString, resolveElementSpecificOptions } from "../../functions/utilities/type_utilities.js";
import { makeRemoveClassOp } from "../operations/generation/class_ops.js";
import { OnClickAddRemoveLogMutuallyExclusiveOnContainerElements } from "../callbacks/actions/style_callbacks.js";


// valid hook events for the popups, we can add more if we want to execute and handle other types of hooks.
const HOOK_EVENT_BEFORE_POPUP_OPEN = "beforePopupOpen";
const HOOK_EVENT_AFTER_POPUP_OPEN = "afterPopupOpen";
const VALID_POPUP_HOOK_EVENTS = new Set([HOOK_EVENT_BEFORE_POPUP_OPEN, HOOK_EVENT_AFTER_POPUP_OPEN]);


/**
 * Function binds the callback to the theme icon.
 * Each icon corresponds to a theme that is setted to the root, changing the CSS styles and making it look light/dark mode.
 * 
 * 
 * @param {string} targetElementId id of the element that we want to bind the click event to.
 * @param {string} opositeElementId id of the element that we want to show when the target element is clicked.
 * @param {object} iconsTheme object with the id of the icons as the key and the theme they represent as the value.
 * @param {string} hiddenClass class to toggle to the element that we are clicking and we should untoggle to the opossite element.
 * @param {number} delayMs delay for the animation to show and hide in a more smooth way.
 * 
 * @return {{ok: true} | {ok: false, error: {message: string}}} standard response to unwrap with Sync.
 */
export function bindThemeElement(targetElementId, opositeElementId, iconsTheme, hiddenClass = 'hidden', delayMs = 50){
    // helper for fail return
    const fail = (msg) => (
        {
            ok: false, 
            error: {
                message: `Error in [bindThemeElement]: ${msg ?? `Error binding theme element for {targetElementId, opositeElementId, iconsTheme, hiddenClass, delayMs} = {${targetElementId}, ${opositeElementId}, ${JSON.stringify(iconsTheme)}, ${hiddenClass}, ${delayMs}}.`}`
            }
        }
    );

    // check for iconsTheme 
    if (!isObject(iconsTheme)) return fail(`iconsTheme must be a valid object. Received: ${iconsTheme}`);

    // validate the targetElementIds
    if (typeof targetElementId !== 'string' || targetElementId.trim().length === 0) return fail(`targetElementId must be a non-empty string. Received: ${targetElementId}`);
    if (typeof opositeElementId !== 'string' || opositeElementId.trim().length === 0) return fail(`opositeElementId must be a non-empty string. Received: ${opositeElementId}`);

    // trim for safety
    targetElementId = targetElementId.trim();
    opositeElementId = opositeElementId.trim();

    // check for the length
    if (targetElementId.length === 0) return fail(`targetElementId must be a non-empty string. Received: "${targetElementId}"`);
    if (opositeElementId.length === 0) return fail(`opositeElementId must be a non-empty string. Received: "${opositeElementId}"`);

    // check that targetElementId and opositeElementId are contained in the iconsTheme object
    if (!(targetElementId in iconsTheme)) return fail(`targetElementId "${targetElementId}" not found in iconsTheme object.`);
    if (!(opositeElementId in iconsTheme)) return fail(`opositeElementId "${opositeElementId}" not found in iconsTheme object.`);

    // get the themes
    let targetTheme = iconsTheme[targetElementId];
    let oppositeTheme = iconsTheme[opositeElementId];

    // validate them
    if (typeof targetTheme !== 'string') return fail(`target theme must be a non-empty string. Received: ${targetTheme}`);
    if (typeof oppositeTheme !== 'string') return fail(`opposite theme must be a non-empty string. Received: ${oppositeTheme}`);

    // trim for safety
    targetTheme = targetTheme.trim();
    oppositeTheme = oppositeTheme.trim();

    // check for the lengths
    if (targetTheme.length === 0) return fail(`target theme must be a non-empty string. Received: "${targetTheme}"`);
    if (oppositeTheme.length === 0) return fail(`opposite theme must be a non-empty string. Received: "${oppositeTheme}"`);

    // check if they are valid themes (should use has cause it is a set, not an array)
    if (!validThemes.has(targetTheme)) return fail(`Invalid target theme: ${targetTheme}`);
    if (!validThemes.has(oppositeTheme)) return fail(`Invalid opposite theme: ${oppositeTheme}`);

    // guard the hidden class
    hiddenClass = (typeof hiddenClass === 'string' && hiddenClass.trim().length > 0) ? hiddenClass.trim() : 'hidden';

    // guard the delay in ms.
    delayMs = (Number.isFinite(delayMs) && delayMs >= 0) ? delayMs : 50;

    // get the elememnts from the DOM 
    const targetElement = document.getElementById(targetElementId);
    const oppositeElement = document.getElementById(opositeElementId);

    // check these are HTML elements 
    if (!(targetElement instanceof HTMLElement)) return fail(`No element found with id ${targetElementId}.`);
    if (!(oppositeElement instanceof HTMLElement)) return fail(`No element found with id ${opositeElementId}.`);

    // UI wise, we will show the icon that should be shown in the current theme. 
    try{
        if (actualTheme === targetTheme){
            unwrapSync(removeClassFromElement(targetElement, hiddenClass));
            unwrapSync(addClassToElement(oppositeElement, hiddenClass));
        }
        else if (actualTheme === oppositeTheme){
            unwrapSync(removeClassFromElement(oppositeElement, hiddenClass));
            unwrapSync(addClassToElement(targetElement, hiddenClass));
        }
        else {
            throw new Error(`Actual theme "${actualTheme}" does not match neither the target theme "${targetTheme}" nor the opposite theme "${oppositeTheme}". This should not happen if the themes are properly setted and the actual theme is properly loaded. Please check the themes and the loadTheme function.`)
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [bindThemeElement] while setting the initial visibility of the icons: ${err?.message ?? 'Unknown error'}`
            }
        }
    }
    


    // add the click event listener to the target element. 
    targetElement.addEventListener("click", (e) => {
        try{unwrapSync(onClickThemeIcon(e, oppositeElement, oppositeTheme, hiddenClass, delayMs));
        }catch(err){
            console.log(`Error caught in [bindThemeElement]: ${err?.message ?? 'Unknown error'}`);
        }
        console.log(`actual theme: ${actualTheme}`);
    });

    console.log("Properly binded elements");

    return {ok: true}

}


/**
 * 
 * Binder to show a popup when clicking on an element.
 * 
 * @param {String} targetElementId element that will be binded on 'click' event.
 * @param {String} popupContainerId element that will be shown as a popup when the target element is clicked. 
 * @param {Object} tablesStates object that contains the states of the tables in the page and the operation buffer.
 * @param {String} hiddenClass class that makes the menu be hidden. 
 * @param {Object} hooks object that contains the hooks to execute when the popup is shown
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response to unwrap with sync fuctions.
 * 
*/
export function bindShowPopupOnClick(targetElementId, popupContainerId, tablesStates, hiddenClass = 'hidden', options = {}){
    // helper for fail return
    const functionName = 'bindShowPopupOnClick';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});

    // guard elements
    if (!isNonEmptyString(targetElementId)) return fail(`targetElementId must be a non-empty string. Received: ${targetElementId}`);
    if (!isNonEmptyString(popupContainerId)) return fail(`popupContainerId must be a non-empty string. Received: ${popupContainerId}`);
    // trim for safety
    targetElementId = targetElementId.trim();
    popupContainerId = popupContainerId.trim();
    // get the DOM elements
    const targetElement = document.getElementById(targetElementId);
    const popupContainer = document.getElementById(popupContainerId);
    // check these are HTML elements
    if (!(targetElement instanceof HTMLElement)) return fail(`No element found with id ${targetElementId}.`);
    if (!(popupContainer instanceof HTMLElement)) return fail(`No element found with id ${popupContainerId}.`);

    // validate the tablesStates 
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object. Received: ${tablesStates}`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array. Received: ${tablesStates.op}`);

    // guard the hidden class
    hiddenClass = (isNonEmptyString(hiddenClass)) ? hiddenClass.trim() : 'hidden';
    // guard the options parameter
    options = (isObject(options)) ? options : {};

    // resolve element specific options to check for hooks
    let elementSpecificOptions; 
    // resolve the elementSpecific options if the resolver is provided in the options. 
    try{
        elementSpecificOptions = resolveElementSpecificOptions(options, targetElementId);
    }catch(err){
        return {
            ok:false, 
            error: { 
                message: `Error caught in [${functionName}] while resolving specific options: ${err?.message ?? 'Unknown error'}`
            }
        };
    };

    // guard element specific options 
    elementSpecificOptions = (isObject(elementSpecificOptions)) ? elementSpecificOptions : {};

    // try to see if there are hooks in the cfg
    const {
        hooks = []
    } = elementSpecificOptions;

    // validate hooks as an array of objects 
    if (!Array.isArray(hooks)) return fail(`hooks must be an array. Received: ${hooks}`);
    if (hooks.some(hookCfg => !isObject(hookCfg) || typeof hookCfg.callback !== 'function')) return fail(`Each hook must be an object with a callback function. Received: ${hooks}`);
    
    // filter the hooks that are related to the popup.
    const normalizedHooks = hooks.map(hookCfg => {
        const whenList = Array.isArray(hookCfg.when) ? hookCfg.when : [hookCfg.when];
        const when = whenList
            .filter(isNonEmptyString)
            .map(item => item.trim());
        const args = Array.isArray(hookCfg.args) ? hookCfg.args : [];

        return {...hookCfg, when, args};
    });
    // get the hooks that are related to the popup.
    const popupRelatedHooks = normalizedHooks.filter(hookCfg => Array.isArray(hookCfg.when) && hookCfg.when.some(when => VALID_POPUP_HOOK_EVENTS.has(when)));

    // add the click event listener to the target element.
    targetElement.addEventListener("click", async (e) => {
        try{
            // check if the popup contains the hidden
            if (!popupContainer.classList.contains(hiddenClass)) throw new Error(`Popup container with id ${popupContainerId} is already visible. Please check the state of the popup before showing it again.`);

            // if it is hidden, we will show it and reset the tables states.
            // execute the hooks that have 'beforePopupOpen' as the 'when' property. 
            const beforePopupOpenHooks = popupRelatedHooks.filter(hookCfg => hookCfg.when.includes(HOOK_EVENT_BEFORE_POPUP_OPEN));
            for (const hookCfg of beforePopupOpenHooks) {
                try{
                    await unwrap(Promise.resolve(hookCfg.callback(e, ...hookCfg.args)));
                }catch(err){
                    throw new Error(`Error caught in [${functionName}] while executing beforePopupOpen hook: ${err?.message ?? 'Unknown error'}`);
                }
            };

            // create a groupId
            const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
            // get the groupId
            const opId = tablesStates.getOpCounter();
            if (!isNonEmptyString(groupId)) throw new Error(`Generated invalid groupId: ${groupId}`);
            // generate the operation
            const op = makeRemoveClassOp(groupId, opId, popupContainerId, hiddenClass);
            if (!op) throw new Error(`Failed to generate the operation for showing the popup.`);
            // remove the class
            unwrapSync(removeClassFromElement(popupContainer, hiddenClass));
            // add the operation to the tablesStates operations array, so when the popup is closed, we can properly hide it again.
            tablesStates.op.push(op);

            // execute the hooks that have the 'afterPopupOpen' as the 'when' property.
            const afterPopupOpenHooks = popupRelatedHooks.filter(hookCfg => hookCfg.when.includes(HOOK_EVENT_AFTER_POPUP_OPEN));
            for (const hookCfg of afterPopupOpenHooks) {
                try{
                    await unwrap(Promise.resolve(hookCfg.callback(e, ...hookCfg.args)));
                }catch(err){
                    throw new Error(`Error caught in [${functionName}] while executing afterPopupOpen hook: ${err?.message ?? 'Unknown error'}`);
                }
            };

        }catch(err){
            // place to add a logger would be here
            console.log(`Error caught in [${functionName}] while showing the popup: ${err?.message ?? 'Unknown error'}`);
        }
    }); 

    return {ok: true};
}; 


/**
 * 
 * Function to bind the mutually exclusive add and remove class of container on click of an element.
 * 
 * Function will be generally used for the hide/show containers. For example, in the budget management page, 
 * we have to show the graphs and hide the tables and vice versa.
 * 
 * 
 * @param {String} targetElementId id of the element in the DOM to which we are going to bind callback on the click event. 
 * @param {String | String[]} containerIdsToAddClass ids of the containers to which the class will be added.
 * @param {String | String[]} containerIdsToRemoveClass ids of the containers from which the class will be removed.
 * @param {Object} tablesStates object containing the state of the tables.
 * @param {String} className class name to be added or removed.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 *   
 */
export function bindMutuallyExclusiveAddRemoveClassContainersOnClick(targetElementId, containerIdsToAddClass, containerIdsToRemoveClass, tablesStates, className = 'hidden'){
    // helper for the fail
    const functionName = 'bindMutuallyExclusiveAddRemoveClassContainersOnClick';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}}); 

    // validate the args
    if (!isNonEmptyString(targetElementId)) return fail(`targetElementId must be a non-empty string. Received: ${targetElementId}`);
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object. Received: ${tablesStates}`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array. Received: ${tablesStates.op}`);
    if (!(tablesStates.getOpCounter instanceof Function)) return fail(`tablesStates.getOpCounter must be a function. Received: ${tablesStates.getOpCounter}`);

    // guard the hidden class
    className = (isNonEmptyString(className)) ? className.trim() : 'hidden';

    // guard the containerId lists so that if they are not arrays, we can make an array out of them.
    containerIdsToAddClass = Array.isArray(containerIdsToAddClass)? containerIdsToAddClass : isNonEmptyString(containerIdsToAddClass) ? [containerIdsToAddClass] : null; 
    containerIdsToRemoveClass = Array.isArray(containerIdsToRemoveClass)? containerIdsToRemoveClass : isNonEmptyString(containerIdsToRemoveClass) ? [containerIdsToRemoveClass] : null;

    // validate the containerId lists after the guard
    if (!containerIdsToAddClass) return fail(`containerIdsToAddClass must be a non-empty string or an array of non-empty strings. Received: ${containerIdsToAddClass}`);
    if (!containerIdsToRemoveClass) return fail(`containerIdsToRemoveClass must be a non-empty string or an array of non-empty strings. Received: ${containerIdsToRemoveClass}`);

    if (containerIdsToAddClass.some(id => !isNonEmptyString(id))) return fail(`Each containerId in containerIdsToAddClass must be a non-empty string. Received: ${containerIdsToAddClass}`);
    if (containerIdsToRemoveClass.some(id => !isNonEmptyString(id))) return fail(`Each containerId in containerIdsToRemoveClass must be a non-empty string. Received: ${containerIdsToRemoveClass}`);

    // trim the targetElementId for safety
    targetElementId = targetElementId.trim();
    //map the containerId lists to trimmed versions for safety
    containerIdsToAddClass = containerIdsToAddClass.map(id => id.trim());
    containerIdsToRemoveClass = containerIdsToRemoveClass.map(id => id.trim());

    // get the element to which we will bind the callback
    const targetElement = document.getElementById(targetElementId);
    if (!(targetElement instanceof HTMLElement)) return fail(`No element found with id ${targetElementId}.`);
    
    // get the container elements from the DOM 
    let containersToAddClass = [];
    let containersToRemoveClass = [];
    
    // iterate over the containerIdsToAddClass to get the elements and validate they are HTML Elements
    for (const containerId of containerIdsToAddClass) {
        const container = document.getElementById(containerId);
        if (!(container instanceof HTMLElement)) return fail(`No element found with id ${containerId} in containerIdsToAddClass.`);
        containersToAddClass.push(container);
    }

    // iterate over the containerIdsToRemoveClass to get the elements and validate they are HTML Elements
    for (const containerId of containerIdsToRemoveClass) {
        const container = document.getElementById(containerId);
        if (!(container instanceof HTMLElement)) return fail(`No element found with id ${containerId} in containerIdsToRemoveClass.`);
        containersToRemoveClass.push(container);
    }

    // pass the resolved elements in the same order expected by the callback
    targetElement.addEventListener("click", (e) => {
        try{
            unwrapSync(OnClickAddRemoveLogMutuallyExclusiveOnContainerElements(e, tablesStates, containersToAddClass, containersToRemoveClass, className));
        }catch(err){
            // this would be the place to add a logger if we had one.
            console.log(`Error caught in [${functionName}] while toggling the visibility of the containers: ${err?.message ?? 'Unknown error'}`);
        }
    }); 


    return {ok: true};

};
