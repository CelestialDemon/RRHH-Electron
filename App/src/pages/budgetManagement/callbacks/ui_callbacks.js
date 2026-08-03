/**
 * 
 * Module to contain the callbacks related to the UI of the budget management page.
 * 
 * 1. render the OPEN / CLOSED state of the budget scenario.
 * 
 */

import {isObject, isNonEmptyString, isString, isNumeric, isArqueroTable, formatSummaryTotalValue} from "../../../functions/utilities/type_utilities.js";
import {unwrapSync, unwrap, matchesPattern} from "../../../functions/utils.js";
import { getRowsWhereColumnIn, filterTable } from "../../../functions/arquero_pipelines.js";
import { makeLogTextContentOp } from "../../../functions/operations/generation/visual_ops.js";
import { makeAddClassOp, makeRemoveClassOp } from "../../../functions/operations/generation/class_ops.js";
import { applyFilters} from "../../../functions/operations/application/operation_application.js";

/**
 * This function has to be able to check the state of the budget scenario and return if it is ok to apply the filters or not.
 * 
 * @param {Numeric | String} budgetId id of the budget scenario from which we want to check the state.
 * @param {String} colToFilter column that has to be checked to get the state of the budget scenario.
 * @param {String} colToRetrieve column that has to be got to get the state of the budget scenario.
 * @param {Object} table table that contains all the scenarios information.
 *  
 * @returns {{ok: true, data: String} | {ok: false, error: {message: String}}} standard response for a sync function that returns data.
 * The string returned must be 'open', 'closed' depending on the state of the budget scenario.
 */
