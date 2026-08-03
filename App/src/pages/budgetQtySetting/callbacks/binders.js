/**
 * 
 * Module with specific binders for the popUp of the budget quantity setting page:
 * 
 */

import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { isObject, isNumeric, isString, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { onClickRemoveBudgetQtyChange } from "./callbacks.js";


export function bindRemoveBudgetQtyChangeButton(elementId, budgetQtyChangesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}){
    // helper for the fail
    const functionName = "bindRemoveBudgetQtyChangeButton";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    // validate string parameters
    if (!isNonEmptyString(budgetQtyChangesTableId)) return fail(`budgetQtyChangesTableId must be a non-empty string.`);
    if (!isNonEmptyString(elementId)) return fail(`elementId must be a non-empty string.`);

    budgetQtyChangesTableId = budgetQtyChangesTableId.trim();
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

    // check tableStates has budgetQtyChangesTableId
    if (!(budgetQtyChangesTableId in tablesStates)) return fail(`tablesStates must have a property with the id of the table (in this case ${budgetQtyChangesTableId}).`);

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
            // callback to remove the qty change, unapply it and also refresh the table.
            await unwrap(onClickRemoveBudgetQtyChange(e, budgetQtyChangesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
        } catch (error) {
            // this would be the place to LOG the error.
            console.error(`Error in [bindRemoveBudgetQtyChangeButton]: ${error.message}`);
        }
    });

    return {ok: true};
};