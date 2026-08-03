/**
 * 
 * Module that will contain the callbacks for the budget management pop-ups.
 * 
 */

import { isObject, isNonEmptyString, isArqueroTable, isNonEmptyArqueroTable, isDate, isNumeric, normalizeAnyDateToMySQLString, parseToNumeric, isEmptyObject, round6 } from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js"; 
import { insertOrReplacePriceOnDtBudgetPrice, insertOrReplaceQtyOnDtBudgetQty, copyBudgetScenario } from "../../../functions/callbacks/actions/budget_operations_callbacks.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { commitPendingMutableOpsForTable } from "../../../functions/callbacks/actions/commit_callbacks.js";
import { makeSetCellValueOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { isValidOperation, purgeOpsByGroupId, getCommitableOperations } from "../../../functions/utilities/operation_utilities.js";
import { getBaseTablesFromSet } from "../../../functions/utilities/table_data_utilities.js";
import { buildMainBudgetManagementTableForPart } from "../callbacks/callbacks.js";
import { validateAndMapBudgetScenarioDataFromEvent } from "./helpers.js";


const MISSING_FIELD_CLASS = "missing-field";
const READONLY_ATTRIBUTE_INPUTS = "readonly"; 
const DISABLED_CLASS_INPUT_FIELDS = "deactivated";
const VALID_ID_STATUS_TYPES = [1, 2];

const OEM_CHECKBOX_ID = "getDataFromOem";
const DELIVERIES_CHECKBOX_ID = "getDataFromDeliveries";
const EDI_CHECKBOX_ID = "getDataFromEdi";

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

function normalizePopupDateToMySQLString(value, label = "date") {
    if (!isNonEmptyString(value) && !isDate(value)) throw new Error(`${label} should be a non-empty date value.`);
    if (isDate(value)) return normalizeAnyDateToMySQLString(value, label);

    const raw = String(value).trim();
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (ymdMatch) {
        const year = Number(ymdMatch[1]);
        const month = Number(ymdMatch[2]);
        const day = Number(ymdMatch[3]);
        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day
        ) {
            throw new Error(`${label} must be a valid date.`);
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
    if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]);
        const year = Number(dmyMatch[3]);
        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day
        ) {
            throw new Error(`${label} must be a valid date.`);
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    return normalizeAnyDateToMySQLString(raw, label);
}


/**
 * Callback that will be assigned to the checkboxes inside the copy scenario popup. 
 * 
 * Function should get the container wrapper from the target event (checkbox)
 * Function should get all the fieldInputElements inside
 * Function has to check if the checkbox is checked or not.
 * - if checked: remove the deactivated class from the fieldInput element and suppress the readonly attribute of the inputs inside the input fields that don't have a div container. 
 * - if not checked: add the deactivated class to the fieldInput element.
 * 
 * 
 * @param {MouseEvent} e MouseEvent 
 * @param {Object} cfg configuration object for the callback.
 *  
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync function.
 */
export function onClickCheckBoxCopyScenarioPopup(e, cfg = {}) {
    const functionName = "onClickCheckBoxCopyScenarioPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    const target = e?.target;
    if (!(target instanceof HTMLElement)) return fail("Event target is not an HTML element");

    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector : "div.field-input";
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector : "input";

    const checkboxInput = target instanceof HTMLInputElement && target.type === "checkbox"
        ? target
        : target.closest("label")?.querySelector('input[type="checkbox"]');

    if (!(checkboxInput instanceof HTMLInputElement)) return {ok: true};

    const containerWithFieldInputs = checkboxInput.closest("div.left, div.center, div.right");
    if (!(containerWithFieldInputs instanceof HTMLElement)) return fail("Could not find container wrapper from event target");

    const fieldInputElements = containerWithFieldInputs.querySelectorAll(fieldInputSelector);
    if (!fieldInputElements || fieldInputElements.length === 0) return {ok: true};

    for (const fieldInputElement of fieldInputElements) {
        const hasDropdown = (fieldInputElement.querySelector("div.dropdown") instanceof HTMLElement);
        if (!(fieldInputElement instanceof HTMLElement)) continue;

        const inputInside = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(inputInside instanceof HTMLInputElement)) continue;

        if (checkboxInput.checked) {
            if (!hasDropdown) inputInside.removeAttribute(READONLY_ATTRIBUTE_INPUTS);
            fieldInputElement.classList.remove(DISABLED_CLASS_INPUT_FIELDS);
            fieldInputElement.classList.remove("missing-field");
        } else {
            inputInside.setAttribute(READONLY_ATTRIBUTE_INPUTS, "");
            fieldInputElement.classList.add(DISABLED_CLASS_INPUT_FIELDS);
            fieldInputElement.classList.remove("missing-field");
        }
    }

    return {ok: true};
}

