import {
    isObject,
    isNonEmptyString,
    isArqueroTable
} from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync, fail, failCatch, createOperationGroupId } from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { insertDepartmentQueryParams } from "../../../queries/INSERT/queryWrappers.js";
import { getNextAutoIncrementValue } from "../../../functions/utilities/database_utilities.js";
import { getMaxIntegerColumnValue } from "../../../functions/utilities/arquero_utilities.js";
import { checkRecordExistsByColumns, getRecordsThatMatchFilterPattern, insertRow } from "../../../functions/arquero_pipelines.js"; 
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeInsertRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";


const MISSING_FIELD_CLASS = "missing-field";

const FIELD_NAME_ALIASES = {
    "Department Name": "departmentName",
    "Plant Code": "plantCode"
};

function getCanonicalFieldName(fieldInputElement, input) {
    const rawFieldName = fieldInputElement.dataset.sourceFieldName
        || input.dataset.sourceFieldName
        || input.dataset.fieldName
        || fieldInputElement.dataset.fieldName
        || input.name
        || input.id
        || fieldInputElement.querySelector(".field-input__label, label")?.textContent
        || "";

    const trimmedFieldName = isNonEmptyString(rawFieldName) ? rawFieldName.trim() : "";
    return FIELD_NAME_ALIASES[trimmedFieldName] ?? trimmedFieldName;
}

function clearPopupInputs(popup, fieldInputSelector, inputSelector) {
    for (const fieldInputElement of popup.querySelectorAll(fieldInputSelector)) {
        if (fieldInputElement instanceof HTMLElement) fieldInputElement.classList.remove(MISSING_FIELD_CLASS);

        const input = fieldInputElement.querySelector(inputSelector);
        if (!(input instanceof HTMLInputElement)) continue;
        input.value = "";
        input.removeAttribute("title");
        input.classList.remove(MISSING_FIELD_CLASS);
        delete input.dataset.value;
        delete input.dataset.displayValue;
        for (const checkbox of fieldInputElement.querySelectorAll('input[type="checkbox"]')) checkbox.checked = false;
        fieldInputElement.querySelector("div.dropdown")?.classList.add("hidden");
        fieldInputElement.querySelector("svg")?.classList.remove("icon--rotated");
    }
}

function normalizeClassList(value, fallback = ["hidden"]) {
    if (Array.isArray(value)) {
        const normalized = value
            .filter(isNonEmptyString)
            .map((className) => className.trim());
        return normalized.length > 0 ? normalized : fallback;
    }

    if (isNonEmptyString(value)) return [value.trim()];
    return fallback;
}

function getPopupHiddenClasses(cfg) {
    const dynamics = isObject(cfg?.dynamics) ? cfg.dynamics : {};
    const popupDynamics = isObject(dynamics.popup) ? dynamics.popup : {};
    const formularyDynamics = isObject(dynamics.formulary) ? dynamics.formulary : {};

    const classCandidate = popupDynamics.click?.toggleClasses
        ?? popupDynamics.toggleClasses
        ?? formularyDynamics.click?.toggleClasses
        ?? formularyDynamics.toggleClasses
        ?? dynamics.hiddenClass;

    return normalizeClassList(classCandidate, ["hidden"]);
}

function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}

