import { unwrap, unwrapSync } from "../../../functions/utils.js";
import {
    isObject,
    isNonEmptyString,
    isArqueroTable,
    normalizeDateToMySQLString,
    isValidQueryParams
} from "../../../functions/utilities/type_utilities.js";
import { refreshTable } from "../../../functions/callbacks/actions/history_callbacks.js";
import { insertNewDeftaPartsQueryParams } from "../../../queries/budgetScenarioOperations/queryWrappers.js";

const MISSING_FIELD_CLASS = "missing-field";

const REQUIRED_FIELDS_FOR_NEW_DEFTA_PART = new Set([
    "CompanyCode",
    "CustomerPlantCode",
    "ProductCode",
    "CustomerPlantName",
    "CustomerProductCode",
    "ProductName",
    "MGFGroup",
    "MGFSite",
    "VehicleDeftaId",
    "Activity",
    "ProductFamily",
    "SubProductFamily",
    "BU",
    "KAM",
    "ProductSegment",
    "Position"
]);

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

export async function onClickConfirmButtonInsertNewDeftaPartPopup(e, deftaPartsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    const functionName = "onClickConfirmButtonInsertNewDeftaPartPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(deftaPartsTableId)) return fail("deftaPartsTableId must be a non-empty string.");
    deftaPartsTableId = deftaPartsTableId.trim();
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(options)) return fail("options must be an object.");
    if (!isObject(cssClasses)) cssClasses = {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    const deftaParts = tablesStates[deftaPartsTableId];
    if (!isArqueroTable(deftaParts)) return fail(`The table state for deftaPartsTableId "${deftaPartsTableId}" is not a valid Arquero table.`);

    cfg = isObject(cfg) ? cfg : {};
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    const popupSelector = isNonEmptyString(cfg.dynamics.popup?.selector) ? cfg.dynamics.popup.selector.trim() : ".popup";
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector.trim() : "div.field-input";
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector.trim() : "input";

    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    const fieldInputElements = popup.querySelectorAll(fieldInputSelector);
    if (fieldInputElements.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    const fieldValueDict = {};
    const missingFields = [];

    for (const fieldInputElement of fieldInputElements) {
        if (!(fieldInputElement instanceof HTMLElement)) return fail("One of the field input elements is not a valid HTML element.");

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside one of the field inputs.`);
        if (!input.id) return fail("One of the input elements inside the field inputs is missing an id attribute.");

        const fieldName = fieldInputElement.getAttribute("data-field-name")?.trim();
        if (!isNonEmptyString(fieldName)) return fail("One of the field input elements is missing a valid data-field-name attribute.");

        const value = input.value.trim();
        if (value.length === 0) {
            missingFields.push(fieldName);
            fieldInputElement.classList.add(MISSING_FIELD_CLASS);
        } else {
            fieldInputElement.classList.remove(MISSING_FIELD_CLASS);
        }

        fieldValueDict[fieldName] = value;
    }

    if (missingFields.length > 0) {
        await unwrap(window.api.showErrorDialog(
            `Please fill in the missing fields: \n\t-${missingFields.join("\n\t-")}.`,
            "All fields are required to create a new Defta Part.",
            "Missing required fields"
        ));
        return {ok: true};
    }

    let creationDate;
    try {
        creationDate = normalizeDateToMySQLString(new Date());
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while processing the creation date: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    const missingRequiredFields = [...REQUIRED_FIELDS_FOR_NEW_DEFTA_PART].filter(field => !(field in fieldValueDict));
    if (missingRequiredFields.length > 0) {
        await unwrap(window.api.showErrorDialog(
            `The following required fields are missing: \n\t-${missingRequiredFields.join("\n\t-")}.`,
            "All fields are required to create a new Defta Part.\nContact developer team if error persists.",
            "Missing required fields."
        ));
        return {ok: true};
    }

    try {
        const duplicatedPart = deftaParts.objects().some(row =>
            stringEquals(row?.CompanyCode, fieldValueDict.CompanyCode)
            && stringEquals(row?.CustomerPlantCode, fieldValueDict.CustomerPlantCode)
            && stringEquals(row?.ProductCode, fieldValueDict.ProductCode)
        );

        if (duplicatedPart) {
            await unwrap(window.api.showErrorDialog(
                "This Defta Part already exists.",
                `Company Code: ${fieldValueDict.CompanyCode}\nCustomer Plant Code: ${fieldValueDict.CustomerPlantCode}\nProduct Code: ${fieldValueDict.ProductCode}`,
                "Insert Defta Part"
            ));
            return {ok: true};
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while checking duplicate Defta Part keys: ${err?.message ?? "Unknown error"}`
            }
        };
    }

    let queryParams;
    try {
        queryParams = unwrapSync(insertNewDeftaPartsQueryParams(
            fieldValueDict.CompanyCode,
            fieldValueDict.CustomerPlantCode,
            fieldValueDict.ProductCode,
            fieldValueDict.CustomerPlantName,
            fieldValueDict.CustomerProductCode,
            fieldValueDict.ProductName,
            fieldValueDict.MGFGroup,
            fieldValueDict.MGFSite,
            fieldValueDict.VehicleDeftaId,
            fieldValueDict.Activity,
            fieldValueDict.ProductFamily,
            fieldValueDict.SubProductFamily,
            fieldValueDict.BU,
            fieldValueDict.KAM,
            fieldValueDict.ProductSegment,
            fieldValueDict.Position,
            creationDate
        ));

        if (!isValidQueryParams(queryParams)) return fail("Generated query parameters for inserting new Defta Part are not valid.");
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "while getting the queryParams"}`
            }
        };
    }

    try {
        await unwrap(window.api.dbExecute(queryParams, false));
        await unwrap(window.api.showSuccessDialog(
            "New Defta Part inserted successfully.",
            "",
            "Insert Defta Part"
        ));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "while executing the insert query"}`
            }
        };
    }

    clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
    if (popup.parentElement instanceof HTMLElement) popup.parentElement.classList.add("hidden");

    try {
        await unwrap(refreshTable(deftaPartsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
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
