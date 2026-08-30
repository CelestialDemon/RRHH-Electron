/** 
 * 
 * Module for utilities related to arquero tables.
 * 
 */

import {
    isArqueroTable,
    isNonEmptyString,
    isNumericLike,
    isObject
} from "./type_utilities.js";

/**
 * Function that checks if an arquero table has the specific columns or not.
 * @param {aq.Table} aqTable aq table that we want to check if has the columns.
 * @param {String[]} columns columns we want to check for
 * @returns {Boolean} true if the table has all the specified columns, false otherwise.
 */
export const hasColumns = (aqTable, columns) => {
    const tableColumns = aqTable.columnNames();
    
    return columns.every(col => tableColumns.includes(col));
}



/**
 * Validates that an Arquero table contains all required columns.
 *
 * When `allowEmptyTable` is `true`, an empty table is considered valid and
 * the function returns early without column validation.
 *
 * @param {aq.Table} aqTable Arquero table to validate.
 * @param {String[]} requiredColumns Required column names.
 * @param {String} tableName Logical table name used in error messages.
 * @param {Boolean} [allowEmptyTable=false] Whether empty tables are allowed.
 * @throws {Error} Throws when one or more required columns are missing.
 * @returns {void}
 */
export function validateColumns(aqTable, requiredColumns, tableName, allowEmptyTable = false) {
    // Allow callers to skip validation for intentionally empty result sets.
    if (allowEmptyTable && aqTable.numRows() === 0) return;

    // Use a Set for O(1) column lookups while checking required columns.
    const cols = new Set(aqTable.columnNames());
    const missingColumns = requiredColumns.filter((columnName) => !cols.has(columnName));

    if (missingColumns.length > 0) {
        // Fail fast with a detailed message that pinpoints the missing columns.
        throw new Error(`${tableName} is missing required column(s): ${missingColumns.join(", ")}.`);
    }
}


/**
 * Extract row objects from the database result shape used by IPC/database calls.
 *
 * Accepts either a direct rows array or an object with a `.rows` array.
 *
 * @param {Array|Object} dbResult Database result or rows array.
 * @param {String} [label="database result"] Label used in validation errors.
 * @param {Object} [options={}] Validation options.
 * @param {Number} [options.exactRowCount] Required row count when provided.
 * @param {Boolean} [options.requireObjectRows=true] Whether every row must be a plain object.
 * @returns {Object[]} Extracted rows.
 * @throws {Error} Throws when the result shape or requested row count is invalid.
 */
export function getDbRows(dbResult, label = "database result", options = {}) {
    const sourceLabel = isNonEmptyString(label) ? label.trim() : "database result";
    const safeOptions = isObject(options) ? options : {};
    const rows = Array.isArray(dbResult) ? dbResult : dbResult?.rows;

    if (!Array.isArray(rows)) {
        throw new Error(`Could not read rows from "${sourceLabel}".`);
    }

    const hasExactRowCount = Object.prototype.hasOwnProperty.call(safeOptions, "exactRowCount");
    if (hasExactRowCount) {
        const { exactRowCount } = safeOptions;
        if (!Number.isInteger(exactRowCount) || exactRowCount < 0) {
            throw new Error(`exactRowCount for "${sourceLabel}" must be a non-negative integer.`);
        }

        if (rows.length !== exactRowCount) {
            throw new Error(`Expected ${exactRowCount} row(s) from "${sourceLabel}", received ${rows.length}.`);
        }
    }

    const requireObjectRows = safeOptions.requireObjectRows !== false;
    if (requireObjectRows) {
        const invalidRowIndex = rows.findIndex((row) => !isObject(row));
        if (invalidRowIndex !== -1) {
            throw new Error(`Row ${invalidRowIndex} from "${sourceLabel}" must be a plain object.`);
        }
    }

    return rows;
}



/**
 * Checks if a value looks like an Arquero table for utility-level usage.
 * @param {any} aqTable Candidate table.
 * @returns {Boolean} True when table-like methods are available.
 */
function isValidArqueroTable(aqTable) {
    return Boolean(aqTable)
        && typeof aqTable.columnNames === "function"
        && typeof aqTable.numRows === "function"
        && typeof aqTable.array === "function";
}


