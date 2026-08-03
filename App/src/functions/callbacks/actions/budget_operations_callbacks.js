/**
 * Budget scenario operation helpers.
 *
 * Functions in this module:
 * 
 * - tableFromRows                                                  (helper)
 * - buildActualSalesPriceKey                                       (helper)
 * - buildBudgetQtyActualPriceKey                                   (helper)
 * - dateCompareDesc                                                (helper)
 * - shouldApplyBudgetPriceChanges                                  (helper)
 * - buildLatestActualSalesPriceMap                                 (helper)
 * - buildBudgetPriceChangesMap                                     (helper)        
 * - buildReplaceIntoQueryParams                                    (helper)
 * - buildBudgetPriceAndPriceChangesAppTables                       (main)
 * - getBudgetPriceAndPriceChangesAppQueryParams                    (main)
 * - insertBudgetPriceAndApplyPriceChanges                          (main)
 * - checkAndInsertMissingPartsBeforeQuantityAndPriceImports        (main)
 * - getAppliedPriceQueryParamsForBudgetScenario                    (main)
 * - addNewPriceBudgetScenario                                      (main)
 * - addNewQtyForBudgetScenario                                     (main)
 * - createBudgetScenario                                           (main)
 * - fillBudgetScenario                                             (main)
 * - deleteBudgetScenario                                           (main)
 */

import { unwrap, unwrapSync } from "../../utils.js";
import {
    isArqueroTable,
    isDate,
    isNonEmptyString,
    isNumeric,
    trimString,
    pad2,
    normalizeDateToMySQLString,
    normalizeAnyDateToMySQLString,
    parseToNumeric,
    round6,
    isInteger,
    isBoolean,
    isEmptyObject,
    isObject,
    isValidQueryParams
} from "../../utilities/type_utilities.js";
import { fillTimeGapsFirstOfMonth } from "../../utilities/time_utilities.js"; 
import { hasColumns, validateColumns }from "../../utilities/arquero_utilities.js";
import { getDtResultsQueryParams, getBudgetPriceChangesQueryParams } from "../../../queries/budgetScenarioLoads/queryWrappers.js";
import * as createBudgetQueryParams from "../../../queries/budgetScenarioCreation/queryWrappers.js";
import * as deleteBudgetQueryParams from "../../../queries/budgetScenarioDeletion/queryWrappers.js";
import { 
    unapplyQtySettingsOnBudgetQtyPassingCoefficientQueryParams, 
    removeQtySettingsAppliedOnBudgetQueryParams,
    removeQtyChangeByIdBudgetQtyChangesQueryParams, 
    getIdBudgetQtyChangesForSpecificConditionsQueryParams, 
    applyQtyChangeToBudgetQueryParams, 
    applyQtySettingsOnBudgetQueryParams 
} from "../../../queries/budgetScenarioOperations/queryWrappers.js";
import { getLoadActualSalesPriceQueryParams } from "../../../queries/budgetScenarioCreation/queries.js";
import { 
    replaceInsertQtyForPartScenarioQueryParams, 
    replaceInsertPriceForPartScenarioQueryParams, 
    getIdBudgetPriceChangesForSpecificConditionsQueryParams, 
    applyPriceChangeToBudgetQueryParams,
    applyPriceSettingsOnBudgetQueryParams, 
    unapplyPriceSettingsOnBudgetQueryPassingAmountQueryParams,
    removePriceSettingsAppliedOnBudgetQueryParams,
    removePriceChangeByIdBudgetPriceChangesQueryParams
} from "../../../queries/budgetScenarioOperations/queryWrappers.js";
import { makeInsertRowOpForComposedTable, makeSetCellValueOpForComposedTable } from "../../operations/generation/mutable_ops.js";
import { getDeleteBudgetScenarioQueryParams, getDeleteBudgetScenarioAndAllDependenciesQueryParams } from "../../../queries/budgetScenarioDeletion/queryWrappers.js";

// Resolve aq safely for both renderer and non-renderer imports.
const aq = (
  typeof window !== "undefined" && window?.aq
) ? window.aq : (typeof globalThis !== "undefined" ? globalThis.aq : undefined);

/**
 * Helper function to build an Arquero table from generated rows.
 * Empty row arrays need the target column names so downstream code can still inspect the expected shape.
 * @param {Object[]} rows generated row objects.
 * @param {String[]} columns target column names.
 * @returns {Object} Arquero table.
 */
function tableFromRows(rows, columns) {
    if (!aq || typeof aq.from !== "function") throw new Error("Arquero should be available to build tables from rows.");
    if (!Array.isArray(rows)) throw new Error("rows must be an array.");
    if (!Array.isArray(columns)) throw new Error("columns must be an array.");
    if (rows.length > 0) return aq.from(rows);

    // aq.from([]) has no columns, so build an empty object-of-arrays with the desired table shape.
    const emptyColumns = Object.fromEntries(columns.map(columnName => [columnName, []]));
    return typeof aq.table === "function" ? aq.table(emptyColumns) : aq.from(emptyColumns);
}


const MAX_BATCH_SIZE = 10000;
const BUDGET_PRICE_TARGET_TABLE = "BudgetPrice";
const BUDGET_PRICE_CHANGES_APP_TARGET_TABLE = "BudgetPriceChangesApp";
const BUDGET_PRICE_TARGET_COLUMNS = ["IdBudget", "IdDeftaParts", "Date", "Price", "IdPriceSourceType"];
const BUDGET_PRICE_CHANGES_APP_TARGET_COLUMNS = ["IdBudgetPriceChanges", "Date"];
const BUDGET_QTY_REQUIRED_COLUMNS = ["IdDeftaParts", "Date", "CompanyCode", "CustomerPlantCode", "ProductCode"];
const ACTUAL_SALES_PRICE_REQUIRED_COLUMNS = ["CompanyCode", "CustomerPlantCode", "ProductCode", "FromDate", "PriceEUR", "UnitPrice"];
const BUDGET_PRICE_CHANGES_REQUIRED_COLUMNS = ["IdBudgetPriceChanges", "IdDeftaParts", "FromDate", "ToDate", "Amount"];

/**
 * Helper function to build the actual sales price key for a given row.
 * @param {Object} row key-value pairs with the values of the row.
 * @returns {String[]} the key built with the CompanyCode, CustomerPlantCode and ProductCode of the row, separated by "|".
 */
function buildActualSalesPriceKey(row) {
    return [
        trimString(row.CompanyCode),
        trimString(row.CustomerPlantCode),
        trimString(row.ProductCode)
    ].join("|");
}


/**
 * Helper function to build the budget quantity key for a given row.
 * @param {Object} row key-value pairs with the values of the row.
 * @returns {String[]} the key built with the CompanyCode, CustomerPlantCode and ProductCode of the row, separated by "|".
 */
function buildBudgetQtyActualPriceKey(row) {
    return [
        trimString(row.CompanyCode),
        trimString(row.CustomerPlantCode),
        trimString(row.ProductCode)
    ].join("|");
}


/**
 * Function that compares the 'a' and the 'b' dates in descending order.
 * @param {Date} a date to compare.
 * @param {Date} b date to compare.
 * @returns {number} 0 if dates are equal, 1 if a < b, -1 if a > b
 */
function dateCompareDesc(a, b) {
    const dateA = normalizeAnyDateToMySQLString(a, "dateCompareDesc.a");
    const dateB = normalizeAnyDateToMySQLString(b, "dateCompareDesc.b");
    return dateA === dateB ? 0 : (dateA < dateB ? 1 : -1);
}


/**
 * Function to determine whether the budget price changes should be applied based on the actual price from date and the budget date.
 *
 * Manuel set the condition that only if the date of dtResults is greater than the actual price one, OR, the year is the same and the date of the
 * actual sales price is the same, the change could be applied.
 *
 * @param {String | Date} actualPriceFromDate
 * @param {String | Date} budgetDate
 *
 * @returns {Boolean} true if the budget price changes should be applied, false otherwise.
 */
function shouldApplyBudgetPriceChanges(actualPriceFromDate, budgetDate) {
    // ensure the dates are in the correct format and normalized to MySQL string for accurate comparison.
    const actualDate = normalizeAnyDateToMySQLString(actualPriceFromDate, "actual price FromDate");
    const rowDate = normalizeAnyDateToMySQLString(budgetDate, "budget Date");
    const actualYear = Number(actualDate.slice(0, 4));
    const rowYear = Number(rowDate.slice(0, 4));

    // Compare the date values as dates, keeping the VB year rule explicit.
    const actualDateValue = new Date(`${actualDate}T00:00:00`);
    const rowDateValue = new Date(`${rowDate}T00:00:00`);
    if (Number.isNaN(actualDateValue.getTime()) || Number.isNaN(rowDateValue.getTime())) {
        throw new Error("Invalid date while comparing actual price date with budget date.");
    }

    // returns a boolean of whether we should apply the change or not based on the condition given by Manuel.
    return actualYear < rowYear || (actualYear === rowYear && actualDateValue > rowDateValue);
}



/**
 * Build a lookup containing the most recent ActualSalesPrice row for each
 * CompanyCode / CustomerPlantCode / ProductCode combination.
 *
 * The budget price generation loop needs one actual price row per budget
 * quantity row. ActualSalesPrice can contain several historical prices for the
 * same customer/product key, so this function sorts the rows by FromDate in
 * descending order and keeps only the first row found for each key.
 *
 * @param {object} dtActualSalesPrice Arquero table with ActualSalesPrice rows.
 * @returns {Map<string, object>} Map keyed by "CompanyCode|CustomerPlantCode|ProductCode".
 */
function buildLatestActualSalesPriceMap(dtActualSalesPrice) {
    const latestActualSalesPriceByCustomerProduct = new Map();

    // Normalize dates before sorting so all comparisons use the same format.
    const actualSalesPriceRowsNewestFirst = dtActualSalesPrice.objects()
        .map((row) => ({ ...row, _normalizedFromDate: normalizeAnyDateToMySQLString(row.FromDate, "ActualSalesPrice.FromDate") }))
        .sort((a, b) => dateCompareDesc(a._normalizedFromDate, b._normalizedFromDate));

    for (const actualSalesPriceRow of actualSalesPriceRowsNewestFirst) {
        // build the key based on the key fields.
        const customerProductKey = buildActualSalesPriceKey(actualSalesPriceRow);

        // Rows are newest-first, so the first row per key is the latest price.
        if (!latestActualSalesPriceByCustomerProduct.has(customerProductKey)) {
            latestActualSalesPriceByCustomerProduct.set(customerProductKey, actualSalesPriceRow);
        }
    }

    return latestActualSalesPriceByCustomerProduct;
}


/**
 * Group BudgetPriceChanges rows by Defta part id.
 *
 * The budget price generation loop starts from an actual sales price and then
 * applies every BudgetPriceChanges row whose part id and date range match the
 * current budget quantity row. Grouping changes by IdDeftaParts avoids scanning
 * the full price-change table for every budget row.
 *
 * @param {object} dtBudgetPriceChanges Arquero table with BudgetPriceChanges rows.
 * @returns {Map<string, object[]>} Map keyed by IdDeftaParts, containing price-change rows sorted newest-first.
 */
function buildBudgetPriceChangesMap(dtBudgetPriceChanges) {
    const budgetPriceChangesByPartId = new Map();

    // Store normalized date boundaries on each row for cheap range checks later.
    const budgetPriceChangeRowsNewestFirst = dtBudgetPriceChanges.objects()
        .map((row) => ({
            ...row,
            _normalizedFromDate: normalizeAnyDateToMySQLString(row.FromDate, "BudgetPriceChanges.FromDate"),
            _normalizedToDate: normalizeAnyDateToMySQLString(row.ToDate, "BudgetPriceChanges.ToDate")
        }))
        .sort((a, b) => dateCompareDesc(a._normalizedFromDate, b._normalizedFromDate));

    for (const budgetPriceChangeRow of budgetPriceChangeRowsNewestFirst) {
        const partId = trimString(budgetPriceChangeRow.IdDeftaParts);

        // Each part can have multiple changes, so keep an ordered list per part.
        if (!budgetPriceChangesByPartId.has(partId)) budgetPriceChangesByPartId.set(partId, []);
        budgetPriceChangesByPartId.get(partId).push(budgetPriceChangeRow);
    }

    return budgetPriceChangesByPartId;
}


/**
 * Helper function to build REPLACE INTO query params for a given table, columns and rows.
 *
 * @param {String} tableName name of the table we want to INSERT INTO.
 * @param {String[]} columns array that contains the names of the column we want to insert.
 * @param {Object{Arrays}} rows object that contains all the rows that we want to insert.
 * @param {Number} batchSize parameter to configure how many rows we want to insert per statement. Default will be 10k rows.
 *
 * @returns {Array<{sql: String, params: any[]}>} array with the queryParams
 */
function buildReplaceIntoQueryParams(targetTableName, targetColumns, targetRows, batchSize = MAX_BATCH_SIZE) {
    // validate the tableName e
    if (!/^[A-Za-z0-9_]+$/.test(targetTableName)) throw new Error(`Unsafe table name: ${targetTableName}`);
    if (!Array.isArray(targetColumns) || targetColumns.length === 0) throw new Error("columns must be a non-empty array.");
    if (!Array.isArray(targetRows) || targetRows.length === 0) return [];

    // guard the batch size.
    batchSize = Number(batchSize);
    if (!Number.isInteger(batchSize) || batchSize <= 0) batchSize = MAX_BATCH_SIZE;

    // array to store the generated query params objects.
    const replaceQueryParamsArray = [];

    // iterate over the rows
    for (let start = 0; start < targetRows.length; start += batchSize) {
        const batchRows = targetRows.slice(start, start + batchSize);
        const rowPlaceholders = `(${targetColumns.map(() => "?").join(", ")})`;
        const valuesPlaceholders = batchRows.map(() => rowPlaceholders).join(", ");
        const sql = `REPLACE INTO ${targetTableName} (${targetColumns.join(", ")}) VALUES ${valuesPlaceholders}`;
        const params = batchRows.flatMap((row) => targetColumns.map((columnName) => row[columnName]));

        replaceQueryParamsArray.push({ sql, params });
    }

    return replaceQueryParamsArray;
}

/**
 * Build the rows that will replace/apply BudgetPrice and BudgetPriceChangesApp data.
 *
 * This mirrors the VB loop after dtResultados is loaded:
 * - choose latest ActualSalesPrice by CompanyCode, CustomerPlantCode, ProductCode, FromDate DESC
 * - base price is PriceEUR / UnitPrice rounded to 6 decimals
 * - apply BudgetPriceChanges rows whose IdDeftaParts and date range match
 * - create one BudgetPrice replacement row per priced quantity row
 * - create one BudgetPriceChangesApp row per applied price change
 *
 * @param {String|Number} idBudgetNew new budget scenario id.
 * @param {object} dtBudgetQty Arquero table equivalent to VB dtResultados.
 * @param {object} dtActualSalesPrice Arquero table with actual sales prices.
 * @param {object} dtBudgetPriceChanges Arquero table with budget price changes.
 * @returns {{ok:true, data:{dtBudgetPriceReplacementRows: object, dtAppliedBudgetPriceChanges: object, budgetPriceReplacementRows: object[], appliedPriceChangeRows: object[]}} | {ok:false, error:{message:string}}}
 */
