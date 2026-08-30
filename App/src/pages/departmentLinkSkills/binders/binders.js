import { linkSkillToDepartment, unlinkSkillToDepartment } from "../callbacks/callbacks.js";
import { unwrap } from "../../../functions/utils.js";
import { isNonEmptyString, isObject } from "../../../functions/utilities/type_utilities.js";

// helper for the fail
const fail = (functionName, msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});
const failCatch = (functionName, msg) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${msg ?? "Unknown error."}`}});

/**
 * Validate the common inputs needed by department-skill DOM binders.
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
 * Bind the linkSkillToDepartment functionality to a DOM element. (Link button)
 * 
 * @param {String} elementId 
 * @param {String} departmentsTableName 
 * @param {String} skillsTableName 
 * @param {String} departmentSkillsTableName 
 * @param {String} positionsTableName 
 * @param {String} scoresTableName 
 * @param {String} currentScoresTableName 
 * @param {Object} tablesStates 
 * @param {Object} registry 
 */
export function bindLinkSkillToDepartment(
    elementId,
    departmentsTableName, 
    skillsTableName,
    departmentSkillsTableName,
    positionsTableName,
    scoresTableName,
    currentScoresTableName,
    tablesStates,
    registry         
) {
    // define the name of the function
    const functionName = "bindLinkSkillToDepartment";

    // validate the variables
    const validationResult = validateCommonBindingArgs(
        functionName,
        elementId,
        [
            departmentsTableName,
            skillsTableName,
            departmentSkillsTableName,
            positionsTableName,
            scoresTableName,
            currentScoresTableName
        ],
        tablesStates,
        registry
    );
    if (!validationResult.ok) return validationResult;

    // trim strings for safety
    elementId = elementId.trim();
    departmentsTableName = departmentsTableName.trim();
    skillsTableName = skillsTableName.trim();
    departmentSkillsTableName = departmentSkillsTableName.trim();
    positionsTableName = positionsTableName.trim();
    scoresTableName = scoresTableName.trim();
    currentScoresTableName = currentScoresTableName.trim();

    // get the element by its ID
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) {
        return fail(functionName, `Element with ID "${elementId}" not found.`);
    };

    // bind the link skill to department functionality to the element on the click
    try{
        element.addEventListener("click", async (event) => {
            event?.preventDefault?.();

            try {
                await unwrap(linkSkillToDepartment(
                    departmentsTableName,
                    skillsTableName,
                    departmentSkillsTableName,
                    positionsTableName,
                    scoresTableName,
                    currentScoresTableName,
                    tablesStates,
                    registry
                ));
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
 * Bind the unlinkSkillToDeparment functionality to a DOM element. (Unlink button)
 * 
 * @param {String} elementId 
 * @param {String} departmentTableName 
 * @param {String} skillsTableName 
 * @param {String} departmentSkillsTableName 
 * @param {Object} tablesStates 
 * @param {Object} registry 
 */
export function bindUnlinkSkillToDepartment(
    elementId,
    departmentTableName,
    skillsTableName,
    departmentSkillsTableName,
    tablesStates,
    registry
){
    // define the name of the function
    const functionName = "bindUnlinkSkillToDepartment";

    // validate the variables
    const validationResult = validateCommonBindingArgs(
        functionName,
        elementId,
        [
            departmentTableName,
            skillsTableName,
            departmentSkillsTableName
        ],
        tablesStates,
        registry
    );
    if (!validationResult.ok) return validationResult;

    // trim strings for safety
    elementId = elementId.trim();
    departmentTableName = departmentTableName.trim();
    skillsTableName = skillsTableName.trim();
    departmentSkillsTableName = departmentSkillsTableName.trim();

    // get the element by its ID
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) {
        return fail(functionName, `Element with ID "${elementId}" not found.`);
    }

    // bind the unlink skill from department functionality to the element on the click
    try {
        element.addEventListener("click", async (event) => {
            event?.preventDefault?.();

            try {
                await unwrap(unlinkSkillToDepartment(
                    departmentTableName,
                    skillsTableName,
                    departmentSkillsTableName,
                    tablesStates,
                    registry
                ));
            } catch (err) {
                console.error(`Error in [${functionName}]: ${err?.message ?? "Unknown error."}`);
            }
        });
    } catch (err) {
        return failCatch(functionName, err?.message);
    }

    return {ok: true};
}
