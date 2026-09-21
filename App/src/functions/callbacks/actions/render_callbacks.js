import * as utils from '../../utils.js';
import * as opComputation from '../../operations/computation/operation_computation.js';
import * as opApplication from '../../operations/application/operation_application.js';
import { isObject, isString, isNumeric, isNonEmptyString, mapValueToType, isValidHeaderType, resolveElementSpecificOptions, valuesMatch, isArqueroTable, parseToNumeric, round6 } from '../../utilities/type_utilities.js';
import * as opDerivation from "../../operations/derivation/view_derivation.js";
import * as aq_pipelines from "../../arquero_pipelines.js";
import * as gridUtilities from "../../utilities/grid_utilities.js";
import { isNoRenderKeyword } from '../../utilities/render_utilities.js';
import { bindInsertionFormularyElements, bindCancelFormularyButton, bindInsertFormularyButton } from '../../binders/formulary_binders.js';
import { makeLogTextContentOp, makeRemoveTextContentOp } from "../../operations/generation/visual_ops.js";

// package for the grids.
const Tabulator = (
    typeof window !== "undefined" && window?.Tabulator
) ? window.Tabulator : (typeof globalThis !== "undefined" ? globalThis.Tabulator : undefined);

// DOM rendering callbacks

/**
 * Function to re-render the column selection menu of the columns in the headers of the tables.
 *
 * Function will first check the column-view type operations, if there are, it will check the
 * columns show as visible in the last available operation.
 *
 * Function will check the aqTable of the tablesStates for the corresponding tableId and get
 * the columns of the table if there are no operations.
 *
 * Function will check the dropdown menu checkbox elements and check them all if there is no
 * table columns and neither operations.
 *
 * @param {String} dropdownMenuId id of the dropdown menu that contains the checkboxes.
 * @param {String} tableId id of the table itself.
 * @param {object} tablesStates object with the tables and the op buffer for operations.
 * @returns {object} result object with ok and error properties.
 */
export function syncCheckboxColumnSelector(dropdownMenuId, tableId, tablesStates) {

    // make the basic type validations for the args of the function.
    if (!dropdownMenuId || typeof dropdownMenuId !== "string") return { ok: false, error: { message: `Error in [reRenderChecklistColumnsMenu]: dropdownMenuId must be a string.` } };

    if (dropdownMenuId.length === 0) return {ok: false, error: {message: `Error in [reRenderChecklistColumnsMenu]: dropdownMenuId must be a non-empty string.` } };

    if (!tableId || typeof tableId !== "string") return { ok: false, error: { message: "Error in [reRenderChecklistColumnsMenu]: tableId must be a string." } };

    if (tableId.length === 0) return {ok: false, error: {message: `Error in [reRenderChecklistColumnsMenu]: tableId must be a non-empty string.` } };

    if (!tablesStates || typeof tablesStates !== "object") return { ok: false, error: { message: "Error in [reRenderChecklistColumnsMenu]: tablesStates must be an object." } };

    // get the dropdownmenu element from the DOM.
    const dropdownMenu = document.getElementById(dropdownMenuId);
    // check the element.
    if (!(dropdownMenu instanceof HTMLElement)) {
        return { ok: false, error: { message: `Error in [reRenderChecklistColumnsMenu]: dropdownMenuID "${dropdownMenuId}" is not an element of the DOM.` } };
    }

    // operation buffer must exist and be an array
    if (!("op" in tablesStates) || !Array.isArray(tablesStates.op)) {
        return { ok: false, error: { message: "Error in [reRenderChecklistColumnsMenu]: tablesStates.op must be an array." } };
    }

    // initialize the visibleCols variable
    let visibleCols = [];

    try {
        // unwrapSync should return the `.data` from {ok:true,data:...} in this case, the array with the columns.
        visibleCols = utils.unwrapSync(opComputation.computeColumnViews(tablesStates.op, tableId));
    } catch (err) {
        return { ok: false, error: { message: `Error catched in [reRenderChecklistColumnsMenu]: ${err.message? err.message : 'Unknow error.'}` } };
    }

    // if compute returns [], fallback to aqTable columns.
    if (!Array.isArray(visibleCols) || visibleCols.length === 0) {
        // get the table from the tableData.
        // if
        // const  (tableData[tableId]?.link === undefined) return {ok: false, error: {message: `Error in [deriveTableView]: tableData must have a 'link' object with a 'type' property.` }};.
        const aqTable = tablesStates[tableId];
        if (aqTable && typeof aqTable.columnNames === "function") {
            visibleCols = aqTable.columnNames();
        } else {
            // if no aqTable available, safest is to leave all checked as-is
            visibleCols = [];
        }
    }

    // get the checkbox elements.
    const checkboxElements = dropdownMenu.querySelectorAll('input[type="checkbox"][data-col]');

    // if visibleCols is still empty, we will just check all of the checkboxes of the dropdownMenu
    if (visibleCols.length === 0) {
        // default: check all
        visibleCols = Array.from(checkboxElements, x => x.dataset.col);
    }

    // re-render the checkboxes to check the latest selection.
    checkboxElements.forEach((input) => {
        const col = input.dataset.col;
        input.checked = visibleCols.includes(col);
    });

    // if all went good, just return.
    return { ok: true};
};


/**
 * Sync an <input> search filter with the last logged _search operation for a table.
 * Intended for Ctrl+Z / Ctrl+Y re-render synchronization.
 *
 * Behavior:
 * - Finds the last op affecting _search field for this tableId:
 *     kind === 'set-filter' or 'remove-filter'
 * - If last is remove-filter => sets input.value = ""
 * - If last is set-filter    => sets input.value = payload.raw (fallback payload.value)
 * - If none found            => sets input.value = ""
 *
 * @param {string} inputId e.g. id of the search filter (which is an input type).
 * @param {string} tableId e.g. if of the table
 * @param {Array<object>} operationBuffer tablesStates.op, operationBuffer that saves all the operations and the state
 * of the tables.
 * @param {string} field e.g. the field to synchronize, default is "_search".
 * @returns {{ok:true} | {ok:false, error:{message:`string`}}}
 */
export function syncFilterInput(inputId, tableId, operationBuffer, field = "_search") {

    // check op buffer
    if (!Array.isArray(operationBuffer)) {
        return { ok: false, error: { message: `Error in [syncFilterInput]: operationBuffer must be an array.` } };
    }

    // check ids
    if (typeof tableId !== "string" || tableId.trim().length === 0) {
        return { ok: false, error: { message: `Error in [syncFilterInput]: tableId must be a non-empty string.` } };
    }

    // trim the tableId
    tableId = tableId.trim();

    // check inputId
    if (typeof inputId !== "string" || inputId.trim().length === 0) {
        return { ok: false, error: { message: `Error in [syncFilterInput]: inputId must be a non-empty string.` } };
    }

    // trim the inputId
    inputId = inputId.trim();

    // get the input element from the DOM
    const input = document.getElementById(inputId);
    // check the input element from the DOM
    if (!input || !(input instanceof HTMLInputElement)) {
        return {
            ok: false,
            error: {
                message: `Error in [syncFilterInput]: "${inputId}" not found in the DOM as an HTMLInputElement.` },
        };
    };

    // validate field
    field = typeof field === "string" && field.trim().length > 0 ? field.trim() : "_search";

    // find last relevant op (walk backwards), faster than making a mapping O(n).
    // define the variable
    let lastOp = null;
    // iterate over the operationBuffer to get the last valid operation for the filter.
    for (let i = operationBuffer.length - 1; i >= 0; i--) {
        // get the operation
        const op = operationBuffer[i];

        // check if it is an object
        if (!op || typeof op !== "object") continue;
        if (op.tableId !== tableId) continue;

        // get the kind of operation
        const kind = op.kind;
        if (kind !== "set-filter" && kind !== "remove-filter") continue;

        // get and check the payload
        const payload = op.payload;
        if (!isObject(payload)) continue;

        // check for the search field inside the payload
        if (payload.field !== field) continue;

        // assign the operation to the op variable.
        lastOp = op;
        break;
    }

    // compute target value
    let targetValue = "";
    if (lastOp) {
        // if there is a 'remove-filter', just empty the filter
        if (lastOp.kind === "remove-filter") {
            targetValue = "";
        } else {
            const raw = lastOp.payload?.raw;
            const value = lastOp.payload?.value;

            if (typeof raw === "string") targetValue = raw;
            else if (raw != null) targetValue = String(raw);
            else if (typeof value === "string") targetValue = value;
            else if (value != null) targetValue = String(value);
            else targetValue = "";
        }
    }

    // apply if changed
    const apply = input.value !== targetValue;
    if (apply) input.value = targetValue;

    return { ok: true};
};


/**
 * Function to render the column selection menu for the filtering.
 *
 * Function generates the checkboxes for the column selection.
 * Function does not mutate the DOM or renders anything is the visibleCols array is empty (just returns {ok: true}).
 *
 * @param {Array} columnList List with the columns that we want to put in the menu.
 * @param {String} containerId Id of the container that will include the dropdown menu.
 * @param {object[]} classesMenu Plain object with an array per field. []
 * @returns {object} {ok: true/false, error: {message: ``}, data: }} + DOM rendering and mutation of the column checkbox in the dropdown menu.
 */
export function renderHTMLCheckboxColumnSelector(columnList, containerId, classesMenu = {}) {
    // Validate column list
    if (!Array.isArray(columnList)) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "columnList" must be a string.`}};

    // Validate container ID
    if (!containerId || typeof containerId !== 'string') return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "containerId" must be a string.`}};
    if (containerId.length === 0) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "containerId" must be a non-empty string.`}};

    // get the container menu element from the DOM.
    const containerMenu = document.getElementById(containerId);
    if (!(containerMenu instanceof HTMLElement) ) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "containerMenu" must be an HTMLElement from the DOM.` }};

    // columnList filter so that _id and _search are not included.
    columnList = columnList.filter(c => c !== "_id" && c !== "_search");

    // if the columnlist is empty, there is nothing to render, return and don't mutate the DOM.
    if (columnList.length === 0) return {ok: true};

    // guard classes object
    classesMenu = isObject(classesMenu) ? classesMenu : {};

    // Extract CSS classes
    const cssDiv = Array.isArray(classesMenu?.["div"])   ? utils.joinArrayElements(classesMenu["div"])   : "";
    const cssLabel = Array.isArray(classesMenu?.["label"]) ? utils.joinArrayElements(classesMenu["label"]) : "";

    // Clear previous menu content
    containerMenu.innerHTML = "";

    // Build each checkbox entry
    for (const col of columnList) {

    // <div class="checkbox">
    const div = document.createElement("div");
    if (cssDiv) div.className = cssDiv;

    // <label class="col-option">
    const label = document.createElement("label");
    if (cssLabel) label.className = cssLabel;

    // <input type="checkbox" data-col="xxx" checked>
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = true;
    input.dataset.col = col;

    // Attach input + text to label
    label.appendChild(input);
    label.appendChild(document.createTextNode(" " + col));

    // Attach to wrapper div
    div.appendChild(label);

    // Append into container menu
    containerMenu.appendChild(div);
    }

    return {ok: true};
};


// Functions to render the grid.

/**
 * Helper function for the class of host.
 * @param {HTMLElement} container container host that will have the container inside.
 */
function ensureTabulatorTheme(container) {
  container.classList.add("tabulator-theme-like-table-host");
}

/**
 * Re-apply persisted style operations after Tabulator has had time to paint rows.
 *
 * Why this exists:
 * - renderGridToContainer can update an existing grid with grid.setData(data).
 * - Tabulator may schedule part of the row/cell DOM work asynchronously.
 * - applyStyles reads rendered Row/Cell components and adds CSS classes to their
 *   elements. If it runs before Tabulator has put those elements back in the DOM,
 *   a valid style operation can be skipped because the target row/cell is not
 *   available yet.
 *
 * How it works:
 * - The normal immediate applyStyles call still runs first. This keeps fast paths
 *   responsive when rows are already available.
 * - This helper schedules one more style-only pass after two animation frames.
 *   That gives Tabulator and the browser a paint opportunity without forcing a
 *   second table render or replaying style operations through the history system.
 * - The deferred pass is best-effort. If the grid has been rebuilt again before
 *   it runs, it silently exits instead of turning a harmless race into a user
 *   visible error.
 *
 * @param {object[]} operationBuffer Full operation buffer used to compute styles.
 * @param {string} tableId Id of the grid/table whose styles should be restored.
 * @param {object} registry Page-local grid registry exposing getGrid(tableId).
 * @returns {void}
 */
function applyStylesAfterGridPaint(operationBuffer, tableId, registry) {
    const apply = () => {
        try {
            utils.unwrapSync(opApplication.applyStyles(operationBuffer, tableId, registry));
        } catch (_) {
            // Deferred style application is best-effort; the grid may have been rebuilt again.
        }
    };

    if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(() => requestAnimationFrame(apply));
    } else {
        setTimeout(apply, 0);
    }
}



/**
 * Function to get or create a host (inside a container).
 * Function will query the container to see it is has a host
 * @param {HTMLElement} container container that will contain the host div for the Tabulator grid.
 * @param {string} tableId id of the table.
 * @returns
 */
function getOrCreateGridHost(container, tableId) {
    // query the container searching for a host.
    let host = container.querySelector(`[data-grid-host="${tableId}"]`);

    // if there is no host create it.
    if (!host) {
        host = document.createElement("div");
        host.id = tableId;
        host.dataset.gridHost = tableId;
        host.style.height = "100%";
        container.appendChild(host);
    }

    return host;
};


/**
 * Function to render the table into the grid and assign it to a container in the DOM.
 * Function can:
 * 1. create the grid for a specific table if not yet created from an specific table.
 * 2. update the grid data if grid already exists.
 *
 * @param {aq.Table} aqTable arquero table itself.
 * @param {string} containerId id of the container that will wrap the table.
 * @param {string} tableId id that we want to assign to the HTML of the table.
 * @param {object} registry object from local page that has methods with direct access to 'grids' Map variable
 * (grids is stored locally in the page).
 * @param {object} tableData object that contains the data of the tables (bases and views).
 * @param {object} tableData.views object that contains the views of the tables.
 * @param {Array | Set} tableData.views.colsToShow optional array or set that contains the columns to show for the view tables.
 * @param {object} tableData.bases object that contains the bases of the tables.
 * @param {Array | Set} tableData.bases.colsToShow optional array or set that contains the columns to show for the base tables.
 * @param {object} options object that may be:
 * 1) legacy flat options,
 * 2) global defaults + table-specific options,
 * 3) strict map with tableId as key.
 * @param {object} options[tableId] object that contains table-specific options.
 *
 * For the moment, it will return the grid as data (this can possible change).
 * @returns {{ok: true, data: Tabulator.grid} || {ok: false, error: {message: ``}}} .
 */
