/**
 * 
 * Module that will cotain the hooks for the budget management page. 
 * 
 * 
 * Sorting hooks for the tables:
 * 
 * - orderDtBudgetPriceChangesByPartFromDateAndIdDefta
 * - orderDtBudgetQtyChangesByFromDateAndIdDeftaParts
 * - orderDtBudgetPriceByIdDeftaPartsAndDate
 * - orderDtBudgetQtyByIdDeftaPartsAndDate
 * 
 * */

import {isArqueroTable, isObject} from "../../../functions/utilities/type_utilities.js";


// constants for the required fields for the sorting of the budget price and budget qty tables.
const REQUIRED_FIELDS_FOR_BUDGET_PRICE_SORTING = ["IdDeftaParts", "Date"];
const REQUIRED_FIELDS_FOR_BUDGET_QTY_SORTING = ["IdDeftaParts", "Date"];
const REQUIRED_FIELDS_FOR_BUDGET_QTY_CHANGES_SORTING = ["IdDeftaParts"];
const REQUIRED_FIELDS_FOR_BUDGET_PRICE_CHANGES_SORTING = ["IdDeftaParts"];
const DATE_FIELDS_FOR_BUDGET_CHANGES_SORTING = ["FromDate", "Date"];


//  NOTE: dtBudgetManagementTable does not required a hook, because it is calculated and directly loaded using the 'buildMainBudgetManagementTable' function.
//        so the sorting takes place in there. 

function getTableFromHookContext(ctx, preferredKeys = []) {
    for (const key of preferredKeys) {
        if (typeof key === "string" && isArqueroTable(ctx?.[key])) return ctx[key];
    }

    const dynamicTableId = typeof ctx?.tableId === "string" ? ctx.tableId.trim() : "";
    if (dynamicTableId && isArqueroTable(ctx?.[dynamicTableId])) return ctx[dynamicTableId];

    if (isArqueroTable(ctx?.table)) return ctx.table;
    if (isArqueroTable(ctx?.loadedTable)) return ctx.loadedTable;
    if (isArqueroTable(ctx?.data)) return ctx.data;

    return null;
}

function getFirstExistingColumn(columns, preferredColumns = []) {
    return preferredColumns.find(columnName => columns.includes(columnName));
}


/**
 * Function to order the dtBudgetPriceChangesApp by the fields: IdDeftaParts and FromDate.
 * @param {Object} ctx object with the arguments that will pass the caller function
 * @param {Object} ctx.dtBudgetPriceChangesApp the table that we want to order. It can also arrive through ctx[ctx.tableId], ctx.table, or ctx.loadedTable.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response with the ordered table.
 */
export function orderDtBudgetPriceChangesByPartFromDateAndIdDefta(ctx){
    // helper for the fail
    const functionName = "orderDtBudgetPriceChangesByPartFromDateAndIdDefta";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // validate the context object
    if (!ctx || !isObject(ctx)) return fail("Invalid context object passed to the function");

    const dtBudgetPriceChanges = getTableFromHookContext(ctx, ["dtBudgetPriceChangesApp", "dtBudgetPriceChanges"]);

    // validate it is an arquero table
    if (!isArqueroTable(dtBudgetPriceChanges)) {
        return fail("dtBudgetPriceChangesApp is not a valid Arquero table");
    };

    // validate it has the fields
    const dtBudgetPriceChangesColumns = dtBudgetPriceChanges.columnNames();
    const priceChangesDateField = getFirstExistingColumn(dtBudgetPriceChangesColumns, DATE_FIELDS_FOR_BUDGET_CHANGES_SORTING);
    if (!REQUIRED_FIELDS_FOR_BUDGET_PRICE_CHANGES_SORTING.every(field => dtBudgetPriceChangesColumns.includes(field)) || !priceChangesDateField) {
        return fail(`dtBudgetPriceChangesApp is missing required fields for sorting. Required fields are: ${REQUIRED_FIELDS_FOR_BUDGET_PRICE_CHANGES_SORTING.join(", ")} and one of ${DATE_FIELDS_FOR_BUDGET_CHANGES_SORTING.join(", ")}`);
    };

    let dtBudgetPriceChangesSorted;
    try{
        // order the table by part first, then chronologically.
        dtBudgetPriceChangesSorted = dtBudgetPriceChanges.orderby("IdDeftaParts", priceChangesDateField);
        if (!isArqueroTable(dtBudgetPriceChangesSorted)) {
            return fail("The resulting dtBudgetPriceChangesSorted is not a valid Arquero table after ordering");
        };
    }catch(err){
        return {
            ok: false, 
            error: {message: `Error caught in [${functionName}]: ${err.message ?? `Error sorting the table by ${REQUIRED_FIELDS_FOR_BUDGET_PRICE_CHANGES_SORTING.join(", ")}`}`}
        };
    }; 

    return {ok: true, data: dtBudgetPriceChangesSorted};
}; 


/**
 * Function to order the dtBudgetQtyChangesApp by the fields: IdDeftaParts and FromDate.
 * @param {Object} ctx object with the arguments that will pass the caller function
 * @param {Object} ctx.dtBudgetQtyChangesApp the table that we want to order. It can also arrive through ctx[ctx.tableId], ctx.table, or ctx.loadedTable.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response with the ordered table.
 */