export function buildBudgetPriceAndPriceChangesAppTables(idBudgetNew, dtBudgetQty, dtActualSalesPrice, dtBudgetPriceChanges) {
    // name of the function to make it a variable for better error messages in the helper fail function maintenance.
    const functionName = "buildBudgetPriceAndPriceChangesAppTables";
    // helper function for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the input parameters
    if (!isNumeric(idBudgetNew) && !isNonEmptyString(idBudgetNew)) return fail("idBudgetNew should be a non-empty string or a number.");
    if (!isArqueroTable(dtBudgetQty)) return fail("dtBudgetQty should be an Arquero table.");
    if (!isArqueroTable(dtActualSalesPrice)) return fail("dtActualSalesPrice should be an Arquero table.");
    if (!isArqueroTable(dtBudgetPriceChanges)) return fail("dtBudgetPriceChanges should be an Arquero table.");

    // guard the idBudgetNew as a number for easier handling later.
    try{
        if (!isNumeric(idBudgetNew)) idBudgetNew = Number(idBudgetNew);
        if (!isInteger(idBudgetNew)) return fail("idBudgetNew must be an integer.");
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while validating idBudgetNew."}`
            }
        }
    }

    // validate the columns of the tables.
    try {
        // check that the tables have the columns that we need (returns nothing if Ok, otherwise throws an error).
        validateColumns(dtBudgetQty, BUDGET_QTY_REQUIRED_COLUMNS, "dtBudgetQty", true);
        validateColumns(dtActualSalesPrice, ACTUAL_SALES_PRICE_REQUIRED_COLUMNS, "dtActualSalesPrice", true);
        validateColumns(dtBudgetPriceChanges, BUDGET_PRICE_CHANGES_REQUIRED_COLUMNS, "dtBudgetPriceChanges", true);

        // Precompute lookup maps so each budget quantity row can be priced without scanning full tables.
        const latestActualSalesPriceByCustomerProduct = buildLatestActualSalesPriceMap(dtActualSalesPrice);
        const budgetPriceChangesByPartId = buildBudgetPriceChangesMap(dtBudgetPriceChanges);

        const budgetPriceReplacementRows = [];
        const appliedPriceChangeRows = [];

        for (const budgetQtyRow of dtBudgetQty.objects()) {
            // Get the latest actual price from the customer/product lookup map.
            const latestActualSalesPriceRow = latestActualSalesPriceByCustomerProduct.get(buildBudgetQtyActualPriceKey(budgetQtyRow));

            // if there is not price, continue.
            if (!latestActualSalesPriceRow) continue;

            // get the priceEUR from the row that is a value of the map, and the unit price, and calculate the base price as PriceEUR / UnitPrice, rounded to 6 decimals. We also need to guard that unit price is not zero to avoid division by zero.
            const actualPriceEUR = parseToNumeric(latestActualSalesPriceRow.PriceEUR, "ActualSalesPrice.PriceEUR");
            const actualUnitPrice = parseToNumeric(latestActualSalesPriceRow.UnitPrice, "ActualSalesPrice.UnitPrice");

            // A zero unit price would make the base price division invalid.
            if (actualUnitPrice === 0) {
                return fail(`UnitPrice cannot be zero for ${buildActualSalesPriceKey(latestActualSalesPriceRow)}.`);
            }

            // date we are treating (qty is linked always to a month date).
            const budgetQtyDate = normalizeAnyDateToMySQLString(budgetQtyRow.Date, "BudgetQty.Date");

            // otherwise, we divide and round to 6 decimals.
            let calculatedBudgetPrice = round6(actualPriceEUR / actualUnitPrice);

            // compare the dates with the actualPrice to see if we need to apply changes.
            if (shouldApplyBudgetPriceChanges(latestActualSalesPriceRow.FromDate, budgetQtyRow.Date)) {
                // get the budget price changes applied to that part.
                const priceChangesForPart = budgetPriceChangesByPartId.get(trimString(budgetQtyRow.IdDeftaParts)) ?? [];
                // Apply changes whose date range includes this budget quantity date.
                for (const priceChange of priceChangesForPart) {
                    if (budgetQtyDate >= priceChange._normalizedFromDate && budgetQtyDate <= priceChange._normalizedToDate) {
                        const priceChangeAmount = parseToNumeric(priceChange.Amount, "BudgetPriceChanges.Amount");

                        // IF THERE IS A CHANGE PERCENT, we also need to apply it.
                        // Pending to do.

                        calculatedBudgetPrice = round6(calculatedBudgetPrice + priceChangeAmount);

                        // Track the applied change for the BudgetPriceChangesApp target table.
                        appliedPriceChangeRows.push({
                            IdBudgetPriceChanges: priceChange.IdBudgetPriceChanges,
                            Date: budgetQtyDate
                        });
                    }
                }
            }

            // This row will be written with REPLACE INTO BudgetPrice.
            budgetPriceReplacementRows.push({
                IdBudget: idBudgetNew,
                IdDeftaParts: budgetQtyRow.IdDeftaParts,
                Date: budgetQtyDate,
                Price: calculatedBudgetPrice,
                IdPriceSourceType: 3
            });
        }

        // create the table from the rows just in case it is necesary and return both in the data object.
        // both tables / rows will be iterated to generate a REPLACE INTO query for each of the tables.
        const dtBudgetPriceReplacements = tableFromRows(budgetPriceReplacementRows, BUDGET_PRICE_TARGET_COLUMNS);
        const dtAppliedBudgetPriceChanges = tableFromRows(appliedPriceChangeRows, BUDGET_PRICE_CHANGES_APP_TARGET_COLUMNS);

        return {
            ok: true,
            data: {
                dtBudgetPriceReplacements,
                dtAppliedBudgetPriceChanges,
                budgetPriceReplacementRows,
                appliedPriceChangeRows
            }
        };

    } catch (err) {
        return fail(err?.message ?? "Unknown error while building budget price replacement rows.");
    }
}

/**
 * Build REPLACE query params for the generated BudgetPrice replacement rows and applied price-change rows.
 *
 * @param {object[]} budgetPriceReplacementRows rows generated for BudgetPrice.
 * @param {object[]} appliedPriceChangeRows rows generated for BudgetPriceChangesApp.
 * @param {Number} batchSize max rows per statement.
 * @returns {{ok:true, data:Array<{sql:string, params:Array}>} | {ok:false, error:{message:string}}}
 */
export function getBudgetPriceAndPriceChangesAppQueryParams(budgetPriceReplacementRows, appliedPriceChangeRows, batchSize = MAX_BATCH_SIZE) {
    const functionName = "getBudgetPriceAndPriceChangesAppQueryParams";
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    try {
        if (!Array.isArray(budgetPriceReplacementRows)) return fail("budgetPriceReplacementRows must be an array.");
        if (!Array.isArray(appliedPriceChangeRows)) return fail("appliedPriceChangeRows must be an array.");

        // generate the query params for the budgetPrice replacement rows and the applied price change rows
        const replaceQueryParamsArray = [
            ...buildReplaceIntoQueryParams(BUDGET_PRICE_TARGET_TABLE, BUDGET_PRICE_TARGET_COLUMNS, budgetPriceReplacementRows, batchSize),
            ...buildReplaceIntoQueryParams(BUDGET_PRICE_CHANGES_APP_TARGET_TABLE, BUDGET_PRICE_CHANGES_APP_TARGET_COLUMNS, appliedPriceChangeRows, batchSize)
        ];

        // replacement query params array can be empty if there are no rows to insert.
        return { ok: true, data: replaceQueryParamsArray };

    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while building query params for REPLACE INTO."}`
            }
        };
    }
};


/**
 * From an already-loaded dtBudgetQty table, build BudgetPrice replacement rows and
 * BudgetPriceChangesApp application rows, then optionally write them.
 *
 * Function has to do the following:
 * es, that is exactly the flow. I’d only adjust a couple of wording details:
 *
 * 1. Read dtBudgetQty, called dtResultados / results in the VB.
 * 2. Iterate each row of dtBudgetQty.
 * 3. Build a filter with CompanyCode, CustomerPlantCode, ProductCode.
 * 4. Filter dtActualSalesPrice with that filter and sort by FromDate DESC.
 * 5. If at least one actual price is found, calculate base price:
 *    PriceEUR / UnitPrice
 * 6. Check whether price changes should be applied:
 *    actualFromDate year < budgetDate year
 *    OR
 *    same year AND actualFromDate > budgetDate
 * 7. If yes, find dtBudgetPriceChanges by IdDeftaParts, sorted by FromDate DESC.
 *
 * 8. Iterate each matching price change.
 *
 * 9. For each price change, check if the budget row date is inside the change period:
 *    budgetDate >= change.FromDate
 *    AND
 *    budgetDate <= change.ToDate
 * If yes:
 * 10. add change.Amount to the running price
 * 11. create a row/query for BudgetPriceChangesApp
 * 12. After all matching changes are applied, create the row/query for BudgetPrice using the final calculated price.
 *
 * @param {String|Number} idBudgetNew new budget scenario id.
 * @param {object} dtBudgetQty Arquero table equivalent to VB dtResultados.
 * @param {object} dtActualSalesPrice Arquero table with actual sales prices.
 * @param {object} dtBudgetPriceChanges Arquero table with budget price changes.
 * @param {object} options
 * @param {Boolean} options.execute when true, executes the generated REPLACE statements.
 * @param {Number} options.batchSize max rows per REPLACE statement.
 * @returns {Promise<{ok: true} | Promise<{ok:true, data:{dtBudgetPriceReplacementRows: object, dtAppliedBudgetPriceChanges: object, budgetPriceReplacementRows: object[], appliedPriceChangeRows: object[], queryParamsArray: object[]}} | {ok:false, error:{message:string}}>}
 */
export async function insertBudgetPriceAndApplyPriceChanges(
    idBudgetNew,
    dtActualSalesPrice,
    dtBudgetPriceChanges,
    fromDate,
    toDate,
    type,
    options = {}
) {
    const functionName = "insertBudgetPriceAndApplyPriceChanges";
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // helper function to validate and normalize the date inputs. It accepts both Date objects and date strings.
    const normalizeRequiredDate = (value, label) => {
        // validate it is a non-empty string or a Date object.
        if (!isNonEmptyString(value) && !isDate(value)) {
            throw new Error(`${label} should be a non-empty string or a Date object.`);
        }
        // if it is a string, just convert it to a date.
        const date = isDate(value) ? value : new Date(value);
        // normalize the date to the standard MySQL string.
        return normalizeDateToMySQLString(date);
    };

    // guard the parameters.
    if (!isNonEmptyString(idBudgetNew) && !isNumeric(idBudgetNew)) return fail("idBudgetNew should be a non-empty string or a number.");
    if (!isNonEmptyString(type) && !isNumeric(type)) return fail("type should be a non-empty string or a number.");
    if (!isNonEmptyString(fromDate) && !isDate(fromDate)) return fail("fromDate should be a non-empty string or a Date object.");
    if (!isNonEmptyString(toDate) && !isDate(toDate)) return fail("toDate should be a non-empty string or a Date object.");
    if (!isArqueroTable(dtActualSalesPrice)) return fail("dtActualSalesPrice should be an Arquero table.");
    if (!isArqueroTable(dtBudgetPriceChanges)) return fail("dtBudgetPriceChanges should be an Arquero table.");

    // guard the variables
    try{
        // convert to numeric if they are not.
        if (!isNumeric(idBudgetNew)) idBudgetNew = Number(idBudgetNew);
        if (!isNumeric(type)) type = Number(type);

        // check they are integers
        if (!isInteger(idBudgetNew)) return fail("idBudgetNew must be an integer.");
        if (!isInteger(type)) return fail("type must be an integer.");

        // normalize the dates to MySQL string format for easier handling later.
        fromDate = normalizeRequiredDate(fromDate, "fromDate");
        toDate = normalizeRequiredDate(toDate, "toDate");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while validating input parameters."}`
            }
        }
    }

    // define the dtResults variable to load it.
    let dtResults;

    try {
        // dtResults gets the budgetQty for the new budget scenario joined with defta parts DeftaParts.CompanyCode, DeftaParts.CustomerPlantCode, DeftaParts.ProductCode
        const queryParams = unwrapSync(getDtResultsQueryParams(idBudgetNew, type, fromDate, toDate));
        const dbResult = await unwrap(window.api.dbExecute(queryParams, true));
        // convert the rows into arquero table.
        const rows = Array.isArray(dbResult?.rows) ? dbResult.rows : [];
        dtResults = aq.from(rows);
        // validate the table
        if (!isArqueroTable(dtResults)) return fail("dtResults should be an Arquero table.");

    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while loading budget quantities."}`
            }
        };
    }

    // get the queryParams
    try {
        // guard the batch size and execute parameters
        const {
            execute = false,
            batchSize = MAX_BATCH_SIZE
        } = options ?? {};

        // validate param
        if (!isNumeric(batchSize) || !isInteger(batchSize) || batchSize <= 0) return fail("batchSize should be a positive integer.");

        // builtReplacementData is an object that contains a table with the rows to replace in BudgetPrice and BudgetPriceChangesApp.
        const builtReplacementData = unwrapSync(
            buildBudgetPriceAndPriceChangesAppTables(idBudgetNew, dtResults, dtActualSalesPrice, dtBudgetPriceChanges)
        );

        // get the REPLACE INTO query params for both the budget price replacement rows and the applied price changes rows.
        const queryParamsArray = unwrapSync(
            getBudgetPriceAndPriceChangesAppQueryParams(
                builtReplacementData.budgetPriceReplacementRows,
                builtReplacementData.appliedPriceChangeRows,
                batchSize
            )
        );

        // validate the queryParams
        if (!queryParamsArray.every(isValidQueryParams)) {
            return fail("Generated queryParams are not valid.");
        }

        // we can also execute the modifications from here.
        if (execute) {
            if (typeof window === "undefined" || typeof window.api?.dbExecuteBatch !== "function") {
                return fail("window.api.dbExecuteBatch should be available.");
            }

            // Execute the generated replacements in one batch so the price/app rows are committed together.
            await unwrap(window.api.dbExecuteBatch(queryParamsArray));

            return {ok: true}
        }
        // returns the object that contains the tables with the rows to replace in BudgetPrice and BudgetPriceChangesApp, the arrays with the rows to replace in both tables
        // and the array with the queryParams to execute those replacements.
        return {
            ok: true,
            data: {
                ...builtReplacementData,        // tables that contain the rows that are mod
                queryParamsArray                // queryParams
            }
        };

    }catch(err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while building or executing budget price replacement queries."}`
            }
        };
    };

};

/**
 * Function has to get the query that reads the missing parts through EDI and Invoice based on the new import date range we get from
 * EDI and Invoices (deliveries section).
 *
 * @param {Object} Deliveries object that contains the info of the deliveries section.
 * @param {String | Date} Deliveries.fromDate fromDate of the deliveries selection.
 * @param {String | Date} Deliveries.toDate toDate of the deliveries selection.
 * @param {Object} EDI object that contains the info of the EDI section.
 * @param {String | Date} EDI.fromDate fromDate of the EDI selection.
 * @param {String | Date} EDI.toDate toDate of the EDI selection.
 *
 * */