export function renderGridToContainer(aqTable, containerId, tableId, tableData, registry, options = {}) {

    // type checks
    if (!aqTable || typeof aqTable.columnNames !== "function") {
        return { ok: false, error: { message: `Error in [renderGridToContainer]: Invalid Arquero table.` } };
    }

    if (!containerId || typeof containerId !== "string") {
        return { ok: false, error: { message: `Error in [renderGridToContainer]: containerId must be a non-empty string.` } };
    }

    if (!tableId || typeof tableId !== "string") {
        return { ok: false, error: { message: `Error in [renderGridToContainer]: tableId must be a non-empty string.` } };
    }

    if (!registry?.getGridUnsafe || !registry?.setGrid) {
        return { ok: false, error: { message: `Error in [renderGridToContainer]: registry must provide getGridUnsafe/setGrid.` } };
    }

    // Resolve options for this table preserving backward compatibility with legacy callers.
    const tableOptions = resolveElementSpecificOptions(options, tableId);

    // check if the containerId is a reserved-keyword (no-render for example) (keywords that tell's me to not render the table into the grid).
    const notRenderableTable = utils.unwrapSync(isNoRenderKeyword(containerId));

    // if the grid is not renderable, then just return true and that's it.
    if (notRenderableTable)  return { ok: true };

    // get DOM container from containerId
    const container = document.getElementById(containerId);
    // check container
    if (!(container instanceof HTMLElement)) {
        return { ok: false, error: { message: `Error in [renderGridToContainer]: Container "${containerId}" not found.` } };
    }

    // make sure that the theme is set (in the container that contains the host).
    ensureTabulatorTheme(container);
    const host = getOrCreateGridHost(container, tableId);

    // get the data (rows) and the columns of the aqTable.
    const cols = aq_pipelines.getVisibleCols(aqTable, tableId, tableData);
    if (!cols.length) return { ok: true };

    const data = aqTable.objects();

    // default configuration of the grid
    const defaultConfig = {
        height: "100%",
        index: "_id",                   // internal index for the Tabulator grid.
        selectableRows: "highlight",    // selection state is driven by behavior callbacks.
        editTriggerEvent: "none",       // disable so that modifications can be just made via the callbacks.
        columnDefaults: {
            resizable: true,
            minWidth: 90,
            tooltip: true,
        },
        columns: gridUtilities.buildTabulatorColumns(cols, tableOptions),
        layout: "fitColumns",          // distribute extra/limited width proportionally across all columns.
        layoutColumnsOnNewData: true,

        data
    };

    // Prevent external modification of Tabulator-owned key fields and app-only
    // lifecycle settings. hooks belongs to our orchestration layer, not to
    // Tabulator's constructor options.
    const {
        columns: _ignoreCols,
        data: _ignoreData,
        hooks: _ignoreHooks,
        instantCommit: _ignoreInstantCommit,
        showLoadDialogs: _ignoreShowLoadDialogs,
        showChangeDialogs: _ignoreShowChangeDialogs,
        strictBehavior: _ignoreStrictBehavior,
        selectable: legacySelectable,
        ...safeOptions
    } = tableOptions;
    if (legacySelectable !== undefined && safeOptions.selectableRows === undefined) {
        safeOptions.selectableRows = legacySelectable;
    }

    // get grid from local page 'grids' via 'registry'
    let grid = registry.getGridUnsafe(tableId);

    // CREATE (or recreate if the existing grid has not yet fired 'tableBuilt').
    // Tabulator warns that setColumns / setData must not be called before the table
    // is fully initialized.  If the grid exists but grid.initialized is still false,
    // destroy it so we can rebuild from the constructor (which IS safe per Tabulator docs).
    if (!grid || !grid.initialized) {
        if (grid) grid.destroy();
        grid = new Tabulator(host, { ...defaultConfig, ...safeOptions });
        registry.setGrid(tableId, grid);
        return { ok: true, data: grid };
    }

    // UPDATE COLUMNS (schema change)
    const currentFields = grid.getColumns().map(c => c.getField());
    const sameSchema =
        currentFields.length === cols.length &&
        currentFields.every((f, i) => f === cols[i]);

    // if we pass a new table to the Tabulator grid, we need to change the column schema.
    if (!sameSchema) {
        grid.setColumns(gridUtilities.buildTabulatorColumns(cols, tableOptions));
    }

    // update data on the Tabulator grid.
    grid.setData(data);

    return { ok: true, data: grid };
}


/**
 * Function applies column visibility (column views) to a Tabulator grid.
 * Function does NOT mutate the Arquero table, only the grid UI.
 *
 * @param {object[]} operationBuffer tablesStates.op
 * @param {object} tableData tableData config (bases + views)
 * @param {string} tableId table id (base or view)
 * @param {object} registry object from local page that has methods with direct access to 'grids' Map variable
 * (grids is stored locally in the page).
 * @returns {{ok: true} | {ok:false, error:{message:string}}}
 */
export function applyColumnViewsToGrid(operationBuffer, tableData, tableId, registry) {
    try {
        // get the grid
        const grid = utils.unwrapSync(registry.getGrid(tableId));
        // get the visible cols
        const visibleCols = utils.unwrapSync(opComputation.getVisibleColumns(operationBuffer, tableData, tableId));

        // boolean to check if it either has a column view
        const hasColumnView = Array.isArray(visibleCols) && visibleCols.length > 0;
        // get the filtered visible set columns
        const visibleSet = new Set((visibleCols ?? []).filter(c => c !== "_id" && c !== "_search"));

        // iterate over the grid columns
        for (const col of grid.getColumns()) {
            // get the field for that column
            const field = col.getField();
            if (!field) continue;

            // if it does not have columnView, just show all the columns.
            if (!hasColumnView) {
                col.show();                 // no ops => show all the columns
            } else {
                visibleSet.has(field) ? col.show() : col.hide();
            }

            grid.redraw(true);
        };
        return { ok: true };

    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error in [applyColumnViewsToGrid]: ${err?.message ?? "Unknown error"}`
            }
        };
    };
}


/**
 * Function to get the base table, and apply filter operations via arquero.
 * Function to render the row-filtered (all filters except from column views, applyOperations) table to the grid.
 * Function hide-show the columns (based on the operations and tableData hierarchy).
 *
 * @param {aq.Table} aqTable tablesStates.tableId
 * @param {Array} operationBuffer buffer with all the operations logged.
 * @param {string} tableId must be a valid tableId for a base table inside tableData.bases.
 * @param {object} tableData object that contains the 'bases' and 'views'.
 * @param {object} registry object from local page that has methods with direct access to 'grids' Map variable
 * (grids is stored locally in the page).
 * @param {object} options object that contains the general options as key-value and table-specific options as (tableId-optionsObject).
 * @param {object} options.targetTableId object that contains the table-specific options
 * @param {number} options.timeout number that indicates the time timout in ms (used for inputs and so on)
 * timeout is NOT used here but it is as an example of a general option that can be found inside the options parameter
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for the execution of the function, and it mutates the DOM with the re-rendering.
 */
export function renderBaseTableGrid(aqTable, operationBuffer, tableId, tableData, registry, options ={}){
    // validate if aqTable is an arquero table.
    if (!aqTable || typeof aqTable.columnNames !== "function") {
        return {
            ok: false,
            error: {
                message: `Error in [renderBaseTableGrid]: aqTable must be an arquero table.`
            }
        };
    };

    // check if  operationBuffer is an array.
    if (!Array.isArray(operationBuffer)) {
        return {
            ok: false,
            error: {
                message: `Error in [renderBaseTableGrid]: operationBuffer must be an array.`
            }
        };
    };

    // check for tableId
    if (!tableId || typeof tableId !== "string" || tableId.trim().length === 0) {
        return {
            ok: false,
            error: {
                message: `Error in [renderBaseTableGrid]: tableId must be a non-empty string.`
            }
        };
    };

    // check for tableData (and the presence of tableId in the bases)
    if (!tableData?.bases?.[tableId]) {
        return {
            ok: false,
            error: {
                message: `Error in [renderBaseTableGrid]: missing base config for "${tableId}".`
            }
        };
    };

    // decouple the info from the tableData for tableId.
    const {
        containerId,
        render = true
    } = tableData.bases[tableId];

    // check 'render' parameter.
    if (!render) return { ok: true };

    // compute the filteres for the table.
    let filteredBaseTable;
    try{
        filteredBaseTable = utils.unwrapSync(opApplication.applyFilters(operationBuffer, tableId, aqTable));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [renderBaseTableGrid]: ${err?.message ?? "Unknown error"} in the application of filters to the base table.`
            }
        };
    };

    try{
        // for now, renderGridToContainer, returns data
        utils.unwrapSync(renderGridToContainer(filteredBaseTable, containerId, tableId, tableData, registry, options));
        // apply the visible columns to
        utils.unwrapSync(applyColumnViewsToGrid(operationBuffer, tableData, tableId, registry));
        // Apply styles immediately for rows that Tabulator has already exposed.
        utils.unwrapSync(opApplication.applyStyles(operationBuffer, tableId, registry));
        // Apply the same style-only pass after paint for rows/cells created by
        // Tabulator asynchronously after setData().
        applyStylesAfterGridPaint(operationBuffer, tableId, registry);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderBaseTableGrid]: ${err?.message?? 'Error in the [renderGridToContainer] process.'}`
            }
        };
    };

    return { ok: true };
};


/**
 * Function applies [deriveTable] to the table to calculate derivation.
 * Function generates the HTML of the derived table
 * Function applies the styles for the view registered in the operationBuffer.
 * Function appends it either to the container (it empties the container before) or appends it to an existing table (it empties the table before).
 *
 *
 * @param {object} param0 argument object, better for de-structuring multiple data.
 * @param {aq.Table} param0.baseTable arquero table that we want to apply the derivation and render.
 * @param {object} param0.viewConfig object that carries all the configuration of the view
 * @param {Array} param0.operationBuffer array that carries all the operations.
 * @param {object} param0.tableData object with all the data from the tables and that carries the views.
 * @param {object} param0.registry object from local page that has methods with direct access to 'grids' Map variable
 * @param {object} param0.options object that may contain configurations options ---> {calledFromLoader : true/false} for the moment.
 * @returns standard ok or nok response: {ok: true/false, error: {message: ``}, data: } and mutates the DOM.
 */
export function renderDerivedView({
    baseTable,
    viewConfig,
    operationBuffer,
    tableData,
    registry = new Map(),
    options = {}
}) {

    // get the tableId names at least
    let {
        tableId,
        containerId,
    } = viewConfig;

    // validate tableId
    if (!tableId || typeof tableId !== 'string'){
        return{
            ok: false,
            error: {
                message: `Error in [renderDerivedView]: tableId must be a string type variable.`
            }
        };
    };

    // guard table id directly read from viewConfig.
    tableId = tableId.trim();

    // check tableId length
    if (tableId.length === 0){
        return {
            ok: false,
            error: {
                message: `Error in [renderDerivedView]: tableId must be a non-empty string.`
            }
        }
    }

    // check containerId
    if (!containerId || typeof containerId !== 'string') return {
        ok: false,
        error: {
            message: `Error in [renderDerivedView]: containerId must be a string type variable.`}
    };

    // trim for safety
    containerId = containerId.trim();

    // check length
    if (containerId.length === 0){
        return {
        ok: false,
        error: {
            message: `Error in [renderDerivedView]: containerId must be a non-empty string.`}
        }
    }

    // check if it is an element from the DOM.
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return {
        ok: false,
        error: {
            message: `Error in [renderDerivedView]: container must be a DOM element.`}
    };

    // the rest of the variables are checked in the [deriveTable] function imported from opDerivation imported module.

    try{

        // get the derived table
        const derived = utils.unwrapSync(
            opDerivation.deriveTable({ baseTable, viewConfig, operationBuffer })
        );

        // if we should render it, let me get the columns
        const render = viewConfig.render ?? false;
        // just return
        if (!render) return {ok: true};

        // render the table to grid
        utils.unwrapSync(renderGridToContainer(derived, containerId, tableId, tableData, registry, options));
        // also update the columns
        utils.unwrapSync(applyColumnViewsToGrid(operationBuffer, tableData, tableId, registry));
        // Apply styles immediately for rows that Tabulator has already exposed.
        utils.unwrapSync(opApplication.applyStyles(operationBuffer, tableId, registry));
        // Apply the same style-only pass after paint for rows/cells created by
        // Tabulator asynchronously after setData().
        applyStylesAfterGridPaint(operationBuffer, tableId, registry);

    }catch(err){
        return {ok: false, error: {message: `Error caught in [renderDerivedView] for ${tableId}: ${err?.message?? 'Error somewhere in the renderDerivedView process.'}`}};
    }
    return { ok: true };
}


/**
 * Function to re-render all derived views for a given base table.
 * Function iterates over the views and just passes the ones that match on sourceTableId == baseTableId  and .render === true.
 *
 * @param {object} param0
 * @param {string} param0.baseTableId id of the base table.
 * @param {object} param0.tableData object with all the data from the tables and that carries the views.
 * tableData.views -> object (not array).
 * @param {aq.Table} param0.baseTable arquero table that we want to apply the derivation and render. tablesStates[baseTableId] (last mutated table).
 * @param {object} param0.viewConfig object that carries all the configuration of the view
 * @param {Array} param0.operationBuffer array that carries all the operations.
 * @param {object} param0.options object that may contain configurations options ---> {calledFromLoader : true/false} for the moment.
 */
export function renderDerivedViewsForBaseTable({
    baseTable,
    baseTableId,
    operationBuffer,
    tableData,

    registry = new Map(),
    options = {}
}) {

    // get the views object
    const viewsObj = tableData?.views;

    // guard the options because it is used in here
    options = isObject(options)? options : {};

    // If tableData has no 'view' field, then just return { ok: true}.
    if (!isObject(viewsObj)) {
        return { ok: true }; // no views → nothing to do
    }

    try {
        // iterate over the configuration views
        for (const viewConfig of Object.values(viewsObj)) {
            if (!isObject(viewConfig)){
                return{
                    ok: false,
                    error: {
                        message: `Error in [renderDerivedViewsForBaseTable] for ${baseTableId}: viewconfig must be an object`
                    }
                };
            };

            // if the viewConfig does not have to be rendered, continue.
            if (viewConfig.render === false) continue;
            // if the sourceTableId is not the same as the baseTableId, continue.
            if (viewConfig.sourceTableId !== baseTableId) continue;

            // otherwise, render the view.
            utils.unwrapSync(
                renderDerivedView({
                    baseTable,
                    viewConfig,
                    operationBuffer,
                    tableData,
                    registry,
                    options
                })
            );
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [renderDerivedViewsForBaseTable]: ${err?.message?? 'Error somewhere in the view rendering process.'}`
            }
        };
    }

    return { ok: true };
};


/**
 * Function to make the re-rendering of the table.
 * @param {aq.Table} aqTable arquero table (usually is the last mutated table from the tablesStates[tableId])
 * @param {string} tableId id of the table that we want to re-render, it must be a valid tableId for a base table inside tableData.bases (because we need to render the base table first and then the derived views).
 * @param {object} tablesStates object that contains the state of the tables and the operation buffer (tablesStates.op)
 * @param {object} tableData object that contains the 'bases' and 'views' of the tables, it is needed to get the configuration for the rendering and the derivation of the tables.
 * @param {Map<string, Tabulator.grid>} registry register that contains the tableId as a key and the Tabulator.grid as the value.
 * @param {object} options object that may be legacy flat options, mixed global+table options, or strict tableId->options map.
 * @param {object} options[tableId] object that contains table-specific options.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for the execution of the function, and it mutates the DOM with the re-rendering.
 */
export function reRenderTable(aqTable, tableId, tablesStates, tableData, registry, options = {}) {
    // check aqTable
    if (!aqTable || typeof aqTable.columnNames !== 'function'){
        return {
            ok: false,
            error: {
                message: `Error in [reRenderTable]: aqTable must be an arquero table.`
            }
        };
    };

    // check the tablesStates
    if (!isObject(tablesStates)) return {ok: false, error: {message: `Error in [reRenderTable]: tablesStates must be an object.` }};

    // check if tablesStates has an operation buffer.
    if (!('op' in tablesStates)) return {ok: false, error: {message: `Error in [reRenderTable]: tablesStates does not have 'op' as a key for the operation buffer register.` }};
    if (!Array.isArray(tablesStates.op)) return {ok: false, error: {message: `Error in [reRenderTable]: tablesStates's 'op' must be an array.`}};

    // check tableData
    if (!isObject(tableData) || !isObject(tableData.bases)) {
        return { ok:false, error:{ message: "Error in [reRenderTable]: tableData.bases must be an object." } };
    };

    // guard options (it can be empty, it is an optional argument)
    options = options && isObject(options) ? options : {};

    // check if tableData has tableId as a key (meaning that is a declared table inside the tableData object)
    if (!(Object.keys(tableData.bases).includes(tableId))){
        return { ok:false,
            error:{
                message:`Error in [reRenderTable]: tableData.bases does not contain ${tableId} as a key, table not defined in the tableData.bases.`
            }
        };
    };

    // try to render the base table grid.
    try{
        // render base table grid. column views is already applied in there actually.
        utils.unwrapSync(
            renderBaseTableGrid(aqTable, tablesStates.op, tableId, tableData, registry, options)
        );

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [reRenderTable]: ${err?.message?? 'Error during the [renderBaseTableGrid] execution.'}`
            }
        };
    };

    // try to render the derived views.
    try{
        utils.unwrapSync(renderDerivedViewsForBaseTable({
            baseTable: aqTable,                    // we pass the table that we want to derive (base with mods without filter modification).
            baseTableId: tableId,
            operationBuffer: tablesStates.op,
            tableData,
            registry,
            options
        }));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [reRenderTable]: ${err?.message?? 'Error in the derive table rendering'}`
            }
        };
    };

    return { ok: true};
};



