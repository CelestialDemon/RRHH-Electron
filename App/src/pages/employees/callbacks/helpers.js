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
 * Resolve a skill group id from the displayed skill group name.
 * 
 * @param {String} skillGroupTableId id of the skillGroups table inside tablesStates.
 * @param {String} skillGroupName displayed skill group name to search.
 * @param {Object} tablesStates object containing the current states of all tables.
 * 
 * @returns {{ok: true, data: Number | null} || {ok: false, error: {message: String}}} standard response object with the matching skillGroupId, or null when not found.
 * 
 */
export function getSkillGroupIdFromSkillGroupName(skillGroupTableId, skillGroupName, tablesStates) {
    // helper function for the fail
    const functionName = "getSkillGroupIdFromSkillGroupName";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error'}`}}); 

    // validate the inputs
    if (!isNonEmptyString(skillGroupTableId)) return fail("Invalid input: skillGroupTableId must be a non-empty string.");
    if (!isNonEmptyString(skillGroupName)) return fail("Invalid input: skillGroupName must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("Invalid input: tablesStates must be an object with an 'op' array.");

    // trim for safety 
    skillGroupTableId = skillGroupTableId.trim();
    skillGroupName = skillGroupName.trim();

    // validate that it has the cols
    const skillGroupTable = tablesStates[skillGroupTableId];
    if (!isArqueroTable(skillGroupTable)) return fail("Invalid input: skillGroupTableId must be an Arquero table.");
    const skillGroupCols = skillGroupTable.columnNames();

    // check that they contain the columns 
    if (!skillGroupCols.includes("skillGroupId")) return fail("Invalid input: skillGroupTable must have a 'skillGroupId' column.");
    if (!skillGroupCols.includes("skillGroup")) return fail("Invalid input: skillGroupTable must have a 'skillGroup' column.");
    
    // filter the table to get the matching row. Use objects() so Arquero does not
    // try to parse closed-over JS variables inside a table expression.
    let matchingRow;
    try {
        matchingRow = skillGroupTable.objects().filter(row =>
            valuesMatch(row?.skillGroup, skillGroupName)
        );
    } catch (err) {
        return fail(`Could not filter skillGroupTable. ${err?.message ?? "Unknown error"}`);
    }

    // if there are more than one matching row, return an error
    if (matchingRow.length > 1) return fail(`Multiple matching skill groups found for skillGroupName: ${skillGroupName}.`);
    // if there are no matching rows, return null
    if (matchingRow.length === 0) return {ok: true, data: null}; 

    const skillGroupIdRaw = matchingRow[0].skillGroupId;
    if (!isNonEmptyString(skillGroupIdRaw) && !isNumeric(skillGroupIdRaw)) {
        return fail(`Invalid data: skillGroupId must be a non-empty string or a number. Found: ${skillGroupIdRaw}`);
    }

    const skillGroupId = Number(skillGroupIdRaw);
    if (!Number.isFinite(skillGroupId)) return fail(`Invalid data: skillGroupId must be convertible to a finite number. Found: ${skillGroupIdRaw}`);

    return {ok: true, data: skillGroupId};
}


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
