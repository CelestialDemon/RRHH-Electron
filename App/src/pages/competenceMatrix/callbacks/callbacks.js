/**
 * Page-specific selector callbacks for the competence matrix.
 *
 * Plant changes rebuild the available department names. Department changes do
 * not affect the plant selector.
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
import { bindGridBehaviors } from "../../../functions/callbacks/tables/grid_binder.js";
import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import { applyFilterOperations } from "../../../functions/operations/application/operation_application.js";
import { makeSetCellFilterToTargetTableOp } from "../../../functions/operations/generation/filter_ops.js";
import { getCommitableOperations } from "../../../functions/utilities/operation_utilities.js";
import { onClickCommitAllOps } from "../../../functions/callbacks/actions/commit_callbacks.js";
import {
    makeLogTextContentOp,
    makeRemoveTextContentOp
} from "../../../functions/operations/generation/visual_ops.js";
import { renderCompetenceMatrixToContainer } from "../helpers/helpers.js";


const PLANT_CODE_FIELD = "plantCode";
const DEPARTMENT_NAME_FIELD = "departmentName";
const behaviorBoundGrids = new WeakSet();


const failFor = (functionName, message) => ({
    ok: false,
    error: {message: `Error in [${functionName}]: ${message ?? "Unknown error."}`}
});


function normalizeRequiredString(value, variableName) {
    if (!isNonEmptyString(value)) throw new Error(`${variableName} must be a non-empty string.`);
    return value.trim();
}


function getColumnNames(table) {
    return isArqueroTable(table) && typeof table.columnNames === "function"
        ? table.columnNames()
        : [];
}


function getUniqueTextValues(table, fieldName) {
    const functionName = "getUniqueTextValues";
    if (!isArqueroTable(table)) return failFor(functionName, "table must be a valid Arquero table.");
    if (!isNonEmptyString(fieldName)) return failFor(functionName, "fieldName must be a non-empty string.");

    fieldName = fieldName.trim();
    if (!getColumnNames(table).includes(fieldName)) {
        return failFor(functionName, `The table does not include column "${fieldName}".`);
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


function resolveBindingContext(bindingContext, cfg) {
    if (isObject(bindingContext) && Object.keys(bindingContext).length > 0) {
        return bindingContext;
    }
    return isObject(cfg?.bindingContext) ? cfg.bindingContext : {};
}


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
    try {
        containerId = normalizeRequiredString(containerId, "containerId");
        sourceTableId = normalizeRequiredString(sourceTableId, "sourceTableId");
    } catch (err) {
        return failFor(functionName, err?.message);
    }

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return failFor(functionName, "tablesStates must include an operation buffer and getOpCounter().");
    }
    if (!isObject(cfg)) return failFor(functionName, "cfg must be an object.");

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) {
        return failFor(functionName, `No HTML container was found with id "${containerId}".`);
    }

    if (sourceTableOverride != null && !isArqueroTable(sourceTableOverride)) {
        return failFor(functionName, "sourceTableOverride must be an Arquero table when provided.");
    }

    const sourceTable = isArqueroTable(sourceTableOverride)
        ? sourceTableOverride
        : tablesStates[sourceTableId];
    if (!isArqueroTable(sourceTable)) {
        return failFor(functionName, `tablesStates["${sourceTableId}"] must be a valid Arquero table.`);
    }

    let dropdownValues;
    try {
        dropdownValues = utils.unwrapSync(getUniqueTextValues(sourceTable, fieldName));
    } catch (err) {
        return failFor(functionName, err?.message);
    }
    if (dropdownValues.length === 0) {
        return failFor(functionName, `No valid values were found for "${fieldName}".`);
    }

    const fieldInputId = cfg?.render?.fieldInput?.id;
    if (!isNonEmptyString(fieldInputId)) {
        return failFor(functionName, "cfg.render.fieldInput.id must be a non-empty string.");
    }

    const existingCandidate = document.getElementById(fieldInputId.trim());
    if (existingCandidate instanceof HTMLElement && !container.contains(existingCandidate)) {
        return failFor(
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
        return failFor(functionName, err?.message ?? "Could not render and bind the selector.");
    }
}


/** Render and bind the plant-code selector. */
export function renderPlantCodeSelector(
    containerId,
    depTableName,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses = {},
    options = {},
    cfg = {}
) {
    return renderSelector({
        functionName: "renderPlantCodeSelector",
        label: "Plant Code",
        fieldName: PLANT_CODE_FIELD,
        containerId,
        sourceTableId: depTableName,
        tablesStates,
        cssClasses,
        options,
        cfg,
        bindingContext: {tablesInformation, tableData, behaviors, registry}
    });
}


