// We should use 'window.aq', since this functions will be imported in the renderer (electron). 
// Import arquero module.

import { isObject, isBoolean, isNumeric, normCaseInsensitive, normCaseSensitive, isArqueroTable, isNonEmptyString, valuesMatch} from "./utilities/type_utilities.js";
import { isSubsetOf } from "../functions/utilities/data_structure_utilities.js";
import { unwrapSync, unwrap, fail, failCatch } from "./utils.js";
import { applyFilters } from "../functions/operations/application/operation_application.js";
import { getBaseTablesFromSet } from "./utilities/table_data_utilities.js";

// Resolve aq safely for both renderer and non-renderer imports.
const aq = (
  typeof window !== "undefined" && window?.aq
) ? window.aq : (typeof globalThis !== "undefined" ? globalThis.aq : undefined);

// If we are going to run the program just as a regular node.js script, we would use this. 
// import * as aq from "arquero"; 

// If we are going to run the program on the browser js script, we would use this.
// import aq from '../lib/aq.js';    

/**
 * Function to convert from .rows to aq.table.
 * We expect a rows element from the ipcMain after reading the files, so converting is easy.
 * @param {object} rows to convert to the table. 
 * @returns arquero table.
 */
export async function toTable(rows) {
  const table = aq.from(rows);
  return table;
}


/**
 * Function to check if a table has a value in one of its columns.
 * Important part of the function: We should use '==' because the input is a string and the '===' checks splicit types. 
 * So '123' == 123 (true) ; But '123' === 123 (false); 
 * @param {string} value value that we want to search in the column.
 * @param {string} columnName name of the column that we want to search in.
 * @param {aqTable} table table that we want to search in.
 * @returns {boolean}
 */
export function checkValueInColumnTable(value, columnName, table) {
  const hasValue =  table.filter(aq.escape(d => d[columnName] == value)).numRows() > 0;
  return hasValue; 
}


/**
 * Check if there is already a row in the table that matches a record
 * across a specific list of columns.
 *
 * Example:
 * columns = ["id_vehicle", "id_part"]
 * record = { id_vehicle: 10, id_part: 3, other: "x" }
 * -> returns true if any row has both id_vehicle==10 and id_part==3.
 *
 * Note: Uses loose equality (==) on purpose to tolerate string/number
 * comparisons coming from UI inputs.
 *
 * @param {aq.Table} aqTable arquero table to check.
 * @param {object} record plain object with field/value pairs to match.
 * @param {string[]} columns column names used as matching keys.
 * 
 * @returns {{ok: boolean, data: boolean} | {ok: false, error: {message: String}}} true if a matching row exists, false otherwise.
 */
export function checkRecordExistsByColumns(aqTable, record, columns) {
  // helper function for the validation of the inputs.
  const fail = (msg) => ({ok: false, error: {message: `Error in [checkRecordExistsByColumns]: ${msg ?? 'Unknown error'}`}});

  // validate the inputs of the function.
  if (!aqTable || typeof aqTable.columnNames !== "function") return fail(`Invalid Arquero table.`);
  if (!record || !isObject(record)) return fail(`Invalid record.`);
  if (!Array.isArray(columns) || columns.length === 0) return fail(`Invalid columns array.`);

  // get a set with all the table columns. 
  const tableCols = new Set(aqTable.columnNames());

  // Normalize and keep only valid unique columns present in table and record.
  const cols = [...new Set(
    columns
      .map(c => String(c ?? "").trim())
      .filter(c => c.length > 0)
  )].filter(c => tableCols.has(c) && (c in record));

  // check for the columns. 
  if (cols.length === 0) return fail(`No valid columns found in table and record.`);

  // iterate over the rows with filter and only take the rows where all the columns match the record values.
  const exists = aqTable
    .filter(aq.escape(d => cols.every(col => d[col] == record[col])))
    .numRows() > 0;

  return {ok: true, data: exists};
}; 


/**
 * Function to get the objects (rows) that match the filtering pattern for the arquero table.
 * 
 * Check if there is already a row in the table that matches a record
 * across a specific list of columns.
 *
 * Example:
 * filterInstructions = { id_vehicle: 10, id_part: 3, other: "x" }
 *
 * Note: Uses valuesMatch on purpose to tolerate string/number comparisons
 * coming from UI inputs.
 *
 * @param {aq.Table} aqTable arquero table to check.
 * @param {object} filterInstructions plain object with field/value pairs to match.
 * 
 * @returns {{ok: true, data: Object[]} | {ok: false, error: {message: String}}} array of matching objects (rows) if any exist, empty array otherwise.
 */
export function getRecordsThatMatchFilterPattern(aqTable, filterInstructions){
  const functionName = `getRecordsThatMatchFilterPattern`; 
  // helper for the fail 
  const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}}); 

  // validate the inputs of the function.
  if (!isArqueroTable(aqTable) || typeof aqTable.objects !== "function") return fail(`Invalid Arquero table.`);
  if (!isObject(filterInstructions)) return fail(`filterInstructions must be a plain object.`); 

  if (Object.keys(filterInstructions).length === 0){
    return {ok: true, data: aqTable.objects()};     // if the filter instructions are empty, return all rows as objects.
  };

  // get a set with all the table columns. 
  const tableCols = new Set(aqTable.columnNames());
  const activeFilters = Object.entries(filterInstructions)
    .map(([field, value]) => [String(field ?? "").trim(), value])
    .filter(([field]) => field.length > 0);

  // check for the columns. 
  if (activeFilters.length === 0) return fail(`No valid filter fields were provided.`);

  const missingColumns = activeFilters
    .map(([field]) => field)
    .filter(field => !tableCols.has(field));

  if (missingColumns.length > 0) return fail(`Columns not found in table: ${[...new Set(missingColumns)].join(", ")}.`);

  // iterate over the rows and only take those where all columns match the filter instructions.
  let objectsMatchingFilterPattern;
  try {
    objectsMatchingFilterPattern = aqTable
      .objects()
      .filter(row => activeFilters.every(([field, value]) => valuesMatch(row?.[field], value))); 
  } catch (err) {
    return fail(`Could not filter rows. ${err?.message ?? "Unknown error"}`);
  }

  return {ok: true, data: objectsMatchingFilterPattern}; 
}; 