/**
 *
 * Function to make a qty or price insertion to a part for a specific budget scenario.
 *
 * Function should get the popup container
 * Function should get the field inputs
 * Function should get the values from the field inputs
 * Function should toggle the missing field class if any field left
 * Function should get the fromDate and toDate and calculate the date range between them.
 * Function should iterate over the date range call the insertOrReplaceQtyOnDtBudgetQty to replace if existing register for that date (generates arrays of operations with same groupId)
 * Function should iterate over the date range call the insertOrReplacePriceOnDtBudgetQty to replace if existing register for that date (generates arrays of operations with same groupId)
 * (operations can either be of the kind 'set-cell' or 'insert-row' depending on if there is already a register for that date or not).
 * Function should get the operations generated by the insertOrReplaceQtyOnDtBudgetQty and insertOrReplacePriceOnDtBudgetQty and join them in a single array of operations.
 * Function should push the operations to the tablesStates and updateTablesOnTablesStates (update the changes to the tablesStates[tableId]).
 *
 * If the updating fails, we simply purge all the ops of the groupId generated in the previous steps to ensure there is no partial update on the tablesStates and updateTableOnTablesStates again.
 *
 * Function should call the buildMainBudgetManagementTableForPart to get the new data for the main budget management table for the specific IdDeftaParts
 * Function gets the fields that changed and generate the corresponding 'set-cell' operations for the main budget management table and push them to the tablesStates (not commitable).
 * Function tries to update dtBudgetManagementTable with the new operations and if it fails, it purges the operations with the groupId and
 * updates again the dtBudgetManagementTable, dtBudgetPriceTable and dtBudgetQtyTable tables to preserver the consistency of the tablesStates and the data between them.
 *
 * @param {MouseEvent} e mouse event that is generated on the click of the button the callback will be binded to.
 * @param {String} dtBudgetQtyTableId id of the budget quantity table view we use for the budgetManagement page.
 * @param {String} dtBudgetPriceTableId id of the budget price table view we use for the budgetManagement page.
 * @param {String} dtBudgetManagementTableId id of the budget management table view we use for the budgetManagement page.
 * @param {String} dtBudgetPartsTableId id of the budget parts table view we use for the budgetManagement page.
 * @param {Object} tablesStates object that contains all the states of the tables in the application, including the budget quantity and price tables.
 * @param {Object} tableData object that contains the 'bases' and 'views' of the tables.
 * @param {Object} tablesInformation object that contains the information of the tables, keys, formats, etc...e
 * @param {Object} behaviors object that contains the behaviors of the tables, including the functions to update the tables states and data.
 * @param {Object} registry object that has access to the functions to get and modify the grids.
 * @param {Object} cssClasses object that contains the css classes used in the tables and other parts of the application. (optional)
 * @param {Object} options object that contains parameters that can dictate how the function works (optional).
 * @param {Object} cfg object that contains the configuration for the render and dynamics of the popup.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard function for the return of the callback.
 */