/**
 * Render and bind the department-name selector. `sourceTableOverride` lets the
 * plant callback render only departments belonging to the selected plant.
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


function getSelectorInput(fieldInputId, functionName) {
    if (!isNonEmptyString(fieldInputId)) {
        return failFor(functionName, "field input id must be a non-empty string.");
    }

    const fieldInput = document.getElementById(fieldInputId.trim());
    if (!(fieldInput instanceof HTMLElement)) {
        return failFor(functionName, `No field input was found with id "${fieldInputId}".`);
    }

    const input = fieldInput.querySelector("input");
    if (!(input instanceof HTMLInputElement)) {
        return failFor(functionName, `No input was found inside "${fieldInputId}".`);
    }

    return {ok: true, data: input};
}


function getClickedOptionValue(e, functionName) {
    const eventTarget = e?.target instanceof HTMLElement ? e.target : null;
    const currentTarget = e?.currentTarget instanceof HTMLElement ? e.currentTarget : null;
    const anchor = eventTarget || currentTarget;
    if (!(anchor instanceof HTMLElement)) {
        return failFor(functionName, "Event target is not an HTMLElement.");
    }

    const selectbox = anchor.closest("div.selectbox")
        || currentTarget?.closest?.("div.selectbox")
        || (currentTarget?.matches?.("div.selectbox") ? currentTarget : null);
    if (!(selectbox instanceof HTMLElement)) {
        return failFor(functionName, "The clicked selectbox could not be resolved.");
    }

    const button = anchor instanceof HTMLButtonElement
        ? anchor
        : (anchor.closest("button") || selectbox.querySelector("button"));
    if (!(button instanceof HTMLButtonElement)) {
        return failFor(functionName, "The clicked dropdown button could not be resolved.");
    }

    const rawValue = isNonEmptyString(button.dataset?.value)
        ? button.dataset.value
        : button.textContent;
    if (!isNonEmptyString(rawValue)) {
        return failFor(functionName, "The clicked dropdown option has no value.");
    }

    return {ok: true, data: rawValue.trim()};
}


function normalizeSelectorContext(context, functionName) {
    if (!isObject(context)) return failFor(functionName, "context must be an object.");

    const stringFields = [
        "plantCodeFieldInputId",
        "departmentNameFieldInputId",
        "departmentNameSelectorContainerId",
        "depTableName",
        "empTableName",
        "flexibilityCheckTableName",
        "competenceMatrixContainerId",
        "competenceMatrixGridName"
    ];
    const normalized = {...context};
    try {
        for (const field of stringFields) {
            normalized[field] = normalizeRequiredString(context[field], `context.${field}`);
        }
    } catch (err) {
        return failFor(functionName, err?.message);
    }

    const tablesStates = context.tablesStates;
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return failFor(functionName, "context.tablesStates must include op and getOpCounter().");
    }

    const registry = context.registry;
    if (!isObject(registry) || typeof registry.getGridUnsafe !== "function" || typeof registry.setGrid !== "function") {
        return failFor(functionName, "context.registry must expose getGridUnsafe() and setGrid().");
    }

    const tableIds = [
        normalized.depTableName,
        normalized.empTableName,
        normalized.flexibilityCheckTableName
    ];
    for (const tableId of tableIds) {
        const table = tablesStates[tableId];
        if (!isArqueroTable(table)) {
            return failFor(functionName, `tablesStates["${tableId}"] must be a valid Arquero table.`);
        }
        const columns = getColumnNames(table);
        for (const field of [PLANT_CODE_FIELD, DEPARTMENT_NAME_FIELD]) {
            if (!columns.includes(field)) {
                return failFor(functionName, `Table "${tableId}" does not include selector field "${field}".`);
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


function makeExactFilterOperations(context, fieldName, value, groupId) {
    const functionName = "makeExactFilterOperations";
    if (!isNonEmptyString(groupId)) return failFor(functionName, "groupId must be a non-empty string.");
    if (!isNonEmptyString(fieldName)) return failFor(functionName, "fieldName must be a non-empty string.");
    if (!isNonEmptyString(value)) return failFor(functionName, "value must be a non-empty string.");

    const operations = [];
    for (const tableId of context.tableIds) {
        const opId = context.tablesStates.getOpCounter();
        if (!isNumeric(opId)) return failFor(functionName, "getOpCounter() must return a numeric id.");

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
            return failFor(functionName, `Could not create a filter operation for table "${tableId}".`);
        }
        operations.push(operation);
    }

    return {ok: true, data: operations};
}


function makeAutomaticInputValueOperation(input, previousValue, nextValue, tablesStates, groupId) {
    const functionName = "makeAutomaticInputValueOperation";
    if (!(input instanceof HTMLInputElement)) return failFor(functionName, "input must be an HTMLInputElement.");
    if (!isNonEmptyString(input.id)) return failFor(functionName, "input.id must be a non-empty string.");

    previousValue = isString(previousValue) ? previousValue.trim() : "";
    nextValue = isString(nextValue) ? nextValue.trim() : "";
    input.value = nextValue;
    input.dataset.value = nextValue;
    input.dataset.displayValue = nextValue;
    if (previousValue === nextValue) return {ok: true, data: null};

    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) return failFor(functionName, "getOpCounter() must return a numeric id.");

    const operation = nextValue
        ? makeLogTextContentOp(
            input.id.trim(), groupId, opId,
            nextValue, nextValue, previousValue, previousValue, true
        )
        : makeRemoveTextContentOp(input.id.trim(), groupId, opId, true);

    if (!isObject(operation)) return failFor(functionName, "Could not create the input value operation.");
    return {ok: true, data: operation};
}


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
        return failFor(functionName, err?.message ?? "Could not apply selector filters.");
    }

    return {ok: true, data: filteredState};
}


async function bindRenderedCompetenceMatrix(context, grid) {
    const functionName = "bindRenderedCompetenceMatrix";
    if (!grid || (typeof grid !== "object" && typeof grid !== "function")) {
        return failFor(functionName, "grid must be a Tabulator instance.");
    }
    if (behaviorBoundGrids.has(grid)) return {ok: true};

    const behaviorConfig = context.bindingContext?.behaviors?.[
        context.competenceMatrixGridName
    ];
    if (!isObject(behaviorConfig) || behaviorConfig.enabled === false) {
        return {ok: true};
    }
    if (!isObject(behaviorConfig.profiles)) {
        return failFor(functionName, "the competence-matrix behavior profiles are missing.");
    }
    if (!Array.isArray(behaviorConfig.bindings) || behaviorConfig.bindings.length === 0) {
        return failFor(functionName, "the competence-matrix behavior bindings are missing.");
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
        return failFor(functionName, err?.message ?? "Could not bind the matrix behaviors.");
    }
}


async function renderFilteredCompetenceMatrix(context) {
    const functionName = "renderFilteredCompetenceMatrix";
    try {
        const filteredState = utils.unwrapSync(buildFilteredMatrixState(context));
        const grid = utils.unwrapSync(renderCompetenceMatrixToContainer(
            context.depTableName,
            context.empTableName,
            context.flexibilityCheckTableName,
            context.competenceMatrixContainerId,
            context.competenceMatrixGridName,
            filteredState,
            context.registry,
            context.options
        ));
        await utils.unwrap(bindRenderedCompetenceMatrix(context, grid));
        return {ok: true, data: grid};
    } catch (err) {
        return failFor(functionName, err?.message ?? "Could not render the filtered matrix.");
    }
}


function restoreDepartmentSelector(context, previousSelector) {
    const container = document.getElementById(context.departmentNameSelectorContainerId);
    if (!(container instanceof HTMLElement) || !(previousSelector instanceof HTMLElement)) return;

    const currentSelector = document.getElementById(context.departmentNameFieldInputId);
    if (
        currentSelector instanceof HTMLElement
        && currentSelector !== previousSelector
        && container.contains(currentSelector)
    ) {
        currentSelector.remove();
    }
    if (!container.contains(previousSelector)) container.appendChild(previousSelector);
}


async function commitPendingOperationsBeforeSelection(e, context, functionName) {
    let commitableOperations;
    try {
        commitableOperations = utils.unwrapSync(getCommitableOperations(context.tablesStates.op));
    } catch (err) {
        return failFor(functionName, `Could not read pending operations: ${err?.message ?? "Unknown error"}`);
    }

    if (commitableOperations.length === 0) return {ok: true, data: true};

    const commitResult = await onClickCommitAllOps(
        e,
        context.tablesStates,
        context.bindingContext.tablesInformation,
        context.bindingContext.tableData
    );
    if (!commitResult?.ok) return commitResult;

    try {
        const remainingOperations = utils.unwrapSync(getCommitableOperations(context.tablesStates.op));
        return {ok: true, data: remainingOperations.length === 0};
    } catch (err) {
        return failFor(functionName, `Could not verify pending operations: ${err?.message ?? "Unknown error"}`);
    }
}


function restoreCancelledSelection(input, previousValue, tablesStates, operationStart) {
    setTimeout(() => {
        input.value = previousValue;
        input.dataset.value = previousValue;
        input.dataset.displayValue = previousValue;
        tablesStates.op.splice(operationStart);
    }, 0);
}


/**
 * Handle a plant-code dropdown selection. The shared binder writes the clicked
 * plant into its input and closes the dropdown after this callback completes.
 */
