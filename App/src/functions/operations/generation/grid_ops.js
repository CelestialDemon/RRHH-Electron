import {
  isNonEmptyString,
  isObject,
  isBoolean
} from "../../utilities/type_utilities.js";

const toTrimmedString = (value) => String(value).trim();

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


/**
 *
 * Function to create an operation for setting a grid filter.
 *
 * Operation log should have the filter instructions upon the field where we want to apply the filter on.
 * includeFields determines whether matching field values are included or excluded.
 *
 * Example:
 * {_id: new Set(['employee_1/004', 'employee_2/005'])}
 * If includeFields is true, rows whose _id is in the Set are kept. Otherwise,
 * rows whose _id is in the Set are excluded.
 *
 * @param {String} groupId Id of the register log.
 * @param {String|Number} opId Id of the operation in the register log.
 * @param {String} gridId Id of the grid that will get the register modified.
 * @param {Object<String, Set<any>>} filterInstructions Field-to-values instructions.
 * @param {Boolean} includeFields Whether matching field values should be included.
 *
 * @returns {Object} operation
 */
export function makeSetGridFilterOp(
  groupId,
  opId,
  gridId,
  filterInstructions,
  includeFields = true
){
  if (!isNonEmptyString(groupId)) return null;
  if (opId == null) return null;
  if (typeof opId === 'string' && !isNonEmptyString(opId)) return null;
  if (typeof opId !== 'string' && (typeof opId !== 'number' || !Number.isFinite(opId))) return null;
  if (!isNonEmptyString(gridId)) return null;
  if (!isBoolean(includeFields)) return null;
  if (!isObject(filterInstructions)) return null;

  const instructionEntries = Object.entries(filterInstructions);
  if (instructionEntries.length === 0) return null;
  if (instructionEntries.some(([field, values]) => !isNonEmptyString(field) || !(values instanceof Set))) {
    return null;
  }

  // trim the variables for safety
  groupId = groupId.trim();
  if (typeof opId === 'string') opId = opId.trim();
  gridId = gridId.trim();

  const op = {
    kind: 'set-grid-filter',
    gridId,
    groupId,
    opId,
    payload: {
      filterInstructions,
      includeFields
    }
  };

  return op;
};


/**
 * Function to create an operation for clearing a grid filter.
 *
 * @param {String} groupId Id of the register log.
 * @param {String|Number} opId Id of the operation in the register log.
 * @param {String} gridId Id of the grid that will get the register modified.
 * @returns {Object} operation
 */
export function makeClearGridFilterOp(
  groupId,
  opId,
  gridId
){
  if (!isNonEmptyString(groupId)) return null;
  if (opId == null) return null;
  if (typeof opId === 'string' && !isNonEmptyString(opId)) return null;
  if (typeof opId !== 'string' && (typeof opId !== 'number' || !Number.isFinite(opId))) return null;
  if (!isNonEmptyString(gridId)) return null;

  // trim the variables for safety
  groupId = groupId.trim();
  if (typeof opId === 'string') opId = opId.trim();
  gridId = gridId.trim();

  return {
    kind: 'clear-grid-filter',
    gridId,
    groupId,
    opId
  };
};



/**
 * Function to generate a grid creation operation from a callback.
 * This would allow us to keep the state all the time.
 * Handler should get the registry to be able to execute the callback.
 * Should be handled over the undo and redo callbacks.
 *
 * Example of usage:
 * For example, the comptence matrix is not assigned to any table, as a view to absolutely any table, it just has a gridId and it is generated by a callback.
 * We will generate the operation and create the grid. If the grid is created successfully we will push the operation to the tablesStates.
 * History rendering orchestrators should be able to handle it.
 *
 *  IMPORTANT: This function is to log the generation of a grid that is completely independent of any table or other UI elements.
 *
 * @param {String} groupId id of the group to which this operation belongs to.
 * @param {String} opId id of the group to which opId operation belongs to.
 * @param {String} gridId id of the grid element to be created (assigned to the registry)
 * @param {String} containerId id of the element to which the rendered grid will be appended to.
 * @param {Function} callback function to execute for the grid creation.
 * @param {Array<any>} args arguments to be passed to the callback.
 * @param {boolean} standardCallbackReturnFormat indicates whether the callback follows the standard return format ({ok: true, data: ...} || {ok: false, error: ...}).
 *
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for a sync function
 */
export function makeGridCreationOperationFromCallback(groupId, opId, gridId, containerId, callback, args, standardCallbackReturnFormat = true){
    // check the variables
    if (groupId == null) return null;
    if (opId == null) return null;
    if (gridId == null) return null;
    if (containerId == null) return null;
    if (typeof callback !== 'function') return null;
    if (!Array.isArray(args)) return null;
    if (!isBoolean(standardCallbackReturnFormat)) return null;

    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    gridId = toTrimmedString(gridId);
    containerId = toTrimmedString(containerId);
    if (!groupId || !gridId || !containerId) return null;

    return {
        kind: 'create-grid-from-callback',
        gridId,
        groupId,
        opId,
        payload: {
            from: 'callback',
            containerId,
            callback,
            args,
            standardCallbackReturnFormat,
        }
    };
};
