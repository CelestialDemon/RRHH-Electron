/**
 * Page-specific selector callbacks for the global competence matrix.
 * Department selection rebuilds the source tables and matrix; plant
 * checkboxes only control which employee rows remain visible.
 */

import {
    isArqueroTable,
    isNonEmptyString,
    isNumeric,
    isObject,
    isString,
    isTabulatorGrid
} from "../../../functions/utilities/type_utilities.js";
import * as utils from "../../../functions/utils.js";
import * as aqPipelines from "../../../functions/arquero_pipelines.js";
import * as renderCallbacks from "../../../functions/callbacks/actions/render_callbacks.js";
import { onClickDropdownMenuInputField } from "../../../functions/callbacks/actions/formulary_callbacks.js";
import { bindGridBehaviors } from "../../../functions/callbacks/tables/grid_binder.js";
import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import { applyFilterOperations, applyGridFilters } from "../../../functions/operations/application/operation_application.js";
import { allLoadOperationTypes } from "../../../functions/operations/generation/all_operation_types.js";
import { makeSetCellFilterToTargetTableOp } from "../../../functions/operations/generation/filter_ops.js";
import { 
    makeToggleClassOp
} from "../../../functions/operations/generation/class_ops.js";
import {
    makeSetGridFilterOp,
    makeClearGridFilterOp,
    makeGridCreationOperationFromCallback
} from "../../../functions/operations/generation/grid_ops.js";
import { resolvePendingChangesBeforeTransition } from "../../../functions/callbacks/actions/commit_callbacks.js";
import { renderCompetenceMatrixToContainer } from "../helpers/helpers.js";
import { formatToGridIndexString } from "../../../functions/utilities/data_formatting_utilities.js";
import { renderHTMLCheckboxColumnSelector } from "./render_callbacks.js";
import {
    bindCheckBoxPlantSelector
} from "../binders/callback_binders.js";

const PLANT_CODE_FIELD = "plantCode";
const DEPARTMENT_NAME_FIELD = "departmentName";
const behaviorBoundGrids = new WeakSet();
const fail = utils.fail;
const failCatch = utils.failCatch;

/**
 * Validate a required string and return it without surrounding whitespace.
 *
 * @param {*} value Value to validate.
 * @param {string} variableName Name used in the validation error.
 * @returns {string} The trimmed string.
 * @throws {Error} When `value` is not a non-empty string.
 */
function normalizeRequiredString(value, variableName) {
    if (!isNonEmptyString(value)) throw new Error(`${variableName} must be a non-empty string.`);
    return value.trim();
}


/**
 * Safely read the column names from an Arquero table.
 *
 * @param {*} table Candidate Arquero table.
 * @returns {string[]} Column names, or an empty array for an invalid table.
 */
function getColumnNames(table) {
    return isArqueroTable(table) && typeof table.columnNames === "function"
        ? table.columnNames()
        : [];
}


/**
 * Collect distinct, non-empty text representations from one table column.
 * Values keep their original table order; non-string/non-numeric values and
 * duplicates are omitted.
 *
 * @param {*} table Arquero table containing the source values.
 * @param {string} fieldName Column whose values should be collected.
 * @returns {{ok: true, data: string[]} | {ok: false, error: {message: string}}}
 *     A result containing the unique trimmed values, or a validation error.
 */
function getUniqueTextValues(table, fieldName) {
    const functionName = "getUniqueTextValues";
    const fail = utils.fail;

    if (!isArqueroTable(table)) return fail(functionName, "table must be a valid Arquero table.");
    if (!isNonEmptyString(fieldName)) return fail(functionName, "fieldName must be a non-empty string.");

    fieldName = fieldName.trim();
    if (!getColumnNames(table).includes(fieldName)) {
        return fail(functionName, `The table does not include column "${fieldName}".`);
    }

    const values = [];
    const seen = new Set();
    for (const rawValue of table.array(fieldName)) {
        if (!(isString(rawValue) || isNumeric(rawValue))) continue;
        const value = String(rawValue).trim();
        if (!value || seen.has(value)) continue;
        seen.add(value);
        values.push(value);
    }

    return {ok: true, data: values};
}


/**
 * Choose the dependencies used when binding a rendered selector.
 * An explicitly supplied, non-empty context takes precedence over the context
 * stored in the selector configuration.
 *
 * @param {*} bindingContext Explicit binding dependencies.
 * @param {Object} cfg Selector configuration that may contain `bindingContext`.
 * @returns {Object} The resolved binding context, or an empty object.
 */
function resolveBindingContext(bindingContext, cfg) {
    if (isObject(bindingContext) && Object.keys(bindingContext).length > 0) {
        return bindingContext;
    }
    return isObject(cfg?.bindingContext) ? cfg.bindingContext : {};
}


/**
 * Connect a newly rendered selector to the shared field-input behavior.
 * Binding is skipped when `cfg.bind` is explicitly `false`.
 *
 * @param {Object} tablesStates Current table state and operation buffer.
 * @param {Object} cssClasses CSS class configuration passed to the binder.
 * @param {Object} options Runtime options passed to the binder.
 * @param {Object} cfg Selector render/binding configuration.
 * @param {Object} bindingContext Table metadata, behavior definitions, and registry.
 * @returns {*} The shared binder's result, or `{ok: true}` when binding is disabled.
 */
