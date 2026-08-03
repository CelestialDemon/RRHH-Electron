import { unwrap } from "../utils.js";
import { isNonEmptyString, isObject, resolveElementSpecificOptions } from "./type_utilities.js";

/**
 * 
 * Module used to manage table lifecycle hooks (callback that runs at a named moment in a process).
 *
 * Sometimes we want to run custom callbacks before or after specific table
 * actions without hardcoding those side effects into the core callbacks.
 *
 * Example: in the dtBudgetManagement page, the summary panel should be
 * re-rendered after the search filter runs or after row/cell styles are applied.
 * To do that, table options can define hooks registered for those lifecycle
 * points.
 *
 * Core callbacks announce predefined lifecycle points by calling runTableHooks().
 * Hooks whose `when` value matches that lifecycle point are executed.
 *
 * Each hook receives a runtime payload with current table state, and can also
 * receive extra configured arguments from the hook definition.
 *
 * If no hooks are registered for a lifecycle point, runTableHooks() simply
 * returns ok:true and the original callback flow continues.
 *
 * The `when` property identifies the lifecycle point where the hook should run,
 * for example: "afterSearchFilter" or "afterStyleApplication".
 * 
 */

/**
 * @typedef {Object} TableLifecycleHook
 * @property {String|String[]} when lifecycle point or list of lifecycle points.
 * @property {Function} callback function invoked as callback(payload, ...args). It must return {ok:true} or {ok:false,error:{message:string}}.
 * @property {Array} [args] stable extra arguments passed after the runtime payload.
 * 
 * The hook configuration is going to be like this:
 * 
 * {
 *  when: ["afterSearchFilter", "afterStyleApplication"], // or a single string "afterSearchFilter"
 *  callback: fn, // function that is going to be executed when the lifecycle point is announced, it receives the payload and the args as parameters. callback(payload, ...args)
 *  args: [] // extra arguments that are going to be passed to the callback after the payload, they are stable and defined in the options, not runtime data.
 * }
 * 
 */

/**
 * @typedef {Object} TableHookPayload
 * 
 * @property {String} tableId table id whose hook is running.
 * @property {String} when lifecycle point currently being executed.
 * @property {Object} [tablesStates] page table state object, when available.
 * @property {Object} [tableData] tableData base/view configuration, when available.
 * @property {Object} [registry] page grid registry, when available.
 * @property {Object} [options] shared render/behavior options, when available.
 */

/**
 * Runs table-specific lifecycle hooks from the shared options object.
 *
 * Expected shape:
 * {
 *   [tableId]: {
 *     hooks: [
 *       {
 *         when: ["afterSearchFilter", "afterStyleApplication"],
 *         callback: fn,
 *         args: []
 *       }
 *     ]
 *   }
 * }
 *
 * This helper is intentionally generic: it does not know about search, styles,
 * rendering, or any page-specific behavior. Callers announce a lifecycle point
 * with `when`; table options decide which hooks should run for that point.
 *
 * The hook callback receives the runtime payload first, then the configured args:
 * callback(payload, ...args). Hooks must return the app standard {ok, error}
 * shape because this runner unwraps hook results.
 *
 * @param {Object} options general options parameter that contains all the table-specific options objects.
 * @param {String} tableId table whose hooks should be resolved.
 * @param {String} when lifecycle point to run.
 * @param {TableHookPayload|Object} payload runtime data passed to each hook callback.
 * 
 * @returns {Promise<{ok: true, data?: any} | {ok: false, error: {message: string}}>}
 */
export async function runTableHooks(options, tableId, when, payload = {}) {
    // helper for the fail process
    const fail = (msg) => ({ok: false, error: {message: `Error in [runTableHooks]: ${msg ?? "Unknown error"}`}});

    // hooks are always scoped by table id and lifecycle point. If either is
    // missing, the caller is probably invoking the hook runner from the wrong
    // place in the table flow.
    if (!isNonEmptyString(tableId)) return fail("tableId must be a non-empty string.");
    if (!isNonEmptyString(when)) return fail("when must be a non-empty string.");

    // trim for safety
    tableId = tableId.trim();
    when = when.trim();

    // support both full page options ({ tableId: { hooks: [...] } }) and a direct
    // table-options object ({ hooks: [...] }) through the existing resolver.
    const tableOptions = resolveElementSpecificOptions(options, tableId);
    const hooks = Array.isArray(tableOptions?.hooks) ? tableOptions.hooks : [];
    if (hooks.length === 0) return {ok: true};

    // the runtime payload is normalized once and enriched with the hook point so
    // hook callbacks can be generic and still know why they were called.
    const hookPayload = {
        ...(isObject(payload) ? payload : {}),
        tableId,
        when
    };

    let lastHookData;

    // iterate over the hook.
    for (const hook of hooks) {
        // ignore malformed hook entries quietly; only fail when a hook actually
        // targets this lifecycle point but cannot run.
        if (!isObject(hook)) continue;

        // hook.when can be a single string or a list of lifecycle points.
        const whenList = Array.isArray(hook.when) ? hook.when : [hook.when];
        // filter the whenList to keep only the non-empty strings and that match with the when parameter we passed to the function.
        const shouldRun = whenList
            .filter(isNonEmptyString)
            .map(item => item.trim())
            .includes(when);

        // if the hook shouldn't run, we can just return and thats it.
        if (!shouldRun) continue;

        // check if the hook has a valid callback (function) otherwise just fail.
        if (typeof hook.callback !== "function") {
            return fail(`hook for "${when}" on table "${tableId}" must provide a callback function.`);
        }

        // guard the array called args.
        const args = Array.isArray(hook.args) ? hook.args : [];

        try {
            // convention: callback(payload, ...args). The payload carries fresh
            // runtime state; args carry stable configuration from options.
            // Promise.resolve lets unwrap handle both synchronous hook returns
            // and async hook promises through the same {ok, error} contract.
            const hookData = await unwrap(Promise.resolve(hook.callback(hookPayload, ...args)));
            if (hookData !== undefined) {
                lastHookData = hookData;
                hookPayload.data = hookData;
                hookPayload.result = hookData;
            }
        } catch (err) {
            return{
                ok: false,
                error: {
                    message: `Error caught in [runTableHooks] for hook "${when}" on table "${tableId}": ${err?.message ?? "Unknown error"}`,
                }
            };
        };
    };

    if (lastHookData !== undefined) return {ok: true, data: lastHookData};
    return {ok: true};
}