/**
 * Function to create an input inside the formulary for the insertion of new values.
 * @param {String} colKey name of the column that we want to create the input for.
 * @param {Object} tablesStates object that contains the state of the tables, including the operation buffer
 * @param {Object} tablesInformation object that contains the information of the tables (tables, views, and keys) keys will be used for the required of the input.
 * @param {String} targetTableId id of the table we are creating the field input for.
 * @param {Object} cfg object that contains specific configuration for the field input that we want to create (for example, if the field input will have a dropdown menu with options or not, and the configuration of that dropdown menu).
 * @param {Object} cfg.render object that contains the configuration for the rendering of the field input. It can contain a 'render' field with a boolean value to indicate if we want to render the field input or not (default is true).
 * @param {Object} cfg.render.fieldInput object with the configuration for the field input container (the wrapper of the label, the input, and the dropdown menu if it has it). It can contain a 'classes' field with an array of classes to add to the field input container.
 * @param {String[]} cfg.render.fieldInput.classes array of classes to add to the field input container.
 * @param {Object} cfg.render.fieldInputControl object with the configuration for the field control container (the wrapper of the input and the dropdown menu if it has it). It can contain a 'classes' field with an array of classes to add to the field control container.
 * @param {String[]} cfg.render.fieldInputControl.classes array of classes to add to the field control container.
 * @param {Object} cfg.render.fieldInputInput object with the configuration for the input element. It can contain a 'classes' field with an array of classes to add to the input element.
 * @param {String[]} cfgrender..fieldInputInput.classes array of classes to add to the input element.
 * @param {Object} cfg.render.fieldInputLabel object with the configuration for the label element. It can contain a 'classes' field with an array of classes to add to the label element.
 * @param {String[]} cfg.render.fieldInputLabel.classes array of classes to add to the label element.
 * @param {Object} cfg.render.fieldInputIcon object with the configuration for the icon element (if we want to add an icon inside the input). It can contain a 'classes' field with an array of classes to add to the icon element.
 * @param {String[]} cfg.render.fieldInputIcon.classes array of classes to add to the icon element.
 * @param {Object} cfg.render.fieldInputDropdown object with the configuration for the dropdown menu container (if we want to add a dropdown menu with options to select from inside the input). It can contain a 'classes' field with an array of classes to add to the dropdown menu container.
 * @param {String[]} cfg.render.fieldInputDropdown.classes array of classes to add to the dropdown menu container.
 * @param {Object} cfg.render.fieldInputDropdownButton object with the configuration for the dropdown button element. It can contain a 'classes' field with an array of classes to add to the dropdown button element.
 * @param {String[]} cfg.render.fieldInputDropdownButton.classes array of classes to add to the dropdown button element.
 * @param {Object} cfg.render.fieldInputDropdownSelectBox object with the configuration for the dropdown select box element. It can contain a 'classes' field with an array of classes to add to the dropdown select box element.
 * @param {String[]} cfg.render.fieldInputDropdownSelectBox.classes array of classes to add to the dropdown select box element.
 * @returns {{ok: true, data: HTMLElement} | {ok: false, error: {message: String}}} standard data response for a sync function. returns the field input container element entirely.
 */
export function renderInputField(colKey, targetTableId, tableName, tablesStates, tablesInformation,  cfg = {}){
    // helper function for the error return
    const fail = (msg) => ({ ok: false, error: { message: `Error in [renderInputField]: ${msg?? 'Unknown error'}` } });

    // guard the configuration object for the field input rendering.
    cfg = !isObject(cfg) ? {} : cfg;

    // de-structure to get the specific classes for the field input.
    let {
        fieldInput = {},
        fieldInputControl = {},
        fieldInputInput = {},
        fieldInputLabel = {},
        fieldInputIcon = {},
        fieldInputDropdown = {},
        fieldInputDropdownButton = {},
        fieldInputDropdownSelectBox = {}
    } = cfg.render?? {};

    // guard the classes for the field input
    if (!isObject(fieldInput)) fieldInput = {};
    if (!isObject(fieldInputControl)) fieldInputControl = {};
    if (!isObject(fieldInputInput)) fieldInputInput = {};
    if (!isObject(fieldInputLabel)) fieldInputLabel = {};
    if (!isObject(fieldInputIcon)) fieldInputIcon = {};
    if (!isObject(fieldInputDropdown)) fieldInputDropdown = {};
    if (!isObject(fieldInputDropdownButton)) fieldInputDropdownButton = {};
    if (!isObject(fieldInputDropdownSelectBox)) fieldInputDropdownSelectBox = {};

    // validate the colKey
    if (!isString(colKey)) return fail("colKey must be a string.");
    if (!isString(targetTableId)) return fail("targetTableId must be a string.");
    if (!isString(tableName)) return fail("tableName must be a string.");
    // trim for safety
    colKey = colKey.trim();
    targetTableId = targetTableId.trim();
    tableName = tableName.trim();
    // validate the length
    if (colKey.length === 0) return fail("colKey must be a non-empty string.");
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string.");
    if (tableName.length === 0) return fail("tableName must be a non-empty string.");

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates must be an object with an array 'op' for the operation buffer.");

    // validate tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(tablesInformation.tables)) return fail("tablesInformation must have a 'tables' object.");

    if (!tablesInformation.tables[tableName]) return fail(`tablesInformation.tables must have a key for the tableName "${tableName}".`);

    // get the table
    let table = tablesStates[targetTableId];
    // validate it is an aqTable
    if (!table || typeof table.columnNames !== "function") return fail(`table with id "${targetTableId}" not found in tablesStates or is not an Arquero table.`);
    if (table.columnNames().length === 0) return fail(`table with id "${targetTableId}" has no columns.`);

    // get the table info
    let tableInfo = tablesInformation.tables[tableName];
    // check that the tableInfo is an object
    if (!isObject(tableInfo)) return fail(`tablesInformation.tables[${tableName}] must be an object with the information of the table.`);
    // validate that tableInfo has a dropdown field
    let dropdownFields = tableInfo.dropdownFields;
    // guard it just in case
    if (!Array.isArray(dropdownFields)) dropdownFields = [];

    // check if the field is required or not
    const isDropdownField = dropdownFields.includes(colKey);

    // create the field input element (wrapper of the field control and the label and the dropdown menu).
    let field_input;
    try{
        // create the HTML element
        field_input = document.createElement("div");
        // add the class to the field input container element.
        field_input.className = Array.isArray(fieldInput.classes)? utils.joinArrayElements(fieldInput.classes) : "";
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderFieldInput]: ${err?.message?? 'Error creating the field input container element.'}`
            }
        }
    }

    // create the field control element
    let field_control;
    try{
        // create the HTML element
        field_control = document.createElement("div");
        // add the class for the field control element.
        field_control.className = Array.isArray(fieldInputControl.classes) ? utils.joinArrayElements(fieldInputControl.classes) : "";
        // add an attribute to the field control to recognize the column that it is representing
        field_control.dataset.colKey = colKey;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the field control element.'}`
            }
        }
    }


    // create the input
    // structure example:
    // <input
    //     id="localizacionInput_1"
    //     name="localizacion_1"
    //     class="field-input__input"
    //     type="text"
    //     autocomplete="off"
    //     required
    // />
    let input;
    try{
        // create the HTML element
        input = document.createElement("input");
        input.type = "text";
        input.className = (Array.isArray(fieldInputInput.classes))? utils.joinArrayElements(fieldInputInput.classes) : "";
        input.autocomplete = "off";
        input.required = isDropdownField;
        input.id = `Input_${colKey}_${targetTableId}`;
        input.name = `Input_${colKey}_${targetTableId}`;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the input element.'}`
            }
        }
    }


    // create the label
    // structure example:
    // <label class="field-input__label" for="localizacionInput_1">Localización importante tenerla</label>
    let label;
    try{
        // create the HTML element
        label = document.createElement("label");
        label.className = (Array.isArray(fieldInputLabel.classes)) ? utils.joinArrayElements(fieldInputLabel.classes) : "";
        label.htmlFor = input.id;
        label.textContent = colKey;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the label element.'}`
            }
        }
    }


    // create the svg icon for the dropdown
    // structure example:
    // <svg class="icon icon--triangle-right">
    //     <use href="../../components/images/sprite.svg#triangle-right"></use>
    // </svg>
    const SVG_NS = isNonEmptyString(fieldInputIcon.SVG_NS) ? fieldInputIcon.SVG_NS : "http://www.w3.org/2000/svg";
    let svg;
    try{
        if (isDropdownField){
            // create the svg element.
            svg = document.createElementNS(SVG_NS, "svg");
            // add the icon classes to the svg element.
            const svgClasses = Array.isArray(fieldInputIcon.classes) ? utils.joinArrayElements(fieldInputIcon.classes) : "";
            if (svgClasses) svg.setAttribute("class", svgClasses);
            svg.id = `Icon_${colKey}_${targetTableId}`;
        };
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the svg element.'}`
            }
        };
    };



    // create the use that goes inside the svg element.
    // <use href="../../components/images/sprite.svg#triangle-right"></use>
    let use;
    try{
        if (isDropdownField){
            // create the use element
            use = document.createElementNS(SVG_NS, "use");
            // get the icon url from the cfg object
            const iconURL = isString(fieldInputIcon.url) ? fieldInputIcon.url : "../../components/images/sprite.svg#triangle-right";
            use.setAttribute("href", iconURL);
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the use element for the svg icon.'}`
            }
        }
    }

    // append the label to the container
    field_input.appendChild(label);

    // append the input and the svg to the field control.
    field_control.appendChild(input);

    // append the use to the svg element.
    // if !isKeyField, the use element won't be created.
    if (use) svg.appendChild(use);
    // append the svg structure to the field control.
    // if !isKeyField, the svg element won't be created.
    if (svg) field_control.appendChild(svg);

    // append the field control to the global container.
    field_input.appendChild(field_control);

    // so now, if the field is a key field, the input has a triangle triangle to dropdown a menu, and this should show a dropdown menu with all the posible values.
    // if the colKey is not a key field, return the field input structure as-is.
    if (!isDropdownField) return {ok: true, data: field_input};

    // make the menu selector items.
    let dropdown;
    try{
        // create the element.
        dropdown = document.createElement("div");1
        // add the classes for the dropdown container.
        dropdown.className = (Array.isArray(fieldInputDropdown.classes))? utils.joinArrayElements(fieldInputDropdown.classes) : "";
        dropdown.id = `Dropdown_${colKey}_${targetTableId}`;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the dropdown menu for the field input.'}`
            }
        }
    }

    // get all the different values
    let uniqueRowValues;
    try{
        // get all the values
        const rowValues = table.column(colKey).values().filter(v => v !== null && v !== undefined);
        // now make a set out of them
        uniqueRowValues = Array.from(new Set(rowValues));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error getting the unique values for the dropdown menu.'}`
            }
        };
    };

    // now we want to create this structure for each of the unique values in the column.
    // <div class="selectbox"><button type="button" class="cell-option">id</button></div>.
    // we iterate over the values and start doing this.
    try{
        // iterate over the unique row values.
        uniqueRowValues.forEach(value => {
            // create the container for the selector item.
            const selectbox = document.createElement("div");
            // assign the class name for the selectbox container.
            selectbox.className = (Array.isArray(fieldInputDropdownSelectBox.classes))? utils.joinArrayElements(fieldInputDropdownSelectBox.classes) : "";

            // create the button element for the selector item.
            const button = document.createElement("button");
            // configure the button.
            button.type = isNonEmptyString(fieldInputDropdownButton.type) ? fieldInputDropdownButton.type : "button";
            button.className = (Array.isArray(fieldInputDropdownButton.classes))? utils.joinArrayElements(fieldInputDropdownButton.classes) : "";
            button.textContent = String(value);

            // append the button to the selectbox
            selectbox.appendChild(button);
            // append the selectbox to the dropdown container
            dropdown.appendChild(selectbox);
        });
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the dropdown menu items for the field input.'}`
            }
        };
    };

    // finally append the dropdown menu to the field input container.
    field_input.appendChild(dropdown);

    // return the normal operation
    return {ok: true, data: field_input}
};

/**
 * Function to render the inputs of the input formulary for the insertion of new values into the table.
 * Function creates a formulary with all the fields for the insertion of new values for each of the columns in the table.
 *
 * Key fields are compulsory for the insertion.
 * Non-key fields are not compulsory for the insertion.
 *
 * Inputs have a dropdown menu downside with all the unique values in the column to facilitate the insertion of new values that
 * are already in the table for the fields.
 *
 * @param {String} targetTableId id of the table that we want to create the input formulary for.
 * @param {String} containerId id of the container in which we want to render the input formulary.
 * @param {Object} tablesStates object that contains the operation buffer and the current state of the tables.
 * @param {Object} tablesInformation object that contains the information of the tables (tables, views, and keys...)
 * @param {Object} cfg configuration object for the rendering of the input formulary. (basically tells renderFieldInput how to make the job).
 * cfg file can be empty cause it is later guarded in the renderInputField.
 *
 * @returns {{ok: true, data: HTMLElement} || {ok: false, error: {message: String}}} standard response for a sync function. Function does not mutate the DOM, just returns a DOM element to be appendended somewhere.
 */
