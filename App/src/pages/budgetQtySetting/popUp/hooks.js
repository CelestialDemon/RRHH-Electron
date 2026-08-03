import { isObject, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { unwrapSync } from "../../../functions/utils.js";
import { renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp } from "../../../functions/callbacks/actions/render_popup_callbacks.js";
import { checkBudgetScenarioIsValidAndOpen } from "../../../functions/utilities/budget_scenario_utilities.js";

/**
 * Callback that will be used as a hook.
 * Callback that will be binded to the behavior of the + sign in the dtBudgetManagement table to open the popup to insert a new budget scenario.
 *
 * Callback will check if there is 1 row selected in the dtBudgetManagement table, otherwise it will show an error an throw (returning a fail over the catch method).
 * Callback will render the header of the popup using the 'renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp' function, passing the information of the selected row to render specific information in the header of the popup.
 *
 * @param {MouseEvent} e MouseEvent from the click on the + sign in the dtBudgetManagement table.
 * @param {String} popupContainerId id of the container that has the popup we want to render the herader of, inside.
 * @param {String} budgetScenariosTableId id of the table that contains the budget scenarios (from the id we can get the name).
 * @param {Object} fieldSelector object that contains the fields that we want to render in the header and from which table.
 * @param {Object} tablesStates object that contains the states of the tables and the operation buffer.
 * @param {Object} registry object that contains the functions with access to the tabulator grids corresponding to the tables.
 * @param {Object} cfg object that contains configuration for the header rendering and more things not used in this callback.
 * @param {Boolean} showBudgetScenarioInfo flag to indicate whether to show budget scenario information in the header.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard async result object with no data return.
 */
export async function onClickRenderHeader(e, popupContainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg = {}, showBudgetScenarioInfo = true){
    // helper for the fail
    const functionName = 'onClickRenderHeader';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error.'}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // validate the args
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // guard default parameters
    popupContainerId = popupContainerId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();
    // guard optional parameters
    showBudgetScenarioInfo = typeof showBudgetScenarioInfo === "boolean" ? showBudgetScenarioInfo : true;
    cfg = isObject(cfg) ? cfg : {};

    // before rendering or showing anything, we need to validate that there is a budgetScenarioId in the tablesStates and
    // that the budget scenario is open.
    try{
        unwrapSync(checkBudgetScenarioIsValidAndOpen(tablesStates));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while validating the budget scenario selection."}`
            }
        }
    };

    // render the header of the popup
    try{
        unwrapSync(renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp(e, popupContainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg, showBudgetScenarioInfo));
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