export async function onClickPlantCodeFieldInputSelectorsSubMenu(e, context, groupId) {
    const functionName = "onClickPlantCodeFieldInputSelectorsSubMenu";
    e?.preventDefault?.();
    e?.stopPropagation?.();

    let ctx, newPlantCode, plantInput, previousDepartmentName, previousDepartmentSelector;
    try {
        ctx = utils.unwrapSync(normalizeSelectorContext(context, functionName));
        groupId = normalizeRequiredString(groupId, "groupId");
        newPlantCode = utils.unwrapSync(getClickedOptionValue(e, functionName));
        plantInput = utils.unwrapSync(getSelectorInput(ctx.plantCodeFieldInputId, functionName));
        const departmentInput = utils.unwrapSync(getSelectorInput(ctx.departmentNameFieldInputId, functionName));
        previousDepartmentName = departmentInput.value.trim();
        previousDepartmentSelector = document.getElementById(ctx.departmentNameFieldInputId);
        if (!(previousDepartmentSelector instanceof HTMLElement)) {
            throw new Error("The previous department selector could not be resolved.");
        }
    } catch (err) {
        return failFor(functionName, err?.message);
    }

    const previousPlantCode = plantInput.value.trim();
    if (newPlantCode === previousPlantCode) return {ok: true};

    const selectionOperationStart = ctx.tablesStates.op.length;
    const canChangeSelection = await commitPendingOperationsBeforeSelection(e, ctx, functionName);
    if (!canChangeSelection.ok) return canChangeSelection;
    if (!canChangeSelection.data) {
        restoreCancelledSelection(plantInput, previousPlantCode, ctx.tablesStates, selectionOperationStart);
        return {ok: true};
    }

    const plantDepartmentTable = aqPipelines.filterTableByColumns(
        ctx.tablesStates[ctx.depTableName],
        {[PLANT_CODE_FIELD]: newPlantCode}
    );

    let departmentNames;
    try {
        departmentNames = utils.unwrapSync(getUniqueTextValues(
            plantDepartmentTable,
            DEPARTMENT_NAME_FIELD
        ));
    } catch (err) {
        return failFor(functionName, err?.message);
    }
    if (departmentNames.length === 0) {
        return failFor(functionName, `No departments are available for plant "${newPlantCode}".`);
    }

    const operationStart = ctx.tablesStates.op.length;
    try {
        ctx.tablesStates.op.push(...utils.unwrapSync(makeExactFilterOperations(
            ctx, PLANT_CODE_FIELD, newPlantCode, groupId
        )));

        utils.unwrapSync(renderDepartmentNameSelector(
            ctx.departmentNameSelectorContainerId,
            ctx.depTableName,
            ctx.tablesStates,
            ctx.bindingContext.tablesInformation,
            ctx.bindingContext.tableData,
            ctx.bindingContext.behaviors,
            ctx.bindingContext.registry,
            ctx.cssClasses,
            ctx.options,
            ctx.cfgDepartmentNameSelector,
            plantDepartmentTable
        ));

        const nextDepartmentName = departmentNames[0];
        const nextDepartmentInput = utils.unwrapSync(getSelectorInput(
            ctx.departmentNameFieldInputId,
            functionName
        ));
        const inputOperation = utils.unwrapSync(makeAutomaticInputValueOperation(
            nextDepartmentInput,
            previousDepartmentName,
            nextDepartmentName,
            ctx.tablesStates,
            groupId
        ));
        if (inputOperation) ctx.tablesStates.op.push(inputOperation);

        if (nextDepartmentName !== previousDepartmentName) {
            ctx.tablesStates.op.push(...utils.unwrapSync(makeExactFilterOperations(
                ctx, DEPARTMENT_NAME_FIELD, nextDepartmentName, groupId
            )));
        }

        await utils.unwrap(renderFilteredCompetenceMatrix(ctx));
        return {ok: true};
    } catch (err) {
        ctx.tablesStates.op.splice(operationStart);
        restoreDepartmentSelector(ctx, previousDepartmentSelector);
        return failFor(functionName, err?.message ?? "Could not apply the plant selection.");
    }
}