export async function checkAndInsertMissingPartsBeforeQuantityAndPriceImports(Deliveries, EDI){
    // helper function for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [checkAndInsertMissingPartsBeforeQuantityAndPriceImports]: ${msg ?? "Unknown error."}` } });

    // validate the input parameters
    if (!isObject(Deliveries)) return fail("Deliveries should be an object.");
    if (!isObject(EDI)) return fail("EDI should be an object.");

    // define a variable to store the query params array
    const queryParamsArray = [];

    if ((!isEmptyObject(Deliveries) || !isEmptyObject(EDI))
        && (typeof window === "undefined" || typeof window.api?.dbExecute !== "function")) {
        return fail("window.api.dbExecute should be available.");
    }

    // get the actual date to use it for the scenario creation.
    const creationDate = normalizeDateToMySQLString(new Date());

    // Helper used to prevent invoice rows from duplicating richer EDI rows in the same missing-part batch.
    const buildMissingPartKey = (row) => [
        trimString(row.CompanyCode),
        trimString(row.CustomerPlantCode),
        trimString(row.ProductCode)
    ].join("|");

    const missingEDIPartKeys = new Set();

    // First check EDI, matching the VB flow so EDI metadata wins when a new part exists in both sources.
    try{
        // now, if there are imports, we do the following
        if (!isEmptyObject(EDI)){
            let {
                fromDate,
                toDate,
                dateAnalysis
            } = EDI;

            // guard variables
            if (!isNonEmptyString(fromDate) && !isDate(fromDate)) return fail("EDI.fromDate should be a non-empty string or a Date object.");
            if (!isNonEmptyString(toDate) && !isDate(toDate)) return fail("EDI.toDate should be a non-empty string or a Date object.");
            if (!isNonEmptyString(dateAnalysis) && !isDate(dateAnalysis)) return fail("EDI.dateAnalysis should be a non-empty string or a Date object.");

            // convert if not dates
            fromDate = isDate(fromDate) ? fromDate : new Date(fromDate);
            toDate = isDate(toDate) ? toDate : new Date(toDate);
            dateAnalysis = isDate(dateAnalysis) ? dateAnalysis : new Date(dateAnalysis);

            // get the query params for reading the table.
            const queryParamsMissingEDIParts = unwrapSync(createBudgetQueryParams.getCheckNewPartsOnEDIQueryParams(fromDate, toDate, dateAnalysis));
            // read the table with the missing EDI parts.
            const dbResultMissingEDIParts = await unwrap(window.api.dbExecute(queryParamsMissingEDIParts, true));
            const missingEDIPartsRows = dbResultMissingEDIParts?.rows;
            if (!Array.isArray(missingEDIPartsRows)) return fail("Missing EDI parts query should return rows.");
            if (missingEDIPartsRows.length > 0) {
                for (const row of missingEDIPartsRows) missingEDIPartKeys.add(buildMissingPartKey(row));

                // otherwise, we generate the query params to insert the missing parts from the EDI.
                const headInsertSentence = `INSERT INTO DeftaParts (CompanyCode, CustomerPlantCode, ProductCode, CustomerPlantName, ProductName, CustomerProductCode, MGFGroup, CreatedDate) VALUES `;

                // get all the rows for the missing parts
                // generate the placeholders for the values sentence.
                const valuesSentence = missingEDIPartsRows.map(_ => `(?, ?, ?, ?, ?, ?, ?, ?)`).join(", ");
                // generate the params sentence by flattening the values of the rows.
                const paramsSentence = missingEDIPartsRows.flatMap(row => [row.CompanyCode, row.CustomerPlantCode, row.ProductCode, row.CustomerPlantName, row.ProductName, row.CustomerProductCode, row.MGFGroup, creationDate]);

                // check all values are correct
                if (!paramsSentence.every(value => isNonEmptyString(value) || isNumeric(value))) {
                    return fail("All values for missing EDI parts should be non-empty strings or numbers.");
                };

                // build the final query
                const sql = `${headInsertSentence} ${valuesSentence}`;
                // build the query params object
                const queryParamsInsertMissingEDIParts = { sql, params: paramsSentence };
                // push it to the queryParams array if there are missing parts to insert.
                queryParamsArray.push(queryParamsInsertMissingEDIParts);
            };
        };

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [checkAndInsertMissingPartsBeforeQuantityAndPriceImports]: ${err?.message ?? "while processing EDI data"}`
            }
        };
    };

    // Now check invoice parts. Any part already found through EDI is skipped to keep the richer EDI master data.
    try{
        // now, if there are imports, we do the following
        if (!isEmptyObject(Deliveries)){
            let {
                fromDate,
                toDate
            } = Deliveries;

            // guard variables
            if (!isNonEmptyString(fromDate) && !isDate(fromDate)) return fail("Deliveries.fromDate should be a non-empty string or a Date object.");
            if (!isNonEmptyString(toDate) && !isDate(toDate)) return fail("Deliveries.toDate should be a non-empty string or a Date object.");

            // convert if not dates
            fromDate = isDate(fromDate) ? fromDate : new Date(fromDate);
            toDate = isDate(toDate) ? toDate : new Date(toDate);

            // get the query params for reading the table.
            const queryParamsMissingInvoiceParts = unwrapSync(createBudgetQueryParams.getCheckNewPartsOnInvoicesQueryParams(fromDate, toDate));
            // read the table with the missing invoice parts.
            const dbResultMissingInvoiceParts = await unwrap(window.api.dbExecute(queryParamsMissingInvoiceParts, true));
            const missingInvoicePartsRows = dbResultMissingInvoiceParts?.rows;
            if (!Array.isArray(missingInvoicePartsRows)) return fail("Missing invoice parts query should return rows.");

            // Filter out any part already covered by the EDI insert prepared above.
            const invoiceRowsToInsert = missingInvoicePartsRows.filter(row => !missingEDIPartKeys.has(buildMissingPartKey(row)));
            if (invoiceRowsToInsert.length > 0) {
                // otherwise, we generate the query params to insert the missing parts from the invoices.
                const headInsertSentence = `INSERT INTO DeftaParts (CompanyCode, CustomerPlantCode, ProductCode, CreatedDate) VALUES`

                // generate the placeholders for the values sentence.
                const valuesSentence = invoiceRowsToInsert.map(_ => `(?, ?, ?, ?)`).join(", ");
                // generate the params sentence by flattening the values of the rows.
                const paramsSentence = invoiceRowsToInsert.flatMap(row => [row.CompanyCode, row.CustomerPlantCode, row.ProductCode, creationDate]);

                // check all values are correct
                if (!paramsSentence.every(value => isNonEmptyString(value) || isNumeric(value))) {
                    return fail("All values for missing invoice parts should be non-empty strings or numbers.");
                }

                // build the final query
                const sql = `${headInsertSentence} ${valuesSentence}`;
                // build the query params object
                const queryParamsInsertMissingInvoiceParts = { sql, params: paramsSentence };
                // push it to the queryParams array if there are missing parts to insert.
                queryParamsArray.push(queryParamsInsertMissingInvoiceParts);
            };

        };

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [checkAndInsertMissingPartsBeforeQuantityAndPriceImports]: ${err?.message ?? "while processing Deliveries data"}`
            }
        };
    };

    // validate all are good query params
    if (!queryParamsArray.every(isValidQueryParams)) return fail("Some generated query params are not valid.");

    // return the query params array.
    return {ok: true, data: queryParamsArray};
};


/**
 * Helper function that builds the price replacement and price-change application queries after base price data has been committed.
 * This has to read BudgetQty and BudgetPriceChanges, so it runs after the first staged copy batch.
 *
 * @param {String | Number} idNewBudget the id of the new budget scenario.
 * @param {Object} BudgetScenario object that contains the budget scenario period.
 * @param {Object} EDI object that contains the EDI period.
 * @param {Object} OEM object that contains the OEM period.
 * @param {Object} options object that controls the batch size used for generated REPLACE queries.
 * @returns {Promise<{ok: true, data: Array} | {ok: false, error: {message: String}}>} standard response object with applied-price query params.
 */
async function getAppliedPriceQueryParamsForBudgetScenario(idNewBudget, BudgetScenario, EDI = {}, OEM = {}, options = {}) {
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [getAppliedPriceQueryParamsForBudgetScenario]: ${msg ?? "Unknown error."}` } });

    // validate the input parameters.
    if (!isNonEmptyString(idNewBudget) && !isNumeric(idNewBudget)) return fail("idNewBudget should be a non-empty string or a number.");
    if (!isObject(BudgetScenario)) return fail("BudgetScenario should be an object.");
    if (!isObject(EDI)) return fail("EDI should be an object.");
    if (!isObject(OEM)) return fail("OEM should be an object.");

    // guard the options object.
    options = isObject(options) ? options : {};
    let {
        batchSize = MAX_BATCH_SIZE
    } = options;

    batchSize = isNumeric(batchSize) ? batchSize : Number(batchSize);
    if (!isInteger(batchSize) || batchSize <= 0) return fail("batchSize should be a positive integer.");

    // helper function to validate and normalize the date inputs. It accepts both Date objects and date strings.
    const normalizeRequiredDate = (value, label) => {
        // validate it is a non-empty string or a Date object.
        if (!isNonEmptyString(value) && !isDate(value)) {
            throw new Error(`${label} should be a non-empty string or a Date object.`);
        }
        // if it is a string, just convert it to a date.
        const date = isDate(value) ? value : new Date(value);
        // normalize the date to the standard MySQL string.
        return normalizeDateToMySQLString(date);
    };

    // 1        REAL
    // 2      MANUAL
    // 3         IHS
    // 4         RSA
    // 5  STELLANTIS
    // 6         EDI
    const appliedPriceQueryParamsArray = [];

    try {
        // read the dtBudgetPriceChanges and ActualSalesPrice tables after the base price changes have been inserted.
        const queryParamsBudgetPriceChanges = unwrapSync(getBudgetPriceChangesQueryParams(idNewBudget));
        const queryParamsActualPrices = unwrapSync(getLoadActualSalesPriceQueryParams());
        // validate the query params
        if (!isValidQueryParams(queryParamsBudgetPriceChanges)) return fail("Generated query params for loading budget price changes are not valid.");
        if (!isValidQueryParams(queryParamsActualPrices)) return fail("Generated query params for loading actual sales prices are not valid.");

        // execute the queries and get both tables
        const { rows: budgetPriceChangeRows } = await unwrap(window.api.dbExecute(queryParamsBudgetPriceChanges, true));
        const { rows: actualSalesPriceRows } = await unwrap(window.api.dbExecute(queryParamsActualPrices, true));

        // build the tables with arquero
        const dtActualSalesPrice = aq.from(Array.isArray(actualSalesPriceRows) ? actualSalesPriceRows : []);
        const dtBudgetPriceChanges = aq.from(Array.isArray(budgetPriceChangeRows) ? budgetPriceChangeRows : []);

        // validate as arquero tables
        if (!isArqueroTable(dtActualSalesPrice)) return fail("Loaded dtActualSalesPrice is not a valid Arquero table.");
        if (!isArqueroTable(dtBudgetPriceChanges)) return fail("Loaded dtBudgetPriceChanges is not a valid Arquero table.");

        // apply the changes using the insertBudgetPriceAndApplyPriceChanges function.
        if (!isEmptyObject(EDI)) {
            // get the normalized dates for the EDI selection.
            const fromDate = normalizeRequiredDate(EDI.fromDate, "EDI.fromDate");
            const toDate = normalizeRequiredDate(EDI.toDate, "EDI.toDate");
            const applyPriceChangesForEDISourceType = await unwrap(insertBudgetPriceAndApplyPriceChanges(idNewBudget, dtActualSalesPrice, dtBudgetPriceChanges, fromDate, toDate, 6, { execute: false, batchSize }));
            const queryParamsApplyPriceChangesForEDISourceType = applyPriceChangesForEDISourceType?.queryParamsArray ?? [];
            if (!Array.isArray(queryParamsApplyPriceChangesForEDISourceType) || !queryParamsApplyPriceChangesForEDISourceType.every(isValidQueryParams)) return fail("Generated query params for applying price changes for EDI source type are not valid.");
            appliedPriceQueryParamsArray.push(...queryParamsApplyPriceChangesForEDISourceType);
        }

        if (!isEmptyObject(OEM)) {
            // get the normalized dates for the OEM selection.
            const fromDate = normalizeRequiredDate(OEM.fromDate, "OEM.fromDate");
            const toDate = normalizeRequiredDate(OEM.toDate, "OEM.toDate");
            const applyPriceChangesForOEMSourceType = await unwrap(insertBudgetPriceAndApplyPriceChanges(idNewBudget, dtActualSalesPrice, dtBudgetPriceChanges, fromDate, toDate, 3, { execute: false, batchSize }));
            const queryParamsApplyPriceChangesForOEMSourceType = applyPriceChangesForOEMSourceType?.queryParamsArray ?? [];
            if (!Array.isArray(queryParamsApplyPriceChangesForOEMSourceType) || !queryParamsApplyPriceChangesForOEMSourceType.every(isValidQueryParams)) return fail("Generated query params for applying price changes for OEM source type are not valid.");
            appliedPriceQueryParamsArray.push(...queryParamsApplyPriceChangesForOEMSourceType);
        }

        if (!isEmptyObject(BudgetScenario)) {
            // add the budget-period app marker after the base prices and price changes exist.
            const fromDate = normalizeRequiredDate(BudgetScenario.fromDate, "BudgetScenario.fromDate");
            const toDate = normalizeRequiredDate(BudgetScenario.toDate, "BudgetScenario.toDate");
            const queryParamsAppliedBudgetChanges = unwrapSync(createBudgetQueryParams.getCloneBudgetPriceChangesToBudgetPriceChangesAppQueryParams(idNewBudget, fromDate, toDate));
            if (!isValidQueryParams(queryParamsAppliedBudgetChanges)) return fail("Generated query params for applied budget changes are not valid.");
            appliedPriceQueryParamsArray.push(queryParamsAppliedBudgetChanges);
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [getAppliedPriceQueryParamsForBudgetScenario]: ${err?.message ?? "Unknown error while building applied price query params."}`
            }
        };
    };

    // return the query params array.
    return {ok: true, data: appliedPriceQueryParamsArray};
}