/**
 * Function to get the values of a target column that are "common" to a set of filter values.
 * A target value is considered valid only if, across the table, it co-occurs with EVERY
 * value requested for filterColumn (i.e. the target value covers all the requested values).
 *
 * Example:
 * targetColumn = "employeeId", filterColumn = "plantCode", values = ["spain", "france", "slovakia"]
 * -> returns the employeeId values that have at least one row for plantCode "spain",
 *    at least one row for "france" AND at least one row for "slovakia".
 *
 * @param {aq.Table} aqTable arquero table to check.
 * @param {string} targetColumn column whose values we want to collect.
 * @param {string} filterColumn column that holds the values we filter/group on.
 * @param {Array<any> | any} values value or array of values that must all be covered by a target value.
 *
 * @returns {{ok: true, data: any[]} | {ok: false, error: {message: String}}} target column values that satisfy every requested value.
 */
export function getValuesThatSatisfyColumnFilter(aqTable, targetColumn, filterColumn, values) {
  const functionName = `getValuesThatSatisfyColumnFilter`;

  // validate the inputs of the function.
  if (!isArqueroTable(aqTable) || typeof aqTable.objects !== "function") return fail(functionName, `Invalid Arquero table.`);
  if (!isNonEmptyString(targetColumn)) return fail(functionName, `targetColumn must be a non-empty string.`);
  if (!isNonEmptyString(filterColumn)) return fail(functionName, `filterColumn must be a non-empty string.`);

  // guard the values cause it should be a non-empty array.
  values = Array.isArray(values) ? values : [values];
  values = new Set(values);
  if (values.size === 0) return fail(functionName, `values must be a non-empty array or a single value.`);

  // get a set with all the table columns.
  const tableCols = new Set(aqTable.columnNames());
  if (!tableCols.has(targetColumn)) return fail(functionName, `Column "${targetColumn}" not found in table.`);
  if (!tableCols.has(filterColumn)) return fail(functionName, `Column "${filterColumn}" not found in table.`);

  let targetColumnValuesThatSatisfyFilter;

  try{
    // keep only rows whose filterColumn is one of the requested values, then per target value count
    // the DISTINCT filter values it covers (not row count, since duplicates would inflate a plain count).
    targetColumnValuesThatSatisfyFilter = aqTable
      .filter(aq.escape(d => values.has(d[filterColumn])))
      .groupby(targetColumn)
      .rollup({count: aq.op.distinct(filterColumn)})
      .filter(aq.escape(d => d.count >= values.size))
      .array(targetColumn);
  }catch(err){
    return failCatch(functionName, err);
  };

  // return the values of the target column that satisfy the condition please.
  return {ok: true, data: targetColumnValuesThatSatisfyFilter};
}


/**
 * Function to add two columns to a dataframe.
 * Adds _id and _search columns to an Arquero table.
 * @param {aq.Table} aqTable - Arquero table that we want to add the _id and the _search.
 * @param {boolean} caseSensitive - _search will be built case insensitive and symbol insensitive or not 
 depending on this variable. 
 * @returns {aq.Table} New Arquero table with _id and _search.
 */
export function addIdAndSearchColumnsToTable(aqTable, caseSensitive = false) {
  // if there is no table or it does not have .columnNames (not an arquero table), just return the input.
  if (!aqTable || typeof aqTable.columnNames !== 'function') return aqTable;

  // get the columns
  const cols = aqTable.columnNames();
  // check for the presence of _id 
  const hasId = cols.includes('_id');
  // check for the presence of _search
  const hasSearch = cols.includes('_search');

  // columns that will be used to build the _search string, all except from those two actually.
  const dataCols = cols.filter(c => c !== '_id' && c !== '_search');

  // aq.from([]) drops the source schema. Preserve it explicitly so callbacks
  // can still validate and insert into a freshly loaded, empty table.
  if (typeof aqTable.numRows === 'function' && aqTable.numRows() === 0) {
    const outputCols = [...cols];
    if (!hasId) outputCols.push('_id');
    if (!hasSearch && !caseSensitive) outputCols.push('_search');

    return aq.table(Object.fromEntries(outputCols.map(columnName => [columnName, []])));
  }

  // we do it like this with vanilla JS, because aq.escape is just not allowed in the browser.
  // so to keep this as smooth as posible in the browser, we will make it vanillaJS for now.
  const rows = aqTable.objects().map((row, idx) => {
    // shallow copy to avoid mutating original row
    const out = { ...row };

    // Add _id if missing
    if (!hasId) {
      // 0-based index
      out._id = idx;
    }

    // Add _search if missing
    if (!hasSearch && !caseSensitive) {
      out._search = dataCols
        .map(colName => normCaseInsensitive(out[colName]))
        .join('');
    }

    // row with the _id and _search parameter.
    return out;
  });

  // Build a fresh Arquero table with the new columns
  return aq.from(rows);
}

/**
 * Rebuild _id and _search columns from scratch.
 * 1) Removes existing _id/_search if present.
 * 2) Recreates both fields for all rows.
 *
 * @param {aq.Table} aqTable Arquero table.
 * @param {boolean} caseSensitive If true, _search is built case-sensitive.
 * @returns {aq.Table} New Arquero table with fresh _id/_search.
 */
