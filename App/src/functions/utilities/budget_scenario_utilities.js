/**
 * 
 * Module that will contain utility functions related to the budget scenarios
 * 
 */

import { isBoolean, isNonEmptyString, isNumeric, isObject } from "./type_utilities.js";


/**
 * Helper function that checks if the selected budget scenario is valid and open, based on the tables states passed as parameter.
 * 
 * Helper function will be called before executing any the callbacks that generate modifications on the budget scenario.
 * 
 * @param {Object} tablesStates Object that contains the operation buffer and states of the tables and the budget scenario state.
 *  
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard response for sync function, with ok true if the budget scenario is valid and open, or ok false with the error message if not.
 */
export function checkBudgetScenarioIsValidAndOpen(tablesStates){
    // helper function for the fail
    const functionName = "checkBudgetScenarioIsValidAndOpen";
    const fail =  (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error'}`}});

    // validate tablesStates
    if (!isObject(tablesStates)) return fail("Invalid tablesStates parameter. It should be an object.");
    if (!('idBudget' in tablesStates) || !('isScenarioOpen' in tablesStates)) return fail("Invalid tablesStates object. It should have the properties 'idBudget' and 'isScenarioOpen'.");

    // validate both
    if (!isBoolean(tablesStates.isScenarioOpen)) return fail("Invalid tablesStates.isScenarioOpen property. It should be a boolean.");
    if (!tablesStates.isScenarioOpen) return fail("The selected budget scenario is closed. Please select an open scenario to perform this action.");
    if (!isNumeric(tablesStates.idBudget) && !isNonEmptyString(tablesStates.idBudget)) return fail("Invalid tablesStates.idBudget property. It should be a numeric value or string convertible.");
    
    // try to convert idBudget to number if it's a string
    try{
        if (!isNumeric(tablesStates.idBudget)) tablesStates.idBudget = Number(tablesStates.idBudget);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: tablesStates.idBudget should be convertible to a number.`
            }
        };
    };

    return {ok: true};
};
