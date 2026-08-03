import * as utils from '../../utils.js';
import * as opComputation from '../../operations/computation/operation_computation.js';
import * as opApplication from '../../operations/application/operation_application.js'; 
import { isObject } from '../../utilities/type_utilities.js';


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
 * @returns 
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
 * Optional:
 * - dispatchInputEvent: if true, dispatches an 'input' event after setting value
 *   so your existing listeners re-apply filters naturally.
 *
 * @param {string} inputId e.g. id of the search filter (which is an input type).
 * @param {string} tableId e.g. if of the table
 * @param {Array<object>} operationBuffer tablesStates.op, operationBuffer that saves all the operations and the state
 * of the tables.
 * @returns {{ok:true} | {ok:false, error:{message:`string`}}}
 */
export function syncSearchFilterInput(inputId, tableId, operationBuffer) {

    // check op buffer
    if (!Array.isArray(operationBuffer)) {
        return { ok: false, error: { message: `Error in [syncSearchFilterInput]: operationBuffer must be an array.` } };
    }

    // check ids
    if (typeof tableId !== "string" || tableId.trim().length === 0) {
        return { ok: false, error: { message: `Error in [syncSearchFilterInput]: tableId must be a non-empty string.` } };
    }

    // trim the tableId
    tableId = tableId.trim();

    // check inputId
    if (typeof inputId !== "string" || inputId.trim().length === 0) {
        return { ok: false, error: { message: `Error in [syncSearchFilterInput]: inputId must be a non-empty string.` } };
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
                message: `Error in [syncSearchFilterInput]: "${inputId}" not found in the DOM as an HTMLInputElement.` },
        };
    }; 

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
        if (payload.field !== "_search") continue;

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
 * Function to create an HTML table from an arquero table with some classes defined on 'classes'.
 * Function will return {ok: true, data: null} in case there are no visible columns.
 * Function will return {ok: true, data: htmlTable} in case there are visible columns and the render was done properly.
 * 
 * { ok:true, data:null } → nothing to render
 * { ok:true, data: HTMLTableElement } → valid render
 * 
 * Function does not mutate the DOM, creates the render of an arquero table that we can later link to the DOM.
 * 
 * @param {aqTable} aqTable arquero table that we want to generate HTML from. 
 * @param {object} tableClasses table element classes, tbody and theader...  
 * @returns {object} => {ok: true, data: x} or {ok: false, error: {message: `x`}}
 * data: ... (... would be the HTML of the arquero table).
 */
export function renderTable(aqTable, tableClasses = {}) {
    // Basic validation
    if (!aqTable || typeof aqTable.columnNames !== "function") {
        return {
            ok: false,  
            error: {
            message:
                "Error in [generateHTMLFromArqueroTable]: aqTable must be an Arquero table.",
            },
        };
    }

    // Column names and visible columns
    const cols = aqTable.columnNames();
    const visibleCols = cols.filter((c) => c !== "_id" && c !== "_search");

    // if no visible columns, just data : null and handle it in the assignation process.
    if (visibleCols.length === 0) return {ok: true, data: null};

    // Create main elements.
    const table = document.createElement("table");
    const thead = document.createElement("thead");
    const tbody = document.createElement("tbody");

    // guard tableClasses
    tableClasses = (isObject(tableClasses))? tableClasses : {};

    // Optional table classes
    const cssTable = Array.isArray(tableClasses?.table) ? utils.joinArrayElements(tableClasses.table) : "";
    const cssThead = Array.isArray(tableClasses?.thead) ? utils.joinArrayElements(tableClasses.thead) : "";
    const cssTbody = Array.isArray(tableClasses?.tbody) ? utils.joinArrayElements(tableClasses.tbody) : "";

    // assign properties from the classes
    if (cssTable) table.className = cssTable;
    if (cssThead) thead.className = cssThead;
    if (cssTbody) tbody.className = cssTbody;

    // Header
    const headerRow = document.createElement("tr");
    for (const col of visibleCols) {
        const th = document.createElement("th");
        th.textContent = col;
        th.dataset.col = col;
        headerRow.appendChild(th);
    }
    
    thead.appendChild(headerRow);

    // Body rows
    const rows = aqTable.objects();
    const n = rows.length;

    for (let i = 0; i < n; i++) {
        const row = rows[i];
        const tr = document.createElement("tr");

        // use hidden _id as identifier (if present)
        if (row._id != null) {
            tr.dataset.row = String(row._id);
        }

        for (const col of visibleCols) {
            const td = document.createElement("td");
            const value = row[col];
            td.textContent = value == null ? "" : String(value);
            td.dataset.col = col;
            tr.appendChild(td);
        }

        tbody.appendChild(tr);
    }

    // Attach sections
    table.appendChild(thead);
    table.appendChild(tbody);

    // return the HTML table generated
    return { ok: true, data: table};

}


