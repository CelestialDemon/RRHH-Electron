import { unwrap } from "../utils.js";
import { onCrtlZ, onCrtlY, onClickRefreshAllTables } from "../callbacks/actions/history_callbacks.js";
import { isNonEmptyString, isObject, isString } from "../utilities/type_utilities.js";
import { onClickCommitAllOps } from "../callbacks/actions/commit_callbacks.js";


/**
 * 
 * Function to bind the Crtl+Z and Ctrl+Y via keydown callbacks that check the ctrl+key and call
 * onCrtlZ or onCtrlY.
 * 
 * Handler also checks if the element selected is an input or contenteditable, in that case, it just blurs the element and block the default browser behavior.
 * 
 * @param {Object} tableData object that contains all the information of the tables 'bases' and 'views'. 
 * @param {Object} tablesStates object that contains the current state of the table rendered in the UI. "op" array should be inside this object. 
 * @param {Object} registry object that contains the functions with access to the 'grids' variable local per page.
 * @param {Array<object>} syncElementInstructions array that contains the information of the elements that we want to sync after the undo - redo operations.
 * parameter to sync elements from the DOM based on the operations. 
 * It should be an object with the following structure: 
 * [
 * {
 *   type: 'searchFilter',
 *   tableId, 
 *   inputId?,
 *   dropDownMenuId?,
 *   whatever the field we are using depending on the element
 * }
 * , {...}, {...}, ...]
 * @param {object} behaviors object that contains the behaviors of all the tables of the page (created per page).
 * @param {object} cssClasses object that contains the classes of specific elements (tables, menus, dropdown selectors, etc...).
 * @param {object} options Object that contains optional parameters for the reRendering process, both the general and table-specific.
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} standard response for async function.
 */