function bindRenderedSelector(tablesStates, cssClasses, options, cfg, bindingContext) {
    if (cfg?.bind === false) return {ok: true};

    const context = resolveBindingContext(bindingContext, cfg);
    return bindFieldInput(
        tablesStates,
        context.tablesInformation,
        context.tableData,
        context.behaviors,
        context.registry,
        cssClasses,
        options,
        cfg
    );
}


/**
 * Render a dropdown selector from the unique values of an Arquero column, add
 * it to its container, and bind its interactions. If rendering or binding
 * fails, the newly created element is removed and the previous selector is
 * restored when possible.
 *
 * @param {Object} params Selector rendering parameters.
 * @param {string} params.functionName Caller name used in error messages.
 * @param {string} params.label Visible selector label.
 * @param {string} params.fieldName Source table column shown by the selector.
 * @param {string} params.containerId ID of the element that receives the selector.
 * @param {string} params.sourceTableId Key of the source table in `tablesStates`.
 * @param {Object} params.tablesStates Current tables and operation state.
 * @param {Object} params.cssClasses CSS class configuration.
 * @param {Object} params.options Runtime rendering options.
 * @param {Object} params.cfg Selector render/binding configuration.
 * @param {Object} params.bindingContext Dependencies required by the binder.
 * @param {*} [params.sourceTableOverride] Optional Arquero table used instead of
 *     `tablesStates[sourceTableId]`, such as departments filtered by plant.
 * @returns {{ok: true, data: HTMLElement} | {ok: false, error: {message: string}}}
 *     The rendered selector or a normalized failure result.
 */
function renderSelector({
    functionName,
    label,
    fieldName,
    containerId,
    sourceTableId,
    tablesStates,
    cssClasses,
    options,
    cfg,
    bindingContext,
    sourceTableOverride
}) {

    const fail = utils.fail;

    try {
        containerId = normalizeRequiredString(containerId, "containerId");
        sourceTableId = normalizeRequiredString(sourceTableId, "sourceTableId");
    } catch (err) {
        return fail(functionName, err?.message);
    }

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "tablesStates must include an operation buffer and getOpCounter().");
    }
    if (!isObject(cfg)) return fail(functionName, "cfg must be an object.");

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) {
        return fail(functionName, `No HTML container was found with id "${containerId}".`);
    }

    if (sourceTableOverride != null && !isArqueroTable(sourceTableOverride)) {
        return fail(functionName, "sourceTableOverride must be an Arquero table when provided.");
    }

    const sourceTable = isArqueroTable(sourceTableOverride)
        ? sourceTableOverride
        : tablesStates[sourceTableId];
    if (!isArqueroTable(sourceTable)) {
        return fail(functionName, `tablesStates["${sourceTableId}"] must be a valid Arquero table.`);
    }

    let dropdownValues;
    try {
        dropdownValues = utils.unwrapSync(getUniqueTextValues(sourceTable, fieldName));
    } catch (err) {
        return fail(functionName, err?.message);
    }
    if (dropdownValues.length === 0) {
        return fail(functionName, `No valid values were found for "${fieldName}".`);
    }

    const fieldInputId = cfg?.render?.fieldInput?.id;
    if (!isNonEmptyString(fieldInputId)) {
        return fail(functionName, "cfg.render.fieldInput.id must be a non-empty string.");
    }

    const existingCandidate = document.getElementById(fieldInputId.trim());
    if (existingCandidate instanceof HTMLElement && !container.contains(existingCandidate)) {
        return fail(
            functionName,
            `The selector id "${fieldInputId.trim()}" is already used outside container "${containerId}".`
        );
    }

    const existingFieldInput = existingCandidate instanceof HTMLElement
        ? existingCandidate
        : null;
    let renderedInputField = null;
    try {
        if (existingFieldInput instanceof HTMLElement && container.contains(existingFieldInput)) {
            existingFieldInput.remove();
        }

        renderedInputField = utils.unwrapSync(
            renderCallbacks.renderInputFieldManually(label, dropdownValues, cfg)
        );
        if (!(renderedInputField instanceof HTMLElement)) {
            throw new Error("renderInputFieldManually did not return an HTMLElement.");
        }

        renderedInputField.dataset.sourceTableId = sourceTableId;
        renderedInputField.dataset.sourceFieldName = fieldName;
        renderedInputField.dataset.fieldName = fieldName;

        const input = renderedInputField.querySelector("input");
        if (input instanceof HTMLInputElement) {
            input.readOnly = true;
            input.dataset.sourceTableId = sourceTableId;
            input.dataset.sourceFieldName = fieldName;
            input.dataset.fieldName = fieldName;
        }

        container.appendChild(renderedInputField);
        utils.unwrapSync(bindRenderedSelector(
            tablesStates,
            isObject(cssClasses) ? cssClasses : {},
            isObject(options) ? options : {},
            cfg,
            bindingContext
        ));

        return {ok: true, data: renderedInputField};
    } catch (err) {
        if (renderedInputField instanceof HTMLElement && container.contains(renderedInputField)) {
            renderedInputField.remove();
        }
        if (existingFieldInput instanceof HTMLElement && !container.contains(existingFieldInput)) {
            container.appendChild(existingFieldInput);
        }
        return utils.failCatch(functionName, err?.message ?? "Could not render and bind the selector.");
    }
}



