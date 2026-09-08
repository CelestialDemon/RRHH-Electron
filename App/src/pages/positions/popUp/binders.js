import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import { unwrapSync } from "../../../functions/utils.js";
import { isObject, isNonEmptyString, isArqueroTable } from "../../../functions/utilities/type_utilities.js";
import { onPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu } from "./callbacks.js";

/**
 * Bind plant checkbox changes to department filtering. The standard field
 * binder opens/closes the menu; checkbox changes keep it open for multiselection.
 * @param {string} plantCodeFieldId Plant field wrapper id.
 * @param {string} departmentNameDropdownId Dependent dropdown id.
 * @param {string} departmentsTableId Loaded departments table id.
 * @param {object} binderContext Shared field binder arguments.
 * @param {object} cfg Plant field render/dynamics configuration.
 * @param {object} departmentCfg Department field render/dynamics/events configuration.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function bindPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu(plantCodeFieldId, departmentNameDropdownId, departmentsTableId, binderContext, cfg = {}, departmentCfg = {}) {
    const fail = (message) => ({ok: false, error: {message: `Error in [bindPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu]: ${message}`}});
    if (![plantCodeFieldId, departmentNameDropdownId, departmentsTableId].every(isNonEmptyString)) return fail("Field and table ids must be non-empty strings.");
    if (!isObject(binderContext)) return fail("binderContext must be an object.");
    const {tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options} = binderContext;
    if (!isObject(tablesStates) || !isArqueroTable(tablesStates[departmentsTableId.trim()])) return fail("The departments table must be loaded.");
    if (!(document.getElementById(departmentNameDropdownId.trim()) instanceof HTMLElement)) return fail("The department dropdown must be rendered before binding.");
    cfg = isObject(cfg) ? cfg : {};
    departmentCfg = isObject(departmentCfg) ? departmentCfg : {};
    const field = document.getElementById(plantCodeFieldId.trim());
    if (!(field instanceof HTMLElement)) return fail("The plant field must be rendered before binding.");

    const binding = bindFieldInput(tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, {
        ...cfg,
        render: {...cfg.render, fieldInput: {...cfg.render?.fieldInput, id: plantCodeFieldId.trim()}},
        events: {}
    });
    if (!binding.ok) return binding;
    const dropdown = field.querySelector("div.dropdown");
    if (!(dropdown instanceof HTMLElement)) return fail("The plant dropdown must be rendered before binding.");
    if (dropdown.dataset.boundPlantCheckboxes === "true") return {ok: true};
    // Native change runs after clicks on either the checkbox or its label,
    // and also handles toggling a focused checkbox with the keyboard.
    dropdown.addEventListener("change", event => {
        if (!(event.target instanceof HTMLInputElement) || event.target.type !== "checkbox") return;
        try {
            unwrapSync(onPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu(
                event, departmentNameDropdownId.trim(), departmentsTableId.trim(), tablesStates, binderContext, departmentCfg
            ));
        } catch (err) {
            console.error(`Error updating position departments: ${err?.message ?? "Unknown error"}`);
        }
    });
    dropdown.dataset.boundPlantCheckboxes = "true";
    return {ok: true};
}
