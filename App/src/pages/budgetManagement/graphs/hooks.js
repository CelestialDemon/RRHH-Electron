/*
 *
 * Module that contains the hooks that will be used for the graph rendering basically.
 *
 */

import { createGraphForTable } from "../../../functions/callbacks/actions/graph_callbacks.js";
import { unwrapSync } from "../../../functions/utils.js";
import { isNonEmptyString, isObject } from "../../../functions/utilities/type_utilities.js";
import {
    renderQtyAmountPriceGraphs,
    renderDtBudgetManagementBarGraph
} from "./callbacks.js";

const GRAPH_REFRESH_MAX_READY_ATTEMPTS = 60;
const GRAPH_REFRESH_READY_RETRY_MS = 50;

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

function getUnreadyGraphGridIds(registry, tableIds) {
    if (typeof registry?.getGridUnsafe !== "function") return [];
    return tableIds.filter(tableId => registry.getGridUnsafe(tableId)?.initialized !== true);
}

function scheduleGraphRefreshWhenGridsReady(refreshGraphs, registry, tableIds, attemptsLeft = GRAPH_REFRESH_MAX_READY_ATTEMPTS) {
    setTimeout(() => {
        const run = () => {
            const unreadyGridIds = getUnreadyGraphGridIds(registry, tableIds);
            if (unreadyGridIds.length === 0) {
                const result = refreshGraphs();
                if (!result?.ok) console.error(result?.error?.message ?? "Could not refresh budget management graphs.");
                return;
            }

            if (attemptsLeft <= 0) {
                console.warn(`Skipping budget management graph refresh because these grids were not ready: ${unreadyGridIds.join(", ")}.`);
                return;
            }

            scheduleGraphRefreshWhenGridsReady(refreshGraphs, registry, tableIds, attemptsLeft - 1);
        };

        if (typeof window !== "undefined" && typeof window.requestAnimationFrame === "function") {
            window.requestAnimationFrame(run);
            return;
        }

        run();
    }, GRAPH_REFRESH_READY_RETRY_MS);
}

