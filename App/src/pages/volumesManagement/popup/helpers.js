
import { isObject, isNonEmptyString, isDate, isNumeric, normalizeDateToMySQLString, normalizeAnyDateToMySQLString, isValidMySQLDateString, isEmptyObject } from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { fillTimeGapsFirstOfMonth } from "../../../functions/utilities/time_utilities.js";

const MISSING_FIELD_CLASS = "missing-field";

/**
 * 
 * Function that validates the data of the insert we are going to make to the VehiclePlant from the event of the pop-up, and maps it to the corresponding variables.
 * Function also has to check the structure.
 * 
 * 1. Function has to check the Name, IHSName, ProjectCode, MGFGroup, MGFSite, SOP, EOP parameters. And in 
 *    case of any error, we should toggle the missing field class for the corresponding field input element and show an error dialog with what 
 *    happened.
 * 
 * 2. Function has to validate that the dates are in the correct format and map them to valid mysqlString dates (if there aren't already). If 
 *    there are any errors in the format, we should toggle the missing field class for the corresponding field input element and show an error dialog
 *    with the issue.
 * 3. Function has to check that the SOP is less than or equal to the EOP, and if not, toggle the missing field class for both fields and show an error dialog with the issue.
 * 4. Function returns the mapped parameters to the correct datatypes and formats if all is good or throws an error in the process. 
 * 5. Check the following types per field: 
 * - Name : non-empty string
 * - IHSName: non-empty string (if empty, we will set it to a blank space since it's a required field in the database but we want to allow the user to not fill it)
 * - ProjectCode: non-empty string
 * - MGFGroup: non-empty string
 * - MGFSite: non-empty string
 * - SOP: non-empty string or valid date
 * - EOP: non-empty string or valid date
 * 
 * 6. Return the mapped values is everything in the function goes well, otherwise, return an error. * 
 * 
 * @param {MouseEvent} e event of the pop-up form submission.  
 * @param {String} Name name of the budget scenario.
 * @param {String} IHSName name of the IHS.
 * @param {String} ProjectCode code of the project.
 * @param {String} MGFGroup group of the MGF.
 * @param {String} MGFSite site of the MGF.
 * @param {String | Date} SOP start of production date.
 * @param {String | Date} EOP end of production date.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}} standard response for async function. 
 * In case of success, the data object contains the mapped and validated parameters: 
 * {Name, IHSName, ProjectCode, MGFGroup, MGFSite, SOP, EOP}.
*/
export async function validateAndMapInsertNewVehiclePlantPopup(
    e, 
    Name,
    IHSName,
    ProjectCode,
    MGFGroup,
    MGFSite,
    SOP, 
    EOP,
    cfg = {}
) {
    const functionName = "validateAndMapInsertNewVehiclePlantPopup";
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
        Name: "Name",
        IHSName: "IHSName",
        ProjectCode: "ProjectCode",
        MGFGroup: "MGFGroup",
        MGFSite: "MGFSite",
        SOP: "SOP",
        EOP: "EOP",
    };

    const showValidationDialog = async (message, detail, title = "Invalid Vehicle/Plant data") => {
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
        Name = await validateRequiredString(
            Name,
            fieldNames.Name,
            "Name"
        );

        if (!isNonEmptyString(IHSName)) {
            clearField(fieldNames.IHSName);
            IHSName = " ";
        } else {
            IHSName = await validateRequiredString(
                IHSName,
                fieldNames.IHSName,
                "IHS Name"
            );
        }

        ProjectCode = await validateRequiredString(
            ProjectCode,
            fieldNames.ProjectCode,
            "Project Code"
        );
        MGFGroup = await validateRequiredString(
            MGFGroup,
            fieldNames.MGFGroup,
            "MGF Group"
        );
        MGFSite = await validateRequiredString(
            MGFSite,
            fieldNames.MGFSite,
            "MGF Site"
        );
        SOP = await validateRequiredDate(
            SOP,
            fieldNames.SOP,
            "SOP"
        );
        EOP = await validateRequiredDate(
            EOP,
            fieldNames.EOP,
            "EOP"
        );
        
    } catch (err) {
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'while validating and mapping the input data.'}`
            }
        };
    }

    // check that SOP is less than or equal to EOP
    if (new Date(SOP) > new Date(EOP)) {
        markField(fieldNames.SOP);
        markField(fieldNames.EOP);
        await showValidationDialog(
            "Date range is invalid.",
            "SOP should be less than or equal to EOP."
        );
        return fail(`Date range is invalid: SOP is greater than EOP.`);
    } 
    
    return {
        ok: true,
        data: {
            Name,
            IHSName,
            ProjectCode,
            MGFGroup,
            MGFSite,
            SOP,
            EOP
        }
    };
};


/**
 * 
 * Function that validates the data of the insert we are going to make to the VehiclePlant from the event of the pop-up, and maps it to the corresponding variables.
 * Function also has to check the structure.
 * 
 * 1. Function has to check the FromDate, ToDate, Quantity parameters. And in 
 *    case of any error, we should toggle the missing field class for the corresponding field input element and show an error dialog with what 
 *    happened.
 * 
 * 2. Function has to validate that the dates are in the correct format and map them to valid mysqlString dates (if there aren't already). If 
 *    there are any errors in the format, we should toggle the missing field class for the corresponding field input element and show an error dialog
 *    with the issue.
 * 3. Function has to check that the FromDate is less than or equal to the ToDate, and if not, toggle the missing field class for both fields and show an error dialog with the issue.
 * 4. Function returns the mapped parameters to the correct datatypes and formats if all is good or throws an error in the process. 
 * 5. Check the following types per field: 
 *      - FromDate: non-empty string or valid date
 *      - ToDate: non-empty string or valid date
 *      - Quantity: non-empty number
 * 
 * 6. Return the mapped values is everything in the function goes well, otherwise, return an error. * 
 * 
 * @param {MouseEvent} e event of the pop-up form submission.  
 * @param {String | Date} FromDate start date of the volume.
 * @param {String | Date} ToDate end date of the volume.
 * @param {Number} Quantity quantity of the volume.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}} standard response for async function. 
 * In case of success, the data object contains the mapped and validated parameters: 
 * {FromDate, ToDate, Quantity}.
*/
export async function validateAndMapAddVolumesToVehiclePlantPopup(
    e, 
    FromDate,
    ToDate,
    Quantity,
    cfg = {}
) {
    const functionName = "validateAndMapAddVolumesToVehiclePlantPopup";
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
        FromDate: "FromDate",
        ToDate: "ToDate",
        Quantity: "Quantity",
    };
    
    const showValidationDialog = async (message, detail, title = "Invalid add volumes data") => {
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

    const validateRequiredNumber  = async (value, fieldName, label) => {
        try {
            if (!isNonEmptyString(value) && !isNumeric(value)) {
                throw new Error(`${label} should be a numeric or non-empty string convertible value.`);
            }
            const numericValue = isNumeric(value) ? Number(value) : Number(String(value).trim());
            if (!Number.isFinite(numericValue)) {
                throw new Error(`${label} should be a numeric or non-empty string convertible value.`);
            }
            clearField(fieldName);
            return numericValue;
        } catch (err) {
            markField(fieldName);
            await showValidationDialog(`${label} is not a valid number.`, err?.message ?? `Check the "${label}" field.`);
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
       
        Quantity = await validateRequiredNumber(
            Quantity,
            fieldNames.Quantity,
            "Quantity"
        );

        FromDate = await validateRequiredDate(
            FromDate,
            fieldNames.FromDate,
            "From Date"
        );
        ToDate = await validateRequiredDate(
            ToDate,
            fieldNames.ToDate,
            "To Date"
        );
        
    } catch (err) {
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'while validating and mapping the input data.'}`
            }
        };
    }

    // check that FromDate is less than or equal to ToDate
    if (new Date(FromDate) > new Date(ToDate)) {
        markField(fieldNames.FromDate);
        markField(fieldNames.ToDate);
        await showValidationDialog(
            "Date range is invalid.",
            "From Date should be less than or equal to To Date."
        );
        return fail(`Date range is invalid: From Date is greater than To Date.`);
    } 
    
    return {
        ok: true,
        data: {
            Quantity,
            FromDate,
            ToDate
        }
    };
};

