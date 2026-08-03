/** 
 * Script to hub the filter operations elements of the HTML: 
 * 1. Column selector dropdown-menu element.
 * 2. Search bar filter element.
*/

/**
 * IMPORTANTE.
 * x. Missing adding the renders to the filter-callbacks.
 */

import * as utils from '../../utils.js';
import { isArqueroTable, isNonEmptyString, isNumeric, isObject } from '../../utilities/type_utilities.js';

import {
  makeColumnFilterOp, 
  makeSetFilterOp, 
  makeRemoveFilterOp
} from '../../operations/generation/filter_ops.js'; 
import { reRenderTable, renderDerivedView } from './render_callbacks.js';
import { getGridsFromBaseTable } from '../ui/grid/grid_registry_helpers.js';

import { getAllTablesFromTableData, getBaseId } from "../../utilities/table_data_utilities.js";
import { purgeOpsByKindElementId } from "../../utilities/operation_utilities.js";
import { applyStyles } from '../../operations/application/operation_application.js';
import { runTableHooks } from "../../utilities/hook_utilities.js";
// import { Tabulator } from 'tabulator-tables';

const Tabulator = (
  typeof window !== "undefined" && window?.Tabulator
) ? window.Tabulator : (typeof globalThis !== "undefined" ? globalThis.Tabulator : undefined);


/**
 * Function to bind a callbacke to hide and show the grid.
 * 
 * The idea of this function is to bind it once and not make validations all the time in the runtime.
 * 
 * @param {string} containerId id of the container where the checkbox will be rendered
 * @param {string} tableId id of the table to which the checkboxes correspond for the filtering
 * @param {object} tablesStates object that contains the state of the tables and the 'op' register buffer.
 * @param {object} tableData object that contains the information of the tables (views and bases).
 * @param {object} registry object that contains the functions with access to the 'grids' variable that contains all the grids (local page variable).
 * @return {{ok: boolean} || {ok: false, error: {message: string}}} standard response, no 'data' returned.
 */
export function bindCheckBoxColumner(containerId, tableId, tablesStates, tableData, registry){

  // type validation
  // check tableId.
  if (!tableId || typeof tableId !== 'string') return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: tableId should be a string type argument.` }};
  tableId = tableId.trim();
  if (tableId.length === 0) return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: tableId should be a non-empty string.` }};

  // check the tablesStates.
  if (!tablesStates || typeof tablesStates !== 'object') return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: tableStates must be an object.` }};
  // check if tablesStates has 'op'.
  if (!('op' in tablesStates)) return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: tablesStates does not have a 'op' attribute.` }};
  // check if tablesStates.op is an array.
  if (!Array.isArray(tablesStates.op)) return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: tablesStates.op must be an array.` }};

  // check containerId
  if (!containerId || typeof containerId !== 'string') return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: containerId must be a string.` }};
  containerId = containerId.trim();
  if (containerId.length === 0) return {ok: false, error: {message: `Error in [bindCheckBoxColumner]: containerId must be a non-empty string.` }};

  // check container
  const container = document.getElementById(containerId);
  if (!(container instanceof HTMLElement)){
    return {
      ok: false, 
      error: {
        message: `Error in [bindCheckBoxColumner]: container with id "${containerId}" not found in the DOM`
      }
    };
  }; 

  // check tableData
  if (!isObject(tableData)){
    return {
      ok: false, 
      error: {
        message: `Error in [bindCheckBoxColumner]: tableData must be an object`
      }
    };
  };

  // check for fields in tableData 
  if (!('bases' in tableData) || !('views' in tableData)){
    return {
      ok: false, 
      error: {
        message: `Error in [bindCheckBoxColumner]: tableData must have 'bases' and 'views' as keys`
      }
    };
  }; 

  // check registry
  if (!isObject(registry) || typeof registry.getGrid !== "function"){
    return {
      ok: false, 
      error: {
        message: `Error in [bindCheckBoxColumner]: registry must be an object with a 'getGrid' function inside`
      }
    };
  }; 
  
  // Get all checked checkboxes inside this dropdown
  const columnSelectors = container.querySelectorAll('input[type="checkbox"]');

  // check if tableId is a baseTableId or a view
  let isBaseTable = (tableId in tableData.bases)? true : false;
  let isViewTable = (tableId in tableData.views)? true : false;

  // if it is neither or both, return error.
  if ((isBaseTable && isViewTable)){
    return {
      ok: false,
      error: {
        message: `Error in [bindCheckBoxColumner]: tableId "${tableId}" cannot be a base and a view table at the same time.`
      }
    };
  };

  if ((!isBaseTable && !isViewTable)){
    return {
      ok: false, 
      error: {
        message: `Error in [bindCheckBoxColumner]: tableId "${tableId}" is neither a base table nor a view table.`
      }
    };
  };


  // define a grids parameter
  let grids;
  try{

    if (isBaseTable){
      // get the grids to render from the base table
      grids = utils.unwrapSync(getGridsFromBaseTable(tableData, tableId, registry));
    }

    else {
      // get the grids to render from the view table via registry directly
      const g = utils.unwrapSync(registry.getGrid(tableId));
      grids = Array.isArray(g)? g : [g]; 
    };
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [bindCheckBoxColumner]: ${err?.message?? 'Error getting the grids from the base and view table'}`
      }
    };
  }; 

  // get all affected tableIds.
  let affectedTableIds; 
  try{
    // get only the tableIds where we should render.
    affectedTableIds = utils.unwrapSync(getAllTablesFromTableData(tableId, tableData, true)); 
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [bindCheckBoxColumner]: ${err?.message?? 'Error getting all the affected tables from tableData'}`
      }
    }
  }


  // iterate over the nodeList and assign the callback, were we just pass the grids. 
  for (let columnSelector of columnSelectors){
    // create an attribute to prevent multi-times binding process.
    const attr = `data-bound-change-columner-${containerId}-${tableId}`;
    // check for the attribute.
    if (columnSelector.getAttribute(attr) === "true") continue;
    // assign the security attribute
    columnSelector.setAttribute(attr, "true");
    // add a class for differentiation and validate to not bind twice.
    columnSelector.addEventListener('change', (e) => {
      onCheckboxMenuColumnerSelection(e, tableId, tablesStates, container, grids);
      // re-rendering of the styles??
      for (const affectedTableId of affectedTableIds){
        utils.unwrapSync(applyStyles(tablesStates.op, affectedTableId, registry)); 
      }
    });
  }; 

  // return all went good
  return { ok:true }
}; 


