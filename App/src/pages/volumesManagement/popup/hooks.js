/**
 * Hooks used by the volumes management popup.
 */

import { unwrapSync, unwrap } from "../../../functions/utils.js"; 
import { 
    isObject, 
    isNonEmptyString,
    isValidMySQLDateString
} from "../../../functions/utilities/type_utilities.js";
import { checkSpecificNumberOfRowsSelected } from "../../../functions/utilities/grid_utilities.js"; 
import { renderPopUpHeaderAddVolumesToVehiclesPopUp } from "../../../functions/callbacks/actions/render_popup_callbacks.js";

/**
 * Callback that will be binded to the behavior of the + sign in the volumesManagement table to open the popup to insert a new budget scenario.
 * 
 * Callback will check if there is 1 row selected in the volumesManagement table, otherwise it will show an error an throw (returning a fail over the catch method).
 * Callback will render the header of the popup using the 'renderPopUpHeaderAddVolumesToVehiclesPopUp' function, passing the information of the selected row to render specific information in the header of the popup.
 * 
 * @param {MouseEvent} e MouseEvent from the click on the + sign in the volumesManagement table.
 * @param {String} popupContainerId id of the container that has the popup we want to render the herader of, inside.
 * @param {String} masterTableId id of the table that contains the budget scenarios (from the id we can get the name).
 * @param {Object} fieldSelector object that contains the fields that we want to render in the header and from which table. 
 * @param {Object} tablesStates object that contains the states of the tables and the operation buffer.
 * @param {Object} registry object that contains the functions with access to the tabulator grids corresponding to the tables.
 * @param {Object} cfg object that contains configuration for the header rendering and more things not used in this callback.
 * @param {Boolean} showBudgetScenarioInfo flag to indicate whether to show budget scenario information in the header.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard async result object with no data return.
 */
export async function onClickValidateSelectionRenderHeader(e, popupContainerId, masterTableId, fieldSelector, tablesStates, registry, cfg = {}, showBudgetScenarioInfo = true){
    // helper for the fail
    const functionName = 'onClickValidateSelectionRenderHeader';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error.'}`}});

    // event 
    e?.stopPropagation?.();
    e?.preventDefault?.();
    
    // validate the args
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    if (!isNonEmptyString(masterTableId)) return fail("masterTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // check tablesStates has a dateImported variable
    const dateImported = tablesStates.dateImported;
    if (!isValidMySQLDateString(dateImported)){
        const title = `Cannot insert new volumes`;
        const message = `Please select a date before trying to insert new volumes.`;
        const detail = `The date imported is not valid: "${dateImported}".`;

        await unwrap(window.api.showErrorDialog(message, detail, title));
        return {ok: false, error: {message: `Invalid date imported: "${dateImported}".`}}; 
    }

    // guard default parameters
    popupContainerId = popupContainerId.trim();
    masterTableId = masterTableId.trim();
    // guard optional parameters
    showBudgetScenarioInfo = typeof showBudgetScenarioInfo === "boolean" ? showBudgetScenarioInfo : true;
    cfg = isObject(cfg) ? cfg : {};

    const fieldSelectorTableIds = Object.keys(fieldSelector)
        .filter(isNonEmptyString)
        .map(tableId => tableId.trim());
    const selectionTableId = fieldSelectorTableIds.find(tableId => tableId !== masterTableId) ?? masterTableId;

    // check that there is just one row selected in the target table before rendering the header of the popup.
    try{
        // get if it is a match and also get the number of selected rows to give better feedback to the user.
        const {isMatch, numberOfSelectedRows} = unwrapSync(checkSpecificNumberOfRowsSelected(selectionTableId, registry, 1));

        if (!isMatch && numberOfSelectedRows === 0) {
            const message = `Please select one row in table "${selectionTableId}", corresponding to the IdDeftaParts you want to edit.`;
            const detail = `No rows selected.`;
            const title = `Error loading the insert popup`;

            await unwrap(window.api.showErrorDialog(message, detail, title));
            throw new Error("No rows selected");
        }; 

        if (!isMatch && numberOfSelectedRows > 1) {
            const message = `Please select only one row in table "${selectionTableId}", corresponding to the IdDeftaParts you want to edit.`;
            const detail = `Multiple rows selected: ${numberOfSelectedRows} rows are currently selected.`;
            const title = `Error loading the insert popup`;

            await unwrap(window.api.showErrorDialog(message, detail, title));
            throw new Error("Multiple rows selected");
        }; 


    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while validating the selection."}`
            }
        };
    };

    // render the header of the popup
    try{
        unwrapSync(renderPopUpHeaderAddVolumesToVehiclesPopUp(e, popupContainerId, fieldSelector, tablesStates, registry, cfg, showBudgetScenarioInfo));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while rendering the header of the popup."}`
            }
        }
    }

    return {ok: true}; 
}
