import { isObject, isNonEmptyString, isArqueroTable, isNumeric } from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { applyNewQtyChangesOnBudgetScenarioQueryParams } from "../../../functions/callbacks/actions/budget_operations_callbacks.js";
import { refreshTable } from "../../../functions/callbacks/actions/history_callbacks.js";
import {
    insertNewQtyChangeQueryParams,
    removeBudgetQtyChangesForSpecificConditionsQueryParams
} from "../../../queries/budgetScenarioOperations/queryWrappers.js";

const MISSING_FIELD_CLASS = "missing-field";

const FIELD_NAME_ALIASES = {
    "Type of Change": "Type",
    "From date": "FromDate",
    "From Date": "FromDate",
    "Input_FromDate": "FromDate",
    "To date": "ToDate",
    "To Date": "ToDate",
    "Input_ToDate": "ToDate",
    "Value": "Value",
    "Quantity": "Quantity",
    "Input_Quantity": "Quantity",
    "Price": "Price",
    "Input_Price": "Price",
    "Actual Price": "ActualPrice",
    "ActualPrice": "ActualPrice",
    "Amount": "Amount",
    "Percentage": "Percent",
    "Percent": "Percent",
    "Notes": "Notes"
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

function stringEquals(a, b) {
    return String(a ?? "").trim() === String(b ?? "").trim();
}

function normalizeDateOnlyForCompare(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString().slice(0, 10);
    }

    const raw = String(value ?? "").trim();
    const match = raw.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
    if (!match) return "";

    return `${match[1]}-${match[2]}-${match[3]}`;
}

function dateEquals(a, b) {
    const left = normalizeDateOnlyForCompare(a);
    const right = normalizeDateOnlyForCompare(b);
    return left.length > 0 && right.length > 0 && left === right;
}

function isNumericLike(value) {
    return isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));
}

/**
 * Confirm and create a new quantity change from the insert-quantity popup.
 *
 * Behavior mirrors the legacy VB flow:
 * - required fields are CompanyCode, CustomerPlantCode, ProductCode, Type,
 *   FromDate, ToDate and Value;
 * - Notes is optional and is stored as a single blank space when empty;
 * - missing required fields only toggle the `missing-field` class and do not
 *   show an error dialog;
 * - once valid, the function checks that the selected part exists, checks for
 *   duplicate quantity-change settings with the same date range, inserts the BudgetQtyChanges row, and
 *   applies that change to BudgetQtyChangesApp/BudgetQty.
 *
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} budgetQtyChangesTableId table-state id for the loaded BudgetQtyChanges table.
 * @param {string} deftaPartsTableId table-state id for the loaded DeftaParts table.
 * @param {string} qtyChangesTypeTableId table-state id for the loaded QtyChangesType table.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, `idBudget`, and source tables.
 * @param {object} tableData page table data definition.
 * @param {object} tablesInformation loaded tables metadata.
 * @param {object} behaviors page table behaviors.
 * @param {object} registry page grid registry.
 * @param {object} cssClasses CSS classes configuration.
 * @param {Array} syncElementInstructions synchronization instructions for elements.
 * @param {object} options additional options.
 * @param {object} cfg popup render/dynamics configuration.
 * @returns {Promise<{ok: true, data?: object} | {ok: false, error: {message: string}}>}
 */