export async function bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}) {

    // helper for the fail return
    const fail = (msg) => {
        return {
            ok: false,
            error: {
                message: `Error in [bindHistoryShortcuts]: ${msg?? 'Error in the binder of the history'}.`
            }
        };
    };

    // check tableData
    if (!tableData || typeof tableData !== "object") return fail("invalid tableData (expected an object).");
    if (!isObject(tableData.views)) return fail("tableData.views must be an object.");
    if (!isObject(tableData.bases)) return fail("tableData.bases must be an object.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array of operations.");

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");

     // check behaviors
     if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // check registry
    if (!registry || typeof registry.getGrid !== "function") return fail("invalid registry (expected an object with a getGrid function).");
    
    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions)? syncElementInstructions : [];
    
    // guard options 
    options = isObject(options)? options : {};
    
    // guard cssClasses
    cssClasses = isObject(cssClasses)? cssClasses : {};

    // prevent duplicate global shortcut handlers if binder is called multiple times.
    const bindAttr = "data-bound-history-shortcuts";
    if (window.document?.body?.getAttribute?.(bindAttr) === "true") {
        return { ok: true };
    }

    // handler 
    const handler = async (e) => {
        // check if crtl is being pressed
        const ctrlOrCmd = e.ctrlKey || e.metaKey;
        // if crtl not being pressed, just return.
        if (!ctrlOrCmd) return;

        // get the key that is being pressed.
        const key = (e.key || "").toLowerCase();
        // get it is undo or redo depending on the letter.
        const isUndo = key === "z" && !e.shiftKey;
        const isRedo = key === "y" || (key === "z" && e.shiftKey); // supports Ctrl/Cmd+Shift+Z
        // if it is neither of them, just return.
        if (!isUndo && !isRedo) return;

        // always stop the browser default undo/redo (otherwise, inputs will have normal behavior that we don't want)
        e.preventDefault();

        console.log(`controller triggered`); 

        // if an input is focused (search bar for example), we want to blur it before doing the undo/redo.
        // every log in these filters, is logged as an operation, so if we don't blur, the crtl+Z would be actually logging a new operation (non-sense). 
        // get the element
        const t = e.target;
        // check if it is an input or contenteditable
        const tag = (t?.tagName || "").toLowerCase();
        // check if it is editable (input, textarea or select). 
        const isEditable =
            t?.isContentEditable || tag === "input" || tag === "textarea" || tag === "select";

        if (isEditable) {
            // blur so user sees "I exited editing mode"
            try { t.blur(); } catch {}

            // optional: clear selection highlight
            try { window.getSelection?.()?.removeAllRanges?.(); } catch {}

            // Important: let blur/focus change settle before you rerender/sync
            await new Promise(requestAnimationFrame);

            // just unselect the content would be the ctrlZ action. 
            return {ok: true}
        }

        // Now run your history logic (this will re-render + sync inputs to last filter)
        if (isUndo) {
            // make the crtl+Z callback
            await unwrap(onCrtlZ(e, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
        } else {
            // make the ctrl+Y callback
            await unwrap(onCrtlY(e, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
        }
    };
    try{
        // add the event listener to the window over the keydown.
        window.addEventListener("keydown", handler, { capture: true });

        // mark as bound only after listener registration succeeds.
        window.document?.body?.setAttribute?.(bindAttr, "true");

        // cleanup (nice in Electron even if page reloads)
        window.addEventListener("beforeunload", () => {
            window.removeEventListener("keydown", handler, { capture: true });
            window.document?.body?.removeAttribute?.(bindAttr);
        }, { once: true });
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [bindHistoryShortcuts]: ${err?.message?? "when trying to bind history shortcuts."}`
            }
        };
    }
    return {ok: true };
}; 



/**
 * Function to bind the button for the refresh.
 * 
 * @param {String} elementId id of the element (container, button, whatever...) that will trigger the refresh when clicked.
 * @param {Object} tableData object that contains all the information of the tables 'bases' and 'views'. 
 * @param {Object} tablesStates object that contains the current state of the table rendered in the UI. "op" array should be inside this object. 
 * @param {Object} registry object that contains the functions with access to the 'grids' variable local per page.
 * @param {Array<object>} syncElementInstructions array that contains the information of the elements that we want to sync after the undo - redo operations.
 * parameter to sync elements from the DOM based on the operations. 
 * It should be an object with the following structure: 
 * [
 * {
 *   type: 'searchFilter',
 *   tableId, 
 *   inputId?,
 *   dropDownMenuId?,
 *   whatever the field we are using depending on the element
 * }
 * , {...}, {...}, ...]
 * @param {object} behaviors object that contains the behaviors of all the tables of the page (created per page).
 * @param {object} cssClasses object that contains the classes of specific elements (tables, menus, dropdown selectors, etc...).
 * @param {object} options object that contains optional parameters for the reRendering process, both the general and table-specific.
 * 
 * @param {String[] | Set<string>} tableIds array or Set of tableIds that we want to refresh. If it is empty, we refresh all the tables that are in the tablesStates.op with load operations. This is used for example for the refresh button, since we want to refresh only the tables that are in the current view, so we pass the tableIds of those tables and we skip the rest.
 * 
 * allTableOptions example: {
 * tableId1: optionsTableId1
 * }
 * 
 * @returns {Promise<{{ok: true} || {ok: false, error: {message: string}}}>} standard response for async function. */
export function bindRefreshAction(elementId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, tableIds = []){
    // helper for the fail return 
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindRefreshAction]: ${msg?? 'Error in the binder of the refresh action'}.`}});

    // check the buttonElementId
    if (!isNonEmptyString(elementId)) return fail("elementId must be a non-empty string.");
    // trim for safety 
    elementId = elementId.trim();

    // check button element
    const button = document.getElementById(elementId);
    if (!button) return fail(`No element found with id ${elementId}.`);

    // check for the tableData
    // check tableData
    if (!tableData || typeof tableData !== "object") return fail("invalid tableData (expected an object).");
    if (!isObject(tableData.views)) return fail("tableData.views must be an object.");
    if (!isObject(tableData.bases)) return fail("tableData.bases must be an object.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array of operations.");

    // check tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");

    // check behaviors
    if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // check registry
    if (!registry || typeof registry.getGrid !== "function") return fail("invalid registry (expected an object with a getGrid function).");
    
    // guard tableIds — accepts an Array, Set, or single string; normalizes to Array or Set for the callback.
    if (tableIds instanceof Set) {
        // already a Set, leave as-is (the callback will normalize it)
    } else if (Array.isArray(tableIds)) {
        // filter and trim array elements
        tableIds = tableIds.filter(d => isString(d) && d.trim().length > 0).map(d => d.trim());
    } else if (isString(tableIds)) {
        // wrap single string in array
        tableIds = [tableIds.trim()];
    } else {
        // invalid type, default to empty array (refresh all)
        tableIds = [];
    }
    // guard syncElementInstructions
    syncElementInstructions = Array.isArray(syncElementInstructions)? syncElementInstructions : [];
    
    // guard allOptions 
    options = isObject(options)? options : {};
    
    // guard cssClasses
    cssClasses = isObject(cssClasses)? cssClasses : {};

    // attribute to bind to the element to prevent rebinding if the function is called multiple times.
    const bindAttr = `data-bound-refresh-action-${elementId}`;
    // check if it already has the binding of the element.
    if (button.getAttribute(bindAttr) === "true") {
        // attribute was already binded so it means that the callback is already binded to the element (we just return ok)
        return { ok: true };
    }
    // set the attribute to true to prevent rebinding if the function is called multiple times.
    button.setAttribute(bindAttr, "true");

    // bind the callback to the element on click. 
    button.addEventListener("click", async (e) => {
        try{
            // call the callback for the refreshing.
            await unwrap(onClickRefreshAllTables(e, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options, tableIds));
        }catch(err){
            // place where a logger could be implmented to log the error instead of just console.error.
            console.error(`Error caught in [bindRefreshAction] click event listener: ${err?.message?? "Error when clicking the refresh action."}`);
        }
    });


    return {ok: true};
};


/**
 * Function to bind the button for committing all the pending operations.
 * Function uses the onClickCommitAllOps callback.
 * 
 * @param {String} elementId 
 * @param {Object} tablesStates 
 * @param {Object} tableData 
 * @param {Object} tablesInformation 
 * @returns 
 */
export function bindCommitAllPendingOps(elementId, tablesStates, tableData, tablesInformation){
    // helper for the fail return 
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindCommitAllPendingOps]: ${msg?? 'Error in the binder of the commit pending operations action'}.`}});

    // check the buttonElementId
    if (!isNonEmptyString(elementId)) return fail("elementId must be a non-empty string.");
    // trim for safety 
    elementId = elementId.trim();
    
    // get the DOM element
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) return fail(`No element found with id ${elementId}.`);

    // check the variables needed for the callback
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!isObject(tableData)) return fail("tableData must be an object.");

    // check variables inside the function
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must contain a 'tables' key with the tables metadata.");
    if (!isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain 'bases' and 'views' keys with the corresponding metadata.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array of operations.");

    // attribute to bind to the element to prevent rebinding 
    const bindAttr = `data-bound-commit-pending-ops-${elementId}`;
    // check if it already has the binding of the element.
    if (element.getAttribute(bindAttr) === "true") {
        // attribute was already binded so it means that the callback is already binded to the element (we just return ok)
        return { ok: true };
    }

    // bind the callback to the element on click.
    element.addEventListener("click", async (e) => {
        try{
            await unwrap(onClickCommitAllOps(e, tablesStates, tablesInformation, tableData));
        }catch(err){
            // this would be the place where a logger could be implemented to log the error instead of just console.error.
            console.error(`Error caught in [bindCommitPendingOps] click event listener: ${err?.message?? "Error when clicking the commit pending operations action."}`);
        }
    });

    // set the attribute to true to prevent rebinding if the function is called multiple times.
    element.setAttribute(bindAttr, "true");

    // return the default response
    return {ok: true}
}