/**
 * Function to hide/show a specific column in the tabulator grids.
 * Function to also log and operation in the tablesStates.op buffer.
 * 
 * 'typeChecks' of the args won't be performed here, since binder will already do them.
 * 
 * @param {MouseEvent} e mouse event.  
 * @param {string} tableId id of the table that we want to log the operation to.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' register buffer.
 * @param {HTMLElement} dropdownMenu container that contains all the inputs.
 * @param {Array<Tabulator.grid>} grids array that contains the grids that I should render. 
 */
export function onCheckboxMenuColumnerSelection(e, tableId, tablesStates, dropdownMenu, grids){
  // helper for the failing
  const fail = (msg) => ({ok: false, error: {message: `Error in [onCheckboxMenuColumnerSelection]: ${msg?? 'Unknown error.'}`}});
  const target = e.target;
  if (!(target instanceof HTMLInputElement)) return fail(`target must be an HTMLInputElement.`); 

  // log the operation 
  // Get all checked checkboxes inside this dropdown
  const checked = dropdownMenu.querySelectorAll('input[type="checkbox"]:checked');

  // check if it returned a nodelist. [] can be valid, and it is well handled on applyColumnViews on operation application, so we can perfectly log it.
  if (!checked || typeof checked.length !== "number") return fail(`'checked' resulting from a .querySelectorAll() must be a NodeList.`); 

  // Extract the column names from data attributes
  const visibleCols = [...checked].map(cb => cb.dataset.col).filter(Boolean);

  // make the groupId for the register. 
  const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  // get the opId 
  const opId = tablesStates.getOpCounter();
  // check opId
  if(!isNumeric(opId)) return fail(`opId should be a number.`);

  // make the operation.
  const op = makeColumnFilterOp(groupId, opId, tableId, visibleCols);

  // check if returned operation is ok and append it to tablesStates.op.
  if (!op || typeof op !== "object") {
    return fail(`makeColumnFilterOp returned null/invalid op.`);
  } 

  // append the operation to tablesStates.op
  tablesStates.op.push(op);

  // get the column from the 'data-col' attribute of the HTML.
  const col = target.dataset.col;

  // check the column
  if (!col) {
    return fail(`target checkbox has no data-col attribute.`);
  };

  // show/hide the column in all the tabulator grids.
  for (const grid of grids){
    // check for the target.checked
    if (target.checked){
      grid.showColumn(col);
    } else {
      grid.hideColumn(col);
    }
    grid.redraw(true);
  }; 

  // return all went good
  return { ok: true }
};