/**
 *
 * Function to add the new prices for a new budget scenario based on an old budget scenario and the selections of the user in the different sections
 * of the UI. (deliveries, EDI, OEM and budget scenario).
 *
 * @param {String | Number} idNewBudget the id of the new budget scenario.
 * @param {String | Number} idOldBudget the id of the old budget scenario.
 * @param {Object} BudgetScenario object that contains the info of the budget scenario section.
 * @param {String | Date} BudgetScenario.fromDate fromDate of the budget scenario.
 * @param {String | Date} BudgetScenario.toDate toDate of the budget scenario.
 * @param {Object} Deliveries object that contains the info of the deliveries section.
 * @param {String | Date} [Deliveries.fromDate] fromDate of the deliveries selection. (optional param, depends on the creation).
 * @param {String | Date} [Deliveries.toDate] toDate of the deliveries selection. (optional param, depends on the creation).
 * @param {Object} EDI object that contains the info of the EDI section.
 * @param {String | Date} [EDI.fromDate] fromDate of the EDI selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.toDate] toDate of the EDI selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.dateAnalysis] date of the analysis of the EDI selection, that is the date that will be used to load the EDI quantities. (optional param, depends on the creation).
 * @param {Object} OEM object that contains the info of the OEM section.
 * @param {String | Date} [OEM.fromDate] fromDate of the OEM selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.toDate] toDate of the OEM selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.dateImported] date of the import of the OEM selection, that is the date that will be used to load the OEM quantities. (optional param, depends on the creation).
 *
 * @param {Object} options object that controls whether the function executes the generated queries.
 * @param {Boolean} options.execute if true, executes the staged price flow. If false, returns only the base price query params.
 * @param {Number} options.batchSize max amount of statements per transaction batch.
 *
 * @returns {Promise<{ok: true}> | Promise<{ok: true, data: Array}> | Promise<{ok: false, error: {message: String}}>} standard response object with async execution.
*/
export async function addNewPriceBudgetScenario(idNewBudget, idOldBudget, BudgetScenario, Deliveries = {}, EDI = {}, OEM = {}, options = {}){
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [addNewPriceBudgetScenario]: ${msg ?? "Unknown error."}` } });

    // validate the input parameters
    if (!isObject(Deliveries)) return fail("Deliveries should be an object.");
    if (!isObject(EDI)) return fail("EDI should be an object.");
    if (!isObject(OEM)) return fail("OEM should be an object.");
    if (!isObject(BudgetScenario)) return fail("BudgetScenario should be an object.");
    if (!isNonEmptyString(idNewBudget) && !isNumeric(idNewBudget)) return fail("idNewBudget should be a non-empty string or a number.");
    if (!isNonEmptyString(idOldBudget) && !isNumeric(idOldBudget)) return fail("idOldBudget should be a non-empty string or a number.");

    // guard the idNewBudget and idOldBudget as numbers for easier handling later.
    idNewBudget = isNumeric(idNewBudget) ? idNewBudget : Number(idNewBudget);
    idOldBudget = isNumeric(idOldBudget) ? idOldBudget : Number(idOldBudget);
    if (!Number.isInteger(idNewBudget)) return fail("idNewBudget should be an integer.");
    if (!Number.isInteger(idOldBudget)) return fail("idOldBudget should be an integer.");

    // guard the options object.
    options = isObject(options) ? options : {};
    let {
        execute = true,
        batchSize = MAX_BATCH_SIZE
    } = options;

    execute = isBoolean(execute) ? execute : true;
    batchSize = isNumeric(batchSize) ? batchSize : Number(batchSize);
    if (!isInteger(batchSize) || batchSize <= 0) return fail("batchSize should be a positive integer.");

    // helper function to validate and normalize the date inputs. It accepts both Date objects and date strings.
    const normalizeRequiredDate = (value, label) => {
        // validate it is a non-empty string or a Date object.
        if (!isNonEmptyString(value) && !isDate(value)) {
            throw new Error(`${label} should be a non-empty string or a Date object.`);
        }
        // if it is a string, just convert it to a date.
        const date = isDate(value) ? value : new Date(value);
        // normalize the date to the standard MySQL string.
        return normalizeDateToMySQLString(date);
    };

    // define the variable that will have the base price query params to execute before any read-back/apply step.
    const baseQueryParamsArray = [];

    // keep adding the queries and in the meantime validate the input data.
    try{
        if (!isEmptyObject(Deliveries)) {
            const fromDate = normalizeRequiredDate(Deliveries.fromDate, "Deliveries.fromDate");
            const toDate = normalizeRequiredDate(Deliveries.toDate, "Deliveries.toDate");
            // get the queryParams for the price import from invoices based on the deliveries selection.
            const queryParamsBudgetPriceFromInvoices = unwrapSync(createBudgetQueryParams.getCloneRealPricesQueryParams(idNewBudget, fromDate, toDate));
            // validate the query params
            if (!isValidQueryParams(queryParamsBudgetPriceFromInvoices)) return fail("Generated query params for invoice price import are not valid.");
            // if everything is good, we push the query params to the array.
            baseQueryParamsArray.push(queryParamsBudgetPriceFromInvoices);

        };

        if (!isEmptyObject(BudgetScenario)) {
            const fromDate = normalizeRequiredDate(BudgetScenario.fromDate, "BudgetScenario.fromDate");
            const toDate = normalizeRequiredDate(BudgetScenario.toDate, "BudgetScenario.toDate");
            // get the queryParams for the price import from the budget scenario.
            const queryParamsBudgetPriceFromBudgetScenario = unwrapSync(createBudgetQueryParams.getCloneBudgetPricesQueryParams(idOldBudget, idNewBudget, fromDate, toDate));
            // validate the query params
            if (!isValidQueryParams(queryParamsBudgetPriceFromBudgetScenario)) return fail("Generated query params for budget scenario price import are not valid.");
            // if everything is good, we push the query params to the array.
            baseQueryParamsArray.push(queryParamsBudgetPriceFromBudgetScenario);
            // get the queryParams for the price changes app insert based on the budget scenario.
            const queryParamsPriceBudgetPriceChangesBudgetScenario = unwrapSync(createBudgetQueryParams.getCloneBudgetPriceChangesQueryParams(idOldBudget, idNewBudget));
            // validate the queryParams.
            if (!isValidQueryParams(queryParamsPriceBudgetPriceChangesBudgetScenario)) return fail("Generated query params for budget scenario price changes app insert are not valid.");
            // push to the queryParams array if everything is good.
            baseQueryParamsArray.push(queryParamsPriceBudgetPriceChangesBudgetScenario);

        };

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [addNewPriceBudgetScenario]: ${err?.message ?? "Unknown error while processing data."}`
            }
        };
    };

    if (!baseQueryParamsArray.every(isValidQueryParams)) return fail("One or more generated base price query params are invalid.");

    // If requested by a caller/test, return only the query params that do not depend on read-after-write state.
    if (!execute) return {ok: true, data: baseQueryParamsArray};

    if (typeof window === "undefined" || typeof window.api?.dbExecuteBatch !== "function") {
        return fail("window.api.dbExecuteBatch should be available.");
    }

    // Commit the base price rows and cloned price changes before loading them back for the apply step.
    try {
        if (baseQueryParamsArray.length > 0) await unwrap(window.api.dbExecuteBatch(baseQueryParamsArray, batchSize));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [addNewPriceBudgetScenario]: ${err?.message ?? "Unknown error while executing base price queries."}`
            }
        };
    };


    // Build the generated price replacement/app queries after the base price data is committed.
    let appliedPriceQueryParamsArray;
    try {
        appliedPriceQueryParamsArray = await unwrap(getAppliedPriceQueryParamsForBudgetScenario(idNewBudget, BudgetScenario, EDI, OEM, { batchSize }));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [addNewPriceBudgetScenario]: ${err?.message ?? "Unknown error while building applied price queries."}`
            }
        };
    };

    // Execute the generated price replacement/app queries as a separate committed stage.
    try{
        if (!appliedPriceQueryParamsArray.every(isValidQueryParams)) return fail("Generated applied price query params are not valid.");
        if (appliedPriceQueryParamsArray.length > 0) await unwrap(window.api.dbExecuteBatch(appliedPriceQueryParamsArray, batchSize));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [addNewPriceBudgetScenario]: ${err?.message ?? "Unknown error while executing applied price queries."}`
            }
        };
    };

    return {ok: true};
};


/**
 *
 * Function to add the new quantities for a new budget scenario based on an old budget scenario and the selections of the user in the different sections
 * of the UI. (deliveries, EDI, OEM and budget scenario).
 *
 * @param {String | Number} idNewBudget the id of the new budget scenario.
 * @param {String | Number} idOldBudget the id of the old budget scenario.
 * @param {Object} BudgetScenario object that contains the info of the budget scenario section.
 * @param {String | Date} BudgetScenario.fromDate fromDate of the budget scenario.
 * @param {String | Date} BudgetScenario.toDate toDate of the budget scenario.
 * @param {Object} Deliveries object that contains the info of the deliveries section.
 * @param {String | Date} [Deliveries.fromDate] fromDate of the deliveries selection. (optional param, depends on the creation).
 * @param {String | Date} [Deliveries.toDate] toDate of the deliveries selection. (optional param, depends on the creation).
 * @param {Object} EDI object that contains the info of the EDI section.
 * @param {String | Date} [EDI.fromDate] fromDate of the EDI selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.toDate] toDate of the EDI selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.dateAnalysis] date of the analysis of the EDI selection, that is the date that will be used to load the EDI quantities. (optional param, depends on the creation).
 * @param {Object} OEM object that contains the info of the OEM section.
 * @param {String | Date} [OEM.fromDate] fromDate of the OEM selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.toDate] toDate of the OEM selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.dateImported] date of the import of the OEM selection, that is the date that will be used to load the OEM quantities. (optional param, depends on the creation).
 * @param {Object} options object that controls whether the function executes the generated queries.
 * @param {Boolean} options.execute if true, executes the quantity copy batch. If false, returns the generated query params.
 *
 * @returns {Promise<{ok: true}> | Promise<{ok: true, data: Array}> | Promise<{ok: false, error: {message: String}}>} standard response object with async execution.
*/
export async function addNewQtyForBudgetScenario(idNewBudget, idOldBudget, BudgetScenario, Deliveries = {}, EDI = {}, OEM = {}, options = {}){
    // helper function for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [addNewQtyForBudgetScenario]: ${msg ?? "Unknown error."}` } });

    // validate the input parameters
    if (!isObject(Deliveries)) return fail("Deliveries should be an object.");
    if (!isObject(EDI)) return fail("EDI should be an object.");
    if (!isObject(OEM)) return fail("OEM should be an object.");
    if (!isObject(BudgetScenario)) return fail("BudgetScenario should be an object.");
    if (!isNonEmptyString(idNewBudget) && !isNumeric(idNewBudget)) return fail("idNewBudget should be a non-empty string or a number.");
    if (!isNonEmptyString(idOldBudget) && !isNumeric(idOldBudget)) return fail("idOldBudget should be a non-empty string or a number.");

    // guard the idNewBudget and idOldBudget as numbers for easier handling later.
    idNewBudget = isNumeric(idNewBudget) ? idNewBudget : Number(idNewBudget);
    idOldBudget = isNumeric(idOldBudget) ? idOldBudget : Number(idOldBudget);
    if (!Number.isInteger(idNewBudget)) return fail("idNewBudget should be an integer.");
    if (!Number.isInteger(idOldBudget)) return fail("idOldBudget should be an integer.");

    // guard the options object.
    options = isObject(options) ? options : {};
    let {
        execute = true
    } = options;
    execute = isBoolean(execute) ? execute : true;

    // helper function to validate and normalize the date inputs. It accepts both Date objects and date strings.
    const normalizeRequiredDate = (value, label) => {
        // validate it is a non-empty string or a Date object.
        if (!isNonEmptyString(value) && !isDate(value)) {
            throw new Error(`${label} should be a non-empty string or a Date object.`);
        }
        // if it is a string, just convert it to a date.
        const date = isDate(value) ? value : new Date(value);
        // normalize the date to the standard MySQL string.
        return normalizeDateToMySQLString(date);
    };

    // Keep the sequence aligned with the VB copy flow. The batch runs in this order.
    const queryParamsArray = [];
    let budgetFromDate;
    let budgetToDate;
    let oemPeriod = null;

    // get the query params for each of the operations.
    try{
        // if there is a deliveries selection we do this.
        if (!isEmptyObject(Deliveries)) {
            const fromDate = normalizeRequiredDate(Deliveries.fromDate, "Deliveries.fromDate");
            const toDate = normalizeRequiredDate(Deliveries.toDate, "Deliveries.toDate");
            const queryParamsBudgetQty = unwrapSync(createBudgetQueryParams.getCloneRealQuantitiesToNewBudgetQtyQueryParams(idNewBudget, fromDate, toDate));
            queryParamsArray.push(queryParamsBudgetQty);
        };

        // if there is an EDI selection we do this.
        if (!isEmptyObject(EDI)) {
            const fromDate = normalizeRequiredDate(EDI.fromDate, "EDI.fromDate");
            const toDate = normalizeRequiredDate(EDI.toDate, "EDI.toDate");
            const dateAnalysis = normalizeRequiredDate(EDI.dateAnalysis, "EDI.dateAnalysis");
            const queryParamsAddEDIToBudgetQty = unwrapSync(createBudgetQueryParams.getCloneEDIQuantitiesToNewBudgetQtyQueryParams(idNewBudget, dateAnalysis, fromDate, toDate));
            queryParamsArray.push(queryParamsAddEDIToBudgetQty);
        };

        // add the budgetQty
        budgetFromDate = normalizeRequiredDate(BudgetScenario.fromDate, "BudgetScenario.fromDate");
        budgetToDate = normalizeRequiredDate(BudgetScenario.toDate, "BudgetScenario.toDate");

        // get the query params to clone the budget quantities from the old budget to the new budget for the given period.
        const queryParamsCloneBudgetQtyFromOldToNew = unwrapSync(createBudgetQueryParams.getCloneBudgetQtyFromOldToNewBudgetScenarioQueryParams(idNewBudget, idOldBudget, budgetFromDate, budgetToDate));
        queryParamsArray.push(queryParamsCloneBudgetQtyFromOldToNew);

        // if there is an OEM selection we do this..
        if (!isEmptyObject(OEM)) {
            const fromDate = normalizeRequiredDate(OEM.fromDate, "OEM.fromDate");
            const toDate = normalizeRequiredDate(OEM.toDate, "OEM.toDate");
            const dateImported = normalizeRequiredDate(OEM.dateImported, "OEM.dateImported");
            const priorities = OEM.priorities ?? "IHS";
            if (!isNonEmptyString(priorities)) return fail("OEM.priorities should be a non-empty string.");

            // The VB code takes the IHS branch only for IHS; other priority values use non-IHS OEM rows.
            const isIHS = priorities.trim().toUpperCase() === "IHS";

            const queryParamsAddOEMToBudgetVolumes = unwrapSync(createBudgetQueryParams.getCloneOEMQuantitiesToNewBudgetVolumesQueryParams(idNewBudget, dateImported, fromDate, toDate, isIHS));
            const queryParamsAddOEMToBudgetQuantity = unwrapSync(createBudgetQueryParams.getCloneOEMQuantitiesToNewBudgetQtyQueryParams(idNewBudget, dateImported, fromDate, toDate, isIHS));
            // push the operations to the query params array.
            queryParamsArray.push(queryParamsAddOEMToBudgetVolumes);
            queryParamsArray.push(queryParamsAddOEMToBudgetQuantity);

            oemPeriod = { fromDate, toDate };
        };

        // clone budgetQty changes
        const queryParamsCloneBudgetQtyChangesFromOldToNew = unwrapSync(createBudgetQueryParams.getCloneBudgetQtyChangesFromOldToNewBudgetScenarioQueryParams(idNewBudget, idOldBudget));
        // budget applied changes
        const queryParamsApplyQtyChangesForBudgetPeriod = unwrapSync(createBudgetQueryParams.applyQtyChangesForBudgetPeriodForNewBudgetScenarioQueryParams(idNewBudget, budgetFromDate, budgetToDate));

        queryParamsArray.push(queryParamsCloneBudgetQtyChangesFromOldToNew);
        queryParamsArray.push(queryParamsApplyQtyChangesForBudgetPeriod);

        if (oemPeriod) {
            // OEM changes must be recorded before the OEM quantities are multiplied by them.
            queryParamsArray.push(unwrapSync(createBudgetQueryParams.applyBudgetQtyChangesForOEMPeriodForNewBudgetScenarioQueryParams(idNewBudget, oemPeriod.fromDate, oemPeriod.toDate)));
            queryParamsArray.push(unwrapSync(createBudgetQueryParams.updateBudgetQtyWithOEMAfterApplyingPonderationChangesQueryParams(idNewBudget, oemPeriod.fromDate, oemPeriod.toDate)));
            queryParamsArray.push(unwrapSync(createBudgetQueryParams.updateBudgetQtyWithOEMAfterApplyingCoefficientChangesQueryParams(idNewBudget, oemPeriod.fromDate, oemPeriod.toDate)));
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [addNewQtyForBudgetScenario]: ${err?.message ?? "Unknown error while getting the queryParams of operations."}`
            }
        };
    };

    // make sure every queryParams variable is defined and valid.
    if (!queryParamsArray.every(qp => isValidQueryParams(qp))) return fail("One or more generated query parameters are invalid, execution aborted");

    // If requested by a caller/test, return the query params so they can be grouped into a bigger batch.
    if (!execute) return {ok: true, data: queryParamsArray};

    if (typeof window === "undefined" || typeof window.api?.dbExecuteBatch !== "function") {
        return fail("window.api.dbExecuteBatch should be available.");
    }

    try{
        await unwrap(window.api.dbExecuteBatch(queryParamsArray));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [addNewQtyForBudgetScenario]: ${err?.message ?? "Unknown error while executing the queries."}`
            }
        }
    };

    return {ok: true};
};


