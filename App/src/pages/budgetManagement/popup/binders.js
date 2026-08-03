/**
 * 
 * Module that will contain the binders for the budget management pop-ups.
 * 
 */

import { isObject, isNonEmptyString, isArqueroTable, isNonEmptyArqueroTable } from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js"; 
import { onClickCheckBoxCopyScenarioPopup } from "./callbacks.js";


/**
 * 
 * Binder that will bind the click event to the checkboxes inside the copy scenario popup.
 * 
 * Function gets the elementId and applies the callback on the click.
 * 
 * @param {String} elementId id of the element to which we want to bind the click event to. 
 * @param {Object} cfg configuration object for the binder, with the following optional properties:
 * @param {Object} cfg.dynamics object that contains the dynamic selectors for the callback, with the following optional properties:
 * @param {String} cfg.dynamics.fieldInput.selector selector for the field input elements inside the container wrapper (default: 'div.field-input').
 * @param {String} cfg.dynamics.fieldInputInput.selector selector for the input element inside the field input element (default: 'input').
 * 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for sync function.
 * 
 */ 
export function bindCheckboxSourceSelectorFromCopyScenarioPopup(elementId, cfg = {}) {
    // helper for the fail
    const functionName = "bindCheckboxSourceSelectorFromCopyScenarioPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});

    // guard the parameters
    if (!isNonEmptyString(elementId)) return fail('Invalid elementId parameter');
    elementId = elementId.trim();
    const element = document.getElementById(elementId);
    if (!(element instanceof HTMLElement)) return fail('Could not find element with the provided elementId');

    // guard the default parameters
    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    
    // add the event listener to the element
    element.addEventListener('click', (e) => onClickCheckBoxCopyScenarioPopup(e, cfg));
    
    return {ok: true};
}; 
