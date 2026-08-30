/**
 * Functions for the moment:
 * 1. uploadTableChangesToDatabase()
 * 2. selectRowAndApplyCellFilters()
 * 3. toggleRowSelectionContext()
 * 4. toggleRowSelection()
 * 5. toggleCellSelection()
 */

import * as utils from '../../utils.js';
import {updateTableOnTablesStates} from "../../operations/application/operation_application.js"; 

// Import style operation loggers.
import {
  makeSetRowStyleOp,
  makeRemoveRowStyleOp,
  makeSetCellStyleOp,
  makeRemoveCellStyleOp,
} from '../../operations/generation/style_ops.js';

// Import filter operation loggers.
import {
  makeSetCellFilterToTargetTableOp, 
  makeRemoveCellFilterToTargetTableOp,
} from '../../operations/generation/filter_ops.js'; 


import {
  makeSetCellValueOp, 
  makeRemoveRowOp
} from '../../operations/generation/mutable_ops.js';

import { isNumeric, isObject, normalizeValue, isTabulatorGrid, isBoolean, resolveElementSpecificOptions, isString, isNonEmptyString, isArqueroTable } from '../../utilities/type_utilities.js';
import { getBaseTablesFromSet } from '../../utilities/table_data_utilities.js';
import { reRenderTable } from '../actions/render_callbacks.js';
import { checkValueInColumnTable, removeRow } from '../../arquero_pipelines.js';
import { getQueryParamFromOperation, getQueryParamsByTableId } from '../../operations/query/query_from_ops.js';
import { removeOpFromBuffer } from '../../utilities/operation_utilities.js';
import { isLeftClick, isRightClick } from '../../utilities/event_utilities.js';
import { runTableHooks } from '../../utilities/hook_utilities.js';

import { commitPendingMutableOpsForTable } from '../actions/commit_callbacks.js';

/**
 * Re-renders loaded base tables affected by target table ids.
 *
 * Selection/filter callbacks can run while a page is still loading dependent
 * hidden base tables. In that case the filter operation can be valid, but the
 * target base table is still null in tablesStates. Skipping unloaded bases keeps
 * the click callback harmless; the later load will render the table normally.
 *
 * @param {Set<string>} targetTableIds Table ids affected by the new operations.
 * @param {object} tablesStates Page table state.
 * @param {object} tableData Page table/view topology.
 * @param {object} registry Grid registry.
 * @param {object} options Render options.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
function reRenderLoadedBaseTables(targetTableIds, tablesStates, tableData, registry, options = {}) {
  const functionName = "reRenderLoadedBaseTables";
  const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

  if (!(targetTableIds instanceof Set)) return fail("targetTableIds must be a Set.");
  if (!isObject(tablesStates)) return fail("tablesStates must be an object.");

  const baseTableIdsForReRender = utils.unwrapSync(getBaseTablesFromSet(targetTableIds, tableData));
  for (const baseTableId of baseTableIdsForReRender) {
    const baseTable = tablesStates[baseTableId];
    if (!isArqueroTable(baseTable)) continue;

    utils.unwrapSync(reRenderTable(baseTable, baseTableId, tablesStates, tableData, registry, options));
  }

  return {ok: true};
}

/**
 * Function to assign as a callback to a table.
 * Function selects new rows + datacells of columns that appear as keys in the filterInstructions object + log style and filter operations.
 * Function selects new rows + datacells ... .... .... ... .... + unselects previously selected rows and datacells + logs filter and style operations.
 * Function unselects the row and datacell if it was previously selected + logs the op.eration.
 * 
 * Tabulator version:
 * - eventArgs is usually [e, row] for rowClick
 * - uses row.select()/row.deselect() + cell.getElement().classList for selected-cell UI
 * - logs operations using rowKey/colKey (not DOM tr/td)
 * 
 * @param {Array} eventArgs array that contains the variables that the default click event will generate.
 * For Tabulator rowClick this is usually [e, row].
 * @param {object} ctx that contains the required variables for the callback.
 * @param {String} ctx.sourceTableId Id of the table that will be the source of the filter application via the selection of the rows.
 * @param {object} ctx.filterInstructions Object that has the has the columnName where the filter should be applied as a key and the targetFilterTableId as a value.
 * @param {object} ctx.tablesStates Object that has the actual value of the data and where we can log the operations.
 * @param {object} ctx.tableData Object that has the information of which tables are base tables and which tables are views.
 * @param {object} ctx.tableClasses Object that has the CSS classes of the tables for the rendering process.
 * @param {object} ctx.options Shared render options. Table-specific options may
 * contain hooks that listen to "afterStyleApplication".
 * {MGFSite: targetFilterTableId, 
 * ProjectCode: targetFilterTableId}
 * If this object is empty, just return. (Operation can't be done).
 * This will generate two operation -> 3 style operations (selection of the row + specific selection of the datacells) + 2 filter operations. 
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>}
 */