/**
 * Function to render the table into HTML and append it to  container in the DOM.
 * 
 * @param {aq.Table} aqTable arquero table itself.
 * @param {string} containerId id of the container that will wrap the table.
 * @param {string} tableId id that we want to assign to the HTML of the table.
 * @param {object} tableClasses object that carries the classes that we want to assign to the table.
 * @returns mutates the DOM, does not return anything except {ok: true} or {ok: false, error: {message: ``}}.
 */
export function renderTableToContainer(aqTable, containerId, tableId, tableClasses = {}) {
    // check the arquero table
    if (!aqTable || typeof aqTable.columnNames !== "function") {
        return { ok: false, error: { message: `Error in [renderTableToContainer]: Invalid Arquero table.` } };
    }
    
    // check the containerId
    if (!containerId || typeof containerId !== "string" || containerId.length === 0) {
        return { ok: false, error: { message : `Error in [renderTableToContainer]: containerId must be a non-empty string.` } };
    }

    // check the tableId
    if (!tableId || typeof tableId !== "string" || tableId.length === 0) {
        return { ok: false, error: { message : `Error in [renderTableToContainer]: tableId must be a non-empty string.` } };
    }

    // get the container id.
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) {
        return { ok: false, error: { message: `Error in [renderTableToContainer]: Container ${containerId} not found.` } };
    }

    // render the arquero to HTML table
    const htmlTable = utils.unwrapSync(
        renderTable(aqTable, tableClasses)
    );

    // check if the returned table is a HTMLElement.
    if (!(htmlTable instanceof HTMLTableElement)) {
        return { ok: false, error: { message: "Error in [renderTableToContainer]: Generated table is not HTMLTableElement." } };
    }

    // assign tableId
    htmlTable.id = tableId;

    // append it to the container
    container.innerHTML = "";
    container.appendChild(htmlTable);

return { ok: true };
}


/**
 * Function to render the table into HTML and append it to an existing table in the DOM.
 * 
 * @param {aq.Table} aqTable arquero table itself.
 * @param {string} tableId id that we want to assign to the HTML of the table.
 * @param {object} tableClasses object that carries the classes that we want to assign to the table.
 * @returns mutates the DOM, does not return anything except {ok: true} or {ok: false, error: {message: ``}}.
 */
export function renderTableToTable(aqTable, tableId, tableClasses = {}) {
    // check the arquero table
    if (!aqTable || typeof aqTable.columnNames !== "function") {
        return { ok: false, error: { message: `Error in [renderTableToTable]: Invalid Arquero table.` } };
    }
    
    // check the tableId
    if (!tableId || typeof tableId !== "string" || tableId.length === 0) {
        return { ok: false, error: { message : `Error in [renderTableToTable]: tableId must be a non-empty string.` } };
    }

    // render the arquero to HTML table
    const htmlTable = utils.unwrapSync(
        renderTable(aqTable, tableClasses)
    );

    // check if the returned table is a HTMLElement.
    if (!(htmlTable instanceof HTMLTableElement)) {
        return { ok: false, error: { message: "Error in [renderTableToTable]: Generated table is not HTMLTableElement." } };
    }

    // assign tableId
    htmlTable.id = tableId;

    // append it to the container
    container.innerHTML = "";
    container.appendChild(htmlTable);

return { ok: true };
}


/**
 * Function to append an existing HTML table to a container under a tableId (appending method).
 * 
 * @param {aq.Table} aqTable arquero table itself.
 * @param {string} containerId id of the container that will wrap the table.
 * @param {string} tableId id that we want to assign to the HTML of the table.
 * @returns mutates the DOM, does not return anything except {ok: true} or {ok: false, error: {message: ``}}.
 */
export function appendHTMLTableToContainer(htmlTable, containerId, tableId) {
    
    // check if the returned table is a HTMLElement.
    if (!(htmlTable instanceof HTMLTableElement)) {
        return { ok: false, error: { message: "Error in [appendHTMLTableToContainer]: Generated table is not HTMLTableElement." } };
    }

    // check the containerId
    if (!containerId || typeof containerId !== "string" || containerId.length === 0) {
        return { ok: false, error: { message : `Error in [appendHTMLTableToContainer]: containerId must be a non-empty string.` } };
    }

    // check the tableId
    if (!tableId || typeof tableId !== "string" || tableId.length === 0) {
        return { ok: false, error: { message : `Error in [appendHTMLTableToContainer]: tableId must be a non-empty string.` } };
    }

    // get the container id.
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) {
        return { ok: false, error: { message: `Error in [appendHTMLTableToContainer]: Container ${containerId} not found.` } };
    }

    // assign tableId
    htmlTable.id = tableId;

    // append it to the container
    container.innerHTML = "";
    container.appendChild(htmlTable);

    return { ok: true };
}; 


