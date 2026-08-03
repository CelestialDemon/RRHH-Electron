/** 
 * Module with the binders for input elements in the different scenarios (UI structures) 
 * 
 */

import { isObject, isNonEmptyString } from "../utilities/type_utilities.js";
import * as utils from "../utils.js";
import { onInputWriting } from "../callbacks/actions/input_callbacks.js";


/**
 * Function to bind an input element for table-field insertion formulary logging.
 * Function only binds the behavior for one input (just one), this means that it should be called for each input element that we want to bind.
 * 
 * The behavior of the input is simple (log what it is inside (just that), simple UI state, no data mutation, fields or anything else)
 * 
 * options parameter allows to control the timeout for the logging of the operation input. 
 * 
 * Conditions for the function to work:
 * 1. Function should get the input element directly.
 * 2. The input element should have an id attribute that is a non-empty string. This is used to identify the element in the logs and to prevent rebinding.
 * 3. The input element should be part of a table-field insertion formulary.
 *
 * NOTE: this binder DOES NOT CHECK if the inputs are corresponding to the correct table/column pair. This is because
 *       the renderer already does this for us, gets all the columns from the table, then filters and gets only the insertable ones,
 *       so there is not need for us to check this in the binder, we can just bind all the inputs that are in the formalary and let the 
 *       renderer do that work for us.
 * 
 * @param {HTMLInputElement} input input we are going to bind the behavior to.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' register buffer.
 * @param {object} options optional parameters for the function, including 'timeout'.
 * @param {Number} options.timeout time in milliseconds to wait after the user stops typing to register the input writing. Default is 250ms.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} response object with the result of the binding operation.
*/
export function bindInputWriting(input, tablesStates, options = {}) {

    // helper function for the failing
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindInputWriting]: ${msg?? 'Unknown error.'}`}});

    // check input
    if (!input || !(input instanceof HTMLInputElement)) return fail(`input is not defined or not an HTMLInputElement.`);
    
    // check that it has an id
    let inputId = input.id; 
    if (!isNonEmptyString(inputId)) return fail(`input element must have a non-empty string id attribute.`);
    
    // guard the options parameter 
    options = isObject(options)? options : {};

    // validate tablesStates contract required by onInputWriting.
    if (!isObject(tablesStates)) return fail(`tablesStates must be a valid object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);
    if (typeof tablesStates.getOpCounter !== "function") return fail(`tablesStates must provide getOpCounter function.`);
    
    // get the timeout and guard it 
    let {
      timeout = 250
    } = options || {}; 

    // prevent rebinding if initTableUI is called multiple times
    const bindAttr = `data-bound-input-insert-${inputId}`;
    if (input.getAttribute(bindAttr) === "true") {
        // attribute was already binded so it means that the callback is already binded to the input (we just return ok)
        return { ok: true };
    }

    input.setAttribute(bindAttr, "true");

    // set a timeout id to prevent multiple rapid calls to the callback when the user is typing fast.
    let timeoutId; 
    // prevent repeated registers.
    let lastRaw = input.value;

    // add an event listener to the input element that listens for the 'input' event.
    input.addEventListener("input", () => {
        // clear the timeout 
        clearTimeout(timeoutId);
        // set the raw value to the input value
        const raw = input.value;

        timeoutId = setTimeout(() => {
          // check if the new value is the same as the last value.  
          if (raw === lastRaw) return {ok: true}  // avoids duplicate logs
          
          // call the corresponding callback.
          try {
              utils.unwrapSync(onInputWriting(null, inputId, raw, lastRaw, tablesStates));
          } catch (err) {
            // here is where we could log using a logger (this is the advantage that the binders actually give us).
            console.error(`Error caught in [bindInputWriting]: ${err?.message ?? "Error in the 'onInputTableFieldWriting' callback function."}`);
            
            // set the input content to the last logged value to avoid desynchronization between the UI and the logs.
            input.value = lastRaw; 

          }

          // update lastRaw to raw. 
          lastRaw = raw; 

        }, timeout);
    });

  return { ok: true };
}