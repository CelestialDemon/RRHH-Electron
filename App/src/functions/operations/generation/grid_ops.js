import {
  isNonEmptyString,
  isObject,
  isBoolean
} from "../../utilities/type_utilities.js";

/**
 * 
 * Function to create an operation for setting a grid cell value.
 *
 * Operation log should have the row and the column to be able to query the cell, instead of setting up an id for each cell.).
 * 
 * @param {String} groupId Id of the register log.
 * @param {String|Number} opId Id of the operation in the register log.
 * @param {String} gridId Id of the grid that will get the register modified.
 * @param {String} rowKey Key number of the row modified '_id'. 
 * @param {String} colKey Key string of the column modified.
 * @param {*} oldValue Previous value before modification.
 * @param {*} newValue New value that will be inserted.
 * @param {object} objectColumnsValues Object with the column-value of the row for the easier querying of the operation.
 * @param {Boolean} commitable Boolean that indicates if the operation is commitable or not, default true.
 * @returns {Object|null} Operation object or null if inputs are invalid.
 */
export function makeSetGridCellValueOp(
  groupId,
  opId,
  gridId,
  rowKey,
  colKey,
  oldValue,
  newValue,
  objectColumnsValues,
  commitable = true
) {

  if (!isNonEmptyString(groupId)) return null;
  if (!isNonEmptyString(gridId)) return null;
  if (!isNonEmptyString(rowKey)) return null;
  if (!isNonEmptyString(colKey)) return null;
  if (!isObject(objectColumnsValues) || Object.keys(objectColumnsValues).length === 0) return null;
  if (opId == null) return null;

  // guard the commitable parameter to be a boolean
  if (!isBoolean(commitable)) commitable = true;

  // If value didn’t change, no-op, because there is no change to log.
  if (oldValue === newValue) return null;

  groupId = groupId.trim();
  gridId = gridId.trim();
  rowKey = rowKey.trim();
  colKey = colKey.trim();

  return {
    kind: 'set-grid-cell-value',
    gridId,
    groupId,
    opId,
    commitable,
    payload: {
      rowKey,
      colKey,
      oldValue,
      newValue,
      objectColumnsValues
    },
  };
};