function checkBudgetScenarioState(budgetId, colToFilter, colToRetrieve, table){
    // helper function for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [checkBudgetScenarioState]: ${msg ?? "Unknown error"}`}});

    // validations of the input parameters
    if (!isNumeric(budgetId)) budgetId = Number(budgetId);
    if (!isArqueroTable(table)) return fail(`budgetScenariosTable must be an Arquero table.`);
    if (!isNonEmptyString(colToFilter)) return fail(`colToFilter must be a non-empty string.`);
    if (!isNonEmptyString(colToRetrieve)) return fail(`colToRetrieve must be a non-empty string.`);

    // define a variable that gets the budget scenario state.
    let budgetState;
    try{
        // get the filtered rows based on the budgetId
        const filteredTable = unwrapSync(getRowsWhereColumnIn(table, budgetId, colToFilter, colToRetrieve));

        // check that the table does not have multiple rows (it should not happen, cause the filter in a primary key).
        if (filteredTable.numRows() === 0) return fail(`No budget scenario found with the given budgetId "${budgetId}".`);
        if (filteredTable.numRows() > 1) return fail(`Multiple budget scenarios found with the given budgetId "${budgetId}".`);

        // get the status of the budget
        let budgetStatusValue = filteredTable.objects()[0]?.[colToRetrieve];
        
        // guard it 
        if (!isNumeric(budgetStatusValue)) budgetStatusValue = Number(budgetStatusValue);

        // status for the moment have to be 1 or 2, where 1 is OPEN and 2 is CLOSED. We can change it later if we want, but for the moment it is like that.
        if (![1, 2].includes(Number(budgetStatusValue))) {
            return fail(`${colToRetrieve} must be 1 or 2, but got ${budgetStatusValue}.`);
        }

        // determine the state based on the value
        budgetState = Number(budgetStatusValue) === 1 ? "OPEN" : "CLOSED";

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [checkBudgetScenarioState]: ${err?.message ?? "Unknown error."}`
            }
        };
    }; 


    return {ok: true, data: budgetState};
};


/**
 * 
 * Function to render the state of the budget scenario. 
 * Function to check if the budget scenario is open or closed and render the state in the UI.
 * 
 * Function directly mutates the DOM to render the state.
 * 
 * @param {String} groupId id of the group where the state is going to be rendered.
 * @param {Numeric | String} budgetId id of the budget we want to check the state of.
 * @param {String} budgetScenariosTableId id of the table that conitains the budgetScenarios information. 
 * @param {Object} tablesStates object that contains the states of all the tables in the page and also contains the operation buffer.
 * @param {Object} cfg configuration object for the rendering of the state. 
 * @param {String} cfg.id id of the DOM element where the state is going to be rendered. 
 * @param {Object} cfg.classes object that contains the classes to be applied to the element depending on the state. 
 * @param {String[]} cfg.classes.OPEN array of classes to be applied if the state is OPEN.
 * @param {String[]} cfg.classes.CLOSED array of classes to be applied if the state is CLOSED.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} standard response for a sync function that does not return data.
 * 
 */
export function renderBudgetScenarioState(groupId, budgetId, budgetScenariosTableId, tablesStates, cfg = {}){
    // helper function for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [renderBudgetScenarioState]: ${msg ?? "Unknown error"}`}});

    // check the params
    if (!isNonEmptyString(groupId)) return fail(`groupId must be a non-empty string.`);

    try {
        if (!isNumeric(budgetId)) budgetId = Number(budgetId);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [renderBudgetScenarioState]: ${err?.message ?? "Unknown error."}`
            }
        }
    };

    // check budgetId
    if (!isNumeric(budgetId)) return fail(`budgetId must be numeric.`);
    budgetId = Number(budgetId);

    // check tablesStates
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);

    // check if budgetScenariosTableId is in the tablesStates
    const budgetScenariosTable = tablesStates[budgetScenariosTableId];
    if (!isArqueroTable(budgetScenariosTable)) return fail(`budgetScenariosTable must be an Arquero table.`);

    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};

    // define a variable for the state
    let state; 
    try{
        // get the state using the checkBudgetScenarioState function.
        const colToFilter = 'IdBudget'; 
        const colToRetrieve = 'IdStatusType'; 

        // get the state (already returns the OPEN or CLOSED string).
        state = unwrapSync(checkBudgetScenarioState(budgetId, colToFilter, colToRetrieve, budgetScenariosTable));
        // validate the state
        if (!isNonEmptyString(state)) return fail(`State must be a non-empty string.`);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [renderBudgetScenarioState]: ${err?.message ?? "Unknown error."}`
            }
        }; 
    }; 

    // now let's make the rendering.
    try{
        // unwrap the cfg
        let {
            elementId, 
            classes = {}
        } = cfg ?? {}; 

        // check the id 
        if (!isNonEmptyString(elementId)) return fail(`cfg.elementId must be a non-empty string.`);
        // trim for safety
        elementId = elementId.trim();

        // get the element
        const element = document.getElementById(elementId);
        if (!element || !(element instanceof HTMLElement)) return fail(`No element found in DOM with id "${elementId}".`);
        
        // read old text content for the logging of the operation
        const oldTextContent = element.textContent;

        // guard the classes
        classes = isObject(classes) ? classes : {};

        // defaults per state
        const defaultClasses = {
            OPEN:   ["indicator", "budget-scenario--closed"],
            CLOSED: ["indicator", "budget-scenario--OPEN"],
        };

        // safely get the classes to toggle, falling back to defaults
        const candidate = classes[state];
        const stateClasses = (Array.isArray(candidate) && candidate.length > 0)
            ? candidate
            : defaultClasses[state];

        // check if the element already has all the target state classes — skip if already in the correct state
        const oppositeState = state === "OPEN" ? "CLOSED" : "OPEN";
        const oppositeCandidate = classes[oppositeState];
        const oppositeClasses = (Array.isArray(oppositeCandidate) && oppositeCandidate.length > 0)
            ? oppositeCandidate
            : defaultClasses[oppositeState];

        // boolean parameters to monitor the classes that we have
        const alreadyHasStateClasses = stateClasses.every(cls => element.classList.contains(cls));
        const hasOppositeStateClasses = oppositeClasses.some(cls => element.classList.contains(cls));

        // boolean parameters to monitor the text content
        const alreadyHasTextContent = oldTextContent === state;

        // if it already has the state classes and the text content, we can skip the operation.
        if (alreadyHasStateClasses && alreadyHasTextContent) return {ok: true}; 

        // if it already has the text content 
        if (!alreadyHasTextContent) {
            // generate the opId
            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail(`Generated opId "${opId}" is not a number.`);
            // create the text content operation 
            const textOp = makeLogTextContentOp(elementId, groupId, opId, state, state, oldTextContent, false);
            // apply the text content change
            if (!isObject(textOp)) return fail(`Error creating text content operation for the state change.`);
            // update the DOM
            element.textContent = state;
            // update the tablesStates
            tablesStates.op.push(textOp);
        }

        // if it has any opposite-state classes, remove them before adding the target state classes.
        if (hasOppositeStateClasses){
            //remove the opposite state classes
            for (const cls of oppositeClasses) {
                if (!element.classList.contains(cls)) continue; // if the class is not in the element, we can skip it.
                // generate the opId
                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`Generated opId "${opId}" is not a number.`);
                // create the remove class operation
                const removeOp = makeRemoveClassOp(groupId, opId, elementId, cls);
                if (!isObject(removeOp)) return fail(`Error creating remove class operation for the state change.`);
                // update the DOM
                element.classList.remove(cls);
                // update the tablesStates
                tablesStates.op.push(removeOp);
            }

        }
        // if it does not have the state classes
        if (!alreadyHasStateClasses) {
            // add the new state classes
            for (const cls of stateClasses) {
                if (element.classList.contains(cls)) continue; // if the class is already in the element, we can skip it.
                // generate the opId
                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`Generated opId "${opId}" is not a number.`);
                // create the add class operation
                const addOp = makeAddClassOp(groupId, opId, elementId, cls);
                if (!isObject(addOp)) return fail(`Error creating add class operation for the state change.`);
                // update the DOM
                element.classList.add(cls);
                // update the tablesStates
                tablesStates.op.push(addOp);
            }
        }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [renderBudgetScenarioState]: ${err?.message ?? "Error during the rendering process."}`
            }
        }
    };

    return {ok: true};

}


/**
 * Function to render the summary totals panel.
 *
 * If cfg.rowData is omitted, the function aggregates every row in the provided table.
 * If cfg.rowData is null, the function renders the empty state.
 *
 * @param {String} groupId id of the group of operations it will be part of.
 * @param {String|Object} targetTable table id or Arquero table to summarize.
 * @param {Object} tablesStates object that holds the state of the tables.
 * @param {Object} tableData object that holds the data of the tables.
 * @param {Object} cfg configuration object for the rendering of the summary.
 * @param {String} cfg.containerId id of the container where the summary is going to be rendered.
 * @param {String} cfg.bodyId id of the body element where the summary rows are going to be rendered.
 * @param {String} cfg.headerText optional text for the summary header.
 * @param {Array} cfg.columns optional array of column names to be rendered in the summary.
 * @param {Object|null} cfg.rowData optional grouped data object. Omit it to aggregate the whole table.
 * @param {String} cfg.emptyText optional text to show when there is nothing to render.
 * @param {RegExp|String|null} cfg.columnPattern optional pattern used to choose summary columns.
 * 
 * The value spans receive stable DOM ids and each aggregate text assignment is
 * logged as a set-text-content operation using the provided groupId.
 *
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export function renderSummary(groupId, targetTable, tablesStates, tableData, cfg = {}){
    const fail = (msg) => ({ok: false, error: {message: `Error in [renderSummary]: ${msg ?? "Unknown error"}`}});

    // Guard the shared state first because renderSummary is called from both loaders
    // and row-click callbacks.
    if (!isNonEmptyString(groupId)) return fail(`groupId must be a non-empty string.`);
    groupId = groupId.trim();

    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);
    if (!isObject(tableData)) return fail(`tableData must be an object.`);
    if (!isObject(tableData.views)) return fail(`tableData.views must be an object.`);
    if (!isObject(tableData.bases)) return fail(`tableData.bases must be an object.`);

    cfg = isObject(cfg) ? cfg : {};

    // targetTable can be either an Arquero table already filtered by the caller,
    // or a table id that points to the current table in tablesStates.
    let tableId = isNonEmptyString(targetTable) ? targetTable.trim() : cfg?.targetTableId;
    let summaryTable = null;

    if (isArqueroTable(targetTable)) {
        summaryTable = targetTable;
    } else if (isNonEmptyString(tableId)) {
        tableId = tableId.trim();
        summaryTable = tablesStates[tableId];
    }

    if (!isArqueroTable(summaryTable)) return fail(`targetTable must be an Arquero table or a valid table id in tablesStates.`);

    // Default DOM ids follow the page convention:
    // summaryTotals<TableId> / summaryTotalsBody<TableId>.
    let {
        containerId = isNonEmptyString(tableId) ? `summaryTotals${tableId}` : "summaryTotals",
        bodyId = isNonEmptyString(tableId) ? `summaryTotalsBody${tableId}` : "summaryTotalsBody",
        headerText = "Totals",
        rowData,
        columns = null,
        emptyText = "",
        columnPattern = null
    } = cfg;

    if (!isNonEmptyString(containerId)) return fail(`cfg.containerId must be a non-empty string.`);
    if (!isNonEmptyString(bodyId)) return fail(`cfg.bodyId must be a non-empty string.`);

    containerId = containerId.trim();
    bodyId = bodyId.trim();
    headerText = isString(headerText) ? headerText.trim() : "Totals";
    emptyText = isString(emptyText) ? emptyText.trim() : "";

    // Resolve the summary shell that already exists in the page HTML.
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No summary container found in DOM with id "${containerId}".`);

    const header = container.querySelector(".header");
    const body = document.getElementById(bodyId) ?? container.querySelector(".body");

    if (!(header instanceof HTMLElement)) return fail(`No .header element found inside "${containerId}".`);
    if (!(body instanceof HTMLElement)) return fail(`No .body element found for summary "${containerId}".`);

    // Summary columns are deliberately constrained to columns that exist in the
    // table and match the optional pattern/whitelist.
    const summaryColumns = getSummaryColumns(summaryTable, columns, columnPattern);

    // When callers do not pass rowData, renderSummary owns the aggregation and
    // summarizes the entire provided table.
    if (rowData === undefined) {
        rowData = aggregateSummaryRows(summaryTable.objects(), summaryColumns);
    }

    // Passing null is an explicit "render empty state" signal.
    if (!isObject(rowData)) {
        header.textContent = headerText;
        body.innerHTML = "";
        renderSummaryEmpty(body, emptyText);
        return {ok: true};
    }

    // Only render columns that are both summary-eligible and present in rowData.
    const visibleColumns = summaryColumns
        .map(col => String(col))
        .filter(col => Object.prototype.hasOwnProperty.call(rowData, col));

    if (visibleColumns.length === 0) {
        header.textContent = headerText;
        body.innerHTML = "";
        renderSummaryEmpty(body, emptyText);
        return {ok: true};
    }

    // Capture the previous rendered values before clearing the body. Those
    // previous values become the undo baseline for the new text-content ops.
    const previousTextByElementId = new Map();
    for (const col of visibleColumns) {
        const elementId = makeSummaryValueElementId(bodyId, col);
        previousTextByElementId.set(elementId, getExistingSummaryValueText(elementId));
    }

    header.textContent = headerText;
    body.innerHTML = "";

    const fragment = document.createDocumentFragment();

    // Build the rows in a fragment to avoid repeated DOM writes while formatting.
    for (const col of visibleColumns) {
        const row = document.createElement("div");
        row.className = "summary-totals__row";

        const label = document.createElement("span");
        label.className = "summary-totals__label";
        label.textContent = col;
        label.title = col;

        const value = document.createElement("span");
        const elementId = makeSummaryValueElementId(bodyId, col);
        const textContent = formatSummaryTotalValue(rowData[col], col);

        value.className = "summary-totals__value";
        value.id = elementId;
        value.textContent = textContent;
        value.title = textContent;

        // Register the displayed aggregate value as UI state so undo/redo can
        // restore the last rendered summary text after the triggering operation
        // is removed or replayed.
        const oldTextContent = previousTextByElementId.get(elementId) ?? "0";
        const opId = tablesStates.getOpCounter();
        if (!isNumeric(opId)) return fail(`Generated opId "${opId}" is not a number.`);

        const textOp = makeLogTextContentOp(
            elementId,
            groupId,
            opId,
            textContent,
            textContent,
            oldTextContent,
            oldTextContent,
            false
        );

        if (textOp) tablesStates.op.push(textOp);

        row.appendChild(label);
        row.appendChild(value);
        fragment.appendChild(row);
    }

    body.appendChild(fragment);

    return {ok: true};
}