export async function onClickConfirmButtonInsertQuantityChangePopUp (e, budgetQtyChangesTableId, deftaPartsTableId, qtyChangesTypeTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    // helper function for the failer
    const functionName = "onClickConfirmButtonInsertQuantityChangePopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // stop propagation to avoid triggering other click events
    e?.stopPropagation?.();
    e?.preventDefault?.();
    // get the budgetQtyChanges table state
    const budgetQtyChanges = tablesStates[budgetQtyChangesTableId];
    if (!isArqueroTable(budgetQtyChanges)) return fail(`The table state for budgetQtyChangesTableId "${budgetQtyChangesTableId}" is not a valid Arquero table.`);

    // get the deftaParts table state
    const deftaParts = tablesStates[deftaPartsTableId];
    if (!isArqueroTable(deftaParts)) return fail(`The table state for deftaPartsTableId "${deftaPartsTableId}" is not a valid Arquero table.`);

    // get the qtyChangesType table state
    const qtyChangesType = tablesStates[qtyChangesTypeTableId];
    if (!isArqueroTable(qtyChangesType)) return fail(`The table state for qtyChangesTypeTableId "${qtyChangesTypeTableId}" is not a valid Arquero table.`);

    // get the target element
    const target = e?.target;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates must be an object with an op array.");
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // guard the default parameters./
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    options = isObject(options) ? options : {};
    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};

    // validate the budgetQtyChangesTableId
    if (!isNonEmptyString(budgetQtyChangesTableId)) return fail("budgetQtyChangesTableId must be a non-empty string.");
    if (!isNonEmptyString(deftaPartsTableId)) return fail("deftaPartsTableId must be a non-empty string.");
    if (!isNonEmptyString(qtyChangesTypeTableId)) return fail("qtyChangesTypeTableId must be a non-empty string.");

    budgetQtyChangesTableId = budgetQtyChangesTableId.trim();
    deftaPartsTableId = deftaPartsTableId.trim();
    qtyChangesTypeTableId = qtyChangesTypeTableId.trim();
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    };

    // get idBudget from tablesStates
    let idBudget = tablesStates.idBudget;
    if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget is missing or not a number in tablesStates.");
    try{
        idBudget = Number(idBudget);
        if (!Number.isInteger(idBudget) || idBudget < 0) return fail("idBudget must be a positive integer.");
    }catch(err){
        return {ok:false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error processing the confirm action."}`}}
    };

    // get the popup element
    const dynamicsCfg = isObject(cfg.render) ? cfg.render : {};

    // get the selector for the renderCfg
    const popupSelector = isNonEmptyString(dynamicsCfg.popupSelector) ? dynamicsCfg.popupSelector.trim() : '.popup';
    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    const fieldInputs = popup.querySelectorAll(fieldInputSelector);
    if (!fieldInputs || fieldInputs.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    // get the fieldInput's input element selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    // get the fieldInput element inside the popup
    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["CompanyCode", "CustomerPlantCode", "ProductCode", "Type", "FromDate", "ToDate", "Value"]);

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


    // de-structure the fieldInputValues to get the values for each field and then call the querywrapper.
    let {
        CompanyCode,
        CustomerPlantCode,
        ProductCode,
        Type,
        FromDate,
        ToDate,
        Value,
        Notes
    } = fieldInputValues;

    // define the idQtyChangesType
    let idQtyChangesType, idDeftaPart;

    try{
        if (missingFields.length > 0) {
            return {ok: true, data: {missingFields}};
        }

        FromDate = FromDate.trim();
        ToDate = ToDate.trim();
        Value = String(Value ?? "").replaceAll("_", "").trim();
        Notes = isNonEmptyString(Notes) ? Notes.trim() : " ";

        const matchingParts = deftaParts.objects().filter(row =>
            stringEquals(row.CompanyCode, CompanyCode)
            && stringEquals(row.CustomerPlantCode, CustomerPlantCode)
            && stringEquals(row.ProductCode, ProductCode)
        );

        if (matchingParts.length === 0) {
            const title = "Part not found";
            const message = "The part selected does not exist on the system. Review the data.";
            const detail = `CompanyCode: ${CompanyCode}\nCustomerPlantCode: ${CustomerPlantCode}\nProductCode: ${ProductCode}`;
            await unwrap(window.api.showErrorDialog(message, detail, title));
            return {ok: true};
        }

        idDeftaPart = matchingParts[0]?.IdDeftaParts ?? null;
        if (!isNumericLike(idDeftaPart)) {
            throw new Error(`Could not find a valid IdDeftaParts for the selected CompanyCode, CustomerPlantCode and ProductCode.`);
        }

        // get the IdQtyChangesType for the corresponding Type
        idQtyChangesType = qtyChangesType.objects().find(row => stringEquals(row.Type, Type))?.IdQtyChangesType ?? null;
        if (!isNumericLike(idQtyChangesType)) {
            throw new Error(`Could not find a matching IdQtyChangesType for the provided Type.`);
        }

        const duplicateExists = budgetQtyChanges.objects().some(row =>
            stringEquals(row.CompanyCode, CompanyCode)
            && stringEquals(row.CustomerPlantCode, CustomerPlantCode)
            && stringEquals(row.ProductCode, ProductCode)
            && (
                stringEquals(row.Type, Type)
                || (
                    isNumericLike(row.IdDeftaParts)
                    && isNumericLike(row.IdQtyChangesType)
                    && Number(row.IdDeftaParts) === Number(idDeftaPart)
                    && Number(row.IdQtyChangesType) === Number(idQtyChangesType)
                )
            )
            && dateEquals(row.FromDate, FromDate)
            && dateEquals(row.ToDate, ToDate)
        );

        if (duplicateExists) {
            const title = "Duplicate record";
            const message = `A record with the same key fields already exists in the table. \n\nKey fields are: CompanyCode, CustomerPlantCode, ProductCode, Type, FromDate and ToDate.`;
            const detail = `If you want to modify this record, do it directly in the table.`;
            await unwrap(window.api.showErrorDialog(message, detail, title));

            // close the popup
            // toggle the hidden class to the popup element to hide it.

            return {ok: true};
        }

        // query to insert the change
        const insertBudgetQtyChangesQueryParams = unwrapSync(insertNewQtyChangeQueryParams(idBudget, idDeftaPart, idQtyChangesType, FromDate, ToDate, Value, Notes));

        await unwrap(window.api.dbExecute(insertBudgetQtyChangesQueryParams, false));

    }catch(err){
        try{
            const queryParamsDelete = unwrapSync(removeBudgetQtyChangesForSpecificConditionsQueryParams(idBudget, idDeftaPart, idQtyChangesType, FromDate, ToDate));
            await unwrap(window.api.dbExecute(queryParamsDelete, false));

            const title = `Error inserting quantity change`;
            const message = `An error occurred while inserting the quantity change into de database.`;
            const detail = `Insertion was deleted, you can proceed normally.`;
            await unwrap(window.api.showErrorDialog(message, detail, title));
        }catch(err){
            const title = `Error inserting quantity change`;
            const message = `An error occurred while inserting the quantity change into de database.`;
            const detail = `There may be a data inconsistency.\nContact the developer team with the following error message:\n\n${err?.message ?? "Unknown error"}`;
            try{
                await unwrap(window.api.showErrorDialog(message, detail, title));
            }catch(_){}
        }

        return fail(err?.message ?? "The quantity change insertion failed and was rolled back.");
    }

    try{
        const applyResult = await unwrap(applyNewQtyChangesOnBudgetScenarioQueryParams(idDeftaPart, idBudget, idQtyChangesType, FromDate, ToDate));
        if (applyResult?.applied === false) {
            throw new Error(applyResult.reason ?? "The quantity change was inserted but could not be applied.");
        }

        clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
        if (popup.parentElement instanceof HTMLElement) popup.parentElement.classList.add("hidden");
        else popup.classList.add("hidden");
        await unwrap(window.api.showSuccessDialog(
            "New record inserted and applied into Quantity Budget Changes.",
            "",
            "Quantity Budget Changes"
        ));


    }catch(err){
        try{
            const queryParamsDelete = unwrapSync(removeBudgetQtyChangesForSpecificConditionsQueryParams(idBudget, idDeftaPart, idQtyChangesType, FromDate, ToDate));
            await unwrap(window.api.dbExecute(queryParamsDelete, false));

            const title = `Error inserting quantity change`;
            const message = `An error occurred while inserting the quantity change into de database.`;
            const detail = `Insertion was deleted, you can proceed normally.`;
            await unwrap(window.api.showErrorDialog(message, detail, title));
        }catch(err){
            const title = `Error inserting quantity change`;
            const message = `An error occurred while inserting the quantity change into de database.`;
            const detail = `There may be a data inconsistency.\nContact the developer team with the following error message:\n\n${err?.message ?? "Unknown error"}`;
            try{
                await unwrap(window.api.showErrorDialog(message, detail, title));
            }catch(_){}
        }

        return fail(err?.message ?? "The quantity change application failed and was rolled back.");
    };

    // make a refresh of the table
    // refresh the table by re-applying the current filters.
    try{
        await unwrap(refreshTable(budgetQtyChangesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error refreshing the table after deletion."}`
            }
        }
    }
    return {ok: true};

};

/**
 * Cancel the insert-quantity popup interaction.
 *
 * This callback intentionally performs only UI cleanup: it clears popup inputs,
 * removes any `missing-field` markers from the field wrappers/inputs, and hides
 * the popup container. It does not log operations into `tablesStates.op`,
 * because cancelling a transient popup should not affect undo/redo or database
 * commit history.
 *
 * @param {MouseEvent} e click event from the Cancel button.
 * @param {string} popupContainerId DOM id of the popup wrapper/container to hide.
 * @param {object} tablesStates shared table state, accepted for callback signature parity.
 * @param {object} cfg popup render/dynamics configuration.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onClickCancelButtonInsertQuantityChangePopUp (e, popupContainerId, tablesStates, cfg = {}) {
    // helper for the fail
    const functionName = "onClickCancelButtonInsertQuantityChangePopUp";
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