export function rebuildIdAndSearchColumnsToTable(aqTable, caseSensitive = false) {
  if (!aqTable || typeof aqTable.columnNames !== "function") return aqTable;

  const cols = aqTable.columnNames();
  const dataCols = cols.filter(c => c !== "_id" && c !== "_search");

  const cleanedRows = aqTable.objects().map((row) => {
    const out = {};
    for (const colName of dataCols) out[colName] = row[colName];
    return out;
  });

  const cleanedTable = aq.from(cleanedRows);
  return addIdAndSearchColumnsToTable(cleanedTable, caseSensitive);
}

/**
 * Return a new table keeping only the columns in colsToKeep.
 * Columns in colsToKeep that do not exist are ignored.
 *
 * @param {aq.Table} aqTable Arquero table. 
 * @param {string[]} colsToKeep Columns that we want to keep.
 * @returns {aq.Table}
 */
export function filterTableColumns(aqTable, colsToKeep) {
  if (!Array.isArray(colsToKeep) || colsToKeep.length === 0) {
    // nothing to keep → return empty table or original; here I return original
    return aqTable;
  }

  // Only keep columns that actually exist in the table
  const existingCols = aqTable.columnNames();
  const set = new Set(colsToKeep);
  const finalCols = existingCols.filter(c => set.has(c));

  // If none of the requested cols exist, return empty projection

  if (finalCols.length === 0) {
    // Option A: return table unchanged, also valid but for now we will choose to not select anything.
    return aqTable;

    // Option B: return a table with 0 columns but same rows:
    // right now option B is working, BUT, filters won't allow a now column selection so this scenario is probably never going to happen.
    // return aqTable.select(); // no args => drop all columns
  }

  return aqTable.select(...finalCols);
}


/**
 * Function to filter via a .contains() .includes() over the column. How good of an idea do you think it is.
 * We will search for the statement in the _search field.
 * This one has browser compatibility. Since it uses basic arquero and vanillaJS.
 * 
 * @param {*} aqTable arquero table
 * @param {*} statementFilter statement to filter on the _search column.
 * @param {boolean} caseSensitive parameter to choose wether to filter case sensitive or not. It's optional to choose.  
 */
export function filterTableBySearchBrowser(aqTable, statementFilter, caseSensitive = false) {
  // Check for the column _search if it does not exist, just return the table.
  if (!aqTable.columnNames().includes("_search")) return aqTable;
  // Check for the statement filter, if empty or just filled with a space, just return the table.
  if (!statementFilter || String(statementFilter).trim() === "") return aqTable;

  // Convert to string depending if we are being case sensitive or not. 
  let s = String(statementFilter);
  if (!caseSensitive) s = normCaseInsensitive(s);
  else s = normCaseSensitive(s);

  // Iterate over the row and filter by the field _search. 
  const rows = aqTable.objects().filter(row => {
    return row._search.includes(s);
  });

  return aq.from(rows);
}



/**
 * Function to filter via a .contains() .includes() over the column. How good of an idea do you think it is.
 * We will search for the statement in the _search field.
 * This one NO browser compatibility, but runs faster since it uses arquero.
 * 
 * @param {*} aqTable arquero table
 * @param {*} statementFilter statement to filter on the _search column.
 * @param {boolean} caseSensitive parameter to choose wether to filter case sensitive or not. It's optional to choose.  
 */
export function filterTableBySearch(aqTable, statementFilter, caseSensitive = false) {
  // if _search column does not exist → return original table
  if (!aqTable.columnNames().includes("_search")) return aqTable;

  // empty search → return original
  if (!statementFilter || String(statementFilter).trim() === "") return aqTable;

  // normalize filter value using your helpers
  const filter = caseSensitive
    ? normCaseSensitive(statementFilter)
    : normCaseInsensitive(statementFilter);

  // Fast path: _search is expected to be pre-normalized by addIdAndSearchColumnsToTable.
  // This avoids re-normalizing every row on every keystroke.
  if (!caseSensitive) {
    return aqTable.filter(
      aq.escape(d => {
        const raw = d._search;
        if (raw == null) return false;
        return String(raw).includes(filter);
      })
    );
  }

  // Fallback for case-sensitive mode keeps previous semantics.
  return aqTable.filter(
    aq.escape(d => {
      const raw = d._search;
      if (raw == null) return false;

      const normalized = normCaseSensitive(raw);
      return normalized.includes(filter);
    })
  );
}


/**
 * Filter an Arquero table by exact match on a specific column,
 * with accent- and case-normalization using your helpers.
 *
 * @param {aq.Table} aqTable - The table to filter.
 * @param {*} statementFilter - Generally it will be a string target value to search for.
 * @param {string} columnName - The column to match against.
 * @param {boolean} caseSensitive - If true, case-sensitive match.
 * @returns {aq.Table} A filtered Arquero table.
 */
export function filterTableByColumn(aqTable, statementFilter, columnName) {

  // column name validation.
  if (!columnName || String(columnName).trim() === "") return aqTable;

  // convert into a string.
  const colName = String(columnName).trim();

  // table validation.
  if (!aqTable.columnNames().includes(colName)) return aqTable;

  // statement filter validation.
  if (statementFilter == null || String(statementFilter).trim() === "") return aqTable;

  // arquero-based filtering with normalization
  return aqTable.filter(
    aq.escape(d => {
      let cell = d[colName];
      if (cell == null) return false;

      // compare the cell value with the filter value.
      return cell === statementFilter;
    })
  );
};