function getNumericColumnValues(aqTable, columnName, functionName) {
    if (!isValidArqueroTable(aqTable)) throw new Error(`${functionName} error: The provided aqTable is not a valid Arquero table.`);

    if (!aqTable.columnNames().includes(columnName)) throw new Error(`${functionName} error: The provided aqTable does not contain the required column '${columnName}'.`);

    const numericValues = aqTable.array(columnName)
        .map((value) => {
            if (typeof value === "number") return Number.isFinite(value) ? value : NaN;
            if (typeof value === "string") {
                const trimmedValue = value.trim();
                if (trimmedValue.length === 0) return NaN;
                const parsedValue = Number(trimmedValue);
                return Number.isFinite(parsedValue) ? parsedValue : NaN;
            }
            return NaN;
        })
        .filter((value) => Number.isFinite(value));

    if (numericValues.length === 0) {
        throw new Error(`${functionName} error: Column '${columnName}' does not contain numeric values.`);
    }

    return numericValues;
}


/**
 * Function to get the maximum numeric value for a given Arquero table column.
 *
 * @param {aq.Table} aqTable Arquero table from which we want to get the max value.
 * @param {String} columnName Name of the column to inspect.
 *
 * @throws {Error} Throws when the table is invalid, the column does not exist,
 * or the column does not contain numeric values.
 * @returns {Number} The maximum numeric value in the column.
 */
export function getMaxColumnValue(aqTable, columnName){
    const functionName = 'getMaxColumnValue';
    const numericValues = getNumericColumnValues(aqTable, columnName, functionName);

    return numericValues.reduce((max, current) => current > max ? current : max, -Infinity);
};


/**
 * Get the maximum finite integer value from an Arquero table column.
 *
 * Numeric strings are accepted. Non-integer and non-numeric values are ignored.
 *
 * @param {aq.Table} aqTable Arquero table to inspect.
 * @param {String} columnName Column name to read.
 * @returns {Number|null} Maximum integer value, or null when no integer value is found.
 */
export function getMaxIntegerColumnValue(aqTable, columnName) {
    if (!isArqueroTable(aqTable) || typeof aqTable.objects !== "function" || !isNonEmptyString(columnName)) return null;

    const normalizedColumnName = columnName.trim();
    if (!aqTable.columnNames().includes(normalizedColumnName)) return null;

    let maxValue = null;

    for (const row of aqTable.objects()) {
        const value = row?.[normalizedColumnName];
        if (!isNumericLike(value)) continue;

        const numericValue = Number(value);
        if (!Number.isInteger(numericValue)) continue;
        if (maxValue == null || numericValue > maxValue) maxValue = numericValue;
    }

    return maxValue;
}


/**
 * Function to get the minimum numeric value for a given Arquero table column.
 *
 * @param {aq.Table} aqTable Arquero table from which we want to get the min value.
 * @param {String} columnName Name of the column to inspect.
 *
 * @throws {Error} Throws when the table is invalid, the column does not exist,
 * or the column does not contain numeric values.
 * @returns {Number} The minimum numeric value in the column.
 */
export function getMinColumnValue(aqTable, columnName){
    const functionName = 'getMinColumnValue';
    const numericValues = getNumericColumnValues(aqTable, columnName, functionName);

    return numericValues.reduce((min, current) => current < min ? current : min, Infinity);
};





/**
 * Function to get the next index for a given Arquero table and index column name.
 *   
 * @param {aq.Table} aqTable arquero table from which we want to get the next index. 
 * @param {String} indexColumnName name of the column that acts as an index.
 * 
 * @returns {Number} The next index value.
 */
export function getNextIndex(aqTable, indexColumnName = "_id"){
    // helper for the fail
    const functionName = 'getNextIndex';
    
    // validate it is an aqTable
    if (!isValidArqueroTable(aqTable)) throw new Error(`${functionName} error: The provided aqTable is not a valid Arquero table.`);

    // if the table is empty return 0 regardless of schema
    if (aqTable.numRows() === 0) return 0;

    // validate that the table has the index column
    if (!aqTable.columnNames().includes(indexColumnName)) throw new Error(`${functionName} error: The provided aqTable does not contain the required index column '${indexColumnName}'.`);
    
    // get the max index and add 1
    const maxIndex = getMaxColumnValue(aqTable, indexColumnName);
    return maxIndex + 1;

}