/**
 * Tabulator rowClick callback that renders summary totals for the selected rows.
 *
 * It first resolves the row-filtered table:
 * base table -> base filters -> source view filters (when sourceTableId is a view).
 * Then it aggregates either the selected rows or the whole filtered table.
 *
 * @param {Array} eventArgs Tabulator event arguments, usually [event, row].
 * @param {Object} ctx Behavior context.
 * @param {String} ctx.sourceTableId grid/table id whose selection drives the summary.
 * @param {String} ctx.sourceBaseTableId optional fallback for older bindings.
 * @param {String} ctx.groupId operation group id from the callback that triggered the summary render.
 * @param {Object} ctx.tablesStates page table state and operation buffer.
 * @param {Object} ctx.tableData table/view configuration.
 * @param {Object} ctx.registry grid registry used when the event grid is not available.
 * @param {Object} ctx.summaryTotals renderSummary configuration override.
 *
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export function renderSelectedBudgetSummary(eventArgs, ctx = {}){
    const fail = (msg) => ({ok: false, error: {message: `Error in [renderSelectedBudgetSummary]: ${msg ?? "Unknown error"}`}});

    // Tabulator rowClick passes [event, rowComponent].
    const [e, row] = Array.isArray(eventArgs) ? eventArgs : [];
    if (e?.target?.closest?.("input")) return {ok: true};

    // Pull the table ids and shared state from the behavior context. sourceBaseTableId
    // is kept only as a compatibility fallback for older renderer bindings.
    let {
        sourceTableId,
        sourceBaseTableId,
        groupId,
        tablesStates,
        tableData,
        registry,
        summaryTotals = {}
    } = isObject(ctx) ? ctx : {};

    sourceTableId = firstNonEmptyString(sourceTableId, sourceBaseTableId);
    if (!isNonEmptyString(sourceTableId)) return fail(`sourceTableId must be a non-empty string.`);

    // Validate the table state needed by filterTable and renderSummary.
    if (!isObject(tablesStates)) return fail(`tablesStates must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`tablesStates.op must be an array.`);
    if (!isObject(tableData)) return fail(`tableData must be an object.`);
    if (!isObject(tableData.bases)) return fail(`tableData.bases must be an object.`);
    if (!isObject(tableData.views)) return fail(`tableData.views must be an object.`);

    // guard optional parameters
    summaryTotals = isObject(summaryTotals) ? summaryTotals : {};

    // The Tabulator grid id is the host div id, which renderGridToContainer sets
    // to the same value as tableId/sourceTableId.
    const eventGrid = row?.getTable?.();
    const eventTableId = isNonEmptyString(eventGrid?.element?.id) ? eventGrid.element.id.trim() : null;

    // Ignore row clicks bubbled from a grid that this behavior is not bound to.
    if (isNonEmptyString(eventTableId) && eventTableId !== sourceTableId) return {ok: true};

    let filteredTable;
    try {
        // Apply the current operation-buffer filters before aggregating totals.
        filteredTable = unwrapSync(filterTable(sourceTableId, tablesStates, tableData));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [renderSelectedBudgetSummary]: ${err?.message ?? "while applying filters."}`
            }
        };
    }

    const summaryColumns = getSummaryColumns(filteredTable, summaryTotals.columns, summaryTotals.columnPattern);

    // getSelectedRowsForTargetGrid returns Tabulator RowComponent objects.
    // getSelectedObjectsFromFilteredTable converts those components to plain
    // row-data objects and aligns them back to the filtered Arquero table by _id.
    const selectedRows = getSelectedRowsForTargetGrid(eventGrid, sourceTableId, registry);
    const rowsToAggregate = selectedRows.length > 0
        ? getSelectedObjectsFromFilteredTable(filteredTable, selectedRows)
        : filteredTable.objects();

    // renderSummary expects one object shaped like { ColumnName: totalValue }.
    const rowData = aggregateSummaryRows(rowsToAggregate, summaryColumns);
    groupId = firstNonEmptyString(groupId) ?? (crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`);

    return renderSummary(groupId, filteredTable, tablesStates, tableData, {
        ...summaryTotals,
        targetTableId: sourceTableId,
        columns: summaryColumns,
        rowData
    });
}


/**
 * Helper function to render the optional empty-state text in the summary body.
 *
 * @param {HTMLElement} body summary body element where the empty message is appended.
 * @param {String} emptyText message to render; blank text intentionally renders nothing.
 * 
 * @returns The function does not return a value, it mutates the DOM directly.
 */