/**
 * Function should be able to render, on the click of a checkbox, the plant code selector.
 * 
 * NOTE: tables should have already been filtered by the position name before reaching this function, this is crucial for the correct rendering of the plant code selector.
 */
function renderPlantCodeCheckboxSelector(
    plantCodeSelectorContainerId,
    dtSupervisedPositionRequirementSkillsTableId,
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
    competenceMatrixGridName,
    tablesStates,
    registry,
    cssClasses = {}
){
    const functionName = "renderPlantCodeCheckboxSelector";
    const fail = utils.fail;
    const failCatch = utils.failCatch;

    // get the checkbox container element
    const plantCodeCheckboxContainer = document.getElementById(plantCodeSelectorContainerId);
    if (!plantCodeCheckboxContainer) {
        return fail(functionName, "Checkbox container not found.");
    };

    // validate the position name
    if (!isNonEmptyString(plantCodeSelectorContainerId)) return fail(functionName, "Plant code checkbox container ID must be a non-empty string.");
    if (!isNonEmptyString(dtSupervisedPositionRequirementSkillsTableId)) return fail(functionName, "Supervised position requirement skills table ID must be a non-empty string.");
    if (!isNonEmptyString(dtSupervisedPositionEmployeesSkillCurrentScoresTableId)) return fail(functionName, "Supervised position employees skill current scores table ID must be a non-empty string.");
    if (!isNonEmptyString(competenceMatrixGridName)) return fail(functionName, "Competence matrix grid name must be a non-empty string.");

    // trim for safety
    plantCodeSelectorContainerId = plantCodeSelectorContainerId.trim();
    dtSupervisedPositionRequirementSkillsTableId = dtSupervisedPositionRequirementSkillsTableId.trim();
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId = dtSupervisedPositionEmployeesSkillCurrentScoresTableId.trim();
    competenceMatrixGridName = competenceMatrixGridName.trim();

    // validate the objects
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail(functionName, "Tables states must be an object with an 'op' array.");

    // trim all string inputs
    plantCodeSelectorContainerId = plantCodeSelectorContainerId.trim();
    dtSupervisedPositionRequirementSkillsTableId = dtSupervisedPositionRequirementSkillsTableId.trim();

    // tables should already be filtered actually.
    const table = tablesStates[dtSupervisedPositionRequirementSkillsTableId];
    if (!isArqueroTable(table)) return fail(functionName, "Supervised position requirement skills table must be a valid Arquero table.");

    // get the unique columns in the position name.
    let uniquePlantCodes;
    try{
        uniquePlantCodes = utils.unwrapSync(getUniqueTextValues(
            table,
            PLANT_CODE_FIELD
        ));
    }catch(error){return failCatch(functionName, error?.message?? 'Error getting unique plant codes.');}

    // with these values, I need the rendering of the columns selector next to the selection of the dropdown menu inside the top toolbar.
    // render the plant code checkbox selector
    try{
        // render the selector element
        utils.unwrapSync(renderHTMLCheckboxColumnSelector(
            uniquePlantCodes,
            plantCodeSelectorContainerId,
            cssClasses?.classesMenu,
            "plant-code"
        ));
        // bind the callback on the change
        utils.unwrapSync(
            bindCheckBoxPlantSelector(
                plantCodeSelectorContainerId,
                dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
                competenceMatrixGridName,
                tablesStates,
                registry
            )
        );
    }catch(err){
        return failCatch(functionName, err?.message?? 'Error rendering plant code checkbox selector.');
    }

    return {ok: true};
}

/**
 * Render and bind the department-name selector using unique `departmentName`
 * values.
 *
 * @param {string} containerId ID of the selector's parent element.
 * @param {string} depTableName Department-table key in `tablesStates`.
 * @param {Object} tablesStates Current tables and operation state.
 * @param {Object} tablesInformation Metadata used by the input binder.
 * @param {Object} tableData Shared table data used by the input binder.
 * @param {Object} behaviors Field-input behavior definitions.
 * @param {Object} registry Grid/table registry.
 * @param {Object} [cssClasses={}] CSS class configuration.
 * @param {Object} [options={}] Runtime rendering options.
 * @param {Object} [cfg={}] Selector render/binding configuration.
 * @param {*} [sourceTableOverride=null] Optional Arquero source-table override.
 * @returns {{ok: true, data: HTMLElement} | {ok: false, error: {message: string}}}
 *     The rendered selector or a normalized failure result.
 */
export function renderDepartmentNameSelector(
    containerId,
    depTableName,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses = {},
    options = {},
    cfg = {},
    sourceTableOverride = null
) {
    return renderSelector({
        functionName: "renderDepartmentNameSelector",
        label: "Department Name",
        fieldName: DEPARTMENT_NAME_FIELD,
        containerId,
        sourceTableId: depTableName,
        tablesStates,
        cssClasses,
        options,
        cfg,
        bindingContext: {tablesInformation, tableData, behaviors, registry},
        sourceTableOverride
    });
}


/**
 * Resolve the native input nested inside a rendered field-input component.
 *
 * @param {string} fieldInputId ID of the outer field-input element.
 * @param {string} functionName Caller name used in error messages.
 * @returns {{ok: true, data: HTMLInputElement} | {ok: false, error: {message: string}}}
 *     The nested input or a normalized failure result.
 */