export function renderFormularyInputFieldGroup(targetTableId, tableName, tablesStates, tablesInformation, cfg = {} ){
    // helper function for the error return
    const fail = (msg) => ({ ok: false, error: { message: `Error in [renderFormularyInputFieldGroup]: ${msg?? 'Unknown error'}` } });

    console.log(`print cfg: ${cfg}`);

    // validate the args
    if (!isString(targetTableId)) return fail("targetTableId must be a string.");
    if (!isString(tableName)) return fail("tableName must be a string.");

    // trim for safety
    targetTableId = targetTableId.trim();
    tableName = tableName.trim();

    // check the length
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string.");
    if (tableName.length === 0) return fail("tableName must be a non-empty string.");

    // check the tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object with an array 'op' for the operation buffer.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates must be an object with an array 'op' for the operation buffer.");
    if (!(targetTableId in tablesStates)) return fail(`tablesStates must have the targetTableId "${targetTableId}" as a key with the corresponding table as value.`);

    // check the tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object with a 'tables' object.");
    if (!(tablesInformation.tables)) return fail("tablesInformation must have a 'tables' object with the information of the tables.");

    // guard the configuration object
    cfg = isObject(cfg) ? cfg : {};

    // read the table. Prefer the initial snapshot when present, fallback to the current table state.
    let targetTable = tablesStates[`Init${targetTableId}`] ?? tablesStates[targetTableId];
    // validate the table
    if (!targetTable || typeof targetTable.columnNames !== "function") return fail(`table with id "${targetTableId}" not found in tablesStates or is not an Arquero table.`);

    // get the cols
    const cols = targetTable.columnNames();
    // check if it has cols, if it does not have them, we will return
    if (cols.length === 0) return fail(`table with id "${targetTableId}" has no columns.`);

    // filter the columns to only get the important ones for the table
    const incrementalFields = tablesInformation.tables[tableName]?.incrementalFields ?? []
    const autoFields = tablesInformation.tables[tableName]?.autoFields ?? [];
    const tableBaseColumns = isObject(tablesInformation.tables[tableName]?.columns)? Object.keys(tablesInformation.tables[tableName].columns) : [];
    const fieldsToRender = cols.filter(col => (!incrementalFields.includes(col) && tableBaseColumns.includes(col) && !autoFields.includes(col)));

    // if there are no fields to render, just return an error.
    if (fieldsToRender.length === 0) return fail(`table with id "${targetTableId}" has no columns that are defined as incremental or dropdown fields in tablesInformation.`);

    // guard the cfg.render object
    cfg.render = isObject(cfg.render) ? cfg.render : {};

    // create the container that will have the inputs inside
    let {
        fieldGroupContainer = {}
    } = cfg.render ?? {};

    // guard the fieldGroupContainer
    if (!isObject(fieldGroupContainer)) fieldGroupContainer = {};

    // create the container
    const container = document.createElement("div");
    container.className = Array.isArray(fieldGroupContainer.classes) ? utils.joinArrayElements(fieldGroupContainer.classes) : "";
    container.id = isNonEmptyString(fieldGroupContainer.id) ? fieldGroupContainer.id : "";

    if (!(container instanceof HTMLElement)) return fail("Failed creating the fields container.");

    // now we want to create an input field for each of the columns in the table.
    try{
        for (const colKey of fieldsToRender) {
            // get the new input field
            const newFieldInput = utils.unwrapSync(renderInputField(colKey, targetTableId, tableName, tablesStates, tablesInformation, cfg));
            // validate it
            if (!(newFieldInput instanceof HTMLElement)) return fail(`renderInputField did not return a valid HTMLElement for column "${colKey}".`);
            // append the new field input to the container.
            container.appendChild(newFieldInput);
        };
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderFormularyInputFieldGroup]: ${err?.message?? 'Error during the creation of the input fields for the formulary.'}`
            }
        };
    };

    return {ok: true, data: container};
}


/**
 * Function to render the confirm and cancel buttons for the formulary for the insertion of new values into the table.
 *
 * @param {String} containerId id of the container in which we want to render the buttons.
 * @param {Object[String: Array[String]]} cfg object with the configuration for the rendering of the buttons. (generally contains all the info for rendering the inputs).
 * @param {Object} cfg.render object that contains the configuration for the rendering of the buttons. It can contain a 'render' field with a boolean value to indicate if we want to render the buttons or not (default is true).
 * @param {Object} cfg.render.buttonContainer array of classes to add to the button container element.
 * @param {String[]} cfg.render.buttonContainer.classes array of classes to add to the button container element.
 * @param {Object} cfg.render.cancelButton array of classes to add to the cancel button element.
 * @param {String[]} cfg.render.cancelButton.classes array of classes to add to the cancel button element.
 * @param {Object} cfg.render.insertButton array of classes to add to the insert button element.
 * @param {String[]} cfg.render.insertButton.classes array of classes to add to the insert button element.
 *
 * @returns {{ok: true, data: HTMLElemnt} || {ok: false, error: {message: String}}} standard response for a sync function. Function does not mutate the DOM, just returns a DOM element to be appendended somewhere.
 *
 * HTMLElement structure example:
 *
 * <div class="insertion-formulary__tail">
 *  <button type="button" class="button button--reset" id="cancelButton">Cancel</button>
 *  <button type="submit" class="button button--insert" id="insertButton">Insert</button>
 * </div>
 *
 */
export function renderCancelConfirmFormularyButtons(cfg = {}){
    // helper for the failing
    const fail = (msg) => ({ ok: false, error: { message: `Error in [renderCancelConfirmFormularyButtons]: ${msg?? 'Unknown error'}` } });

    // guard the cfg parameter
    cfg = isObject(cfg) ? cfg : {};

    // guard the render from the cfg object
    cfg.render = isObject(cfg.render) ? cfg.render : {};

    // de-structure the required classes
    // actually for this I won't use default classes. (if there are not buttonContainer, cancelButton, or confirmButton fields in the cfg object, I will render the structure classLess').
    let {
        buttonContainer = {},
        cancelButton = {},
        insertButton = {}
    } = cfg.render ?? {};

    // validate the objects for each HTMLElement
    if (!isObject(buttonContainer)) return fail("buttonContainer field in cfg object must be an object.");
    if (!isObject(cancelButton)) return fail("cancelButton field in cfg object must be an object.");
    if (!isObject(insertButton)) return fail("insertButton field in cfg object must be an object.");

    // create the div that contains the buttons
    const buttonContainerDiv = document.createElement("div");
    // add the clases for the button container
    buttonContainerDiv.className = (Array.isArray(buttonContainer.classes)) ? utils.joinArrayElements(buttonContainer.classes) : "";
    buttonContainerDiv.id = isNonEmptyString(buttonContainer.id) ? buttonContainer.id : "";

    // create the cancel button
    const cancelBtn = document.createElement("button");
    cancelBtn.type = "button";
    cancelBtn.className = (Array.isArray(cancelButton.classes)) ? utils.joinArrayElements(cancelButton.classes) : "";
    cancelBtn.id = isNonEmptyString(cancelButton.id) ? cancelButton.id : "cancelButtonFormulary";
    cancelBtn.textContent = "Cancel";

    // create the confirm button
    const insertBtn = document.createElement("button");
    insertBtn.type = "button";
    insertBtn.className = (Array.isArray(insertButton.classes)) ? utils.joinArrayElements(insertButton.classes) : "";
    insertBtn.id = isNonEmptyString(insertButton.id) ? insertButton.id : "insertButtonFormulary";
    insertBtn.textContent = isNonEmptyString(insertButton.textContent) ? insertButton.textContent : "Insert";

    // make the appending to the container
    buttonContainerDiv.appendChild(cancelBtn);
    buttonContainerDiv.appendChild(insertBtn);

    // return
    return {ok: true, data: buttonContainerDiv};
}


/**
 * Function to render the header of the formulary for the insertion of new values into the table.
 *
 * @param {Object} cfg object with the configuration for the rendering of the header.
 * @param {Object} cfg.render object that contains the configuration for the rendering of the header. It can contain a 'render' field with a boolean value to indicate if we want to render the header or not (default is true).
 * @param {Object} cfg.render.headerContainer object with the configuration for the header container element (the wrapper of the header title). It can contain a 'classes' field with an array of classes to add to the header container element.
 * @param {String[]} cfg.render.headerContainer.classes array of classes to add to the header container element.
 * @param {String} cfg.render.headerContainer.id string with the id to add to the header container element.
 * @param {Object} cfg.render.header object with the configuration for the header title element. It can contain a 'type' field with the type of the header title element (h1, h2, h3, h4, h5, or h6), a 'textContent' field with the text content of the header title element, a 'classes' field with an array of classes to add to the header title element, and an 'id' field with the id to add to the header title element.
 * @param {String} cfg.render.header.type string with the type of the header title element (h1, h2, h3, h4, h5, or h6). If the type is not valid or not provided, it will default to "h3".
 * @param {String} cfg.render.header.textContent string with the text content of the header title element. If not provided, it will default to an empty string.
 * @param {String[]} cfg.render.header.classes array of classes to add to the header title element.
 * @param {String} cfg.render.header.id string with the id to add to the header title element.
 *
 * Example of the expected HTML structure for the header:
 *    <div class="insertion-formulary__header">
 *        <h3>Insert field values</h3>
 *    </div>
 *
 * @returns {ok: true, data: HTMLElement} || {ok: false, error: {message: String}} standard response for a sync function. Function does not mutate the DOM, just returns a DOM element to be appendended somewhere.
*/
export function renderFormularyHeader(cfg = {}){
    // helper for the failing
    const fail = (msg) => ({ ok: false, error: { message: `Error in [renderFormularyHeader]: ${msg?? 'Unknown error'}` } });

    // guard the cfg parameter
    cfg = isObject(cfg) ? cfg : {};

    // guard the cfg.render object
    cfg.render = isObject(cfg.render) ? cfg.render : {};

    // get the header container from it
    let {
        headerContainer = {},
        header = {}
    } = cfg.render;

    // guard it
    if (!isObject(headerContainer)) headerContainer = {};
    if (!isObject(header)) header = {};

    // create the header container
    let headerContainerDiv = document.createElement("div");

    // add the classes and id for the header container
    headerContainerDiv.className = (Array.isArray(headerContainer.classes)) ? utils.joinArrayElements(headerContainer.classes) : "";
    headerContainerDiv.id = isNonEmptyString(headerContainer.id) ? headerContainer.id : "";

    // create the title (h3 element) for the formulary header.

    // get the header type
    let headerType = isString(header.type) ? header.type : "h3";
    // trim for safety
    headerType = headerType.trim();
    // validate it
    headerType = isValidHeaderType(headerType) ? headerType : "h3";

    let title = document.createElement(headerType);
    title.textContent = isNonEmptyString(header.textContent) ? header.textContent : "";
    title.className = (Array.isArray(header.classes)) ? utils.joinArrayElements(header.classes) : "";
    title.id = isNonEmptyString(header.id) ? header.id : "";

    // append the title to the header container
    headerContainerDiv.appendChild(title);

    // return the final appended container with the title inside.
    return {ok: true, data: headerContainerDiv}
}


/**
 * Function to render a full formulary for the insertion of new values into the table.
 * Function calls the corresponding functions to create the different elements of the formulary (header, input fields, and buttons).
 * Function creates the form containe and it appends the different elements inside.
 * Function finally appends the form container (filled with inputs, header and buttons) to the container with the id provided in the arguments.
 *
 * @param {String} containerId
 * @param {String} targetTableId
 * @param {Object} tablesStates
 * @param {Object} tablesInformation
 * @param {Object} cfg Object that contains the configuration for the rendering of the formulary.
 * @param {Object} cfg.render object that contains the configuration for the rendering of the formulary. It can contain a 'render' field with a boolean value to indicate if we want to render the header, buttons, or inputs or not (default is true for all).
 * @param {Object} cfg.render.formulary object with the configuration for the form element that contains the whole formulary. It can contain a 'classes' field with an array of classes to add to the form element, and an 'id' field with the id to add to the form element.
 * @param {String[]} cfg.render.formulary.classes array of classes to add to the form element that contains the whole formulary.
 * @param {String} cfg.render.formulary.id string with the id to add to the form element that contains the whole formulary.
 *
 * Example of the cfg object for the rendering and binding of the formulary:
 *
 * const formularyCfg = {
 * render: {
 *   formulary: {classes: [], id: `insertRowForm${tableId}`},
 *   headerContainer: {classes: ["insertion-formulary__header"]},
 *   header: {classes: [], type: "h3", textContent: "Insert field values"},
 *   fieldGroupContainer : {classes: ["insertion-formulary__body"], id: ""},
 *   fieldInput : {classes: ["field-input"]},
 *   fieldInputControl : {classes: ["field-input__control"]},
 *   fieldInputInput : {classes: ["field-input__input"]},
 *   fieldInputLabel : {classes: ["field-input__label"]},
 *   fieldInputIcon : {classes: ["icon", "icon--triangle-right"]},
 *   fieldInputDropdown : {classes: ["dropdown",  "dropdown--selector", "dropdown--field", "hidden"]},
 *   fieldInputDropdownButton : {classes: ["cell-option"]},
 *   fieldInputDropdownSelectBox : {classes: ["selectbox"]},
 *   buttonContainer: {classes: ["insertion-formulary__tail"], id: `formulary-button-container-${tableId}`},
 *   insertButton: {classes: ["button", "button--insert"], id: `insertButton-${tableId}`, textContent: "Insert"},
 *   cancelButton: {classes: ["button", "button--reset"], id: `cancelButton-${tableId}`, textContent: "Cancel"}
 * },
 *
 * dynamics: {
 *   fieldInputDropdown: {
 *     click: {
 *       toggleClasses : ["hidden"]
 *     },
 *     selector: 'div.dropdown--field'
 *   },
 *
 *   fieldInputIcon: {
 *     click: {
 *       toggleClasses: ["icon--rotated"]
 *     },
 *     selector: 'input.field-input__icon'
 *   }
 *  }
 * };
 *
 *
 * '
 * @param {Object} options optional parameters for the function, including 'timeout' for the input writing logging.
 * @param {Number} options.timeout time in milliseconds to wait after the user stops typing to register the input writing. Default is 250ms.
 *
 * @returns {Object} standard response for a sync function. Function does not mutate the DOM, just returns a DOM element to be appendended somewhere.
 */
export function renderTableInsertionFormulary(containerId, targetTableId, tablesStates, tableData, tablesInformation, registry, cfg = {}, options = {}){
    // helper for the failing
    const fail = (msg) => ({ ok: false, error: { message: `Error in [renderTableInsertionFormulary]: ${msg?? 'Unknown error'}` } });

    // let's check the variables
    if (!isString(containerId)) return fail("containerId must be a string.");
    if (!isString(targetTableId)) return fail("targetTableId must be a string.");
    // trim for safety
    containerId = containerId.trim();
    targetTableId = targetTableId.trim();

    // check the tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object with an array 'op' for the operation buffer.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates must be an object with an array 'op' for the operation buffer.");
    if (!(targetTableId in tablesStates)) return fail(`tablesStates must have the targetTableId "${targetTableId}" as a key with the corresponding table as value.`);

    // check the tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object with a 'tables' object.");
    if (!(tablesInformation.tables)) return fail("tablesInformation must have a 'tables' object with the information of the tables.");

    // check the tableData
    if (!isObject(tableData)) return fail("tableData must be an object with the data of the tables.");
    if (!('bases' in tableData) || !('views' in tableData)) return fail("tableData must be an object with a 'bases' or 'views' object with the data of the tables.");

    // check the registry
    if (!isObject(registry)) return fail("registry must be an object with the registry of the tables.");
    if (typeof registry.getGrid !== "function") return fail("registry must have a getGrid function to get the grid instance of the table.");

    // get the database tablename for the targetTableId from tablesInformation to check if the table is known or not
    let tableName;
    try{
        tableName = utils.unwrapSync(utils.getTableNameFromTableId(targetTableId, tablesStates, tablesInformation));
        // validate it
        if (!isNonEmptyString(tableName)) return fail(`The table with id "${targetTableId}" does not have a valid table name in tablesInformation.`);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err?.message?? 'Error checking if the target table is included in the tablesInformation.'}`
            }
        }
    }
    // check if the tableName if part of the tablesInformation (bit redundant, cause getTableNameFromTableId should fail if the table is not in tablesInformation, but just in case)
    if (!(tableName in tablesInformation.tables)) return fail(`tablesInformation.tables must have the targetTableId "${targetTableId}" as a key with the corresponding table information as value.`);

    // guard the cfg parameter
    cfg = isObject(cfg) ? cfg : {};

    // guard the cfg.render object
    cfg.render = isObject(cfg.render) ? cfg.render : {};

    // get the container where the formulary will be rendered
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`Container with id "${containerId}" not found.`);

    // Always create a fresh form and inject it into the container.
    let formularyForm = document.createElement("form");

    // get the formulary object from the cfg to configure it
    let {
        formulary = {}
    }= cfg.render;

    if (!isObject(formulary)) formulary = {};

    // add className and id to the formulary form element
    formularyForm.className = (Array.isArray(formulary.classes)) ? utils.joinArrayElements(formulary.classes) : "";
    if (isNonEmptyString(formulary.id)) {
        formularyForm.id = formulary.id.trim();
    }

    // always rebuild form content from scratch
    formularyForm.innerHTML = "";

    // render the formulary title
    let header;
    try{
        // get the header
        header = utils.unwrapSync(renderFormularyHeader(cfg));
        // validate it as an HTMLElement
        if (!(header instanceof HTMLElement)) return fail("renderFormularyHeader did not return a valid HTMLElement.");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err.message ?? 'rendering the formulary header.'}`
            }
        };
    }

    let fieldInputGroup;
    // render the formulary input fieilds
    try{
        // get the input field
        fieldInputGroup = utils.unwrapSync(renderFormularyInputFieldGroup(targetTableId, tableName, tablesStates, tablesInformation, cfg));
        // validate it as an HTMLElement
        if (!(fieldInputGroup instanceof HTMLElement)) return fail("renderFormularyInputFieldGroup did not return a valid HTMLElement.");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err.message ?? 'rendering the field input group.'}`
            }
        };
    }

    let buttons;
    // render the formulary buttons (confirm and cancel)
    try{
        // get the buttons
        buttons = utils.unwrapSync(renderCancelConfirmFormularyButtons(cfg));
        // validate it as an HTMLElement
        if (!(buttons instanceof HTMLElement)) return fail("renderCancelConfirmFormularyButtons did not return a valid HTMLElement.");

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err.message ?? 'rendering the formulary buttons.'}`
            }
        };
    }


    // try to append them all together in the container
    try{
        // append header
        formularyForm.appendChild(header);
        // append field input group
        formularyForm.appendChild(fieldInputGroup);
        // append buttons
        formularyForm.appendChild(buttons);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err.message ?? 'appending the header, field input group, and buttons to the container after creation.'}`
            }
        };
    };

    // add the formulary to the wrapper container
    try{
        container.innerHTML = "";
        container.appendChild(formularyForm);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err?.message?? 'Error appending the formulary to the wrapper container.'}`
            }
        }
    };

    // Bind input behavior and cancel button behavior.
    try{
        // CALL THE GENERAL BINDER FOR THE FORMULARY (input fields + dropdowns if they have + buttons (cancel and confirm)).
        utils.unwrapSync(bindInsertionFormularyElements(containerId, tablesStates, cfg, options));

        const cancelButtonId = isNonEmptyString(cfg?.render?.cancelButton?.id)
            ? cfg.render.cancelButton.id.trim()
            : `cancelButton-${targetTableId}`;
        utils.unwrapSync(bindCancelFormularyButton(cancelButtonId, tablesStates, cfg));

        const insertButtonId = isNonEmptyString(cfg?.render?.insertButton?.id)? cfg.render.insertButton.id.trim()
            : `insertButton-${targetTableId}`;

        utils.unwrapSync(bindInsertFormularyButton(insertButtonId, targetTableId, tablesStates, tablesInformation, tableData, registry, cfg, options));

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderTableInsertionFormulary]: ${err?.message?? 'Error during the binding of the formulary behaviors.'}`
            }
        }
    }

    // try {
    //     const suffix = `_${targetTableId}`;
    //     const inputs = formularyForm.querySelectorAll('input[id^="Input_"]');

    //     for (const input of inputs) {
    //         if (!(input instanceof HTMLInputElement)) continue;

    //         const encoded = input.id.slice("Input_".length);
    //         if (!encoded.endsWith(suffix)) continue;

    //         const colKey = encoded.slice(0, encoded.length - suffix.length);
    //         if (!isNonEmptyString(colKey)) continue;

    //         utils.unwrapSync(
    //             bindInputWritingForTableFieldInsertion(
    //                 input.id,
    //                 targetTableId,
    //                 colKey,
    //                 tablesStates,
    //                 tablesInformation
    //             )
    //         );
    //     }
    // } catch (err) {
    //     return {
    //         ok: false,
    //         error: {
    //             message: `Error caught in [renderTableInsertionFormulary]: ${err?.message ?? 'Error binding input behavior.'}`
    //         }
    //     };
    // }

    // normal return.
    return {ok: true, data: formularyForm};
}