function renderSummaryEmpty(body, emptyText){
    // if there is no text for the empmty body, we just return without doing anything
    if (emptyText.length === 0) return;

    // create a div where the empty message is going to be rendered.
    const empty = document.createElement("div");
    empty.className = "summary-totals__empty";          // default used for the summary styling
    // add the text content to the empty div
    empty.textContent = emptyText;
    // append the empty div to the body
    body.appendChild(empty);
}


/**
 * Builds the DOM id used by each rendered summary value span.
 *
 * The visible column name can contain spaces and punctuation, so the readable
 * part is sanitized and a small hash is appended to avoid collisions.
 *
 * @param {String} bodyId id of the summary body that owns the value.
 * @param {String} columnName summary column represented by the value span.
 * 
 * @returns {String} stable DOM id for the summary value element.
 */
function makeSummaryValueElementId(bodyId, columnName){
    const safeBodyId = sanitizeSummaryIdPart(bodyId, "body");
    const colText = String(columnName ?? "").trim();
    const safeColumn = sanitizeSummaryIdPart(colText, "column");
    const hash = hashSummaryIdPart(colText);

    return `summaryValue-${safeBodyId}-${safeColumn}-${hash}`;
}


/**
 * Reads the current text of a rendered summary value.
 *
 * If the value element does not exist yet, or exists without useful text, the
 * default is "0" so the first logged operation has a concrete undo baseline.
 *
 * @param {String} elementId DOM id of the summary value element.
 * 
 * @returns {String} previous rendered text, or "0" by default.
 */