function getSelectorInput(fieldInputId, functionName) {
    if (!isNonEmptyString(fieldInputId)) {
        return fail(functionName, "field input id must be a non-empty string.");
    }

    const fieldInput = document.getElementById(fieldInputId.trim());
    if (!(fieldInput instanceof HTMLElement)) {
        return fail(functionName, `No field input was found with id "${fieldInputId}".`);
    }

    const input = fieldInput.querySelector("input");
    if (!(input instanceof HTMLInputElement)) {
        return fail(functionName, `No input was found inside "${fieldInputId}".`);
    }

    return {ok: true, data: input};
}


/**
 * Read the selected value from a dropdown click event. The function locates
 * the enclosing selectbox and option button, preferring its `data-value` over
 * its visible text.
 *
 * @param {Event} e Dropdown click event.
 * @param {string} functionName Caller name used in error messages.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}}
 *     The selected, trimmed value or a normalized failure result.
 */
function getClickedOptionValue(e, functionName) {
    const eventTarget = e?.target instanceof HTMLElement ? e.target : null;
    const currentTarget = e?.currentTarget instanceof HTMLElement ? e.currentTarget : null;
    const anchor = eventTarget || currentTarget;
    if (!(anchor instanceof HTMLElement)) {
        return fail(functionName, "Event target is not an HTMLElement.");
    }

    const selectbox = anchor.closest("div.selectbox")
        || currentTarget?.closest?.("div.selectbox")
        || (currentTarget?.matches?.("div.selectbox") ? currentTarget : null);
    if (!(selectbox instanceof HTMLElement)) {
        return fail(functionName, "The clicked selectbox could not be resolved.");
    }

    const button = anchor instanceof HTMLButtonElement
        ? anchor
        : (anchor.closest("button") || selectbox.querySelector("button"));
    if (!(button instanceof HTMLButtonElement)) {
        return fail(functionName, "The clicked dropdown button could not be resolved.");
    }

    const rawValue = isNonEmptyString(button.dataset?.value)
        ? button.dataset.value
        : button.textContent;
    if (!isNonEmptyString(rawValue)) {
        return fail(functionName, "The clicked dropdown option has no value.");
    }

    return {ok: true, data: rawValue.trim()};
}


/**
 * Validate and normalize the dependencies used by the global department
 * selector. Only the requirements and employee-score tables participate in
 * department filtering; plant selection is a grid-only visibility filter.
 *
 * @param {Object} context Raw callback context supplied by the page renderer.
 * @param {string} functionName Caller name used in error messages.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}}
 *     The normalized context, including the affected `tableIds`.
 */
function normalizeSelectorContext(context, functionName) {
    if (!isObject(context)) return fail(functionName, "context must be an object.");

    const stringFields = [
        "departmentNameFieldInputId",
        "plantCodeSelectorContainerId",
        "depTableName",
        "empTableName",
        "competenceMatrixContainerId",
        "competenceMatrixGridName"
    ];
    const normalized = {...context};
    try {
        for (const field of stringFields) {
            normalized[field] = normalizeRequiredString(context[field], `context.${field}`);
        }
    } catch (err) {
        return fail(functionName, err?.message);
    }

    const tablesStates = context.tablesStates;
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "context.tablesStates must include op and getOpCounter().");
    }

    const registry = context.registry;
    if (!isObject(registry) || typeof registry.getGridUnsafe !== "function" || typeof registry.setGrid !== "function") {
        return fail(functionName, "context.registry must expose getGridUnsafe() and setGrid().");
    }

    const tableIds = [
        normalized.depTableName,
        normalized.empTableName
    ];
    for (const tableId of tableIds) {
        const table = tablesStates[tableId];
        if (!isArqueroTable(table)) {
            return fail(functionName, `tablesStates["${tableId}"] must be a valid Arquero table.`);
        }
        const columns = getColumnNames(table);
        for (const field of [PLANT_CODE_FIELD, DEPARTMENT_NAME_FIELD]) {
            if (!columns.includes(field)) {
                return fail(functionName, `Table "${tableId}" does not include selector field "${field}".`);
            }
        }
    }

    normalized.tablesStates = tablesStates;
    normalized.registry = registry;
    normalized.tableIds = tableIds;
    normalized.cssClasses = isObject(context.cssClasses) ? context.cssClasses : {};
    normalized.options = isObject(context.options) ? context.options : {};
    normalized.bindingContext = isObject(context.bindingContext) ? context.bindingContext : {};
    normalized.cfgDepartmentNameSelector = isObject(context.cfgDepartmentNameSelector)
        ? context.cfgDepartmentNameSelector
        : {};

    return {ok: true, data: normalized};
}


/**
 * Create one exact-match filter operation per matrix source table. The
 * operations share a group ID so history/commit logic treats the selection as
 * one user action.
 *
 * @param {Object} context Normalized selector context.
 * @param {string} fieldName Column to filter (`plantCode` or `departmentName`).
 * @param {string} value Exact value required by the filter.
 * @param {string} groupId Operation group identifier.
 * @returns {{ok: true, data: Object[]} | {ok: false, error: {message: string}}}
 *     Generated filter operations or a normalized failure result.
 */