/**
 * Function to render an input field knowing the name that we want to give it and the values that we want to show in the dropdown.
 * Function assigns to the HTML field-input element.
 *
 * NOTA: cfg should contain and id for the input element.
 *
 * @param {String} fieldName name of the input field (optional). If no input name is specified, it will be an empty string.
 * @param {Array<String|Number>} dropdownValues values to display in the dropdown.
 * @param {Object} cfg configuration object (optional). If no configuration is specified, it will be an empty object.
 * @param {Object} tablesStates object that contains the operation buffer and the current state of the tables.
 * @param {Object} cfg Object that contains the configuration for the rendering of the formulary.
 * @param {Object} cfg.render object that contains the configuration for the rendering of the formulary. It can contain a 'render' field with a boolean value to indicate if we want to render the header, buttons, or inputs or not (default is true for all).
 * @param {Object} cfg.render.formulary object with the configuration for the form element that contains the whole formulary. It can contain a 'classes' field with an array of classes to add to the form element, and an 'id' field with the id to add to the form element.
 * @param {String[]} cfg.render.formulary.classes array of classes to add to the form element that contains the whole formulary.
 * @param {String} cfg.render.formulary.id string with the id to add to the form element that contains the whole formulary.
 *
 * @param {{ok: true, data: HTMLElement} || {ok: false, error: {message: String}}} standard response for a sync function. Function does not mutate the DOM, just returns a DOM element to be appendended somewhere.
 */