export async function selectRowAndApplyCellFilters(eventArgs, ctx) {

  // get the click event and the row from eventArgs
  const [e, row] = Array.isArray(eventArgs) ? eventArgs : [];
  // check the row
  if (!row) return { ok: true };
  // if the closest element is an input, just return silently return
  if (e?.target?.closest?.("input")) return { ok: true };

  // decouple ctx
  const {
    sourceTableId,
    filterInstructions,
    tablesStates,
    tableData, 
    registry,
    tableClasses = {},
    options = {}
  } = ctx ?? {};

  // mandatory args (return error so binder can log it)
  if (!sourceTableId || !filterInstructions || !tablesStates || !tableData) {
    return {
      ok: false,
      error: {
        message: `Error in [selectRowAndApplyCellFilters]: missing mandatory ctx args (sourceTableId, filterInstructions, tablesStates, tableData)`,
      },
    };
  }

  // check filterInstructions
  if (!isObject(filterInstructions)){
    return {
      ok: false,
      error: { message: `Error in [selectRowAndApplyCellFilters]: filterInstructions must be a plain object` },
    };
  }

  // columns to filter on, e.g. ["MGFSite", "ProjectCode"].
  const filterColumns = Object.keys(filterInstructions);
  const filterColSet = new Set(filterColumns);

  if (filterColumns.length === 0) return { ok: true }; // no work to do

  // get Tabulator table
  const table = row.getTable?.();
  // get tableId
  const tableId = table?.element?.id;
  // check the tableId
  if (!tableId) return { ok: true };

  // ensure we only run on the intended source table
  if (tableId !== sourceTableId) return { ok: true };

  // group and ops buffer
  const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const newOps = [];
  const add = (op) => { if (op && Number.isFinite(op.opId)) newOps.push(op); };

  // ---- helpers ----

  /**
   * Helper: clear selection + filters for a given row (style and filtering operation removing logs).
   * Function has to be wrapped with unwrapSync() and inside a try-catch block (or check res.ok in the return).
   * @param {object} row Tabulator RowComponent
   */
  function clearRowSelection(row) {
    // check row
    if (!row) return { ok: true };
    // get rowKey
    const rowKey = row.getIndex?.();
    if (rowKey == null) return { ok: true };

    // if not selected, nothing to clear
    if (!row.isSelected?.()) return { ok: true };

    // deselect row + log
    try { 
      row.deselect?.(); 
    } catch (_) {}

    // get the opId 
    const opId = tablesStates.getOpCounter();
    // validate it is a number
    if (!isNumeric(opId)) return {ok: false, error: {message: `Error in "selectRowAndApplyCellFilters" helper clearRowSelection: invalid opId`}};

    // log row style removal
    add(makeRemoveRowStyleOp(groupId, opId, tableId, rowKey));

    // clear selected cells inside this row
    const cells = Array.isArray(row.getCells?.()) ? row.getCells() : [];
    for (const cell of cells) {
      const el = cell?.getElement?.();
      if (!el || !el.classList?.contains("tabulator-selected")) continue;

      // UI: remove selected class
      try { el.classList.remove("tabulator-selected"); } catch (_) {}

      const colKey = cell.getField?.();
      if (!colKey) continue;

      // get opId 
      const opId = tablesStates.getOpCounter();
      // validate it is a number 
      if (!isNumeric(opId)) return {ok: false, error: {message: `Error in "selectRowAndApplyCellFilters" helper clearRowSelection: invalid opId`}};

      // log style removal
      add(makeRemoveCellStyleOp(groupId, opId, tableId, rowKey, colKey));

      // log filter removal if this cell is one of the filter columns
      if (filterColSet.has(colKey)) {
        const targetTableIds = Array.isArray(filterInstructions[colKey]) ? filterInstructions[colKey] : [filterInstructions[colKey]];
        if (targetTableIds && targetTableIds.length > 0){
          for (const targetTableId of targetTableIds) {
            if (typeof targetTableId === "string" && targetTableId.trim().length > 0) {
              // get the opId 
              const opId = tablesStates.getOpCounter();
              // validate it is a number 
              if (!isNumeric(opId)) return {ok: false, error: {message: `Error in "selectRowAndApplyCellFilters" helper clearRowSelection: invalid opId`}};
              add(makeRemoveCellFilterToTargetTableOp(groupId, opId, sourceTableId, targetTableId, colKey));
            }
          }
        }
      }
    }

    return { ok: true };
  }

  /**
   * Helper: apply selection + cell styles + filters for a given row.
   * Function has to be wrapped with unwrapSync() and inside a try-catch block (or check res.ok in the return).
   * @param {object} row Tabulator RowComponent
   */
  function selectRowAndApplyFilters(row) {
    // check the row
    if (!row) return { ok: true };
    // get the rowKey (from Tabulator) this value will be the value of the field configured in the creation of the grid.
    const rowKey = row.getIndex?.();
    if (rowKey == null) return { ok: true };

    // select row + log
    try { 
      row.select?.(); 
    } catch (_) {}
    add(makeSetRowStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey));

    // get the cells
    const cells = Array.isArray(row.getCells?.()) ? row.getCells() : [];
    // for each cell, if its field is a filter column -> mark selected + log style + log filter
    for (const cell of cells) {
      // get the column of the cell
      const colKey = cell?.getField?.();
      if (!colKey) continue;
      if (!filterColSet.has(colKey)) continue;

      // get table id from the table instructions. 
      const targetTableIds = Array.isArray(filterInstructions[colKey]) ? filterInstructions[colKey] : [filterInstructions[colKey]];
      if (!targetTableIds || targetTableIds.length === 0) continue;
      
      // get the HTML element of the cell to add the class.
      const el = cell.getElement?.();

      // UI selected cell class (your system uses this)
      try { 
        el?.classList?.add?.("tabulator-selected"); 
      } catch (_) {}
      // log style
      add(makeSetCellStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey, colKey));

      // get value to filter by (raw)
      const valueRaw = cell.getValue?.();
      const valueNorm = normalizeValue(valueRaw);

      // log filter set (specific per column)
      for (const targetTableId of targetTableIds) {
        if (typeof targetTableId === "string" && targetTableId.trim().length > 0) {
          add(makeSetCellFilterToTargetTableOp(groupId, tablesStates.getOpCounter(), sourceTableId, targetTableId, valueNorm, valueRaw, colKey));
        }
      }
    }

    return { ok: true };
  }   

  // selection state for clicked row
  const isClickedSelected = !!row.isSelected?.();

  // compute "has any selected cells in clicked row"
  const clickedCells = Array.isArray(row.getCells?.()) ? row.getCells() : [];
  const hasSelectedCells =
    clickedCells.some((c) => {
      const el = c?.getElement?.();
      return !!(el && el.classList?.contains("tabulator-selected"));
    });

  // compute "is only selected row"
  const selectedRows = Array.isArray(table.getSelectedRows?.()) ? table.getSelectedRows() : [];
  const isOnlyRowSelected = selectedRows.length === 1 && selectedRows[0] === row;

  try {
    // Case 1: If row is already selected and it is the only selected row.
    // if row is selected, clicking it again always clears row + any selected cells + filters.
    if (isClickedSelected && isOnlyRowSelected) {
      utils.unwrapSync(clearRowSelection(row));
    }

    // Case 2: If the row is not already selected and it does not have selected cells.
    // if we choose a line that is selected with simple click we will keep removing everything else and select its row + datacell + log all operations.
    else if (isClickedSelected && !hasSelectedCells) {

      // clear all selected rows first
      for (const r of selectedRows) utils.unwrapSync(clearRowSelection(r));

      // select this row + apply filters
      utils.unwrapSync(selectRowAndApplyFilters(row));
    }

    // Case 3: Click on an unselected row.
    else {

      // clear any other selected rows in this table
      for (const r of selectedRows) utils.unwrapSync(clearRowSelection(r));
      // select this row + apply filters
      utils.unwrapSync(selectRowAndApplyFilters(row));
    }

  } catch (err) {
    return {
      ok: false,
      error: {
        message: `Error caught in [selectRowAndApplyCellFilters]: ${err?.message ?? "Unknown error"}`,
      },
    };
  }

  // Register operations (binder guarantees tablesStates.op exists, but we do not re-check as requested)
  if (newOps.length === 0) return { ok: true };
  
  // push the operations
  tablesStates.op.push(...newOps);

  // Run lifecycle hooks after the row/cell style and filter operations are in
  // tablesStates.op. Hook callbacks can inspect the selected rows and operation
  // buffer with the same state the UI now represents.
  await utils.unwrap(runTableHooks(options, tableId, "afterStyleApplication", {
    eventArgs,
    row,
    table,
    tableId,
    sourceTableId,
    filterInstructions,
    operations: newOps,
    appliedFilters: true,
    groupId,
    tablesStates,
    tableData,
    registry,
    tableClasses,
    options
  }));

  // reRender the target tables.
  // Defer to next tick to avoid rebuilding Tabulator while it is still resolving the current click event target.
  const targetTableIds = new Set(Object.values(filterInstructions).flat().filter(tid => typeof tid === "string" && tid.trim().length > 0));
  setTimeout(() => {
    try {
      utils.unwrapSync(reRenderLoadedBaseTables(targetTableIds, tablesStates, tableData, registry, options));
    } catch (err) {
      console.error(`Error caught in [selectRowAndApplyCellFilters] deferred re-render: ${err?.message ?? "Unknown error during re-rendering process"}`);
    }
  }, 0);

  // JUST FOR THE TESTING. LOGGING OPERATIONS FOR THE FUTURE CALCULATIONS.
  // if (tablesStates?.op?.length % 100 === 0) {
  //   const data = { op: tablesStates.op };
  //   const filepath = "C:/Users/diego.SPLELAP133/Desktop/Electron/operationsLogger.json";
  //   try {
  //     await utils.unwrap(window.api.saveJSON(data, "utf-8", filepath));
  //   } catch (_) {}
  // }


  return { ok: true };
}; 