/**
 * Filter an Arquero table by exact matches across multiple columns in a single pass.
 * Array values match any listed value; filters on separate columns are combined with AND.
 *
 * @param {aq.Table} aqTable The table to filter.
 * @param {object} columnFilters Plain object where key=columnName and value=exact value to match.
 * @returns {aq.Table} A filtered Arquero table.
 */
export function filterTableByColumns(aqTable, columnFilters) {
  // basic guards.
  if (!aqTable || typeof aqTable.columnNames !== "function") return aqTable;
  if (!columnFilters || typeof columnFilters !== "object") return aqTable;

  const tableCols = new Set(aqTable.columnNames());

  // Keep only usable filters (existing column + defined/non-empty value).
  const activeFilters = Object.entries(columnFilters)
    .filter(([col, value]) => (
      typeof col === "string" &&
      col.trim().length > 0 &&
      tableCols.has(col.trim()) &&
      value != null &&
      (Array.isArray(value) || String(value).trim() !== "")
    ))
    .map(([col, value]) => [col.trim(), value]);

  if (activeFilters.length === 0) return aqTable;

  return aqTable.filter(
    aq.escape(d => {
      for (const [col, expected] of activeFilters) {
        const cell = d[col];
        if (cell == null) return false;
        if (Array.isArray(expected)) {
          if (expected.length === 0 || !expected.includes(cell)) return false;
        } else if (cell !== expected) {
          return false;
        }
      }
      return true;
    })
  );
}


/**
 * Helper function to get the filtered table applying the filters of the tablesStates.op buffer.
 * 
 * - case 1: if the targetTableId is a base, we just apply the filters to the base table and return it.
 * - case 2: if the targetTableId is a view, we get the base table id from the view, then we apply the base filters first, and then we apply the view-specific filters over the resulting table.
 * 
 * targetTableId must either be a view or a base table, otherwise, it won't work.
 * 
 * @param {String} targetTableId id of the table that we want to filter (can be either a base or a view).
 * @param {Object} tableStates object that contains the state of the tables and the operation buffer.
 * @param {Object} tableData object that contains the base and views data with the information of the tables for rendering, etc..\
 * 
 * @returns {{ok: true , data: aq.Table} | {ok: false, error: {message: String}}} standard response for a sync function, with the resulting filtered table as data if ok is true. 
 */
export function filterTable(targetTableId, tableStates, tableData){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [getFilteredTable]: ${msg ?? "Unknown error"}`}});
  
  // guard the input args 
  if (!isNonEmptyString(targetTableId)) return fail(`targetTableId must be a non-empty string.`);
  if (!isObject(tableStates)) return fail(`tableStates must be an object.`);
  if (!isObject(tableData)) return fail(`tableData must be an object.`);

  // trim the targetTableId for safety.
  targetTableId = targetTableId.trim();

  const bases = isObject(tableData.bases) ? tableData.bases : null;
  const views = isObject(tableData.views) ? tableData.views : null;
  if (!bases || !views) return fail(`tableData must contain valid "bases" and "views" objects.`);

  const operationBuffer = tableStates.op;
  if (!Array.isArray(operationBuffer)) return fail(`tableStates.op must be an array.`);

  // check if the targetTableId exists in the tableData.bases or tableData.views.
  const isBase = Object.prototype.hasOwnProperty.call(bases, targetTableId);
  const isView = Object.prototype.hasOwnProperty.call(views, targetTableId);

  // check if it is a base or a view.
  if (isBase && isView) return fail(`targetTableId "${targetTableId}" cannot be both a base and a view.`);
  if (!isBase && !isView) return fail(`targetTableId "${targetTableId}" must exist in tableData.bases or tableData.views.`);

  // define a base table
  let filteredTable;

  try{
    // check if the table is a base, if it is, we just apply the filters to the base table and return it.
    if (isBase) {
      const baseTable = tableStates[targetTableId];
      if (!isArqueroTable(baseTable)) return fail(`Table for targetTableId "${targetTableId}" is not a valid Arquero table.`);

      // get the filtered table applying the filters of the base table.
      filteredTable = unwrapSync(applyFilters(operationBuffer, targetTableId, baseTable));
      // validate it is an arquero table.
      if (!isArqueroTable(filteredTable)) return fail(`Filtered table for targetTableId "${targetTableId}" is not a valid Arquero table after applying filters.`);
      return {ok: true, data: filteredTable};
    }

    // get the base table id from the view
    const baseTableIds = unwrapSync(getBaseTablesFromSet(new Set([targetTableId]), tableData));
    if (!(baseTableIds instanceof Set) || baseTableIds.size === 0 || baseTableIds.size > 1) return fail(`Could not resolve a base table for view "${targetTableId}".`);
    // unwrap it 
    const [baseTableId] = baseTableIds;

    const baseTable = tableStates[baseTableId];
    if (!isArqueroTable(baseTable)) return fail(`Base table "${baseTableId}" is not a valid Arquero table.`);

    // For views, apply base filters first, then view-specific filters over the resulting table.
    filteredTable = unwrapSync(applyFilters(operationBuffer, baseTableId, baseTable));
    filteredTable = unwrapSync(applyFilters(operationBuffer, targetTableId, filteredTable));

    // validate it is an arquero table.
    if (!isArqueroTable(filteredTable)) return fail(`Filtered table for targetTableId "${targetTableId}" is not a valid Arquero table after applying filters.`);


  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [getFilteredTable]: ${err?.message ?? "Error filtering the table."}`
      }
    }
  }

  return {ok: true, data: filteredTable};
}; 