function getExistingSummaryValueText(elementId){
    const element = document.getElementById(elementId);
    if (!(element instanceof HTMLElement)) return "0";

    const text = element.textContent;
    if (!isString(text)) return "0";

    const trimmed = text.trim();
    return trimmed.length > 0 ? trimmed : "0";
}


/**
 * Sanitizes one part of a generated summary DOM id.
 *
 * @param {*} value value to sanitize.
 * @param {String} fallback value used when sanitization removes everything.
 * 
 * @returns {String} id-safe string part.
 */
function sanitizeSummaryIdPart(value, fallback){
    const cleaned = String(value ?? "")
        .trim()
        .replace(/[^A-Za-z0-9_-]+/g, "_")
        .replace(/^_+|_+$/g, "");

    return cleaned.length > 0 ? cleaned : fallback;
}


/**
 * Creates a compact deterministic hash for generated summary ids.
 *
 * @param {String} value text to hash.
 * 
 * @returns {String} unsigned base-36 hash.
 */
function hashSummaryIdPart(value){
    let hash = 0;
    const text = String(value ?? "");

    for (let i = 0; i < text.length; i++) {
        hash = ((hash << 5) - hash + text.charCodeAt(i)) | 0;
    }

    return (hash >>> 0).toString(36);
}


/**
 * Helper function that returns the summary-eligible columns that actually exist in the table.
 *
 * If columns are provided, they are treated as a whitelist and still validated
 * against the summary column pattern.
 *
 * @param {Object} aqTable Arquero table whose columns are inspected.
 * @param {String[]} columns optional whitelist of columns to summarize.
 * @param {RegExp|String|null} columnPattern optional override for the summary column regex.
 * 
 * @returns {String[]} ordered list of valid summary columns.
 */
