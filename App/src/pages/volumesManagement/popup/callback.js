import { unwrapSync, unwrap} from "../../../functions/utils.js"; 
import { 
    isObject, 
    isNonEmptyString, 
    isValidQueryParams,  
    isArqueroTable,
    isNumeric,
    isValidMySQLDateString,
} from "../../../functions/utilities/type_utilities.js";
import { refreshTable } from "../../../functions/callbacks/actions/history_callbacks.js";
import { insertRegisterIntoVehicleTableQueryParams, replaceInsertQtyForVehicleInVolumesSourceQueryParams } from "../../../queries/normalTableOperations/queryWrappers.js";
import { getLastRegisterFromVehicleTableQueryParams } from '../../../queries/loadTables/queryWrapper.js';
import { validateAndMapInsertNewVehiclePlantPopup, validateAndMapAddVolumesToVehiclePlantPopup } from "./helpers.js";
import { fillTimeGapsFirstOfMonth } from "../../../functions/utilities/time_utilities.js";

// declare the missing field class for the validation of the popup inputs.
const MISSING_FIELD_CLASS = 'missing-field';

const FIELD_NAME_ALIASES = {
    "Vehicle/Plant Name": "Name",
    "IHS Name": "IHSName",
    "Project Code": "ProjectCode",
    "MGF Group": "MGFGroup",
    "MGF Site": "MGFSite",
    "SOP": "SOP",
    "EOP": "EOP", 
    "From Date": "FromDate",
    "To Date": "ToDate",
    "Quantity": "Quantity"
};

// helper to get the canonical field name, starts searching on the field input element and goes down.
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

// clear the popup inputs and remove the missing field classes.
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

function stringEquals(a, b) {
    return String(a ?? "").trim() === String(b ?? "").trim();
}

function numericEquals(a, b) {
    return Number(a) === Number(b);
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
 * Confirm and create a new Vehicle/Plant record from the insert popup.
 *
 * The callback reads the popup fields, marks missing required values, delegates
 * format/type validation to `validateAndMapInsertNewVehiclePlantPopup`, checks
 * duplicates, inserts the next VehicleId, clears/closes the popup, and refreshes
 * the Vehicle/Plant table.
 *
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} vehiclePlantTableId table-state id for the loaded VehicleTable.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, and source tables.
 * @param {object} tableData table render/load metadata.
 * @param {object} registry grid registry exposing `getGrid`.
 * @param {object} tablesInformation table metadata.
 * @param {object} behaviors table behavior configuration.
 * @param {object} cssClasses classes used by table rendering.
 * @param {Array} syncElementInstructions elements to sync after refresh.
 * @param {object} options table/render options.
 * @param {object} cfg popup render/dynamics configuration.
 * @returns {Promise<{ok: true, data?: object} | {ok: false, error: {message: string}}>}
 */
