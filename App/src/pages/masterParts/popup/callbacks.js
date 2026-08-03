/**
 * Callback helpers for the master parts page.
 */

import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { isObject, isString, isNumeric, isBoolean, isArqueroTable, isNonEmptyArqueroTable, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { makeLogTextContentOp, makeRemoveTextContentOp} from "../../../functions/operations/generation/visual_ops.js";
import { makeAddClassOp, makeRemoveClassOp } from "../../../functions/operations/generation/class_ops.js";
import { createOperationGroupId } from "../../../functions/utilities/operation_utilities.js";

// class to toggle if it is missing a field that we want to fill with the field linker.
const MISSING_FIELD_CLASS = "missing-field";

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
 * Reads filter values from the popup form, applies those values to one or more
 * Arquero tables, and copies the first matching row back into the configured
 * popup fields while recording the generated text-content operations.
 *
 * Expected instruction shape:
 * {
 *   tableIdA: ['FieldA', 'FieldB'],
 *   tableIdB: ['FieldC'],
 *   fieldsToFill: ['TargetFieldA', 'TargetFieldB']
 * }
 *
 * Each table entry lists the popup field names used to build equality filters
 * for that table. `fieldsToFill` lists the popup field names that should be
 * updated from the merged first-row results of the filtered tables. If the final result values
 * does not have a field from fieldsToFill, that field is set to "" (we just empty it).
 *
 * @param {MouseEvent} e Click event that triggers the autofill behavior.
 * @param {Object<string, string[]>} filterAndFillInstructions Mapping of table
 * ids to field names used for filtering, plus a `fieldsToFill` array.
 * @param {Array} filterAndFillInstructions.tableId Array of field names to use as filters for the table with that id.
 * @param {Array} filterAndFillInstructions.fieldsToFill Array of field names to fill in the popup with the results.
 * @param {string} popupSelector Selector for the popup container.
 * @param {string} fieldInputSelector Selector used to locate popup field wrappers.
 * @param {string} fieldInputInputSelector Selector used to locate each field input.
 * @param {Object} tablesStates State container with Arquero tables and operation helpers.
 * @param {string|null} [groupId=null] Existing operation group id. A new one is generated when omitted.
 * @returns {{ok: true} | {ok: false, error: {message: string}}} Standard callback result object.
 */
export async function onClickFieldLinkerMasterParts(e, filterAndFillInstructions, popupSelector, fieldInputSelector, fieldInputInputSelector, tablesStates, groupId = null){
    // helper for the fail
    const functionName = 'onClickFieldLinkerMasterParts';
    const fail = (msg) => ({ok: false, error: {message: `Error caught in ${functionName}: ${msg?? 'Unknown error'}`}});

    try{
        e?.preventDefault?.();
        e?.stopPropagation?.();

        if (!isObject(filterAndFillInstructions)) return fail('filterAndFillInstructions should be an object.');
        if (!isNonEmptyString(popupSelector)) return fail('popupSelector should be a non-empty string.');
        if (!isNonEmptyString(fieldInputSelector)) return fail('fieldInputSelector should be a non-empty string.');
        if (!isNonEmptyString(fieldInputInputSelector)) return fail('fieldInputInputSelector should be a non-empty string.');
        if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== 'function') {
            return fail('tablesStates should be a standard tablesStates object.');
        }

        // get the popup element.
        const popupElement = document.querySelector(popupSelector.trim());
        if (!popupElement || !(popupElement instanceof HTMLElement)) return fail('Popup element not found with the provided selector.');

        // get all the field input elements.
        const fieldInputElements = [...popupElement.querySelectorAll(fieldInputSelector.trim())]
            .filter(el => el instanceof HTMLElement);
        if (fieldInputElements.length === 0) return {ok: true};  // if there are no field input elements, we can consider that there is nothing to fill and just return ok.

        // if we didn't pass a groupId, we just generate it.
        if (!isNonEmptyString(groupId)){
            groupId = createOperationGroupId();
        }
        if (!isNonEmptyString(groupId)) return fail('Operation group id could not be generated.');

        // get the tableIds from the instructions.
        const keys = Object.keys(filterAndFillInstructions).filter(isNonEmptyString).map(key => key.trim());
        let fieldsToFill = filterAndFillInstructions.fieldsToFill;
        const tableIds = keys.filter(key => key !== 'fieldsToFill');

        if (tableIds.length === 0) return {ok: true}; // if there are no tableIds, we can consider that there is nothing to filter and just return ok.
        if (!Array.isArray(fieldsToFill)) return fail('fieldsToFill should be an array.');
        fieldsToFill = fieldsToFill.filter(isNonEmptyString).map(x => x.trim());

        if (fieldsToFill.length === 0) return {ok: true}; // if there are no fields to fill, we can consider that there is nothing to fill and just return ok.

        // object with the tables
        const tables = {};
        for (const tableId of tableIds){
            // for each tableId, we get the corresponding table from tablesStates and check that it exists and is a valid arquero table. If it is, we add it to the tables object.
            let table = tablesStates[tableId];
            if (!table) return fail(`Table with id ${tableId} not found in tablesStates.`);
            if (!isArqueroTable(table)) return fail(`Table with id ${tableId} is not a valid arquero table.`);
            tables[tableId] = table;
        }

        // results of the first row after filtering each table according to the instructions.
        let results = {};

        // for each tableId, we filter the corresponding table in tablesStates and get the value to fill from the fill instructions.
        for (const tableId of tableIds){
            // generate the filterInstructions object for the current tableId.
            const filterInstructions = {};
            const table = tables[tableId];
            const columnNames = table.columnNames();
            if (!Array.isArray(columnNames)) return fail(`Table with id ${tableId} did not return a valid column list.`);
            const tableCols = new Set(columnNames);
            let fieldsToFilter = filterAndFillInstructions[tableId];

            if (!Array.isArray(fieldsToFilter)) return fail(`Filter instructions for tableId ${tableId} should be an array.`);
            fieldsToFilter = fieldsToFilter.filter(isNonEmptyString).map(x => x.trim());

            if (fieldsToFilter.length === 0) continue;

            // variables for the missing fields
            let hasMissingFields = false;
            let missingFields = [];

            // validate that all the fields we will use to filter exist in the table columns.
            for (const fieldName of fieldsToFilter){
                if (!tableCols.has(fieldName)) return fail(`Field ${fieldName} not found in table with id ${tableId}.`);
                const filterInputElement = fieldInputElements.find(el => el.dataset.fieldName === fieldName);

                if (!filterInputElement) return fail(`Filter input element for field ${fieldName} not found in the popup.`);
                const inputElement = filterInputElement.querySelector(fieldInputInputSelector.trim());
                if (!inputElement || !(inputElement instanceof HTMLInputElement)) return fail(`Input element for field ${fieldName} not found or is not an input element.`);
                const value = String(inputElement.value ?? '').trim();

                if (!isNonEmptyString(value)){
                    // check if the field element has the missing class already
                    if (!filterInputElement.classList.contains(MISSING_FIELD_CLASS)) filterInputElement.classList.add(MISSING_FIELD_CLASS);
                    missingFields.push(fieldName);
                    hasMissingFields = true;
                } else if (filterInputElement.classList.contains(MISSING_FIELD_CLASS)) {
                    filterInputElement.classList.remove(MISSING_FIELD_CLASS);
                }

                filterInstructions[fieldName] = value;
            };

            // if there are missing fields, just return true.
            if (hasMissingFields) {
                const message = `Please fill the following fields to use the field linker: \n- ${missingFields.join('\n- ')}.`;
                const detail = '';
                const title = 'Missing fields to use the linker';

                try{
                    if (typeof window !== 'undefined' && window?.api?.showErrorDialog) {
                        await unwrap(window.api.showErrorDialog(message, detail, title));
                    }
                }catch(_){}

                return { ok: true };
            }

            // filter the aqTable rows with the generated filterInstructions.
            const rows = table.objects().filter(row =>
                Object.entries(filterInstructions).every(([field, value]) =>
                    !isNonEmptyString(value) || String(row?.[field] ?? '').trim() === value
                )
            );
            if (rows.length === 0) continue;

            // put the first row of the filtered table in the results object.
            results = {...results, ...rows[0]};
        };


        // iterate over the field input elements and fill them with the corresponding.
        for (const fieldToFill of fieldsToFill){
            const fieldInputElement = fieldInputElements.find(el => el.dataset.fieldName === fieldToFill);
            if (!fieldInputElement) return fail(`Field input element for field ${fieldToFill} not found in the popup.`);
            const inputElement = fieldInputElement.querySelector(fieldInputInputSelector.trim());
            if (!inputElement || !(inputElement instanceof HTMLInputElement)) return fail(`Input element for field ${fieldToFill} not found or is not an input element.`);
            if (!isNonEmptyString(inputElement.id)) return fail(`Input element for field ${fieldToFill} does not have a valid id.`);

            const inputId = inputElement.id.trim();
            const oldValueRaw = String(inputElement.value ?? '');
            const newValueRaw = Object.prototype.hasOwnProperty.call(results, fieldToFill)
                ? String(results[fieldToFill] ?? '')
                : '';

            if (oldValueRaw === newValueRaw) {
                inputElement.dataset.value = newValueRaw;
                inputElement.dataset.displayValue = newValueRaw;
                continue; // if the value is the same, we can skip to the next fieldToFill.
            }

            // generate the operations to fill the input element with the new value.
            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail('Operation id could not be generated from tablesStates.');

            const op = newValueRaw.length === 0
                ? makeRemoveTextContentOp(inputId, groupId, opId, true)
                : makeLogTextContentOp(inputId, groupId, opId, newValueRaw, newValueRaw, oldValueRaw, oldValueRaw, true);
            if (!isObject(op)) return fail('Operation generated is not an object.');

            inputElement.value = newValueRaw; // fill the input element with the new value.
            inputElement.dataset.value = newValueRaw;
            inputElement.dataset.displayValue = newValueRaw;
            fieldInputElement.classList.remove(MISSING_FIELD_CLASS);
            tablesStates.op.push(op);
        };


        return {ok: true};
    }catch(err){
        return fail(err?.message ?? 'Unknown error executing the field linker.');
    }

};