/**
 * Cancel the insert-department popup and reset its inputs and plant checkboxes.
 *
 * @param {MouseEvent} e click event from the Cancel button.
 * @param {string} popupContainerId DOM id of the popup wrapper/container to hide.
 * @param {object} [tablesStates] shared table state, accepted for callback signature parity.
 * @param {object} [cfg={}] popup render/dynamics configuration.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onClickCancelButtonInsertDepartmentsPopUp (e, popupContainerId, tablesStates, cfg = {}) {
    // helper for the fail
    const functionName = "onClickCancelButtonInsertDepartmentsPopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // target
    const target = e?.target instanceof Element ? e.target : e?.currentTarget;
    if (!(target instanceof Element)) return fail("Event target is not a valid DOM element.");

    // validate tablesStates when the caller provides it.
    if (tablesStates != null && (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function")) {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    popupContainerId = popupContainerId.trim();

    // get the container
    const popupContainer = document.getElementById(popupContainerId);
    if (!(popupContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${popupContainerId}".`);

    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};

    // get the popup element
    const dynamicsCfg = isObject(cfg.render) ? cfg.render : {};

    // get the selector for the renderCfg
    const popupSelector = isNonEmptyString(dynamicsCfg.popupSelector) ? dynamicsCfg.popupSelector.trim() : '.popup';
    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    // get the fieldInputInput selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);

    // close the popup adding the hidden class to the popup element
    for (const hiddenClass of getPopupHiddenClasses(cfg)) {
        popupContainer.classList.add(hiddenClass);
    }

    return {ok: true};
};
    

/**
 * Confirm and create one department per checked plant from the insertion popup.
 *
 * Workflow:
 * 1. Stops the click event and validates the event target, table ids, shared
 *    table state, registry, table metadata, behaviors, and render options.
 * 2. Reads the department name and actual checked plant codes. The plant
 *    input text is only a display summary and is never parsed for insertion.
 * 3. Requires a department name and at least one checked plant.
 * 4. Validates every plant and rejects any existing (departmentName, plantCode)
 *    pair before changing state, so a duplicate cannot cause partial insertion.
 * 5. Allocates local department ids using AUTO_INCREMENT and pending rows.
 * 6. Prepares one row and INSERT query per plant, then adds the whole batch
 *    to local state under a single operation group.
 * 7. Clears popup inputs, hides the popup container, shows a success dialog, and
 *    refreshes the departments table with the new rows.
 * 
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} departmentsTableId table-state id for the loaded departments table.
 * @param {string} plantsTableId table-state id for the loaded plants table.
 * @param {object} tableData current base/view table registry data.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, and source tables.
 * @param {object} registry grid registry.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} behaviors behavior configuration.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions.
 * @param {object} [options={}] optional render/refresh options.
 * @param {object} [cfg={}] popup render/dynamics configuration.
 * @returns {Promise<{ok: true, data?: object} | {ok: false, error: {message: string}}>}
 */