/**
 * Function to asign as a callback event to a table. 
 * The function should select/unselect rows and log style operations also.
 * The function should unselect previously selected datacells and deactivate its filters on it's target table and log the filter and style operations.
 *
 * Tabulator version:
 * - Uses row.select() / row.deselect()
 * - Uses row.getCells() to find selected cells (by checking cell element class)
 * - Removes filters for the columns defined in filterInstructions
 *
 * @param {Array} eventArgs array that contains the variables that the event will generate.
 * For Tabulator rowClick this is usually [e, row].
 * @param {object} ctx context that contains the required variables for the callback.
 * @param {String} ctx.sourceTableId Id of the table that will be the source of the filter application via the selection of the rows.
 * @param {object} ctx.filterInstructions Object that has the columnName where the filter should be applied as a key and the targetFilterTableId as a value.
 * { 
 *   MGFSite: targetFilterTableId, 
 *   ProjectCode: targetFilterTableId
 * }
 * @param {object} ctx.tablesStates Object that has the actual value of the data and where we can log the operations.
 * @param {object} ctx.tablesData Object that has the information of which tables are base tables and which tables are views.
 * @param {object} ctx.registry Object that has the registry of the tables and other components.
 * @param {object} ctx.tableClasses Object that has the CSS classes of the tables for the rendering process.
 * @param {object} ctx.options object that has the options for the rendering process, both the general and table-specific ones.
 * Table-specific options may contain hooks that listen to "afterStyleApplication".
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>}
 */
export async function toggleRowSelectionContext(eventArgs, ctx) {

  // extract mouse event and Tabulator row from event arguments
  const [e, row] = Array.isArray(eventArgs) ? eventArgs : [];

  // check row
  if (!row) return { ok: true };

  // decouple ctx
  const {
    sourceTableId,
    filterInstructions,
    tablesStates,
    tableData, 
    registry,
    tableClasses = {}, 
    options = {}
  } = ctx ?? {};

  // mandatory args
  if (!sourceTableId || !tablesStates || !filterInstructions || !tableData || !registry || !registry || !tableClasses || !options) {
    return {
      ok: false,
      error: {
        message: `Error in [toggleRowSelectionContext]: missing valid mandatory ctx args.`,
      },
    };
  }; 

  // ignore clicks on inputs
  if (e?.target?.closest?.("input")) return { ok: true };

  // get table and tableId
  const table = row.getTable?.();
  const tableId = table?.element?.id;

  // if table does not have an id, just silently return.
  if (!tableId) return { ok: true };

  // table of the clicked table must be the same as the one in the 
  if (tableId !== sourceTableId) return { ok: true };

  // prepare filter columns set
  if (!isObject(filterInstructions)) {
    return {
      ok: false,
      error: { message: `Error in [toggleRowSelectionContext]: filterInstructions must be a plain object` },
    };
  }
  // get the filter columns
  const filterColumns = new Set(Object.keys(filterInstructions));

  // create a groupId for this atomic operation
  const groupId = (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);

  // local buffer then push to tablesStates.op
  const newOps = [];
  const add = (op) => { if (op && Number.isFinite(op.opId)) newOps.push(op); };

  // identify row key (Tabulator index)
  const rowKey = row.getIndex?.();
  // check rowKey
  if (rowKey == null) return { ok: true };

  // is row already selected?
  const isSelected = !!row.isSelected?.();

  try {
    // Case 1: row already selected -> deselect row + clear selected cells + remove filters
    if (isSelected) {

      // deselect row
      row.deselect?.();
      add(makeRemoveRowStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey));

      // find selected cells in this row (based on DOM class)
      const cells = Array.isArray(row.getCells?.()) ? row.getCells() : [];
      for (const cell of cells) {
        const el = cell?.getElement?.();
        if (!el || !el.classList?.contains("selected")) continue;

        // remove UI class
        try { el.classList.remove("selected"); } catch (_) {}

        const colKey = cell.getField?.();
        if (!colKey) continue;

        // log style removal
        add(makeRemoveCellStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey, colKey));

        // log filter removal only if this column is a filter column
        if (filterColumns.has(colKey)) {
          const targetTableIds = filterInstructions[colKey];
          if (Array.isArray(targetTableIds) && targetTableIds.length > 0) {
            for (const targetTableId of targetTableIds) {
              if (typeof targetTableId === "string" && targetTableId.trim().length > 0) {
                add(makeRemoveCellFilterToTargetTableOp(groupId, tablesStates.getOpCounter(), sourceTableId, targetTableId, colKey));
              }
            }
          }
        }
      }

      // push ops
      if (newOps.length > 0) tablesStates.op.push(...newOps);

      // Row was deselected and any selected cells/filters were cleared. Trigger
      // post-style hooks before returning so dependent UI reflects the cleared state.
      await utils.unwrap(runTableHooks(options, tableId, "afterStyleApplication", {
        eventArgs,
        row,
        table,
        tableId,
        sourceTableId,
        filterInstructions,
        operations: newOps,
        appliedFilters: true,
        groupId,
        tablesStates,
        tableData,
        registry,
        tableClasses,
        options
      }));

      return { ok: true };
    }

    // Case 2: row not selected -> select it + log row style op
    row.select?.();
    add(makeSetRowStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey));

    if (newOps.length > 0) tablesStates.op.push(...newOps);

    // Row selection style has been logged. Hooks can now update dependent UI
    // such as the summary panel using the current Tabulator selection state.
    await utils.unwrap(runTableHooks(options, tableId, "afterStyleApplication", {
      eventArgs,
      row,
      table,
      tableId,
      sourceTableId,
      filterInstructions,
      operations: newOps,
      appliedFilters: false,
      groupId,
      tablesStates,
      tableData,
      registry,
      tableClasses,
      options
    }));

    // define a variable of tableIds to re-render.
    // Defer to next tick to avoid Tabulator row/cell target lookup issues during active event dispatch.
    const targetTableIds = new Set(Object.values(filterInstructions).flat().filter(tid => typeof tid === "string" && tid.trim().length > 0));
    setTimeout(() => {
      try {
        utils.unwrapSync(reRenderLoadedBaseTables(targetTableIds, tablesStates, tableData, registry, options));
      } catch (err) {
        console.error(`Error caught in [toggleRowSelectionContext] deferred re-render: ${err?.message ?? "Unknown error during re-rendering process"}`);
      }
    }, 0);

    return { ok: true };

  } catch (err) {
    return {
      ok: false,
      error: {
        message: `Error in [toggleRowSelectionContext]: ${err?.message ?? "Error toggling row selection context"}`,
      },
    };
  }
}; 




