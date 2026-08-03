// filter_ops.js
// helper for the filter operations.

/**
 * Function to set filters to the right table from the click or selection on the left table. 
 * @param {String} groupId Id of the group of inserted operations (used to keep the operation atomic x operations in 1 for undo or redo).
 * @param {String} value value to filter the field by.
 * @param {string} sourceTableId Id of the table that applies the filter over the other, by a selection or by whatever it may be.  
 * @param {string} targetTableId Id of the table the filter is applied to.
 * @param {string} targetColumn Column at which the filter is applied. (check if it is has or contains).
 * @returns {object} operation to log.    makeSetLeftClickDefaultFilterOp (old name). 
 */
export function makeSetCellFilterToTargetTableOp(groupId, opId, sourceTableId, targetTableId, value, raw, targetColumn) {
// export function makeSetFilterOperationTableToTable(groupId, value, tablesInformation) {
  if (groupId == null) return null;
  if (opId == null) return null;
  if (sourceTableId == null) return null;
  if (targetTableId == null) return null;
  if (targetColumn == null) return null;
  if (value == null) return null;
  if (raw == null) return null;

  return {
    kind: 'set-filter',
    tableId: targetTableId,   // table to which the filter is applied.
    groupId,
    opId,
    payload: {
      targetTableId, 
      sourceTableId,
      field: targetColumn,
      value,
      raw
    },
  };
}


/**
 * Function to remove the filter on the default column value.
 * @param {String} groupId Id of the group of inserted operations (used to keep the operation atomic x operations in 1 for undo or redo).
 * @param {String} sourceTableId Id of the table that applies the filter over the other, by a selection or by whatever it may be.  
 * @param {String} targetTableId Id of the table the filter is applied to.
 * @param {String} targetColumn Column at which the filter is applied. (check if it is has or contains).
 * @returns {object} operation to log.
 */
export function makeRemoveCellFilterToTargetTableOp(groupId, opId, sourceTableId, targetTableId, targetColumn) {
  if (groupId == null) return null;
  if (opId == null) return null;
  if (sourceTableId == null) return null;
  if (targetTableId == null) return null;
  if (targetColumn == null) return null;

  return {
    kind: 'remove-filter',
    tableId: targetTableId,
    groupId,
    opId,
    payload: {
      sourceTableId,
      targetTableId,
      field: targetColumn
    },
  };
}


/**
 * Function to apply general filter.
 * @param {String} groupId Id of the group of inserted operations (used to keep the operation atomic x operations in 1 for undo or redo).
 * @param {String} targetTableId Id of the table we will apply the filter to.
 * @param {String} field Field will generally be _search, but we can put it as a variable. default field to search.
 * @param {String} value .contains() applied to '_search' field.
 * @returns {object} log operation to keep track off. This is important. 
 */
export function makeSetFilterOp(groupId, opId, targetTableId, raw, field = "_search") {

  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (field == null) return null;
  if (opId == null) return null;
  if (raw == null) return null;

  const value = String(raw).trim().toLowerCase();

    // We need the raw because in case we undo crtl+Z or redo, we have to set that value to the filter via the HTML.
    return {
        kind: 'set-filter',
        tableId: targetTableId,
        groupId,
        opId,
        payload: { 
          field, 
          value, 
          raw},
    };
}


/**
 * Function to remove a general filter from a specific column.
 *
 * 
 * 
 * @param {String} groupId Id of the group of inserted operations (used to keep the operation atomic x operations in 1 for undo or redo).
 * @param {Number} opId id of the operation we are going to log.
 * @param {String} targetTableId Id of the table we will apply the filter to.
 * @param {String} field Field will generally be _search, but we can put it as a variable. 
 * @returns {object} log operation to keep track off. This is important. 
 */
export function makeRemoveFilterOp(groupId, opId, targetTableId, field = "_search") {
  
  // check the variables
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (field == null) return null;
  if (opId == null) return null;

  return {
      kind: 'remove-filter',
      tableId: targetTableId,
      groupId,
      opId,
      payload: { field },
  };
}; 


/**
 * Function to select the filters and put them on their place actually, making this would be really nice.
 * @param {string} groupId Id of the group of inserted operations (used to keep the operation atomic x operations in 1 for undo or redo).
 * @param {string} targetTableId Id of the table we are going to apply the transformations to.
 * @param {Array} columnList List with the columns that we want to see. 
 * @returns 
 */
export function makeColumnFilterOp(groupId, opId, targetTableId, columnList){

  if (columnList == null) return null;
  if (targetTableId == null) return null;
  if (groupId == null) return null;
  if (opId == null) return null;

  const visibleCols = [...columnList]; 

  // trim for safety
  groupId = groupId.trim();
  targetTableId = targetTableId.trim();

  return {
    kind: 'column-filter', 
    tableId: targetTableId,
    groupId, 
    opId,
    payload: {
      visibleCols
    }
  }
  
}; 



