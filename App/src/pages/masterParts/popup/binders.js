import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { isObject, isString, isNumeric, isBoolean, isArqueroTable, isNonEmptyArqueroTable, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { onClickFieldLinkerMasterParts } from "./callbacks.js";


/**
 * Returns a shallow copy that only keeps the requested object keys.
 *
 * @param {Object} obj
 * @param {string[]} keysToKeep
 * @returns {Object}
 */
function pickKeys(obj, keysToKeep) {
  const keep = new Set(keysToKeep);
  const out = {};
  for (const k in obj) {
    if (Object.hasOwn(obj, k) && keep.has(k)) {
      out[k] = obj[k];
    }
  }
  return out;
}



/**
 * Binds the 'onClickFieldLinkerMasterParts' on click to the elementId that we pass (used for the linked of the popup for registering 
 * new defta parts).
 * 
 * 
 * 
 * @param {String} elementId id of the element to which we want to bind the click event to.
 * @param {Object} filterAndFillInstructions object that contains the instructions for the filtering and filling of the field input
 * elements in the popup. 
 * @param {Array} filterAndFillInstructions.tableId Array of field names to use as filters for the table with that id.
 * @param {Array} filterAndFillInstructions.fieldsToFill Array of field names to fill in the popup with the results.
 * Expected instruction shape:
 * {
 *   tableIdA: ['FieldA', 'FieldB'],
 *   tableIdB: ['FieldC'],
 *   fieldsToFill: ['TargetFieldA', 'TargetFieldB']
 * }
 * @param {Object} tablesStates object that contains the state of the tables and the operations.
 * @param {Object} cfg configuration object for the binder, with the following optional properties.
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync function.
 */
export function bindFieldLinkerMasterParts(elementId, filterAndFillInstructions, tablesStates, cfg = {}){
    // helper for the fail
    const functionName = 'bindFieldLinkerMasterParts';
    const fail = (msg) => ({ok: false, error: {message: `Error caught in ${functionName}: ${msg?? 'Unknown error'}`}});
    
    // guard the parameters
    if (!isNonEmptyString(elementId)) return fail('Invalid elementId parameter');
    if (!isObject(filterAndFillInstructions)) return fail('Invalid filterAndFillInstructions parameter');
    if (!isObject(tablesStates)) return fail('Invalid tablesStates parameter');
    if (!Array.isArray(tablesStates.op)) return fail('Invalid tablesStates parameter: missing op array');

    // trim for safety
    elementId = elementId.trim();
    
    // guard the default parameters 
    cfg = isObject(cfg) ? cfg : {};
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    // get the selectors
    const popupSelector = isNonEmptyString(cfg.dynamics.popup?.selector) ? cfg.dynamics.popup.selector.trim() : 'div.popup';
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector.trim() : '.field-input';
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector.trim() : 'input';
    
    // get the element in the DOM
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) return fail(`No element found with id ${elementId}`);
    
    // get the tableIds 
    const tableIds = Object.keys(filterAndFillInstructions)
        .filter(isNonEmptyString)
        .map(k => k.trim())
        .filter(k => k !== 'fieldsToFill');
    if (tableIds.length === 0) return fail('No tableIds found in filterAndFillInstructions');

    const fieldsToFill = filterAndFillInstructions.fieldsToFill;
    if (!Array.isArray(fieldsToFill)) return fail('fieldsToFill should be an array.');
    const normalizedFieldsToFill = fieldsToFill.filter(isNonEmptyString).map(fieldName => fieldName.trim());
    if (normalizedFieldsToFill.length === 0) return fail('fieldsToFill should include at least one field.');

    const availableColumns = new Set();

    // iterate over them
    for (const tableId of tableIds){
        let table = tablesStates[tableId];
        if (!isArqueroTable(table)) return fail(`Invalid table for tableId ${tableId}`);
        const columnNames = table.columnNames();
        if (!Array.isArray(columnNames)) return fail(`Invalid column list for tableId ${tableId}`);

        for (const columnName of columnNames) availableColumns.add(columnName);

        const fieldsToFilter = filterAndFillInstructions[tableId];
        if (!Array.isArray(fieldsToFilter)) return fail(`Filter instructions for tableId ${tableId} should be an array.`);

        const normalizedFieldsToFilter = fieldsToFilter.filter(isNonEmptyString).map(fieldName => fieldName.trim());
        if (normalizedFieldsToFilter.length === 0) return fail(`Filter instructions for tableId ${tableId} should include at least one field.`);

        for (const fieldName of normalizedFieldsToFilter){
            if (!columnNames.includes(fieldName)) return fail(`Field ${fieldName} not found in table with id ${tableId}`);
        }
    };

    for (const fieldName of normalizedFieldsToFill){
        if (!availableColumns.has(fieldName)) return fail(`Field ${fieldName} from fieldsToFill was not found in any instruction table.`);
    }

    if (element.dataset.boundFieldLinkerMasterParts === 'true') return {ok: true};
    element.dataset.boundFieldLinkerMasterParts = 'true';
    
    // if everything is ok, we can bind the click event to the element.
    element.addEventListener('click', async (e) => {
        try{
            await unwrap(onClickFieldLinkerMasterParts(e, filterAndFillInstructions, popupSelector, fieldInputSelector, fieldInputInputSelector, tablesStates));
        } catch (error) {
            // place where I could use a logger.
            console.error(error);
            try{
                if (typeof window !== 'undefined' && window?.api?.showErrorDialog) {
                    await unwrap(window.api.showErrorDialog(
                        'The field linker could not be applied.',
                        error?.message ?? 'Unknown error',
                        'Field Linker'
                    ));
                }
            }catch(_){}
        }
    })

    return {ok: true};
    
}