function makeExactFilterOperations(context, fieldName, value, groupId) {
    const functionName = "makeExactFilterOperations";
    if (!isNonEmptyString(groupId)) return fail(functionName, "groupId must be a non-empty string.");
    if (!isNonEmptyString(fieldName)) return fail(functionName, "fieldName must be a non-empty string.");
    if (!isNonEmptyString(value)) return fail(functionName, "value must be a non-empty string.");

    const operations = [];
    for (const tableId of context.tableIds) {
        const opId = context.tablesStates.getOpCounter();
        if (!isNumeric(opId)) return fail(functionName, "getOpCounter() must return a numeric id.");

        const operation = makeSetCellFilterToTargetTableOp(
            groupId.trim(),
            opId,
            context.depTableName,
            tableId,
            value,
            value,
            fieldName.trim()
        );
        if (!isObject(operation)) {
            return fail(functionName, `Could not create a filter operation for table "${tableId}".`);
        }
        operations.push(operation);
    }

    return {ok: true, data: operations};
}


/**
 * Create a shallow table-state snapshot in which selector filter operations
 * have been applied to every table used by the competence matrix. The original
 * state object and source tables are left in place for history/commit handling.
 *
 * @param {Object} context Normalized selector context.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}}
 *     Filtered state snapshot or a normalized failure result.
 */
function buildFilteredMatrixState(context) {
    const functionName = "buildFilteredMatrixState";
    const filteredState = {...context.tablesStates};

    try {
        for (const tableId of context.tableIds) {
            filteredState[tableId] = utils.unwrapSync(applyFilterOperations(
                context.tablesStates.op,
                tableId,
                context.tablesStates[tableId]
            ));
        }
    } catch (err) {
        return fail(functionName, err?.message ?? "Could not apply selector filters.");
    }

    return {ok: true, data: filteredState};
}


/**
 * Bind configured grid behaviors to a newly rendered competence matrix.
 * A WeakSet prevents the same grid instance from being bound more than once;
 * missing or disabled behavior configuration intentionally skips binding.
 *
 * @param {Object} context Normalized selector context and binding dependencies.
 * @param {Object} grid Newly rendered Tabulator grid instance.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Binding result.
 */
async function bindRenderedCompetenceMatrix(context, grid) {
    const functionName = "bindRenderedCompetenceMatrix";
    if (!grid || (typeof grid !== "object" && typeof grid !== "function")) {
        return fail(functionName, "grid must be a Tabulator instance.");
    }
    if (behaviorBoundGrids.has(grid)) return {ok: true};

    const behaviorConfig = context.bindingContext?.behaviors?.[
        context.competenceMatrixGridName
    ];
    if (!isObject(behaviorConfig) || behaviorConfig.enabled === false) {
        return {ok: true};
    }
    if (!isObject(behaviorConfig.profiles)) {
        return fail(functionName, "the competence-matrix behavior profiles are missing.");
    }
    if (!Array.isArray(behaviorConfig.bindings) || behaviorConfig.bindings.length === 0) {
        return fail(functionName, "the competence-matrix behavior bindings are missing.");
    }

    try {
        await utils.unwrap(bindGridBehaviors({
            profiles: behaviorConfig.profiles,
            bindings: behaviorConfig.bindings,
            registry: context.registry,
            env: {
                tableId: context.competenceMatrixGridName,
                sourceTableId: context.competenceMatrixGridName,
                tablesStates: context.tablesStates,
                tablesInformation: context.bindingContext.tablesInformation,
                tableData: context.bindingContext.tableData,
                registry: context.registry,
                options: context.options
            },
            context: `table:${context.competenceMatrixGridName}`
        }));
        behaviorBoundGrids.add(grid);
        return {ok: true};
    } catch (err) {
        return fail(functionName, err?.message ?? "Could not bind the matrix behaviors.");
    }
}


/**
 * Apply the current buffered selector filters, render the competence matrix
 * from the resulting table snapshot, and attach its configured behaviors.
 *
 * @param {Object} context Normalized selector context.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} 
 *     Result containing the rendered Tabulator grid.
 */
async function renderFilteredCompetenceMatrix(context) {
    const functionName = "renderFilteredCompetenceMatrix";
    try {
        const filteredState = utils.unwrapSync(buildFilteredMatrixState(context));
        const grid = utils.unwrapSync(renderCompetenceMatrixToContainer(
            context.depTableName,
            context.empTableName,
            context.competenceMatrixContainerId,
            context.competenceMatrixGridName,
            filteredState,
            context.registry,
            context.options
        ));
        await utils.unwrap(bindRenderedCompetenceMatrix(context, grid));
        return {ok: true, data: grid};
    } catch (err) {
        return fail(functionName, err?.message ?? "Could not render the filtered matrix.");
    }
}


/**
 * Commit editable operations before allowing a selector change. Selector
 * filters should not be applied while uncommitted matrix edits remain because
 * re-rendering would otherwise discard or obscure those edits.
 *
 * @param {Event} e Selection event forwarded to the shared commit callback.
 * @param {Object} context Normalized selector context.
 * @param {string} functionName Caller name used in error messages.
 * @returns {Promise<{ok: true, data: boolean} | {ok: false, error: {message: string}}>} 
 *     `data` is `true` only when no committable operations remain.
 */
