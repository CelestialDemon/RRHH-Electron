// ops.js (or wherever the other op factories live)
// log the operations that generate a mutation process on the table. 
// manual cell modifications and commit changes will unleash this.

import {isObject, isNumeric, isBoolean} from "../../../functions/utilities/type_utilities.js";

/**
 * Function to register manual modifications of the table.
 * @param {String} groupId Id of the register log.
 * @param {String} opId Id of the operation in the register log.
 * @param {String} targetTableId Id of the table that will get the register modified.
 * @param {String} rowKey Key number of the row modified '_id'. 
 * @param {String} colKey Key string of the column modified.
 * @param {String} oldValue Previous value before modification.
 * @param {String} newValue New value that will be inserted.
 * @param {object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * @param {Boolean} commitable Boolean that indicates if the operation is commitable or not, default true.
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeSetCellValueOp(
  groupId,
  opId,
  targetTableId,
  rowKey,
  colKey,
  oldValue,
  newValue,
  objectColumnsValues, 
  commitable = true
) {

  // make some validations just in case and return null if they are not passed.
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (rowKey == null) return null;
  if (colKey == null) return null;
  if (objectColumnsValues == null || Object.keys(objectColumnsValues).length === 0) return null;
  if (opId == null) return null;

  // guard the commitable parameter to be a boolean
  if (!isBoolean(commitable)) commitable = true;

  // If value didn’t change, no-op, because there is no change to log.
  if (oldValue === newValue) return null;

  return {
    kind: 'set-cell',
    tableId: targetTableId,
    groupId,
    opId,
    isJoinedTable: false,
    commitable,
    payload: {
      rowKey,     // usually tr.dataset.row
      colKey,     // usually td.dataset.col
      oldValue,
      newValue,
      objectColumnsValues
    },
  };
};


/**
 * Function to register the removal of a row in the table.
 * 
 * @param {String} groupId Id of the register log.
 * @param {String} targetTableId Id of the table that will get the register modified.
 * @param {Object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * 
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeRemoveRowOp(
  groupId,
  opId, 
  targetTableId,
  objectColumnsValues
){
  // validate some of the inputs and otherwise just return null.
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (objectColumnsValues == null) return null;
  if (opId == null) return null;

  // check for the emptiness of the object.
  if (Object.keys(objectColumnsValues).length === 0) return null;

  return {
    kind: 'remove-row', 
    tableId: targetTableId,
    groupId,
    opId,
    isJoinedTable: false,       // this parameter tells me that the table is a database table and that I can freely query it for modifications (NOT a JOIN, etc...)
    payload: {
      objectColumnsValues, 
      columns: Object.keys(objectColumnsValues), 
      oldValues: Object.values(objectColumnsValues)
    }
  };
};


/**
 * Function to register the insertion of a row in the table.
 * 
 * @param {String} groupId Id of the register log.
 * @param {String} opId Id of the operation in the register log.
 * @param {String} targetTableId Id of the table that will get the register modified.
 * @param {Object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * @param {Boolean} commitable Boolean that indicates if the operation is commitable or not, default true.
 * 
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeInsertRowOp(
  groupId,
  opId,
  targetTableId,
  objectColumnsValues,
  commitable = true
){
  // validate some of the inputs and otherwise just return null.
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (objectColumnsValues == null) return null;
  if (opId == null) return null;

  // guard the commitable parameter to be a boolean
  if (!isBoolean(commitable)) commitable = true;

  // SHOULD I CHECK FOR THE EMPTINESS OF THE OBJECT? 
  if (Object.keys(objectColumnsValues).length === 0) return null;

  return {
    kind: 'insert-row', 
    tableId: targetTableId,
    groupId, 
    opId,
    isJoinedTable: false, 
    commitable,
    payload: {
      objectColumnsValues, 
      columns: Object.keys(objectColumnsValues), 
      newValues: Object.values(objectColumnsValues)
    }
  };
};


/**
 * Function to register manual modifications of the table.
 * Operations over composed tables cannot be automatically generated from the SELECT, UPDATE, INSERT generator, so 
 * we need the queryParams array with all the queries to perform for this specific operation.
 * 
 * @param {String} groupId Id of the register log.
 * @param {String} targetTableId Id of the table that will get the register modified.
 * @param {String} rowKey Key number of the row modified '_id'. 
 * @param {String} colKey Key string of the column modified.
 * @param {String} oldValue Previous value before modification.
 * @param {String} newValue New value that will be inserted.
 * @param {object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * @param {Boolean} commitable Boolean that indicates if the operation is commitable or not, default true.
 * 
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeSetCellValueOpForComposedTable(
  groupId,
  opId,
  targetTableId,
  rowKey,
  colKey,
  oldValue,
  newValue,
  objectColumnsValues,
  queryParamsArray,          // array with the queryParams {sql: "", params: []} that have to be commited after performing the operation.
  commitable = true
) {

  // make some validations just in case and return null if they are not passed.
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (rowKey == null) return null;
  if (colKey == null) return null;
  if (objectColumnsValues == null || Object.keys(objectColumnsValues).length === 0) return null;

  // guard the commitable parameter to be a boolean
  if (!isBoolean(commitable)) commitable = true;
  if (opId == null) return null;

  // If value didn’t change, no-op, because there is no change to log.
  if (oldValue === newValue) return null;

  return {
    kind: 'set-cell',
    tableId: targetTableId,
    groupId,
    opId,
    isJoinedTable: true,
    commitable,
    payload: {
      rowKey,     // usually tr.dataset.row
      colKey,     // usually td.dataset.col
      oldValue,
      newValue,
      objectColumnsValues,
      queryParamsArray
    },
  };
};


/**
 * Function to register the removal of a row in the table.
 * Operations over composed tables cannot be automatically generated from the SELECT, UPDATE, INSERT generator, so 
 * we need the queryParams array with all the queries to perform for this specific operation.
 * 
 * @param {String} groupId Id of the register log.
 * @param {String} targetTableId Id of the table that will get the register modified.
 * @param {Object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * @param {Array} queryParamsArray Array with the queryParams {sql: "", params: []} that have to be committed after performing the operation.
 * 
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeRemoveRowOpForComposedTable(
  groupId,
  opId, 
  targetTableId,
  objectColumnsValues,
  queryParamsArray          // array with the queryParams {sql: "", params: []} that have to be commited after performing the operation. 
){
  // validate some of the inputs and otherwise just return null.
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (objectColumnsValues == null) return null;
  if (opId == null) return null;

  // check for the emptiness of the object.
  if (Object.keys(objectColumnsValues).length === 0) return null;

  return {
    kind: 'remove-row', 
    tableId: targetTableId,
    groupId,
    opId,
    isJoinedTable: true,       // this parameter tells me that the table is a database table and that I can freely query it for modifications (NOT a JOIN, etc...)
    payload: {
      objectColumnsValues, 
      columns: Object.keys(objectColumnsValues), 
      oldValues: Object.values(objectColumnsValues),
      queryParamsArray
    }
  };
};


/**
 * Function to register the insertion of a row in the table.
 * Operations over composed tables cannot be automatically generated from the SELECT, UPDATE, INSERT generator, so 
 * we need the queryParams array with all the queries to perform for this specific operation.
 * 
 * @param {String} groupId Id of the register log.
 * @param {String} targetTableId Id of the table that will get the register modified.
 * @param {Object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * @param {object[]} queryParamsArray array that contains all the queryParams for the sql performing operations.
 * @param {string} queryParamsArray[].sql string with the sql query to perform. May contains placeholders '?' for the params.
 * @param {Array} queryParamsArray[].params array with the params to replace the placeholders in the sql string.
 * @param {Boolean} commitable Boolean that indicates if the operation is commitable or not, default true.
 *  
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeInsertRowOpForComposedTable(
  groupId,
  opId,
  targetTableId,
  objectColumnsValues,
  queryParamsArray,          // array with the queryParams {sql: "", params: []} that have to be commited after performing the operation.
  commitable = true
){
  // validate some of the inputs and otherwise just return null.
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (objectColumnsValues == null) return null;
  if (opId == null) return null;
  
  // guard the commitable parameter to be a boolean
  if (!isBoolean(commitable)) commitable = true;

  // SHOULD I CHECK FOR THE EMPTINESS OF THE OBJECT? 
  if (Object.keys(objectColumnsValues).length === 0) return null;

  return {
    kind: 'insert-row', 
    tableId: targetTableId,
    groupId, 
    opId,
    isJoinedTable: true, 
    commitable,
    payload: {
      objectColumnsValues, 
      columns: Object.keys(objectColumnsValues), 
      newValues: Object.values(objectColumnsValues),
      queryParamsArray
    }
  }
}; 