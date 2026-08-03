// script with database operations from the logs.
import * as utils from '../../utils.js'; 
import * as typeUtilities from '../../utilities/type_utilities.js';      
import { allOperationTypes, allMutableOperationTypes } from '../generation/all_operation_types.js';
import { isCommitableOperation } from '../../utilities/operation_utilities.js';

/**
 * Function to generate UPDATE, INSERT, DELETE query params (sql + params) for a logger operation of kind "set-cell", "insert-row", "remove-row".
 *
 * Uses schema keys to build WHERE, and updates only payload.colKey.  
 * (colKey is the column where the value that is going to be modified is located)
 * 
 * Function will return an array that contains the query params for the operation, since in the case of joined tables, we can have multiple query 
 * params for the same operation. The tables that are not joined, are calculated and they return a single query params. But in order to cover
 * both cases, we wrap it in an array.
 * 
 * @param {object} operation logger operation (expects kind="set-cell", "insert-row", "remove-row")
 * @param {object} tablesInformation tablesInformation resultant from reading the tables_information.json
 * @returns {Promise<{ok:boolean, data?:Array<{sql:string, params:any[]>}, error?:{message:string}}>}
 */
export async function getQueryParamFromOperation(operation, tablesInformation) {
  // helper function for the failing and return 
  const fail = (msg) => ({ ok: false, error: { message: `Error in [getQueryParamFromOperation]: ${msg}` } });
  try {
    // validate operation
    if (!operation || typeof operation !== "object") return fail("operation must be an object.");

    // check tables inside the operation
    if (!tablesInformation?.tables || typeof tablesInformation.tables !== "object") return fail("tablesInformation.tables is missing or invalid.");

    // get the operation kind
    let { 
      kind, 
      commitable = true, 
      isJoinedTable, 
      tableId
    } = operation;
    
    // guard the commitable and the isJoined because they are the ones that rule actually
    if (!typeUtilities.isBoolean(commitable)) return fail(`operation.commitable must be a boolean.`);
    if (!typeUtilities.isBoolean(isJoinedTable)) return fail(`operation.isJoinedTable must be a boolean.`);

    // check the kind 
    if (typeof kind !== 'string') return fail(`operation.kind must be a string included in allOperationTypes.`);
    
    // trim for safety
    kind = kind.trim();
    
    // check the length
    if (kind.length === 0) return fail(`operation.kind must be a non-empty string included in allOperationTypes.`);

    // check kind of operation
    if (!allOperationTypes.has(kind)) return fail("operation.kind must be included in allOperationTypes.");
    // check if the kind is a mutable operation type.
    if (!allMutableOperationTypes.has(kind)) return fail(`operation.kind '${kind}' is not a mutable operation type (not included in allMutableOperationTypes), so it cannot be transformed into a query.\nValid operations are ${[...allMutableOperationTypes].join(" ,")}`);

    // get the payload and check that it has the needed mutable-operation data.
    const payload = operation.payload;
    // check that it is an object 
    if (!typeUtilities.isObject(payload)) return fail(`operation.payload must be an object.`);
    // check if the payload is not empty 
    if (Object.keys(payload).length === 0) return fail(`operation.payload can't be an empty object.`);

    // if it is a joined table, we cannot calculate the query params from the operation since we don't have enough info
    // in this cases, I save the query params directly in the payload of the operation when the operation is generated.
    if (isJoinedTable){    
      // de-structure the payload to get the queryParamsArray.
      let {
        queryParamsArray = []
      } = payload; 

      // check that it is an array.
      if (!Array.isArray(queryParamsArray)) return fail(`operation.payload.queryParamsArray must be an array of queryParams objects {sql, params} if operation.isJoinedTable is true.`);
      // get the length before the filtering
      const originalLength = queryParamsArray.length;
      // filter the queryParamsArray to keep only the valid queryParams objects
      queryParamsArray = queryParamsArray.filter(qp => typeUtilities.isValidQueryParams(qp));
      // check if the length is the same 
      if (queryParamsArray.length !== originalLength) return fail(`operation.payload.queryParamsArray for operation with opId ${operation.opId} has some invalid queryParams objects. Each element of queryParamsArray must be an object with shape {sql: string, params: array}.`);
      // if it is a joined table, we just return the queryParamsArray from the payload without doing any transformation since they are already queryParams objects.
      return { ok: true, data: queryParamsArray };
    }; 

    // get the objectColumnNames from the payload (COMMON IN ALL MUTABLE OPERATIONS, FOR INSERTS is used as the insertion row and for the rest as a filter).
    let objectColumnsValues = payload.objectColumnsValues; 
    // check the objectColumnsValues
    if (!typeUtilities.isObject(objectColumnsValues) || Object.keys(objectColumnsValues).length === 0) return fail(`objectColumnsValues must be a valid non-empty object that contains the key-values of the row where the operation has to be done.`);

    // get the columns of the table and ch
    const rowColumns = Object.keys(objectColumnsValues);
    // get the tablename.
    let dbTableName; 
    // get the tablename from the function.
    try{
      // get the database tableName from the columns, checking in the tablesInformation variable.
      dbTableName = utils.unwrapSync(utils.getTableNameFromColumns(rowColumns, tablesInformation));
      // check database tableName 
      if (!dbTableName || typeof dbTableName !== "string") return fail(`cannot detect database table name from the columns present in the operation payload.objectColumnsValues.`);
      
    }catch(err){
        return {ok: false, error: { message: `Error caught in [getQueryParamsFromOperation]: ${err?.message?? 'Unknown error.'}` }};
    }

    // get the table definition (rows, keys, views).
    const tableDef = tablesInformation.tables[dbTableName];
    // check that tableDef is a valid object.
    if (!typeUtilities.isObject(tableDef)) return fail(`${dbTableName} is not a key in tablesInformation.tables.`);

    // get the schema columns (will be used to map the values) key -> datatype
    const schemaCols = tableDef.columns || {};
    // check if it is a valid object
    if (!typeUtilities.isObject(schemaCols) || Object.keys(schemaCols).length === 0) return fail(`schemaCols must be a valid non-empty object`);

    // allowed cols will be all the columns in the definition basically.
    const allowedCols = Object.keys(schemaCols);

    // declare a variable to store the mapped objectColumnsValues
    let mappedObjectColumnsValues;
    // map the object columns values to what the schemaCols says.
    try{
      // iterate over the objectColumnsValues
      let entries = Object.entries(objectColumnsValues); 
      // filter the values that couldn't be mapped (undefined) just in case. Not required, but just for safety and to be sure.
      entries = entries.filter(([key, _]) => allowedCols.includes(key));
      // map the values to the correct types
      entries = entries.map(([key, value]) => [key, utils.unwrapSync(typeUtilities.mapValueToType(value, schemaCols[key]))]);
      // create the object from the entries.
      mappedObjectColumnsValues = Object.fromEntries(entries);
      
    }catch(err){
      return {
        ok: false, 
        error: {
          message: `Error caught in [getQueryParamFromOperation]: ${err?.message?? "Unknown error."}`
        }
      }
    }

    // define the query params
    let queryParam, options; 
    // switch and return a query on each case.
    switch(kind){
      // set-cell operations will be transformed into UPDATE statements.
      case 'set-cell': {
        // de-couple the operation
        const setCellPayload = operation.payload ?? {};

        // validate the payload just in case
        if (!typeUtilities.isObject(setCellPayload)) return fail(`operation.payload must be a valid object`); 

        // decouple the payload
        let {
          colKey,     // usually td.dataset.col  (column name)
          newValue,
        } = setCellPayload; 

        // validate the fields
        if (!colKey || typeof colKey !== "string") return fail("payload.colKey must be a valid string.");
        if (newValue === undefined) return fail("payload.newValue must be defined.");
        // trim for safety
        colKey = colKey.trim();
        // check the length
        if (colKey.length === 0) return fail("payload.colKey must be a non-empty string.");

        if (!(colKey in schemaCols)) return fail(`payload.colKey '${colKey}' is not a valid column in table '${dbTableName}'.`);

        // build the data
        let data; 
        try{
            let mappedNewValue = utils.unwrapSync(typeUtilities.mapValueToType(newValue, schemaCols[colKey]));
            data = { [colKey]: mappedNewValue };
        }catch(err){
            return {ok: false, error: { message: `Error caught in [getQueryParamFromOperation]: ${err.message? err.message : 'Unknown Error'}` }};
        };    

        // make the options object from the values that we have
        options = {
          tableName: dbTableName, 
          data,
          filters: mappedObjectColumnsValues,
          allowedCols
        }; 

        // check if the function is available on the main.
        if (!window?.api?.db_getUpdateQuery) {
          return fail("window.api.db_getUpdateQuery is not available.");
        }

        // get the query params from the insertion function in the main process
        try{
          queryParam = await utils.unwrap(window.api.db_getUpdateQuery(options));
        }catch(err){
          return {
            ok: false, 
            error: {
              message: `Error caught in [getQueryParamFromOperation]: ${err?.message?? "Unknown error."}`
            }
          }
        }

        break;
      }

      // insert-row operation will be transformed into an INSERT statment.
      case 'insert-row':
        // de-couple the operation
        options = {
          tableName: dbTableName, 
          data: mappedObjectColumnsValues,
          allowedCols
        }; 
        
        // check that the function is in the main
        if (!window?.api?.db_getInsertQuery) {
          return fail("window.api.db_getInsertQuery is not available.");
        }

        // try to get the query params from the insertion function in the main process
        try{
          queryParam = await utils.unwrap(window.api.db_getInsertQuery(options));
        }catch(err){
          return {
            ok: false, 
            error: {
              message: `Error caught in [getQueryParamFromOperation]: ${err?.message?? "Unknown error."}`
            }
          };
        }; 

        break;
      
      // remove-row operation will be transformed into a DELETE statement.
      case 'remove-row': 
        // de-couple the operation
        options = {
          tableName: dbTableName,
          filters: mappedObjectColumnsValues,
          allowedCols
        }; 

        // check that the function is in the main
        if (!window?.api?.db_getDeleteQuery) {
          return fail("window.api.db_getDeleteQuery is not available.");
        }; 

        // try to get the query params from the deletion function in the main process
        try{
          queryParam = await utils.unwrap(window.api.db_getDeleteQuery(options));
        }catch(err){
          return {
            ok: false,
            error: {
              message: `Error caught in [getQueryParamFromOperation]: ${err?.message?? "Unknown error."}`
            }
          };
        }; 

        break; 

      default:
        return fail(`operation.kind '${kind}' is not recognized as a mutable operation that required database update/insertion/deletion.`); 
    }; 

    // Basic response validation of the query params(adjust if your IPC returns a different shape)
    if (
      !queryParam ||
      typeof queryParam !== "object" ||
      typeof queryParam.sql !== "string" ||
      queryParam.sql.trim().length === 0 ||
      !Array.isArray(queryParam.params)
    ) return fail(`Invalid query params returned for operation kind '${kind}', expected {sql, params}`);
    
    // otherwise, we just return the query params.
    return { ok: true, data: [queryParam]};

  } catch (err) {
    return {
      ok: false,
      error: { message: `Error caught in [getQueryParamFromOperation]: ${err?.message ?? "Unknown error"}` }
    };
  }
}; 