/** Department selection changes only department filters and the matrix. */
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
        return failFor(functionName, err?.message);
    }

    const previousDepartmentName = departmentInput.value.trim();
    if (newDepartmentName === previousDepartmentName) return {ok: true};

    const selectionOperationStart = ctx.tablesStates.op.length;
    const canChangeSelection = await commitPendingOperationsBeforeSelection(e, ctx, functionName);
    if (!canChangeSelection.ok) return canChangeSelection;
    if (!canChangeSelection.data) {
        restoreCancelledSelection(
            departmentInput,
            previousDepartmentName,
            ctx.tablesStates,
            selectionOperationStart
        );
        return {ok: true};
    }

    const operationStart = ctx.tablesStates.op.length;
    try {
        ctx.tablesStates.op.push(...utils.unwrapSync(makeExactFilterOperations(
            ctx, DEPARTMENT_NAME_FIELD, newDepartmentName, groupId
        )));
        await utils.unwrap(renderFilteredCompetenceMatrix(ctx));
        return {ok: true};
    } catch (err) {
        ctx.tablesStates.op.splice(operationStart);
        return failFor(functionName, err?.message ?? "Could not apply the department selection.");
    }
}


/**
 * Download the active competence-matrix view as an Excel workbook.
 *
 * @param {MouseEvent<HTMLButtonElement>} e mouse event triggered by clicking the download button.
 * @param {string} competenceMatrixGridId string that identifies the competence matrix grid.
 * @param {Object} register object that contains the methods with access to the grid register map.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} standard callback result.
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
    if (!isNonEmptyString(competenceMatrixGridId)) return failFor(functionName, "Invalid gridId.");
    if (!isObject(register)) return failFor(functionName, "Invalid register.");
    if (typeof register.getGrid !== "function") return failFor(functionName, "Invalid register.getGrid.");
    if (!isObject(window.XLSX)) return failFor(functionName, "SheetJS is not available.");

    // trim strings for safety
    competenceMatrixGridId = competenceMatrixGridId?.trim();

    // check that we get a grid object
    let grid;
    try{
        grid = utils.unwrapSync(register.getGrid(competenceMatrixGridId));
        if (!isTabulatorGrid(grid)) return failFor(functionName, "Invalid grid object.");
        if (typeof grid.download !== "function") return failFor(functionName, "The grid does not support downloads.");
    }catch(err){
        return utils.failCatch(functionName, err?.message?? 'Error getting the grid.');
    };

    let filepath;
    try{
        const saveResult = await window.api.saveFile("excel", "competence-matrix.xlsx");
        if (!saveResult?.ok) {
            const errorMessage = saveResult?.error?.message ?? saveResult?.error ?? "Could not select a save location.";
            if (String(errorMessage).toLowerCase().includes("cancel")) {
                return {ok: true, data: {cancelled: true}};
            }
            return failFor(functionName, errorMessage);
        }

        filepath = saveResult.data;
        if (!isNonEmptyString(filepath)) {
            return failFor(functionName, "The save dialog did not return a valid filepath.");
        }
        filepath = filepath.trim();
    }catch(err){
        return utils.failCatch(functionName, err?.message ?? "Error selecting the download filepath.");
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
            return failFor(functionName, "Tabulator did not generate valid Excel file data.");
        }

        await utils.unwrap(window.api.saveExcelBuffer(workbookBuffer, filepath));
        // show success dialog 
        await utils.unwrap(window.api.showSuccessDialog("Excel file saved successfully.", "", "Success"));

    }catch(err){
        return utils.failCatch(functionName, err?.message ?? "Error downloading the competence matrix.");
    };


    return {ok: true, data: {filepath}};
}

// Backward-compatible name used in the original selector draft.
export const onClickFieldInputSelectorsSubMenu = onClickPlantCodeFieldInputSelectorsSubMenu;