export function renderInputFieldManually(fieldName = '', dropdownValues= [], cfg = {}){
    // helper for the fail
    const fail = (msg) => ({ ok: false, error: { message: `Error in [renderInputFieldManually]: ${msg?? 'Unknown error'}` } });

    // guard the fieldName
    fieldName = isString(fieldName) ? fieldName.trim() : "";
    dropdownValues = Array.isArray(dropdownValues) ? dropdownValues : [];
    cfg = isObject(cfg) ? cfg : {};

    // filter dropdown values to only include non-empty strings (numeric values accepted and stringified)
    dropdownValues = dropdownValues
        .filter((val) => isString(val) || isNumeric(val))
        .map((val) => String(val).trim())
        .filter((val) => val.length > 0);

    // now we start with the rendering
    // de-structure to get the specific classes for the field input.
    let {
        fieldInput = {},
        fieldInputControl = {},
        fieldInputInput = {},
        fieldInputLabel = {},
        fieldInputIcon = {},
        fieldInputDropdown = {},
        fieldInputDropdownButton = {},
        fieldInputDropdownSelectBox = {}
    } = isObject(cfg.render)? cfg.render : {};

    // guard the classes for the field input
    if (!isObject(fieldInput)) fieldInput = {};
    if (!isObject(fieldInputControl)) fieldInputControl = {};
    if (!isObject(fieldInputInput)) fieldInputInput = {};
    if (!isObject(fieldInputLabel)) fieldInputLabel = {};
    if (!isObject(fieldInputIcon)) fieldInputIcon = {};
    if (!isObject(fieldInputDropdown)) fieldInputDropdown = {};
    if (!isObject(fieldInputDropdownButton)) fieldInputDropdownButton = {};
    if (!isObject(fieldInputDropdownSelectBox)) fieldInputDropdownSelectBox = {};

    // get the unique dropdown values
    let uniqueDropdownOptions = [];
    try{
        // get all the unique values from the dropdownValues array.
        uniqueDropdownOptions = [...new Set(dropdownValues)];
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error getting the unique values for the dropdown menu.'}`
            }
        };
    };

    // boolean variable to indicate if the field has a dropdown menu or not.
    // Dependent fields can start with an empty menu and receive options later.
    const isDropdownField = fieldInputDropdown.enabled === true || uniqueDropdownOptions.length > 0;

    // we start with the creation of the field input.
    // create the field input element (wrapper of the field control and the label and the dropdown menu).
    let field_input;
    try{
        // create the HTML element
        field_input = document.createElement("div");
        // add the class to the field input container element.
        field_input.className = Array.isArray(fieldInput.classes)? utils.joinArrayElements(fieldInput.classes) : "";
        const fieldInputId = isNonEmptyString(fieldInput.id)
            ? fieldInput.id.trim()
            : `fieldInput_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
        field_input.id = fieldInputId;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderFieldInput]: ${err?.message?? 'Error creating the field input container element.'}`
            }
        }
    }

    // create the field control element
    let field_control;
    try{
        // create the HTML element
        field_control = document.createElement("div");
        // add the class for the field control element.
        field_control.className = Array.isArray(fieldInputControl.classes) ? utils.joinArrayElements(fieldInputControl.classes) : "";
        // add an attribute to the field control to recognize the column that it is representing
        field_control.dataset.fieldName = fieldName;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the field control element.'}`
            }
        }
    }


    // create the input
    // structure example:
    // <input
    //     id="localizacionInput_1"
    //     name="localizacion_1"
    //     class="field-input__input"
    //     type="text"
    //     autocomplete="off"
    //     required
    // />
    let input;
    try{
        // create the HTML element
        input = document.createElement("input");
        input.type = "text";
        input.className = (Array.isArray(fieldInputInput.classes))? utils.joinArrayElements(fieldInputInput.classes) : "";
        input.autocomplete = "off";
        input.dataset.fieldName = fieldName;
        input.dataset.isDropdown = isDropdownField ? "true" : "false";
        const inputId = isNonEmptyString(fieldInputInput.id)
            ? fieldInputInput.id.trim()
            : `Input_Field_${field_input.id}`;
        input.id = inputId;
        input.name = inputId;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the input element.'}`
            }
        }
    }


    // create the label
    // structure example:
    // <label class="field-input__label" for="localizacionInput_1">Localización importante tenerla</label>
    let label;
    try{
        // create the HTML element
        label = document.createElement("label");
        label.className = (Array.isArray(fieldInputLabel.classes)) ? utils.joinArrayElements(fieldInputLabel.classes) : "";
        label.htmlFor = input.id;
        label.textContent = fieldName;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the label element.'}`
            }
        }
    }


    // create the svg icon for the dropdown
    // structure example:
    // <svg class="icon icon--triangle-right">
    //     <use href="../../components/images/sprite.svg#triangle-right"></use>
    // </svg>
    const SVG_NS = isNonEmptyString(fieldInputIcon.SVG_NS) ? fieldInputIcon.SVG_NS : "http://www.w3.org/2000/svg";
    let svg;
    try{
        if (isDropdownField){
            // create the svg element.
            svg = document.createElementNS(SVG_NS, "svg");
            // add the icon classes to the svg element.
            const svgClasses = Array.isArray(fieldInputIcon.classes) ? utils.joinArrayElements(fieldInputIcon.classes) : "";
            if (svgClasses) svg.setAttribute("class", svgClasses);
            svg.id = `Icon_${input.id}`;
        };
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the svg element.'}`
            }
        };
    };


    // create the use that goes inside the svg element.
    // <use href="../../components/images/sprite.svg#triangle-right"></use>
    let use;
    try{
        if (isDropdownField){
            // create the use element
            use = document.createElementNS(SVG_NS, "use");
            // get the icon url from the cfg object
            const iconURL = isString(fieldInputIcon.url) ? fieldInputIcon.url : "../../components/images/sprite.svg#triangle-right";
            use.setAttribute("href", iconURL);
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the use element for the svg icon.'}`
            }
        }
    }

    // append the label to the container
    field_input.appendChild(label);

    // append the input and the svg to the field control.
    field_control.appendChild(input);

    // append the use to the svg element.
    // if !isKeyField, the use element won't be created.
    if (use) svg.appendChild(use);
    // append the svg structure to the field control.
    // if !isKeyField, the svg element won't be created.
    if (svg) field_control.appendChild(svg);

    // append the field control to the global container.
    field_input.appendChild(field_control);

    // so now, if the field is a key field, the input has a triangle triangle to dropdown a menu, and this should show a dropdown menu with all the posible values.
    // if the colKey is not a key field, return the field input structure as-is.
    if (!isDropdownField) return {ok: true, data: field_input};

    // make the menu selector items.
    let dropdown;
    try{
        // create the element.
        dropdown = document.createElement("div");
        // add the classes for the dropdown container.
        dropdown.className = (Array.isArray(fieldInputDropdown.classes))? utils.joinArrayElements(fieldInputDropdown.classes) : "";
        dropdown.id = isNonEmptyString(fieldInputDropdown.id)
            ? fieldInputDropdown.id.trim()
            : `Dropdown_${field_input.id}`;
    
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the dropdown menu for the field input.'}`
            }
        }
    }

    // now we want to create this structure for each of the unique values in the column.
    // <div class="selectbox"><button type="button" class="cell-option">id</button></div>.    
    // we iterate over the values and start doing this.
    try{
        // iterate over the unique row values.
        uniqueDropdownOptions.forEach(option => {
            // create the container for the selector item.
            const selectbox = document.createElement("div");
            // assign the class name for the selectbox container.
            selectbox.className = (Array.isArray(fieldInputDropdownSelectBox.classes))? utils.joinArrayElements(fieldInputDropdownSelectBox.classes) : "";
            selectbox.dataset.value = option;

            // create the button element for the selector item.
            const button = document.createElement("button");
            // configure the button.
            button.type = isNonEmptyString(fieldInputDropdownButton.type) ? fieldInputDropdownButton.type : "button";
            button.className = (Array.isArray(fieldInputDropdownButton.classes))? utils.joinArrayElements(fieldInputDropdownButton.classes) : "";
            button.textContent = option;
            button.dataset.value = option;

            // append the button to the selectbox
            selectbox.appendChild(button);
            // append the selectbox to the dropdown container
            dropdown.appendChild(selectbox);
        });
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderInputField]: ${err?.message?? 'Error creating the dropdown menu items for the field input.'}`
            }
        };
    };

    // finally append the dropdown menu to the field input container.
    field_input.appendChild(dropdown);

    // return the normal operation
    return {ok: true, data: field_input};
};



/**
 * Recursively merges plain configuration objects.
 *
 * Arrays are copied instead of merged, and later objects override earlier
 * primitive values. This lets a hierarchy node override shared render/dynamics
 * config without mutating the base `cfg`.
 *
 * From:
 * mergePlainObjects(
  {
    render: {
      fieldInput: {
        classes: ["field-input"]
      }
    }
  },
  {
    render: {
      fieldInput: {
        classes: ["field-input", "field-input--selected"]
      }
    }
  }
)
 *
 * To:
 *
  {
    render: {
      fieldInput: {
        classes: ["field-input", "field-input--selected"]
      }
    }
  }
 *
 * @param {...object} objects objects to merge from left to right.
 * @returns {object} merged object.
 */
function mergePlainObjects(...objects) {
    const out = {};

    for (const object of objects) {
        if (!isObject(object)) continue;

        for (const [key, value] of Object.entries(object)) {
            if (Array.isArray(value)) {
                out[key] = [...value];
            } else if (isObject(value) && isObject(out[key])) {
                out[key] = mergePlainObjects(out[key], value);
            } else if (isObject(value)) {
                out[key] = mergePlainObjects(value);
            } else {
                out[key] = value;
            }
        }
    }

    return out;
}


/**
 * Checks if a value already looks like the derived hierarchy graph.
 *
 * several helpers accept either the user-facing `cfg.hierarchy` object or the
 * graph returned by `buildInputFieldHierarchyGraph`; this predicate lets those
 * helpers skip rebuilding the graph when it is already available.
 *
 * Graph should have the shape:
 * {
 *   inputFieldIds: ["budgetInput", "partInput", "taskInput"],
 *
 *   nodesById: {
 *       budgetInput: {
 *       inputFieldId: "budgetInput",
 *       label: "Budget",
 *       sourceTableId: "BudgetScenarios",
 *       fieldName: "IdBudget",
 *       dependsOn: [],
 *       render: {}             // optional per-input render overrides.
 *       },
 *
 *       partInput: {
 *          inputFieldId: "partInput",
 *          label: "Part",
 *          sourceTableId: "BudgetParts",
 *          fieldName: "IdPart",
 *          dependsOn: [
 *              { inputFieldId: "budgetInput", fieldName: "IdBudget" }
 *          ],
 *          render: {}
 *       },
 *
 *       taskInput: {
 *          inputFieldId: "taskInput",
 *          label: "Task",
 *          sourceTableId: "Tasks",
 *          fieldName: "IdTask",
 *          dependsOn: [
 *              { inputFieldId: "partInput", fieldName: "IdPart" }
 *          ],
 *          render: {}
 *     },
 *
 *   influencesByInputFieldId: {
 *       budgetInput: ["partInput"],
 *       partInput: ["taskInput"],
 *       taskInput: []
 *   }
 * }
 *
 * @param {any} value value to inspect.
 * @returns {boolean} true when the value has the expected graph shape.
 */
function isInputFieldHierarchyGraph(value) {
    return isObject(value) && isObject(value.nodesById) && Array.isArray(value.inputFieldIds);
}


/**
 * Build the internal hierarchy graph from the standard hierarchy shape.
 *
 * This function does not read the DOM and does not render anything. It only
 * validates the declarative hierarchy config and derives the helper maps needed
 * by rendering and later refresh orchestration.
 *
 * Standard shape:
 * ```js
 * {
 *   budgetInput: {
 *     sourceTableId: "BudgetScenarios",
 *     fieldName: "IdBudget",
 *     dependsOn: []
 *   },
 *   partInput: {
 *     sourceTableId: "dtBudgetParts",
 *     fieldName: "IdPart",
 *     dependsOn: [
 *       { inputFieldId: "budgetInput", fieldName: "IdBudget" }
 *     ]
 *   }
 * }
 * ```
 *
 * Field meaning:
 * - `sourceTableId`: table in `tablesStates` where dropdown options are read.
 * - `fieldName`: column read from `sourceTableId`; this is the dropdown text and input value.
 * - `dependsOn`: parent inputs whose selected values filter this input's source table.
 *   Each dependency's `fieldName` is the column in this input's `sourceTableId`
 *   that should be compared with the parent input value.
 *
 * The returned graph includes:
 * - `inputFieldIds`: config keys in insertion order.
 * - `nodesById`: each input config indexed by input id.
 * - `influencesByInputFieldId`: reverse dependency map, e.g. parent -> children.
 *
 * Multiple inputs are handled as a dependency graph. A parent can influence many
 * children, and a child can depend on many parents. Cycles are detected later by
 * the render-order helper.
 *
 * @param {object} hierarchy object keyed by input field id.
 * @returns {{ok: true, data: {inputFieldIds: string[], nodesById: object, influencesByInputFieldId: object}} | {ok: false, error: {message: string}}}
 */
export function buildInputFieldHierarchyGraph(hierarchy = {}) {
    // helper for the fail
    const functionName = "buildInputFieldHierarchyGraph";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    // Some callers pass an already-built graph. In that case there is nothing
    // to normalize, so return it as-is.
    if (isInputFieldHierarchyGraph(hierarchy)) return {ok: true, data: hierarchy};
    if (!isObject(hierarchy)) return fail("hierarchy must be an object keyed by input field id.");

    const entries = Object.entries(hierarchy);
    if (entries.length === 0) return fail("hierarchy is empty.");

    // First pass: normalize each user-defined hierarchy entry into a predictable
    // node shape. At this point dependencies are only cleaned, not validated
    // against the full graph, because some parents may appear later in the object.
    const inputFieldIds = [];
    const nodesById = {};

    // iterate over the tableIds in hierarchy and create the nodesById object of the graph.
    // push the input field ids to the inputFieldIds array to keep the order of the inputs as they were defined.
    for (const [rawInputFieldId, rawNode] of entries) {
        // The object key is the DOM field-input id and the graph id. This is the
        // id later used by the binder to detect hierarchy-created inputs.
        if (!isNonEmptyString(rawInputFieldId)) return fail("Each hierarchy input key must be a non-empty string.");
        if (!isObject(rawNode)) return fail(`Hierarchy input "${rawInputFieldId}" must be an object.`);

        const inputFieldId = rawInputFieldId.trim();
        if (Object.prototype.hasOwnProperty.call(nodesById, inputFieldId)) return fail(`Duplicate hierarchy input id "${inputFieldId}".`);

        // These are the columns used to build this input's dropdown. `fieldName`
        // is the dropdown text and the value written to the input.
        if (!isNonEmptyString(rawNode.sourceTableId)) return fail(`Hierarchy input "${inputFieldId}" must define sourceTableId.`);
        if (!isNonEmptyString(rawNode.fieldName)) return fail(`Hierarchy input "${inputFieldId}" must define fieldName.`);

        const sourceTableId = rawNode.sourceTableId.trim();
        const fieldName = rawNode.fieldName.trim();

        if (Object.prototype.hasOwnProperty.call(rawNode, "dependsOn") && !Array.isArray(rawNode.dependsOn)) {
            return fail(`Hierarchy input "${inputFieldId}" dependsOn must be an array when provided.`);
        }

        const dependsOn = Array.isArray(rawNode.dependsOn) ? rawNode.dependsOn : [];
        const dependencyNodes = [];

        // Normalize dependencies into `{inputFieldId, fieldName}`. The
        // `inputFieldId` points to the parent input; `fieldName` is the column on
        // this node's source table that must match that parent value.
        for (const dep of dependsOn) {
            if (!isObject(dep)) return fail(`Each dependency for hierarchy input "${inputFieldId}" must be an object.`);

            if (!isNonEmptyString(dep.inputFieldId)) return fail(`Each dependency for hierarchy input "${inputFieldId}" must define inputFieldId.`);
            if (!isNonEmptyString(dep.fieldName)) return fail(`Each dependency for hierarchy input "${inputFieldId}" must define fieldName.`);

            const dependencyInputFieldId = dep.inputFieldId.trim();
            const dependencyFieldName = dep.fieldName.trim();

            dependencyNodes.push({
                inputFieldId: dependencyInputFieldId,
                fieldName: dependencyFieldName
            });
        }

        nodesById[inputFieldId] = {
            inputFieldId,
            label: isNonEmptyString(rawNode.label) ? rawNode.label.trim() : fieldName,
            sourceTableId,
            fieldName,
            dependsOn: dependencyNodes,
            render: isObject(rawNode.render) ? rawNode.render : {}
        };
        inputFieldIds.push(inputFieldId);
    }

    // Second pass: now that every node exists, validate that dependencies point
    // to real hierarchy inputs and build the reverse lookup used on parent click.
    const influencesByInputFieldId = Object.fromEntries(inputFieldIds.map(inputFieldId => [inputFieldId, []]));

    for (const inputFieldId of inputFieldIds) {
        const node = nodesById[inputFieldId];
        const validatedDependsOn = [];

        for (const dep of node.dependsOn) {
            if (!Object.prototype.hasOwnProperty.call(nodesById, dep.inputFieldId)) {
                return fail(`Hierarchy input "${inputFieldId}" depends on missing input "${dep.inputFieldId}".`);
            }

            // Reverse edge: if child depends on parent, parent influences child.
            // `onClickParentInputField` uses this map to refresh descendants on selections.
            influencesByInputFieldId[dep.inputFieldId].push(inputFieldId);
            validatedDependsOn.push(dep);
        }

        node.dependsOn = validatedDependsOn;
    }

    return {ok: true, data: {inputFieldIds, nodesById, influencesByInputFieldId}};
}


/**
 * Resolve the render order for hierarchy inputs.
 *
 * Parents are always returned before children, regardless of the order in which
 * keys appear in `hierarchy`. For example, if `partInput` depends on
 * `budgetInput`, the output will place `budgetInput` first.
 *
 * This is a topological traversal over the input graph. Complexity is linear:
 * O(number of inputs + number of dependencies), so for UI field hierarchies it
 * should be negligible compared with rendering DOM and filtering table rows.
 *
 * @param {object} hierarchyGraph graph returned by `buildInputFieldHierarchyGraph`.
 * @returns {{ok: true, data: string[]} | {ok: false, error: {message: string}}}
 */
function getHierarchyRenderOrder(hierarchyGraph) {
    const functionName = "getHierarchyRenderOrder";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isInputFieldHierarchyGraph(hierarchyGraph)) return fail("hierarchyGraph is invalid.");

    const ordered = [];
    const visiting = new Set();
    const visited = new Set();

    const visit = (inputFieldId) => {
        if (visited.has(inputFieldId)) return;
        if (visiting.has(inputFieldId)) throw new Error(`Circular input hierarchy dependency detected at "${inputFieldId}".`);
        const node = hierarchyGraph.nodesById[inputFieldId];
        if (!node) throw new Error(`Missing hierarchy input "${inputFieldId}".`);

        visiting.add(inputFieldId);
        for (const dep of node.dependsOn) visit(dep.inputFieldId);
        visiting.delete(inputFieldId);
        visited.add(inputFieldId);
        ordered.push(inputFieldId);
    };

    try {
        for (const inputFieldId of hierarchyGraph.inputFieldIds) visit(inputFieldId);
    } catch (err) {
        return fail(err?.message ?? "Could not resolve hierarchy render order.");
    }

    return {ok: true, data: ordered};
}


/**
 * Resolves an element by id using the document.
 *
 * Hierarchy input ids are treated as real DOM ids, so lookup is always done with
 * `document.getElementById(...)`. The helper returns a standard response so
 * callers can use `unwrapSync` and keep the try/catch flow consistent.
 *
 * @param {string} id DOM id to resolve.
 * @returns {{ok: true, data: HTMLElement} | {ok: false, error: {message: string}}}
 */
function getDocumentElementById(id) {
    const functionName = "getDocumentElementById";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    try {
        if (!isNonEmptyString(id)) return fail("id must be a non-empty string.");
        const element = document.getElementById(id.trim());
        if (!(element instanceof HTMLElement)) return fail(`No HTMLElement found with id "${id.trim()}".`);
        return {ok: true, data: element};
    } catch (err) {
        return fail(err?.message ?? "Could not resolve element from document.");
    }
}


/**
 * Reads the current value for a hierarchy input.
 *
 * The resolver prefers a snapshot from `options.valuesByInputId`; this is used
 * while re-rendering because the old DOM may be removed before every child has
 * been recalculated. When there is no snapshot, it reads the input from the DOM.
 *
 * The hierarchy field must contain an input. Dependency filters use the visible
 * `input.value`; `dataset.value` is intentionally ignored here.
 *
 * @param {string} inputFieldId hierarchy input id.
 * @param {object} options optional read settings.
 * @param {object} options.valuesByInputId optional snapshot produced by `captureHierarchyInputValues`.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}}
 */
function readHierarchyInputValue(inputFieldId, options = {}) {
    const functionName = "readHierarchyInputValue";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    try {
        if (!isNonEmptyString(inputFieldId)) return fail("inputFieldId must be a non-empty string.");
        inputFieldId = inputFieldId.trim();
        options = isObject(options) ? options : {};
        const valuesByInputId = isObject(options.valuesByInputId) ? options.valuesByInputId : {};

        if (Object.prototype.hasOwnProperty.call(valuesByInputId, inputFieldId)) {
            const snapshotValue = valuesByInputId[inputFieldId];
            return {ok: true, data: (isString(snapshotValue) || isNumeric(snapshotValue)) ? String(snapshotValue).trim() : ""};
        }

        // get input field
        const fieldElement = utils.unwrapSync(getDocumentElementById(inputFieldId));
        // get the input from the input field element. This is the idea behind it all.
        const input = (typeof HTMLInputElement !== "undefined" && fieldElement instanceof HTMLInputElement)
            ? fieldElement
            : fieldElement.querySelector?.("input");

        if (!(typeof HTMLInputElement !== "undefined" && input instanceof HTMLInputElement)) {
            return fail(`No input element found inside hierarchy field "${inputFieldId}".`);
        }

        return {ok: true, data: isString(input.value) ? input.value.trim() : ""};
    } catch (err) {
        return fail(err?.message ?? "Could not read hierarchy input value.");
    }
}


/**
 * Captures current hierarchy input values before a group re-render.
 *
 * The returned snapshot preserves the visible `input.value` so parent
 * selections can survive a full hierarchy render and still be used by child
 * filters.
 *
 * @param {string[]} inputIds hierarchy input ids to capture.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
function captureHierarchyInputValues(inputIds = []) {
    const functionName = "captureHierarchyInputValues";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    try {
        const valuesByInputId = {};

        for (const inputId of inputIds) {
            if (!isNonEmptyString(inputId)) continue;
            const fieldElement = document.getElementById(inputId.trim());
            if (!(fieldElement instanceof HTMLElement)) continue;

            const input = (typeof HTMLInputElement !== "undefined" && fieldElement instanceof HTMLInputElement)
                ? fieldElement
                : fieldElement.querySelector?.("input");

            if (!(typeof HTMLInputElement !== "undefined" && input instanceof HTMLInputElement)) {
                return fail(`No input element found inside hierarchy field "${inputId.trim()}".`);
            }

            const value = isString(input.value) ? input.value.trim() : "";

            if (value.length === 0) continue;
            valuesByInputId[inputId.trim()] = value;
        }

        return {ok: true, data: valuesByInputId};   // key:values of the field and the visible value of the input.
    } catch (err) {
        return fail(err?.message ?? "Could not capture hierarchy input values.");
    };
};


/**
 * Resolve the dependency filters for a hierarchy input.
 *
 * This function answers: "given this input field id, which filters should be
 * applied to its source table based on the current selected values of its parent
 * inputs?"
 *
 * Example:
 * ```js
 * hierarchy.partInput.dependsOn = [
 *   { inputFieldId: "budgetInput", fieldName: "IdBudget" },
 *   { inputFieldId: "brandInput", fieldName: "Brand" }
 * ];
 * ```
 *
 * If `budgetInput` currently has value `42` and `brandInput` has value `"RSA"`,
 * then:
 * ```js
 * getFilterObjectFromInputFieldHierarchy("partInput", hierarchy)
 * // -> { IdBudget: "42", Brand: "RSA" }
 * ```
 *
 * The returned object is intentionally simple: keys are field names in the child
 * input's `sourceTableId`, and values are the selected parent values. If multiple
 * dependencies write the same `fieldName`, the later entry in `dependsOn` wins,
 * so the result keeps the last filter for that field.
 *
 * Input values are read from:
 * - `options.valuesByInputId` when provided, useful while re-rendering.
 * - otherwise, the DOM input resolved with `document.getElementById`.
 *
 * Dependency filters always use the visible `input.value`.
 *
 * @param {String} inputFieldId input id in the hierarchy.
 * @param {object} hierarchy standard hierarchy config or hierarchy graph.
 * @param {object} options optional settings.
 * @param {boolean} options.includeEmpty=false include empty dependency values as filters.
 * @param {object} options.valuesByInputId optional snapshot of input values.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 *
 * NOTA: if the value on a filtered field is null or empty, we don't generate filter over that column.
 *
 */
export function getFilterObjectFromInputFieldHierarchy(inputFieldId, hierarchy = {}, options = {}) {
    const functionName = "getFilterObjectFromInputFieldHierarchy";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isNonEmptyString(inputFieldId)) return fail("inputFieldId must be a non-empty string.");
    inputFieldId = inputFieldId.trim();

    options = isObject(options) ? options : {};
    const includeEmpty = options.includeEmpty === true;

    let hierarchyGraph;
    try {
        hierarchyGraph = utils.unwrapSync(buildInputFieldHierarchyGraph(hierarchy));
    } catch (err) {
        return fail(err?.message ?? "Could not build hierarchy graph.");
    }

    const node = hierarchyGraph.nodesById[inputFieldId];
    if (!node) return fail(`No hierarchy input found for id "${inputFieldId}".`);

    try {
        const filters = {};
        for (const dep of node.dependsOn) {
            const value = utils.unwrapSync(readHierarchyInputValue(dep.inputFieldId, options));
            if (!includeEmpty && (!isNonEmptyString(value))) continue;
            filters[dep.fieldName] = value;
        }

        return {ok: true, data: filters};
    } catch (err) {
        return fail(err?.message ?? "Could not resolve hierarchy filters.");
    }
}


/**
 * Builds dropdown options for a hierarchy input from its source table.
 *
 * The function validates that the value column and dependency filter columns
 * exist on the table. It then filters the table rows by the resolved parent
 * values and returns string options for rendering.
 *
 * @param {object} sourceTable Arquero table used by the hierarchy node.
 * @param {object} node normalized hierarchy node from `buildInputFieldHierarchyGraph`. (of one inputTableId only actually).
 * @param {object} filters filter map produced by `getFilterObjectFromInputFieldHierarchy`.
 * @returns {{ok: true, data: string[]} | {ok: false, error: {message: string}}}
 */
function getHierarchyDropdownOptions(sourceTable, node, filters = {}) {
    const functionName = "getHierarchyDropdownOptions";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isArqueroTable(sourceTable)) return fail(`source table "${node?.sourceTableId ?? ""}" is not a valid Arquero table.`);

    const columnNames = sourceTable.columnNames();
    if (!Array.isArray(columnNames)) return fail(`source table "${node.sourceTableId}" columnNames() must return an array.`);

    const columns = new Set(columnNames);
    const fieldName = isNonEmptyString(node.fieldName) ? node.fieldName.trim() : "";

    if (!fieldName) return fail(`hierarchy node for source table "${node.sourceTableId}" must define fieldName.`);
    if (!columns.has(fieldName)) return fail(`source table "${node.sourceTableId}" does not include fieldName "${fieldName}".`);

    // convert from {key:value} to [[key, value]] and filter out empty values. The remaining entries are the active filters to apply to the source table.
    const activeFilters = Object.entries(isObject(filters) ? filters : {})
        .filter(([field, value]) => isNonEmptyString(field) && value != null && String(value).trim().length > 0)
        .map(([field, value]) => [field.trim(), value]);

    for (const [field] of activeFilters) {
        if (!columns.has(field)) return fail(`source table "${node.sourceTableId}" does not include dependency fieldName "${field}".`);
    }

    const rows = sourceTable.objects();
    if (!Array.isArray(rows)) return fail(`source table "${node.sourceTableId}" objects() must return an array.`);

    const options = [];
    const seen = new Set();

    // get the options in a string array.
    for (const row of rows) {
        const matchesFilters = activeFilters.every(([field, value]) => valuesMatch(row[field], value));
        if (!matchesFilters) continue;

        const rawValue = row[fieldName];
        if (!(isString(rawValue) || isNumeric(rawValue))) continue;

        const value = String(rawValue).trim();
        if (value.length === 0 || seen.has(value)) continue;

        seen.add(value);
        options.push(value);
    }

    return {ok: true, data: options};
}


/**
 * Resolves the hierarchy field-input wrapper from a dropdown click event.
 *
 * Because hierarchy bindings are delegated from the wrapper, the click may come
 * from the button, selectbox, or wrapper. The data attribute is assigned during
 * `renderInputFieldGroupWithHierarchy` and is the source of truth here.
 *
 * @param {Event} e delegated dropdown event.
 * @returns {HTMLElement|null} hierarchy field-input element, when found.
 */
function getHierarchyInputFieldFromEvent(e) {
    const target = e?.target instanceof HTMLElement ? e.target : null;
    const currentTarget = e?.currentTarget instanceof HTMLElement ? e.currentTarget : null;
    return target?.closest?.("[data-hierarchy-input-field-id]")     // this attr is created in renderInputFieldGroupWithHierarchy
        || currentTarget?.closest?.("[data-hierarchy-input-field-id]")
        || null;
}


/**
 * Reads the visible selected value from a hierarchy input element.
 *
 * Hierarchy refresh and filter checks use `input.value` directly. The dropdown
 * may still write dataset metadata, but this reader intentionally ignores it.
 *
 * @param {HTMLInputElement} input input inside the hierarchy field.
 * @returns {string} current selected value.
 */
function getHierarchyInputValue(input) {
    if (!(input instanceof HTMLInputElement)) return "";
    return isString(input.value) ? input.value.trim() : "";
}


/**
 * Applies an automatic hierarchy selection to an input and logs the operation.
 *
 * This is used when a parent change makes a child's current value invalid. The
 * child is moved to the first available option; if no options remain, the input
 * is cleared. The change is logged in `tablesStates.op` using the same text
 * content operation format as normal dropdown clicks.
 *
 * @param {HTMLInputElement} input child input to update.
 * @param {string|null} option option to select, or null to clear.
 * @param {object} tablesStates standard tablesStates object.
 * @param {string} groupId operation group id shared with the parent click.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
function setHierarchyInputSelection(input, option, tablesStates, groupId) {
    const functionName = "setHierarchyInputSelection";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!(input instanceof HTMLInputElement)) return fail("input must be an HTMLInputElement.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates must be a standard tablesStates object.");
    }

    if (!isNonEmptyString(groupId)) {
        groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    }

    if (!isNonEmptyString(input.id)) return fail("input.id must be a non-empty string to log the change.");

    const previousDisplayValue = isString(input.value) ? input.value.trim() : "";
    const nextValue = option && (isString(option) || isNumeric(option))
        ? String(option).trim()
        : "";

    if (nextValue === previousDisplayValue) {
        input.dataset.value = nextValue;
        input.dataset.displayValue = nextValue;
        return {ok: true};
    }

    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) return fail("operation id must be numeric.");

    const op = nextValue.length === 0
        ? makeRemoveTextContentOp(input.id.trim(), groupId, opId, true)
        : makeLogTextContentOp(
            input.id.trim(),
            groupId,
            opId,
            nextValue,
            nextValue,
            previousDisplayValue,
            previousDisplayValue,
            true
        );

    if (!isObject(op)) return fail("Could not create a valid text-content operation.");

    tablesStates.op.push(op);
    input.value = nextValue;
    input.dataset.value = nextValue;
    input.dataset.displayValue = nextValue;

    return {ok: true};
}


/**
 * Replaces the rendered dropdown options for an existing hierarchy field.
 *
 * The wrapper and input element stay in place; only the dropdown's children are
 * recreated. This is why the binder delegates hierarchy events from the wrapper:
 * newly inserted options continue to receive the same configured callbacks.
 *
 * @param {HTMLElement} fieldInputElement hierarchy field-input wrapper.
 * @param {string[]} dropdownOptions dropdown option strings.
 * @param {object} inputCfg render/dynamics config for this hierarchy input.
 * @returns {{ok: true, data: string[]} | {ok: false, error: {message: string}}}
 */
function renderHierarchyDropdownOptions(fieldInputElement, dropdownOptions, inputCfg) {
    const functionName = "renderHierarchyDropdownOptions";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!(fieldInputElement instanceof HTMLElement)) return fail("fieldInputElement must be an HTMLElement.");

    const dropdownSelector = isNonEmptyString(inputCfg?.dynamics?.fieldInputDropdown?.selector)
        ? inputCfg.dynamics.fieldInputDropdown.selector.trim()
        : "div.dropdown";

    const dropdown = fieldInputElement.querySelector(dropdownSelector);
    if (!(dropdown instanceof HTMLElement)) return fail(`No dropdown found with selector "${dropdownSelector}".`);

    const options = Array.isArray(dropdownOptions)
        ? dropdownOptions
            .filter(value => isString(value) || isNumeric(value))
            .map(value => String(value).trim())
            .filter(value => value.length > 0)
        : [];
    const selectBoxClasses = Array.isArray(inputCfg?.render?.fieldInputDropdownSelectBox?.classes)
        ? inputCfg.render.fieldInputDropdownSelectBox.classes
        : [];
    const buttonClasses = Array.isArray(inputCfg?.render?.fieldInputDropdownButton?.classes)
        ? inputCfg.render.fieldInputDropdownButton.classes
        : [];
    const buttonType = isNonEmptyString(inputCfg?.render?.fieldInputDropdownButton?.type)
        ? inputCfg.render.fieldInputDropdownButton.type.trim()
        : "button";

    while (dropdown.firstChild) dropdown.removeChild(dropdown.firstChild);

    for (const option of options) {
        const selectbox = document.createElement("div");
        selectbox.className = utils.joinArrayElements(selectBoxClasses);
        selectbox.dataset.value = option;

        const button = document.createElement("button");
        button.type = buttonType;
        button.className = utils.joinArrayElements(buttonClasses);
        button.textContent = option;
        button.dataset.value = option;

        selectbox.appendChild(button);
        dropdown.appendChild(selectbox);
    }

    return {ok: true, data: options};
}


/**
 * Recalculates and re-renders one hierarchy input dropdown.
 *
 * The function reads the input's dependencies, filters the source table, replaces
 * the dropdown options, and then validates the input's current value. If the
 * current value still exists in the new options, it is kept. If not, the input
 * is set to the first option and that automatic change is logged.
 *
 * @param {string} inputFieldId hierarchy input id to refresh.
 * @param {object} hierarchyGraph graph returned by `buildInputFieldHierarchyGraph`.
 * @param {object} tablesStates standard tablesStates object.
 * @param {object} cfg full field input configuration.
 * @param {string} groupId operation group id shared with the parent click.
 * @returns {{ok: true, data: {changedValue: boolean, options: string[]}} | {ok: false, error: {message: string}}}
 */
function refreshHierarchyInputDropdown(inputFieldId, hierarchyGraph, tablesStates, cfg, groupId) {
    const functionName = "refreshHierarchyInputDropdown";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isNonEmptyString(inputFieldId)) return fail("inputFieldId must be a non-empty string.");
    inputFieldId = inputFieldId.trim();

    // get the node (specific cfg) for that tableId.
    const node = hierarchyGraph.nodesById[inputFieldId];
    if (!node) return fail(`No hierarchy node found for "${inputFieldId}".`);

    // get the field input element in the DOM.
    const fieldInputElement = utils.unwrapSync(getDocumentElementById(inputFieldId));
    // validate it.
    const input = fieldInputElement.querySelector("input");
    if (!(input instanceof HTMLInputElement)) return fail(`No input element found inside "${inputFieldId}".`);

    // get the source table from that node
    const sourceTable = tablesStates[node.sourceTableId];
    if (!isArqueroTable(sourceTable)) return fail(`tablesStates does not include source table "${node.sourceTableId}" for "${inputFieldId}".`);

    // calculate possible parent filters it can have.
    const filters = utils.unwrapSync(getFilterObjectFromInputFieldHierarchy(inputFieldId, hierarchyGraph));
    // get the options applying the filters.
    const dropdownOptions = utils.unwrapSync(getHierarchyDropdownOptions(sourceTable, node, filters));
    // resolve the cfg if there are specific render cfg for that node.
    const inputCfg = buildHierarchyInputRenderCfg(cfg, node);
    // render the new dropdown options.
    const renderedOptions = utils.unwrapSync(renderHierarchyDropdownOptions(fieldInputElement, dropdownOptions, inputCfg));

    const currentValue = getHierarchyInputValue(input);
    const matchingOption = renderedOptions.find(option => option === currentValue);

    if (matchingOption) {
        input.value = matchingOption;
        input.dataset.value = matchingOption;
        input.dataset.displayValue = matchingOption;
        return {ok: true, data: {changedValue: false, options: renderedOptions}};
    }

    // if the value is not the same, we just take the closest. If there is no option, null. (in the filtering process, we skip the field value).
    const nextOption = renderedOptions.length > 0 ? renderedOptions[0] : null;
    utils.unwrapSync(setHierarchyInputSelection(input, nextOption, tablesStates, groupId));

    return {ok: true, data: {changedValue: true, options: renderedOptions}};
}


/**
 * Callback for hierarchy parent input dropdown clicks.
 *
 * This callback assumes the normal dropdown-selection callback has already run
 * for the clicked parent input. In other words, the clicked value is already in
 * the parent input and the input text operation has already been logged.
 *
 * Starting from the clicked hierarchy input:
 * 1. Finds the children that depend on that input using `influencesByInputFieldId`.
 * 2. Recomputes each child dropdown from its `sourceTableId`, applying filters
 *    from all fields listed in the child's `dependsOn`.
 * 3. Replaces only the dropdown options, keeping the field input wrapper and
 *    input element in place.
 * 4. If the current child value no longer exists in the new option list, sets
 *    the child to the first option and logs the automatic input change.
 * 5. Recursively repeats the same process for the child's descendants.
 *
 * Because hierarchy events are delegated by `bindFieldInput`, newly rendered
 * dropdown options remain clickable after this callback replaces them.
 *
 * @param {MouseEvent} e dropdown click event.
 * @param {String} containerId id of the container that holds the hierarchy inputs.
 * @param {object} tablesStates standard tablesStates object.
 * @param {object} cfg field input config containing `hierarchy`, `render`, and `dynamics`.
 * @param {String} groupId generated operation group id injected by the binder.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onClickParentInputField(e, containerId, tablesStates, cfg = {}, groupId = null) {
    const functionName = "onClickParentInputField";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates must be a standard tablesStates object.");
    }

    cfg = isObject(cfg) ? cfg : {};

    const container = document.getElementById(containerId.trim());
    if (!(container instanceof HTMLElement)) return fail(`No container found with id "${containerId}".`);

    const parentFieldInputElement = getHierarchyInputFieldFromEvent(e);
    if (!(parentFieldInputElement instanceof HTMLElement)) return fail("Could not resolve the clicked hierarchy field input.");

    const parentInputFieldId = isNonEmptyString(parentFieldInputElement.dataset?.hierarchyInputFieldId)
        ? parentFieldInputElement.dataset.hierarchyInputFieldId.trim()
        : (isNonEmptyString(parentFieldInputElement.id) ? parentFieldInputElement.id.trim() : "");
    if (!parentInputFieldId) return fail("Clicked hierarchy field input does not have a valid id.");

    let hierarchyGraph;
    try {
        hierarchyGraph = utils.unwrapSync(buildInputFieldHierarchyGraph(cfg.hierarchy));
    } catch (err) {
        return fail(err?.message ?? "Could not build hierarchy graph.");
    }

    if (!Object.prototype.hasOwnProperty.call(hierarchyGraph.nodesById, parentInputFieldId)) {
        return {ok: true};
    }

    if (!isNonEmptyString(groupId)) {
        groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    }

    const visited = new Set();

    // recursive function to refresh the buttons of all descendant inputs.
    const refreshDescendants = (inputFieldId) => {
        if (visited.has(inputFieldId)) return;
        visited.add(inputFieldId);

        const children = hierarchyGraph.influencesByInputFieldId[inputFieldId] ?? [];
        for (const childInputFieldId of children) {
            utils.unwrapSync(refreshHierarchyInputDropdown(childInputFieldId, hierarchyGraph, tablesStates, cfg, groupId));
            refreshDescendants(childInputFieldId);
        }
    };

    try {
        refreshDescendants(parentInputFieldId);
    } catch (err) {
        return fail(err?.message ?? "Could not refresh dependent hierarchy dropdowns.");
    }

    return {ok: true};
}


/**
 * Callback for hierarchy parent input dropdown clicks.
 *
 * This callback assumes the normal dropdown-selection callback has already run
 * for the clicked parent input. In other words, the clicked value is already in
 * the parent input and the input text operation has already been logged.
 *
 * Starting from the clicked hierarchy input:
 * 1. Finds the children that depend on that input using `influencesByInputFieldId`.
 * 2. Recomputes each child dropdown from its `sourceTableId`, applying filters
 *    from all fields listed in the child's `dependsOn`.
 * 3. Replaces only the dropdown options, keeping the field input wrapper and
 *    input element in place.
 * 4. If the current child value no longer exists in the new option list, sets
 *    the child to the first option and logs the automatic input change.
 * 5. Recursively repeats the same process for the child's descendants.
 * 6. Gets the values of the fieldInputs specified in the args and filters on the 'ActualSalesPrice' table based on those fields and values.
 * 7. Gets the PriceEUR and UnitPrice and divides it to get the actual price of the part.
 * 8. Sets the actual price on the 'ActualPrice' fieldInput.
 * 
 *
 * Because hierarchy events are delegated by `bindFieldInput`, newly rendered
 * dropdown options remain clickable after this callback replaces them.
 *
 * @param {MouseEvent} e dropdown click event.
 * @param {String} containerId id of the container that holds the hierarchy inputs.
 * @param {object} tablesStates standard tablesStates object.
 * @param {object} cfg field input config containing `hierarchy`, `render`, and `dynamics`.
 * @param {String} groupId generated operation group id injected by the binder.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export async function onClickParentInputFieldUpdateActualPrice(e, containerId, actualSalesPriceTableId, tablesStates,  cfg = {}, groupId = null, targetFieldName = 'ActualPrice', filterFields = {'CompanyCode': {type: "string"}, 'CustomerPlantCode': {type: "string"}, 'ProductCode': {type: "string"}}) {
    // helper for the fail
    const functionName = "onClickParentInputFieldUpdateActualPrice";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isNonEmptyString(actualSalesPriceTableId)) return fail("actualSalesPriceTableId must be a non-empty string.");
    if (!isNonEmptyString(targetFieldName)) return fail("targetFieldName must be a non-empty string.");

    actualSalesPriceTableId = actualSalesPriceTableId.trim();
    targetFieldName = targetFieldName.trim();
    cfg = isObject(cfg) ? cfg : {};

    const normalizeFilterFields = (fields) => {
        const normalized = [];

        if (Array.isArray(fields)) {
            for (const field of fields) {
                if (isNonEmptyString(field)) {
                    normalized.push({fieldName: field.trim(), type: "string"});
                    continue;
                }

                if (!isObject(field)) throw new Error("filterFields array entries must be strings or objects.");
                const fieldName = field.fieldName ?? field.name ?? field.sourceFieldName;
                if (!isNonEmptyString(fieldName)) throw new Error("filterFields object entries must include fieldName, name, or sourceFieldName.");
                normalized.push({
                    fieldName: fieldName.trim(),
                    type: isNonEmptyString(field.type) ? field.type.trim() : "string"
                });
            }
        } else if (isObject(fields)) {
            for (const [fieldName, fieldCfg] of Object.entries(fields)) {
                if (!isNonEmptyString(fieldName)) throw new Error("filterFields keys must be non-empty strings.");
                normalized.push({
                    fieldName: fieldName.trim(),
                    type: isObject(fieldCfg) && isNonEmptyString(fieldCfg.type)
                        ? fieldCfg.type.trim()
                        : (isNonEmptyString(fieldCfg) ? fieldCfg.trim() : "string")
                });
            }
        } else {
            throw new Error("filterFields must be an object or an array.");
        }

        if (normalized.length === 0) throw new Error("filterFields must include at least one field.");
        return normalized;
    };

    let filterFieldConfigs;
    try {
        filterFieldConfigs = normalizeFilterFields(filterFields);
    } catch (err) {
        return fail(err?.message ?? "Could not normalize filterFields.");
    }

    if (!isNonEmptyString(groupId)) {
        groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    }

    // make the same as the onClickParentInputField for the hierarchy refresh and then add the specific logic.
    try{
        utils.unwrapSync(onClickParentInputField(e, containerId, tablesStates, cfg, groupId));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "calling the 'onClickParentChildInputField'."}`
            }
        }; 
    }; 

    // get the actualSalesPriceTable from the tablesStates using the actualSalesPriceTableId.
    const actualSalesPriceTable = tablesStates[actualSalesPriceTableId];
    if (!isArqueroTable(actualSalesPriceTable)) {
        return fail(`tablesStates does not include a valid Arquero table for "${actualSalesPriceTableId}".`);
    }

    // check that the table has the fields needed to filter and calculate the actual price.
    const requiredFields = [
        ...filterFieldConfigs.map(({fieldName}) => fieldName),
        "PriceEUR",
        "UnitPrice"
    ];
    const columnNames = actualSalesPriceTable.columnNames();
    if (!Array.isArray(columnNames)) {
        return fail(`source table "${actualSalesPriceTableId}" columnNames() must return an array.`);
    }

    for (const field of requiredFields) {
        if (!columnNames.includes(field)) {
            return fail(`ActualSalesTable "${actualSalesPriceTableId}" does not include required field "${field}".`);
        }
    }

    // get the fieldInput elements from the container to read the values for the filterFields.
    const container = document.getElementById(containerId.trim());
    if (!(container instanceof HTMLElement)) return fail(`No container found with id "${containerId}".`);

    const parentFieldInputElement = getHierarchyInputFieldFromEvent(e);
    if (!(parentFieldInputElement instanceof HTMLElement)) return fail("Could not resolve the clicked hierarchy field input.");
    
    const popupSelector = cfg?.dynamics?.popup?.selector ?? "div.popup";
    const fieldInputInputSelector = cfg?.dynamics?.fieldInputInput?.selector ?? "input";
    const fieldInputSelector = cfg?.dynamics?.fieldInput?.selector ?? "div.field-input";

    // get the popup element
    const popupElement = parentFieldInputElement.closest(popupSelector);
    if (!(popupElement instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get all the fieldInput elments in the popup
    const fieldInputElements = Array.from(popupElement.querySelectorAll(fieldInputSelector));
    if (fieldInputElements.length === 0) {
        return fail(`No field input elements found with selector "${fieldInputSelector}".`);
    }

    const getFieldInputFieldName = (fieldInputElement) => {
        if (!(fieldInputElement instanceof HTMLElement)) return "";

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        const candidates = [
            fieldInputElement.dataset?.fieldName,
            fieldInputElement.dataset?.sourceFieldName,
            input?.dataset?.fieldName,
            input?.dataset?.sourceFieldName
        ];

        const match = candidates.find(isNonEmptyString);
        return match ? match.trim() : "";
    };

    const findFieldInputElement = (fieldName) => {
        return fieldInputElements.find((fieldInputElement) => getFieldInputFieldName(fieldInputElement) === fieldName);
    };

    const fieldValues = {};

    try{
        for (const {fieldName, type} of filterFieldConfigs) {
            const fieldInputElement = findFieldInputElement(fieldName);
            if (!(fieldInputElement instanceof HTMLElement)) {
                return fail(`No field input element found for filter field "${fieldName}".`);
            }

            const input = fieldInputElement.querySelector(fieldInputInputSelector);
            if (!(typeof HTMLInputElement !== "undefined" && input instanceof HTMLInputElement)) {
                return fail(`No input element found for filter field "${fieldName}".`);
            }

            // trim the value
            let value = isString(input.value) ? input.value.trim() : String(input.value ?? "").trim();
            // map the value
            value = utils.unwrapSync(mapValueToType(value, type));
            fieldValues[fieldName] = value;
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error while reading the field input values for filtering: ${err?.message ?? "Unknown error."}`
            }
        };
    }; 



    // filter the actualSalesPriceTable with the values from the fieldInputs and get the price.
    let price = null;
    try{
        const columns = actualSalesPriceTable.columnNames();
        if (!Array.isArray(columns)) {
            return fail(`source table "${actualSalesPriceTableId}" columnNames() must return an array.`);
        }

        const activeFilters = Object.entries(fieldValues);
        for (const [field] of activeFilters) {
            if (!columns.includes(field)) {
                return fail(`ActualSalesTable "${actualSalesPriceTableId}" does not include field "${field}" used for filtering.`);
            }
        }

        const filteredRows = actualSalesPriceTable.objects().filter((row) => {
            return activeFilters.every(([field, value]) => valuesMatch(row?.[field], value));
        });
        let filteredRow = null;

        if (filteredRows.length > 1) {
            const message = `Found more that 1 matching price for the selected filters: ${JSON.stringify(fieldValues)}. Please check the data.`;
            const detail = `Contact developers if you need help.`;
            const title = `Error: multiple prices found.`;

            if (typeof window !== "undefined" && window?.api?.showErrorDialog) {
                await utils.unwrap(window.api.showErrorDialog(message, detail, title));
            }
            return fail(message);
        }

        if (!filteredRows || filteredRows.length === 0) {
            price = 0;
        } else {
            filteredRow = filteredRows[0];
        }

        if (price === 0) {
            // Keep the VB behavior: no current price resolves to 0 rather than blocking the form.
        } else {

            if (!("PriceEUR" in filteredRow)) {
                return fail(`ActualSalesTable "${actualSalesPriceTableId}" does not include "PriceEUR" field.`);
            }
            if (!("UnitPrice" in filteredRow)) {
                return fail(`ActualSalesTable "${actualSalesPriceTableId}" does not include "UnitPrice" field.`);
            }

            const priceEUR = parseToNumeric(filteredRow["PriceEUR"]);
            const unitPrice = parseToNumeric(filteredRow["UnitPrice"]);

            if (!Number.isFinite(priceEUR) || !Number.isFinite(unitPrice)) {
                return fail(`PriceEUR and UnitPrice must be finite numbers. Found PriceEUR: ${priceEUR}, UnitPrice: ${unitPrice}.`);
            }
            if (unitPrice === 0) return fail(`UnitPrice must not be zero.`);

            price = round6(priceEUR / unitPrice);
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error while filtering the actual sales price table: ${err?.message ?? "Unknown error."}`
            }
        };
    };

    // get the fieldInput element for the target field name to update the price.
    const targetFieldInputElement = findFieldInputElement(targetFieldName);

    const targetFieldInputInputElement = targetFieldInputElement ? targetFieldInputElement.querySelector(fieldInputInputSelector) : null;
    if (!(targetFieldInputElement instanceof HTMLElement) || !(typeof HTMLInputElement !== "undefined" && targetFieldInputInputElement instanceof HTMLInputElement)) {
        return fail(`No input element found for target field "${targetFieldName}".`);
    }

    const oldValue = targetFieldInputInputElement.value;
    const nextValue = String(price);
    if (oldValue === nextValue) {
        targetFieldInputInputElement.dataset.value = nextValue;
        targetFieldInputInputElement.dataset.displayValue = nextValue;
        return {ok: true};
    }

    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) return fail("operation id must be numeric.");

    let op;
    if (nextValue === "") {
        op = makeRemoveTextContentOp(
            targetFieldInputInputElement.id,
            groupId,
            opId,
            true
        );
    } else {
        op = makeLogTextContentOp(
            targetFieldInputInputElement.id,
            groupId,
            opId,
            nextValue,
            nextValue,
            oldValue,
            oldValue,
            true
        );
    }

    if (op) {
        // Perform the operation
        tablesStates.op.push(op);
        // Update the input value and dataset
        targetFieldInputInputElement.value = nextValue;
        targetFieldInputInputElement.dataset.value = nextValue;
        targetFieldInputInputElement.dataset.displayValue = nextValue;
    }

    return {ok: true};
}