/**
 *
 * Function to create a new budget scenario based on an old budget scenario and the selections of the user parameters.
 *
 * @param {String} nameNewBudget name of the new budget scenario to create.
 * @param {Object} OEM object that contains the info of the OEM section.
 * @param {Object} EDI object that contains the info of the EDI section.
 * @param {String | Date} newScenarioDate start date of the budget scenario.
 * @param {String | Date} toDateNewScenario end date of the budget scenario.
 * @param {String} budgetScenariosTableId ID of the budget scenarios table.
 * @param {Object} tablesStates current state of the tables.
 * @param {Number} IdStatusType status type ID of the budget scenario.
 * @param {Object} options object that contains parameters that configure the way the function behaves.
 *
 * @returns {Promise<{ok: true, data: {oldBudgetId: Number, newBudgetId: Number}}>Promise<{ok: boolean, error?: {message: string}}>}
 */
export async function createBudgetScenario(nameNewBudget, OEM, EDI, newScenarioDate, budgetScenariosTableId, tablesStates, IdStatusType = 1, options = {}){
    // helper function for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [createBudgetScenario]: ${msg ?? "Unknown error."}` } });

    // validate the input parameters
    if (!isNonEmptyString(nameNewBudget)) return fail("newBudgetName should be a non-empty string.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId should be a non-empty string.");
    if (!isNonEmptyString(newScenarioDate) && !isDate(newScenarioDate)) return fail("newScenarioDate should be a non-empty string or a Date object.");
    if (!isObject(tablesStates)) return fail("tablesStates should be an object.");
    if (!isObject(OEM)) return fail("OEM should be an object.");
    if (!isObject(EDI)) return fail("EDI should be an object.");
    if (!isNumeric(IdStatusType)) return fail("IdStatusType should be a number.");

    // guard the options parameter for safety
    options = isObject(options) ? options : {};

    // trim for safety
    const newBudgetName = nameNewBudget.trim();
    const budgetScenarioTableId = budgetScenariosTableId.trim();
    newScenarioDate = isDate(newScenarioDate) ? normalizeDateToMySQLString(newScenarioDate) : normalizeDateToMySQLString(new Date(newScenarioDate));

    // get the old budget id
    const idOldBudget = isNumeric(tablesStates.idBudget) ? tablesStates.idBudget : Number(tablesStates.idBudget);
    if (!Number.isInteger(idOldBudget)) return fail("The old budget id should be an integer.");

    // de-structure the data in this way
    let {
        showLoadDialogs = true
    } = options;

    // guard the param
    showLoadDialogs = isBoolean(showLoadDialogs) ? showLoadDialogs : true;

    // define an outer parameter for the query params to execute the creation of the new budget scenario.
    let queryParams, idNewBudget;
    try{
        // get the query params
        queryParams = unwrapSync(createBudgetQueryParams.getCreateBudgetScenarioQueryParams(newBudgetName, OEM, EDI, newScenarioDate, IdStatusType));
        if (!isValidQueryParams(queryParams)) return fail("Generated query parameters for creating the new budget scenario are not valid.");

        // show a commit dialog
        if (showLoadDialogs){
            // generate the title and the message
            const title = "Creating new budget scenario";
            const message = "You are about to create a new budget scenario with the name " + newBudgetName + ". Do you want to proceed?";
            // generate the details
            let details = "The configuration you've chosen for the new budget scenario is the following: \n";
            if (!isEmptyObject(OEM)) {
                details += `\t - The new budget scenario will be created with OEM data from ${OEM.fromDate} to ${OEM.toDate}.\n`;
            } else if (!isEmptyObject(EDI)) {
                details += `\t - The new budget scenario will be created with EDI data from ${EDI.fromDate} to ${EDI.toDate}.\n`;
            } else {
                details += `\t - The new budget scenario will be created with budget scenario data from ${newScenarioDate}.\n`;
            }
            details += `\t - The new budget scenario will apply since ${newScenarioDate}`;

            // ask the user.
            const confirmed = await unwrap(window.api.showCommitValidationDialog(message, details, title));
            if (!confirmed) return fail(`User cancelled the creation of the new budget scenario.`);
        };

        // commit the operation and get the return with info.
        // NOTE: we are using dbExecute with read=true and with an INSERT INTO query, in this case, rows contains the data from the insertion that we need:
        // rows = {
        //     fieldCount: 0,
        //     affectedRows: 1,
        //     insertId: 15,
        //     info: '',
        //     serverStatus: 2,
        //     warningStatus: 0
        // }

        const {rows} = await unwrap(window.api.dbExecute(queryParams, true));

        if (!rows || !rows.insertId) return fail("The query to create the new budget scenario did not return the new scenario id.");
        idNewBudget = rows.insertId;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [createBudgetScenario]: ${err?.message ?? "Unknown error while creating the query parameters."}`
            }
        };
    };

    // return the data with the creation of the scenario, old id an new id.
    return {ok: true, data: {idNewBudget, idOldBudget}};

};


/**
 * Function that ONCE THE Scenario is created, adds the budget quantities and prices and applies it's corresponding changes based on the user
 * selections in the different sections.
 *
 * Function checks for new missing parts
 * Function adds Budget quantities and changes and applies changes.
 * Function adds Budget prices and changes and applies changes.
 *
 * Commit flow:
 * - First batch groups every write that can happen before the price read-back:
 *   missing DeftaParts, BudgetQty/BudgetVolumes/BudgetQtyChanges/BudgetQtyChangesApp,
 *   OEM qty updates, base BudgetPrice rows, and cloned BudgetPriceChanges.
 * - Second batch runs after the first batch commits because it reads BudgetQty,
 *   BudgetPriceChanges, and ActualSalesPrice to generate BudgetPrice replacements
 *   and BudgetPriceChangesApp rows for EDI/OEM/budget-period price changes.
 *
 * @param {Number | String} idNewBudget id of the new budget scenario to create.
 * @param {Number | String} idOldBudget id of the old budget scenario to use as a base for the copy.
 * @param {Object} BudgetScenario object that contains the info of the budget scenario section.
 * @param {String | Date} BudgetScenario.fromDate fromDate of the budget scenario.
 * @param {String | Date} BudgetScenario.toDate toDate of the budget scenario.
 * @param {Object} Deliveries object that contains the info of the deliveries section.
 * @param {String | Date} [Deliveries.fromDate] fromDate of the deliveries selection. (optional param, depends on the creation).
 * @param {String | Date} [Deliveries.toDate] toDate of the deliveries selection. (optional param, depends on the creation).
 * @param {Object} EDI object that contains the info of the EDI section.
 * @param {String | Date} [EDI.fromDate] fromDate of the EDI selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.toDate] toDate of the EDI selection. (optional param, depends on the creation).
 * @param {String | Date} [EDI.dateAnalysis] date of the analysis of the EDI selection, that is the date that will be used to load the EDI quantities. (optional param, depends on the creation).
 * @param {Object} OEM object that contains the info of the OEM section.
 * @param {String | Date} [OEM.fromDate] fromDate of the OEM selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.toDate] toDate of the OEM selection. (optional param, depends on the creation).
 * @param {String | Date} [OEM.dateImported] date of the import of the OEM selection, that is the date that will be used to load the OEM quantities. (optional param, depends on the creation).
 *
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response object
 *
 */
export async function fillBudgetScenario(idNewBudget, idOldBudget, fromDateNewScenario, newBudgetScenarioName, BudgetScenario,  idStatusType = 1, Deliveries = {}, EDI = {}, OEM = {}){
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [fillBudgetScenario]: ${msg ?? "Unknown error."}` } });

    // validate parameters here
    if (!isNonEmptyString(idNewBudget) && !isNumeric(idNewBudget)) return fail("idNewBudget should be a non-empty string or a number.");
    if (!isNonEmptyString(idOldBudget) && !isNumeric(idOldBudget)) return fail("idOldBudget should be a non-empty string or a number.");
    if (!isNonEmptyString(fromDateNewScenario) && !isDate(fromDateNewScenario)) return fail("fromDateNewScenario should be a non-empty string or a Date object.");
    if (!isNonEmptyString(idStatusType) && !isNumeric(idStatusType)) return fail("idStatusType should be a non-empty string or a number.");
    if (!isNonEmptyString(newBudgetScenarioName)) return fail("newBudgetScenarioName should be a non-empty string.");

    if (!isObject(BudgetScenario)) return fail("BudgetScenario should be an object.");
    if (!isObject(Deliveries)) return fail("Deliveries should be an object.");
    if (!isObject(EDI)) return fail("EDI should be an object.");
    if (!isObject(OEM)) return fail("OEM should be an object.");

    // helper function to validate and normalize the date inputs. It accepts both Date objects and date strings.
    const normalizeRequiredDate = (value, label) => {
        // validate it is a non-empty string or a Date object.
        if (!isNonEmptyString(value) && !isDate(value)) {
            throw new Error(`${label} should be a non-empty string or a Date object.`);
        }
        // if it is a string, just convert it to a date.
        const date = isDate(value) ? value : new Date(value);
        // normalize the date to the standard MySQL string.
        return normalizeDateToMySQLString(date);
    };

    // guard parameters here
    try{
        // trim de las variables
        idNewBudget = isNumeric(idNewBudget) ? idNewBudget : Number(idNewBudget);
        idOldBudget = isNumeric(idOldBudget) ? idOldBudget : Number(idOldBudget);
        idStatusType = isNumeric(idStatusType) ? idStatusType : Number(idStatusType);
        newBudgetScenarioName = newBudgetScenarioName.trim();

        if (!isInteger(idNewBudget)) return fail("idNewBudget should be an integer.");
        if (!isInteger(idOldBudget)) return fail("idOldBudget should be an integer.");
        if (!isInteger(idStatusType)) return fail("idStatusType should be an integer.");

        // normalize the dates to the standard MySQL string format if they are Date objects, otherwise just validate they are non-empty strings.
        fromDateNewScenario = normalizeRequiredDate(fromDateNewScenario, "fromDateNewScenario");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [copyBudgetScenario]: ${err?.message ?? "Unknown error while validating parameters."}`
            }
        };
    };

    if (typeof window === "undefined" || typeof window.api?.dbExecuteBatch !== "function") {
        return fail("window.api.dbExecuteBatch should be available.");
    }

    // First stage: group everything that can run before the price read-back into one batch.
    const firstStageQueryParamsArray = [];

    // check and add new parts if missing.
    try{
        // create the query params for the check
        const queryParamsArrayCheck = await unwrap(checkAndInsertMissingPartsBeforeQuantityAndPriceImports(Deliveries, EDI));
        // validate the query params
        if (!Array.isArray(queryParamsArrayCheck) || !queryParamsArrayCheck.every(isValidQueryParams)) return fail(`Generated query params for missing parts are not valid.`);
        // Add the missing-part insertions to the first stage so quantity and price imports can join against DeftaParts in the same transaction.
        firstStageQueryParamsArray.push(...queryParamsArrayCheck);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [copyBudgetScenario]: ${err?.message ?? "while checking missing parts before copying budget scenario."}`
            }
        }
    }

    // add the budgetQty, budgetQtyChanges, budgetQtyChangesApp and apply those changes to the base qtys in the budgetQty.
    try{
        // Quantity data is added to the first stage because prices are generated from BudgetQty rows after the batch is committed.
        const queryParamsArrayBudgetQty = await unwrap(addNewQtyForBudgetScenario(idNewBudget, idOldBudget, BudgetScenario, Deliveries, EDI, OEM, { execute: false }));
        // validate the query params
        if (!Array.isArray(queryParamsArrayBudgetQty) || !queryParamsArrayBudgetQty.every(isValidQueryParams)) return fail(`Generated query params for budget quantities are not valid.`);
        // add them to the first stage batch.
        firstStageQueryParamsArray.push(...queryParamsArrayBudgetQty);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [copyBudgetScenario]: ${err?.message ?? "while adding budget quantities."}`
            }

        }
    }

    // add the base budgetPrice and budgetPriceChanges rows to the first stage batch.
    try{
        // Base price rows are grouped with missing parts and quantities; applied price rows are built after this batch commits.
        const queryParamsArrayBudgetPrice = await unwrap(addNewPriceBudgetScenario(idNewBudget, idOldBudget, BudgetScenario, Deliveries, EDI, OEM, { execute: false }));
        // validate the query params
        if (!Array.isArray(queryParamsArrayBudgetPrice) || !queryParamsArrayBudgetPrice.every(isValidQueryParams)) return fail(`Generated query params for budget prices are not valid.`);
        // add them to the first stage batch.
        firstStageQueryParamsArray.push(...queryParamsArrayBudgetPrice);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [copyBudgetScenario]: ${err?.message ?? "while adding budget prices."}`
            }
        };
    };

    // Execute the first stage in one batch, preserving the original idea of grouping as many write operations as possible.
    try{
        if (!firstStageQueryParamsArray.every(isValidQueryParams)) return fail(`Generated first-stage query params are not valid.`);
        if (firstStageQueryParamsArray.length > 0) await unwrap(window.api.dbExecuteBatch(firstStageQueryParamsArray));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [copyBudgetScenario]: ${err?.message ?? "while executing first-stage copy queries."}`
            }
        };
    };

    // Second stage: now that BudgetQty and BudgetPriceChanges are committed, build and execute the generated price/app rows in one batch.
    try{
        const appliedPriceQueryParamsArray = await unwrap(getAppliedPriceQueryParamsForBudgetScenario(idNewBudget, BudgetScenario, EDI, OEM));
        // validate the query params
        if (!Array.isArray(appliedPriceQueryParamsArray) || !appliedPriceQueryParamsArray.every(isValidQueryParams)) return fail(`Generated applied price query params are not valid.`);
        // execute the second stage batch.
        if (appliedPriceQueryParamsArray.length > 0) await unwrap(window.api.dbExecuteBatch(appliedPriceQueryParamsArray));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [copyBudgetScenario]: ${err?.message ?? "while executing applied price queries."}`
            }
        };
    };

    return { ok: true };
};


/**
 * Function calls a helper function to map the variables and check the structure of the data is coherent, dates, overlapping, correct types, etc...
 * Function creates the new budget scenario calling the 'createBudgetScenario' function defined in this module.
 * Function fills the tables with the configured data based on the user selections calling the 'fillBudgetScenario' function defined in this module.
 *
 * @param {String} nameNewBudget name of the new budget scenario to created.
 * @param {String | Number} idOldBudget of of the old budget scenario to use a base for the copy.
 * @param {String | Date} newBudgetScenarioDate date of the new budget scenario. (setted in the popup).
 * @param {String} newBudgetScenarioName name of the new budget scenario.
 * @param {Object} tablesStates object that contains the current state of the tables and the operation buffer.
 * @param {String} budgetScenariosTableId id of the budget scenarios table in the tablesStates.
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
 * @param {Object} options additional options for the copy operation.
 *
 * @returns {Promise<{ok: true}> || Promise <{ok: false, error?: {message: string}}>} standard response for async functions.
 */
