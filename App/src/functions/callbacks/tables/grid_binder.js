import * as typeUtilities from "../../utilities/type_utilities.js";
import { unwrapSync } from "../../utils.js";


/**
 * Function used as a binder of the Tabulator's grid behavior. 
 * The idea of the function is the following:
 * 1. From profiles, binidings and registry add functionality to the tables.
 * 2. 
 * 3. Optional (report errors with onError function).
 * 
 * @param {object} param0 object that contains all the required parameters for the binding.
 * @param {object} param0.profiles function that contains the profiles of the tables (behaviors) as a function of the role, you get a couple generators. 
 * profiles is basically the (tableBehaviors or gridBehaviors), contains the possible roles of the tables and a callback that generates the configurations of those tables based on passed
 * arguments. 
 * @param {Array[object]} param0.bindings array that contains the bindings for the table. 
 * let behaviorsModTable = {
   enabled: true,
   profiles: tableBehaviorProfiles,
   bindings: [
     { role: "targetTable", ctx: { tableId: 'ModTable' , all rest arguments...} }
   ]
 }
 * binding should contain the profiles (factory of callbacks based on the role), and bindings should have the role and the arguments for the callback.
 * @param {object} param0.registry registry is an object that contains functions with access to 'grids' variable. (Map with tableId as the key and it's grid as a value)
 * @param {object} param0.env possible arguments passed from the caller function. Must be a plain object {tableId, tableData, ..}, or {"tableId": "pepito"...}
 * @param {string} param0.context context used for the error messages.
 * @param {function | *} param0.onError (optional) can be a callbacks used as a logger, to log errors that are triggered inside Tabulator grid callbacks.
 * These parameter will allow to pass arguments from the function caller but at the same time, making the ctx be more important.
 * 
 * 
 * NOTA: Important to take into account -> ⚠️ Gotcha: grid.on(...) will stack listeners if you bind twice. Loader should delete previous grid and create a new instance, or multiple callbacks
 * will run at a time.
 * 
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response of the binding process. no 'data' is returned. 
 */
