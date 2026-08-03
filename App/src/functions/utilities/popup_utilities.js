/**
 * Module that contains shared popup helper functions.
 */

import { isNonEmptyString, isNumeric, isDate, normalizeDateToMySQLString, isValidMySQLDateString } from "./type_utilities.js";
import { unwrap } from "../utils.js";

const MISSING_FIELD_CLASS = "missing-field";


/**
 * Validate that a parameter is a non-empty string.
 *
 * If the value is invalid, the matching field is marked as missing and an
 * error dialog is shown.
 *
 * @param {*} parameter Value to validate.
 * @param {HTMLElement[]} fieldInputElements fieldInputElements inside the popup.
 * @param {string} fieldName Dataset field name used to locate the input to mark.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Validation result.
 */
export async function validateNonEmptyStringParameter(parameter, fieldInputElements, fieldName){
    // helper for the fail
    const functionName = "validateNonEmptyStringParameter";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});

    const title = "Invalid parameter";
    
    if (!isNonEmptyString(parameter)) {
        // add the missing field class for the corresponding input field
        const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
        if (fieldInputSelector && !fieldInputSelector.classList.contains(MISSING_FIELD_CLASS)) fieldInputSelector.classList.add(MISSING_FIELD_CLASS);
        const message = `Invalid parameter for ${fieldName}.`;
        const detail = `${fieldName} should be a non-empty string.`;
        try{
            await unwrap(window.api.showErrorDialog(title, message, detail));
        }catch(err){
            return {
                ok: false,
                error: {
                    message: `Error caught in [${functionName}] while showing error dialog: ${err.message ?? 'Unknown error.'}`
                }
            };
        }
        return fail(message);
    } else {
        // if the field was previously marked as missing, we remove that class.
        const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
        if (fieldInputSelector && fieldInputSelector.classList.contains(MISSING_FIELD_CLASS)) fieldInputSelector.classList.remove(MISSING_FIELD_CLASS);
    }

    return {ok: true}; 
};


/**
 * Validate that a parameter is already numeric or can be interpreted as a
 * non-empty string representation of a number.
 *
 * Invalid values mark the corresponding field as missing and trigger the
 * standard error dialog.
 *
 * @param {*} parameter Value to validate.
 * @param {HTMLElement[]} fieldInputElements fieldInputElements inside the popup.
 * @param {string} fieldName Dataset field name used to locate the input to mark. (Element.dataset.fieldName)
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Validation result.
 */
export async function validateNumericOrStringCovertibleToNumericParameter(parameter, fieldInputElements, fieldName){
    // helper for the fail
    const functionName = "validateNumericOrStringCovertibleToNumericParameter";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});
    const title = "Invalid parameter";
    
    if (!isNonEmptyString(parameter) && !isNumeric(parameter)){
        // add the missing field class for the corresponding input field
        const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
        if (fieldInputSelector && !fieldInputSelector.classList.contains(MISSING_FIELD_CLASS)) fieldInputSelector.classList.add(MISSING_FIELD_CLASS);
        const message = `Invalid parameter for ${fieldName}.`;
        const detail = `${fieldName} should be a number or a non-empty string convertible to a number.`;
        try{
            await unwrap(window.api.showErrorDialog(title, message, detail));
        }catch(err){
            return {
                ok: false,
                error: {
                    message: `Error caught in [${functionName}] while showing error dialog: ${err.message ?? 'Unknown error.'}`
                }
            };
        }
        return fail(message);
    } else {
        // if the field was previously marked as missing, we remove that class.
        const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
        if (fieldInputSelector && fieldInputSelector.classList.contains(MISSING_FIELD_CLASS)) fieldInputSelector.classList.remove(MISSING_FIELD_CLASS);
    }
    return {ok: true};
};


/**
 * Validate that a parameter is a Date object or a non-empty string that can be
 * converted into a valid date.
 *
 * Strings are parsed with the Date constructor and normalized later by the
 * caller. Invalid values mark the field as missing and show the standard error
 * dialog.
 *
 * @param {*} parameter Value to validate.
 * @param {HTMLElement[]} fieldInputElements fieldInputElements inside the popup.
 * @param {string} fieldName Dataset field name used to locate the input to mark. (Element.dataset.fieldName)
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Validation result.
 */
export async function validateDateOrStringCovertibleToDateParameter(parameter, fieldInputElements, fieldName){
    // helper for the fail
    const functionName = "validateDateOrStringCovertibleToDateParameter";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});
    const title = "Invalid parameter";

    if (!isDate(parameter) && !isNonEmptyString(parameter)){
        // add the missing field class for the corresponding input field
        const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
        if (fieldInputSelector && !fieldInputSelector.classList.contains(MISSING_FIELD_CLASS)) fieldInputSelector.classList.add(MISSING_FIELD_CLASS);
        const message = `Invalid parameter for ${fieldName}.`;
        const detail = `${fieldName} should be a Date object or a non-empty string convertible to a date.`;
        try{
            await unwrap(window.api.showErrorDialog(title, message, detail));
        }catch(err){
            return {
                ok: false,
                error: {
                    message: `Error caught in [${functionName}] while showing error dialog: ${err.message ?? 'Unknown error.'}`
                }
            };
        }
        return fail(message);
    } else if (isNonEmptyString(parameter)){
        // try to convert to date
        try{
            let date = new Date(parameter);
            date = normalizeDateToMySQLString(date);

            if (!isValidMySQLDateString(date)) throw new Error("Converted date is not a valid date.");

            // if the field was previously marked as missing, we remove that class.
            const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
            if (fieldInputSelector && fieldInputSelector.classList.contains('missing-field')) fieldInputSelector.classList.remove("missing-field");
            return {ok: true};
            
        }catch(err){
            // add the missing field class for the corresponding input field
            const fieldInputSelector = fieldInputElements.find(el => el.dataset.fieldName === fieldName);
            if (fieldInputSelector && !fieldInputSelector.classList.contains('missing-field')) fieldInputSelector.classList.add("missing-field");
            const message = `Invalid parameter for ${fieldName}.`;
            const detail = `${fieldName} should be a non-empty string convertible to a valid date.`;
            try{
                await unwrap(window.api.showErrorDialog(title, message, detail));
            }catch(_){}
            
            return {
                ok: false,
                error: {
                    message: `Error caught in [${functionName}] while converting string to date: ${err.message ?? 'Unknown error.'}`
                }
            };
        };
    };

    return {ok: true};

};
