import {
    isObject,
    isNonEmptyString,
    isArqueroTable,
    getCountryCodeFromName,
    isValidCountryName, 
    isValidCity
} from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync, fail, failCatch } from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { insertPlantQueryParams } from "../../../queries/INSERT/queryWrappers.js";
import { checkRecordExistsByColumns, insertRow } from "../../../functions/arquero_pipelines.js"; 
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeInsertRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";


const MISSING_FIELD_CLASS = "missing-field";

const FIELD_NAME_ALIASES = {
    "Plant Code": "plantCode",
    "plantCode": "plantCode",
    "Plant Name": "plantName",
    "plantName": "plantName",
    "Country": "country",
    "country": "country",
    "City": "city",
    "city": "city"
};

function createOperationGroupId() {
    const randomUuid = globalThis.crypto?.randomUUID?.();
    const groupId = isNonEmptyString(randomUuid) ? randomUuid : `${Date.now()}-${Math.random()}`;
    return isNonEmptyString(groupId) ? groupId.trim() : "";
}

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
        input.classList.remove(MISSING_FIELD_CLASS);
        delete input.dataset.value;
        delete input.dataset.displayValue;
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
 * Cancel the insert-skill popup interaction.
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
    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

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
 * Confirm and create a new plant from the insert-plants popup.
 *
 * Workflow:
 * 1. Stops the click event and validates the event target, table ids, shared
 *    table state, registry, table metadata, behaviors, and render options.
 * 2. Resolves the popup from the clicked Confirm button and reads every
 *    configured field input inside it.
 * 3. Validates `plantCode`, `plantName`, `country`, and `city`. Missing fields
 *    and invalid country/city values are marked with the missing-field class.
 * 4. Checks the loaded plants table for a duplicate `plantCode` or
 *    `plantName`. If found, it shows a duplicate-record dialog and exits
 *    without mutating state.
 * 5. Builds the insert query params, creates a composed-table insert
 *    operation, inserts the row into the local Arquero table, and stores both
 *    the operation and updated table in `tablesStates`.
 * 6. Clears popup inputs, hides the popup container, shows a success dialog, and
 *    refreshes the plants table so active filters and grid rendering stay in
 *    sync with the new row.
 * 
 * @param {MouseEvent} e click event from the Confirm button.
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
export async function onClickConfirmButtonInsertPlantsPopUp (e, plantsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    // helper function for the failer
    const functionName = "onClickConfirmButtonInsertPlantsPopUp";

    // stop propagation to avoid triggering other click events
    e?.stopPropagation?.();
    e?.preventDefault?.();

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail(functionName, "Event target is not a valid HTML element.");

    // validate table ids
    if (!isNonEmptyString(plantsTableId)) return fail(functionName, "plantsTableId must be a non-empty string.");

    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail(functionName, "tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail(functionName, "registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail(functionName, "tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail(functionName, "behaviors must be an object.");

    // trim for safety
    plantsTableId = plantsTableId.trim();

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail(functionName, "tablesStates does not have the standard format (missing op or getOpCounter).");
    };

    // get the plants table state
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
    const fieldInputElements = new Map();
    const requiredFields = ["plantCode", "plantName", "country", "city"];

    // iterate over the field inputs to get their values
    for (const fieldInputElement of fieldInputs) {

        if (!(fieldInputElement instanceof HTMLElement)) return fail(functionName, `One of the field input elements is not a valid HTML element.`);

        const fieldInputId = fieldInputElement.id;
        if (!isNonEmptyString(fieldInputId)) return fail(functionName, `One of the field input elements is missing an id attribute.`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(functionName, `No input element found with selector "${fieldInputInputSelector}" inside field input "${fieldInputId}".`);

        const value = input.value.trim();
        const fieldName = getCanonicalFieldName(fieldInputElement, input);

        fieldInputElement.classList.remove(MISSING_FIELD_CLASS);
        input.classList.remove(MISSING_FIELD_CLASS);
        fieldInputValues[fieldName] = value;
        fieldInputElements.set(fieldName, fieldInputElement);
    };

    const missingFields = requiredFields.filter(fieldName => !isNonEmptyString(fieldInputValues[fieldName]));
    const wrongFields = [];

    try{
        const countryIsPresent = !missingFields.includes("country");
        const cityIsPresent = !missingFields.includes("city");
        const countryIsValid = countryIsPresent && isValidCountryName(fieldInputValues.country);

        if (countryIsPresent && !countryIsValid) wrongFields.push("country");

        if (cityIsPresent && countryIsPresent) {
            const countryCode = countryIsValid
                ? getCountryCodeFromName(fieldInputValues.country)
                : null;

            if (!countryCode || !isValidCity(fieldInputValues.city, countryCode)) {
                wrongFields.push("city");
            }
        }

        const fieldsToMark = new Set([...missingFields, ...wrongFields]);
        for (const fieldName of requiredFields) {
            fieldInputElements.get(fieldName)?.classList.toggle(MISSING_FIELD_CLASS, fieldsToMark.has(fieldName));
        }

        if (missingFields.length > 0 || wrongFields.length > 0) {
            return {ok: true, data: {missingFields, wrongFields}};
        }
    }catch(err){
        return failCatch(functionName, `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`);
    }; 

    const {
        plantCode,
        plantName,
        country,
        city
    } = fieldInputValues;

    // Validate the selected plant code before generating the insertion.
    try{
        // check if the value is a repeated one
        const isRepeatedCode = unwrapSync(checkRecordExistsByColumns(plants, {plantCode}, ["plantCode"]));
        const isRepeatedPlantName = unwrapSync(checkRecordExistsByColumns(plants, {plantName}, ["plantName"]));
        if (isRepeatedCode || isRepeatedPlantName) {
            const title = "Duplicate record";
            const duplicateFields = [
                isRepeatedCode ? `plant code "${plantCode}"` : null,
                isRepeatedPlantName ? `plant name "${plantName}"` : null
            ].filter(Boolean).join(" and ");
            const message = `A plant with ${duplicateFields} already exists.`;
            const detail = `If you want to modify this record, do it directly in the table.`;
            await unwrap(window.api.showErrorDialog(message, detail, title));

            return {
                ok: true,
                data: {
                    duplicateFields: [
                        ...(isRepeatedCode ? ["plantCode"] : []),
                        ...(isRepeatedPlantName ? ["plantName"] : [])
                    ]
                }
            };
        };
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
        
        const requiredPlantColumns = ["plantCode", "plantName", "country", "city"];
        const missingPlantColumns = requiredPlantColumns.filter(columnName => !plants.columnNames().includes(columnName));
        if (missingPlantColumns.length > 0) {
            throw new Error(`The plants table is missing required columns: ${missingPlantColumns.join(", ")}.`);
        }
        
        // make the new row insertion
        const newRow = {plantCode, plantName, country, city};
        
        // generate the insertion queryParams for the operation
        const plantInsertionQueryParams = unwrapSync(insertPlantQueryParams(plantCode, plantName, country, city)); 

        // generate the operation
        const opId = tablesStates.getOpCounter();
        const op = makeInsertRowOpForComposedTable(groupId, opId, plantsTableId, newRow, [plantInsertionQueryParams], true);
        if (!op) throw new Error("Could not create the insert-row operation for the new plant.");

        // make a new row insertion
        const plantsTable = unwrapSync(insertRow(plants, newRow));
        
        // push the operation to the tablesStates 
        tablesStates.op.push(op);
        // update the tablesStates for this table
        tablesStates[plantsTableId] = plantsTable;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while inserting new plant: ${err?.message ?? "Unknown error"}`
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
            "New plant inserted.",
            "",
            "Plants"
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
        unwrapSync(updateTableOnTablesStates(plantsTableId, tablesStates));
        unwrapSync(reRenderTable(tablesStates[plantsTableId], plantsTableId, tablesStates, tableData, registry, options));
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