export async function copyBudgetScenario(idOldBudget, newBudgetScenarioDate, newBudgetScenarioName, tablesStates, budgetScenariosTableId, BudgetScenario = {}, idStatusType = 1, Deliveries = {}, EDI = {}, OEM = {}, options = {}){
    // helper for the fail
    const functionName = "copyBudgetScenario";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    const showCleanupDialog = async (message, detail, title) => {
        if (globalThis.window?.api?.showErrorDialog) {
            try {
                await unwrap(window.api.showErrorDialog(message, detail, title));
            } catch (_) {}
        }
    };

    const deleteScenarioOnly = async (idBudget) => {
        if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return {deleted: false};
        const queryParams = unwrapSync(getDeleteBudgetScenarioQueryParams(idBudget));
        if (!isValidQueryParams(queryParams)) throw new Error("Generated query params for deleting the budget scenario are not valid.");
        await unwrap(window.api.dbExecute(queryParams));
        return {deleted: true};
    };

    const deleteScenarioAndDependencies = async (idBudget) => {
        const queryParamsArray = unwrapSync(getDeleteBudgetScenarioAndAllDependenciesQueryParams(idBudget));
        if (!Array.isArray(queryParamsArray) || !queryParamsArray.every(isValidQueryParams)) {
            throw new Error("Generated query params for deleting the new budget scenario and dependencies are not valid.");
        }
        if (queryParamsArray.length > 0) await unwrap(window.api.dbExecuteBatch(queryParamsArray));
        return {deleted: true};
    };

    try {
        if (!isNumeric(idOldBudget) && !isNonEmptyString(idOldBudget)) return fail("idOldBudget should be a non-empty string or number.");
        if (!isNonEmptyString(newBudgetScenarioName)) return fail("newBudgetScenarioName should be a non-empty string.");
        if (!isDate(newBudgetScenarioDate) && !isNonEmptyString(newBudgetScenarioDate)) return fail("newBudgetScenarioDate should be a date or non-empty string.");
        if (!isObject(tablesStates)) return fail("tablesStates should be an object.");
        if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId should be a non-empty string.");
        if (!isObject(BudgetScenario)) return fail("BudgetScenario should be an object.");
        if (!isObject(Deliveries)) return fail("Deliveries should be an object.");
        if (!isObject(EDI)) return fail("EDI should be an object.");
        if (!isObject(OEM)) return fail("OEM should be an object.");

        idOldBudget = isNumeric(idOldBudget) ? idOldBudget : Number(idOldBudget);
        idStatusType = isNumeric(idStatusType) ? idStatusType : Number(idStatusType);
        if (!Number.isInteger(idOldBudget)) return fail("idOldBudget should be an integer.");
        if (!Number.isInteger(idStatusType)) return fail("idStatusType should be an integer.");
    } catch (err) {
        return fail(err?.message ?? "Unknown error while validating parameters.");
    }

    // first we need to create the budget scenario
    let idNewBudget;
    let creationError;
    try{
        let {idNewBudget: returnedIdNewBudget, idOldBudget: returnedIdOldBudget} = await unwrap(createBudgetScenario(newBudgetScenarioName, OEM, EDI, newBudgetScenarioDate, budgetScenariosTableId, tablesStates, idStatusType, options));
        if (!isNumeric(returnedIdNewBudget) && !isNonEmptyString(returnedIdNewBudget)) return fail("New budget scenario id was not returned from createBudgetScenario.");

        returnedIdNewBudget = isNumeric(returnedIdNewBudget) ? returnedIdNewBudget : Number(returnedIdNewBudget);
        if (!Number.isInteger(returnedIdNewBudget)) return fail("Returned new budget scenario id should be an integer.");
        idNewBudget = returnedIdNewBudget;

        if (!isNumeric(returnedIdOldBudget) && !isNonEmptyString(returnedIdOldBudget)) throw new Error("Old budget scenario id was not returned from createBudgetScenario.");
        returnedIdOldBudget = isNumeric(returnedIdOldBudget) ? returnedIdOldBudget : Number(returnedIdOldBudget);
        if (!Number.isInteger(returnedIdOldBudget)) throw new Error("Returned old budget scenario id should be an integer.");

        if (idOldBudget !== returnedIdOldBudget) throw new Error(`Returned old budget scenario id (${returnedIdOldBudget}) does not match the provided idOldBudget (${idOldBudget}).`);

    }catch(err){
        creationError = err;
        try{
            await deleteScenarioOnly(idNewBudget);
        }catch(cleanupErr){
            await showCleanupDialog(
                "The budget scenario could not be created, and cleanup also failed.",
                `Contact the developer team with this information:\n\t-idNewBudget: ${idNewBudget ?? "unknown"}\n\nCreate error: ${creationError?.message ?? "Unknown create error."}\nCleanup error: ${cleanupErr?.message ?? "Unknown cleanup error."}`,
                "Error creating the new budget scenario"
            );
            return {
                ok: false,
                error: {
                    message: `Error in [${functionName}]: ${creationError?.message ?? "Unknown error while creating the new budget scenario."} Cleanup also failed: ${cleanupErr?.message ?? "Unknown cleanup error."}`
                }
            };
        }

        await showCleanupDialog(
            `Error creating the new budget scenario "${newBudgetScenarioName}".`,
            idNewBudget
                ? `The wrongly created scenario with id ${idNewBudget} has been deleted.\n\nError message: ${creationError?.message ?? "Unknown error while creating the new budget scenario."}`
                : `No new scenario id was returned.\n\nError message: ${creationError?.message ?? "Unknown error while creating the new budget scenario."}`,
            "Error creating the new budget scenario"
        );

        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${creationError?.message ?? "Unknown error while creating the new budget scenario."}`
            }
        };
    };

    // now we fill the budget scenario with the corresponding data and changes based on the user selections.
    try{
        await unwrap(fillBudgetScenario(idNewBudget, idOldBudget, newBudgetScenarioDate, newBudgetScenarioName, BudgetScenario, idStatusType, Deliveries, EDI, OEM));
    }catch(err){
        let cleanupError;
        try{
            await deleteScenarioAndDependencies(idNewBudget);
        }catch(cleanupErr){
            cleanupError = cleanupErr;
            await showCleanupDialog(
                `The new budget scenario with id ${idNewBudget} was partially filled, and cleanup failed.`,
                `Contact the developer team with this information:\n\t-idNewBudget: ${idNewBudget}\n\nFill error: ${err?.message ?? "Unknown fill error."}\nCleanup error: ${cleanupErr?.message ?? "Unknown cleanup error."}`,
                "Critical error after creating the new budget scenario"
            );
            return {
                ok: false,
                error: {
                    message: `Error in [${functionName}]: fill failed (${err?.message ?? "Unknown fill error."}) and cleanup failed (${cleanupErr?.message ?? "Unknown cleanup error."}).`
                }
            };
        }

        await showCleanupDialog(
            `Error filling the new budget scenario with id ${idNewBudget}.`,
            `Deleted the new generated scenario and its dependencies to avoid leaving the system in an inconsistent state.\n\nError message: ${err?.message ?? "Unknown error while filling the new budget scenario."}`,
            "Error filling the new budget scenario"
        );

        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while filling the new budget scenario."}${cleanupError ? ` Cleanup error: ${cleanupError.message}` : ""}`
            }
        };
    }

    // return the newBudget and the idOldBudget in case the caller needs it for something else.
    return {ok: true, data: {idNewBudget, idOldBudget}};

};

/**
 * Function that contains the data of the rest of the operations to delete a budget scenario.
 *
 * Function checks the budgetId from the tablesStates.
 * Function checks that tablesStates contains the table with the budgetScenario
 * Function gets the name
 * Function shows dialog
 * Function gets array of queryParams
 * Function executes the query as a batch to keep integraty of operation
 *
 * @param { String } budgetScenariosTableId the id of the budget scenario to delete, that is obtained from the tablesStates of the page.
 * @param { Object } tablesStates object that contains the info of the tables and state variables of the page that is running.
 * @param { Numeric | String } tablesStates.idBudget the id of the budget scenario loaded at that time.
 *
 * @returns {{ok: true, data: {deleted: Boolean}} | {ok: false, error: {message: String}}} standard response object.
 */
export async function deleteBudgetScenario(budgetScenariosTableId, tablesStates){
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [deleteBudgetScenario]: ${msg ?? "Unknown error."}` } });

    // check the args
    if (!isObject(tablesStates)) return fail("tablesStates should be an object.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op should be an array.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId should be a non-empty string.");
    // trim for safety
    budgetScenariosTableId = budgetScenariosTableId.trim();

    // checkt hat it has idBudget
    let idBudget = tablesStates.idBudget;
    // validate it
    if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget should be a non-empty string or a number.");
    idBudget = isNumeric(idBudget)? idBudget : Number(idBudget);
    if (!Number.isInteger(idBudget)) return fail("idBudget should be an integer.");

    // check if there is a budgetScenariosTableId in tablesStates
    const table = tablesStates[budgetScenariosTableId];
    if (!isArqueroTable(table)) return fail(`No valid table found in tablesStates with id ${budgetScenariosTableId}.`);

    // try to filter the table with the idBudget.
    const filterColName = ["IdBudget"];
    const targetColName = ["Name"];
    const usefulCols = [...filterColName, ...targetColName];
    if (!hasColumns(table, usefulCols)) return fail(`Table with id ${budgetScenariosTableId} does not have the required columns ${usefulCols.join(", ")} for filtering.`);

    // Read the row through the table objects to keep this action independent
    // from page-scoped Arquero globals.
    const scenarioRow = table
        .objects()
        .find(row => Number(row.IdBudget) === idBudget);
    if (!scenarioRow) return fail(`No rows found in table with id ${budgetScenariosTableId} for IdBudget = ${idBudget}.`);

    // get the name of the scenario for the dialog (id + Name)
    const scenarioName = `${idBudget} - ${scenarioRow.Name}`;

    if (typeof window === "undefined" || typeof window.api?.showCommitValidationDialog !== "function") {
        return fail("window.api.showCommitValidationDialog should be available.");
    }
    if (typeof window.api.dbExecuteBatch !== "function") {
        return fail("window.api.dbExecuteBatch should be available.");
    }

    // make a dialog to secure
    try{
        // define the messages for the dialog
        const title = "Delete Scenario";
        const message = `Are you sure you want to delete the budget scenario "${scenarioName}"? This action cannot be undone.`;
        const detail = `Once the deletion is made, you won't be able to load this scenario again.`;
        // dialog to perform the operation or not
        const confirmed = await unwrap(window.api.showCommitValidationDialog(message, detail, title));
        if (!confirmed) return {ok: true, data: {deleted: false}};
    }catch(err){
        return {
            ok: false,
            error:{
                message: `Error in [deleteBudgetScenario]: ${err?.message ?? "Unknown error while confirming deletion."}`
            }
        };
    };

    // define que queryParamsArray
    let queryParamsArray;
    // get the query params array and execute the deletion queries in batch.
    try{
        queryParamsArray = unwrapSync(deleteBudgetQueryParams.getDeleteBudgetScenarioAndAllDependenciesQueryParams(idBudget));
        if (!Array.isArray(queryParamsArray) || !queryParamsArray.every(qp => isValidQueryParams(qp))) {
            return fail("getDeleteBudgetScenarioAndAllDependenciesQueryParams returned invalid deletion query parameters.");
        }
        await unwrap(window.api.dbExecuteBatch(queryParamsArray));  // we execute it in batch because there are multiple queries that need to be executed in a specific order, and we want to make sure they are executed as a single unit for better performance and consistency.
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [deleteBudgetScenario]: ${err?.message ?? "Unknown error while executing deletion queries."}`
            }
        };
    };



    return { ok: true, data: {deleted: true} };
};

/**
 * 
 * Function to apply a new logged quantity change on a budget scenario for a specific deftapart and for a specific period.
 * 
 * Function gets the id of the budgetQtyChanges with the specific type and idDeftaPart and time application.
 * Function applies the changes to the budget scenario for the given period (inserts them to budgetQtyChangesApp).
 * Function applies the changes of the budgetQtyChanges to the budgetQty of the budget scenario for the given period (updates budgetQty with the changes). 
 * 
 * This function gets the queries for a process that is triggered when a user logs a new quantity change in the popup. 
 * The group of operations has to be in the same batch, so we will return the queryParamsArray instead of executing them here.
 * 
 * Whole batch of queryParams will be executed in the caller function.
 * 
 * @param {String | Number} idDeftaPart id of the deftapart for which the quantity change has to be applied on the budget scenario. 
 * @param {String | Number} idBudgetScenario id of the budget scenario where the quantity change has to be applied.
 * @param {String | Number} idQtyChangesType id of the quantity change type that is being applied, for example, if it is a change from deliveries, EDI, OEM, or other types of changes.
 * @param {String | Date} fromDate from date of the period where we want to apply the quantity change on the budget scenario.
 * @param {String | Date} toDate to date of the period where we want to apply the quantity change on the budget scenario.
 * 
 * @returns {Promise<{ ok: true, data: {sql: String, params: any[]}}>, Promise<{ok: false, error: { message: string }}>} returns a promise that resolves to an object with the query params array.
 */
export async function applyNewQtyChangesOnBudgetScenarioQueryParams(idDeftaPart, idBudgetScenario, idQtyChangesType, fromDate, toDate){
    // helper for the fail
    const functionName = "applyNewQtyChangesOnBudgetScenarioQueryParams";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the parameters
    if (!isNumeric(idDeftaPart) && !isNonEmptyString(idDeftaPart)) return fail("idDeftaPart should be a non-empty string or a number.");
    if (!isNumeric(idBudgetScenario) && !isNonEmptyString(idBudgetScenario)) return fail("idBudgetScenario should be a non-empty string or a number.");
    if (!isNumeric(idQtyChangesType) && !isNonEmptyString(idQtyChangesType)) return fail("idQtyChangesType should be a non-empty string or a number.");

    try{
        // guard the parameters
        idDeftaPart = isNumeric(idDeftaPart) ? idDeftaPart : Number(idDeftaPart);
        idBudgetScenario = isNumeric(idBudgetScenario) ? idBudgetScenario : Number(idBudgetScenario);
        idQtyChangesType = isNumeric(idQtyChangesType) ? idQtyChangesType : Number(idQtyChangesType);
        
        if (!Number.isInteger(idDeftaPart)) return fail("idDeftaPart should be an integer.");
        if (!Number.isInteger(idBudgetScenario)) return fail("idBudgetScenario should be an integer.");
        if (!Number.isInteger(idQtyChangesType)) return fail("idQtyChangesType should be an integer.");

        fromDate = normalizeAnyDateToMySQLString(fromDate, "fromDate");
        toDate = normalizeAnyDateToMySQLString(toDate, "toDate");
        if (fromDate > toDate) return fail("fromDate should be less than or equal to toDate.");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while applying quantity changes on budget scenario."}`
            }
        };
    };

    
    // get the BudgetQtyChanges with specific type, idDeftaParts and Idbudget.
    let idBudgetQtyChanges;

    try{
        const queryParams = unwrapSync(getIdBudgetQtyChangesForSpecificConditionsQueryParams(idBudgetScenario, idDeftaPart, idQtyChangesType, fromDate, toDate));
        if (!isValidQueryParams(queryParams)) return fail("Generated query parameters for getting budget quantity changes are not valid.");
        const {rows} = await unwrap(window.api.dbExecute(queryParams, true));
        if (!rows || rows.length === 0) return {ok: true, data: {applied: false, reason: "No budget quantity changes found for the given parameters."}};
        idBudgetQtyChanges = rows[0].IdBudgetQtyChanges;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while getting budget quantity changes."}`
            }
        };
    };

    // apply the budget change
    const queryParamsArray = []
    
    
    try{
        let queryParamsArrayApplyChanges = [];
        const dates = unwrapSync(fillTimeGapsFirstOfMonth(fromDate, toDate));

        for (const date of dates) {
            const queryParamsApplyChanges = unwrapSync(applyQtyChangeToBudgetQueryParams(date, idBudgetQtyChanges));
            if (!isValidQueryParams(queryParamsApplyChanges)) return fail("Generated query parameters for applying quantity changes are not valid.");
            queryParamsArrayApplyChanges.push(queryParamsApplyChanges);
        }
        
        queryParamsArray.push(...queryParamsArrayApplyChanges);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while applying quantity changes on budget scenario."}`
            }
        }; 
    }; 

    
    // apply the generated changes
    let queryParamsUpdatedChangesOnBudgetQty; 
    try{
        queryParamsUpdatedChangesOnBudgetQty = unwrapSync(applyQtySettingsOnBudgetQueryParams(idBudgetQtyChanges, idBudgetScenario, fromDate, toDate));
        if (!isValidQueryParams(queryParamsUpdatedChangesOnBudgetQty)) return fail("Generated query parameters for updating BudgetQty are not valid.");
        queryParamsArray.push(queryParamsUpdatedChangesOnBudgetQty);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while applying quantity changes on budget scenario."}`
            }
        }; 
    };
    
    if (!queryParamsArray.every(isValidQueryParams)) return fail("One or more generated query parameters are invalid.");

    if (typeof window === "undefined" || typeof window.api?.dbExecuteBatch !== "function") {
        return fail("window.api.dbExecuteBatch should be available.");
    }

    try{
        await unwrap(window.api.dbExecuteBatch(queryParamsArray));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while executing quantity change queries."}`
            }
        };
    };

    


    return {ok: true, data: {applied: true, idBudgetQtyChanges, queryCount: queryParamsArray.length}}; 
}