export async function onClickAddBudgetQuantityPricePopUp(e, dtBudgetQtyTableId, dtBudgetPriceTableId, dtBudgetManagementTableId, dtBudgetPartsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the failing
    const functionName = "onClickAddBudgetQuantityPricePopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error.'}`}});

    // stop the event propagation
    e?.preventDefault();
    e?.stopPropagation();

    const showErrorDialog = async (message, detail = "", title = "Cannot insert row") => {
        try {
            if (globalThis.window?.api?.showErrorDialog) {
                await unwrap(window.api.showErrorDialog(message, detail, title));
            }
        } catch (_) {}
    };
    const showOverwriteConfirmationDialog = async () => {
        if (!globalThis.window?.api?.showCommitValidationDialog) return true;

        return await unwrap(window.api.showCommitValidationDialog(
            "Found existing elements for this date range",
            "One or more periods of the date range already have a value, do you want to proceed and overwrite them?",
            "Found existing values"
        ));
    };

    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    options = isObject(options) ? options : {};
    const dynamicsCfg = cfg.dynamics;

    // get the selector for the renderCfg
    const target = e?.target instanceof HTMLElement ? e.target : null;
    const popupSelector = isNonEmptyString(dynamicsCfg.popupSelector) ? dynamicsCfg.popupSelector.trim() : '.popup';
    const popup = target?.closest(popupSelector) ?? document.querySelector(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    const fieldInputs = Array.from(popup.querySelectorAll(fieldInputSelector));
    if (!fieldInputs || fieldInputs.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    // get the fieldInput's input element selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    // validate shared objects before doing any state mutation.
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) {
        return fail("tableData must contain bases and views objects.");
    }
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const tableIdsOptions = isObject(options.tableIds) ? options.tableIds : {};
    const tableIdsCfg = isObject(cfg.tableIds) ? cfg.tableIds : {};
    const coalesceTableId = (...values) => {
        for (const value of values) {
            if (isNonEmptyString(value)) return value.trim();
        }
        return "";
    };

    const dtBudgetPriceChangesAppTableId = coalesceTableId(
        options.dtBudgetPriceChangesAppTableId,
        tableIdsOptions.dtBudgetPriceChangesAppTableId,
        cfg.dtBudgetPriceChangesAppTableId,
        tableIdsCfg.dtBudgetPriceChangesAppTableId,
        "dtBudgetPriceChangesApp"
    );
    const dtBudgetQtyChangesAppTableId = coalesceTableId(
        options.dtBudgetQtyChangesAppTableId,
        tableIdsOptions.dtBudgetQtyChangesAppTableId,
        cfg.dtBudgetQtyChangesAppTableId,
        tableIdsCfg.dtBudgetQtyChangesAppTableId,
        "dtBudgetQtyChangesApp"
    );
    const priceChangesTypesTableId = coalesceTableId(
        options.priceChangesTypesTableId,
        tableIdsOptions.priceChangesTypesTableId,
        cfg.priceChangesTypesTableId,
        tableIdsCfg.priceChangesTypesTableId,
        "budgetPriceChangesTypes"
    );

    const requiredTableIds = [
        ["dtBudgetQtyTableId", dtBudgetQtyTableId],
        ["dtBudgetPriceTableId", dtBudgetPriceTableId],
        ["dtBudgetManagementTableId", dtBudgetManagementTableId],
        ["dtBudgetPartsTableId", dtBudgetPartsTableId],
        ["dtBudgetPriceChangesAppTableId", dtBudgetPriceChangesAppTableId],
        ["dtBudgetQtyChangesAppTableId", dtBudgetQtyChangesAppTableId],
        ["priceChangesTypesTableId", priceChangesTypesTableId]
    ];
    for (const [name, tableId] of requiredTableIds) {
        if (!isNonEmptyString(tableId)) return fail(`${name} must be a non-empty string.`);
    }

    // get the idBudget from the tablesStates
    let idBudget = tablesStates.idBudget;
    if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget is missing or not a number in tablesStates.");
    // guard the value.
    try{
        idBudget = Number(idBudget);
        if (!Number.isInteger(idBudget) || idBudget < 0) return fail("idBudget must be a positive integer.");
    }catch(err){
        return {ok:false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error processing idBudget from tablesStates."}`}}
    };

    // get the tables from the id's in the tablesStates
    const dtBudgetQtyTable = tablesStates[dtBudgetQtyTableId];
    const dtBudgetPriceTable = tablesStates[dtBudgetPriceTableId];
    const dtBudgetManagementTable = tablesStates[dtBudgetManagementTableId];
    const dtBudgetPartsTable = tablesStates[dtBudgetPartsTableId];
    const dtBudgetPriceChangesAppTable = tablesStates[dtBudgetPriceChangesAppTableId];
    const dtBudgetQtyChangesAppTable = tablesStates[dtBudgetQtyChangesAppTableId];
    const priceChangesTypesTable = tablesStates[priceChangesTypesTableId];

    // validate them as arquero tables
    if (!isArqueroTable(dtBudgetQtyTable)) return fail("dtBudgetQtyTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(dtBudgetPriceTable)) return fail("dtBudgetPriceTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(dtBudgetManagementTable)) return fail("dtBudgetManagementTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(dtBudgetPartsTable)) return fail("dtBudgetPartsTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(dtBudgetPriceChangesAppTable)) return fail("dtBudgetPriceChangesAppTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(dtBudgetQtyChangesAppTable)) return fail("dtBudgetQtyChangesAppTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(priceChangesTypesTable)) return fail("priceChangesTypesTableId does not correspond to a valid arquero table in tablesStates.");

    // get the fieldInput element inside the popup
    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["FromDate", "ToDate", "Quantity", "Price"]);

    // iterate over the field inputs to get their values
    for (const fieldInputElement of fieldInputs) {

        if (!(fieldInputElement instanceof HTMLElement)) return fail(`One of the field input elements is not a valid HTML element.`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside one field input.`);

        let value = input.value.trim();
        const fieldName = getCanonicalFieldName(fieldInputElement, input);
        if (!isNonEmptyString(fieldName)) continue;

        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;
        fieldInputElement.classList.toggle(MISSING_FIELD_CLASS, fieldIsMissing);
        input.classList.remove(MISSING_FIELD_CLASS);

        if (fieldIsMissing) missingFields.push(fieldName);
        if (fieldName === "Notes" && value.length === 0) value = " ";
        fieldInputValues[fieldName] = value;
    };

    // if there are fields missing, we can just return.
    if (missingFields.length > 0) return {ok: true, data: {missingFields}};

    for (const requiredField of requiredFields) {
        if (!Object.prototype.hasOwnProperty.call(fieldInputValues, requiredField)) {
            return fail(`Required popup field "${requiredField}" was not found.`);
        }
    }

    let fromDate;
    let toDate;
    let Quantity;
    let Price;
    try {
        fromDate = normalizePopupDateToMySQLString(fieldInputValues.FromDate, "From Date");
        toDate = normalizePopupDateToMySQLString(fieldInputValues.ToDate, "To Date");
        if (fromDate > toDate) throw new Error("From Date must be less than or equal to To Date.");

        Quantity = parseToNumeric(fieldInputValues.Quantity);
        Price = round6(parseToNumeric(fieldInputValues.Price));
        if (!Number.isInteger(Quantity)) throw new Error("Quantity must be an integer value.");
        if (!Number.isFinite(Price)) throw new Error("Price must be a valid number.");
    } catch (err) {
        await showErrorDialog(
            "The quantity/price popup contains invalid values.",
            err?.message ?? "Please check the dates, quantity and price.",
            "Cannot insert row"
        );
        return {ok: true};
    }

    // once validated, let's see if there is a selected row in the dtBudgetManagementTable
    let selectedRow = null;
    let rowKey = null;
    try{
        // get the grid for the budget management table.
        const dtBudgetManagementGrid = unwrapSync(registry.getGrid(dtBudgetManagementTableId));

        // get the selected rows in the dtBudgetManagementGrid.
        const selectedRowsDtBudgetManagement = dtBudgetManagementGrid?.getSelectedRows?.() ?? [];
        
        if (selectedRowsDtBudgetManagement.length === 0) {
            const title = 'Cannot insert row';
            const message = 'Please select a row in the main budget management table before adding a new quantity or price.';
            const detail = 'You have not selected any row.';
            await showErrorDialog(message, detail, title);
            return { ok: true };
        }

        else if (selectedRowsDtBudgetManagement.length > 1) {
            const title = 'Cannot insert row';
            const message = `Please select only one row in the main budget management table before adding a new quantity or price.`;
            const detail = `You have selected ${selectedRowsDtBudgetManagement.length} rows.`;
            await showErrorDialog(message, detail, title);
            return { ok: true };
        }
        // get the selected row.
        selectedRow = selectedRowsDtBudgetManagement[0].getData?.();
        rowKey = selectedRowsDtBudgetManagement[0].getIndex?.();
        if (rowKey == null && selectedRow?._id != null) rowKey = selectedRow._id;

        // check that the selected row is a valid object and not empty.
        if (!isObject(selectedRow) || Object.keys(selectedRow).length === 0) {
            const title = 'Cannot insert row';
            const message = 'The selected row in the main budget management table is empty or not valid. Please select a valid row before adding a new quantity or price.';
            const detail = 'The selected row data is empty or not an object.';
            await showErrorDialog(message, detail, title);
            return { ok: true };
        };

        if (rowKey == null){
            return fail(`The selected row in the main budget management table does not have a valid key/index. Row data: ${JSON.stringify(selectedRow)}`);
        };

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while checking for selected row in dtBudgetManagementTable."}`
            }
        };
    };

    // validate we didn't get an empty object
    if (!isObject(selectedRow) || Object.keys(selectedRow).length === 0) return fail(`Selected row in dtBudgetManagementTable is empty or not an object.`);

    // de-structure the row
    let {
        IdDeftaParts,
    } = selectedRow;

    if (!isNumeric(IdDeftaParts) && !isNonEmptyString(IdDeftaParts)) return fail(`Selected row in dtBudgetManagementTable has an invalid IdDeftaParts.`);
    IdDeftaParts = Number(IdDeftaParts);
    if (!Number.isInteger(IdDeftaParts)) return fail(`Selected row in dtBudgetManagementTable has an invalid IdDeftaParts.`);

    // generate a groupId for the whole operation batch.
    const generatedGroupId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    const groupId = isNonEmptyString(generatedGroupId) ? generatedGroupId.trim() : "";
    if (!isNonEmptyString(groupId)) return fail("Could not generate a valid groupId.");

    // define a variable that will contain all the operations
    const insertReplaceOps = [];
    try{
        // generate the operations
        const {operations: operationsQty = []} = unwrapSync(insertOrReplaceQtyOnDtBudgetQty(groupId, dtBudgetQtyTableId, tablesStates, idBudget, IdDeftaParts, fromDate, toDate, Quantity, 2));
        const {operations: operationsPrice = []} = unwrapSync(insertOrReplacePriceOnDtBudgetPrice(groupId, dtBudgetPriceTableId, tablesStates, idBudget, IdDeftaParts, fromDate, toDate, Price, 2));

        // we push the operations to the insertReplaceOps variable
        insertReplaceOps.push(...operationsQty, ...operationsPrice);
        // validate all operations
        if (!insertReplaceOps.every(isValidOperation)) throw new Error("One or more generated quantity/price operations are not valid.");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while processing the field values and selected row data."}`
            }
        };
    };

    const hasExistingDateValues = insertReplaceOps.some(op =>
        op?.kind === "set-cell" &&
        (op.tableId === dtBudgetQtyTableId || op.tableId === dtBudgetPriceTableId)
    );
    if (hasExistingDateValues) {
        let confirmedOverwrite = false;
        try {
            confirmedOverwrite = await showOverwriteConfirmationDialog();
        } catch (err) {
            return {
                ok: false,
                error: {
                    message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while confirming overwrite of existing values."}`
                }
            };
        }
        if (!confirmedOverwrite) return {ok: true, data: {cancelled: true, reason: "existing-values"}};
    }

    // update the tables on tablesStates with the operations generated
    try{
        // push the operations
        if (insertReplaceOps.length > 0) tablesStates.op.push(...insertReplaceOps);
        // update it on tablesStates
        unwrapSync(updateTableOnTablesStates(dtBudgetQtyTableId, tablesStates));
        unwrapSync(updateTableOnTablesStates(dtBudgetPriceTableId, tablesStates));

    }catch(err){
        // remove the operations with that groupId
        try{
            unwrapSync(purgeOpsByGroupId(tablesStates, groupId, {has: true, keepLoadOps: true}));
            unwrapSync(updateTableOnTablesStates(dtBudgetQtyTableId, tablesStates));
            unwrapSync(updateTableOnTablesStates(dtBudgetPriceTableId, tablesStates));
        }catch(err){
            // if we are not able to remove the operations with that groupId, we show an error dialog telling the user to reload the page for data consistency.
            const title = `Error in data consistency after failed operation.`;
            const message = `Error removing operations withe groupId: ${groupId}. Reload the page for data consistency (Crtl+R).`;
            const detail = `Error details: ${err?.message ?? "Unknown error updating table on tablesStates operation into tablesStates."}`;

            // show the dialog and return.
            await showErrorDialog(message, detail, title);
            return {ok: true};
        }
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while applying the operations to the tablesStates."}`
            }
        };
    };

    // recalculate the dtBudgetManagementTable with the new changes on the quantity and price tables.
    const operationsSetCellValue = [];
    try{
        // recalculate the main budget management table with the new changes on the quantity and price tables.
        let recalculatedDtBudgetManagementTable = await unwrap(
            buildMainBudgetManagementTableForPart(
                IdDeftaParts,
                dtBudgetPartsTableId,
                dtBudgetPriceTableId,
                dtBudgetPriceChangesAppTableId,
                dtBudgetQtyChangesAppTableId,
                dtBudgetQtyTableId,
                priceChangesTypesTableId,
                tablesStates));

        // get the row
        const rowToUpdate = recalculatedDtBudgetManagementTable.objects().find(row => Number(row.IdDeftaParts) === Number(IdDeftaParts));
        if (!rowToUpdate) throw new Error(`No row found in the recalculated dtBudgetManagementTable with IdDeftaParts equal to ${IdDeftaParts}, which should not happen since we are recalculating for that specific part.`);

        // Split recalculated fields between columns already present in the main table
        // and new year/amount columns that need to be introduced to the table shape.
        const blockedMainColumns = new Set(["_id", "_search"]);
        const dtBudgetManagementColumns = dtBudgetManagementTable
            .columnNames()
            .filter(colName => !blockedMainColumns.has(colName));
        const dtBudgetManagementColumnSet = new Set(dtBudgetManagementColumns);
        const rowToUpdateFields = Object.keys(rowToUpdate).filter(colName => !blockedMainColumns.has(colName));
        const commonColNames = rowToUpdateFields.filter(colName => dtBudgetManagementColumnSet.has(colName));
        const uncommonColNames = rowToUpdateFields.filter(colName => !dtBudgetManagementColumnSet.has(colName));

        // iterate over the columns to update the values on the rowToUpdate.
        for (const colName of commonColNames) {
            let oldValue = selectedRow[colName];
            let newValue = rowToUpdate[colName];

            const oldIsNumeric = oldValue !== null && oldValue !== undefined && String(oldValue).trim() !== "" && Number.isFinite(Number(oldValue));
            const newIsNumeric = newValue !== null && newValue !== undefined && String(newValue).trim() !== "" && Number.isFinite(Number(newValue));
            const valuesAreEqual = oldIsNumeric && newIsNumeric
                ? round6(Number(oldValue)) === round6(Number(newValue))
                : String(oldValue ?? "") === String(newValue ?? "");

            if (valuesAreEqual) continue;

            if (oldIsNumeric) oldValue = round6(Number(oldValue));
            if (newIsNumeric) newValue = round6(Number(newValue));

            // generate the opId
            const opId = tablesStates.getOpCounter();
            // generate the operation
            const op = makeSetCellValueOpForComposedTable(groupId, opId, dtBudgetManagementTableId, rowKey, colName, oldValue, newValue, selectedRow, [], false);
            // log the operation if valid
            if (op) operationsSetCellValue.push(op);
        }

        const mainTableRows = dtBudgetManagementTable.objects();
        for (const colName of uncommonColNames) {
            for (const mainTableRow of mainTableRows) {
                const mainTableRowKey = mainTableRow?._id;
                if (!isNumeric(mainTableRowKey)) throw new Error(`Could not find a valid _id for a row in dtBudgetManagementTable while adding column "${colName}".`);

                const isTargetPart = Number(mainTableRow?.IdDeftaParts) === Number(IdDeftaParts);
                const oldValue = mainTableRow[colName];
                const newValue = isTargetPart ? rowToUpdate[colName] : 0;

                const normalizedOldValue = Number.isFinite(Number(oldValue)) ? round6(Number(oldValue)) : oldValue;
                const normalizedNewValue = Number.isFinite(Number(newValue)) ? round6(Number(newValue)) : newValue;

                const opId = tablesStates.getOpCounter();
                const op = makeSetCellValueOpForComposedTable(
                    groupId,
                    opId,
                    dtBudgetManagementTableId,
                    mainTableRowKey,
                    colName,
                    normalizedOldValue,
                    normalizedNewValue,
                    mainTableRow,
                    [],
                    false
                );
                if (op) operationsSetCellValue.push(op);
            }
        }

        // validate and push the operations to set cell value in the dtBudgetManagementTable.
        if (!operationsSetCellValue.every(isValidOperation)) throw new Error(`One or more operations to set cell value in dtBudgetManagementTable are not valid. Operations: ${JSON.stringify(operationsSetCellValue)}`);
        if (operationsSetCellValue.length > 0) {
            tablesStates.op.push(...operationsSetCellValue);
            unwrapSync(updateTableOnTablesStates(dtBudgetManagementTableId, tablesStates));
        }

    }catch(err){
        // if error, we should just remove the operations and again update the table on tablesStates to be consistent.
        try{
            unwrapSync(purgeOpsByGroupId(tablesStates, groupId, {has: true, keepLoadOps: true}));
            unwrapSync(updateTableOnTablesStates(dtBudgetQtyTableId, tablesStates));
            unwrapSync(updateTableOnTablesStates(dtBudgetPriceTableId, tablesStates));
            unwrapSync(updateTableOnTablesStates(dtBudgetManagementTableId, tablesStates));
        }catch(err){
            // if we are not able to remove the operations with that groupId, we show an error dialog telling the user to reload the page for data consistency.
            const title = `Error in data consistency after failed operation.`;
            const message = `Error removing operations withe groupId: ${groupId}. Reload the page for data consistency (Crtl+R).`;
            const detail = `Error details: ${err?.message ?? "Unknown error updating table on tablesStates operation into tablesStates."}`;
            await showErrorDialog(message, detail, title);
        }
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while applying the quantity changes on the budget scenario."}`
            }
        };
    };

    // reRender the tables where this was applied
    try{
        // Defer grid rebuild one tick to avoid Tabulator event-target lookup races
        // while this click handler is still unwinding.
        await new Promise((resolve, reject) => {
            setTimeout(() => {
                try {
                    // get the base tables from the id's and re-render them all. (This is the most important task).
                    const allTablesToReRender = new Set([dtBudgetQtyTableId, dtBudgetPriceTableId, dtBudgetManagementTableId]);
                    const allBaseTablesToReRender = [...unwrapSync(getBaseTablesFromSet(allTablesToReRender, tableData))];

                    for (const tableId of allBaseTablesToReRender){
                        const table = tablesStates[tableId];
                        if (!isArqueroTable(table)) throw new Error(`Table with id "${tableId}" is not a valid Arquero table in tablesStates, which should not happen for base tables to re-render.`);

                        unwrapSync(reRenderTable(table, tableId, tablesStates, tableData, registry, options));
                    }

                    resolve();
                } catch (innerErr) {
                    reject(innerErr);
                }
            }, 0);
        });

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while re-rendering the tables after applying the quantity changes."}`
            }
        };
    };

    clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
    if (popup.parentElement instanceof HTMLElement) popup.parentElement.classList.add("hidden");
    else popup.classList.add("hidden");
    if (globalThis.window?.api?.showSuccessDialog) {
        const message = insertReplaceOps.length + operationsSetCellValue.length > 0
            ? "New quantity and price records were inserted or replaced on the budget scenario."
            : "No changes were necessary for the selected quantity and price values.";
        try {
            await unwrap(window.api.showSuccessDialog(
                message,
                "",
                "Budget Quantity and Price"
            ));
        } catch (_) {}
    }

    return {ok: true, data: {groupId, operations: [...insertReplaceOps, ...operationsSetCellValue]}}
};