/**
 * Function to derive a new table by filtering a column (colToFilter) checking if it includes a series of values/value.
 * Function will use the value/values to filter the table using the colToFilter columns
 * Function will return the columns specified in colsToRetrieve.
 * 
 * @param {aq.Table} aqTable table that we want to filter. 
 * @param {any} values value / values that we want to check of the colToFilter
 * @param {String} colToFilter column of the table that we want to filter 
 * @param {String | Array[String]} colsToRetrieve column of the table that we want to retrieve in the output.
 * 
 * @returns {{ok: true, data: aq.Table} | {ok: false, error: {message: String}}} standard response for a sync function that returns data.
 * 
 */
export function getRowsWhereColumnIn(aqTable, values, colToFilter, colsToRetrieve){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [getRowsWhereColumnIn]: ${msg ?? 'Unknown error'}`}});

  // check the arquero table.
  if (!isArqueroTable(aqTable)) return fail(`aqTable must be an Arquero table.`);

  // get the table cols 
  const tableCols = new Set(aqTable.columnNames());

  // guard the values (we convert it to a set to skip possible duplicates and to have a faster .has() method later on). 
  if (Array.isArray(values)) values = new Set(values);
  else if (!(values instanceof Set)) values = new Set([values]);

  // check the cols to filter
  if (!isNonEmptyString(colToFilter)) return fail(`colToFilter must be a non-empty string.`);
  // trim for safety
  colToFilter = colToFilter.trim();

  // check if the tableCols has the colToFilter
  if (!tableCols.has(colToFilter)) return fail(`Column to filter "${colToFilter}" not found in the table.`);

  // guard the colsToRetrieve
  if (colsToRetrieve instanceof Set) colsToRetrieve = Array.from(colsToRetrieve);  
  if (!Array.isArray(colsToRetrieve)) colsToRetrieve = [colsToRetrieve];

  // filter the array to the interesting value
  const filteredColsToRetrieve = colsToRetrieve.filter(x => isNonEmptyString(x) && tableCols.has(x));

  // check the length
  if (filteredColsToRetrieve.length === 0) return fail(`No valid columns to retrieve.`);

  // define a variable for the filter table.
  let filteredTable; 
  try{
    // filter the table
    filteredTable = aqTable
      .filter(aq.escape(d => values.has(d[colToFilter])))
      .select(...filteredColsToRetrieve)

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [getRowsWhereColumnIn]: ${err?.message ?? "Error filtering the table."}`
      }
    };
  }; 
  
  // return the filtered table. 
  return { ok: true , data: filteredTable};

};


/**
 * Funcion to concat the uncommon columns of two arquero tables. 
 * Used when we load the uncommon values. 
 * We will also use the {ok: , data: , error: } format of the object.
 * @param {aq.Table} aqTableFather Father table (the one that will stay).
 * @param {aq.Table} aqTableChild Child table (we will join the uncommon rows to the father table).
 * @param {Array[String]} keyColumnList List with the key columns that are unique indentifiers of a table.  
 * @returns {object{boolean, Array[aqTable, Integeer]}} {ok: , data: [aqTable, numRowsAppended], error:?} data o error 
 * en function de si ok esta on point o si es falso. 
 */
export function mergeUncommonRows(aqTableFather, aqTableChild, keyColumnList) {

  // Type check of the arquero tables.
  if (
    typeof aqTableFather?.columnNames !== "function" ||
    typeof aqTableChild?.columnNames !== "function"
  ) {
    return {
      ok: false,
      error: "Error in [mergeUncommonRows]: aqTableFather or aqTableChild are not Arquero tables."
    };
  }

  // Type check of the keyColumnList.
  if (!Array.isArray(keyColumnList)) {
    return {
      ok: false,
      error: "Error in [mergeUncommonRows]: keyColumnList is not an array."
    };
  }

  if (keyColumnList.length === 0) {
    return {
      ok: false,
      error: "Error in [mergeUncommonRows]: keyColumnList does not contain any column."
    };
  }

  // Check if the keyColumnList has all of its elements in the fatherCols or childCols.
  const fatherCols = new Set(aqTableFather.columnNames());
  const childCols = new Set(aqTableChild.columnNames());

  for (const keyCol of keyColumnList) {
    if (!fatherCols.has(keyCol) || !childCols.has(keyCol)) {
      return {
        ok: false,
        error: `Error in [mergeUncommonRows]: key column "${keyCol}" is missing in father or child table.`
      };
    }
  }
  console.log('keyColumnList for unique ID: ', keyColumnList);
  // Get rows only in child based on the key columns
  const onlyInChild = aqTableChild.antijoin(aqTableFather, [keyColumnList, keyColumnList]);
  console.log("ONLY CHILD: ", onlyInChild);
  console.log("ONLY CHILD obj: ", onlyInChild.objects());
  // Concat (Arquero tables have .concat, this is fine)
  const resultTable = aqTableFather.concat(onlyInChild);

  // Count appended rows
  const numberRowsAppended = resultTable.numRows() - aqTableFather.numRows();

  return {
    ok: true,
    data: [resultTable, numberRowsAppended, onlyInChild.objects()]
  };
}



/**
 * Reorders an Arquero table putting columnOrder first,
 * while keeping any remaining columns (e.g. _id, _search) afterwards.
 *
 * Rule: columnOrder must be contained in aqTable columns.
 *
 * @param {aq.Table} aqTable
 * @param {string[]} columnOrder
 * @returns {{ok: boolean, data?: any, error?: {message: string}}}
 */