export function orderDtBudgetQtyChangesByFromDateAndIdDeftaParts(ctx){
    // helper for the fail
    const functionName = "orderDtBudgetQtyChangesByFromDateAndIdDeftaParts";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // validate the context object
    if (!ctx || !isObject(ctx)) return fail("Invalid context object passed to the function");

    const dtBudgetQtyChanges = getTableFromHookContext(ctx, ["dtBudgetQtyChangesApp", "dtBudgetQtyChanges"]);

    // validate it is an arquero table
    if (!isArqueroTable(dtBudgetQtyChanges)) {
        return fail("dtBudgetQtyChangesApp is not a valid Arquero table");
    };

    // validate it has the fields
    const dtBudgetQtyChangesColumns = dtBudgetQtyChanges.columnNames();
    const qtyChangesDateField = getFirstExistingColumn(dtBudgetQtyChangesColumns, DATE_FIELDS_FOR_BUDGET_CHANGES_SORTING);
    if (!REQUIRED_FIELDS_FOR_BUDGET_QTY_CHANGES_SORTING.every(field => dtBudgetQtyChangesColumns.includes(field)) || !qtyChangesDateField) {
        return fail(`dtBudgetQtyChangesApp is missing required fields for sorting. Required fields are: ${REQUIRED_FIELDS_FOR_BUDGET_QTY_CHANGES_SORTING.join(", ")} and one of ${DATE_FIELDS_FOR_BUDGET_CHANGES_SORTING.join(", ")}`);
    };

    // order the table by part first, then chronologically.
    let dtBudgetQtyChangesSorted;
    try{
        dtBudgetQtyChangesSorted = dtBudgetQtyChanges.orderby("IdDeftaParts", qtyChangesDateField);
        if (!isArqueroTable(dtBudgetQtyChangesSorted)) {
            return fail("The resulting dtBudgetQtyChangesSorted is not a valid Arquero table after ordering");
        };
    }catch(err){
        return {
            ok: false,
            error: {message: `Error caught in [${functionName}]: ${err.message ?? `Error sorting the table by ${REQUIRED_FIELDS_FOR_BUDGET_QTY_CHANGES_SORTING.join(", ")}`}`}
        };
    };

    return {ok: true, data: dtBudgetQtyChangesSorted};

};


/**
 * Function to order the dtBudgetPrice by the fields: IdDeftaParts and Date.
 * @param {Object} ctx object with the arguments that will pass the caller function
 * @param {Object} ctx.dtBudgetPrice the table that we want to order. It can also arrive through ctx[ctx.tableId], ctx.table, or ctx.loadedTable.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response with the ordered table.
 */
export function orderDtBudgetPriceByIdDeftaPartsAndDate(ctx){
    // helper for the fail
    const functionName = "orderDtBudgetPriceByIdDeftaPartsAndDate";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});   

    // validate the context object
    if (!ctx || !isObject(ctx)) return fail("Invalid context object passed to the function");

    const dtBudgetPrice = getTableFromHookContext(ctx, ["dtBudgetPrice"]);
    // validate it is an arquero table
    if (!isArqueroTable(dtBudgetPrice)) {
        return fail("dtBudgetPrice is not a valid Arquero table");
    }

    // validate it has the required fields
    const dtBudgetPriceColumns = dtBudgetPrice.columnNames();
    if (!REQUIRED_FIELDS_FOR_BUDGET_PRICE_SORTING.every(field => dtBudgetPriceColumns.includes(field))) {
        return fail(`dtBudgetPrice is missing required fields for sorting. Required fields are: ${REQUIRED_FIELDS_FOR_BUDGET_PRICE_SORTING.join(", ")}`);
    }

    let dtBudgetPriceSorted;
    try{
        // order the table by part first, then chronologically.
        dtBudgetPriceSorted = dtBudgetPrice.orderby("IdDeftaParts", "Date");
        if (!isArqueroTable(dtBudgetPriceSorted)) {
            return fail("The resulting dtBudgetPriceSorted is not a valid Arquero table after ordering");
        };
    }catch(err){
        return {
            ok: false,
            error: {message: `Error caught in [${functionName}]: ${err.message ?? "Unknown error"}`}
        };
    }; 

    return {ok: true, data: dtBudgetPriceSorted};

};


/**
 * Function to order the dtBudgetQty by the fields: IdDeftaParts and Date.
 * @param {Object} ctx object with the arguments that will pass the caller function
 * @param {Object} ctx.dtBudgetQty the table that we want to order. It can also arrive through ctx[ctx.tableId], ctx.table, or ctx.loadedTable.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard response with the ordered table.
 */
export function orderDtBudgetQtyByIdDeftaPartsAndDate(ctx){
    // helper for the fail
    const functionName = "orderDtBudgetQtyByIdDeftaPartsAndDate";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});   

    // validate the context object
    if (!ctx || !isObject(ctx)) return fail("Invalid context object passed to the function");

    const dtBudgetQty = getTableFromHookContext(ctx, ["dtBudgetQty"]);
    // validate it is an arquero table
    if (!isArqueroTable(dtBudgetQty)) {
        return fail("dtBudgetQty is not a valid Arquero table");
    }

    // validate it has the required fields
    const dtBudgetQtyColumns = dtBudgetQty.columnNames();
    if (!REQUIRED_FIELDS_FOR_BUDGET_QTY_SORTING.every(field => dtBudgetQtyColumns.includes(field))) {
        return fail(`dtBudgetQty is missing required fields for sorting. Required fields are: ${REQUIRED_FIELDS_FOR_BUDGET_QTY_SORTING.join(", ")}`);
    }

    let dtBudgetQtySorted;
    try{
        // order the table by part first, then chronologically.
        dtBudgetQtySorted = dtBudgetQty.orderby("IdDeftaParts", "Date");
        if (!isArqueroTable(dtBudgetQtySorted)) {
            return fail("The resulting dtBudgetQtySorted is not a valid Arquero table after ordering");
        };
    }catch(err){
        return {
            ok: false,
            error: {message: `Error caught in [${functionName}]: ${err.message ?? "Unknown error"}`}
        };
    }; 

    return {ok: true, data: dtBudgetQtySorted};
}
