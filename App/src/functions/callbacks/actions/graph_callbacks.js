/**
 *
 * Module with general callbacks for the graphs.
 *
 */


import { isObject, isString, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { unwrapSync } from "../../../functions/utils.js";

// possible themes that could be assigned to the graph.
const ALLOWED_GRAPH_THEMES = ["dark", "vintage", "macarons", "infographic", "shine", "roma", "westeros", "walden", "essos", "wonderland"];

// library is loaded as script in the HTML, we just load it like this.
const echarts = window.echarts;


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
 * Function to create a graph for a table and register it in the graph registry.
 * Function gets the container where the graph should be rendered and set it to the registry with the tableId as the key.
 *
 * @param {MouseEvent} e
 * @param {string} containerId
 * @param {string} tableId
 * @param {object} graphRegistry
 * @param {string|null} graphTheme
 * @param {object|null} graphEvents
 * @returns {{ok: boolean, error?: {message: string}}}
 */
export function createGraphForTable(e, containerId, tableId, graphRegistry, graphTheme = null, graphEvents = null) {
    // helper for the fail
    const functionName = `createGraphForTable`;

    // validate the args
    if (!isNonEmptyString(containerId)) return fail(functionName, "Invalid containerId.");
    if (!isNonEmptyString(tableId)) return fail(functionName, "Invalid tableId.");
    if (!isObject(graphRegistry)) return fail(functionName, "Invalid graphRegistry.");
    if (typeof graphRegistry.getGraph !== "function" || typeof graphRegistry.setGraph !== "function") {
        return fail(functionName, "Invalid graphRegistry: missing getGraph or setGraph methods.");
    };

    // trim strings for safety
    containerId = containerId.trim();
    tableId = tableId.trim();

    // get the container element
    const container = document.getElementById(containerId);
    if (!container || !(container instanceof HTMLElement)) {
        return fail(functionName, `Container element with id "${containerId}" not found or is not a valid HTMLElement.`);
    }

    if (!hasRenderableSize(container)) {
        return fail(functionName, `Container element with id "${containerId}" has no renderable size. Make sure it is visible and has width and height before creating the graph.`);
    }

    // guard the theme and events
    graphTheme = isString(graphTheme) && ALLOWED_GRAPH_THEMES.includes(graphTheme.trim()) ? graphTheme.trim() : null;
    graphEvents = isObject(graphEvents) ? graphEvents : null;

    // create the graph instance
    const graphInstance = echarts.init(container, graphTheme);

    // set the callbacks (these part is empty for now)
    if (graphEvents) {
    }

    // register the graph instance
    try{
        unwrapSync(graphRegistry.setGraph(tableId, graphInstance));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? "Unknown error."}`
            }
        };
    };

    return {ok: true};
};

/**
 * Check whether an element can be safely used with echarts.init().
 *
 * @param {HTMLElement} container graph container.
 * @returns {Boolean}
 */
function hasRenderableSize(container) {
    return Number(container?.clientWidth) > 0 && Number(container?.clientHeight) > 0;
}