export function reorderTableColumns(aqTable, columnOrder) {

  if (!aqTable || typeof aqTable.columnNames !== "function") {
    return { ok: false, error: { message: "Error in [reorderTableColumns]: aqTable must be an Arquero table." } };
  }

  if (!Array.isArray(columnOrder)) {
    return { ok: false, error: { message: "Error in [reorderTableColumns]: columnOrder must be an array." } };
  }

  const tableCols = aqTable.columnNames();

  // duplicates in columnOrder
  const dupes = columnOrder.filter((c, i) => columnOrder.indexOf(c) !== i);
  if (dupes.length) {
    return {
      ok: false,
      error: { message: `Error in [reorderTableColumns]: columnOrder has duplicates: ${[...new Set(dupes)].join(", ")}` }
    };
  }

  // must be subset: no unknown columns
  const unknown = columnOrder.filter(c => !tableCols.includes(c));
  if (unknown.length) {
    return {
      ok: false,
      error: { message: `Error in [reorderTableColumns]: columnOrder contains columns not in aqTable: [${unknown.join(", ")}].` }
    };
  }

  // keep the rest (like _id, _search) in their original order
  const rest = tableCols.filter(c => !columnOrder.includes(c));
  const finalOrder = [...columnOrder, ...rest];

  try {
    return { ok: true, data: aqTable.select(finalOrder) };
  } catch (err) {
    return {
      ok: false,
      error: { message: `Error in [reorderTableColumns]: select failed: ${err?.message ?? String(err)}` }
    };
  }
}


/**
 * Update one cell in an Arquero table based on _id and column.
 * @param {aq.Table} table - The Arquero table.
 * @param {number|string} id - The _id of the row to update.
 * @param {string} column - The column name to modify.
 * @param {*} value - The new value to assign.
 * @returns {aq.Table} - A NEW table with the value modified.
 */
export function updateCellById(table, id, column, value) {
  if (!table || !column) return table;

  return table.derive({
    [column]: aq.escape(d =>
      d._id == id ? value : d[column]  // '==' to skip the type operation. 
    )
  });
}


/**
 * Function to get the visible cols from an arquero table
 * Function skips _id and _search because they are not going to be shown. 
 * 
 * @param {aq.Table} aqTable arquero table. 
 * @param {String} tableId id that corresponds to the aqTable in tablesStates and in tableData.
 * @param {object} tableData object that contains the data of the tables, including the columns of each table.
 * 
 * @returns {Array<string>} filtered columns for rendering (excluding internal columns).
 */
export function getVisibleCols(aqTable, tableId, tableData) {
  // graceful fallback: if table is invalid, return empty list (renderer will no-op).
  if (!isArqueroTable(aqTable)) return [];

  // normalize table id.
  tableId = typeof tableId === "string" ? tableId.trim() : "";
  if (tableId.length === 0) {
    return aqTable.columnNames().filter(c => c !== "_id" && c !== "_search");
  }

  // get all table columns and strip internal fields first.
  let cols = aqTable.columnNames().filter(c => c !== "_id" && c !== "_search");

  // if tableData shape is unavailable, just return sanitized columns.
  if (!isObject(tableData)) return cols;
  const bases = isObject(tableData.bases) ? tableData.bases : {};
  const views = isObject(tableData.views) ? tableData.views : {};

  // choose metadata source (base or view) and read colsToShow if present.
  const tableMeta = (tableId in bases) ? bases[tableId] : ((tableId in views) ? views[tableId] : null);
  const colsToShowRaw = tableMeta?.colsToShow;

  const colsToShow =
    colsToShowRaw instanceof Set
      ? Array.from(colsToShowRaw)
      : (Array.isArray(colsToShowRaw) ? colsToShowRaw : null);

  // if colsToShow is absent/invalid, return default visible cols.
  if (!colsToShow || colsToShow.length === 0) return cols;

  // apply whitelist while preserving order from the table schema.
  const allowed = new Set(
    colsToShow
      .filter(x => typeof x === "string")
      .map(x => x.trim())
      .filter(x => x.length > 0 && x !== "_id" && x !== "_search")
  );

  return cols.filter(c => allowed.has(c));
}



