/**
 * Binders used by the positions page.
 */

import { unwrap } from "../../../functions/utils.js";
import { isObject, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { onClickRemovePosition } from "./callbacks.js";


/**
 * Binds the remove-positions action to a DOM element and wires it to the popup callback.
 *
 * When the target element is clicked, the handler validates the provided state and
 * invokes the remove-positions workflow, which updates the related table state and
 * refreshes the UI as needed.
 *
 * @param {string} elementId - The DOM id of the clickable element that should trigger the removal action.
 * @param {string} positionsTableId - The identifier of the positions table whose data should be affected.
 * @param {object} tableData - The table payload containing the views and base definitions used by the operation.
 * @param {object} tablesStates - The shared state container for all tables, including the target table state.
 * @param {object} registry - The registry object exposing the grid accessors used by the callback.
 * @param {object} tablesInformation - Metadata describing the available tables and their configuration.
 * @param {object} behaviors - Behavioral configuration passed to the remove-positions callback.
 * @param {object} [cssClasses={}] - Optional CSS class mapping for UI customization.
 * @param {Array} [syncElementInstructions=[]] - Optional instructions for synchronizing related UI elements.
 * @param {object} [options={}] - Optional runtime options for the removal workflow.
 * 
 * @returns {{ok: boolean, error?: {message: string}}} Returns an object indicating whether the binding succeeded.
 */
export function bindRemovePositionsButton(elementId, positionsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}){
    // helper for the fail
    const functionName = "bindRemovePositionsButton";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    // validate string parameters
    if (!isNonEmptyString(positionsTableId)) return fail(`positionsTableId must be a non-empty string.`);
    if (!isNonEmptyString(elementId)) return fail(`elementId must be a non-empty string.`);

    positionsTableId = positionsTableId.trim();
    elementId = elementId.trim();

    // validate object parameters
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!isObject(registry)) return fail(`registry must be an object.`);
    if (!isObject(tablesInformation)) return fail(`tablesInformation must be an object.`);
    if (!isObject(behaviors)) return fail(`behaviors must be an object.`);

    // check tableData
    if (!tableData || typeof tableData !== "object") return fail("invalid tableData (expected an object).");
    if (!isObject(tableData.views)) return fail("tableData.views must be an object.");
    if (!isObject(tableData.bases)) return fail("tableData.bases must be an object.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array of operations.");

    // check tableStates has positionsTableId
    if (!(positionsTableId in tablesStates)) return fail(`tablesStates must have a property with the id of the table (in this case ${positionsTableId}).`);

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");

     // check behaviors
     if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // check registry
    if (!registry || typeof registry.getGrid !== "function") return fail("invalid registry (expected an object with a getGrid function).");

    // guard the parameter that have a default value
    options = isObject(options) ? options : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    
    // get the element in the DOM
    const element = document.getElementById(elementId);
    if (!(element instanceof HTMLElement)) return fail(`No element found in the DOM with id ${elementId}.`);

    // bind the click event to the element
    element.addEventListener("click", async (e) => {
        try{
            // callback to remove the price change, unapply it and also refresh the table.
            await unwrap(onClickRemovePosition(e, positionsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
        } catch (error) {
            // this would be the place to LOG the error.
            console.error(`Error in [${functionName}]: ${error.message}`);
        }
    });

    return {ok: true};
};