async function commitPendingOperationsBeforeSelection(e, context, functionName) {
    try {
        await utils.unwrap(resolvePendingChangesBeforeTransition(
            e,
            context.tablesStates,
            context.bindingContext.tablesInformation
        ));
        return {ok: true, data: true};
    } catch (err) {
        return fail(
            functionName,
            `Could not resolve pending operations: ${err?.message ?? "Unknown error"}`
        );
    }
}


/**
 * Handle a plant-code dropdown selection and refresh all dependent UI/state.
 * Before changing filters, pending matrix edits are committed. The callback
 * then filters all matrix source tables by plant, rebuilds the department
 * selector with departments from that plant, automatically chooses its first
 * department, and re-renders the matrix. Operations and the old department
 * selector are restored if the update fails.
 *
 * The shared dropdown binder writes the clicked plant into its input and closes
 * the menu after this callback completes.
 *
 * @param {Event} e Click event from a plant dropdown option.
 * @param {Object} context Page state, table IDs, selector IDs, registry, and
 *     rendering/binding dependencies.
 * @param {string} groupId ID used to group the selection's history operations.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Selection result.
 */
export async function onClickPlantCodeCheckboxSelectors(e, context, groupId) {
    // define the functionName
    const functionName = "onClickPlantCodeCheckboxSelectors";

    const target = e?.target;
    if (!(target instanceof HTMLInputElement)) return fail(functionName, 'Event target must be an HTMLInputElement');
    const targetId = target.id;
    
    // unwrap the args from the context
    let {
        competenceMatrixGridName,
        dtSupervisedPositionEmployeesSkillCurrentScoresTableId, 
        plantCodeSelectorContainerId,
        tablesStates,
        registry
    } = isObject(context)? context: {}

    // validate the input args
    if (!isNonEmptyString(competenceMatrixGridName)) return fail(functionName, 'competenceMatrixGridName is required');
    if (!isNonEmptyString(dtSupervisedPositionEmployeesSkillCurrentScoresTableId)) return fail(functionName, 'dtSupervisedPositionEmployeesSkillCurrentScoresTableId is required');
    if (!isNonEmptyString(plantCodeSelectorContainerId)) return fail(functionName, 'plantCodeSelectorContainerId is required');
    if (!isNonEmptyString(groupId)) return fail(functionName, 'groupId is required');

    // validate objects
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail(functionName, 'tablesStates is required');
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, 'tablesStates.getOpCounter is required');
    if (!isObject(registry) || typeof registry.getGrid !== 'function') return fail(functionName, 'registry is required');
    if (!isNonEmptyString(targetId)) return fail(functionName, 'Checkbox input must have a non-empty id');

    // get the containers
    const plantCodeSelectorContainer = document.getElementById(plantCodeSelectorContainerId);
    if (!(plantCodeSelectorContainer instanceof HTMLElement)) return fail(functionName, 'plantCodeSelectorContainer could not be resolved');

    // get the tables that we will use from tablesStates
    let currentScores = tablesStates[dtSupervisedPositionEmployeesSkillCurrentScoresTableId];
    if (!isArqueroTable(currentScores)) return fail(functionName, 'currentScores table is required');

    // get the checked fields
    const checkedInputs = plantCodeSelectorContainer.querySelectorAll(
        'input[type="checkbox"]:checked'
    );
    const unCheckedInputs = plantCodeSelectorContainer.querySelectorAll(
        'input[type="checkbox"]:not(:checked)'
    );
    let selectedPlantCodes = Array.from(checkedInputs, input => input.dataset.col);
    let unSelectedPlantCodes = Array.from(unCheckedInputs, input => input.dataset.col);
    unSelectedPlantCodes = unSelectedPlantCodes.filter(isNonEmptyString).map(x=>x.trim());
    selectedPlantCodes = selectedPlantCodes.filter(isNonEmptyString).map(x=>x.trim());

    // get the unique values of employeeId
    let employeeIds; 
    try{
        const filteredCurrentScores = aqPipelines.filterTableByColumns(
            currentScores,
            {plantCode: selectedPlantCodes}
        );
        employeeIds = utils.unwrapSync(
            aqPipelines.getUniqueColumnValues(filteredCurrentScores, "employeeId")
        );
    }catch(err){
        return failCatch(functionName, err?.message?? 'Error getting the employeeIds for the selected plant codes'); 
    };

    const pushCheckboxStyleOperation = () => {
        const checkboxStyleOp = makeToggleClassOp(
            groupId,
            tablesStates.getOpCounter(),
            targetId.trim(),
            "selected"
        );
        if (!checkboxStyleOp) return fail(functionName, 'Could not create checkbox style operation');
        checkboxStyleOp.payload.previousChecked = !target.checked;
        checkboxStyleOp.payload.checked = target.checked;
        tablesStates.op.push(checkboxStyleOp);
        target.classList.toggle("selected");
        return {ok: true};
    };

    let gridFilterOp;

    // create the grid operation for clearing the filter if no plant codes are unselected
    if (unSelectedPlantCodes.length === 0){
        try{
            gridFilterOp = makeClearGridFilterOp(
                groupId,
                tablesStates.getOpCounter(),
                competenceMatrixGridName
            );
            if (!isObject(gridFilterOp)) return fail(functionName, 'Failed to create grid filter operation for clearing the filter'); 
            
            // push operation to tablesStates
            tablesStates.op.push(gridFilterOp);
            const styleOpResult = pushCheckboxStyleOperation();
            if (!styleOpResult.ok) return styleOpResult;

            // update the grid 
            utils.unwrapSync(applyGridFilters(tablesStates.op, competenceMatrixGridName, registry));
            
            // return successfully
            return {ok: true};

        }catch(err){
            return failCatch(functionName, err?.message?? 'Error creating the grid filter operation for clearing the filter'); 
        };
    }

    // create the grid operation if there are unselected plants.
    try{
        const employeeIdsForGrid = employeeIds.map(id => `employee-${formatToGridIndexString(id)}`);
        const grid = utils.unwrapSync(registry.getGrid(competenceMatrixGridName));
        if (!isTabulatorGrid(grid) || typeof grid.getData !== "function") {
            return fail(functionName, "The competence matrix grid is invalid.");
        }
        const positionIdsForGrid = grid.getData()
            .filter(row => row?.Type === "P" && isNonEmptyString(row?._id))
            .map(row => row._id.trim());
        const gridFilter = {
            _id: new Set([...positionIdsForGrid, ...employeeIdsForGrid])
        };
        
        // make the grid filter operation available for later use outside the try block
        gridFilterOp = makeSetGridFilterOp(
            groupId,
            tablesStates.getOpCounter(),
            competenceMatrixGridName,
            gridFilter,
            true
        );
        if (!isObject(gridFilterOp)) return fail(functionName, 'Failed to create grid filter operation'); 

        // push operation to tablesStates
        tablesStates.op.push(gridFilterOp);
        const styleOpResult = pushCheckboxStyleOperation();
        if (!styleOpResult.ok) return styleOpResult;
    
        // update the grid 
        utils.unwrapSync(applyGridFilters(tablesStates.op, competenceMatrixGridName, registry));
        
        // return successfully
        return {ok: true};

    }catch(err){
        return failCatch(functionName, err?.message?? 'Error creating the grid filters'); 
    };

};