/**
 * Function to assign as a callback event to a table.
 * The function should select/unselect rows. Adding or removing 'selected' class to the row + logging the style operation in op.
 *
 * Tabulator version:
 * - Uses row.select() / row.deselect() for selection state
 * - Logs the style operation in tablesStates.op
 *
 * @param {Array} eventArgs array that contains the variables that the event will generate.
 * For Tabulator rowClick this is usually [e, row].
 * @param {object} ctx that contains the required variables for the callback.
 * @param {String} ctx.sourceTableId Id of the table that will be the source of the selection behavior.
 * @param {object} ctx.tablesStates Object that has the actual value of the data and where we can log the operations.
 * @param {object} ctx.tableData optional tableData object forwarded to lifecycle hooks.
 * @param {object} ctx.registry optional grid registry forwarded to lifecycle hooks.
 * @param {object} ctx.options optional shared options. Table-specific options may
 * contain hooks that listen to "afterStyleApplication".
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>}
 */
export async function toggleRowSelection(eventArgs, ctx) {

  // extract mouse event and Tabulator row from event arguments
  const [e, row] = Array.isArray(eventArgs) ? eventArgs : [];

  // if no row, nothing to do just return ok: true standard format
  if (!row) return { ok: true };

  // decouple the ctx object to get the required args
  const { 
    sourceTableId, 
    tablesStates,
    tableData,
    registry,
    options = {}
  } = ctx ?? {};

  // If mandatory context is missing, return error so binder can log it
  if (!sourceTableId || !tablesStates) {
    return {
      ok: false,
      error: { message: `Error in [toggleRowSelection]: missing mandatory ctx args (sourceTableId, tablesStates)` },
    };
  }

  // ignore clicks on inputs
  if (e?.target?.closest?.("input")) return { ok: true };

  // get Tabulator table instance and its DOM id
  const table = row.getTable?.();
  const tableId = table?.element?.id;
  // check if there is a DOM id for the table.
  if (!tableId) return { ok: true };

  // ensure this callback is running only for the intended table
  if (tableId !== sourceTableId) return { ok: true };

  // Ensure operation array exists (defensive; cheap and safe)
  if (!Array.isArray(tablesStates.op)) tablesStates.op = [];

  // create a specific groupId for the register of the logs. Multiple logs as one operation.
  const groupId = (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);

  // create a newOps array and a helper to add the operations.
  const newOps = [];
  const add = (op) => { if (op && Number.isFinite(op.opId)) newOps.push(op); };

  // check if already selected (Tabulator selection state)
  // Fallback: if getRowFromPosition etc changes, row.isSelected is still the right API.
  const isSelected = !!row.isSelected?.()

  // row key (needed for logging)
  const rowKey = row.getIndex?.();
  if (rowKey == null) {
    return {
      ok: false,
      error: { message: `Error in [toggleRowSelection]: rowKey is null/undefined (check Tabulator index config)` },
    };
  }

  try {
    // if the row is selected, de-select it and remove the style
    if (isSelected) {
      // unselect row in Tabulator
      row.deselect?.();
      // log add style operation
      add(makeRemoveRowStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey));

    } else {
      // select row in Tabulator
      row.select?.();
      // log remove style operation   
      add(makeSetRowStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey));
    }
  } catch (err) {
    return {
      ok: false,
      error: { message: `Error in [toggleRowSelection]: ${err?.message ?? "Error toggling row selection"}` },
    };
  }

  // push ops
  if (newOps.length > 0) tablesStates.op.push(...newOps);

  // Simple row selection only logs row style operations. The same lifecycle
  // point is used so table-specific hooks do not need to know which selection
  // callback produced the style change.
  await utils.unwrap(runTableHooks(options, tableId, "afterStyleApplication", {
    eventArgs,
    row,
    table,
    tableId,
    sourceTableId,
    operations: newOps,
    appliedFilters: false,
    groupId,
    tablesStates,
    tableData,
    registry,
    options
  }));

  
  return { ok: true };
}; 


/**
 * Function to assign as a callback event to a table.
 * THe function should select/unselect datacells. Adding or removing 'selected' class to the datacell + logging the operation in op.
 *
 * Tabulator version:
 * - Uses cell.getElement() to toggle the UI class "selected"
 * - Logs cell style operation in tablesStates.op (rowKey + colKey)
 *
 * @param {Array} eventArgs array that contains the variables that the event will generate.
 * For Tabulator cellClick this is usually [e, cell].
 * @param {object} ctx that contains the required variables for the callback.
 * @param {String} ctx.sourceTableId Id of the table that will be the source of the selection behavior.
 * @param {object} ctx.tablesStates Object that has the actual value of the data and where we can log the operations.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function toggleCellSelection(eventArgs, ctx) {

  // extract mouse event and Tabulator cell from event arguments
  const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];

  // if no cell, nothing to do
  if (!cell) return { ok: true };

  // decouple the ctx object to get the required args
  const { 
    sourceTableId, 
    tablesStates 
  } = ctx ?? {};

  // If mandatory context is missing, return error so binder can log it
  if (!sourceTableId || !tablesStates) {
    return {
      ok: false,
      error: {
        message: `Error in [toggleCellSelection]: missing mandatory ctx args (sourceTableId, tablesStates)`,
      },
    };
  }

  // ignore clicks on inputs
  if (e?.target?.closest?.("input")) return { ok: true };

  // get Tabulator table instance and its DOM id
  const table = cell.getTable?.();
  const tableId = table?.element?.id;

  // check if there is a DOM id for the table.
  if (!tableId) return { ok: true };

  // ensure this callback is running only for the intended table
  if (tableId !== sourceTableId) return { ok: true };

  // get row key and column key for logging
  const row = cell.getRow?.();
  if (!row) return { ok: true };

  // row index comes from Tabulator index configuration (for me it will be "_id" field).
  const rowKey = row.getIndex?.();
  const colKey = cell.getField?.();

  // if there is no rowKey, silently return
  if (rowKey == null || !colKey) return { ok: true };

  // get the cell DOM element to toggle UI class
  const cellEl = cell.getElement?.();
  if (!cellEl) return { ok: true };

  // create a specific groupId for the register of the logs. Multiple logs as one operation.
  const groupId = (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);
  const newOps = [];
  // helper to push multiple operations into the tablesStates.op (create a intermediate array with all ops).
  const add = (op) => { if (op && Number.isFinite(op.opId)) newOps.push(op); };

  try {
    // check if the datacell already has the 'selected' class
    const isSelected = !!cellEl.classList?.contains("selected");

    // toggle UI + log
    if (isSelected) {
      cellEl.classList.remove("selected");
      add(makeRemoveCellStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey, colKey));
    } else {
      cellEl.classList.add("selected");
      add(makeSetCellStyleOp(groupId, tablesStates.getOpCounter(), tableId, rowKey, colKey));
    }
  } catch (err) {
    return {
      ok: false,
      error: {
        message: `Error in [toggleCellSelection]: ${err?.message ?? "Error toggling cell selection"}`,
      },
    };
  }

  // Log operations (binder guarantees tablesStates.op exists, but keeping this safe is cheap)
  if (newOps.length > 0) {
    try {
      tablesStates.op.push(...newOps);
    } catch (err) {
      return {
        ok: false,
        error: {
          message: `Error in [toggleCellSelection]: ${err?.message ?? "Error pushing operations into tablesStates.op"}`,
        },
      };
    }
  }

  return { ok: true };
}; 


/**
 * Callback to create an input from a cell to make a direct modification of the table.
 * Callback to make an insert in a data-cell of a tabulator grid. 
 * 
 * @param {Array} eventArgs array that contains the variables that the default click event will generate.
 * eventArgs for this callback should contains [e, row] -> click event and the clicked row of the grid.
 * @param {object} ctx  that contains the required variables for the callback.
 * @param {string} ctx.sourceTableId id of the table that is being targeted (one to which the callback will be assigned).
 * @param {string} ctx.sourceBaseTableId id of the base table taht is being targeted (used for the logging of the operationand modification).
 * @param {object} ctx.tablesStates object that contains the state of the tables and the operation buffer.
 * @param {Array<string>} [ctx.blockedCols=[]] array of column name strings that should not be editable.
 * 
 * In this case, it will be applied to 
 */
