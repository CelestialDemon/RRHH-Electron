// style_ops.js
// helper for the style operations. 

/**
 * Function to log a set-style operation to set a class to a row.
 * @param {String} groupId Id of the group of insertions. 
 * @param {Number} opId Id of the operation that we will register.
 * @param {string} targetTableId html table object with attributes. 
 * @param {String | Number} rowKey tr element we are going to set the style to.
 * @param {String} className CSS class to apply to the row (default "selected").
 * @returns {object | null} with the style operation log.
 */
export function makeSetRowStyleOp(groupId, opId, targetTableId, rowKey, className = "selected") {
  
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (rowKey == null) return null;
  if (className == null) return null;
  if (opId == null) return null;

  // return the log operation. 
  return {
    kind: 'set-style',
    tableId: targetTableId, 
    opId,
    groupId,
    payload: {
      scope: 'row',
      tableId: targetTableId,
      rowKey,
      className,
    },
  };
};

/**
 * Function to log the operation of removing a style from a row.
 * Log operation to remove a CSS class from a row (by rowKey, not DOM).
 *
 * @param {String} groupId Id of the group of inserted operations.
 * @param {Number} opId Id of the operation that we will register.
 * @param {String} targetTableId Id of the table where the style is removed.
 * @param {String|Number} rowKey Row identifier (Tabulator index, e.g. "_id").
 * @param {String} className CSS class to remove from the row (default "selected").
 * @returns {object|null} operation to log.
 */
export function makeRemoveRowStyleOp(groupId, opId, targetTableId, rowKey, className = "selected") {
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (rowKey == null) return null;
  if (className == null) return null;
  if (opId == null) return null;

  return {
    kind: "remove-style",
    tableId: targetTableId,
    opId,
    groupId,
    payload: {
      scope: "row",
      tableId: targetTableId,
      rowKey,
      className,
    },
  };
};


/**
 * Function to log a set-style operation to set a class to a data cell.
 * @param {String} groupId Id of the group of insertions.
 * @param {Number} opId Id of the operation that we will register.
 * @param {string} targetTableId Id of the table we are applying the style to.
 * @param {String|Number} rowKey Row identifier (Tabulator row index, e.g. "_id").
 * @param {string} colKey Column field identifier (Tabulator column field, e.g. "ProjectCode").
 * @param {string} className name of the class that we want to give to the cell
 * @returns {object} with the style operation log.
 */
export function makeSetCellStyleOp(groupId, opId, targetTableId, rowKey, colKey, className = "selected") {
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (rowKey == null) return null;
  if (colKey == null) return null;
  if (className == null) return null;
  if (opId == null) return null;

  return {
    kind: "set-style",
    tableId: targetTableId,
    opId,
    groupId,
    payload: {
      scope: "cell",
      tableId: targetTableId,
      rowKey,
      colKey,
      className,
    },
  };
}; 


/**
 * Function to log a set-style operation to set a class to a data cell.
 * @param {String} groupId Id of the group of insertions.
 * @param {Number} opId Id of the operation that we will register.
 * @param {string} targetTableId Id of the table we are applying the style to.
 * @param {String|Number} rowKey Row identifier (Tabulator row index, e.g. "_id").
 * @param {string} colKey Column field identifier (Tabulator column field, e.g. "ProjectCode").
 * @returns {object} with the style operation log.
 */
export function makeRemoveCellStyleOp(groupId, opId, targetTableId, rowKey, colKey, className = "selected") {
  if (groupId == null) return null;
  if (targetTableId == null) return null;
  if (rowKey == null) return null;
  if (colKey == null) return null;
  if (className == null) return null;  
  if (opId == null) return null;

  return {
    kind: "remove-style",
    tableId: targetTableId,
    opId,
    groupId,
    payload: {
      scope: "cell",
      tableId: targetTableId,
      rowKey,
      colKey,
      className
    },
  };
}; 