function getSummaryColumns(aqTable, columns = null, columnPattern = null){
    // if the table is not an arquero table, we cannot get the columns, so we return an empty array.
    if (!isArqueroTable(aqTable)) return [];

    // get the columns of the table
    const tableColumns = aqTable.columnNames();
    const tableColumnSet = new Set(tableColumns );
    // if there is a columns array provided, we use it as a candidate list, otherwise we use all the columns of the table as candidates.
    const candidateColumns = Array.isArray(columns) && columns.length > 0
        ? columns
        : tableColumns;

    // we will use a set to track the column that we have already added to the summaryColumns array. 
    const seen = new Set();
    const summaryColumns = [];

    for (const candidate of candidateColumns) {
        const col = String(candidate ?? "").trim();
        if (col.length === 0 || seen.has(col) || !tableColumnSet.has(col)) continue;
        // we call the matches string pattern function to check if the column matches the pattern for the summary columns.
        if (!matchesPattern(col, columnPattern)) continue;

        // add to both the seen an the summaryColumns array to skip overridding.
        seen.add(col);
        summaryColumns.push(col);
    }

    // return the summary columns
    return summaryColumns;
};


/**
 * Aggregates numeric values for all valid summary columns.
 *
 * Non-numeric, null, and blank values are ignored so mixed row data does not
 * poison the totals with NaN.
 *
 * @param {Object[]} rows row objects to aggregate.
 * @param {String[]} summaryColumns columns to sum.
 * 
 * @returns {Object} object keyed by column name with summed numeric totals.
 */