/**
 * Double-click handler that opens a Tabulator cell editor and logs an operation
 * ONLY when the user confirms with Enter (and the value actually changed).
 *
 * - Ignores any "cellEdited" that fires without Enter (e.g., blur / focus quirks).
 * - Reverts UI if an edit ends without Enter (so no accidental commits).
 * - Prevents duplicate commits and cleans up listeners safely.
 *
 * Expects: eventArgs = [e, cell]
 */
export async function onCellDoubleClick(eventArgs, ctx) {
  const sessionKey = "__editing__";

  // Expect Tabulator args: [e, cell]
  const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];
  if (!cell) return { ok: true };

  e?.preventDefault?.();
  e?.stopPropagation?.();
  e?.stopImmediatePropagation?.();

  // de-structure the context.
  let {
    sourceTableId,
    tablesStates,
    sourceBaseTableId,
    blockedCols = [],
    options = {},     // optional: check 'columnLinks' inside for column relations with other tables.
  } = ctx ?? {};

  if (!sourceTableId || !sourceBaseTableId || !tablesStates) {
    return {
      ok: false,
      error: {
        message:
          "Error in [onCellDoubleClick]: missing mandatory args (sourceTableId, sourceBaseTableId, tablesStates)",
      },
    };
  };

  // guard options
  options = options && typeof options === "object" ? options : {};
  
  // get the table specific options for the sourceTableId, if exist, and merge with general options.
  let tablesSpecificOptions = resolveElementSpecificOptions(options, sourceTableId);
  // guard the tablesSpecificOptions
  tablesSpecificOptions = isObject(tablesSpecificOptions) ? tablesSpecificOptions : {};

  // get the columnLinks from options. 
  const columnLinks = tablesSpecificOptions.columnLinks ? (Array.isArray(tablesSpecificOptions.columnLinks) ? tablesSpecificOptions.columnLinks : []) : [];
  const showChangeDialogs = isBoolean(tablesSpecificOptions.showChangeDialogs) ? tablesSpecificOptions.showChangeDialogs : true;

  // get the possibly blocked columns for the edit.
  const blockedColsSafe = Array.isArray(blockedCols) ? blockedCols : [];
  const blockedColsSet = new Set(blockedColsSafe.map((x) => String(x).trim()));

  // get the table from the cell (tabulator table).
  const table = cell.getTable?.();
  const tableId = table?.element?.id;
  if (!tableId) return { ok: true };

  // check if sourceTableId matches the table od the cell.
  if (tableId !== sourceTableId) {
    return {
      ok: false,
      error: {
        message:
          "Error in [onCellDoubleClick]: sourceTableId does not match the grid table id",
      },
    };
  }

  // get the row from the cell
  const row = cell.getRow?.();
  if (!row) return { ok: true };

  // get the rowKey and colKey for logging and blockedCols check
  const rowKey = row.getIndex?.();
  const colKey = cell.getField?.();
  if (rowKey == null || !colKey) return { ok: true };

  // if the colKey is the same as the blocked column, just return and do not open the editor.
  if (blockedColsSet.has(String(colKey).trim())) return { ok: true };

  // get the row values before modification
  const columnValueBeforeModification = { ...(row.getData?.() ?? {}) };
  const oldValueRaw = cell.getValue?.();

  // initialize variables to manage the edit session state and listeners.
  let committed = false;
  let enterPressed = false;

  // initialize reverting variable to false, restoring must reset, otherwise you permanently ignore real commits
  let reverting = false;

  // initialize editor element variable to null, we will assign it when the editor is created to manage the keydown listener for Enter.
  let editorEl = null;
  // one edit session at a time per table
  if (table[sessionKey]) return { ok: true };
  table[sessionKey] = true;

  // cleanup helper to remove listeners and session key.
  const cleanup = () => {
    try { table.off("cellEdited", onCellEdited); } catch (_) {}
    try { table.off("cellEditCancelled", onCellEditCancelled); } catch (_) {}

    window.removeEventListener("keydown", onGlobalKeyDown, true);

    try { editorEl?.removeEventListener?.("keydown", onEditorKeyDown, true); } catch (_) {}
    editorEl = null;

    try { delete table[sessionKey]; } catch (_) { table[sessionKey] = false; }
  };

  // helper to revert the UI to it's old state before editor was opened.
  const revertUI = () => {
    if (reverting) return;
    reverting = true;
    try { cell.setValue?.(oldValueRaw); } catch (_) {}
    // allow future commits again
    setTimeout(() => { reverting = false; }, 0);
  };

  // helper to rollback UI and return a consistent error object for the binder.
  const rollbackAndFail = (msg) => {
    try { revertUI(); } catch (_) {}
    cleanup();
    return {
      ok: false,
      error: { message: `Error in [onCellDoubleClick]: ${msg ?? "Unknown error"}` },
    };
  };

  // helper to cancel the edit session without committing changes (used for Escape key and edit cancellation).
  const cancelEdit = () => {
    if (committed) return { ok: true };
    committed = true;
    try { cell.cancelEdit?.(); } catch (_) {}
    cleanup();
    return { ok: true };
  };

  // helper to check make didChange safe even if normalizeValue throws / undefined
  const safeNorm = (v) => {
    try { return normalizeValue(v); } catch (_) { return v == null ? "" : String(v); }
  };
  // helper to check if the value changed.
  const didChange = (a, b) => safeNorm(a) !== safeNorm(b);

  // helper to commit the editing of the value on the datacell.
  async function commitEdit(newValueRaw) {
    if (committed){
      console.log(`already committed value`);
      return { ok: true };
    } 
    // check if new value = old value.
    if (!didChange(oldValueRaw, newValueRaw)) {
      console.log("value did not change")
      cleanup();
      return { ok: true };
    }

    committed = true;
    
    // get groupId
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    // get opId
    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) return rollbackAndFail("invalid opId from tablesStates.getOpCounter");

    const op = makeSetCellValueOp(
      groupId,
      opId,
      sourceBaseTableId,
      rowKey,
      colKey,
      oldValueRaw,
      newValueRaw,
      columnValueBeforeModification
    );

    // if there is no operation, rollback and fail.
    if (!op) return rollbackAndFail("makeSetCellValueOp returned null");

    // filter the columnLinks to the ones where the columnName matches the edited column, to check if we need to validate the value against other tables.
    const columnLinksFiltered = columnLinks.filter((link) => link?.columnName === colKey && link?.secondaryTableId === sourceBaseTableId);

    // initialize default: true
    let hasValue = true;

    // iterate over all the possible configuration links between tables.
    for (const link of columnLinksFiltered) {
      let {
        secondaryTableId = "",
        columnName = "", 
        primaryTableId = "" 
      } = link ?? {};

      if (typeof columnName !== "string" || typeof primaryTableId !== "string" || typeof secondaryTableId !== "string") {
        revertUI();
        cleanup();
        return {
          ok: false,
          error: {
            message:
              "Error in [onCellDoubleClick]: invalid column link configuration (columnName, primaryTableId, and secondaryTableId must be strings)",
          },
        };
      }

      // trim the values to avoid issues with extra spaces in the configuration.
      columnName = columnName.trim();
      primaryTableId = primaryTableId.trim();
      secondaryTableId = secondaryTableId.trim();

      if (!columnName || !primaryTableId || !secondaryTableId) {
        revertUI();
        cleanup();
        return {
          ok: false,
          error: {
            message:
              "Error in [onCellDoubleClick]: invalid column link configuration (columnName, primaryTableId, and secondaryTableId must be non-empty strings)",
          },
        };
      }

      // get the primary arquero table from tablesStates.
      const primaryAqTable = tablesStates[primaryTableId];
      if (!primaryAqTable || typeof primaryAqTable.columnNames !== "function") {
        revertUI();
        cleanup();
        return {
          ok: false,
          error: {
            message: `Error in [onCellDoubleClick]: primaryTableId "${primaryTableId}" must be an Arquero table in tablesStates`,
          },
        };
      }

      hasValue = hasValue && checkValueInColumnTable(newValueRaw, columnName, primaryAqTable);
      if (!hasValue) break;
    }

    // if the value is not present in the primary table for colKey, show error dialog to the user.
    if (!hasValue) {
      const message =
        `Cannot insert a value into "${colKey}" field if it does not exist in the Master table.\n(Primary key behavior).`;

      if (showChangeDialogs) {
        try { await utils.unwrap(window.api.showErrorDialog(message)); } catch (_) {}
      }

      revertUI();
      cleanup();
      return { ok: true };
    }

    // log operation
    tablesStates.op.push(op);
    console.log(tablesStates.op);

    try {
      // update mutable operation on tablesStates.
      utils.unwrapSync(updateTableOnTablesStates(sourceBaseTableId, tablesStates));
      console.log("updated table on tablesStates: ", tablesStates);
    } catch (err) {
      console.log("error updating table on tablesStates: ", err);
      console.log(op);
      try { tablesStates.op.pop(); } catch (_) {}
      return rollbackAndFail(err?.message ?? "Error updating tablesStates");
    }

    cleanup();
    return { ok: true };
  }

  // callback that executes when the editing process finishes
  function onCellEdited(editedCell) {
    if (editedCell !== cell) return { ok: true };

    // Ignore events caused by our own revert
    if (reverting) return { ok: true };

    // If edit ended without Enter, revert to old value
    if (!enterPressed) {
      committed = true;
      revertUI();
      cleanup();
      return { ok: true };
    }

    enterPressed = false;
    return commitEdit(editedCell.getValue?.());
  }

  // callback that executes when the editing process is cancelled (e.g., by Escape key or programmatically)
  function onCellEditCancelled(cancelledCell) {
    if (cancelledCell !== cell) return { ok: true };
    return cancelEdit();
  }

  // callback that will run when we press a keyboard key with editor open.
  function onEditorKeyDown(evt) {
    if (committed) return;
    // check for enter
    if (evt.key === "Enter") {
      enterPressed = true;
      return; // let Tabulator commit
    }
    // check for escape
    if (evt.key === "Escape") {
      evt.stopPropagation();
      cancelEdit();
    }
  }

  // callback that will run when we press a keyboard key with editor open but outside of the editor (e.g., global keydown).
  // we want to prevent escape from doing anything else in the app while editing.
  function onGlobalKeyDown(evt) {
    if (committed) return;
    if (evt.key === "Escape") {
      evt.stopPropagation();
      cancelEdit();
    }
  }

  // keydown callback binder.
  function bindEditorKeydown() {
    const cellEl = cell.getElement?.();
    editorEl =
      cellEl?.querySelector?.("input, textarea, select, [contenteditable='true']") ?? null;

    if (!editorEl) return;

    editorEl.addEventListener("keydown", onEditorKeyDown, true);
    // focus() keeps the editor open and prevents Tabulator from immediately ending the edit. (Otherwise, Tabulator blurs the editor immediately after opening it, triggering 'onCellEdited'and commits wrong value). 
    editorEl.focus?.();
    // select() highlights the existing value so typing replaces it instead of appending.
    editorEl.select?.();
  }

  // Bind listeners before edit
  try { table.on("cellEdited", onCellEdited); }
  catch (_) { cleanup(); return { ok: false, error: { message: "Error binding 'cellEdited' callback to grid" } }; }

  try { table.on("cellEditCancelled", onCellEditCancelled); }
  catch (_) { cleanup(); return { ok: false, error: { message: "Error binding 'cellEditCancelled' callback to grid" } }; }

  window.addEventListener("keydown", onGlobalKeyDown, true);

  // Start edit on next tick
  setTimeout(() => {
    if (committed) return;
    try {
      const cellEl = cell.getElement?.();
      if (cellEl?.classList?.contains?.("tabulator-editing")) return;

      cell.edit?.();

      // ensure editor exists before binding
      setTimeout(() => {
        if (committed) return;
        bindEditorKeydown();
      }, 0);
    } catch (_) {
      cleanup();
    }
  }, 0);

  return { ok: true };
};