/**
 * Function to apply the _search filter of the column (Applies to the column itself).
 * Callback when I set up the headers.
 * Assigned from a binder (bind)
 * 
 * Left as async in case in the future we add renders to it.
 * 
 * @param {String} targetTableId id of the table that will filter. 
 * @param {String} targetColumn column where we want to apply the filter to.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' register buffer.
 * @param {object} tableData object that carries the data from the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {String} targetColumn column where we want to apply the search filter, defaults to "_search".
 * @param {Object} options shared render options. Table-specific options may
 * contain hooks that listen to "afterSearchFilter".
 * @returns {{ok: boolean} || {ok: false, error: {message: string}}}
 */
export async function onFilterSearchInput(raw, targetTableId, tablesStates, tableData, registry, targetColumn = "_search", options = {}) {
  
  // helper for the failing
  const fail = (msg) => ({ok: false, error: {message: `Error in [onFilterSearchInput]: ${msg?? 'Unknown error.'}`}});

  // guard the options parameter
  options = isObject(options)? options : {};

  // basic safety guards for direct calls (not only binder calls)
  if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a valid array.");
  if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

  try {

    // check raw to avoid possible throws.
    if (typeof raw !== "string") raw = String(raw ?? "");

    // normalize once and use normalized value in all branches.
    const normalizedRaw = raw.trim();
    const isRemoving = normalizedRaw === '';

    // avoid logging duplicate consecutive operations with same effective filter state.
    const lastOp = tablesStates.op[tablesStates.op.length - 1];
    if (lastOp && isObject(lastOp) && lastOp.tableId === targetTableId && isObject(lastOp.payload) && lastOp.payload.field === targetColumn) {
      if (isRemoving && lastOp.kind === "remove-filter") return {ok: true};
      if (!isRemoving && lastOp.kind === "set-filter" && lastOp.payload.raw === raw) return {ok: true};
    }

    // get the groupId for the register.
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

    // get the opId for the operation.
    const opId = tablesStates.getOpCounter();
    // check opId
    if (!isNumeric(opId)) return fail(`opId should be a number.`);

    // build operation from normalized branch intent
    const op = isRemoving
      ? makeRemoveFilterOp(groupId, opId, targetTableId, targetColumn)
      : makeSetFilterOp(groupId, opId, targetTableId, raw, targetColumn);

    // check the operation before pushing to the buffer
    if (!op || typeof op !== "object") return fail(`'op' should be an object type variable.`);

    // push operation to tableStates.
    tablesStates.op.push(op);

    try {
      // RE-RENDER already re-renders base table and derived views
      utils.unwrapSync(reRenderTable(tablesStates[targetTableId], targetTableId, tablesStates, tableData, registry, options));
    } catch (err) {
      // rollback logged operation if render/update failed
      tablesStates.op.pop();
      return fail(`Error while re-rendering filtered table: ${err?.message ?? "Unknown error."}`);
    }

    // Let table-specific hooks react after the search operation has been logged
    // and the grid has been re-rendered. This is where dependent UI, like the
    // budget summary panel or column menus, can synchronize with the new filter state.
    await utils.unwrap(runTableHooks(options, targetTableId, "afterSearchFilter", {
      sourceTableId: targetTableId,
      targetTableId,
      targetColumn,
      raw,
      normalizedRaw,
      operation: op,
      groupId,
      tablesStates,
      tableData,
      registry,
      options
    }));

    return {ok: true};

  } catch (err) {
    return {
      ok: false, 
      error: {
        message: `Error catched in [onFilterSearchInput]: ${err?.message? err.message : 'Unknown Error.'}` 
      }
    };
  };
};



/**
 * Function to bind the search filter to the table that will filter.
 * 
 * Conditions for the function to work:
 * 1. The filter element should have the id: `${targetTableId}SearchFilter`.
 * 2. The tablesStates should have an op attribute for the buffer operations logging.
 * 
 * NOTE: the applyFunctionality does not allow to apply the same callback more than once to the same 
 * tableId, so the cell filtering has to be done from the table callbacks themselves.
 * 
 * @param {string} targetTableId id of the table that we want to filter.
 * @param {string} targetColum name of the column that we want to apply the filter to.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' register buffer
 * @param {object} tableData object that carries the data from the tables, contains the 'bases' and 'views' keys.
 */
