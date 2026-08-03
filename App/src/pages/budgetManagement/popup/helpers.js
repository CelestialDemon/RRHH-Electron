/** 
 * 
 * Module that contains helper functions for the popups in this page.
 * 
 */ 
   
import { isObject, isNonEmptyString, isDate, normalizeDateToMySQLString, normalizeAnyDateToMySQLString, isValidMySQLDateString, isEmptyObject } from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { fillTimeGapsFirstOfMonth } from "../../../functions/utilities/time_utilities.js";
   
const MISSING_FIELD_CLASS = "missing-field";


/**
 * 
 * Function that validates the data of the budget scenario from the event of the pop-up, and maps it to the corresponding variables.
 * Function also has to check the structure.
 * 
 * 1. Function has to check the originalBudgetScenarioName, newBudgetScenarioName, newBudgetScenarioDate parameters. And in 
 *    case of any error, we should toggle the missing field class for the corresponding field input element and show an error dialog with what 
 *    happened.
 * 
 * 2. Function has to check the structure of:
 * 
 *    - BudgetScenario: 
 *        - fromDate
 *        - toDate
 *    - Deliveries:
 *        - fromDate
 *        - toDate
 *    - EDI:
 *        - fromDate
 *        - toDate
 *        - dateAnalysis
 *    - OEM:
 *        - fromDate
 *        - toDate
 *        - dateImported
 *        - priorities
 * 
 * The structure can either be completely empty or have all the fields with the correct format.
 * 
 * 3. Function has to validate that the dates are in the correct format and map them to valid mysqlString dates (if there aren't already). If 
 *    there are any errors in the format, we should toggle the missing field class for the corresponding field input element and show an error dialog
 *    with the issue.
 * 
 * 4. Function has to check that the fromDate and toDate of each section that is not empty, don't overlap periods. If an overlap occurs, we should
 *    toggle the missing field class to both field input elements and show an error dialog with the issue.
 * 
 * 5. Function returns the mapped parameters to the correct datatypes and formats if all is good or throws an error in the process. 
 *
 * @param {MouseEvent} e event of the pop-up form submission.  
 * @param {String} originalBudgetScenarioName name of the original budget scenario.
 * @param {String} newBudgetScenarioName name of the new budget scenario.
 * @param {String} newBudgetScenarioDate date of the new budget scenario.
 * @param {Object} BudgetScenario object that contains the data from the BudgetScenario. (can be empty if the user didn't select to copy any data).
 * @param {String | Date} [BudgetScenario.fromDate] fromDate of the budget scenario section selection. (optional param, depends on the creation).
 * @param {String | Date} [BudgetScenario.toDate] toDate of the budget scenario section selection. (optional param, depends on the creation).
 * @param {Number} [idStatusType] default to 1 (open).
 * @param {Object} Deliveries object that contains the info of the deliveries section (can be empty if the user didn't select to copy any data).
 * @param {String | Date} [Deliveries.fromDate] fromDate of the deliveries section selection. (optional param, depends on the creation).
 * @param {String | Date} [Deliveries.toDate] toDate of the deliveries section selection. (optional param, depends on the creation).
 * @param {Object} EDI object that contains the info of the EDI section (can be empty if the user didn't select to copy any data).
 * @param {String | Date} [EDI.fromDate] fromDate of the EDI section selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.toDate] toDate of the EDI section selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.dateAnalysis] date of the analysis of the EDI selection, that is the date that will be used to load the EDI quantities. (optional param, depends on the creation).
 * @param {Object} OEM object that contains the info of the OEM section (can be empty if the user didn't select to copy any data).
 * @param {String | Date} [OEM.fromDate] fromDate of the OEM section selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.toDate] toDate of the OEM section selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.dateImported] date of the import of the OEM selection, that is the date that will be used to load the OEM quantities. (optional param, depends on the creation).
 * @param {String} [OEM.Priorities] priorities of the OEM selection, that is the string that will be used to determine which OEM rows are imported based on their IdOEMSourceType. If the string contains "IHS", only rows with IdOEMSourceType = 1 are imported, otherwise, rows with IdOEMSourceType different than 1 are imported. (optional param, depends on the creation).
 * 
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}} standard response for async function. 
 * In case of success, the data object contains the mapped and validated parameters: 
 * {originalBudgetScenarioName, newBudgetScenarioName, newBudgetScenarioDate, BudgetScenario, Deliveries, EDI, OEM}.
 */