/**
 * Function has to destroy and recreate the graphs with the corresponding theme.
 *
 * @param {Object} eventArgs arguments passed by the event emitter, these arguments are ignored in this function but they are necessary to be set as a lifecycle hook.
 * @param {String} dtBudgetQtyViewTableId id of the grid that feeds the quantity graph.
 * @param {String} dtBudgetQtyViewContainerId id of the container of the quantity graph.
 * @param {String} dtBudgetPriceViewTableId id of the grid that feeds the price graph.
 * @param {String} dtBudgetPriceContainerId id of the container of the price graph.
 * @param {String} dtBudgetManagementTableId id of the grid that feeds the management graph.
 * @param {String} dtBudgetManagementContainerId id of the container of the management graph.
 * @param {String} dtBudgetAmountGraphId id of the graph that shows the amount data.
 * @param {String} dtBudgetAmountContainerId id of the container of the amount graph.
 * @param {Object} graphRegistry object that has access to the functions to get the echart graph instances.
 * @param {Object} registry object that has access to the functions to get the tabulator grid instances.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function destroyAndRecreateGraphs(
    eventArgs,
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
) {
    const functionName = "destroyAndRecreateGraphs";

    if (!isNonEmptyString(dtBudgetQtyViewTableId)) return fail(functionName, "Invalid dtBudgetQtyViewTableId.");
    if (!isNonEmptyString(dtBudgetQtyViewContainerId)) return fail(functionName, "Invalid dtBudgetQtyViewContainerId.");
    if (!isNonEmptyString(dtBudgetPriceViewTableId)) return fail(functionName, "Invalid dtBudgetPriceViewTableId.");
    if (!isNonEmptyString(dtBudgetPriceContainerId)) return fail(functionName, "Invalid dtBudgetPriceContainerId.");
    if (!isNonEmptyString(dtBudgetManagementTableId)) return fail(functionName, "Invalid dtBudgetManagementTableId.");
    if (!isNonEmptyString(dtBudgetManagementContainerId)) return fail(functionName, "Invalid dtBudgetManagementContainerId.");
    if (!isNonEmptyString(dtBudgetAmountGraphId)) return fail(functionName, "Invalid dtBudgetAmountGraphId.");
    if (!isNonEmptyString(dtBudgetAmountContainerId)) return fail(functionName, "Invalid dtBudgetAmountContainerId.");

    if (!isObject(graphRegistry)) return fail(functionName, "Invalid graphRegistry.");
    if (typeof graphRegistry.getGraph !== "function"
        || typeof graphRegistry.setGraph !== "function"
        || typeof graphRegistry.destroyAllGraphs !== "function") {
        return fail(functionName, "Invalid graphRegistry: missing getGraph, setGraph, or destroyAllGraphs methods.");
    }

    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "Invalid registry: missing getGrid method.");
    }

    dtBudgetQtyViewTableId = dtBudgetQtyViewTableId.trim();
    dtBudgetQtyViewContainerId = dtBudgetQtyViewContainerId.trim();
    dtBudgetPriceViewTableId = dtBudgetPriceViewTableId.trim();
    dtBudgetPriceContainerId = dtBudgetPriceContainerId.trim();
    dtBudgetManagementTableId = dtBudgetManagementTableId.trim();
    dtBudgetManagementContainerId = dtBudgetManagementContainerId.trim();
    dtBudgetAmountGraphId = dtBudgetAmountGraphId.trim();
    dtBudgetAmountContainerId = dtBudgetAmountContainerId.trim();

    const theme = typeof document === "undefined" ? null : document.documentElement?.dataset?.theme;
    const graphTheme = theme === "dark" ? "dark" : null;

    try {
        unwrapSync(graphRegistry.destroyAllGraphs());
    } catch (err) {
        return fail(functionName, `Could not destroy all graphs. Error: ${err?.message ?? "Unknown error."}`);
    }

    try {
        unwrapSync(createGraphForTable(null, dtBudgetQtyViewContainerId, dtBudgetQtyViewTableId, graphRegistry, graphTheme));
        unwrapSync(createGraphForTable(null, dtBudgetPriceContainerId, dtBudgetPriceViewTableId, graphRegistry, graphTheme));
        unwrapSync(createGraphForTable(null, dtBudgetManagementContainerId, dtBudgetManagementTableId, graphRegistry, graphTheme));
        unwrapSync(createGraphForTable(null, dtBudgetAmountContainerId, dtBudgetAmountGraphId, graphRegistry, graphTheme));
    } catch (err) {
        return fail(functionName, `Could not create graphs. Error: ${err?.message ?? "Unknown error."}`);
    }

    try {
        unwrapSync(renderQtyAmountPriceGraphs(
            dtBudgetQtyViewTableId,
            dtBudgetPriceViewTableId,
            dtBudgetManagementTableId,
            dtBudgetAmountGraphId,
            registry,
            graphRegistry
        ));
        unwrapSync(renderDtBudgetManagementBarGraph(dtBudgetManagementTableId, registry, graphRegistry));
    } catch (err) {
        return fail(functionName, `Could not render graphs. Error: ${err?.message ?? "Unknown error."}`);
    }

    return { ok: true };
}

/**
 * Function that will be set as a hook after table loading or graph container
 * changes to refresh the budget management graphs from the current grids.
 * 
 * @param {Object} eventArgs runtime payload passed by the lifecycle hook runner.
 * @param {String} dtBudgetQtyViewTableId id of the grid that feeds the quantity graph.
 * @param {String} dtBudgetPriceViewTableId id of the grid that feeds the price graph.
 * @param {String} dtBudgetPriceContainerId legacy container id argument kept for hook-args compatibility.
 * @param {String} dtBudgetManagementTableId id of the grid that feeds the management graph.
 * @param {String} dtBudgetAmountGraphId id of the graph that shows the amount data.
 * @param {Object} graphRegistry object that has access to the functions to get the echart graph instances.
 * @param {Object} registry object that has access to the functions to get the tabulator grid instances.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function recreateGraphsForBudgetManagementPage(
    eventArgs,
    dtBudgetQtyViewTableId,
    dtBudgetPriceViewTableId,
    dtBudgetPriceContainerId,
    dtBudgetManagementTableId,
    dtBudgetAmountGraphId,
    graphRegistry,
    registry
) {
    const functionName = "recreateGraphsForBudgetManagementPage";

    if (!isNonEmptyString(dtBudgetQtyViewTableId)) return fail(functionName, "Invalid dtBudgetQtyViewTableId.");
    if (!isNonEmptyString(dtBudgetPriceViewTableId)) return fail(functionName, "Invalid dtBudgetPriceViewTableId.");
    if (!isNonEmptyString(dtBudgetManagementTableId)) return fail(functionName, "Invalid dtBudgetManagementTableId.");
    if (!isNonEmptyString(dtBudgetAmountGraphId)) return fail(functionName, "Invalid dtBudgetAmountGraphId.");

    dtBudgetQtyViewTableId = dtBudgetQtyViewTableId.trim();
    dtBudgetPriceViewTableId = dtBudgetPriceViewTableId.trim();
    dtBudgetManagementTableId = dtBudgetManagementTableId.trim();
    dtBudgetAmountGraphId = dtBudgetAmountGraphId.trim();

    if (!isObject(graphRegistry) || typeof graphRegistry.getGraph !== "function") {
        return fail(functionName, "Invalid graphRegistry: missing getGraph method.");
    }

    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "Invalid registry: missing getGrid method.");
    }

    const requiredGraphIds = [
        dtBudgetQtyViewTableId,
        dtBudgetPriceViewTableId,
        dtBudgetManagementTableId,
        dtBudgetAmountGraphId
    ];

    if (typeof graphRegistry.getGraphUnsafe === "function"
        && requiredGraphIds.some(graphId => !graphRegistry.getGraphUnsafe(graphId))) {
        return { ok: true };
    }

    const requiredGridIds = [
        dtBudgetQtyViewTableId,
        dtBudgetPriceViewTableId,
        dtBudgetManagementTableId
    ];

    if (getUnreadyGraphGridIds(registry, requiredGridIds).length > 0) {
        scheduleGraphRefreshWhenGridsReady(
            () => recreateGraphsForBudgetManagementPage(
                { ...(isObject(eventArgs) ? eventArgs : {}), deferred: true },
                dtBudgetQtyViewTableId,
                dtBudgetPriceViewTableId,
                dtBudgetPriceContainerId,
                dtBudgetManagementTableId,
                dtBudgetAmountGraphId,
                graphRegistry,
                registry
            ),
            registry,
            requiredGridIds
        );

        return { ok: true };
    }

    try {
        unwrapSync(renderQtyAmountPriceGraphs(
            dtBudgetQtyViewTableId,
            dtBudgetPriceViewTableId,
            dtBudgetManagementTableId,
            dtBudgetAmountGraphId,
            registry,
            graphRegistry
        ));
        unwrapSync(renderDtBudgetManagementBarGraph(dtBudgetManagementTableId, registry, graphRegistry));
    } catch (err) {
        return fail(functionName, `Could not recreate graphs. Error: ${err?.message ?? "Unknown error."}`);
    }

    return { ok: true };
}