/**
 * Function that removes a budgetQtyChange from a scenario. 
 * Function first uapplies the change to remove the effect of the quantity change on budgetQty.
 * Function removes the registries of the budget quantity change in the budgetQtyChangesApp table for the given period.
 * Function deletes the budget quantity change from the budgetQtyChanges table.
 * 
 * This function is triggered when a user deletes a quantity change from the popup. 
 * 
 * The args are just a reading of the row the budgetQtyChanges we want to delete + the id of the budget scenario.
 * 
 * @param {String | Number} idBudgetScenario id of the budget scenario where the quantity change has to be removed.
 * @param {String | Number} idBudgetQtyChanges id of the budget quantity change that has to be removed from the budget scenario.
 * @param {String | Date} fromDate from date of the period where we want to remove the quantity change on the budget scenario.
 * @param {String | Date} toDate to date of the period where we want to remove the quantity change on the budget scenario.
 * @param {String | Number} value value to be unapplied in this case.
 * 
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error?: {message: string}}>} standard response for async function with no data return.
 */
export async function unApplyRemoveFromAppTableAndDeleteQtyChangesOnBudgetScenario(idBudgetScenario, idBudgetQtyChanges, fromDate, toDate, value){
    // helper for the fail
    const functionName = "unApplyRemoveFromAppTableAndDeleteQtyChangesOnBudgetScenario";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the parameters
    if (!isNumeric(idBudgetScenario) && !isNonEmptyString(idBudgetScenario)) return fail("idBudgetScenario should be a non-empty string or a number.");
    if (!isDate(fromDate) && !isNonEmptyString(fromDate)) return fail("fromDate should be a non-empty string or a Date object.");
    if (!isDate(toDate) && !isNonEmptyString(toDate)) return fail("toDate should be a non-empty string or a Date object.");
    if (!isNumeric(value) && !isNonEmptyString(value)) return fail("value should be a non-empty string or a number.");
    if (!isNumeric(idBudgetQtyChanges) && !isNonEmptyString(idBudgetQtyChanges)) return fail("idBudgetQtyChanges should be a non-empty string or a number.");

    // guard parameters
    try{
        idBudgetScenario = isNumeric(idBudgetScenario) ? idBudgetScenario : Number(idBudgetScenario);
        idBudgetQtyChanges = isNumeric(idBudgetQtyChanges) ? idBudgetQtyChanges : Number(idBudgetQtyChanges);
        value = isNumeric(value) ? value : Number(value);
        
        if (!Number.isInteger(idBudgetScenario)) return fail("idBudgetScenario should be an integer.");
        if (!Number.isInteger(idBudgetQtyChanges)) return fail("idBudgetQtyChanges should be an integer.");

        fromDate = normalizeAnyDateToMySQLString(fromDate, "fromDate");
        toDate = normalizeAnyDateToMySQLString(toDate, "toDate");
        
        // fast check just in case
        if (fromDate > toDate) return fail("fromDate should be less than or equal to toDate.");

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while validating parameters."}`
            }
        };
    };
    
    // get the query params to unapply the qty
    let queryParamsArray = [];
    let queryParamsUnApplyChanges = [];
    
    try{
        const queryParamsUnApply = unwrapSync(unapplyQtySettingsOnBudgetQtyPassingCoefficientQueryParams(idBudgetQtyChanges, idBudgetScenario, value, fromDate, toDate));
        if (!isValidQueryParams(queryParamsUnApply)) return fail("Generated query parameters for unapplying quantity changes are not valid.");

        const queryParamsDeleteFromBudgetQtyChangesApp = unwrapSync(removeQtySettingsAppliedOnBudgetQueryParams(idBudgetQtyChanges, fromDate, toDate));
        if (!isValidQueryParams(queryParamsDeleteFromBudgetQtyChangesApp)) return fail("Generated query parameters for removing applied quantity changes are not valid.");

        const queryParamsDeleteBudgetQtyChanges = unwrapSync(removeQtyChangeByIdBudgetQtyChangesQueryParams(idBudgetQtyChanges));
        if (!isValidQueryParams(queryParamsDeleteBudgetQtyChanges)) return fail("Generated query parameters for removing quantity changes by idBudgetQtyChanges are not valid.");

        queryParamsArray.push(queryParamsUnApply, queryParamsDeleteFromBudgetQtyChangesApp, queryParamsDeleteBudgetQtyChanges);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating queries to remove/unapply quantity changes on budget scenario."}`
            }
        }; 
    };

    // execute the batch
    try{
        await unwrap(window.api.dbExecuteBatch(queryParamsArray)); 
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while executing queries to remove/unapply quantity changes on budget scenario."}`
            }
        };
    };

    return {ok: true}; 
};


/**
 * 
 * Function to apply a new logged quantity change on a budget scenario for a specific deftapart and for a specific period.
 * 
 * Function gets the id of the budgetQtyChanges with the specific type and idDeftaPart and time application.
 * Function applies the changes to the budget scenario for the given period (inserts them to budgetQtyChangesApp).
 * Function applies the changes of the budgetQtyChanges to the budgetQty of the budget scenario for the given period (updates budgetQty with the changes). 
 * 
 * This function gets the queries for a process that is triggered when a user logs a new quantity change in the popup. 
 * The group of operations has to be in the same batch, so we will return the queryParamsArray instead of executing them here.
 * 
 * Whole batch of queryParams will be executed in the caller function.
 * 
 * @param {String | Number} idDeftaPart id of the deftapart for which the quantity change has to be applied on the budget scenario. 
 * @param {String | Number} idBudgetScenario id of the budget scenario where the quantity change has to be applied.
 * @param {String | Number} idQtyChangesType id of the quantity change type that is being applied, for example, if it is a change from deliveries, EDI, OEM, or other types of changes.
 * @param {String | Date} fromDate from date of the period where we want to apply the quantity change on the budget scenario.
 * @param {String | Date} toDate to date of the period where we want to apply the quantity change on the budget scenario.
 * 
 * @returns {Promise<{ ok: true, data: {sql: String, params: any[]}}>, Promise<{ok: false, error: { message: string }}>} returns a promise that resolves to an object with the query params array.
 */
export async function applyNewPriceChangesOnBudgetScenarioQueryParams(idDeftaPart, idBudgetScenario, idPriceChangesType, amount, fromDate, toDate){
    // helper for the fail
    const functionName = "applyNewPriceChangesOnBudgetScenarioQueryParams";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the parameters
    if (!isNumeric(idDeftaPart) && !isNonEmptyString(idDeftaPart)) return fail("idDeftaPart should be a non-empty string or a number.");
    if (!isNumeric(idBudgetScenario) && !isNonEmptyString(idBudgetScenario)) return fail("idBudgetScenario should be a non-empty string or a number.");
    if (!isNumeric(idPriceChangesType) && !isNonEmptyString(idPriceChangesType)) return fail("idPriceChangesType should be a non-empty string or a number.");
    if (!isNumeric(amount) && !isNonEmptyString(amount)) return fail("Amount should be a non-empty string or a number.");

    try{
        // guard the parameters
        idDeftaPart = isNumeric(idDeftaPart) ? idDeftaPart : Number(idDeftaPart);
        idBudgetScenario = isNumeric(idBudgetScenario) ? idBudgetScenario : Number(idBudgetScenario);
        idPriceChangesType = isNumeric(idPriceChangesType) ? idPriceChangesType : Number(idPriceChangesType);
        amount = isNumeric(amount) ? amount : Number(amount);
        
        if (!Number.isInteger(idDeftaPart)) return fail("idDeftaPart should be an integer.");
        if (!Number.isInteger(idBudgetScenario)) return fail("idBudgetScenario should be an integer.");
        if (!Number.isInteger(idPriceChangesType)) return fail("idPriceChangesType should be an integer.");
        if (!Number.isFinite(amount)) return fail("Amount should be a finite number.");

        fromDate = normalizeAnyDateToMySQLString(fromDate, "fromDate");
        toDate = normalizeAnyDateToMySQLString(toDate, "toDate");
        if (fromDate > toDate) return fail("fromDate should be less than or equal to toDate.");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while applying quantity changes on budget scenario."}`
            }
        };
    };

    
    // get the BudgetQtyChanges with specific type, idDeftaParts and Idbudget.
    let idBudgetPriceChanges;

    try{
        const queryParams = unwrapSync(getIdBudgetPriceChangesForSpecificConditionsQueryParams(idBudgetScenario, idDeftaPart, idPriceChangesType, fromDate, toDate));
        if (!isValidQueryParams(queryParams)) return fail("Generated query parameters for getting budget price changes are not valid.");
        const {rows} = await unwrap(window.api.dbExecute(queryParams, true));
        if (!rows || rows.length === 0) return {ok: true, data: {applied: false, reason: "No budget price changes found for the given parameters."}};
        idBudgetPriceChanges = rows[0].IdBudgetPriceChanges;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while getting budget price changes."}`
            }
        };
    };

    // apply the budget change
    const queryParamsArray = []
    try{
        let queryParamsArrayApplyChanges = [];
        const dates = unwrapSync(fillTimeGapsFirstOfMonth(fromDate, toDate));

        for (const date of dates) {
            const queryParamsApplyChanges = unwrapSync(applyPriceChangeToBudgetQueryParams(date, idBudgetPriceChanges));
            if (!isValidQueryParams(queryParamsApplyChanges)) return fail("Generated query parameters for applying price changes are not valid.");
            queryParamsArrayApplyChanges.push(queryParamsApplyChanges);
        }
        
        queryParamsArray.push(...queryParamsArrayApplyChanges);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while applying quantity changes on budget scenario."}`
            }
        }; 
    }; 

    
    // apply the generated changes
    let queryParamsUpdatedChangesOnBudgetQty; 
    try{
        queryParamsUpdatedChangesOnBudgetQty = unwrapSync(applyPriceSettingsOnBudgetQueryParams(idBudgetPriceChanges, idBudgetScenario, fromDate, toDate));
        if (!isValidQueryParams(queryParamsUpdatedChangesOnBudgetQty)) return fail("Generated query parameters for updating BudgetQty are not valid.");
        queryParamsArray.push(queryParamsUpdatedChangesOnBudgetQty);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while applying quantity changes on budget scenario."}`
            }
        }; 
    };
    
    if (!queryParamsArray.every(isValidQueryParams)) return fail("One or more generated query parameters are invalid.");

    if (typeof window === "undefined" || typeof window.api?.dbExecuteBatch !== "function") {
        return fail("window.api.dbExecuteBatch should be available.");
    }

    try{
        await unwrap(window.api.dbExecuteBatch(queryParamsArray));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while executing quantity change queries."}`
            }
        };
    };

    return {ok: true, data: {applied: true, idBudgetQtyChanges: idBudgetPriceChanges, queryCount: queryParamsArray.length}}; 
}; 


/**
 * Function that removes a budgetPriceChange from a scenario. 
 * Function first unapplies the change to remove the effect of the price change on budgetPrice.
 * Function removes the registries of the budget price change in the budgetPriceChangesApp table for the given period.
 * Function deletes the budget price change from the budgetPriceChanges table.
 * 
 * This function is triggered when a user deletes a price change from the popup. 
 * 
 * The args are just a reading of the row the budgetPriceChanges we want to delete + the id of the budget scenario.
 * 
 * @param {String | Number} idBudgetScenario id of the budget scenario where the price change has to be removed.
 * @param {String | Number} idBudgetPriceChanges id of the budget price change that has to be removed from the budget scenario.
 * @param {String | Date} fromDate from date of the period where we want to remove the price change on the budget scenario.
 * @param {String | Date} toDate to date of the period where we want to remove the price change on the budget scenario.
 * @param {String | Number} amount value to be unapplied in this case.
 * 
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error?: {message: string}}>} standard response for async function with no data return.
 */
export async function unApplyRemoveFromAppTableAndDeletePriceChangesOnBudgetScenario(idBudgetScenario, idBudgetPriceChanges, fromDate, toDate, amount){
    // helper for the fail
    const functionName = "unApplyRemoveFromAppTableAndDeletePriceChangesOnBudgetScenario";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the parameters
    if (!isNumeric(idBudgetScenario) && !isNonEmptyString(idBudgetScenario)) return fail("idBudgetScenario should be a non-empty string or a number.");
    if (!isDate(fromDate) && !isNonEmptyString(fromDate)) return fail("fromDate should be a non-empty string or a Date object.");
    if (!isDate(toDate) && !isNonEmptyString(toDate)) return fail("toDate should be a non-empty string or a Date object.");
    if (!isNumeric(amount) && !isNonEmptyString(amount)) return fail("amount should be a non-empty string or a number.");
    if (!isNumeric(idBudgetPriceChanges) && !isNonEmptyString(idBudgetPriceChanges)) return fail("idBudgetPriceChanges should be a non-empty string or a number.");

    // guard parameters
    try{
        idBudgetScenario = isNumeric(idBudgetScenario) ? idBudgetScenario : Number(idBudgetScenario);
        idBudgetPriceChanges = isNumeric(idBudgetPriceChanges) ? idBudgetPriceChanges : Number(idBudgetPriceChanges);
        amount = isNumeric(amount) ? amount : Number(amount);
        
        if (!Number.isInteger(idBudgetScenario)) return fail("idBudgetScenario should be an integer.");
        if (!Number.isInteger(idBudgetPriceChanges)) return fail("idBudgetPriceChanges should be an integer.");

        fromDate = normalizeAnyDateToMySQLString(fromDate, "fromDate");
        toDate = normalizeAnyDateToMySQLString(toDate, "toDate");
        
        // fast check just in case
        if (fromDate > toDate) return fail("fromDate should be less than or equal to toDate.");

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while validating parameters."}`
            }
        };
    };
    
    // get the query params to unapply the qty
    let queryParamsArray = [];
    let queryParamsUnApplyChanges = [];
    
    
    try{
        const queryParamsUnApply = unwrapSync(unapplyPriceSettingsOnBudgetQueryPassingAmountQueryParams(idBudgetPriceChanges, idBudgetScenario, amount, fromDate, toDate));
        if (!isValidQueryParams(queryParamsUnApply)) return fail("Generated query parameters for unapplying price changes are not valid.");

        const queryParamsDeleteFromBudgetPriceChangesApp = unwrapSync(removePriceSettingsAppliedOnBudgetQueryParams(idBudgetPriceChanges, fromDate, toDate));
        if (!isValidQueryParams(queryParamsDeleteFromBudgetPriceChangesApp)) return fail("Generated query parameters for removing applied price changes are not valid.");

        const queryParamsDeleteBudgetPriceChanges = unwrapSync(removePriceChangeByIdBudgetPriceChangesQueryParams(idBudgetPriceChanges));
        if (!isValidQueryParams(queryParamsDeleteBudgetPriceChanges)) return fail("Generated query parameters for removing price changes by idBudgetPriceChanges are not valid.");

        queryParamsArray.push(queryParamsUnApply, queryParamsDeleteFromBudgetPriceChangesApp, queryParamsDeleteBudgetPriceChanges);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating queries to remove/unapply price changes on budget scenario."}`
            }
        }; 
    };

    // execute the batch
    try{
        await unwrap(window.api.dbExecuteBatch(queryParamsArray)); 
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while executing queries to remove/unapply price changes on budget scenario."}`
            }
        };
    };

    return {ok: true}; 
};