/**
 * Builds the render config for a single hierarchy input.
 *
 * The hierarchy renderer starts from the shared `cfg.render`/`cfg.dynamics`,
 * applies `node.render` as the only per-input override, and then forces stable
 * ids for the wrapper, input, and dropdown. Stable ids are required because the
 * binder decides whether an input is hierarchical by checking the wrapper id in
 * `cfg.hierarchy`.
 *
 * @param {object} baseCfg full field input config passed to the hierarchy renderer.
 * @param {object} node normalized hierarchy node
 * @returns {object} config suitable for `renderInputFieldManually`.
 */
function buildHierarchyInputRenderCfg(baseCfg, node) {
    const inputCfg = mergePlainObjects(
        {
            render: isObject(baseCfg.render) ? baseCfg.render : {},
            dynamics: isObject(baseCfg.dynamics) ? baseCfg.dynamics : {}
        },
        {render: node.render}
    );

    // if there are input-specific render overrides, apply them on top of the shared render config.
    inputCfg.render = isObject(inputCfg.render) ? inputCfg.render : {};
    inputCfg.render.fieldInput = mergePlainObjects(inputCfg.render.fieldInput, {id: node.inputFieldId});
    inputCfg.render.fieldInputInput = mergePlainObjects(inputCfg.render.fieldInputInput);
    inputCfg.render.fieldInputDropdown = mergePlainObjects(inputCfg.render.fieldInputDropdown);

    if (!isNonEmptyString(inputCfg.render.fieldInputInput.id)) {
        inputCfg.render.fieldInputInput.id = `${node.inputFieldId}Input`;
    }

    if (!isNonEmptyString(inputCfg.render.fieldInputDropdown.id)) {
        inputCfg.render.fieldInputDropdown.id = `${node.inputFieldId}Dropdown`;
    }

    return inputCfg;
}



