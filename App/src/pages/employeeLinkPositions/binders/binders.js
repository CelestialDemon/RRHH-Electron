import { linkEmployeeToPosition, unlinkEmployeeToPosition } from "../callbacks/callbacks.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { isNonEmptyString, isObject } from "../../../functions/utilities/type_utilities.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";

// helper for the fail
const fail = (functionName, msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});
const failCatch = (functionName, msg) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${msg ?? "Unknown error."}`}});

/**
 * Validate the common inputs needed by employee-position DOM binders.
 *
 * @param {String} functionName Binder name used in error messages.
 * @param {String} elementId DOM id of the element that receives the click handler.
 * @param {String[]} tableNames Table ids required by the callback being bound.
 * @param {Object} tablesStates Shared table state object.
 * @param {Object} registry Grid registry used by the callback.
 * @returns {{ok: true} | {ok: false, error: {message: String}}} Standard validation result.
 */
function validateCommonBindingArgs(functionName, elementId, tableNames, tablesStates, registry) {
    if (!isNonEmptyString(elementId)) return fail(functionName, "elementId must be a non-empty string.");
    if (!Array.isArray(tableNames) || tableNames.length === 0) return fail(functionName, "tableNames must be a non-empty array.");

    for (const tableName of tableNames) {
        if (!isNonEmptyString(tableName)) return fail(functionName, "Every table name must be a non-empty string.");
    }

    if (!isObject(tablesStates)) return fail(functionName, "tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail(functionName, "tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail(functionName, "tablesStates must have a getOpCounter function.");

    for (const tableName of tableNames) {
        const normalizedTableName = tableName.trim();
        if (!(normalizedTableName in tablesStates)) {
            return fail(functionName, `tablesStates must contain table "${normalizedTableName}".`);
        }
    }

    if (!isObject(registry)) return fail(functionName, "registry must be an object.");
    if (!(registry.getGrid instanceof Function) || !(registry.getGridUnsafe instanceof Function)) {
        return fail(functionName, "registry must have getGrid and getGridUnsafe functions.");
    }

    if (typeof document === "undefined" || typeof document.getElementById !== "function") {
        return fail(functionName, "document.getElementById is not available.");
    }

    return {ok: true};
}


/**
 * Re-render the employee positions base table and every view derived from it after a
 * link or unlink callback has changed the in-memory employee positions state.
 *
 * @param {String} employeePositionsTableName Employee positions base-table id.
 * @param {Object} tablesStates Shared table state containing the mutated employee positions table.
 * @param {Object} tableData Base/view rendering configuration from the employee positions renderer.
 * @param {Object} registry Grid registry used by the render pipeline.
 * @param {Object} options Shared and table-specific render options.
 * @returns {void}
 * @throws {Error} Throws when render context is invalid or re-rendering fails.
 */
function refreshEmployeePositionViews(employeePositionsTableName, tablesStates, tableData, registry, options = {}) {
    if (!isObject(tableData)) throw new Error("tableData must be an object to refresh employee positions views.");

    unwrapSync(reRenderTable(
        tablesStates[employeePositionsTableName],
        employeePositionsTableName,
        tablesStates,
        tableData,
        registry,
        isObject(options) ? options : {}
    ));
}


/**
 * Bind the employee-position link callback to a DOM element.
 *
 * Workflow: validate the DOM/table/registry context, attach one asynchronous
 * click listener, run and unwrap the employee-position callback, then re-render
 * the hidden employee-position base and its visible derived views when rows were added.
 * 
 * @param {String} elementId 
 * @param {String} employeesTableName
 * @param {String} positionsTableName
 * @param {String} employeePositionsTableName
 * @param {Object} tablesStates 
 * @param {Object} registry 
 * @param {Object} tableData Base/view rendering configuration.
 * @param {Object} options Shared and table-specific render options.
 */
export function bindLinkEmployeeToPosition(
    elementId,
    employeesTableName,
    positionsTableName,
    employeePositionsTableName,
    tablesStates,
    registry,
    tableData,
    options = {}
) {
    // define the name of the function
    const functionName = "bindLinkEmployeeToPosition";

    // validate the variables
    const validationResult = validateCommonBindingArgs(
        functionName,
        elementId,
        [
            employeesTableName,
            positionsTableName,
            employeePositionsTableName
        ],
        tablesStates,
        registry
    );
    if (!validationResult.ok) return validationResult;

    // trim strings for safety
    elementId = elementId.trim();
    employeesTableName = employeesTableName.trim();
    positionsTableName = positionsTableName.trim();
    employeePositionsTableName = employeePositionsTableName.trim();

    // get the element by its ID
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) {
        return fail(functionName, `Element with ID "${elementId}" not found.`);
    };

    // bind the link employee to position functionality to the element on the click
    try{
        element.addEventListener("click", async (event) => {
            event?.preventDefault?.();

            try {
                const callbackData = await unwrap(linkEmployeeToPosition(
                    employeesTableName,
                    positionsTableName,
                    employeePositionsTableName,
                    tablesStates,
                    registry
                ));

                if (Array.isArray(callbackData?.operations) && callbackData.operations.length > 0) {
                    refreshEmployeePositionViews(employeePositionsTableName, tablesStates, tableData, registry, options);
                }
            } catch (err) {
                console.error(`Error in [${functionName}]: ${err?.message ?? "Unknown error."}`);
            }
        });

    }catch(err){
        return failCatch(functionName, err?.message);
    }

    return {ok: true};

};


/**
 * Bind the employee-position unlink callback to a DOM element.
 *
 * Workflow: validate the DOM/table/registry context, attach one asynchronous
 * click listener, run and unwrap the employee-position callback, then re-render
 * the hidden employee-position base and its visible derived views when rows were removed.
 * 
 * @param {String} elementId 
 * @param {String} employeesTableName
 * @param {String} positionsTableName
 * @param {String} employeePositionsTableName
 * @param {Object} tablesStates 
 * @param {Object} registry 
 * @param {Object} tableData Base/view rendering configuration.
 * @param {Object} options Shared and table-specific render options.
 */
export function bindUnlinkEmployeeToPosition(
    elementId,
    employeesTableName,
    positionsTableName,
    employeePositionsTableName,
    tablesStates,
    registry,
    tableData,
    options = {}
){
    // define the name of the function
    const functionName = "bindUnlinkEmployeeToPosition";

    // validate the variables
    const validationResult = validateCommonBindingArgs(
        functionName,
        elementId,
        [
            employeesTableName,
            positionsTableName,
            employeePositionsTableName
        ],
        tablesStates,
        registry
    );
    if (!validationResult.ok) return validationResult;

    // trim strings for safety
    elementId = elementId.trim();
    employeesTableName = employeesTableName.trim();
    positionsTableName = positionsTableName.trim();
    employeePositionsTableName = employeePositionsTableName.trim();

    // get the element by its ID
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) {
        return fail(functionName, `Element with ID "${elementId}" not found.`);
    }

    // bind the unlink employee from position functionality to the element on the click
    try {
        element.addEventListener("click", async (event) => {
            event?.preventDefault?.();

            try {
                const callbackData = await unwrap(unlinkEmployeeToPosition(
                    employeesTableName,
                    positionsTableName,
                    employeePositionsTableName,
                    tablesStates,
                    registry
                ));

                if (Array.isArray(callbackData?.operations) && callbackData.operations.length > 0) {
                    refreshEmployeePositionViews(employeePositionsTableName, tablesStates, tableData, registry, options);
                }
            } catch (err) {
                console.error(`Error in [${functionName}]: ${err?.message ?? "Unknown error."}`);
            }
        });
    } catch (err) {
        return failCatch(functionName, err?.message);
    }

    return {ok: true};
}