export function bindSearchFilter(targetTableId, tablesStates, tableData, registry, targetColumn = "_search", options = {}) {

  // check targetTableId
  if (!targetTableId) return {ok: false, error: {message: `Error in [bindSearchFilter]: targetTableId is not defined.` }};
  if (typeof targetTableId !== 'string') return {ok: false, error: {message: `Error in [bindSearchFilter]: targetTableId should be a string type argument.` }};
  targetTableId = targetTableId.trim();
  if (targetTableId.length === 0) return {ok: false, error: {message: `Error in [bindSearchFilter]: targetTableId should be a non-empty string.` }};

  // check targetColumn
  if (!targetColumn) return {ok: false, error: {message: `Error in [bindSearchFilter]: targetColumn is not defined.` }};
  if (typeof targetColumn !== 'string') return {ok: false, error: {message: `Error in [bindSearchFilter]: targetColumn should be a string type argument.` }};
  targetColumn = targetColumn.trim();
  if (targetColumn.length === 0) return {ok: false, error: {message: `Error in [bindSearchFilter]: targetColumn should be a non-empty string.` }};

  // check tablesStates
  if (!tablesStates || typeof tablesStates !== 'object') return {ok: false, error: {message: `Error in [bindSearchFilter]: tablesStates must be an object.` }};
  if (!('op' in tablesStates)) return {ok: false, error: {message: `Error in [bindSearchFilter]: 'op' must be a key of tablesStates.` }};
  if (!Array.isArray(tablesStates.op)) return {ok: false, error: {message: `Error in [bindSearchFilter]: tableStates.op must be an array.`}};

  // check the tableData
  if (!isObject(tableData)){
    return {
      ok: false, 
      error: {
        message: `Error in [bindSearchFilter]: tableData must be an object`
      }
    };
  }; 

  // check the fields
  if (!(`bases` in tableData) || !(`views` in tableData)){
    return{
      ok: false,
      error: {
        message: `Error in [bindSearchFilter]: tableData should have 'bases' and 'views' as keys`
      }
    };
  };

  // check the registry
  if (!isObject(registry) || typeof registry.getGrid !== "function"){
    return {
      ok: false,
      error: {
        message: `Error in [bindSearchFilter]: registry must be an object with a 'getGrid' function inside`
      }
    };
  }; 

  // guard the options parameter
  options = isObject(options)? options : {};

  // check the element.
  const input = document.getElementById(`${targetTableId}SearchFilter`);
  if (!input || !(input instanceof HTMLInputElement)) {
    return { ok: false, error: { message: 'Error in [bindSearchFilter]: search filter element is not an input element from the DOM.' } };
  }

  // prevent rebinding if initTableUI is called multiple times
  const bindAttr = `data-bound-input-search-${targetTableId}-${targetColumn}`;
  if (input.getAttribute(bindAttr) === "true") {
    return { ok: true };
  }

  input.setAttribute(bindAttr, "true");


  let timeoutId; 
  // prevent repeated registers.
  let lastRaw = input.value;

  input.addEventListener("input", () => {
    clearTimeout(timeoutId);
    const raw = input.value;

    timeoutId = setTimeout(async () => {
      if (raw === lastRaw) return {ok: true}  // avoids duplicate logs
      lastRaw = raw;

      try {
        await utils.unwrap(onFilterSearchInput(raw, targetTableId, tablesStates, tableData, registry, targetColumn, options));
      } catch (err) {
        console.error(`Error on [onFilterSearchInput]: ${err?.message ?? "Error in the 'onFilterSearchInput'callback function."}`);
      }
    }, 250);
  });

  return { ok: true };
}


/**
 * Function to remove the filters associated to a tableId when clicking on a specific element (e.g. a button).
 * Function also has to remove input register filters like _search bar and textOperations registered for that filter in the operation buffer.
 * 
 * @param {MouseEvent} e event from the click. 
 * @param {String} targetTableId id from which we want to remove the filters associated to. 
 * @param {Object} tablesStates object that contains the states of the tables and the 'op' register buffer.
 * @param {Object} tableData object that carries the data from the tables, contains the 'bases' and 'views' keys.
 * @param {Object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {Objects[]} syncElements array of objects that contains the filters that are synchronized with the table.
 * @param {Object} options optional object with additional configuration options.
 * 
 * 
 * @returns {{ok: true}| {ok: false, error: {message: String}}} standard response for a sync function that does not return data. 
 *
 */