/**
 * Function to render the HTML table to the container directly (appending method).
 * 
 * @param {HTMLTableElement} htmlTable HTML table that we want to replace the targetTableId table with.
 * @param {string} targetTableId id of the table that we want to replace the data of.
 * @returns mutates the DOM, does not return anything except {ok: true} or {ok: false, error: {message: ``}}.
 */
export function replaceHTMLTable(htmlTable, targetTableId) {
    
    // check if the returned table is a HTMLElement.
    if (!(htmlTable instanceof HTMLTableElement)) {
        return { ok: false, error: { message: "Error in [replaceHTMLTable]: Generated table is not HTMLTableElement." } };
    }

    // check the tableId
    if (!targetTableId || typeof targetTableId !== "string" || targetTableId.length === 0) {
        return { ok: false, error: { message : `Error in [replaceHTMLTable]: tableId must be a non-empty string.` } };
    }

    // get the target table element (the one we want to replace)
    let htmlTargetTable = document.getElementById(targetTableId);
    // check the table element
    if (!(htmlTargetTable instanceof HTMLTableElement)) return {ok: false, error: {message: `Error in [replaceHTMLTable]: ${targetTableId} id does not correspond to an HTMLTableElement of the DOM.`}}

    // Replace the content of the existing table with the generated thead/tbody
    htmlTargetTable.innerHTML = "";
    while (htmlTable.firstChild) {
        htmlTargetTable.appendChild(htmlTable.firstChild);
    }
    return { ok: true };
}; 



/**
 * That creates an .html table ENTIRELY and appends it to it's container.
 * Each row should have it's data row. each data cell should have its data-col (very important).
 * <tr data-row = "_id" correspondiente>.
 * <td data-columns = "column_name" correspondiente>.
 * Both _id and _search will keep secret. NOT SHOWN in the renderer HTML.
 * 
 * NOTA: renderBaseTable should be able to apply styles before appending to the container. 
 * For the derivation views, this is already covered, since the style application is in [renderDerivedView]. 
 * 
 * NOTA: filters have to ve applied previously. 
 * 
 * Usually re-render table will call this function with aqTable as the result of tablesStates.tableId after filter exposure.
 * 
 * @param {aq.Table} aqTable aquero table already with _id and _search for filtering purposes.
 * @param {object} operationBuffer array with all the operations of the buffer (tablesStates.op).
 * @param {object} tableClasses Es el container (estructura) dentro de la que se va a encontrar la tabla. {structure_name : "classes"}.
 * 
 * classes{
 *  'table': ["table", "table--stripped"]     (we will use .join(" ") to get the final class string).
 *  'thead': ["table__head"]
 *  'tbody': ["table__body"]
 * }
 * 
 * Function should render an aqTable to HTML.
 * 
 * @param {object} options object that may contain configurations options. 
 * {calledFromLoader : true/false} for the moment.
 * 
 * @param {string} containerId Id del container que va a contener la tabla (unique identifier).
 * @param {string} tableId Id que se le quiere asignar a la tabla (unique identifier).
 * 
 * @param {object} tableData object that has the 'bases' and the 'views' objects with the tables and wether we want to render them or not.
 * export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    MainTable: {
      tableId: "MainTable",
      containerId: "containerMainTable",
      render: true,
    },
    ModTable: {
      tableId: "ModTable",
      containerId: "containerModTable",
      render: true,
    },
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: [
    {
      tableId: "MainTableSite",
      sourceTableId: "MainTable",
      containerId: "containerMainTableSite",
      render: true,

      // how this view is derived (actual column names)
      link: {
        type: "groupByValue",           // or "filterByValue"
        columns: ["MGFSite"],              // real column in data
      },
    },

    {
      tableId: "MainTableProject",
      sourceTableId: "MainTable",
      containerId: "containerMainTableProject",
      render: true,
      link: {
        type: "groupByValue",
        columns: ["ProjectCode"],
      },
    },

    // Example of a true child view driven by selection in another view:
    {
      tableId: "MainTableSiteChild",
      sourceTableId: "MainTable",
      containerId: "containerMainTableSiteChild",
      render: true,

      parentTableId: "MainTableSite",
      link: {
        type: "filterByParentSelection",
        parentKeyColumn: "MGFSite",
        childKeyColumn: "MGFSite",
      },
    },
  ]
};
 * 
 * @returns mutates the DOM, it does not return anything, just the standard {ok: true}.
 */
