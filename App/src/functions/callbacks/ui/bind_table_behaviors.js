// module to bind the table behaviours to the tables


import { applyFunctionalities, unwrap} from "../../utils.js";


//
// Purpose:

// Bind "behavior profiles" (factories) to tables AFTER the table HTML exists.
// This keeps loaders/renderers reusable (they don't know the page),
// while each page decides what behaviors apply (source vs target, ctrl vs normal, etc.).
//
// Expected "profiles" shape (factory per role):
// profiles = {
//   sourceTable: (ctx) => ({ id, events: {...} }),     profiles.sourceTable -> returns a function. If we pass the ctx arguments to the function, we get the object for applyFunctionalities.
//   targetTable: (ctx) => ({ id, events: {...} }),     profiles.targetTable -> returns a function. If we pass the ctx arguments to the function, we get the object for applyFunctionalities.
// }
//
//   const res = await bindTableBehaviors({
//     profiles,                                            // object that carries the role: {id: , ...required args for applyFunctionalities()}. 
//     bindings: [
//       { role: "sourceTable", ctx: { tableId: "ModTable", tablesStates, filterInstructions } },
//       { role: "targetTable", ctx: { tableId: "MainTable", tablesStates } },
//     ],
//     context: "VehicleLinkPage",          // optional
//   });
//   if (!res.ok) console.error(res.error);
/**
 * Function for behaviour working.
 * @param {object} param that containes the profiles and the bindings (explained in the upper docstrings).
 * @returns {object} {ok: , data:? , error: {message: }?}
 */
export async function bindTableBehaviors({profiles, bindings, context = ""}) {

  // check if profiles is an object
  if (!profiles || typeof profiles !== "object" || Array.isArray(profiles)) {
    return {
      ok: false,
      error: { message: `Error in [bindTableBehaviors]: "profiles" must be a plain object.` },
    };
  }

  // check if bindings is an array (must be an array of objects)
  if (!Array.isArray(bindings)) {
    return {
      ok: false,
      error: { message: `Error in [bindTableBehaviors]: "bindings" must be an array.` },
    };
  }

  // check base context
  const baseCtx = typeof context === "string" ? context : "";

  // loop the bindings to applyFunctionalities to individuals.
  for (const b of bindings) {
    // get the role (key for the profile)
    const role = b?.role;
    // get the object with the arguments to pass the profile and get the object for applyFunctionalities.
    const ctx = b?.ctx ?? {};

    // check the role
    if (typeof role !== "string" || role.trim().length === 0)  return { ok: false, error: { message:`Error in [bindTableBehaviors]: Each binding must have a non-empty string "role".` }};
    if (ctx == null || typeof ctx !== "object" || Array.isArray(ctx)) return {ok: false, error: { message: `Error in [bindTableBehaviors]: Each binding must have a plain object "ctx"` }};

    // get the function that will generate the object to use applyFunctionalities over.
    const factory = profiles[role];
    
    // check factory
    if (typeof factory !== "function") return { ok: false, error: { message: `Error in [bindTableBehaviors]: No profile factory found for role "${role}".` }};

    // get the config object to use applyFunctionalities over.
    let cfg;
    try{
      // factory is an arrow function that takes ctx and returns the object ready to be applied to a table DOM.
      cfg = factory(ctx);

    } catch (err) {
        return { ok: false, error: { message:`Error catched in [bindTableBehaviors]: ${err?.message?? 'factory threw.'}`}};
    };

    // guard cfg
    if (!cfg || typeof cfg !== "object" || Array.isArray(cfg)) return {ok: false, error: {message: `Error in [bindTableBehaviors]: "cfg" must be an object to be valid for applyFunctionalities().`}}

    // get the context label
    const ctxLabel = baseCtx ? `${baseCtx}:${role}` : role;

    // apply the functionalities over the generated object from the factory
    try {
      await unwrap(applyFunctionalities(cfg, ctxLabel));
    } catch (err) {
        return {ok: false, error: {message: `Error in catched in [bindTableBehaviors]: ${err?.message?? "applyFunctionalities threw."}` }};
      }
  }
  return { ok: true };
}