export async function onClickRemoveFiltersForTableId(e, targetTableId, tablesStates, tableData, registry, syncElements = [], options = {}){
  // helper function for the failing 
  const fail = (msg) => ({ok: false, error: {message: `Error in [onClickRemoveFiltersForTableId]: ${msg?? "Unknown error."}`}});

  // stop the event propagation and default behavior for safety.
  e?.stopPropagation?.();
  e?.preventDefault?.();

  // guard the options and the syncElements parameters
  syncElements = Array.isArray(syncElements)? syncElements : [];
  options = isObject(options)? options : {};

  // handle the event
  const target = e.target;
  if (!(target instanceof Element)) return fail(`Event target must be a DOM element.`);

  // check targetTableId
  if (!isNonEmptyString(targetTableId)) return fail(`targetTableId must be a non-empty string.`);
  // trim for safety
  targetTableId = targetTableId.trim();

  // check the tablesStates
  if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a valid array.");

  // resolve to base table id so operation purge + rerender are always done on a base table.
  const baseTableId = getBaseId(tableData, targetTableId);
  if (!isNonEmptyString(baseTableId)) return fail(`targetTableId '${targetTableId}' does not exist in tableData as base or view.`);
  if (!(baseTableId in tablesStates)) return fail(`baseTableId '${baseTableId}' does not exist in tablesStates.`);

  const baseTable = tablesStates[baseTableId];
  if (!isArqueroTable(baseTable)) return fail(`baseTableId '${baseTableId}' does not correspond to a valid Arquero table in tablesStates.`);

  // param to check if it is view.
  const isView = baseTableId !== targetTableId;

  // filter the syncElements elements inside to be objects
  syncElements = syncElements.filter(x => isObject(x) && (x.tableId === targetTableId || x.tableId === baseTableId));

  // purge all filter-related operations for this base table
  try{
    tablesStates.op = tablesStates.op.filter(op => {
      if (!isObject(op)) return true;
      if (op.tableId !== baseTableId) return true;

      const kind = op.kind;
      return kind !== "set-filter" && kind !== "remove-filter" && kind !== "column-filter";
    });
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onClickRemoveFiltersForTableId]: ${err?.message ?? "Unknown error."}`
      }
    }
  }; 

  // get the possible inputs that are synchronized with the filters for this tableId and reset their values.
  try{
    for (const element of syncElements){
      // de-structure the element for safety and clarity.
      let {
        inputId, 
        tableId,
        field
      } = element; 

      // check that the tableId of the element corresponds to the targetTableId. (because it is the filter of just a table).
      if (!isNonEmptyString(tableId)) continue;
      if (tableId !== targetTableId) continue;

      // get the element by id 
      const input = document.getElementById(inputId);
      // check if it is an input element
      if (!(input instanceof HTMLInputElement)) continue;
      
      utils.unwrapSync(purgeOpsByKindElementId(tablesStates, "set-text-content", inputId, {has: true}));
      // set the value of the input to empty string for safety.
      input.value = "";
    }
  }catch(err){
    return {
      ok: false,
      error: {
        message: `Error caught in [onClickRemoveFiltersForTableId]: ${err?.message ?? "Unknown error while resetting synchronized elements."}`
      }
    }
  };

  // now we reset possible colPicker dropdowns that may filter columns for this tableId.
  // we get the colPicker of the table we are targeting (cause it can perfectly be a view).
  try{
    // get the dropdownMenuId for this tableId for the selector columns. we assume that the container has the standard id of
    // `colPicker${tableId}` for safety and consistency (this is standard in all the app).
    const dropdownMenuId = `colPicker${targetTableId}`;
    const dropdownMenuElement = document.getElementById(dropdownMenuId);
    if (!(dropdownMenuElement instanceof HTMLElement)) {
      // Some pages may not have a column selector for the target table.
      // That's valid; continue with re-render.
    } else {
      // now we query the checkboxes inside the dropdownMenuElement
      const checkboxes = dropdownMenuElement.querySelectorAll('input[type="checkbox"]');
      // iterate over the checkboxes and set them to checked 
      for (const checkbox of checkboxes){
        if (!(checkbox instanceof HTMLInputElement)) continue;
        if (!checkbox.checked) checkbox.checked = true;
      }
    }
  }catch(err){
    return {
      ok: false,
      error: {
        message: `Error caught in [onClickRemoveFiltersForTableId]: ${err?.message ?? "Unknown error while resetting column filter dropdown."}`
      }  
    };
  };

  // reRender the table for safety
  try{
    // make the table re-rendering process
    if (!isView){
      await utils.unwrap(reRenderTable(baseTable, baseTableId, tablesStates, tableData, registry, options));
    }
    else{
      // get the view config for the view tableId from the tableData.views
      const viewConfig = tableData.views[targetTableId];
      // validate the viewConfig
      if (!isObject(viewConfig)) {
        return fail(`View configuration for view tableId '${targetTableId}' not found in tableData.views.`);
      }

      // if it is a view, we have to re-render it with the renderDerivedView in order to not render all the views again (that would be a waste of time)
      utils.unwrapSync(
          renderDerivedView({
              baseTable,
              viewConfig,
              operationBuffer: tablesStates.op,
              tableData,
              registry,
              options
          })
      );
    }

    // call the hook for anything that should run for that tableId after the search filter is applied.
    await utils.unwrap(runTableHooks(options, targetTableId, "afterSearchFilter", {
      sourceTableId : targetTableId,
      tablesStates,
      tableData,
      registry,
      options
    }));

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onClickRemoveFiltersForTableId]: ${err?.message ?? "while re-rendering the table."}`
      }
    }
  };
  

  return {ok: true}; 

}; 