/**
 * Function to delete a row/rows of an arquero table.
 * Function mofifies the table in tablesStates after the modification has been done.
 * 
 * Function gives the option to commit the transaction isntantly after the deletion in the table.
 * |-> since the operation is a delete-row, we should update all commit operations because of the following case:
 * |-> [insert row 1, insert row 2, delete row 1] -> if we do not commit after the delete, the insert row 1 will be inserted again in the next commit since it is not marked as deleted in the table.
 * Function will commit ALL pending commit operations in case the option of instantCommit is true, otherwise, the update changes of the table will be labour of other part of the code. Not this function.
 * Function gives the option to show the dialogs of the commitments. 
 * Function gives the option to have a strict behavior where the function will return an error if not all the 
 * 
 * 
 * @param {MouseEvent} e Mouse event from the click that triggers the deletion of the row/rows.
 * @param {string} targetTableId id of the table in tablesStates that we want to modify by deleting a row/rows.
 * @param {object} tablesStates object that contains the state of the tables and the operation buffer.
 * @param {object} tableData object that contains the metadata of the base and view tables.
 * @param {object} registry object that contains all the functions to access the grid object with all the tabulator grids inside.
 * @param {object} tablesInformation object that contains all the information about the tables, including (key, columns, view, etc...)
 * @param {object} options object with the generic and table-specific options.
 * @param {object} options[targetTableId] object with the specific options for the targetTableId table. It will overwrite the generic options for this table.
 * @param {boolean} options[targetTableId].instantCommit if true, the function will commit the transaction instantly after the deletion in the table. Default: false.
 * @param {boolean} options[targetTableId].showChangeDialogs if true, the function will show the dialogs of the commitments. Default: true.
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: string}}>} standard result for async function with no data return.
 */
