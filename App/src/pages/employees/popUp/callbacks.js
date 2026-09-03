import {
    isObject,
    isNonEmptyString,
    isArqueroTable,
    isNumeric
} from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { insertEmployeeQueryParams} from "../../../queries/INSERT/queryWrappers.js";
import { checkRecordExistsByColumns, getRecordsThatMatchFilterPattern, insertRow } from "../../../functions/arquero_pipelines.js"; 
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeInsertRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";


const MISSING_FIELD_CLASS = "missing-field";

const FIELD_NAME_ALIASES = {
    "Employee ID": "employeeId",
    "employeeId": "employeeId",
    "Name": "Name",
    "Surname": "Surname",
    "Category": "category",
    "category": "category"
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

function isNumericLike(value) {
    return isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));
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
 * Cancel the insert-employee popup interaction.
 *
 * @param {MouseEvent} e click event from the Cancel button.
 * @param {string} popupContainerId DOM id of the popup wrapper/container to hide.
 * @param {object} [tablesStates] shared table state, accepted for callback signature parity.
 * @param {object} [cfg={}] popup render/dynamics configuration.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onClickCancelButtonInsertEmployeePopUp (e, popupContainerId, tablesStates, cfg = {}) {
    // helper for the fail
    const functionName = "onClickCancelButtonInsertEmployeePopUp";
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
 * Confirm and create a new employee from the insert-employee popup.
 *
 * Workflow:
 * 1. Stops the click event and validates the event target, table ids, shared
 *    table state, registry, table metadata, behaviors, and render options.
 * 2. Resolves the popup from the clicked Confirm button and reads every
 *    configured field input inside it.
 * 3. Validates required popup values: `employeeId`, `Name`, `Surname`, and `category`. Missing
 *    required fields are marked with the missing-field class and returned in
 *    the result data.
 * 4. Checks the loaded `employees` table for an existing `employeeId`. If found,
 *    it shows a duplicate-record dialog and exits
 *    without mutating state.
 * 5. Looks up the selected `category` in the loaded `employeeCategories` table
 *    to resolve the `categoryId` needed by the database insert query.
 * 6. Builds the insert query params, creates a composed-table insert operation,
 *    inserts the row into the local Arquero
 *    table, and stores both the operation and updated table in `tablesStates`.
 * 7. Clears popup inputs, hides the popup container, shows a success dialog, and
 *    refreshes the `employees` table so active filters and grid rendering stay in
 *    sync with the new row.
 * 
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} employeesTableId table-state id for the loaded employees table.
 * @param {string} employeeCategoriesTableId table-state id for the loaded employeeCategories table.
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
export async function onClickConfirmButtonInsertEmployeePopUp (e, employeesTableId, employeeCategoriesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    // helper function for the failer
    const functionName = "onClickConfirmButtonInsertEmployeePopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // stop propagation to avoid triggering other click events
    e?.stopPropagation?.();
    e?.preventDefault?.();

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // validate table ids
    if (!isNonEmptyString(employeesTableId)) return fail("employeesTableId must be a non-empty string.");
    if (!isNonEmptyString(employeeCategoriesTableId)) return fail("employeeCategoriesTableId must be a non-empty string.");

    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // trim for safety
    employeesTableId = employeesTableId.trim();
    employeeCategoriesTableId = employeeCategoriesTableId.trim();

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    };

    // get the employees table state
    const employees = tablesStates[employeesTableId];
    if (!isArqueroTable(employees)) return fail(`The table state for employeesTableId "${employeesTableId}" is not a valid Arquero table.`);
    if (!employees.columnNames().includes("employeeId")) return fail(`The employees table "${employeesTableId}" must include column "employeeId".`);

    // get the employeeCategories table state
    const employeeCategories = tablesStates[employeeCategoriesTableId];
    if (!isArqueroTable(employeeCategories)) return fail(`The table state for employeeCategoriesTableId "${employeeCategoriesTableId}" is not a valid Arquero table.`);
    for (const columnName of ["categoryId", "category"]) {
        if (!employeeCategories.columnNames().includes(columnName)) {
            return fail(`The employee categories table "${employeeCategoriesTableId}" must include column "${columnName}".`);
        }
    }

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
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    const fieldInputs = Array.from(popup.querySelectorAll(fieldInputSelector));
    if (fieldInputs.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    // get the fieldInput's input element selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    // get the fieldInput element inside the popup
    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["employeeId", "Name", "Surname", "category"]);
    
    // iterate over the field inputs to get their values
    for (const fieldInputElement of fieldInputs) {

        if (!(fieldInputElement instanceof HTMLElement)) return fail(`One of the field input elements is not a valid HTML element.`);

        const fieldInputId = fieldInputElement.id;
        if (!isNonEmptyString(fieldInputId)) return fail(`One of the field input elements is missing an id attribute.`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside field input "${fieldInputId}".`);

        let value = input.value.trim();
        const fieldName = getCanonicalFieldName(fieldInputElement, input);

        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;
        fieldInputElement.classList.toggle(MISSING_FIELD_CLASS, fieldIsMissing);
        input.classList.remove(MISSING_FIELD_CLASS);

        if (fieldIsMissing) missingFields.push(fieldName);
        if (fieldName === "Notes" && value.length === 0) value = " ";
        fieldInputValues[fieldName] = value;
    };

    let employeeId, Name, Surname, FullName, category, username;

    try{
        if (missingFields.length > 0) {
            return {ok: true, data: {missingFields}};
        }

        else {
            // de-structure the fieldInputValues to get the values for each field and then call the querywrapper.
            ({
                employeeId,
                Name,
                Surname,
                category, 
                username
            } = fieldInputValues);

            employeeId = isNonEmptyString(employeeId) ? employeeId.trim() : "";
            Name = isNonEmptyString(Name) ? Name.trim() : "";
            Surname = isNonEmptyString(Surname) ? Surname.trim() : "";
            category = isNonEmptyString(category) ? category.trim() : "";

            if (employeeId.length === 0) throw new Error("Employee ID cannot be empty.");
            if (Name.length === 0) throw new Error("Name cannot be empty.");
            if (Surname.length === 0) throw new Error("Surname cannot be empty.");
            if (category.length === 0) throw new Error("Category cannot be empty.");

            // since username is an optional field, we can guard it and trim it for safety
            username = isNonEmptyString(username) ? username.trim() : null;

            // generate the FullName from the Name and Surname fields
            FullName = `${Surname}, ${Name}`.trim();
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        }
    }; 

    // Get the categoryId needed by the database insert.
    let categoryId;
    try{
        // check if the value is a repeated one
        const isRepeatedValue = unwrapSync(checkRecordExistsByColumns(employees, {employeeId}, ["employeeId"]));
        if (isRepeatedValue) {
            const title = "Duplicate record";
            const message = `An employee with ID "${employeeId}" already exists.`;
            const detail = `If you want to modify this record, do it directly in the table.`;
            await unwrap(window.api.showErrorDialog(message, detail, title));

            return {ok: true};
        };

        // get the categoryId related to that category
        const filterInstructions = {category};
        const matchingRecords = unwrapSync(getRecordsThatMatchFilterPattern(employeeCategories, filterInstructions));
        if (matchingRecords.length === 0) throw new Error(`No matching category found for "${category}".`);
        if (matchingRecords.length > 1) throw new Error(`More than one categoryId found for "${category}".`);

        categoryId = matchingRecords[0]?.categoryId ?? null;
        if (!isNumericLike(categoryId)) throw new Error(`Invalid categoryId for category "${category}".`);
        // map to a real numeric value.
        categoryId = isNumeric(categoryId)? categoryId : Number(categoryId);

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
        
        // make the new row insertion
        // The rendered employees table is a composed SELECT and exposes the
        // category label rather than categoryId. Keep the local row aligned
        // with that displayed schema; the SQL query below still uses categoryId.
        const newRow = {employeeId, Name, Surname, FullName, category, username};
        
        // generate the insertion queryParams for the operation
        const employeeInsertionQueryParams = unwrapSync(insertEmployeeQueryParams(employeeId, Name, Surname, FullName, categoryId, username)); 

        // generate the operation
        const opId = tablesStates.getOpCounter();
        const op = makeInsertRowOpForComposedTable(groupId, opId, employeesTableId, newRow, [employeeInsertionQueryParams], true);
        if (!op) throw new Error("Could not create the insert-row operation for the new employee.");

        // make a new row insertion
        const employeesTable = unwrapSync(insertRow(employees, newRow));
        
        // push the operation to the tablesStates 
        tablesStates.op.push(op);
        // update the tablesStates for this table
        tablesStates[employeesTableId] = employeesTable;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while inserting new employee: ${err?.message ?? "Unknown error"}`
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
            "New employee inserted.",
            "",
            "Employees"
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
        unwrapSync(updateTableOnTablesStates(employeesTableId, tablesStates));
        unwrapSync(reRenderTable(tablesStates[employeesTableId], employeesTableId, tablesStates, tableData, registry, options));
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