export function aggregateSummaryRows(rows, summaryColumns){
    // initialize totals object with 0 for each summary column to ensure all columns are represented.
    const totals = {};
    const columns = Array.isArray(summaryColumns) ? summaryColumns : [];

    // initialize all columns to 0.
    for (const col of columns) totals[col] = 0;
    // if rows in not an array or it is empty, we return the initialized totals with 0 for each column.
    if (!Array.isArray(rows) || rows.length === 0) return totals;

    // iterate over the rows and sum the numeric values for each column, ignoring non-numeric, null, or blank values.
    for (const row of rows) {
        if (!isObject(row)) continue;
        // iterate over the columns and sum the numeric values for each column.
        for (const col of columns) {
            const value = row[col];
            if (value == null || value === "") continue;
            // convert the value to a number and check if it is finite.
            const numericValue = Number(value);
            if (!Number.isFinite(numericValue)) continue;
            // add the values to the corresponding column total.
            totals[col] += numericValue;
        }
    }

    // return the totals object with the summed values for each column.
    return totals;
}


/**
 * Returns the first non-empty string from a fallback list.
 *
 * @param {...*} values candidate values.
 * @returns {String|null} trimmed string, or null when none are usable.
 */
function firstNonEmptyString(...values){
    for (const value of values) {
        if (isNonEmptyString(value)) return value.trim();
    }

    return null;
}


/**
 * Helper function that gets the selected rows of the tabulator grid.
 *
 * The event grid is used when it matches the target; otherwise the grid is
 * resolved from the page registry.
 *
 * @param {Object|null} eventGrid grid from the event row, when available.
 * @param {String} targetTableId table id whose selection should be read.
 * @param {Object} registry grid registry with getGrid(tableId).
 * 
 * @returns {Object[]} selected Tabulator row components.
 * 
 * expected output:
 * [
    RowComponent,
    RowComponent,
    ...
   ]

 * Later, this row components are converted to key: value objects with .getData()
   {
    _id: 123,
    ProjectCode: "ABC",
    PartNumber: "PN-001",
    Qty_2026: 50,
    Price_2026: 12.5
   }
 * 
 * So the tactic is to map it later with the .getData() method to get the actual data of all the rows.
 *
 */
function getSelectedRowsForTargetGrid(eventGrid, targetTableId, registry){
    // if the event grid is available and its table id matches the targetTableId, we can use it directly to get the selected rows.
    let grid = eventGrid;
    const eventTableId = grid?.element?.id;

    if ((!grid || eventTableId !== targetTableId) && isObject(registry) && typeof registry.getGrid === "function") {
        try {
            grid = unwrapSync(registry.getGrid(targetTableId));
        } catch (_) {
            grid = null;
        }
    }

    // get the selected rows from the grid. If there is no grid, or the grid does not have the getSelectedRows method, we return and empty array.
    const selectedRows = grid?.getSelectedRows?.();
    return Array.isArray(selectedRows) ? selectedRows : [];     // this safes the case in which there is no grid. Nothing to render and thats it.

}


/**
 * Function to convert selected Tabulator rows into row objects from the filtered table.
 *
 * Matching by _id keeps selected rows aligned with the filtered Arquero table.
 * If matching is not possible, it falls back to the Tabulator row data.
 *
 * @param {Object} filteredTable row-filtered Arquero table.
 * @param {Object[]} selectedRows selected Tabulator row components.
 * 
 * @returns {Object[]} row objects to aggregate.
 */
function getSelectedObjectsFromFilteredTable(filteredTable, selectedRows){
    // 
    if (!isArqueroTable(filteredTable)) return [];
    if (!Array.isArray(selectedRows) || selectedRows.length === 0) return [];

    const selectedData = selectedRows
        .map(row => row?.getData?.())
        .filter(isObject);

    const selectedKeys = new Set();

    for (const row of selectedRows) {
        const rowKey = row?.getIndex?.();
        if (rowKey != null) selectedKeys.add(String(rowKey));

        const rowData = row?.getData?.();
        if (rowData?._id != null) selectedKeys.add(String(rowData._id));
    }

    if (filteredTable.columnNames().includes("_id") && selectedKeys.size > 0) {
        const filteredObjects = filteredTable.objects();
        const matchedObjects = filteredObjects.filter(row => selectedKeys.has(String(row?._id)));
        if (matchedObjects.length > 0) return matchedObjects;
    }

    return selectedData;
};