export async function onClickConfirmButtonInsertNewVehiclePlantPopup (
    e,
    vehiclePlantTableId,
    tablesStates,
    tableData,
    registry,
    tablesInformation,
    behaviors,
    cssClasses = {},
    syncElementInstructions = [],
    options = {},
    cfg = {}
) {
    const functionName = "onClickConfirmButtonInsertNewVehiclePlantPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(vehiclePlantTableId)) return fail("vehiclePlantTableId must be a non-empty string.");
    vehiclePlantTableId = vehiclePlantTableId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(cssClasses)) cssClasses = {};
    if (!isObject(options)) options = {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    const vehiclePlantTable = tablesStates[vehiclePlantTableId];
    if (!isArqueroTable(vehiclePlantTable)) return fail(`The table state for vehiclePlantTableId "${vehiclePlantTableId}" is not a valid Arquero table.`);

    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    const popupSelector = isNonEmptyString(cfg.dynamics.popup?.selector) ? cfg.dynamics.popup.selector.trim() : ".popup";
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector.trim() : "div.field-input";
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector.trim() : "input";

    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    const fieldInputs = Array.from(popup.querySelectorAll(fieldInputSelector));
    if (fieldInputs.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["Name", "ProjectCode", "MGFGroup", "MGFSite", "SOP", "EOP"]);
    const expectedFields = ["Name", "IHSName", "ProjectCode", "MGFGroup", "MGFSite", "SOP", "EOP"];

    for (const fieldInputElement of fieldInputs) {
        if (!(fieldInputElement instanceof HTMLElement)) return fail("One of the field input elements is not a valid HTML element.");

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside one of the field inputs.`);

        const fieldName = getCanonicalFieldName(fieldInputElement, input);
        if (!isNonEmptyString(fieldName)) return fail("One of the field input elements is missing a valid field name.");

        const value = input.value.trim();
        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;

        if (fieldIsMissing) {
            fieldInputElement.classList.add(MISSING_FIELD_CLASS);
            missingFields.push(fieldName);
        } else {
            fieldInputElement.classList.remove(MISSING_FIELD_CLASS);
        }

        fieldInputValues[fieldName] = value;
    }

    const missingPopupFields = expectedFields.filter(fieldName => !Object.prototype.hasOwnProperty.call(fieldInputValues, fieldName));
    if (missingPopupFields.length > 0) {
        return fail(`The popup is missing field inputs for: ${missingPopupFields.join(", ")}.`);
    }

    if (missingFields.length > 0) {
        await unwrap(window.api.showErrorDialog(
            `Please fill in the missing fields: \n\t-${missingFields.join("\n\t-")}.`,
            "Name, Project Code, MGF Group, MGF Site, SOP, and EOP are required to create a new Vehicle/Plant.",
            "Missing required fields"
        ));
        return {ok: true, data: {missingFields}};
    }

    let Name;
    let IHSName;
    let ProjectCode;
    let MGFGroup;
    let MGFSite;
    let SOP;
    let EOP;

    try {
        const mappedValues = await unwrap(validateAndMapInsertNewVehiclePlantPopup(
            e,
            fieldInputValues.Name,
            fieldInputValues.IHSName,
            fieldInputValues.ProjectCode,
            fieldInputValues.MGFGroup,
            fieldInputValues.MGFSite,
            fieldInputValues.SOP,
            fieldInputValues.EOP,
            cfg
        ));

        ({Name, IHSName, ProjectCode, MGFGroup, MGFSite, SOP, EOP} = mappedValues);
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    try {
        const duplicatedRecord = vehiclePlantTable.objects().some(row =>
            stringEquals(row?.Name, Name)
            && stringEquals(row?.IHSName, IHSName)
            && stringEquals(row?.ProjectCode, ProjectCode)
            && stringEquals(row?.MGFGroup, MGFGroup)
            && stringEquals(row?.MGFSite, MGFSite)
            && dateEquals(row?.SOP, SOP)
            && dateEquals(row?.EOP, EOP)
        );

        if (duplicatedRecord) {
            await unwrap(window.api.showErrorDialog(
                "The Vehicle/Plant you are trying to insert already exists in the table.",
                `Name: ${Name}\nIHSName: ${IHSName}\nProjectCode: ${ProjectCode}\nMGFGroup: ${MGFGroup}\nMGFSite: ${MGFSite}\nSOP: ${SOP}\nEOP: ${EOP}`,
                "Register already found"
            ));
            return {ok: true};
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while checking duplicated Vehicle/Plant records: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    let newVehicleId;
    try {
        const lastVehicleRegisterQueryParams = unwrapSync(getLastRegisterFromVehicleTableQueryParams());
        const data = await unwrap(window.api.dbExecute(lastVehicleRegisterQueryParams, true));
        const rows = data?.rows;

        if (!Array.isArray(rows)) return fail(`Invalid response format when getting the last Vehicle register. Expected an array, got ${typeof rows}.`);
        if (rows.length > 1) {
            await unwrap(window.api.showErrorDialog(
                "Multiple registers were found when trying to get the last VehicleId from the Vehicle table.",
                `Registers found: ${JSON.stringify(rows)}`,
                "Multiple registers found"
            ));
            return {ok: false, error: {message: "Multiple registers found when trying to get the last VehicleId from the Vehicle table."}};
        }

        const lastVehicleId = rows.length === 1 && isNumericLike(rows[0]?.VehicleId) ? Number(rows[0].VehicleId) : 0;
        newVehicleId = lastVehicleId + 1;
    } catch (err) {
        try {
            await unwrap(window.api.showErrorDialog(
                "Couldn't read the last VehicleId to create the insertion.",
                `Error details: ${err?.message ?? "Unknown error."}\n\nThe new vehicle/plant was not registered. Please try again.`,
                "Couldn't register the new vehicle/plant"
            ));
        } catch (_) {}
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while getting the last VehicleId from the Vehicle table: ${err?.message ?? "Unknown error."}`
            }
        };
    }

    try {
        const insertNewRegisterQueryParams = unwrapSync(insertRegisterIntoVehicleTableQueryParams(newVehicleId, Name, IHSName, ProjectCode, MGFGroup, MGFSite, SOP, EOP));
        if (!isValidQueryParams(insertNewRegisterQueryParams)) return fail("Generated query parameters for inserting the new Vehicle/Plant are not valid.");
        await unwrap(window.api.dbExecute(insertNewRegisterQueryParams, false));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while inserting the new Vehicle/Plant: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    try {
        clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
        if (popup.parentElement instanceof HTMLElement) popup.parentElement.classList.add("hidden");
        else popup.classList.add("hidden");

        await unwrap(window.api.showSuccessDialog(
            "New record inserted into Vehicle/Plant.",
            "",
            "Vehicle/Plant inserted"
        ));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while closing the popup or showing the success dialog: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    try {
        await unwrap(refreshTable(vehiclePlantTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error refreshing the table after insertion."}`
            }
        };
    }

    return {ok: true};
};



/**
 * Confirm and insert/update volume records for the selected Vehicle/Plant.
 *
 * The callback reads the add-volumes popup fields, marks missing required values,
 * delegates format/type validation to `validateAndMapAddVolumesToVehiclePlantPopup`,
 * expands the requested date range to first-of-month dates, checks existing volume
 * records for the selected VehicleId, optionally replaces overlapping dates, executes
 * the generated query params as a batch, then clears/closes the popup and refreshes
 * the Volumes table.
 *
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} vehiclePlantTableId table-state id for the loaded VehicleTable.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, and source tables.
 * @param {object} tableData table render/load metadata.
 * @param {object} registry grid registry exposing `getGrid`.
 * @param {object} tablesInformation table metadata.
 * @param {object} behaviors table behavior configuration.
 * @param {object} cssClasses classes used by table rendering.
 * @param {Array} syncElementInstructions elements to sync after refresh.
 * @param {object} options table/render options.
 * @param {object} cfg popup render/dynamics configuration.
 * @returns {Promise<{ok: true, data?: object} | {ok: false, error: {message: string}}>}
 */
export async function onClickConfirmButtonAddVolumesToVehiclePlantPopup (
    e,
    vehiclePlantTableId,
    volumesTableId,
    tablesStates,
    tableData,
    registry,
    tablesInformation,
    behaviors,
    cssClasses = {},
    syncElementInstructions = [],
    options = {},
    cfg = {}
) {
    const functionName = "onClickConfirmButtonAddVolumesToVehiclePlantPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(vehiclePlantTableId)) return fail("vehiclePlantTableId must be a non-empty string.");
    vehiclePlantTableId = vehiclePlantTableId.trim();
    if (!isNonEmptyString(volumesTableId)) return fail("volumesTableId must be a non-empty string.");
    volumesTableId = volumesTableId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(cssClasses)) cssClasses = {};
    if (!isObject(options)) options = {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    // get the vehicle table
    const vehiclePlantTable = tablesStates[vehiclePlantTableId];
    if (!isArqueroTable(vehiclePlantTable)) return fail(`The table state for vehiclePlantTableId "${vehiclePlantTableId}" is not a valid Arquero table.`);

    // get the vehicle table grid
    let vehiclePlantGrid;
    try{
        vehiclePlantGrid = unwrapSync(registry.getGrid(vehiclePlantTableId));
        if (!isObject(vehiclePlantGrid)) return fail(`No grid found in the registry for vehiclePlantTableId "${vehiclePlantTableId}".`);
    } catch (error) {
        return fail(`Error while getting the grid for vehiclePlantTableId "${vehiclePlantTableId}": ${error.message}`);
    }; 

    // check that there is only one row selected in the vehicle table and capture the VehicleId corresponding.
    let vehicleId;
    try{
        const selectedRows = vehiclePlantGrid.getSelectedRows?.();
        if (!Array.isArray(selectedRows) || selectedRows.length !== 1) {
            await unwrap(window.api.showErrorDialog(
                "Invalid number of selected rows",
                `In order to insert a new volume register, you should select only one row. \nCurrent number of rows selected: ${Array.isArray(selectedRows) ? selectedRows.length : "Unknown"}. \nPlease select only one row and try again.`,
                "Invalid selection"
            ));
            return {ok: true, data: {selectedRowsCount: Array.isArray(selectedRows) ? selectedRows.length : null}};
        }
        const selectedRowData = selectedRows[0]?.getData?.();
        if (!isObject(selectedRowData)) return fail("The selected row data could not be read from the Vehicle/Plant grid.");

        vehicleId = selectedRowData.VehicleId;
        if (!isNumericLike(vehicleId)) {
            return fail("The selected row does not have a valid VehicleId.");
        }
        vehicleId = String(vehicleId).trim();
    } catch (err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while getting the selected vehicle/plant record: ${err?.message ?? "Unknown error."}`
            }
        }
    }

    // get the volumes table
    const volumesTable = tablesStates[volumesTableId];
    if (!isArqueroTable(volumesTable)) return fail(`The table state for volumesTableId "${volumesTableId}" is not a valid Arquero table.`);

    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    // get the dateImported from the dataset of the popup
    const dateImported = tablesStates.dateImported;
    if (!isValidMySQLDateString(dateImported)) return fail("The dateImported for the volumes import is not valid or missing. Please refresh the page and try again.");
    
    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    const popupSelector = isNonEmptyString(cfg.dynamics.popup?.selector) ? cfg.dynamics.popup.selector.trim() : ".popup";
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector.trim() : "div.field-input";
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector.trim() : "input";

    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    const fieldInputs = Array.from(popup.querySelectorAll(fieldInputSelector));
    if (fieldInputs.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["FromDate", "ToDate", "Quantity"]);
    const expectedFields = ["FromDate", "ToDate", "Quantity"];

    for (const fieldInputElement of fieldInputs) {
        if (!(fieldInputElement instanceof HTMLElement)) return fail("One of the field input elements is not a valid HTML element.");

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside one of the field inputs.`);

        const fieldName = getCanonicalFieldName(fieldInputElement, input);
        if (!isNonEmptyString(fieldName)) return fail("One of the field input elements is missing a valid field name.");

        const value = input.value.trim();
        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;

        if (fieldIsMissing) {
            fieldInputElement.classList.add(MISSING_FIELD_CLASS);
            missingFields.push(fieldName);
        } else {
            fieldInputElement.classList.remove(MISSING_FIELD_CLASS);
        }

        fieldInputValues[fieldName] = value;
    }

    const missingPopupFields = expectedFields.filter(fieldName => !Object.prototype.hasOwnProperty.call(fieldInputValues, fieldName));
    if (missingPopupFields.length > 0) {
        return fail(`The popup is missing field inputs for: ${missingPopupFields.join(", ")}.`);
    }

    if (missingFields.length > 0) {
        await unwrap(window.api.showErrorDialog(
            `Please fill in the missing fields: \n\t-${missingFields.join("\n\t-")}.`,
            "FromDate, ToDate, and Quantity are required to add volumes.",
            "Missing required fields"
        ));
        return {ok: true, data: {missingFields}};
    }

    let FromDate;
    let ToDate;
    let Quantity;

    try {
        const mappedValues = await unwrap(validateAndMapAddVolumesToVehiclePlantPopup(
            e,
            fieldInputValues.FromDate,
            fieldInputValues.ToDate,
            fieldInputValues.Quantity, 
            cfg
        ));
        
        ({FromDate, ToDate, Quantity} = mappedValues);

    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    // get the time expansions from date to date
    let dateExpansion;
    try{
        // get the time expansino for the given FromDate and ToDate
        dateExpansion = unwrapSync(fillTimeGapsFirstOfMonth(FromDate, ToDate));
        if (!Array.isArray(dateExpansion) || dateExpansion.length === 0) {
            return fail("The selected date range does not include any first-of-month requested dates.");
        }
        if (!dateExpansion.every(date => isValidMySQLDateString(date))) {
            return fail("The date expansion for the given FromDate and ToDate contains invalid dates. Please check the input values and try again.");
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while generating the date expansion for the given FromDate and ToDate: ${err?.message ?? "Unknown error"}`
            }
        }
    };

    // get the table and apply the filters, then we get the DateQuested columns and check if there are dates in common, if there are, show a popup to say if we want to override or not.
    let dateRequestedPerReference, commonRowDates;
    let overrideRecords = false;

    try{
        const volumesForVehiclePlantRows = volumesTable.objects().filter(row => numericEquals(row?.VehicleId, vehicleId));
        dateRequestedPerReference = volumesForVehiclePlantRows
            .map(row => normalizeDateOnlyForCompare(row?.DateRequested))
            .filter(isNonEmptyString);

        commonRowDates = dateExpansion.filter(date => dateRequestedPerReference.some(requestedDate => dateEquals(date, requestedDate)));
        
        if (commonRowDates.length > 0) {
            const replace = globalThis.window?.api?.showCommitValidationDialog
                ? await unwrap(window.api.showCommitValidationDialog(
                "Found existing volume records for the indicated time range.",
                `There are already volume records for this vehicle/plant with the following dates requested that overlap with the indicated time range:\n\n${commonRowDates.join("\n")}\n\nDo you want to replace the existing quantity with the new one for these dates?`,
                "Volume records already found"
                ))
                : false;
            overrideRecords = replace;
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while checking duplicated Volume records for the given Vehicle/Plant and date range: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 

    // make common rows a set
    commonRowDates = new Set(commonRowDates);

    // generate queryParamsArray
    let queryParamsArray = [];
    try{
        for (const dateRequested of dateExpansion) {
            if (!overrideRecords && commonRowDates.has(dateRequested)) continue;

            const queryParams = unwrapSync(replaceInsertQtyForVehicleInVolumesSourceQueryParams(dateImported, vehicleId, dateRequested, Quantity));
            if (!isValidQueryParams(queryParams)) {
                return fail("Generated query parameters for inserting/updating the volume records are not valid.");
            };

            queryParamsArray.push(queryParams);
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while generating the query parameters for inserting/updating the volume records: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 

    if (queryParamsArray.length === 0) {
        await unwrap(window.api.showSuccessDialog(
            "No volume records were changed.",
            "The selected date range only contained existing records and replacement was not confirmed.",
            "No changes applied"
        ));
        return {ok: true, data: {insertedOrUpdatedRows: 0}};
    }

    // execute the queries in a batch for atomicity
    try{
        await unwrap(window.api.dbExecuteBatch(queryParamsArray));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while executing the queries for inserting/updating the volume records: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 

    try {
        clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
        if (popup.parentElement instanceof HTMLElement) popup.parentElement.classList.add("hidden");
        else popup.classList.add("hidden");

        await unwrap(window.api.showSuccessDialog(
            "Volume records inserted or updated.",
            `${queryParamsArray.length} volume record(s) were applied for the selected Vehicle/Plant.`,
            "Volumes updated"
        ));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while closing the popup or showing the success dialog: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    try {
        await unwrap(refreshTable(volumesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error refreshing the table after insertion."}`
            }
        };
    }

    return {ok: true};
};