/**
 * From an operation buffer, builds all UPDATE query params for a given tableId.
 *
 * Steps:
 * 1) keep only mutable kinds
 * 2) keep only tableId === tableId
 * 3) build query params for each operation
 * 4) return an array of query params ({query/sql, params}) for all the mutable operations registered for that tableId.
 *
 * @param {Array} operationBuffer buffer with all of the operations logged in the UI. 
 * @param {object} tablesInformation tablesInformation resultant from reading the tables_information.json.
 * @param {string} tableId Id of the table we want to get the queries for the mutable tables changes.
 * @returns {Promise<{ok:boolean, data?:object{op, queryParamsArray:Array<{sql:string, params:Array}>|null}[]} | {ok: false, error?:{message:string}}>} standard format but as a promise,
 * since we call the async window.api functions in order to get the query {sql, params} for each operation.
 */
export async function getQueryParamsByTableId(operationBuffer, tablesInformation, tableId) {
  // helper function for the failing scenarios
  const fail = (msg) => ({ ok: false, error: { message: `Error in [getQueryParamsByTableId]: ${msg?? 'Unknown error.'}` } });

  try {
    // check operationBuffer
    if (!Array.isArray(operationBuffer)) return fail(`operationBuffer must be an array.`);

    // check tablesInformation
    if (!tablesInformation || typeof tablesInformation !== "object") return fail(`tablesInformation must be an object.`);

    // check tableId
    if (!tableId || typeof tableId !== "string") return fail(`tableId must be a string.`);

    tableId = tableId.trim();
    if (tableId.length === 0) return fail(`tableId must be a non-empty string`);

    // filter operationBuffer by mutable kind, preserving non-commitable operations for local state updates.
    let bufferByKind = utils.unwrapSync(utils.filterOperationBuffer(operationBuffer, allMutableOperationTypes, 'kind'));

    // filter operationBuffer by tableId
    const bufferByTableId = utils.unwrapSync(utils.filterOperationBuffer(bufferByKind, tableId, "tableId"));
  
    // early return if no operations
    if (bufferByTableId.length === 0) return { ok: true, data: [] };

    // build the queries {sql, params} grouped by operation and push them into an array
    const opQueryParams = [];

    for (const operation of bufferByTableId) {
      let queryParamsArray;
      try {
        // de-structure the operation to get if the operation is applied to a joined table or not.
        let {
          isJoinedTable = false,
          payload = {}
        } = operation; 

        // guard the de-structuring of the parameter.
        if (!typeUtilities.isBoolean(isJoinedTable)) return fail(`operation.isJoinedTable must be a boolean if present.`);
        if (!typeUtilities.isObject(payload)) return fail(`operation.payload must be an object if present.`);
        
        const isCommitable = isCommitableOperation(operation);
        if (!isCommitable) {
          opQueryParams.push({ op: operation, queryParamsArray: null });
          continue;
        }

        // getQueryParamFromOperation returns { ok, data:[{sql, params}], error }
        queryParamsArray = utils.unwrapSync(await getQueryParamFromOperation(operation, tablesInformation));
      } catch (err) {
        return {
          ok: false, 
          error: { 
            message: `Error caught in [getQueryParamsByTableId]: failed building query for one operation: ${err?.message ?? "Unknown error"}` }
      };
      }

      if (!Array.isArray(queryParamsArray)) return fail(`getQueryParamFromOperation must return an array of queryParams.`);

      // validate the shape of the returned query params.
      for (const queryParam of queryParamsArray) {
        if (!typeUtilities.isValidQueryParams(queryParam)) return fail(`each generated queryParam must be an object with shape {sql: string, params: array}.`);
      }
      
      // push the query params array grouped by operation for later execution.
      opQueryParams.push({ op: operation, queryParamsArray: [...queryParamsArray] });
    }

    // return the array with all query statements grouped by operation [{op, queryParamsArray:[{sql, params}, ...]}, ...]
    return { ok: true, data: opQueryParams };

  } catch (err) {
    return {
      ok: false,
      error: { message: `Error caught in [getQueryParamsByTableId]: ${err?.message ?? "Unknown error"}` }
    };
  }
};
