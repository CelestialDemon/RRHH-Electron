// Module to bind events directly assigned to the window 
// window.addEventListener()... not to an HTML element directly

import {unwrap, unwrapSync} from "../utils.js"; 
import { onSuppressRowKeydown } from "../callbacks/tables/grid_callbacks.js ";
import { isObject, isBoolean, isNumeric, isString, isNonEmptyString } from "../utilities/type_utilities.js";


/**
 * Binder to check for the args and bind the callback in the global scope.
 * 
 * Binder will add the 'onSuppressRowKeydown' callback to the 'keydown' event of the window object, 
   which will check if the key pressed is the 'Delete' key and if so, it will trigger the deletion 
   of the selected rows in the target table.
 * 
 * 
 * @param {MouseEvent} e Mouse event from the click that triggers the deletion of the row/rows.
 * @param {string} targetTableId id of the table in tablesStates that we want to modify by deleting a row/rows.
 * @param {object} tablesStates object that contains the state of the tables and the operation buffer.
 * @param {object} tableData object that contains the metadata of the base and view tables.
 * @param {object} registry object that contains all the functions to access the grid object with all the tabulator grids inside.
 * @param {object} tablesInformation object that contains all the information about the tables, including (key, columns, view, etc...)
 * @param {object} options object with the options for the function.
 * @param {boolean} options.instantCommit if true, the function will commit the transaction instantly after the deletion in the table. Default: false.
 * @param {boolean} options.showChangeDialogs if true, the function will show the dialogs of the commitments. Default: true.
 *  @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: string}}>} standard result for async function with no data return.
 */
export async function bindKeydownSuppressTableRow(targetTableId, tablesStates, tableData, registry, tablesInformation, options = {}) {
    // helper for the failing scenarios 
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindKeydownSuppressTableRow]: ${msg ?? "Unknown error"}`}});

    // validate the targetTableId
    // de-structure options to get the config.
    // guard the options 
    options = isObject(options) ? options : {};

    // validate the inputs it should have
    options.instantCommit = isBoolean(options.instantCommit) ? options.instantCommit : false;
    options.showChangeDialogs = isBoolean(options.showChangeDialogs) ? options.showChangeDialogs : true;

    // validate the variables 
    if (typeof targetTableId !== "string") return fail("targetTableId must be a string");
    if (!isObject(tablesStates)) return fail("tablesStates must be an object");
    if (!isObject(tableData)) return fail("tableData must be an object");
    if (!isObject(registry)) return fail("registry must be an object");
    if (!isObject(options)) return fail("options must be an object");

    // trim strings for safety
    targetTableId = targetTableId.trim();
    // check the length
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string");

    // tablesStates field validation
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array");
    if (!(targetTableId in tablesStates)) return fail(`tablesStates must have '${targetTableId}' field`);
    if (!( `Init${targetTableId}` in tablesStates)) return fail(`tablesStates must have 'Init${targetTableId}' field`);

    // tableData field validation
    if (!isObject(tableData.views) || !isObject(tableData.bases)) return fail("tableData must have views and bases fields as objects");

    // registry validation
    if (typeof registry.getGrid !== "function") return fail("registry must have getGrid method as key");

    // get the base table from the id.
    let targetTable = tablesStates[targetTableId];
    // get the init base table from the id 
    let initTargetTable = tablesStates[`Init${targetTableId}`];

    // validation of targetTable as an arquero table
    if (!targetTable || typeof targetTable.columnNames !== "function") return fail(`${targetTableId} must correspond to an Arquero table in tablesStates`);
    // validation of iniTargetTable as an arquero table
    if (!initTargetTable || typeof initTargetTable.columnNames !== "function") return fail(`Init${targetTableId} must correspond to an Arquero table in tablesStates`);

    // validation of tablesInformation for the targetTableId 
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object");
    if (!isObject(tablesInformation.tables)) return fail("tablesInformation must have a tables field as an object");

    // add the event listener to the window object for the keydown event.
    window.addEventListener("keydown", async (e) => {
        try{
            console.log(`Entered the callback for targetTableId: ${targetTableId}`);
            await unwrap(onSuppressRowKeydown(e, targetTableId, tablesStates, tableData, registry, tablesInformation, options));
        }catch(_){
            // here is where i may use a logger.
        }; 
    });

    // standard response for ok results.
    return {ok: true};

}