export async function onClickConfirmButtonInsertDepartmentsPopUp (e, departmentsTableId, plantsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    // helper function for the failer
    const functionName = "onClickConfirmButtonInsertDepartmentsPopUp";

    // stop propagation to avoid triggering other click events
    e?.stopPropagation?.();
    e?.preventDefault?.();

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail(functionName, "Event target is not a valid HTML element.");

    // validate table ids
    if (!isNonEmptyString(departmentsTableId)) return fail(functionName, "departmentsTableId must be a non-empty string.");
    if (!isNonEmptyString(plantsTableId)) return fail(functionName, "plantsTableId must be a non-empty string.");

    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail(functionName, "tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail(functionName, "registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail(functionName, "tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail(functionName, "behaviors must be an object.");

    // trim for safety
    departmentsTableId = departmentsTableId.trim();
    plantsTableId = plantsTableId.trim();

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "tablesStates does not have the standard format (missing op or getOpCounter).");
    };

    // get the departments table state
    const departments = tablesStates[departmentsTableId];
    if (!isArqueroTable(departments)) return fail(functionName, `The table state for departmentsTableId "${departmentsTableId}" is not a valid Arquero table.`);

    const plants = tablesStates[plantsTableId];
    if (!isArqueroTable(plants)) return fail(functionName, `The table state for plantsTableId "${plantsTableId}" is not a valid Arquero table.`);

    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    options = isObject(options) ? options : {};

    // get the popup element
    const dynamicsCfg = isObject(cfg.render) ? cfg.render : {};

    // get the selector for the renderCfg
    const popupSelector = isNonEmptyString(dynamicsCfg.popupSelector) ? dynamicsCfg.popupSelector.trim() : '.popup';
    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(functionName, `No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    const fieldInputs = Array.from(popup.querySelectorAll(fieldInputSelector));
    if (fieldInputs.length === 0) return fail(functionName, `No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    // get the fieldInput's input element selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    // get the fieldInput element inside the popup
    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["departmentName", "plantCode"]);

    // iterate over the field inputs to get their values
    for (const fieldInputElement of fieldInputs) {

        if (!(fieldInputElement instanceof HTMLElement)) return fail(functionName, `One of the field input elements is not a valid HTML element.`);

        const fieldInputId = fieldInputElement.id;
        if (!isNonEmptyString(fieldInputId)) return fail(functionName, `One of the field input elements is missing an id attribute.`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(functionName, `No input element found with selector "${fieldInputInputSelector}" inside field input "${fieldInputId}".`);

        let value = input.value.trim();
        const fieldName = getCanonicalFieldName(fieldInputElement, input);
        if (fieldName === "plantCode") {
            fieldInputValues.plantCodes = [...new Set(Array.from(
                fieldInputElement.querySelectorAll('input[type="checkbox"]:checked'), checkbox => checkbox.value.trim()
            ).filter(isNonEmptyString))];
            value = fieldInputValues.plantCodes.join(", ");
        }

        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;
        fieldInputElement.classList.toggle(MISSING_FIELD_CLASS, fieldIsMissing);
        input.classList.remove(MISSING_FIELD_CLASS);

        if (fieldIsMissing) missingFields.push(fieldName);
        fieldInputValues[fieldName] = value;
    };

    let departmentName;
    let plantCodes;

    try{
        if (missingFields.length > 0) {
            return {ok: true, data: {missingFields}};
        }

        else {
            // de-structure the fieldInputValues to get the values for each field and then call the querywrapper.
            ({
                departmentName,
                plantCodes
            } = fieldInputValues);

            departmentName = isNonEmptyString(departmentName) ? departmentName.trim() : "";

            if (departmentName.length === 0) throw new Error("Department Name cannot be empty.");
            if (!Array.isArray(plantCodes) || plantCodes.length === 0) throw new Error("Select at least one plant code.");
        }
    }catch(err){
        return failCatch(functionName, `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`);
    }; 

    // Validate the entire selection before preparing insertions.
    try{
        for (const plantCode of plantCodes) {
            const isRepeatedValue = unwrapSync(checkRecordExistsByColumns(departments, {departmentName, plantCode}, ["departmentName", "plantCode"]));
            if (isRepeatedValue) {
                await unwrap(window.api.showErrorDialog(
                    `A department named "${departmentName}" already exists with the plant code "${plantCode}".`,
                    "If you want to modify this record, do it directly in the table.",
                    "Duplicate record"
                ));
                return {ok: true};
            }

            const matchingRecords = unwrapSync(getRecordsThatMatchFilterPattern(plants, {plantCode}));
            if (matchingRecords.length === 0) throw new Error(`No matching plantCode found for "${plantCode}".`);
            if (matchingRecords.length > 1) throw new Error(`More than one plant record found for plantCode "${plantCode}".`);
        }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        };
    };

    // make the insertion in the table, log the operation with the query parameters for the query commit and then refresh the table to show the new record.
    try{
        // generate the groupId
        const groupId = createOperationGroupId();
        
        if (!departments.columnNames().includes("departmentId")) throw new Error(`The departments table must contain a "departmentId" column.`);
        let nextDepartmentId = Math.max(
            await getNextAutoIncrementValue("departments"),
            (getMaxIntegerColumnValue(departments, "departmentId") ?? 0) + 1
        );
        let updatedDepartments = departments;
        const operations = [];
        for (const plantCode of plantCodes) {
            const newRow = {departmentId: nextDepartmentId++, departmentName, plantCode};
            const departmentInsertionQueryParams = unwrapSync(insertDepartmentQueryParams(departmentName, plantCode));
            const opId = tablesStates.getOpCounter();
            const op = makeInsertRowOpForComposedTable(groupId, opId, departmentsTableId, newRow, [departmentInsertionQueryParams], true);
            if (!op) throw new Error("Could not create the insert-row operation for the new department.");

            updatedDepartments = unwrapSync(insertRow(updatedDepartments, newRow));
            operations.push(op);
        }
        
        // push the operation to the tablesStates 
        tablesStates.op.push(...operations);
        // update the tablesStates for this table
        tablesStates[departmentsTableId] = updatedDepartments;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while inserting new department: ${err?.message ?? "Unknown error"}`
            }
        };
    };

    // clear the inputs.
    try{
        clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
        const popupContainer = popup.parentElement instanceof HTMLElement ? popup.parentElement : popup;
        for (const hiddenClass of getPopupHiddenClasses(cfg)) {
            popupContainer.classList.add(hiddenClass);
        }
        await unwrap(window.api.showSuccessDialog(
            plantCodes.length === 1 ? "New department inserted." : `${plantCodes.length} new departments inserted.`,
            "",
            "Departments"
        ));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while showing success dialog: ${err?.message ?? "Unknown error"}`
            }
        };
    };


    // Re-render from local state. refreshTable() replays the original load op,
    // which destroys/recreates Tabulator and can leave stale cell targets behind.
    try{
        await waitForGridInteractionToSettle();
        unwrapSync(updateTableOnTablesStates(departmentsTableId, tablesStates));
        unwrapSync(reRenderTable(tablesStates[departmentsTableId], departmentsTableId, tablesStates, tableData, registry, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error re-rendering the table after insertion."}`
            }
        }
    }

    return {ok: true};

};