/**
 * Function that inserts or replaces a quantity on the dtBudgetQty table for a specific budget scenario, deftapart and date.
 * 
 * Function checks if there are qty registers based on this
 * Function generates the query params to insert or replace the qty on the dtBudgetQty table for the specific date, budget scenario and deftapart.
 * Function returns all the operations together so that the caller can add them to the tablesStates.op and updateTableOnTablesStates.
 * 
 * Function returns the operations to keep the atomicity of the operation. This is the idea behind.
 * Because if we execute them here, maybe the price insertions on other side don't work and we end up with a half-baked operation on the budget scenario,
 * that is really bad for the integrity of the data.
 * 
 * @param {String} groupId id of the group of operations that will be generated.
 * @param {String} dtBudgetQtyTableId id of the dtBudgetQty table in the tablesStates where we want to insert or replace the quantity.
 * @param {Object} tablesStates object that contains the state of the tables in the page and the operation buffer is also inside.
 * @param {Number | String} idBudget id of the budget scenario where we want to insert or replace the quantity.
 * @param {Number | String} idDeftaPart id of the part for which we want to insert or replace the quantity on the budget scenario.
 * @param {String | Date} fromDate date from which we want to apply this quantity on the budget scenario.
 * @param {String | Date} toDate date until which we want to apply this quantity on the budget scenario.
 * @param {Number | String} qty quantity that we want to insert or replace on the budget scenario for the given period.
 * @param {Number | String} idQtySourceType type of source for the quantity that we want to insert (manual = 2 ; default).
 * 
 * @returns {{ok: true, data: {operations: Object[]}} | {ok: false, error: {message: String}}} standard response object with the operations to insert or replace the quantity on the budget scenario.
 */
export function insertOrReplaceQtyOnDtBudgetQty(groupId, dtBudgetQtyTableId, tablesStates, idBudget, idDeftaPart, fromDate, toDate, qty, idQtySourceType = 2){
    // helper for the fail
    const functionName = "insertOrReplaceQtyOnDtBudgetQty";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the parameters
    if (!isNonEmptyString(dtBudgetQtyTableId)) return fail("dtBudgetQtyTableId should be a non-empty string.");
    if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget should be a non-empty string or a number.");
    if (!isNumeric(idDeftaPart) && !isNonEmptyString(idDeftaPart)) return fail("idDeftaPart should be a non-empty string or a number.");
    if (!isDate(fromDate) && !isNonEmptyString(fromDate)) return fail("Date should be a non-empty string or a Date object.");
    if (!isDate(toDate) && !isNonEmptyString(toDate)) return fail("toDate should be a non-empty string or a Date object.");
    if (!isNumeric(qty) && !isNonEmptyString(qty)) return fail("Qty should be a non-empty string or a number.");
    if (!isNonEmptyString(groupId)) return fail("groupId should be a non-empty string.");

    // get the arqueroe table.
    const dtBudgetQtyTable = tablesStates[dtBudgetQtyTableId];
    if (!isArqueroTable(dtBudgetQtyTable)) return fail("dtBudgetQtyTable should be an Arquero table.");
    
    // guard parameters
    try{
        fromDate = normalizeAnyDateToMySQLString(fromDate, "Date");
        toDate = normalizeAnyDateToMySQLString(toDate, "toDate");
        idBudget = isNumeric(idBudget) ? idBudget : Number(idBudget);
        idDeftaPart = isNumeric(idDeftaPart) ? idDeftaPart : Number(idDeftaPart);
        qty = isNumeric(qty) ? qty : Number(qty);

        if (!Number.isInteger(idBudget)) return fail("idBudget should be an integer.");
        if (!Number.isInteger(idDeftaPart)) return fail("idDeftaPart should be an integer.");
        if (!Number.isInteger(qty)) return fail("qty should be an integer.");

        groupId = groupId.trim();

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while validating parameters."}`
            }
        };
    }; 
    
    // generate the date gap between the fromDate and toDate of the scenario
    let allDateRange; 
    try{
        allDateRange = unwrapSync(fillTimeGapsFirstOfMonth(fromDate, toDate));
        if (!Array.isArray(allDateRange) || !allDateRange.every(isNonEmptyString)) return fail("Generated date range is not valid.");
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating date range for the scenario."}`
            }
        };
    }; 

    // define the array that will gather all the operations
    let allOperations = []; 

    // if there is already a row 
    for (const date of allDateRange){
        // generate the queryParams cause it uses REPLACE INTO and it is the same either if it is a new row or a modification.
        // get the query params array for the modification
        let queryParamsArray;
        try{
            const queryParams = unwrapSync(replaceInsertQtyForPartScenarioQueryParams(idBudget, idDeftaPart, qty, date, idQtySourceType));
            if (!isValidQueryParams(queryParams)) return fail("Generated query parameters for replacing quantity for part on scenario are not valid.");
            queryParamsArray = [queryParams];
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating query parameters for inserting quantity on budget scenario."}`
                }
            };
        };
      
        // check if there is a existing row for that date.
        const existingRow = dtBudgetQtyTable.objects().find(row => {
            let rowDate = row?.Date;
            try {
                rowDate = normalizeAnyDateToMySQLString(rowDate, "Date");
            } catch (_) {}
            const rowHasIdBudget = isObject(row) && Object.prototype.hasOwnProperty.call(row, "IdBudget");
            const sameBudget = rowHasIdBudget ? Number(row.IdBudget) === idBudget : true;
            return sameBudget && Number(row?.IdDeftaParts) === idDeftaPart && rowDate === date;
        });
        // if there is an existing row, we need to update it with the new qty, otherwise we will insert a new row
        if (existingRow){
            // get the values in here.
            const colKey = "Qty"; 
            const newValue = qty;
            const oldValue = existingRow[colKey];
            const rowKey = existingRow["_id"];
            let opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail(`Could not get a valid operation id from tablesStates.`);

            // generate the operation.
            let op;
            try{
                op = makeSetCellValueOpForComposedTable(groupId, opId, dtBudgetQtyTableId, rowKey, colKey, oldValue, newValue, existingRow, queryParamsArray);
                if (op) {
                    if (!isObject(op) || Object.keys(op).length === 0) return fail(`Generated operation for inserting quantity on budget scenario is not valid.`);
                    allOperations.push(op);
                }
                continue;
            }
            catch(err){
                return {
                    ok: false,
                    error: {
                        message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating operation for updating quantity on budget scenario."}`
                    }
                };
            };
        }; 

        // if there is no existing row, we will insert a new row with the qty for that date.
        let op; 

        // get the operation id
        let opId = tablesStates.getOpCounter();
        if (!isNumeric(opId)) return fail(`Could not get a valid operation id from tablesStates.`);

        // generate the row to insert with the new date.
        let keyValuesNewRow = {
            IdBudget: idBudget,
            IdDeftaParts: idDeftaPart,
            Date: date, 
            Qty: qty,
            IdQtySourceType: idQtySourceType
        }; 

        try{
            op = makeInsertRowOpForComposedTable(groupId, opId, dtBudgetQtyTableId, keyValuesNewRow, queryParamsArray);
            if (!isObject(op) || Object.keys(op).length === 0) return fail(`Generated operation for inserting quantity on budget scenario is not valid.`);
            allOperations.push(op);
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating query parameters for inserting quantity on budget scenario."}`
                }
            };
        }; 
    }; 

    // now we can, either update table on tablesStates, or make it from the caller, for now I think it is better to make it from the caller.
    return { ok: true, data: {operations: allOperations}};

}; 


/**
 * Function that inserts or replaces a price on the dtBudgetPrice table for a specific budget scenario, deftapart and date.
 * 
 * Function checks if there are price registers based on this
 * Function generates the query params to insert or replace the price on the dtBudgetPrice table for the specific date, budget scenario and deftapart.
 * Function returns all the operations together so that the caller can add them to the tablesStates.op and updateTableOnTablesStates.
 * 
 * Function returns the operations to keep the atomicity of the operation. This is the idea behind.
 * Because if we execute them here, maybe the price insertions on other side don't work and we end up with a half-baked operation on the budget scenario,
 * that is really bad for the integrity of the data.
 * 
 * @param {String} groupId id of the group of operations that will be generated.
 * @param {String} dtBudgetPriceTableId id of the dtBudgetPrice table in the tablesStates where we want to insert or replace the price.
 * @param {Object} tablesStates object that contains the state of the tables in the page and the operation buffer is also inside.
 * @param {Number | String} idBudget id of the budget scenario where we want to insert or replace the price.
 * @param {Number | String} idDeftaPart id of the part for which we want to insert or replace the price on the budget scenario.
 * @param {String | Date} fromDate date from which we want to apply this price on the budget scenario.
 * @param {String | Date} toDate date until which we want to apply this price on the budget scenario.
 * @param {Number | String} price price that we want to insert or replace on the budget scenario for the given period.
 * @param {Number | String} idPriceSourceType type of source for the price that we want to insert (manual = 2 ; default).
 * 
 * @returns {{ok: true, data: {operations: Object[]}} | {ok: false, error: {message: String}}} standard response object with the operations to insert or replace the price on the budget scenario.
 */
export function insertOrReplacePriceOnDtBudgetPrice(groupId, dtBudgetPriceTableId, tablesStates, idBudget, idDeftaPart, fromDate, toDate, price, idPriceSourceType = 2){
    // helper for the fail
    const functionName = "insertOrReplacePriceOnDtBudgetPrice";
    const fail = (msg) => ({ ok: false, error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` } });

    // validate the parameters
    if (!isNonEmptyString(dtBudgetPriceTableId)) return fail("dtBudgetPriceTableId should be a non-empty string.");
    if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget should be a non-empty string or a number.");
    if (!isNumeric(idDeftaPart) && !isNonEmptyString(idDeftaPart)) return fail("idDeftaPart should be a non-empty string or a number.");
    if (!isDate(fromDate) && !isNonEmptyString(fromDate)) return fail("Date should be a non-empty string or a Date object.");
    if (!isDate(toDate) && !isNonEmptyString(toDate)) return fail("toDate should be a non-empty string or a Date object.");
    if (!isNumeric(price) && !isNonEmptyString(price)) return fail("Price should be a non-empty string or a number.");
    if (!isNonEmptyString(groupId)) return fail("groupId should be a non-empty string.");

    // get the arqueroe table.
    const dtBudgetPriceTable = tablesStates[dtBudgetPriceTableId];
    if (!isArqueroTable(dtBudgetPriceTable)) return fail("dtBudgetPriceTable should be an Arquero table.");
    
    // guard parameters
    try{
        fromDate = normalizeAnyDateToMySQLString(fromDate, "Date");
        toDate = normalizeAnyDateToMySQLString(toDate, "toDate");
        idBudget = isNumeric(idBudget) ? idBudget : Number(idBudget);
        idDeftaPart = isNumeric(idDeftaPart) ? idDeftaPart : Number(idDeftaPart);
        price = isNumeric(price) ? price : Number(price);
        idPriceSourceType = isNumeric(idPriceSourceType) ? idPriceSourceType : Number(idPriceSourceType);

        if (!Number.isInteger(idBudget)) return fail("idBudget should be an integer.");
        if (!Number.isInteger(idDeftaPart)) return fail("idDeftaPart should be an integer.");
        if (!Number.isFinite(price)) return fail("price should be a finite number.");
        if (!Number.isInteger(idPriceSourceType)) return fail("idPriceSourceType should be an integer.");

        groupId = groupId.trim();

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while validating parameters."}`
            }
        };
    }; 
    
    // generate the date gap between the fromDate and toDate of the scenario
    let allDateRange; 
    try{
        allDateRange = unwrapSync(fillTimeGapsFirstOfMonth(fromDate, toDate));
        if (!Array.isArray(allDateRange) || !allDateRange.every(isNonEmptyString)) return fail("Generated date range is not valid.");
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating date range for the scenario."}`
            }
        };
    }; 

    // define the array that will gather all the operations
    let allOperations = []; 

    // if there is already a row 
    for (const date of allDateRange){
        // generate the queryParams cause it uses REPLACE INTO and it is the same either if it is a new row or a modification.
        // get the query params array for the modification
        let queryParamsArray;
        try{
            const queryParams = unwrapSync(replaceInsertPriceForPartScenarioQueryParams(idBudget, idDeftaPart, price, date, idPriceSourceType));
            if (!isValidQueryParams(queryParams)) return fail("Generated query parameters for replacing price for part on scenario are not valid.");
            queryParamsArray = [queryParams];
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating query parameters for inserting price on budget scenario."}`
                }
            };
        };
      
        // check if there is a existing row for that date.
        const existingRow = dtBudgetPriceTable.objects().find(row => {
            let rowDate = row?.Date;
            try {
                rowDate = normalizeAnyDateToMySQLString(rowDate, "Date");
            } catch (_) {}
            return Number(row?.IdBudget) === idBudget && Number(row?.IdDeftaParts) === idDeftaPart && rowDate === date;
        });
        // if there is an existing row, we need to update it with the new qty, otherwise we will insert a new row
        if (existingRow){
            // get the values in here.
            const colKey = "Price"; 
            const newValue = price;
            const oldValue = existingRow[colKey];
            const rowKey = existingRow["_id"];
            let opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail(`Could not get a valid operation id from tablesStates.`);

            // generate the operation.
            let op;
            try{
                op = makeSetCellValueOpForComposedTable(groupId, opId, dtBudgetPriceTableId, rowKey, colKey, oldValue, newValue, existingRow, queryParamsArray);
                if (op) {
                    if (!isObject(op) || Object.keys(op).length === 0) return fail(`Generated operation for inserting price on budget scenario is not valid.`);
                    allOperations.push(op);
                }
                continue;
            }
            catch(err){
                return {
                    ok: false,
                    error: {
                        message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating operation for updating price on budget scenario."}`
                    }
                };
            };
        }; 

        // if there is no existing row, we will insert a new row with the price for that date.
        let op; 

        // get the operation id
        let opId = tablesStates.getOpCounter();
        if (!isNumeric(opId)) return fail(`Could not get a valid operation id from tablesStates.`);

        // generate the row to insert with the new date.
        let keyValuesNewRow = {
            IdBudget: idBudget,
            IdDeftaParts: idDeftaPart,
            Date: date, 
            Price: price,
            IdPriceSourceType: idPriceSourceType
        }; 

        try{
            op = makeInsertRowOpForComposedTable(groupId, opId, dtBudgetPriceTableId, keyValuesNewRow, queryParamsArray);
            if (!isObject(op) || Object.keys(op).length === 0) return fail(`Generated operation for inserting price on budget scenario is not valid.`);
            allOperations.push(op);
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error in [${functionName}]: ${err?.message ?? "Unknown error while generating query parameters for inserting price on budget scenario."}`
                }
            };
        }; 
    }; 

    // now we can, either update table on tablesStates, or make it from the caller, for now I think it is better to make it from the caller.
    return { ok: true, data: {operations: allOperations}};

}; 