export async function onSuppressRowKeydown(e, targetTableId, tablesStates, tableData, registry, tablesInformation, options = {}) {
  // helper for the failing scenarios 
  const fail = (msg) => ({ok: false, error: {message: `Error in [onSuppressRowKeydown]: ${msg ?? "Unknown error"}`}});

  console.log(`already entered the callback`);

  // validate the event
  // since the event will be listening to the window on 'keydown', we shall check that the event is a keydown
  if (e?.type !== "keydown") return { ok: true };

  // check if the keydown is the suppress keycap pressing
  const isSuppressKey = e?.key === "Suppress" || e?.key === "Delete" || e?.code === "Delete";
  if (!isSuppressKey) return { ok: true };

  // check if there is an editable 
  const isEditableElement = (el) => {
    if (!el || !(el instanceof HTMLElement)) return false;
    const tag = el.tagName;
    if (el.isContentEditable) return true;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (el.closest?.("[contenteditable='true'], .tabulator-editing, .tabulator-edit, .tabulator-cell input, .tabulator-cell textarea")) {
      return true;
    }
    return false;
  };

  const activeEl = typeof document !== "undefined" ? document.activeElement : null;
  if (isEditableElement(e?.target) || isEditableElement(activeEl)) return { ok: true };

  // stop propagation/default only for suppress key handling
  e?.stopPropagation?.();
  e?.preventDefault?.();

  // guard the options 
  options = isObject(options) ? options : {};

  // get the table specific options for the targetTableId, if exist, and merge with general options.
  const tablesSpecificOptions = resolveElementSpecificOptions(options, targetTableId);

  // de-structure options to get the config.
  let {
    instantCommit = false, 
    showChangeDialogs = true
  } = isObject(tablesSpecificOptions)? tablesSpecificOptions : {};

  // validate the de-structured params
  instantCommit = isBoolean(instantCommit) ? instantCommit : false;
  showChangeDialogs = isBoolean(showChangeDialogs) ? showChangeDialogs : true;

  // validate the variables 
  if (typeof targetTableId !== "string") return fail("targetTableId must be a string");
  if (!tablesStates) return fail("tablesStates must be provided");
  if (!tableData) return fail("tableData must be provided");
  if (!registry) return fail("registry must be provided");

  // trim strings for safety
  targetTableId = targetTableId.trim();
  // check the length
  if (targetTableId.length === 0) return fail("'targetTableId' must be a non-empty string");

  // tablesStates field validation
  if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array");
  if (!(targetTableId in tablesStates)) return fail(`tablesStates must have '${targetTableId}' field`);

  // tableData field validation
  // registry validation
  if (typeof registry?.getGrid !== "function") return fail("registry must have getGrid and getView functions");

  // get the base table from the id.
  let targetTable = tablesStates[targetTableId];
  
  // validation of targetTable as an arquero table
  if (!targetTable || typeof targetTable.columnNames !== "function") return fail("targetTableId must correspond to an Arquero table in tablesStates");
  
  // validation of tablesInformation for the targetTableId 
  if (!tablesInformation?.tables) return fail(`tablesInformation.tables must have '${targetTableId}' field`);

  console.log(`validations are made`);

  // get the tabulator grid corresponding to the targetTableId from the registry.
  let targetGrid; 
  // wrap it in a try-catch block.
  try{
    // get the grid. 
    targetGrid = utils.unwrapSync(registry.getGrid(targetTableId));
    // validate it is a grid.
    if (!isTabulatorGrid(targetGrid)) return fail(`No grid found in registry for targetTableId: ${targetTableId}`);
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onSuppressKeyboardEvent]: ${err?.message ?? "Unknown error getting grid from registry"}`
      }
    }
  }

  console.log(`Finished getting the target grid from the registry for tableId: ${targetTableId}`);

  // try to get if there are selected rows 
  let selectedRowsDict;
  try{
    // get the selectedRows
    const selectedRows = targetGrid.getSelectedRows?.() ?? [];
    // validate the length
    if (selectedRows.length === 0) return { ok: true }; 

    console.log(`Selected rows to delete: ${selectedRows.length}`);

    // validate that the selected rows are valid rows and have the .getData method.
    for (const selectedRow of selectedRows) {
      if (!selectedRow || typeof selectedRow.getData !== "function") {
        return fail("Selected rows must be valid Tabulator row components with a getData method");
      }; 
    }; 

    // map the selected rows to a dictionary with the rowKey as key and the row component as value, for easier access later and to use the removeRow callback directly. 
    selectedRowsDict = selectedRows.map(x => x.getData()); 
    // validate the selectedRowsDict
    if (selectedRowsDict.length === 0) return fail(`Some of the selected rows are invalid (don't have .getData as a method to get the key-value pairs of the row).`);
    
    // validate that the mapped rows are converted into valid objects
    for (const rowData of selectedRowsDict) {
      if (!isObject(rowData)) {
        return fail("Selected rows data must be valid objects");
      }
    }; 

    } catch(err) {
      return {
        ok: false,
        error: {
          message: `Error caught in [onSuppressKeyboardEvent]: ${err?.message ?? "Unknown error getting selected rows from grid"}`
      }
    };
  };

  // get the groupId for the operation logs.
  const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  // make a updated table variable to store the updated version of the table with the removed rows.e
  let updatedTable = targetTable; 

  // now let's remove it from the table 
  try{
    for (const rowDic of selectedRowsDict){
      // get the operation id
      const opId = tablesStates.getOpCounter();
      // validate the opId 
      if (!isNumeric(opId)) return fail("Invalid opId from tablesStates.getOpCounter, must be a valid integer.");
      
      // log the operation in tablesStates.op
      const op = makeRemoveRowOp(groupId, opId, targetTableId, rowDic);

      console.log(`generated operation`);
      console.log(op);

      // validate the operation
      if (!op) return fail(`couldn't make the operation for removing the row with data ${JSON.stringify(rowDic)} from the table`);

      // apply the mutation to the table.
      updatedTable = utils.unwrapSync(removeRow(updatedTable, rowDic));
      // push the operation to the tablesStates.op
      tablesStates.op.push(op);

      // update the table in tablesStates
      tablesStates[targetTableId] = updatedTable;
    }
    
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onSuppressKeyboardEvent]: ${err?.message ?? "Unknown error removing rows from grid"}`
      }
    }
  }

  // try to update the commit pending operations to the database if the option is enabled.
  try{
    // if instantCommit is true, we should update the table on tablesStates and re-render the grid with the new table before removing the next row.
    if (instantCommit){
      // commit pending mutable ops for table id. 
      await utils.unwrap(commitPendingMutableOpsForTable(e, targetTableId, tablesStates, tablesInformation, { showChangeDialogs }));
    }; 

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onSuppressKeyboardEvent]: ${err?.message ?? "Unknown error committing the transaction after removing rows"}`
      }
    }
  }


  // re-render with the new data to grid
  try{
    // use the basic re-Render table we already use for this scenarios. 
    const tableToRender = tablesStates[targetTableId] ?? updatedTable;
    utils.unwrapSync(reRenderTable(tableToRender, targetTableId, tablesStates, tableData, registry, options));
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onSuppressKeyboardEvent]: ${err?.message ?? "Unknown error re-rendering the grid after removing rows"}`
      }
    }
  }

  // iterate over the selected rows and depending on the instantCommit, commit directly or not.
  return { ok: true };
};


/**
 * Function that will filter a table based on the cell that we click.
 * 
 * Function has to get the clicked cell from the Tabulator event payload.
 * Function has to get the value of the cell and the column of the cell.
 * Function has to create a filtering operation on the same table using the clicked column and value.
 * Function has to reRender the impacted base table(s).
 * 
 * Function can be wrapped to check if the event is a right click or left click and make a logic to wether use it
 * or not (this is the whole idea behind).
 *
 * Tabulator version:
 * - eventArgs is usually [e, cell] for cellContext.
 * 
 * @param {Array} eventArgs array that contains the variables generated by the event.
 * For Tabulator cellContext this is usually [e, cell].
 * @param {object} ctx object with required parameters for the callback.
 * @param {string} ctx.sourceTableId id of the source table where the click happened.
 * @param {object} ctx.tablesStates object with current table states and operation buffer.
 * @param {object} ctx.tableData object with base/view metadata used for re-rendering.
 * @param {object} ctx.registry object with accessors to rendered grids.
 * @param {object} ctx.options optional render options (generic and table-specific).
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard callback result.
 */
export async function onClickCellTableFiltering(eventArgs, ctx){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [onClickCellTableFiltering]: ${msg ?? "Unknown error"}`}});

  console.log(`Entered the onClickCellTableFiltering callback`);

  const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];

  // decouple ctx
  let {
    sourceTableId,        // id of the table that is clicked.
    tablesStates,
    tableData, 
    registry,
    options = {}, 
    onlyOnRightClick = true
  } = ctx ?? {}; 

  // validate mandatory ctx args
  if (!sourceTableId || !tablesStates || !tableData || !registry) {
    return fail("missing mandatory ctx args (sourceTableId, tablesStates, tableData, registry)");
  }

  // guard the options parameter just in case
  options = isObject(options) ? options : {};
  // guard the onlyOnRightClick parameter boolean
  onlyOnRightClick = isBoolean(onlyOnRightClick) ? onlyOnRightClick : true;
  
  // if only on right click is enabled, check if the event is a right click.
  if (onlyOnRightClick){
    console.log(`Is right click ${isRightClick(e)}`);
    // check if the event is a left click 
    if (!isRightClick(e)) return { ok: true };
  }; 

  // check the cell
  if (!cell) return { ok: true };
  // if the closest element is an input, just return silently return
  if (e?.target?.closest?.("input")) return { ok: true };

  // get the value from the cell
  const cellValue = cell.getValue?.();
  // get the column name
  const colKey = cell.getField?.();

  // validate the colKey
  if (!isNonEmptyString(colKey)) return fail("Could not get column key from the clicked cell");
  // normalize value for filtering
  const normalizedCellValue = normalizeValue(cellValue);

  // if value cannot be normalized, skip silently
  if (normalizedCellValue == null) return { ok: true };

  // get Tabulator table
  const table = cell.getTable?.();
  // get tableId
  const tableId = table?.element?.id;
  // check the tableId
  if (!tableId) return { ok: true };
  // ensure we only run on the intended source table
  if (tableId !== sourceTableId) return { ok: true };

  // group and ops buffer
  const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
  const newOps = [];

  // helper to add ops to the buffer if they are valid.
  const add = (op) => { if (op && Number.isFinite(op.opId)) newOps.push(op); };

  // define and add operation (source and target are the same table for this behavior)
  add(makeSetCellFilterToTargetTableOp(
    groupId,
    tablesStates.getOpCounter(),
    tableId,
    tableId,
    normalizedCellValue,
    cellValue,
    colKey
  ));
  
  // Register operations (binder guarantees tablesStates.op exists, but we do not re-check as requested)
  if (newOps.length === 0) return { ok: true };
  
  // push the operations
  tablesStates.op.push(...newOps);

  // reRender the target tables.
  // Defer to next tick to avoid Tabulator row/cell target lookup issues during active event dispatch.
  const targetTableIds = new Set([tableId]);
  setTimeout(async () => {
    try {
      utils.unwrapSync(reRenderLoadedBaseTables(targetTableIds, tablesStates, tableData, registry, options));

      // call the hook for anything that should run for that tableId after the search filter is applied.
      await utils.unwrap(runTableHooks(options, sourceTableId, "afterSearchFilter", {
        sourceTableId,
        tablesStates,
        tableData,
        registry,
        options
      }));

    } catch (err) {
      console.error(`Error caught in [onClickCellTableFiltering] deferred re-render: ${err?.message ?? "Unknown error during re-rendering process"}`);
    }
  }, 0);

  return {ok: true};
}; 