/**
 * Function to bind the click event to remove all filters for a specific tableId.
 * 
 * The idea of this function is to bind it once and not make validations all the time in the runtime.
 * 
 * @param {String} elementId id of the container that will trigger the removal of filters by event delegation.
 * @param {String} targetTableId id of the table for which we want to remove filters.
 * @param {Object} tablesStates object that contains the state of the tables and the 'op' register buffer.
 * @param {Object} tableData object that contains the information of the tables (views and bases).
 * @param {Object} registry object that contains the functions with access to the 'grids' variable.
 * @param {Array} syncElements optional array of elements to synchronize with the filter removal action.  
 * @param {Object} options optional object with additional configuration options.
 * 
 * @returns {{ok: boolean} || {ok: false, error: {message: String}}} standard response, no 'data' returned.
 * 
 */
export function bindRemoveFiltersForTableId(elementId, targetTableId, tablesStates, tableData, registry, syncElements = [], options = {}) {
  // helper for the fail return
  const fail = (msg) => ({ok: false, error: {message: `Error in [bindRemoveFiltersForTableId]: ${msg?? "Unknown error."}`}});

  // check elementId
  if (!isNonEmptyString(elementId)) return fail(`elementId must be a non-empty string.`);
  elementId = elementId.trim();

  // check targetTableId
  if (!isNonEmptyString(targetTableId)) return fail(`targetTableId must be a non-empty string.`);
  targetTableId = targetTableId.trim();

  // check tablesStates
  if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be a valid array.`);
  if (!(targetTableId in tablesStates)) return fail(`targetTableId '${targetTableId}' does not exist in tablesStates.`);

  // check the tableData
  if (!isObject(tableData)) return fail(`tableData must be an object.`);
  if (!('bases' in tableData) || !('views' in tableData)) return fail(`tableData should have 'bases' and 'views' as keys.`);

  // check the registry
  if (!isObject(registry) || typeof registry.getGrid !== "function") return fail(`registry must be an object with a 'getGrid' function inside.`);

  // guard the options parameter
  options = isObject(options) ? options : {};
  syncElements = Array.isArray(syncElements) ? syncElements : [];

  // check the container element
  const element = document.getElementById(elementId);
  if (!element || !(element instanceof HTMLElement)) {
    return fail(`container element with id '${elementId}' is not a valid HTML element.`);
  }

  // prevent rebinding if initTableUI is called multiple times
  const bindAttr = `data-bound-click-remove-filters-${targetTableId}`;
  if (element.getAttribute(bindAttr) === "true") {
    return {ok: true};
  }

  element.setAttribute(bindAttr, "true");

  // add delegated click event listener to support nested controls (svg, icons, buttons, etc)
  element.addEventListener("click", async (e) => {
    try {
      await utils.unwrap(onClickRemoveFiltersForTableId(e, targetTableId, tablesStates, tableData, registry, syncElements, options));
    } catch (err) {
      // place where I could actually show a user-friendly message in the UI if I want to.
      console.error(`Error in [bindRemoveFiltersForTableId] click handler: ${err?.message ?? "Unknown error in 'onClickRemoveFiltersForTableId' callback function."}`);
    }
  });

  return {ok: true};
}; 

