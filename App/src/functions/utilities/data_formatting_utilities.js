import { isNonEmptyString, isString } from "./type_utilities.js";

/**
 * Function to format the indexes of the competence matrix grid.
 * 
 * Converts from: "accountant responsible" to "accountant-responsible"
 * 
 * @param {any} input input 
 */
export function formatToGridIndexString(input){
    input = isString(input)? input.trim() : String(input);
    if (input.length === 0) throw new Error("Input cannot be an empty string.");

    return input.toLowerCase().replace(/ /g, '-');
};