/**
 * Function to insert a row in an arquero table. 
 * Function should add the _id and _search fields if they are present in the target table.
 * 
 * Function expects: 
 * 1. either a plain object with the column-value pairs of the new row.
 * 2. or an arquero table with the same columns as the target table and just one row.
 * 
 * Function expects that the first argument is always a table and the target table to be concatted. 
 * Function gives priority and will only join the fields that are part of the target table already. 
 * Function will ignore the rest of the fields that are not in the target table, even if they are in the input table.
 * 
 * @param {aq.Table} targetTable target table to which we are going to concat the row.
 * @param {Object | aq.Table} newRow either a plain object with the column-value pairs of the new row or an arquero table with the same columns as the target table and just one row.
 * @returns {{ok: boolean, data: aq.Table}| {ok: false, error: {message: String}}} if ok is true, data contains the new table with the row inserted. If ok is false, error contains the error message.
*/
export function insertRow(targetTable, newRow, options = {}){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [insertRow]: ${msg ?? 'Unknown error'}`}});

  // guard the options parameter and set the default values
  let {
    caseSensitive = false, // if true, the _search field will be built case sensitive. If false, it will be built case insensitive. Default: false. 
  } = options || {};
  
  // validate the caseSensitie parameter
  caseSensitive = isBoolean(caseSensitive) ? caseSensitive : false;

  // validate that it is an arquero table
  if (typeof targetTable.columnNames !== 'function') return fail(`targetTable is not a valid arquero table.`);

  // define a variable with the columns of the table
  const allowedCols = targetTable.columnNames();

  // boolean variables to check if it is a object or a table.
  const isTable = typeof newRow?.columnNames === 'function';
  const isPlainObject = isObject(newRow);

  // booleans to indicate if the aqTable has the _id and _search columns.
  const tableHasId = allowedCols.includes('_id');
  const tableHasSearch = allowedCols.includes('_search');

  // validate that it is either one of them
  if (!isTable && !isPlainObject) return fail(`newRow must be either a plain object or an arquero table`);

  // validate that the targetTable is not empty 
  if (!Array.isArray(allowedCols) || allowedCols.length === 0) return fail(`targetTable does not have any columns.`);

  // variable that will store the filter value
  let newFilteredRow = {};

  try{

    // in case it is a dictionary
    if (isPlainObject && !isTable){
      // iterate over the columns of the newRow and get only the common ones
      for (const field of Object.keys(newRow)){
        if (allowedCols.includes(field)){
          // join them to the object
          newFilteredRow[field] = newRow[field];
        }
      }
      
    } else {
      // check that it just has one row
      if (newRow.numRows() !== 1) return fail(`If newRow is an arquero table, it must have just one row.`);
      
      // generate a new table with just the columns that are in the target table.
      const newRowCols = newRow.columnNames();
      // check if all the columns are included in the allowedCols.
      const isSubset = isSubsetOf(newRowCols, allowedCols);

      // if it is a subset we still normalize through an object path so we can auto-fill _id/_search when missing.
      if (!isSubset) {
        // no-op: we still filter by allowedCols below.
      }

      // convert to dict, iterate and just get the common columns, and then concat.
      const newRowObj = newRow.object(0);

      // iterate over the key-value pairs and get only the common columns with allowedCols
      for (const [key, value] of Object.entries(newRowObj)){
        if (allowedCols.includes(key)){
          newFilteredRow[key] = value;
        }
      };
    };

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [insertRow]: ${err?.message ?? 'Error somewhere in the completion of the new raw data for the insertion.'}`
      }
    };
  };

  // add the _id and _search fields.
  try{
    // if the table has a _id column but the new row does not have a usable value, generate one.
    if (tableHasId && (newFilteredRow['_id'] === undefined || newFilteredRow['_id'] === null || newFilteredRow['_id'] === '')) {
      // If new row does not provide _id, generate one as (max numeric _id in table + 1).
      // Arquero tables do not expose targetTable.max(field), so compute from row objects.
      const maxTableId = targetTable
        .objects()
        .reduce((maxId, row) => {
          const id = row?._id;
          return isNumeric(id) && id > maxId ? id : maxId;
        }, -1);
      newFilteredRow['_id'] = maxTableId + 1;
      
    }

    if (tableHasSearch && (newFilteredRow['_search'] === undefined || newFilteredRow['_search'] === null || newFilteredRow['_search'] === '')) {
      // define a search value 
      let searchValue = '';

      // if the table has _search but the new row does not, we can generate a new _search for the new row based on the max _search in the table + 1.
      for (const [key, value] of Object.entries(newFilteredRow)){
        // skip the _id and _search fields
        if (key === '_id' || key === '_search') continue; // skip _id and _search fields
        // if caseSensitive is true, we will use the normCaseSensitive helper.
        if (caseSensitive) searchValue += normCaseSensitive(value);
        // othewise, we will use the normCaseInsensitive helper.
        else searchValue += normCaseInsensitive(value);
      }

      // persist computed search field in inserted row.
      newFilteredRow['_search'] = searchValue;
    }
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [insertRow]: ${err?.message ?? 'Error somewhere in the addition of the _id and _search fields.'}`
      }
    }
  }


  // now we convert the new row to an arquero table and concat it
  const newRowTable = aq.from([newFilteredRow]);
  // concat with the new table.
  const concatedTable = targetTable.concat(newRowTable);

  // return in standard format
  return {ok: true, data: concatedTable};
};



/**
 * 
 * @param {aq.Table} aqTable target table from which we are going to remove the row.
 * @param {Object} objectColumnsValues object with the column-value pairs to identify the row to remove.
 * 
 * @returns {{ok: boolean, data: aq.Table}| {ok: false, error: {message: String}}} if ok is true, data contains the new table with the row removed. If ok is false, error contains the error message.
 */
export function removeRow(aqTable, objectColumnsValues){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [removeRow]: ${msg ?? 'Unknown error'}`}});

  // validate that it is an arquero table
  if (typeof aqTable.columnNames !== 'function') return fail(`"aqTable" is not a valid arquero table.`);

  // validate that it is an object
  if (!isObject(objectColumnsValues)) return fail(`"objectColumnsValues" must be a plain object.`);

  // get the table cols
  const tableCols = aqTable.columnNames();
  // get the columns that will filter the row to remove.
  const filterCols = Object.keys(objectColumnsValues);

  // validate that the length is the same
  if (tableCols.length !== filterCols.length) return fail(`The number of columns in "objectColumnsValues" must be the same as the number of columns in the table.`);

  // require at least one filter key
  if (filterCols.length === 0) return fail(`"objectColumnsValues" must have at least one key-value pair to identify the row to remove.`);

  // validate that it is a subset
  if (!isSubsetOf(filterCols, tableCols)) return fail(`The columns in "objectColumnsValues" must be a subset of the columns in the table.`);

  // Keep rows that DO NOT match all provided key-value pairs.
  const filteredTable = aqTable.filter(
    aq.escape(d => !filterCols.every(col => d[col] == objectColumnsValues[col]))
  );

  return { ok: true, data: filteredTable };
}


/**
 * Function to make the arquero table empty.
 * 
 * @param {aq.Table} aqTable arquero table that we want to make empty. 
 * @returns {{ok: true, data: aq.Table} | {ok: false, error: {message: String}}} standard sync response with the empty table as data.
 */