export async function validateAndMapBudgetScenarioDataFromEvent(
    e, 
    originalBudgetScenarioName, 
    newBudgetScenarioName, 
    newBudgetScenarioDate, 
    BudgetScenario, 
    Deliveries, 
    EDI, 
    OEM, 
    cfg = {}
) {
    const functionName = "validateAndMapBudgetScenarioDataFromEvent";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});

    const target = e?.target;
    if (!target || !(target instanceof Element)) return fail("Invalid event target.");

    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    const popupSelector = isNonEmptyString(cfg.dynamics.popup?.selector) ? cfg.dynamics.popup.selector : "div.popup";
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector : ".field-input";
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector : "input";

    const popup = target.closest(popupSelector);
    if (!popup) return fail("Could not find the popup element from the event target.");
    const fieldInputElements = Array.from(popup.querySelectorAll(fieldInputSelector))
        .filter((el) => el instanceof HTMLElement);
    if (fieldInputElements.length === 0) return fail("Could not find any field input in the popup.");

    const fieldNames = {
        OriginalScenarioName: "OriginalScenarioName",
        NewScenarioName: "NewScenarioName",
        NewScenarioDate: "NewScenarioDate",
        BudgetScenario: {
            fromDate: "OriginalScenarioFromDate",
            toDate: "OriginalScenarioToDate"
        },
        Deliveries: {
            fromDate: "DeliveriesFromDate",
            toDate: "DeliveriesToDate"
        },
        EDI: {
            fromDate: "EDIFromDate",
            toDate: "EDIToDate",
            dateAnalysis: "EDIDateAnalysis"
        },
        OEM: {
            fromDate: "OEMFromDate",
            toDate: "OEMToDate",
            dateImported: "OEMImportedDate",
            priorities: "OEMPriorities"
        }
    };

    const showValidationDialog = async (message, detail, title = "Invalid copy scenario data") => {
        if (globalThis.window?.api?.showErrorDialog) {
            await unwrap(window.api.showErrorDialog(message, detail, title));
        }
    };

    const findFieldInput = (fieldName) => fieldInputElements.find((element) => element.dataset.fieldName === fieldName);
    const markField = (fieldName) => {
        const fieldInput = findFieldInput(fieldName);
        if (fieldInput instanceof HTMLElement) fieldInput.classList.add(MISSING_FIELD_CLASS);
    };
    const clearField = (fieldName) => {
        const fieldInput = findFieldInput(fieldName);
        if (fieldInput instanceof HTMLElement) fieldInput.classList.remove(MISSING_FIELD_CLASS);
    };
    const markFields = (fieldNamesToMark) => {
        for (const fieldName of fieldNamesToMark) markField(fieldName);
    };
    const clearFields = (fieldNamesToClear) => {
        for (const fieldName of fieldNamesToClear) clearField(fieldName);
    };

    const getRawString = (value) => {
        if (value === null || value === undefined) return "";
        if (isDate(value)) return normalizeDateToMySQLString(value);
        return String(value).trim();
    };

    const normalizeDateValue = (value, label) => {
        if (isDate(value)) return normalizeDateToMySQLString(value);

        const raw = getRawString(value);
        if (!isNonEmptyString(raw)) throw new Error(`${label} should be a non-empty date.`);

        const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
        if (ymdMatch) {
            const year = Number(ymdMatch[1]);
            const month = Number(ymdMatch[2]);
            const day = Number(ymdMatch[3]);
            const parsed = new Date(Date.UTC(year, month - 1, day));
            if (
                parsed.getUTCFullYear() !== year ||
                parsed.getUTCMonth() !== month - 1 ||
                parsed.getUTCDate() !== day
            ) {
                throw new Error(`${label} should be a valid date.`);
            }
            return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        }

        const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
        if (dmyMatch) {
            const day = Number(dmyMatch[1]);
            const month = Number(dmyMatch[2]);
            const year = Number(dmyMatch[3]);
            const parsed = new Date(Date.UTC(year, month - 1, day));
            if (
                parsed.getUTCFullYear() !== year ||
                parsed.getUTCMonth() !== month - 1 ||
                parsed.getUTCDate() !== day
            ) {
                throw new Error(`${label} should be a valid date.`);
            }
            return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
        }

        const normalized = normalizeAnyDateToMySQLString(raw, label);
        if (!isValidMySQLDateString(normalized)) throw new Error(`${label} should be a valid date.`);
        return normalized;
    };

    const validateRequiredString = async (value, fieldName, label) => {
        const raw = getRawString(value);
        if (!isNonEmptyString(raw)) {
            markField(fieldName);
            await showValidationDialog(`${label} is required.`, `Fill the "${label}" field before copying the scenario.`);
            throw new Error(`${label} is required.`);
        }

        clearField(fieldName);
        return raw;
    };

    const validateRequiredDate = async (value, fieldName, label) => {
        try {
            const normalized = normalizeDateValue(value, label);
            clearField(fieldName);
            return normalized;
        } catch (err) {
            markField(fieldName);
            await showValidationDialog(`${label} is not a valid date.`, err?.message ?? `Check the "${label}" field.`);
            throw err;
        }
    };

    const validateSection = async (sectionName, values, fieldMap, requiredFields) => {
        if (!isObject(values)) {
            await showValidationDialog(
                `Invalid ${sectionName} data.`,
                `${sectionName} should be an object. Please contact the developer if this happens again.`,
                "Copy scenario structure error"
            );
            throw new Error(`${sectionName} should be an object.`);
        }

        const rawValues = {};
        let filledCount = 0;
        for (const field of requiredFields) {
            rawValues[field] = getRawString(values[field]);
            if (isNonEmptyString(rawValues[field])) filledCount += 1;
        }

        const fieldNamesToToggle = requiredFields.map((field) => fieldMap[field]);
        if (filledCount === 0) {
            clearFields(fieldNamesToToggle);
            return {};
        }

        if (filledCount !== requiredFields.length) {
            const missingFieldNames = requiredFields
                .filter((field) => !isNonEmptyString(rawValues[field]))
                .map((field) => fieldMap[field]);
            markFields(missingFieldNames);
            await showValidationDialog(
                `${sectionName} data is incomplete.`,
                `${sectionName} must be completely empty or all of its fields must be filled.`
            );
            throw new Error(`${sectionName} data is incomplete.`);
        }

        const mapped = {};
        for (const field of requiredFields) {
            if (field === "priorities") {
                mapped[field] = await validateRequiredString(values[field], fieldMap[field], `${sectionName} priorities`);
            } else {
                mapped[field] = await validateRequiredDate(values[field], fieldMap[field], `${sectionName} ${field}`);
            }
        }

        if (mapped.fromDate && mapped.toDate && mapped.fromDate > mapped.toDate) {
            markField(fieldMap.fromDate);
            markField(fieldMap.toDate);
            await showValidationDialog(
                `${sectionName} date range is invalid.`,
                `${sectionName} From date should be less than or equal to To date.`
            );
            throw new Error(`${sectionName} date range is invalid.`);
        }

        clearFields(fieldNamesToToggle);
        return mapped;
    };

    try {
        originalBudgetScenarioName = await validateRequiredString(
            originalBudgetScenarioName,
            fieldNames.OriginalScenarioName,
            "Original Scenario Name"
        );
        newBudgetScenarioName = await validateRequiredString(
            newBudgetScenarioName,
            fieldNames.NewScenarioName,
            "New Scenario Name"
        );
        newBudgetScenarioDate = await validateRequiredDate(
            newBudgetScenarioDate,
            fieldNames.NewScenarioDate,
            "New Scenario Date"
        );

        BudgetScenario = await validateSection("BudgetScenario", BudgetScenario, fieldNames.BudgetScenario, ["fromDate", "toDate"]);
        Deliveries = await validateSection("Deliveries", Deliveries, fieldNames.Deliveries, ["fromDate", "toDate"]);
        EDI = await validateSection("EDI", EDI, fieldNames.EDI, ["fromDate", "toDate", "dateAnalysis"]);

        const normalizedOEM = {
            ...OEM,
            priorities: OEM?.priorities ?? OEM?.Priorities
        };
        OEM = await validateSection("OEM", normalizedOEM, fieldNames.OEM, ["fromDate", "toDate", "dateImported", "priorities"]);
    } catch (err) {
        return fail(err?.message ?? "Invalid copy scenario data.");
    }

    const dateExpansions = {};
    try {
        const sections = {BudgetScenario, Deliveries, EDI, OEM};
        for (const [sectionName, section] of Object.entries(sections)) {
            if (isEmptyObject(section)) continue;
            const dateExpansion = unwrapSync(fillTimeGapsFirstOfMonth(section.fromDate, section.toDate));
            if (!Array.isArray(dateExpansion) || !dateExpansion.every(isValidMySQLDateString)) {
                throw new Error(`Generated date expansion for ${sectionName} is not valid.`);
            }
            dateExpansions[sectionName] = dateExpansion;
        }

        const allExpansions = Object.entries(dateExpansions);
        for (let i = 0; i < allExpansions.length; i += 1) {
            const [leftName, leftExpansion] = allExpansions[i];
            for (let j = i + 1; j < allExpansions.length; j += 1) {
                const [rightName, rightExpansion] = allExpansions[j];
                const overlap = leftExpansion.some((date) => rightExpansion.includes(date));
                if (!overlap) continue;

                const leftFields = fieldNames[leftName];
                const rightFields = fieldNames[rightName];
                markField(leftFields.fromDate);
                markField(leftFields.toDate);
                markField(rightFields.fromDate);
                markField(rightFields.toDate);

                await showValidationDialog(
                    `The date periods for ${leftName} and ${rightName} overlap.`,
                    "Adjust the selected date ranges so each month is copied from only one source.",
                    "Period overlapping"
                );
                return fail(`The date periods for ${leftName} and ${rightName} overlap.`);
            }
        }
    } catch (err) {
        return fail(err?.message ?? "Unknown error while checking date overlaps.");
    }

    return {
        ok: true,
        data: {
            originalBudgetScenarioName,
            newBudgetScenarioName,
            newBudgetScenarioDate,
            BudgetScenario,
            Deliveries,
            EDI,
            OEM
        }
    };
};