export async function bindGridBehaviors({
    profiles,
    bindings,
    registry,
    env = {},
    context = "",
    onError, // optional: (payload) => void
}) {
    // helper to return the standard response in case something does not go well.
    const fail = (msg) => ({
        ok: false,
        error: { message: `Error in [bindGridBehaviors]: ${msg ?? "Unknown error"}` },
    });

    // report function (will be used when the logger is created).
    const report = (payload) => {
        if (typeof onError === "function") onError(payload);
        else console.error(payload?.message?? "Error reported somewhere inside [bindGridBehaviors]");
    };

    // type validations 
    if (!typeUtilities.isObject(profiles)) return fail("profiles must be an object");
    if (!Array.isArray(bindings)) return fail("bindings must be an array");
    if (typeof registry?.getGrid !== "function") return fail("registry must provide getGrid()");
    
    // guard env (arguments that can be passed from the caller function)
    env = typeUtilities.isObject(env) ? env : {};
    // guard baseCtx as a function of the context arg.
    const baseCtx = typeof context === "string" ? context : "";

    // iterate over the bindings
    for (const b of bindings) {

        // get the role and the ctx from the binding.
        const role = b?.role;
        const ctx = typeUtilities.isObject(b?.ctx) ? b.ctx : {};

        // check the role
        if (!role || typeof role !== "string") return fail("Each binding must have a role");

        const factory = profiles[role];
        if (typeof factory !== "function") return fail(`No grid profile found for role "${role}"`);

        // Merge env + binding ctx (binding arguments 'ctx' will win, it is the one defined in the renderer)
        const enrichedCtx = { ...env, ...ctx };

        // build cfg based on the profiles and on the enriched arguments (enriched ctx).
        let cfg;
        try {
            // build the configuration.
            cfg = factory(enrichedCtx);
        } catch (err) {
            return fail(`Grid profile factory failed for role "${role}": ${err?.message ?? "unknown error"}`);
        }

        // validate the cfg.
        if (!cfg?.id || !cfg?.events) return fail(`Grid profile "${role}" must return { id, events }`);

        // get the corresponding grid for the tableId.
        let grid;
        try {
            grid = unwrapSync(registry.getGrid(cfg.id));
        } catch (err) {
            return {
                ok: false,
                error: {
                    message: `"${cfg.id}": ${err?.message ?? "unknown error"}`
                }
            };
        };

        // guard the context label ().
        const ctxLabel = baseCtx ? `${baseCtx}:${role}` : role;

        // validate cfg.events
        if (!typeUtilities.isObject(cfg.events)) return fail(`Grid profile "${role}" must return { id, events } with events as an object`);

        // iterate over the events 
        for (const [eventName, handlers] of Object.entries(cfg.events)) {
            // check if handlers is an array of callbacks.
            if (!Array.isArray(handlers)) return fail(`handlers for "${eventName}" must be an array.`);

            // precompile pipeline: validate once, store minimal runtime info
            const pipeline = [];

            // iterate over the handlers
            for (const h of handlers) {
                // get the key and the callback.
                const key = typeof h?.key === "string" && h.key.trim() ? h.key.trim() : "unknown";
                const callback = h?.callback;
                const when = typeof h?.when === "string" ? h.when.trim() : "normal";
            
                // spec: prefer ctxSpec, but allow argsSpec as legacy alias
                const ctxSpec = h?.ctxSpec ?? h?.argsSpec;

                // check callback, when and ctxSpec 
                if (typeof callback !== "function") return fail(`[${ctxLabel}:${key}] callback must be a function`);
                if (when !== "normal" && when !== "ctrl") {
                    return fail(`[${ctxLabel}:${key}] when must be "normal" or "ctrl" (got "${when}")`);
                }
                if (ctxSpec !== undefined && !Array.isArray(ctxSpec)) {
                    return fail(`[${ctxLabel}:${key}] ctxSpec must be an array (or omitted)`);
                }

                // bind-time ctx validation (fast at runtime)
                if (Array.isArray(ctxSpec)) {
                    try{
                        // type check the arguments.
                        unwrapSync(typeUtilities.checkCtxSpec(enrichedCtx, ctxSpec, `${ctxLabel}:${key}`));
                    }catch(err){
                        return {
                            ok: false, 
                            error: {
                                message: `Error caught in [bindGridBehaviors]: [${ctxLabel}:${key}] ${err?.message?? "Error in the checkCtxSpec"}`
                            }
                        };
                    };
                };
                // push the object into the pipeline.
                pipeline.push({ key, when, callback });
            }

            // single runtime listener.
            grid.on(eventName, (...eventArgs) => {
                const e = eventArgs[0];
                const ctrlKey = !!(e && typeof e === "object" && "ctrlKey" in e && e.ctrlKey);

                //pipeline is composed of [step, step, step]
                //step is composed of {key, when, callback} (already validated in the previous step).
                //iterate over the pipeline objects.
                for (const step of pipeline) {
                    // check the step and run it or not as a function of the when.
                    if (step.when === "ctrl" && !ctrlKey) continue;
                    if (step.when === "normal" && ctrlKey) continue;

                try {
                    const res = step.callback(eventArgs, enrichedCtx);

                    // Async callback support: report rejected promise
                    if (res && typeof res.then === "function") {
                        res.catch((err) => {
                            report({
                            message: `Error in [bindGridBehaviors]: [${ctxLabel}:${step.key}] ${err?.message ?? "callback rejected"}`,
                            err,
                            role,
                            eventName,
                            gridId: cfg.id,
                            });
                        });
                        continue;
                    }

                    // Capture your standard return format
                    if (res && typeof res === "object" && "ok" in res && res.ok === false) {
                        report({
                            message: `Error in [bindGridBehaviors]: [${ctxLabel}:${step.key}] ${res.error?.message ?? "callback returned ok:false"}`,
                            err: res.error,
                            role,
                            eventName,
                            gridId: cfg.id,
                        });
                    }
                } catch (err) {
                    report({
                        message: `Error in [bindGridBehaviors]: [${ctxLabel}:${step.key}] ${err?.message ?? "callback threw"}`,
                        err,
                        role,
                        eventName,
                        gridId: cfg.id,
                    });
                }
                }
            });
        }
    }

    return { ok: true };
}