export function removeAllRows(aqTable) {
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [removeAllRows]: ${msg ?? 'Unknown error'}`}});

  // validate that it is an arquero table
  if (!isArqueroTable(aqTable)) return fail(`Input is not a valid Arquero table.`);

  // Keep the same schema (column headers) but remove every row.
  const emptyTable = aqTable.filter(aq.escape(() => false));

  return { ok: true, data: emptyTable };
}


/**
 * 
 * Function to map the columns of an arquero table to a data type.
 * 
 * @param {aq.Table} table arquero table that we want to map the columns.
 * @param {Object} columnDataTypeMap object that contains the mappinf of the columns to the data type.
 * 
 * @returns {{ok: true, data: aq.Table} | {ok: false, error: {message: String}}} standard response for a sync function that returns data.
 * 
 */
export function mapColumnsToDataType(table, mapDict = {}){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [mapColumnsToDataType]: ${msg ?? 'Unknown error'}`}});

  // validate that it is an arquero table
  if (!isArqueroTable(table)) return fail(`Input is not a valid Arquero table.`);

  // get the cols 
  const cols = table.columnNames();

  // validate that there are columns in the table.
  if (cols.length === 0) return {ok: true, data: table}; // no columns to map, return original table.

  // guard the mapDict
  mapDict = isObject(mapDict) ? mapDict : {};

  // make a set variable for the filter
  const colsToMap = new Set(Object.keys(mapDict).filter(k => cols.includes(k)));

  try{

    // iterate over the colsToMap
    for (const colToMap of colsToMap){
      // get the target data type for the column
      const targetType = mapDict[colToMap];

      // switch the column to the target data type
      switch(targetType){
        // map the column to integer
        case 'Integer': 

          break;

        case 'Number':

          break;

        case 'String':

          break;

        case 'datetime': 

          break;

        default: 
          return fail(`Unsupported target data type "${targetType}" for column "${colToMap}". Supported types are: Integer, Number, String, datetime.`);

      }
    }
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [mapColumnsToDataType]: ${err?.message ?? 'Error somewhere in the mapping of the columns to the data type.'}`
      }
    }
  }

  return {ok: true, data: table};

}; 


/**
 * Helper function to get all unique values from a specific column in an Arquero table.
 * @param {aq.Table} aqTable arquero table that we are going to use to get the unique values.
 * @param {String} colName name of the column from which we are going to pick the unique values.
 * @param {String} tableNameLabel optional label for the table name to include in error messages.
 * @returns {{ok: true, data: Array} || {ok: false, error: {message: String}}} standard response for sync functions.  
 */
export function getUniqueColumnValues(aqTable, colName, tableNameLabel = ""){
  const functionName = 'getUniqueColumnValues';
  // helper function for the validation of the inputs.
  const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});
  const failCatch = (functionName, msg) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${msg ?? 'Unknown error'}`}});
  
  if (!isNonEmptyString(colName)) return fail(`Invalid column name: "${colName}"`); 
  colName = colName.trim();

  // guard optional label
  tableNameLabel = isNonEmptyString(tableNameLabel) ? tableNameLabel.trim() : "";

  let values;
  try{
    values = aqTable
      .select(colName)
      .dedupe()
      .objects()
      .map(d => d[colName]);
    return {ok: true, data: values};
  }catch(err){
    return failCatch(functionName, `Error while getting unique values for column "${colName}" in table "${tableNameLabel}". Original error: ${err?.message ?? 'Unknown error'}`);
  }
};


/**
 * Function to get what we expect as a unique value.
 * @param {aq.Table} aqTable arquero table that we are going to use to get the unique value.
 * @param {String} colName name of the column from which we are going to pick the unique value.
 * @param {Object} filterInstructions column/value pairs used to filter the table.
 * @param {String} tableNameLabel optional label for the table name to include in error messages.
 * @returns {{ok: true, data: *} || {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function getUniqueColumnValueAfterFiltering(aqTable, colName, filterInstructions, tableNameLabel = ""){
  const functionName = 'getUniqueColumnValueAfterFiltering';
  // helper function for the validation of the inputs
  const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});
  const failCatch = (msg) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${msg ?? 'Unknown error'}`}});

  if (!isArqueroTable(aqTable)) return fail(`Invalid Arquero table.`);
  if (!isNonEmptyString(colName)) return fail(`Invalid column name: "${colName}"`);
  if (!isObject(filterInstructions)) return fail(`Invalid filter instructions: "${filterInstructions}"`);

  colName = colName.trim();
  tableNameLabel = isNonEmptyString(tableNameLabel) ? tableNameLabel.trim() : "";

  const tableCols = aqTable.columnNames();
  if (!tableCols.includes(colName)) return fail(`Invalid column name: "${colName}"`);

  const normalizedFilterInstructions = {};
  for (const [filteringCol, filterValue] of Object.entries(filterInstructions)) {
    if (!isNonEmptyString(filteringCol)) return fail(`Invalid column name in filter instructions: "${filteringCol}"`);

    const normalizedCol = filteringCol.trim();
    if (!tableCols.includes(normalizedCol)) return fail(`Invalid column name in filter instructions: "${filteringCol}"`);
    normalizedFilterInstructions[normalizedCol] = filterValue;
  }

  // filter the table
  let filteredTable;
  try{
    filteredTable = filterTableByColumns(aqTable, normalizedFilterInstructions);
  }catch(err){
    return failCatch(err?.message ?? "Unknown error");
  }

  // get the unique value after filtering
  try{
    const uniqueValues = unwrapSync(getUniqueColumnValues(filteredTable, colName, tableNameLabel));
    if (uniqueValues.length === 0) return fail(`No unique values found for column "${colName}" in table "${tableNameLabel}"`);
    if (uniqueValues.length > 1) return fail(`Multiple unique values found for column "${colName}" in table "${tableNameLabel}"`);
    return {ok: true, data: uniqueValues[0]};
  }catch(err){
    return failCatch(err?.message ?? "Unknown error");
  }

};