/**
 * Restores a captured value into a freshly rendered hierarchy input.
 *
 * During a full hierarchy render, parent inputs can be removed and recreated.
 * This helper puts the previous display/value pair back into the new input so
 * children rendered later in the order can still resolve their filters.
 *
 * @param {HTMLElement} renderedInputField field-input wrapper returned by the renderer.
 * @param {string} inputId hierarchy input id.
 * @param {object} valuesByInputId snapshot from `captureHierarchyInputValues`, keyed by input id with string values.
 * @returns {void}
 */
function restoreRenderedHierarchyInputValue(renderedInputField, inputId, valuesByInputId = {}) {
    if (!isObject(valuesByInputId) || !Object.prototype.hasOwnProperty.call(valuesByInputId, inputId)) return;
    const snapshotValue = valuesByInputId[inputId];
    if (!(isString(snapshotValue) || isNumeric(snapshotValue))) return;

    const input = renderedInputField.querySelector?.("input");
    if (!(typeof HTMLInputElement !== "undefined" && input instanceof HTMLInputElement)) return;

    const value = String(snapshotValue).trim();

    input.value = value;
    input.dataset.value = value;
    input.dataset.displayValue = value;
}


/**
 * Renders an input field group using a hierarchy config.
 *
 * Standard `cfg` shape:
 * ```js
 * {
 *   hierarchy: {
 *     budgetInput: {
 *       label: "Budget",
 *       sourceTableId: "BudgetScenarios",
 *       fieldName: "IdBudget",
 *       dependsOn: []
 *     },
 *     partInput: {
 *       label: "Part",
 *       sourceTableId: "dtBudgetParts",
 *       fieldName: "IdPart",
 *       dependsOn: [
 *         { inputFieldId: "budgetInput", fieldName: "IdBudget" }
 *       ]
 *     }
 *   },
 *   render: { ...shared renderInputFieldManually cfg... }
 * }
 * ```
 *
 * Rendering flow:
 * 1. Builds the hierarchy graph from `cfg.hierarchy`.
 * 2. Resolves render order so parents are rendered before children.
 * 3. Captures current input values before removing old field inputs, so a
 *    re-render can preserve selected parent values.
 * 4. For each input in render order:
 *    - reads its source table from `tablesStates[sourceTableId]`,
 *    - resolves dependency filters using parent input values,
 *    - filters source rows by those values,
 *    - renders dropdown options from `fieldName`,
 *    - appends the rendered field input to `containerId`.
 *
 * Multiple-input behavior:
 * - Inputs with no dependencies render unfiltered.
 * - Inputs with one parent get a filter like `{ ParentField: parentValue }`.
 * - Inputs with several parents get multiple filters, e.g.
 *   `{ IdBudget: "42", IdPart: "10" }`.
 * - The returned `influencesByInputFieldId` map tells which child inputs should
 *   be refreshed after a parent changes.
 *
 * This function renders the current state of the hierarchy. Automatic child
 * refresh is handled by binding `onClickParentInputField` through
 * `cfg.eventsHierarchy`; that callback uses `influencesByInputFieldId` to walk
 * downward from the clicked parent and re-render its dependent dropdowns.
 *
 * @param {String} containerId DOM container id where the inputs will be rendered.
 * @param {object} tablesStates object with source tables.
 * @param {object} cfg hierarchy/render config.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
export function renderInputFieldGroupWithHierarchy(containerId, tablesStates, cfg = {}) {
    const functionName = "renderInputFieldGroupWithHierarchy";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    containerId = containerId.trim();

    if (!isObject(cfg)) return fail("cfg must be an object.");
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");

    const hierarchy = cfg.hierarchy;

    let hierarchyGraph;
    let renderOrder;
    try {
        hierarchyGraph = utils.unwrapSync(buildInputFieldHierarchyGraph(hierarchy));
        renderOrder = utils.unwrapSync(getHierarchyRenderOrder(hierarchyGraph));
    } catch (err) {
        return fail(err?.message ?? "Could not build hierarchy graph.");
    }

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`Container with id "${containerId}" not found.`);

    const valuesByInputId = utils.unwrapSync(captureHierarchyInputValues(hierarchyGraph.inputFieldIds));

    try {
        for (const inputFieldId of hierarchyGraph.inputFieldIds) {
            const existingElement = document.getElementById(inputFieldId);
            if (existingElement instanceof HTMLElement && container.contains(existingElement)) {
                existingElement.remove();
            }
        }

        for (const inputFieldId of renderOrder) {
            const node = hierarchyGraph.nodesById[inputFieldId];
            const sourceTable = tablesStates[node.sourceTableId];
            if (!sourceTable) return fail(`tablesStates does not include source table "${node.sourceTableId}" for input "${inputFieldId}".`);

            const filters = utils.unwrapSync(getFilterObjectFromInputFieldHierarchy(
                inputFieldId,
                hierarchyGraph,
                {valuesByInputId}
            ));

            const dropdownOptions = utils.unwrapSync(getHierarchyDropdownOptions(sourceTable, node, filters));
            const inputCfg = buildHierarchyInputRenderCfg(cfg, node);
            const renderedInputField = utils.unwrapSync(renderInputFieldManually(node.label, dropdownOptions, inputCfg));

            if (!(renderedInputField instanceof HTMLElement)) {
                return fail(`renderInputFieldManually did not return an HTMLElement for input "${inputFieldId}".`);
            }

            // extra data in the DOM that can always be useful at some point.
            renderedInputField.dataset.hierarchyInputFieldId = inputFieldId;
            renderedInputField.dataset.sourceTableId = node.sourceTableId;
            renderedInputField.dataset.sourceFieldName = node.fieldName;

            const input = renderedInputField.querySelector("input");
            if (input instanceof HTMLInputElement) {
                input.dataset.hierarchyInputFieldId = inputFieldId;
                input.dataset.sourceTableId = node.sourceTableId;
                input.dataset.sourceFieldName = node.fieldName;
            }

            // if it was deleted, we should recreate it.
            restoreRenderedHierarchyInputValue(renderedInputField, inputFieldId, valuesByInputId);
            container.appendChild(renderedInputField);
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering the input hierarchy."}`
            }
        };
    }

    return {
        ok: true,
        data: {
            hierarchyGraph,
            renderOrder,
            influencesByInputFieldId: hierarchyGraph.influencesByInputFieldId
        }
    };
};
