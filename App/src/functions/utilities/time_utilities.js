/**
 * Module that helps with the dates.
 */

import { isString, isNonEmptyString } from "./type_utilities.js";


/**
 * Convert a Date object or date-like string to a UTC date-only object.
 *
 * This keeps all downstream month arithmetic independent from local timezone
 * changes, and rejects invalid YYYY-MM-DD strings such as 2026-02-30.
 *
 * @param {Date | string} value date value to normalize.
 *
 * @returns {Date | null} UTC date-only object when valid, otherwise null.
 */
function parseDateOnly(value) {
    if (value instanceof Date) {
        if (Number.isNaN(value.getTime())) return null;
        // Normalize any Date instance to UTC midnight, preserving only calendar day.
        return new Date(Date.UTC(value.getFullYear(), value.getMonth(), value.getDate()));
    }

    // Only Date objects and strings are accepted as input.
    if (!isString(value)) return null;

    // Trim whitespace so values like " 2026-01-15 " are treated as valid input.
    const trimmedValue = value.trim();
    // Prefer strict date-only parsing first to avoid host-dependent Date parsing behavior.
    const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedValue);
    if (dateOnlyMatch) {
        const year = Number(dateOnlyMatch[1]);
        const month = Number(dateOnlyMatch[2]);
        const day = Number(dateOnlyMatch[3]);
        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        // Reject impossible dates (e.g. 2026-02-30) after JS date normalization.
        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day
        ) {
            return null;
        }

        return parsedDate;
    }

    // Fallback for other date-like strings (e.g. ISO timestamps).
    const parsedDate = new Date(trimmedValue);
    if (Number.isNaN(parsedDate.getTime())) return null;

    // Collapse any time component/timezone offset to a UTC date-only value.
    return new Date(Date.UTC(parsedDate.getUTCFullYear(), parsedDate.getUTCMonth(), parsedDate.getUTCDate()));
}


/**
 * Generate first-of-month dates between two dates.
 *
 * The returned dates are always the first day of a month and always fall inside
 * the inclusive startDate/endDate range.
 *
 * @param {Date | string} startDate start date as a Date object or YYYY-MM-DD string.
 * @param {Date | string} endDate end date as a Date object or YYYY-MM-DD string.
 *
 * @returns {{ok: true, data: string[]} | {ok: false, error: {message: string}}} Array containing first-of-month dates formatted as YYYY-MM-DD.
 */
export function fillTimeGapsFirstOfMonth(startDate, endDate) {
    // helper function for the fail
    const fail = (msg) => ({ok: false, error: {message: `${msg ?? 'Unknown error'}`}});
    
    // guard the parameters 
    if (!isNonEmptyString(startDate) && !(startDate instanceof Date)) return fail("Invalid startDate provided");
    if (!isNonEmptyString(endDate) && !(endDate instanceof Date)) return fail("Invalid endDate provided");

    // try the conversions if necessary
    try{
        startDate = parseDateOnly(startDate);
        endDate = parseDateOnly(endDate);
        if (!(startDate instanceof Date)) return fail("Invalid startDate provided");
        if (!(endDate instanceof Date)) return fail("Invalid endDate provided");

        if (startDate > endDate) return fail("startDate must be less than or equal to endDate");
        
    } catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [fillTimeGapsFirstOfMonth]: ${err.message ?? 'Unknown error converting dates.'}`
            }
        };
    };

    // declare the variables we are going to use.
    let dates = [];
    let current = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), 1));
    let end = new Date(endDate);
    if (current < startDate) {
        current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1));
    }

    // Push each first-of-month date and step forward one month.
    while (current <= end) {
        dates.push(new Date(current));
        current = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + 1, 1));
    }

    // map to string default format.
    dates = dates.map(date => date.toISOString().split('T')[0]); // Format as 'YYYY-MM-DD'

    // return the array of dates withd default format.
    return {ok: true, data: dates};
};
