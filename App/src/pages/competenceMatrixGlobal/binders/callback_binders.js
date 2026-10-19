import {fail, unwrap} from "../../../functions/utils.js";
import {
    isNonEmptyString,
    isArqueroTable,
    isObject
} from "../../../functions/utilities/type_utilities.js";
import {createOperationGroupId} from "../../../functions/callbacks/actions/data_load_callbacks.js";

import {
    onClickPlantCodeCheckboxSelectors
} from "../callbacks/callbacks.js";


/**
 * Bind each plant checkbox to the employee-row visibility callback.
 *
 * @param {string} containerId Checkbox-menu container id.
 * @param {string} dtSupervisedPositionEmployeesSkillCurrentScoresTableId Employee-score table id.
 * @param {string} gridId Competence-matrix grid id.
 * @param {object} tablesStates Page table state and operation buffer.
 * @param {object} registry Grid registry.
 * @return {{ok: true} | {ok: false, error: {message: string}}}
 */
export function bindCheckBoxPlantSelector(
    containerId, 
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
    gridId, 
    tablesStates, 
    registry
){
    // define the function name for error messages
    const functionName = 'bindCheckBoxPlantSelector';

    // type validation
    if (!isNonEmptyString(containerId)) return fail(functionName, `containerId should be a non-empty string.`);
    if (!isNonEmptyString(dtSupervisedPositionEmployeesSkillCurrentScoresTableId)) return fail(functionName, `dtSupervisedPositionEmployeesSkillCurrentScoresTableId should be a non-empty string.`);
    if (!isNonEmptyString(gridId)) return fail(functionName, `gridId should be a non-empty string.`);

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail(functionName, `tablesStates should be an object with an 'op' array.`);
    if (!isObject(registry) || typeof registry.getGrid !== 'function') return fail(functionName, `registry should be an object with a 'getGrid' function.`);
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, `tablesStates should provide getOpCounter().`);

    // trim strings for safety
    containerId = containerId.trim();
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId = dtSupervisedPositionEmployeesSkillCurrentScoresTableId.trim();
    gridId = gridId.trim();

    // get the arquero tables
    const dtSupervisedPositionEmployeesSkillCurrentScoresTable = tablesStates[dtSupervisedPositionEmployeesSkillCurrentScoresTableId];

    // validate them as arquero tables
    if (!isArqueroTable(dtSupervisedPositionEmployeesSkillCurrentScoresTable)) return fail(functionName, `dtSupervisedPositionEmployeesSkillCurrentScoresTable should be a valid Arquero table.`);

    // check container
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)){
    return {
        ok: false, 
        error: {
        message: `Error in [bindCheckBoxColumner]: container with id "${containerId}" not found in the DOM`
        }
    };
    }; 

    // Get all checkable checkboxes inside this dropdown
    const columnSelectors = container.querySelectorAll('input[type="checkbox"]');

    const callbackContext = {
        competenceMatrixGridName: gridId,
        dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
        plantCodeSelectorContainerId: containerId,
        tablesStates,
        registry
    };

    // Bind once per checkbox; the native checkbox state has already changed
    // when this change event fires.
    for (let columnSelector of columnSelectors){
        const attr = `data-bound-change-plant-selector-${containerId}`;
        if (columnSelector.getAttribute(attr) === "true") continue;
        columnSelector.setAttribute(attr, "true");
        columnSelector.addEventListener('change', async (e) => {
            try {
                await unwrap(onClickPlantCodeCheckboxSelectors(
                    e,
                    callbackContext,
                    createOperationGroupId()
                ));
            } catch (err) {
                console.error(`Failed handling plant checkbox change: ${err?.message ?? "Unknown error"}`);
            }
        });
    }; 

  // return all went good
  return { ok:true }
}; 