export const onClickConfirmAddBudgetQuantityPricePopUp = onClickAddBudgetQuantityPricePopUp;

export async function onClickConfirmCopyScenarioPopup(e, tablesStates, registry, tablesInformation = {}, cfg = {}, options = {}, idStatusType = 1) {
    const functionName = "onClickConfirmCopyScenarioPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    const target = e?.target;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") return fail("tablesStates does not have the standard format.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");
    if (!isObject(tablesInformation)) tablesInformation = {};

    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    options = isObject(options) ? options : {};

    idStatusType = isNumeric(idStatusType) ? Number(idStatusType) : 1;
    if (!VALID_ID_STATUS_TYPES.includes(idStatusType)) idStatusType = 1;

    let originalIdBudget = tablesStates.idBudget;
    if (!isNumeric(originalIdBudget) && !isNonEmptyString(originalIdBudget)) return fail("idBudget is missing or not numeric in tablesStates.");
    originalIdBudget = isNumeric(originalIdBudget) ? originalIdBudget : Number(originalIdBudget);
    if (!Number.isInteger(originalIdBudget)) return fail("idBudget must be an integer.");

    const popupSelector = isNonEmptyString(cfg.dynamics.popup?.selector) ? cfg.dynamics.popup.selector.trim() : "div.popup";
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector.trim() : "div.field-input";
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector.trim() : "input";

    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    const fieldInputElements = Array.from(popup.querySelectorAll(fieldInputSelector))
        .filter((element) => element instanceof HTMLElement);
    if (fieldInputElements.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}".`);

    const findFieldInput = (fieldName) => fieldInputElements.find((element) => element.dataset.fieldName === fieldName);
    const readInputValue = (fieldName) => {
        const fieldInputElement = findFieldInput(fieldName);
        if (!(fieldInputElement instanceof HTMLElement)) throw new Error(`No field input element found for "${fieldName}".`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) throw new Error(`No input element found for "${fieldName}".`);

        return input.value.trim();
    };

    const checkboxIsChecked = (checkboxId) => {
        const checkbox = popup.querySelector(`#${checkboxId}`);
        return checkbox instanceof HTMLInputElement && checkbox.type === "checkbox" && checkbox.checked;
    };

    const validateCheckedSourceFields = () => {
        const checkedSourceSections = [
            {
                checkboxId: DELIVERIES_CHECKBOX_ID,
                fieldNames: ["DeliveriesFromDate", "DeliveriesToDate"]
            },
            {
                checkboxId: EDI_CHECKBOX_ID,
                fieldNames: ["EDIFromDate", "EDIToDate", "EDIDateAnalysis"]
            },
            {
                checkboxId: OEM_CHECKBOX_ID,
                fieldNames: ["OEMFromDate", "OEMToDate", "OEMImportedDate", "OEMPriorities"]
            }
        ];

        const missingFieldNames = [];
        for (const section of checkedSourceSections) {
            if (!checkboxIsChecked(section.checkboxId)) continue;

            const sectionFieldInputs = section.fieldNames
                .map((fieldName) => ({fieldName, fieldInputElement: findFieldInput(fieldName)}))
                .filter(({fieldInputElement}) => fieldInputElement instanceof HTMLElement);

            const sectionHasMissingFields = sectionFieldInputs.some(({fieldInputElement}) => {
                const input = fieldInputElement.querySelector(fieldInputInputSelector);
                return !(input instanceof HTMLInputElement) || input.value.trim().length === 0;
            });

            if (!sectionHasMissingFields) {
                for (const {fieldInputElement} of sectionFieldInputs) {
                    fieldInputElement.classList.remove(MISSING_FIELD_CLASS);
                }
                continue;
            }

            for (const {fieldName, fieldInputElement} of sectionFieldInputs) {
                const input = fieldInputElement.querySelector(fieldInputInputSelector);
                const fieldIsMissing = !(input instanceof HTMLInputElement) || input.value.trim().length === 0;
                fieldInputElement.classList.toggle(MISSING_FIELD_CLASS, fieldIsMissing);
                if (fieldIsMissing) missingFieldNames.push(fieldName);
            }
        }

        return missingFieldNames;
    };

    let originalScenarioName;
    let newScenarioName;
    let newScenarioDate;
    let BudgetScenario = {};
    let Deliveries = {};
    let EDI = {};
    let OEM = {};

    try {
        originalScenarioName = readInputValue("OriginalScenarioName");
        newScenarioName = readInputValue("NewScenarioName");
        newScenarioDate = readInputValue("NewScenarioDate");

        const originalScenarioFromDate = readInputValue("OriginalScenarioFromDate");
        const originalScenarioToDate = readInputValue("OriginalScenarioToDate");
        if (originalScenarioFromDate.length > 0 || originalScenarioToDate.length > 0) {
            BudgetScenario = {
                fromDate: originalScenarioFromDate,
                toDate: originalScenarioToDate
            };
        }

        const missingCheckedSourceFields = validateCheckedSourceFields();
        if (missingCheckedSourceFields.length > 0) {
            if (globalThis.window?.api?.showErrorDialog) {
                await unwrap(window.api.showErrorDialog(
                    "Some selected source fields are empty.",
                    `Fill the highlighted fields before copying the scenario:\n\t-${missingCheckedSourceFields.join("\n\t-")}`,
                    "Missing source fields"
                ));
            }
            return {ok: true, data: {validationFailed: true, missingFields: missingCheckedSourceFields}};
        }

        if (checkboxIsChecked(DELIVERIES_CHECKBOX_ID)) {
            Deliveries = {
                fromDate: readInputValue("DeliveriesFromDate"),
                toDate: readInputValue("DeliveriesToDate")
            };
        }

        if (checkboxIsChecked(EDI_CHECKBOX_ID)) {
            EDI = {
                fromDate: readInputValue("EDIFromDate"),
                toDate: readInputValue("EDIToDate"),
                dateAnalysis: readInputValue("EDIDateAnalysis")
            };
        }

        if (checkboxIsChecked(OEM_CHECKBOX_ID)) {
            OEM = {
                fromDate: readInputValue("OEMFromDate"),
                toDate: readInputValue("OEMToDate"),
                dateImported: readInputValue("OEMImportedDate"),
                priorities: readInputValue("OEMPriorities")
            };
        }
    } catch (err) {
        return fail(err?.message ?? "Error reading copy scenario popup fields.");
    }

    let mappedVariables;
    try {
        mappedVariables = await unwrap(validateAndMapBudgetScenarioDataFromEvent(
            e,
            originalScenarioName,
            newScenarioName,
            newScenarioDate,
            BudgetScenario,
            Deliveries,
            EDI,
            OEM,
            cfg
        ));
    } catch (err) {
        return {ok: true, data: {validationFailed: true, message: err?.message ?? "Invalid copy scenario data."}};
    }

    ({
        originalBudgetScenarioName: originalScenarioName,
        newBudgetScenarioName: newScenarioName,
        newBudgetScenarioDate: newScenarioDate,
        BudgetScenario,
        Deliveries,
        EDI,
        OEM
    } = mappedVariables);

    if (isEmptyObject(BudgetScenario) && isEmptyObject(Deliveries) && isEmptyObject(EDI) && isEmptyObject(OEM)) {
        if (globalThis.window?.api?.showErrorDialog) {
            await unwrap(window.api.showErrorDialog(
                "There is no data to copy for the budget scenario.",
                "Select at least one date range or source before confirming.",
                "No data to copy"
            ));
        }
        return {ok: true, data: {copied: false}};
    }

    try {
        const pendingMutableOps = unwrapSync(getCommitableOperations(tablesStates.op));
        if (pendingMutableOps.length > 0 && globalThis.window?.api?.showCommitValidationDialog) {
            const confirmed = await unwrap(window.api.showCommitValidationDialog(
                "Detected pending changes. Do you want to apply them before copying the scenario?",
                `There are ${pendingMutableOps.length} pending operations.\nIf you choose to apply them, the scenario will be copied with those changes included.`,
                "Pending changes"
            ));

            if (confirmed) {
                const tableIds = new Set();
                for (const op of pendingMutableOps) {
                    if (isNonEmptyString(op?.tableId)) tableIds.add(op.tableId);
                }

                for (const tableId of tableIds) {
                    await unwrap(commitPendingMutableOpsForTable(e, tableId, tablesStates, tablesInformation, options));
                }
            }
        }
    } catch (err) {
        return fail(`Error while checking or applying pending mutable operations: ${err?.message ?? "Unknown error."}`);
    }

    const budgetScenariosTableId = isNonEmptyString(cfg.budgetScenariosTableId)
        ? cfg.budgetScenariosTableId.trim()
        : (isNonEmptyString(options.budgetScenariosTableId) ? options.budgetScenariosTableId.trim() : "budgetScenarios");

    let idNewBudget;
    let idOldBudget;
    try {
        ({idNewBudget, idOldBudget} = await unwrap(copyBudgetScenario(
            originalIdBudget,
            newScenarioDate,
            newScenarioName,
            tablesStates,
            budgetScenariosTableId,
            BudgetScenario,
            idStatusType,
            Deliveries,
            EDI,
            OEM,
            options
        )));

        if (!isNumeric(idNewBudget) && !isNonEmptyString(idNewBudget)) return fail("idNewBudget returned from copyBudgetScenario is invalid.");
        if (!isNumeric(idOldBudget) && !isNonEmptyString(idOldBudget)) return fail("idOldBudget returned from copyBudgetScenario is invalid.");
    } catch (err) {
        return fail(err?.message ?? "Unknown error while copying the budget scenario.");
    }

    if (globalThis.window?.api?.showSuccessDialog) {
        await unwrap(window.api.showSuccessDialog(
            "Select it in the scenario selector to start working on it.",
            `The budget scenario "${idNewBudget} ${newScenarioName}" has been successfully copied from "${idOldBudget} ${originalScenarioName}".`,
            "Budget scenario copied"
        ));
    }

    try {
        clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
        for (const checkboxId of [DELIVERIES_CHECKBOX_ID, EDI_CHECKBOX_ID, OEM_CHECKBOX_ID]) {
            const checkbox = popup.querySelector(`#${checkboxId}`);
            if (checkbox instanceof HTMLInputElement) checkbox.checked = false;
        }
        for (const sourceFieldInput of popup.querySelectorAll(".popup-data-sources-grid div.field-input")) {
            if (!(sourceFieldInput instanceof HTMLElement)) continue;
            sourceFieldInput.classList.add("deactivated");
            const input = sourceFieldInput.querySelector(fieldInputInputSelector);
            if (input instanceof HTMLInputElement) input.setAttribute("readonly", "");
        }

        if (popup.parentElement instanceof HTMLElement) popup.parentElement.classList.add("hidden");
        else popup.classList.add("hidden");
    } catch (err) {
        return fail(err?.message ?? "Unknown error while clearing and hiding the popup.");
    }

    return {ok: true, data: {copied: true, idNewBudget, idOldBudget}};
};
