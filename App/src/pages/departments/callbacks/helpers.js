/** 
 * 
 * Helper functions for the callbacks in the skills page.
 * 
 */

import { 
    isNonEmptyString, 
    isNumeric, 
    isObject,
    isArqueroTable, 
    valuesMatch 
} from "../../../functions/utilities/type_utilities.js";


/**
 * Helper function to check if a value already exists in a given field of a table.
 * @param {*} tableId id of the table to check
 * @param {*} fieldName name of the field where we want to search
 * @param {*} value value that we want to search the existance of inside the field
 * @param {*} tablesStates object containing the current states of all tables
 * @returns {{ok: true, data: boolean} || {ok: false, error: {message: string}}} standard response object indicating if the value exists or not.
 */
export function valueAlreadyExistsOnTableField(tableId, fieldName, value, tablesStates) {
    // helper function for the fail
    const functionName = "valueAlreadyExistsOnTableField";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error'}`}});

    // validate the inputs
    if (!isNonEmptyString(tableId)) return fail("Invalid input: tableId must be a non-empty string.");
    if (!isNonEmptyString(fieldName)) return fail("Invalid input: fieldName must be a non-empty string.");
    if (!isNonEmptyString(value) && !isNumeric(value)) return fail("Invalid input: value must be a non-empty string or a number.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("Invalid input: tablesStates must be an object with an 'op' array.");

    // trim for safety
    tableId = tableId.trim();
    fieldName = fieldName.trim();
    value = isNonEmptyString(value) ? value.trim() : value;

    // get the table from the tablesStates  
    const table = tablesStates[tableId];

    // validate as an arquero table
    if (!isArqueroTable(table)) return fail(`Invalid input: tablesStates["${tableId}"] must be an Arquero table.`);

    const tableColumns = table.columnNames();
    if (!tableColumns.includes(fieldName)) return fail(`Invalid input: table "${tableId}" must have a "${fieldName}" column.`);

    // check if the value already exists in the table
    let valueExists;
    try {
        valueExists = table.objects().some(row => valuesMatch(row?.[fieldName], value));
    } catch (err) {
        return fail(`Could not scan table "${tableId}" field "${fieldName}". ${err?.message ?? "Unknown error"}`);
    }


    return {ok: true, data: valueExists};
}