/**
 * This function should do the following.
 * 1. Check if the new clicked value is the same as before, if it is, just log the hidden style operation and close it all.
 * 2. Otherwise, check the operations in the tablesStates.op and ask the user to commit them or not.
 * 3. Purge all the operations from the tablesStates (except from the table loading ones) we can use functions in the modules of 'operations/application' to do this part.
 * 4. Take the new and old value and make 2 operations, the logging of the textcontent change of the input and the hidden of the dropdown menu.
 * 5. Apply the new department filter on the tables and update table on tablesStates.
 * 6. rerender the HTML checkbox columner selection.
 * 7. rerender the competence matrix.
 * 8. log its callback-based grid creation with the same operation group.
 *
 * @param {Event} e Click event from a department dropdown option.
 * @param {Object} context Page state, table IDs, selector IDs, registry, and
 *     rendering/binding dependencies.
 * @param {string} groupId ID used to group the selection's filter operations.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Selection result.
 */
export async function onClickDepartmentNameFieldInputSelectorsSubMenu(e, context, groupId) {
    const functionName = "onClickDepartmentNameFieldInputSelectorsSubMenu";
    e?.preventDefault?.();
    e?.stopPropagation?.();

    let ctx, newDepartmentName, departmentInput;
    try {
        ctx = utils.unwrapSync(normalizeSelectorContext(context, functionName));
        groupId = normalizeRequiredString(groupId, "groupId");
        newDepartmentName = utils.unwrapSync(getClickedOptionValue(e, functionName));
        departmentInput = utils.unwrapSync(getSelectorInput(
            ctx.departmentNameFieldInputId,
            functionName
        ));
    } catch (err) {
        return fail(functionName, err?.message);
    }

    const previousDepartmentName = departmentInput.value.trim();
    if (newDepartmentName === previousDepartmentName) {
        try {
            utils.unwrapSync(onClickDropdownMenuInputField(
                e,
                ctx.tablesStates,
                groupId,
                ctx.cfgDepartmentNameSelector
            ));
            return {ok: true};
        } catch (err) {
            return fail(functionName, err?.message ?? "Could not close the department selector.");
        }
    }

    const canChangeSelection = await commitPendingOperationsBeforeSelection(e, ctx, functionName);
    if (!canChangeSelection.ok) return canChangeSelection;

    const previousOperations = [...ctx.tablesStates.op];
    const previousTables = new Map(
        ctx.tableIds.map(tableId => [tableId, ctx.tablesStates[tableId]])
    );
    try {
        ctx.tablesStates.op = ctx.tablesStates.op.filter(operation => (
            isObject(operation) && allLoadOperationTypes.has(operation.kind)
        ));

        utils.unwrapSync(onClickDropdownMenuInputField(
            e,
            ctx.tablesStates,
            groupId,
            ctx.cfgDepartmentNameSelector
        ));

        ctx.tablesStates.op.push(...utils.unwrapSync(makeExactFilterOperations(
            ctx, DEPARTMENT_NAME_FIELD, newDepartmentName, groupId
        )));

        for (const tableId of ctx.tableIds) {
            const initialTable = ctx.tablesStates[`Init${tableId}`];
            const sourceTable = isArqueroTable(initialTable)
                ? initialTable
                : previousTables.get(tableId);
            ctx.tablesStates[tableId] = utils.unwrapSync(applyFilterOperations(
                ctx.tablesStates.op,
                tableId,
                sourceTable
            ));
        }

        utils.unwrapSync(renderPlantCodeCheckboxSelector(
            ctx.plantCodeSelectorContainerId,
            ctx.depTableName,
            ctx.empTableName,
            ctx.competenceMatrixGridName,
            ctx.tablesStates,
            ctx.registry,
            ctx.cssClasses
        ));

        const gridCreationOperation = makeGridCreationOperationFromCallback(
            groupId,
            ctx.tablesStates.getOpCounter(),
            ctx.competenceMatrixGridName,
            ctx.competenceMatrixContainerId,
            renderFilteredCompetenceMatrix,
            [ctx]
        );
        if (!isObject(gridCreationOperation)) {
            throw new Error("Could not create the competence-matrix grid operation.");
        }

        await utils.unwrap(renderFilteredCompetenceMatrix(ctx));
        ctx.tablesStates.op.push(gridCreationOperation);
        return {ok: true};
    } catch (err) {
        ctx.tablesStates.op = previousOperations;
        for (const [tableId, table] of previousTables) {
            ctx.tablesStates[tableId] = table;
        }
        departmentInput.value = previousDepartmentName;
        departmentInput.dataset.value = previousDepartmentName;
        departmentInput.dataset.displayValue = previousDepartmentName;
        const dropdown = departmentInput.closest("div.field-input")?.querySelector("div.dropdown");
        dropdown?.classList?.remove?.("hidden");
        return fail(functionName, err?.message ?? "Could not apply the department selection.");
    }
}


