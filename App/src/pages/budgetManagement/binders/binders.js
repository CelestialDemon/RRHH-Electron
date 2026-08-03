/** 
 * 
 * Binders for specific elements or actions in the budget management page.
 * 
 */

import { isObject, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { unwrapSync } from "../../../functions/utils.js";
import * as opApplication from "../../../functions/operations/application/operation_application.js";
import { destroyAndRecreateGraphs } from "../graphs/hooks.js";


/**
 * Create a standard sync failure response.
 *
 * @param {string} functionName name of the function reporting the error.
 * @param {string} msg error detail.
 * @returns {{ok: false, error: {message: string}}}
 */
function fail(functionName, msg) {
    return {
        ok: false,
        error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` }
    };
}


/**
 * Function to bind the recreation of the graphs for the budget management page.
 * 
 * @param {String} elementId id of the DOM element that triggers graph recreation.
 * @param {Object} cfg graph recreation config.
 * @param {String} cfg.dtBudgetQtyViewTableId id of the grid that feeds the quantity graph.
 * @param {String} cfg.dtBudgetQtyViewContainerId id of the quantity graph container.
 * @param {String} cfg.dtBudgetPriceViewTableId id of the grid that feeds the price graph.
 * @param {String} cfg.dtBudgetPriceContainerId id of the price graph container.
 * @param {String} cfg.dtBudgetManagementTableId id of the grid that feeds the management graph.
 * @param {String} cfg.dtBudgetManagementContainerId id of the management bar graph container.
 * @param {String} cfg.dtBudgetAmountGraphId id of the graph that shows the amount data.
 * @param {String} cfg.dtBudgetAmountContainerId id of the amount graph container.
 * @param {Object} cfg.graphRegistry object that has access to the functions to get the echart graph instances.
 * @param {Object} cfg.registry object that has access to the tabulator grid instances.
 * @param {Number} cfg.delayMs optional delay before recreating graphs.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function bindRecreationOfGraphs(
    elementId,
    cfg = {}
){
    // helper for the fail
    const functionName = "bindRecreationOfGraphs";

    if (!isObject(cfg)) return fail(functionName, "cfg must be an object.");
    let {
        dtBudgetQtyViewTableId,
        dtBudgetQtyViewContainerId,
        dtBudgetPriceViewTableId,
        dtBudgetPriceContainerId,
        dtBudgetManagementTableId,
        dtBudgetManagementContainerId,
        dtBudgetAmountGraphId,
        dtBudgetAmountContainerId,
        graphRegistry,
        registry,
        delayMs = 0
    } = cfg;

    if (!isNonEmptyString(dtBudgetQtyViewTableId)) return fail(functionName, "Invalid dtBudgetQtyViewTableId.");
    if (!isNonEmptyString(dtBudgetQtyViewContainerId)) return fail(functionName, "Invalid dtBudgetQtyViewContainerId.");
    if (!isNonEmptyString(dtBudgetPriceViewTableId)) return fail(functionName, "Invalid dtBudgetPriceViewTableId.");
    if (!isNonEmptyString(dtBudgetPriceContainerId)) return fail(functionName, "Invalid dtBudgetPriceContainerId.");
    if (!isNonEmptyString(dtBudgetManagementTableId)) return fail(functionName, "Invalid dtBudgetManagementTableId.");
    if (!isNonEmptyString(dtBudgetManagementContainerId)) return fail(functionName, "Invalid dtBudgetManagementContainerId.");
    if (!isNonEmptyString(dtBudgetAmountGraphId)) return fail(functionName, "Invalid dtBudgetAmountGraphId.");
    if (!isNonEmptyString(dtBudgetAmountContainerId)) return fail(functionName, "Invalid dtBudgetAmountContainerId.");
    if (!isNonEmptyString(elementId)) return fail(functionName, "Invalid elementId.");

    dtBudgetQtyViewTableId = dtBudgetQtyViewTableId.trim();
    dtBudgetQtyViewContainerId = dtBudgetQtyViewContainerId.trim();
    dtBudgetPriceViewTableId = dtBudgetPriceViewTableId.trim();
    dtBudgetPriceContainerId = dtBudgetPriceContainerId.trim();
    dtBudgetManagementTableId = dtBudgetManagementTableId.trim();
    dtBudgetManagementContainerId = dtBudgetManagementContainerId.trim();
    dtBudgetAmountGraphId = dtBudgetAmountGraphId.trim();
    dtBudgetAmountContainerId = dtBudgetAmountContainerId.trim();
    elementId = elementId.trim();
    delayMs = Number.isFinite(Number(delayMs)) && Number(delayMs) >= 0 ? Number(delayMs) : 0;

    if (!isObject(graphRegistry) || typeof graphRegistry.getGraph !== "function") {
        return fail(functionName, "Invalid graphRegistry: missing getGraph method.");
    }

    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "Invalid registry: missing getGrid method.");
    }

    // get the element to bind the event
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) {
        return fail(functionName, `Element with id "${elementId}" not found or is not a valid HTMLElement.`);
    };

    const graphContainerIds = [
        dtBudgetQtyViewContainerId,
        dtBudgetPriceContainerId,
        dtBudgetManagementContainerId,
        dtBudgetAmountContainerId
    ];
    const graphIds = [
        dtBudgetQtyViewTableId,
        dtBudgetPriceViewTableId,
        dtBudgetManagementTableId,
        dtBudgetAmountGraphId
    ];

    const recreateGraphs = () => {
        if (!graphContainersHaveSize(graphContainerIds)) {
            return;
        }

        unwrapSync(destroyAndRecreateGraphs(
            {},
            dtBudgetQtyViewTableId,
            dtBudgetQtyViewContainerId,
            dtBudgetPriceViewTableId,
            dtBudgetPriceContainerId,
            dtBudgetManagementTableId,
            dtBudgetManagementContainerId,
            dtBudgetAmountGraphId,
            dtBudgetAmountContainerId,
            graphRegistry,
            registry
        ));

        scheduleAfterLayout(() => resizeGraphs(graphRegistry, graphIds), 0);
    };

    // bind the event to the element
    element.addEventListener('click', (event) => {
        try {
            scheduleAfterLayout(recreateGraphs, delayMs);
        } catch (err) {
            console.log(`Error caught in [${functionName}] while recreating graphs: ${err?.message ?? "Unknown error."}`);
        }
    });
    
    // return standard success response
    return {ok: true};
}

/**
 * Bind a click action that redraws Tabulator grids after hidden containers are shown.
 * If a grid has selected rows, the first selected row is scrolled back into frame.
 *
 * @param {String} elementId id of the DOM element that triggers the redraw.
 * @param {String[]} tableIds ids of the grids to redraw.
 * @param {Object} registry object that has access to the Tabulator grid instances.
 * @param {Object[]|Object} operationBufferSource operation log, or state object with live `op` array, used to restore selected row/cell styles.
 * @param {Number} delayMs optional delay before redrawing tables.
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function bindRedrawTablesOnClick(elementId, tableIds, registry, operationBufferSource = [], delayMs = 0) {
    const functionName = "bindRedrawTablesOnClick";

    if (!isNonEmptyString(elementId)) return fail(functionName, "Invalid elementId.");
    if (!Array.isArray(tableIds) || tableIds.length === 0) return fail(functionName, "tableIds must be a non-empty array.");
    if (tableIds.some(tableId => !isNonEmptyString(tableId))) return fail(functionName, "Every tableId must be a non-empty string.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "Invalid registry: missing getGrid method.");
    }
    if (!Array.isArray(resolveOperationBuffer(operationBufferSource))) {
        return fail(functionName, "operationBufferSource must be an array or an object with an op array.");
    }

    elementId = elementId.trim();
    tableIds = tableIds.map(tableId => tableId.trim());
    delayMs = Number.isFinite(Number(delayMs)) && Number(delayMs) >= 0 ? Number(delayMs) : 0;

    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) {
        return fail(functionName, `Element with id "${elementId}" not found or is not a valid HTMLElement.`);
    }

    element.addEventListener("click", () => {
        try {
            scheduleAfterLayout(() => {
                const operationBuffer = resolveOperationBuffer(operationBufferSource) ?? [];
                redrawTablesAndFrameSelection(registry, tableIds, operationBuffer);
            }, delayMs);
        } catch (err) {
            console.log(`Error caught in [${functionName}] while redrawing tables: ${err?.message ?? "Unknown error."}`);
        }
    });

    return { ok: true };
}

/**
 * Resolve the current operation buffer from an array or a state object.
 *
 * @param {Object[]|Object} operationBufferSource operation array or object exposing op.
 * @returns {Object[]|null}
 */
function resolveOperationBuffer(operationBufferSource) {
    if (Array.isArray(operationBufferSource)) return operationBufferSource;
    if (Array.isArray(operationBufferSource?.op)) return operationBufferSource.op;
    return null;
}

/**
 * Run a callback after the browser has had a chance to apply layout changes.
 *
 * @param {Function} callback callback to run.
 * @param {Number} delayMs optional extra delay.
 * @returns {void}
 */
function scheduleAfterLayout(callback, delayMs = 150) {
    const run = () => {
        if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
            window.requestAnimationFrame(callback);
            return;
        }

        setTimeout(callback, 0);
    };

    if (delayMs > 0) {
        setTimeout(run, delayMs);
        return;
    }

    run();
}

/**
 * Check whether all graph containers are visible enough for echarts.init().
 *
 * @param {String[]} containerIds graph container ids.
 * @returns {Boolean}
 */
function graphContainersHaveSize(containerIds) {
    for (const containerId of containerIds) {
        const container = document.getElementById(containerId);
        if (!(container instanceof HTMLElement)) return false;
        if (!(Number(container.clientWidth) > 0 && Number(container.clientHeight) > 0)) return false;
    }

    return true;
}

/**
 * Resize graph instances after their containers have settled.
 *
 * @param {Object} graphRegistry registry object that exposes getGraph.
 * @param {String[]} graphIds graph ids to resize.
 * @returns {void}
 */
function resizeGraphs(graphRegistry, graphIds) {
    for (const graphId of graphIds) {
        try {
            const graphResult = graphRegistry.getGraph(graphId);
            if (!graphResult?.ok || typeof graphResult.data?.resize !== "function") continue;
            graphResult.data.resize();
        } catch (err) {
            console.log(`Could not resize graph "${graphId}": ${err?.message ?? "Unknown error."}`);
        }
    }
}

/**
 * Force Tabulator grids to recalculate layout after being shown again and
 * keep the selected row in the visible frame.
 *
 * @param {Object} registry object that exposes getGrid.
 * @param {String[]} tableIds grid ids to redraw.
 * @param {Object[]} operationBuffer operation log used to restore selected row/cell styles.
 * @returns {void}
 */
function redrawTablesAndFrameSelection(registry, tableIds, operationBuffer = []) {
    for (const tableId of tableIds) {
        try {
            const gridResult = registry.getGrid(tableId);
            if (!gridResult?.ok || typeof gridResult.data?.redraw !== "function") continue;
            const grid = gridResult.data;
            const selectedRowKeys = getSelectedRowKeys(grid);

            grid.redraw(true);

            if (selectedRowKeys.length > 0) {
                scheduleAfterLayout(() => scrollRowIntoFrame(grid, selectedRowKeys[0], () => {
                    reapplyTableStyles(operationBuffer, tableId, registry);
                }), 0);
            } else {
                scheduleAfterLayout(() => reapplyTableStyles(operationBuffer, tableId, registry), 0);
            }
        } catch (err) {
            console.log(`Could not redraw table "${tableId}": ${err?.message ?? "Unknown error."}`);
        }
    }
}

/**
 * Get selected row keys from a Tabulator grid.
 *
 * @param {Object} grid Tabulator grid-like object.
 * @returns {Array<String|Number>}
 */
function getSelectedRowKeys(grid) {
    if (typeof grid?.getSelectedRows !== "function") return [];

    const selectedRows = grid.getSelectedRows();
    if (!Array.isArray(selectedRows)) return [];

    return selectedRows
        .map(row => row?.getIndex?.() ?? row?.getData?.()?._id)
        .filter(rowKey => rowKey !== null && rowKey !== undefined);
}

/**
 * Scroll a Tabulator row into the visible frame.
 *
 * @param {Object} grid Tabulator grid-like object.
 * @param {String|Number} rowKey row key/index.
 * @param {Function} afterScroll callback to run after the scroll settles.
 * @returns {void}
 */
function scrollRowIntoFrame(grid, rowKey, afterScroll = null) {
    if (rowKey === null || rowKey === undefined || typeof grid?.scrollToRow !== "function") {
        if (typeof afterScroll === "function") afterScroll();
        return;
    }

    try {
        const scrollResult = grid.scrollToRow(rowKey, "center", true);
        if (scrollResult && typeof scrollResult.then === "function") {
            scrollResult
                .then(() => scheduleAfterLayout(() => {
                    if (typeof afterScroll === "function") afterScroll();
                }, 0))
                .catch(err => {
                    console.log(`Could not scroll selected row "${rowKey}" into frame: ${err?.message ?? err ?? "Unknown error."}`);
                    if (typeof afterScroll === "function") afterScroll();
                });
            return;
        }

        scheduleAfterLayout(() => {
            if (typeof afterScroll === "function") afterScroll();
        }, 0);
    } catch (err) {
        console.log(`Could not scroll selected row "${rowKey}" into frame: ${err?.message ?? "Unknown error."}`);
        if (typeof afterScroll === "function") afterScroll();
    }
}

/**
 * Re-apply row/cell style operations after a Tabulator redraw and scroll.
 *
 * @param {Object[]} operationBuffer operation log.
 * @param {String} tableId table id to style.
 * @param {Object} registry grid registry.
 * @returns {void}
 */
function reapplyTableStyles(operationBuffer, tableId, registry) {
    if (!Array.isArray(operationBuffer)) return;
    if (operationBuffer.length === 0) return;

    const apply = () => {
        try {
            unwrapSync(opApplication.applyStyles(operationBuffer, tableId, registry));
        } catch (err) {
            console.log(`Could not reapply table styles for "${tableId}": ${err?.message ?? "Unknown error."}`);
        }
    };

    apply();
    scheduleAfterPaint(apply);
}

/**
 * Run a callback after Tabulator and the browser have had paint time.
 *
 * @param {Function} callback callback to run.
 * @returns {void}
 */
function scheduleAfterPaint(callback) {
    if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
        window.requestAnimationFrame(() => window.requestAnimationFrame(callback));
        return;
    }

    setTimeout(callback, 0);
}