// classes is optional parameter.
export function renderBaseTable(aqTable, operationBuffer, tableId, tableData, tableClasses = {}, options = {}) {

    // check tableId
    if (!tableId || typeof tableId !== "string") 
        return { ok: false, error: { message: "Error in [renderHTMLFromArqueroTableToContainer]: tableId must be a string." } };
    if (tableId.length === 0) 
        return { ok: false, error: { message: `Error in [renderHTMLFromArqueroTableToContainer]: tableId must be a non-empty string.` } };

    // check aqTable as an arquero table
    if (!aqTable || typeof aqTable.columnNames !== 'function') 
        return { ok: false, error: { message: `Error in [renderHTMLFromArqueroTableToContainer]: aqTable must be an arquero table.` } }; 
    
    // check operationBuffer
    if (!Array.isArray(operationBuffer)){
        return {
            ok: false, 
            error: {
                message: `Error in [renderHTMLFromArqueroTableToContainer]: operationBuffer must be an array.`
            }
        };
    }; 

    // guard tableClasses
    tableClasses = isObject(tableClasses) ? tableClasses : {};

    // guard options
    options = isObject(options)? options : {};
    // get the calledFromLoader variable 
    const { calledFromLoader = false} = options;  

    // check tableData
    if (!isObject(tableData.bases)) 
        return { ok: false, error: { message: `Error in [renderArqueroFromTableToContainer]: missing tableId ${tableId} in tableData.bases` } };

    // check the tableId inside the .bases
    if (!(tableId in tableData.bases)) 
        return { ok: false, error: { message: `Error in [renderArqueroFromTableToContainer]: missing tableId ${tableId} in tableData.bases` } };  

    // get the configuration of the table
    const tableConfig = tableData.bases[tableId]; 

    // check if object 
    if (!isObject(tableConfig)) 
        return { ok: false, error: { message: `Error in [renderArqueroFromTableToContainer]: missing tableId ${tableId} in tableData.bases` } }; 

    // invariant: key of bases and tableConfig.tableId must match
    if (tableConfig.tableId !== tableId) 
        return { ok: false, error: { message: `Error in [renderArqueroFromTableToContainer]: key "${tableId}" must match tableConfig.tableId "${tableConfig.tableId}".` } };

    // destructure the object
    const {
        containerId, 
        render = true
    } = tableConfig; 

    // if render = false, just return ok.
    if (!render) return { ok: true };

    // check if the table exists 
    const existingTable = document.getElementById(tableId);
    
    // define the variables
    let htmlTable, htmlTableStyled;

    try{
        // render the table
        htmlTable = utils.unwrapSync(renderTable(aqTable, tableClasses)); 
        // after rendering we need to apply the styles to the HTML table
        htmlTableStyled = utils.unwrapSync(opApplication.applyStyles(operationBuffer, tableId, htmlTable));

        // if the table is not created yet, append the full rendered table to the container.
        // containerId will be checked inside the [appendHTMLTableToContainer] function.
        // if we call the function from the loader, we want to render to the container.
        if (!(existingTable instanceof HTMLTableElement) || calledFromLoader){
            utils.unwrapSync(appendHTMLTableToContainer(htmlTableStyled, containerId, tableId));
        }
        // if the table is already created, erase thead, tbody of the old table and append the ones of the new table.
        else {
            utils.unwrapSync(replaceHTMLTable(htmlTableStyled, tableId));
        }

    }catch(err){
        return {ok: false, error: {message: `Error caught in [renderBaseTable]: ${err?.message?? "Error somewhere in the rendering process."}`}};
    }; 

    
    return { ok: true };
}


/**
 * Function to render the column selection menu for the filtering.
 * 
 * Function generates the checkboxes for the column selection.
 * Function does not mutate the DOM or renders anything is the visibleCols array is empty (just returns {ok: true}).
 * 
 * @param {Array} columnList List with the columns that we want to put in the menu.
 * @param {String} containerId Id of the container that will include the dropdown menu.
 * @param {object[]} classes Plain object with an array per field. []
 * @returns {object} {ok: true/false, error: {message: ``}, data: }} + DOM rendering and mutation of the column checkbox in the dropdown menu.
 */
export async function renderHTMLCheckboxColumnSelector(columnList, containerId, classes = {}) {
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

    // Extract CSS classes
    const cssDiv   = Array.isArray(classes?.div)   ? utils.joinArrayElements(classes.div)   : "";
    const cssLabel = Array.isArray(classes?.label) ? utils.joinArrayElements(classes.label) : "";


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
}