/**
 * Download the active competence-matrix view as an Excel workbook.
 * The user chooses the destination through Electron's native save dialog;
 * Tabulator generates the workbook for active rows, and the preload API writes
 * the resulting buffer to that exact path. Cancelling the dialog is treated as
 * a successful no-op.
 *
 * @param {MouseEvent} e Click event from the download button.
 * @param {string} competenceMatrixGridId ID of the registered matrix grid.
 * @param {Object} register Registry that provides access to Tabulator grids.
 * @returns {Promise<{ok: true, data: {filepath?: string, cancelled?: boolean}} |
 *     {ok: false, error: {message: string}}>} Download result and selected path,
 *     or `{cancelled: true}` when the save dialog is dismissed.
 */
export async function onClickDownLoadCompetenceMatrix(
    e,
    competenceMatrixGridId,
    register
){
    const functionName = "onClickDownLoadCompetenceMatrix";

    // validate the event
    e?.preventDefault?.();
    e?.stopPropagation?.();

    // validate the args
    if (!isNonEmptyString(competenceMatrixGridId)) return fail(functionName, "Invalid gridId.");
    if (!isObject(register)) return fail(functionName, "Invalid register.");
    if (typeof register.getGrid !== "function") return fail(functionName, "Invalid register.getGrid.");
    if (!isObject(window.XLSX)) return fail(functionName, "SheetJS is not available.");

    // trim strings for safety
    competenceMatrixGridId = competenceMatrixGridId?.trim();

    // check that we get a grid object
    let grid;
    try{
        grid = utils.unwrapSync(register.getGrid(competenceMatrixGridId));
        if (!isTabulatorGrid(grid)) return fail(functionName, "Invalid grid object.");
        if (typeof grid.download !== "function") return fail(functionName, "The grid does not support downloads.");
    }catch(err){
        return failCatch(functionName, err?.message?? 'Error getting the grid.');
    };

    let filepath;
    try{
        const saveResult = await window.api.saveFile("excel", "competence-matrix.xlsx");
        if (!saveResult?.ok) {
            const errorMessage = saveResult?.error?.message ?? saveResult?.error ?? "Could not select a save location.";
            if (String(errorMessage).toLowerCase().includes("cancel")) {
                return {ok: true, data: {cancelled: true}};
            }
            return fail(functionName, errorMessage);
        }

        filepath = saveResult.data;
        if (!isNonEmptyString(filepath)) {
            return fail(functionName, "The save dialog did not return a valid filepath.");
        }
        filepath = filepath.trim();
    }catch(err){
        return failCatch(functionName, err?.message ?? "Error selecting the download filepath.");
    };

    // Intercept Tabulator's generated workbook so the main process can write
    // it to the exact path selected in Electron's native save dialog.
    let workbookBuffer;
    try{
        grid.download(
            "xlsx",
            null,
            {sheetName: "Competence Matrix"},
            "active",
            (data) => {
                workbookBuffer = data;
            }
        );

        if (!(workbookBuffer instanceof ArrayBuffer) && !ArrayBuffer.isView(workbookBuffer)) {
            return fail(functionName, "Tabulator did not generate valid Excel file data.");
        }

        await utils.unwrap(window.api.saveExcelBuffer(workbookBuffer, filepath));
        // show success dialog 
        await utils.unwrap(window.api.showSuccessDialog("Excel file saved successfully.", "", "Success"));

    }catch(err){
        return failCatch(functionName, err?.message ?? "Error downloading the competence matrix.");
    };


    return {ok: true, data: {filepath}};
}

/**
 * Backward-compatible alias for the plant selector callback used by the
 * original selector implementation.
 *
 * @type {typeof onClickPlantCodeCheckboxSelectors}
 */
export const onClickFieldInputSelectorsSubMenu = onClickPlantCodeCheckboxSelectors;
