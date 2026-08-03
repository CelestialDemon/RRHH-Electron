/** 
 * 
 * Module that contains page-specific callbacks for the Budget Price Setting page.
 * Module that contains callbacks that are not generic.
 * Callbacks here can perfectly be generic for this page.
 * 
 */

import { isObject, isString, isNumeric, isNonEmptyString, isNonEmptyArqueroTable, isArqueroTable, isBoolean, isValidQueryParams, mapValueByAllowedTypes, normalizeValue, resolveElementSpecificOptions } from "../../../functions/utilities/type_utilities.js";
import * as utils from "../../../functions/utils.js";
import { getDtBudgetQuantityForBudgetScenarioQuery } from "../../../queries/budgetScenarioLoads/queryWrappers.js";
import * as aq_pipelines from "../../../functions/arquero_pipelines.js";
import * as loadOperations from "../../../functions/operations/generation/load_ops.js";
import * as renderCallbacks from "../../../functions/callbacks/actions/render_callbacks.js";
import * as gridRegistryHelpers from "../../../functions/callbacks/ui/grid/grid_registry_helpers.js";
import { initTableUI } from "../../../functions/callbacks/ui/init_table_ui.js";
import { purgeOpsByTableId, getCommitableOperations } from "../../../functions/utilities/operation_utilities.js";
import { commitPendingMutableOpsForTable } from "../../../functions/callbacks/actions/commit_callbacks.js";
import { allMutableOperationTypes } from "../../../functions/operations/generation/all_operation_types.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeSetCellValueOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";

import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import { onClickDropdownMenuInputField} from "../../../functions/callbacks/actions/formulary_callbacks.js";
import { renderBudgetScenarioState } from "../../budgetManagement/callbacks/ui_callbacks.js";
import {
    unapplyQtySettingsOnBudgetQtyPassingCoefficientQueryParams, 
    applyQtySettingsOnBudgetQtyPassingCoefficientQueryParams,
    updateQtySettingsForBudgetScenarioQueryParams
} from "../../../queries/budgetScenarioOperations/queryWrappers.js";
import { 
    applyNewQtyChangesOnBudgetScenarioQueryParams, 
    unApplyRemoveFromAppTableAndDeleteQtyChangesOnBudgetScenario,
} from "../../../functions/callbacks/actions/budget_operations_callbacks.js";
import { refreshTable } from "../../../functions/callbacks/actions/history_callbacks.js";

import { checkBudgetScenarioIsValidAndOpen } from "../../../functions/utilities/budget_scenario_utilities.js";

const VALID_BUDGET_SCENARIO_STATUS_TYPES = new Set([1,2]); // open and closed
const aq = window.aq; 


/**
 * Renders a budget scenario selector field input dropdown menu into a specified container.
 * 
 * This function retrieves budget scenarios from the tablesStates table identified by budgetScenariosTableId,
 * renders a field input element with scenario names as dropdown options, and binds click event handlers
 * to load the price changes table for the selected budget scenario.
 * 
 * The function performs the following steps:
 * 1. Validates all input parameters (containerId, tableIds, objects, etc.)
 * 2. Retrieves the budget scenarios table from tablesStates
 * 3. Extracts scenario names from the 'Name' column of the budget scenarios table
 * 4. Renders the field input element with scenario names using renderInputFieldManually
 * 5. Appends the rendered element to the specified container
 * 6. Binds the field input with click event handlers via bindFieldInput
 * 
 * The budget scenarios table must contain at least a 'Name' column for scenario names and must be
 * loaded in tablesStates before calling this function. The 'Name' column values are used to populate
 * the dropdown menu options. When a scenario is clicked, the bound event handler will use the scenario
 * name to load the corresponding price changes data.
 * 
 * The function applies render configuration from cfg.render (element classes, styling) and dynamics
 * configuration from cfg.dynamics (click behaviors, element selectors, bindInputWritingEnabled flag).
 * Event handlers are bound from cfg.events configuration to handle user interactions on dropdown options.
 * 
 * @param {string} containerId The ID of the HTML container element where the selector will be rendered.
 * @param {string} targetTableId The ID of the table in tablesStates where loaded price changes data will be stored.
 * @param {string} budgetScenariosTableId The ID of the table in tablesStates containing budget scenarios with 'Name' column.
 * @param {object} tablesStates Object containing the states of tables and the operation buffer. Must have 'op' array and 'getOpCounter' function.
 * @param {object} tablesInformation Object containing core information about tables (columns, dataTypes, views, etc.). Must have 'tables' key.
 * @param {object} tableData Object containing table data (bases and views), rendering containers, and other data. Must have 'bases' and 'views' keys.
 * @param {object} behaviors Object containing behaviors configuration for tables.
 * @param {object} registry Object with methods to access and manage grids. Must have a 'getGrid' function.
 * @param {object} cssClasses Optional object containing CSS classes to apply to table UI elements.
 * @param {object} options Optional object with parameters for functions and callbacks.
 * @param {object} cfg Optional configuration object for the field input element.
 * @param {object} cfg.render Render configuration with sub-objects like fieldInput, fieldInputControl, fieldInputDropdown, etc.
 * @param {object} cfg.dynamics Dynamic behavior configuration including bindInputWritingEnabled flag for input tracking.
 * @param {object} cfg.events Event configuration with click handlers and their callbacks for dropdown interactions.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} Response object indicating success or failure with error details.
 * 
 */
export function renderBudgetScenarioSelector(containerId, targetTableId, budgetScenariosTableId, tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [renderBudgetScenarioSelector]: ${msg?? 'Unknown error'}`}});

    // guard and validate the parameters

    // strings first
    if (!isString(containerId)) return fail("containerId must be a string.");
    if (!isString(targetTableId)) return fail("targetTableId must be a string.");
    if (!isString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a string.");
    // trim for safety
    containerId = containerId.trim();
    targetTableId = targetTableId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();
    // check the length
    if (containerId.length === 0) return fail("containerId must be a non-empty string.");
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string.");
    if (budgetScenariosTableId.length === 0) return fail("budgetScenariosTableId must be a non-empty string.");

    // get the container from containerId
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);
    
    // check the rest of the parameters
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!(budgetScenariosTableId in tablesStates) || !(`Init${budgetScenariosTableId}` in tablesStates)) return fail(`tablesStates does not have "${budgetScenariosTableId}" as a key.`);
    if (!(targetTableId in tablesStates) || !(`Init${targetTableId}` in tablesStates)) return fail(`tablesStates does not have "${targetTableId}" as a key.`);
    
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!(`tables` in tablesInformation)) return fail("tablesInformation must have a 'tables' key.");

    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be a standard object with a getGrid function.");

    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!("bases" in tableData) || !("views" in tableData)) return fail("tableData must have 'bases' and 'views' keys.");

    // guard the optional parameters
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};

    // get input field id from the cfg.render
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    
    // get the attribute from the dynamics of the cfg, default is true.
    let {
        bindInputWritingEnabled = true
    } = cfg.dynamics ?? {};

    // guard the paremeter
    bindInputWritingEnabled = isBoolean(bindInputWritingEnabled) ? bindInputWritingEnabled : true;

    // get the budget scenarios table from the tablesStates using the budgetScenariosTableId
    const budgetScenariosTable = tablesStates[budgetScenariosTableId];
    // check if it's a valid arquero table
    if (!isNonEmptyArqueroTable(budgetScenariosTable)) return fail("The budget scenarios table is not a valid arquero table or is empty.");

    // get the array with the budget scenario names from the budget scenarios table, we will use it to render the dropdown menu of the input field.
    const scenarioColumns = budgetScenariosTable.columnNames();
    if (!scenarioColumns.includes("Name")) {
        return fail("The budget scenarios table must have a 'Name' column to render the selector.");
    }


    // get the scenario names array
    const scenarioNames = budgetScenariosTable.array("Name").filter(name => isString(name) && name.trim().length > 0).map(name => name.trim());
    // check if we have at least one scenario name to render in the dropdown menu
    if (scenarioNames.length === 0) return fail("The budget scenarios table does not have any valid scenario name to render in the dropdown menu.");

    // make the rendering and appending to the container process of the field input.
    try{
        const existingFieldInputId = isString(cfg?.render?.fieldInput?.id) ? cfg.render.fieldInput.id.trim() : "";
        if (existingFieldInputId.length > 0) {
            const existingFieldInput = document.getElementById(existingFieldInputId);
            if (existingFieldInput instanceof HTMLElement && container.contains(existingFieldInput)) {
                existingFieldInput.remove();
            }
        }

        // render the input field with the scenario names as dropdown options using the renderInputFieldManually function from the render callbacks.
        const renderedInputField = utils.unwrapSync(renderCallbacks.renderInputFieldManually("Budget Scenario", scenarioNames, cfg));
        // check it is a HTML element
        if (!(renderedInputField instanceof HTMLElement)) return fail("renderInputFieldManually did not return a valid HTML element.");

        // append the rendered input field to the container
        container.appendChild(renderedInputField);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [renderBudgetScenarioSelector]: ${err?.message ?? "Error rendering the input field dropdown menu."}`
            }
        }
    }

    // make the binding of the input field

    try{
        // bind the input field with the corresponding callback for the dropdown menu options, which is the onClickFieldInputSubMenuLoadBudgetPriceChanges callback defined in this module.
        utils.unwrapSync(bindFieldInput(tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, cfg));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderBudgetScenarioSelector]: ${err?.message ?? "Error binding the input field."}`
            }
        };
    };


    // return ok true if it all went good
    return {ok: true};
}; 



/**
 * Callback for the budgetSelector field input dropdown menu to load the price changes table for the selected budget scenario.
 * 
 * Function has to get the table from the tablesStates that contains the budget scenarios with the id and the name to use in table query.
 * Function has to get the budget scenario name from the text content of the clicked element in the dropdown menu.
 * Function has to get the idBudget corresponding to the budget scenario name adquired from the selectbox of the input field.
 * Function has to use the query wrapper function to load the price changes table.
 * Function has to add _id and _search fields to the table.
 * Function has to check if there are pending operations for the currently loaded table, if there are, it should ask the user if he want to commit or not.
 * Function has to purge the pending operations of the currently loaded table that are not mutable (mutables already deleted in previous step).
 * Function has to register the loading operation in the operation buffer.
 * Function has to render the table and the corresponding views.
 * Function has to initialize the UI functionalities for the new loaded table.
 * 
 * Function has to close the dropdown menu and rotating the svg triangle by toggling the corresponding classes on click event from cfg.dynamics 
 * for the fieldInputIcon and fieldInputDropdown (if they exist).
 * 
 * @param {MouseEvent} e Mouse Event
 * @param {Object} budgetIdsTableId id of a table inside the tablesStates variable that contains the id of the budgets and 
 * together the 'Name' of the scenario (text content of the elements of the dropdown menu from the input field).
 * NOTA: The table that we read with this id, must have the 'Name' field and the 'budgetId' field.
 * 
 * @param {string} targetTableId id of the table we want to assign to the table we load into the tablesStates.
 * @param {object} tablesStates object that contains the states of the tables and the operation buffer.
 * @param {object} tablesInformation object that contains the core information of the tables. It also contains if the table is a view, columns, dataTypes, etc...
 * @param {object} tableData object that contains the data of the tables (bases and views), containers where they are rendered, and so forth.
 * @param {object} behaviors object that contains the behaviors of the tables.
 * @param {object} registry object that has methods with access to the grids in order to destroy them when we load a new table to render the new one.
 * @param {object} cssClasses object that contains the classes to apply in the different elements of the table UI.
 * @param {object} options object with optional parameters for the functions and callbacks.
 * @param {String} groupId group id assigned by the caller for all operations registered in this callback.
 * @param {object} cfg object with configuration parameters for the field input callback.
 * @param {object} cfgRenderBudgetScenarioState configuration object for rendering the selected budget scenario state.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} response object with the result of the callback execution.
 * 
 */
export async function onClickFieldInputSubMenuLoadBudgetQtyChanges(e, budgetIdsTableId, targetTableId, tablesStates, tablesInformation, tableData, behaviors, registry, groupId, cssClasses = {}, options = {}, cfg = {}, cfgRenderBudgetScenarioState = {}) {
    // name of the function to make it easier to identify in the error messages
    const functionName = "onClickFieldInputSubMenuLoadBudgetQtyChanges";
   
    // helper function for the fail 
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error'}`}});

    // stop the event propagation and default behavior (if any)
    e.preventDefault();
    e.stopPropagation();

    // get the target element.
    const target = e.currentTarget;
    // check the target 
    if (!target || !(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // get the element that contains the dropdown option text.
    const clickedOption = target.closest(".selectbox") || target;
    if (!(clickedOption instanceof HTMLElement)) return fail("Clicked element is not a valid HTML element.");

    // get the budget scenario name from the clicked option text content.
    let budgetScenarioName = clickedOption.textContent;
    // check it 
    if (!isString(budgetScenarioName)) return fail("textContent of the clicked element is not a string.");
    // trim it for safety.
    budgetScenarioName = budgetScenarioName.trim();
    // check the length 
    if (budgetScenarioName.length === 0) return fail("textContent of the clicked element is an empty string.");

    // guard and validate key callback arguments.
    if (!isNonEmptyString(budgetIdsTableId)) return fail("budgetIdsTableId must be a non-empty string.");
    if (!isNonEmptyString(targetTableId)) return fail("targetTableId must be a non-empty string.");

    budgetIdsTableId = budgetIdsTableId.trim();
    targetTableId = targetTableId.trim();

    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }

    if (!(targetTableId in tablesStates)) return fail(`tablesStates does not have "${targetTableId}" as a key.`);
    if (!(`Init${targetTableId}` in tablesStates)) return fail(`tablesStates does not have "Init${targetTableId}" as a key.`);
    if (!(budgetIdsTableId in tablesStates)) return fail(`tablesStates does not have "${budgetIdsTableId}" as a key.`);

    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) {
        return fail("tableData must contain bases and views objects.");
    }

    if (!Object.prototype.hasOwnProperty.call(tableData.bases, targetTableId)) {
        return fail(`tableData.bases does not include "${targetTableId}".`);
    }

    let containerTableId = tableData.bases[targetTableId]?.containerId;
    if (!isString(containerTableId)) return fail("containerTableId must be a string.");
    containerTableId = containerTableId.trim();
    if (containerTableId.length === 0) return fail("containerTableId must be a non-empty string.");

    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be a standard object.");

    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};
    cfgRenderBudgetScenarioState = isObject(cfgRenderBudgetScenarioState) ? cfgRenderBudgetScenarioState : {};

    // guarding del groupId
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // get the budgdetScenarios table 
    const budgetScenariosTable = tablesStates[budgetIdsTableId];
    // validate it 
    if (!isNonEmptyArqueroTable(budgetScenariosTable)) return fail("The table that contains the budget scenarios is empty, we cannot check the name.");
    
    // define the idBudget variable that we will use to get the query parameters.
    let idBudget;
    // now we should get the corresonding budgetId from the table corresponding to the budgetScenarioName.
    try{
        // resolve the scenario-name and budget-id columns.
        const scenarioColumns = budgetScenariosTable.columnNames();
        const idBudgetColumn = scenarioColumns.includes("IdBudget")
            ? "IdBudget"
            : (scenarioColumns.includes("idBudget")
                ? "idBudget"
                : (scenarioColumns.includes("budgetId") ? "budgetId" : null));
        const scenarioNameColumn = "Name";

        if (!idBudgetColumn || !scenarioColumns.includes(scenarioNameColumn)) {
            return fail("The table that contains the budget scenarios must have 'Name' and 'IdBudget' (or compatible) columns.");
        }
        
        // pass an escaped predicate directly so Arquero does not compile closure calls.
        const scenarioRow = budgetScenariosTable.filter(aq.escape((row) => {
            const rowScenarioName = row?.[scenarioNameColumn];
            return isString(rowScenarioName) && rowScenarioName.trim() === budgetScenarioName;
        }));

        // check if we have one and only one row that corresponds to the budget scenario name.
        if (scenarioRow.numRows() === 0) return fail(`No budget scenario found with the name "${budgetScenarioName}".`);
        if (scenarioRow.numRows() > 1) return fail(`More than one budget scenario found with the name "${budgetScenarioName}".`);

        // get the idBudget from that row.
        idBudget = scenarioRow.array(idBudgetColumn)[0];
        if (!isNumeric(idBudget)) return fail(`The idBudget corresponding to the budget scenario "${budgetScenarioName}" must be a numeric value.`);
    
        // add it to the tablesStates.idBudget for future reference if needed.
        tablesStates.idBudget = idBudget;

    } catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? 'getting the idBudget corresponding to the budget scenario name in the field input.'}`
            }
        };
    };

    // get if the scenario is open or closed from the budgetScenariosTable in tablesStates.
    try{
        const scenarioRow = budgetScenariosTable.filter(aq.escape(row => row.IdBudget === idBudget));
        if (scenarioRow.numRows() === 0) return fail(`Could not find a row in the budget scenarios table with IdBudget equal to the parsed budgetScenarioId ${budgetScenarioId}.`);
        if (scenarioRow.numRows() > 1) return fail(`Multiple rows found in the budget scenarios table with IdBudget equal to the parsed budgetScenarioId ${budgetScenarioId}. IdBudget should be unique.`);

        if (!scenarioRow.columnNames().includes('IdStatusType')) return fail(`The budget scenarios table must have a column named "IdStatusType" to determine if the scenario is open or closed.`);
        const idStatusType = scenarioRow.objects()[0]['IdStatusType'];
        
        if (!VALID_BUDGET_SCENARIO_STATUS_TYPES.has(idStatusType)) return fail(`Invalid IdStatusType "${idStatusType}" found in the budget scenarios table for the selected scenario. Found IdStatusType should be one of ${Array.from(VALID_BUDGET_SCENARIO_STATUS_TYPES).join(", ")}.`);

        if (idStatusType === 1){
            tablesStates.isScenarioOpen = true;
        } else {
            tablesStates.isScenarioOpen = false;
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickBudgetQtySettingFieldInputSelector]: ${err?.message ?? 'Error while determining if the selected budget scenario is open or closed.'}`
            }
        };
    }; 

    // create the opId 
    const opId = tablesStates.getOpCounter();
    // check the opId 
    if (!isNumeric(opId)) return fail("generated opId is not a number.");

    // make an outer queryParms variable 
    let queryParams;
    // get the query parameters for the loadBudgetPriceChangesQuery from the wrapper function, getting the idBudget as parameter.
    try{
        // get the queryParams from the wrapper function.
        queryParams = utils.unwrapSync(getDtBudgetQuantityForBudgetScenarioQuery(idBudget));

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? 'getting the query parameters for the getDtBudgetQuantityForBudgetScenarioQuery.'}`
            }
        };
    }; 
    
    // create an outer table variable
    let table;
    // read the table from the query parameters
    try{
        // make the reading via the IPC.main
        const data = await utils.unwrap(window.api.dbExecute(queryParams, true));
        const rows = Array.isArray(data) ? data : data?.rows;
        if (!Array.isArray(rows)) {
            return fail("dbExecute did not return an array of rows.");
        }

        // get the aqTable from the rows
        table = aq.from(rows);
        // add _id and _search columns
        table = aq_pipelines.addIdAndSearchColumnsToTable(table);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? 'getting the table data from the database.'}`
            }
        };
    };

    
    // check if there are pending operations of a previous table loaded and modification.
    try{
        const hasPendingOps = utils.unwrapSync(getCommitableOperations(tablesStates.op)).filter(x=> x.tableId===targetTableId).length > 0;
        // if pending changes, we upload them before loading the new table.
        if (hasPendingOps){
            const message = `There are pending changes for this table.`;
            const detail = "Press 'Accept' if you want to commit the performed changes to the database. \nPress 'Cancel' if you want to discard the changes and keep the database data.";
            const commitChanges = await utils.unwrap(window.api.showCommitValidationDialog(message, detail));

            if (commitChanges) await utils.unwrap(commitPendingMutableOpsForTable(e, targetTableId, tablesStates, tablesInformation));
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error checking commitable operations before loading the new table.'}`
            }
        }
    }; 

    // check if the table is a valid arquero table
    if (!table || typeof table.columnNames !== 'function') return fail("table resulting from the [handleDatabaseLoadingDialog] is not an arquero table.");
    
    // Purge posible operations of previous tables.
    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        utils.unwrapSync(purgeOpsByTableId(tablesStates, targetTableId, tableData, true));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };
    
    const databaseTableName = "BudgetPriceChanges";

    // register the loading operation (since it will be only one operation, we can simply push it).
    const op = loadOperations.makeDatabaseLoadOperationFromQuery(groupId, opId, targetTableId, containerTableId, databaseTableName, queryParams);
    if (op) tablesStates.op.push(op); 

    // upload the tablesStates
    tablesStates[targetTableId] = table;
    tablesStates[`Init${targetTableId}`] = typeof table.reify === "function" ? table.reify() : table;

    // Rendering. 
    try{
        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(targetTableId, tableData, registry));
        
        // render base table grid
        utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerTableId, targetTableId, tableData, registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        utils.unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: table, baseTableId: targetTableId, operationBuffer: tablesStates.op, tableData, registry, options})); 

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message?? `Error in the rendering process of [renderBaseTable] or [renderDerivedViewsForBaseTable]".`}` 
            }
        }; 
    }

    // initialize the table UI & bind functionalities to the tables (base and views).
    try{
        await utils.unwrap(initTableUI({tableId: targetTableId, containerTableId, tablesStates, tablesInformation, tableData, baseTableId: targetTableId, registry, options, behaviors, context: "Load from DB"}));
    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error initializing the table UI and functionality application."}`}}; 
    }

    // render the render the budget scenario state -> OPEN, CLOSED.
    try{
        utils.unwrapSync(renderBudgetScenarioState(groupId, idBudget, budgetIdsTableId, tablesStates, cfgRenderBudgetScenarioState));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? 'Error while rendering the budget scenario selector state.'}`
            }
        }
    };

    return {ok: true};
};




export async function onClickRemoveBudgetQtyChange(e, budgetQtyChangesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}) {
    // function helper for the fail
    const functionName = "onClickRemoveBudgetQtyChange";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // stop event propagation
    e?.stopPropagation?.();
    e?.preventDefault?.();

    if (!isNonEmptyString(budgetQtyChangesTableId)) return fail("budgetQtyChangesTableId must be a non-empty string.");
    budgetQtyChangesTableId = budgetQtyChangesTableId.trim();
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates must be an object with an op array.");
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    options = isObject(options) ? options : {};

    // get the table
    const budgetQtyChanges = tablesStates[budgetQtyChangesTableId];
    if (!isArqueroTable(budgetQtyChanges)) {
        const title = `Load a budget scenario first`;
        const message = `No quantity changes table is currently loaded.`;
        const detail = `Please load a budget scenario before trying to remove a quantity change.`;
        await utils.unwrap(window.api.showErrorDialog(message, detail, title));
        return {ok: true};
    }

    // get the idBudget
    let idBudget = tablesStates.idBudget;
    try{ 
        idBudget = Number(idBudget);

        if (!Number.isInteger(idBudget) || idBudget <= 0) {
            const title = `Load a budget scenario first`;
            const message = `No valid idBudget found in tablesStates.`; 
            const detail = `Please load a budget scenario before trying to remove a quantity change.`;
            await utils.unwrap(window.api.showErrorDialog(message, detail, title));
            
            return {ok: true}
        }
    }catch(err){
        return {ok:false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error processing idBudget."}`}}
    }

    // check that the budget scenario is open and valid
    try{
        utils.unwrapSync(checkBudgetScenarioIsValidAndOpen(tablesStates));
    }catch(err){
        return {ok:true};  // silently return.
    }

    // get the data to call the 
    try{
        // get the grid for that tableId
        const grid = utils.unwrapSync(registry.getGrid(budgetQtyChangesTableId));
        if (!grid) return fail(`No grid found in registry for table id "${budgetQtyChangesTableId}".`);

        console.log(`grid was properly taken from the registry: `, grid);

        // validate if there are selected rows in the grid
        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];
        if (selectedRows.length === 0) {
            const title = "No quantity change selected";
            const message = "Select one quantity change before removing it.";
            const detail = "Click a row in the Budget Quantity Setting table, then press the remove button again.";
            await utils.unwrap(window.api.showErrorDialog(message, detail, title));
            return {ok: true};
        }


        // check if it is only one selected row, if not, show error dialog
        if (selectedRows.length !== 1) {
            const title = "Multiple quantity changes selected";
            const message = "Only one quantity change can be removed at a time.";
            const detail = `Selected rows: ${selectedRows.length}`;
            await utils.unwrap(window.api.showErrorDialog(message, detail, title));
            return {ok: true};
        }
        

        // get the IdBudgetQtyChanges, idBudgetScenario, FromDate, ToDateme, Value fields from the selected row
        const selectedRow = selectedRows[0];
        if (!selectedRow || typeof selectedRow.getData !== "function") return fail("Selected row must be a valid Tabulator row component.");

        const rowData = selectedRow.getData();
        if (!isObject(rowData)) return fail("Selected row data must be a valid object.");

        let {
            IdBudgetQtyChanges: idBudgetQtyChanges,
            FromDate: fromDate,
            ToDate: toDate,
            Value: value
        } = rowData;

        if (!isNumeric(idBudgetQtyChanges) && !isNonEmptyString(idBudgetQtyChanges)) return fail("The selected row is missing a valid IdBudgetQtyChanges value.");
        if (!isNonEmptyString(fromDate) && !(fromDate instanceof Date)) return fail("The selected row is missing a valid FromDate value.");
        if (!isNonEmptyString(toDate) && !(toDate instanceof Date)) return fail("The selected row is missing a valid ToDate value.");
        if (!isNumeric(value) && !isNonEmptyString(value)) return fail("The selected row is missing a valid Value.");

        idBudgetQtyChanges = Number(idBudgetQtyChanges);
        value = Number(value);
        if (!Number.isInteger(idBudgetQtyChanges)) return fail("The selected row IdBudgetQtyChanges value must be an integer.");
        if (!Number.isFinite(value)) return fail("The selected row Value must be numeric.");

        
        // show confirmation dialog to the user, if the user cancels, simply return, otherwise, proceed with the deletion.
        const companyCode = rowData.CompanyCode ?? "";
        const customerPlantCode = rowData.CustomerPlantCode ?? "";
        const productCode = rowData.ProductCode ?? "";
        const type = rowData.Type ?? "";
        const title = "Remove quantity change";
        const message = "Are you sure you want to remove the selected quantity change?";
        const detail = [
            `IdBudgetQtyChanges: ${idBudgetQtyChanges}`,
            `Part: ${companyCode} / ${customerPlantCode} / ${productCode}`,
            `Type: ${type}`,
            `Period: ${fromDate} to ${toDate}`,
            `Value: ${value}`
        ].join("\n");
        const confirmed = await utils.unwrap(window.api.showCommitValidationDialog(message, detail, title));
        if (!confirmed) return {ok: true};

        console.log(`Values to remove - idBudget: ${idBudget}, idBudgetQtyChanges: ${idBudgetQtyChanges}, fromDate: ${fromDate}, toDate: ${toDate}, value: ${value}`);
        
        // call the function that will make all the database operations for us
        await utils.unwrap(unApplyRemoveFromAppTableAndDeleteQtyChangesOnBudgetScenario(idBudget, idBudgetQtyChanges, fromDate, toDate, value));
    
    }catch(err){
        try{
            const title = "Error removing quantity change";
            const message = "An error occurred while trying to remove the quantity change.";
            const detail = err?.message ?? "Unknown error";
            await utils.unwrap(window.api.showErrorDialog(message, detail, title));
            return {ok: true }
        }catch(_){
        }
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error"}`
            }
        }; 
    };


    // refresh the table by re-applying the current filters.
    try{
        await utils.unwrap(refreshTable(budgetQtyChangesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error refreshing the table after deletion."}`
            }
        }
    }




    return {ok: true};

}



export async function onDoubleClickBudgetQtyChangesModificationValueColumn(eventArgs, ctx){
    // declare the function name 
    const functionName = "onDoubleClickBudgetQtyChangesModificationValueColumn";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

   // attribute that will be assigned to the table to manage that only one edit session at a time is possible.
    const sessionKey = "__editing__";

    // de-structure the eventArgs
    const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];
    // check the cell
    if (!cell) return { ok: true };
    // if the closest element is an input, just return silently return
    if (e?.target?.closest?.("input")) return { ok: true };

    // de-structure the eventArgs to get the information we need
    let {
        sourceTableId,                  // (Required parameter): id of the table where the double click event happened, to check if it corresponds to the dtBudgetQtyTable.
        budgetScenariosTableId,
        tablesStates,
        registry,
        tablesInformation,
        cssClasses = {},
        syncElementInstructions = [],
        tableData,
        blockedCols = [],                   // Should be all BUT Value column. (Optional parameter): list with the columns that should not trigger the edit.        
        enforcedTypes = {},                 // (Optional parameter): object with the types that should be forced for the edit. Per column.
        options = {}
    } = ctx ?? {};

    // check that the budget scenario is open and valid
    try{
        utils.unwrapSync(checkBudgetScenarioIsValidAndOpen(tablesStates));
    }catch(err){
        return {ok: true};  // silently return.
    }

    // guard options parameter
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    // guard the blockedCols parameter
    blockedCols = Array.isArray(blockedCols) ? blockedCols : [];
    // guard the enforced types 
    enforcedTypes = isObject(enforcedTypes) ? enforcedTypes : {};

    // validate required objects used by commitEdit -> reRenderTable flow.
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates must be a valid object with an op array.");
    if (!isObject(tableData)) return fail("tableData must be a valid object.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be a valid object.");
    if (!isObject(registry) || (typeof registry.getGrid !== "function")) return fail("registry must be a valid object with getGrid() function.");

    // get the specific enforced types for the dtBudgetQtyTable if they exist in the options, otherwise, we use an 
    if (!isNonEmptyString(sourceTableId)) return fail("sourceTableId must be a string.");
    // trim to get the trimmed safe values
    sourceTableId = sourceTableId.trim();
    // get the sourceTable 
    const sourceTable = tablesStates[sourceTableId];
    if (!isArqueroTable(sourceTable)) return fail(`${sourceTableId} id does not correspond to a valid arquero table in tablesStates.`);
    
    // get the budgetScenarios table to check the state of the scenario
    const budgetScenarios = tablesStates[budgetScenariosTableId];
    if (!isArqueroTable(budgetScenarios)) return fail(`${budgetScenariosTableId} id does not correspond to a valid arquero table in tablesStates.`);
    
    // get the budget id from the tablesStates
    let idBudget = tablesStates.idBudget;
    if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("Invalid idBudget in tablesStates, load a budgetScenario before.");
    // try to convert 
    try{
        idBudget = Number(idBudget);
        if (!Number.isInteger(idBudget) || idBudget <= 0) return fail("idBudget must be a positive integer.");
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error processing the row or column key."}`
            }
        };
    }; 

    // filter the table for that idBudget
    const budgetScenariosFiltered = budgetScenarios.filter(aq.escape((row) => {
        let rowIdBudget = row?.IdBudget;
        if (!isNumeric(rowIdBudget) && !isNonEmptyString(rowIdBudget)) return false;
        try{
            rowIdBudget = Number(rowIdBudget);
            if (!Number.isInteger(rowIdBudget) || rowIdBudget < 0) return false;
        }catch(err){
            return false;
        }

        return Number(rowIdBudget) === Number(idBudget);
    }));

    // check that there is only one row
    if (budgetScenariosFiltered.numRows() === 0) return fail("No budget scenario found for the current idBudget.");
    if (budgetScenariosFiltered.numRows() > 1) return fail("More than one budget scenario found for the current idBudget.");

    // get the state of the scenario (scenario is closed).
    const IdStatusType = budgetScenariosFiltered.array("IdStatusType")[0];
    if (IdStatusType === 2 || IdStatusType === "2") return {ok: true};

    // guard the blocked cols here (if there are no blocked cols, what we do, is just block all the columns except the 'Value' column)
    if (blockedCols.length === 0){
        // get the cols of the dtBudgetQtyTable and then the 'Value' field.
        let dtBudgetQtyCols = sourceTable.columnNames();
        // filter the Value field
        blockedCols = dtBudgetQtyCols.filter(col => String(col).trim().toLowerCase() !== "value");
    }
    
    // get the options for the dtBudgetQty table.
    const sourceTableIdOptions = resolveElementSpecificOptions(options, sourceTableId);
    
    // unwrap the options to get the instantCommit and showChangeDialogs
    let {
        instantCommit = false,
        showChangeDialogs = true
    } = isObject(sourceTableIdOptions)? sourceTableIdOptions : {};

    instantCommit = isBoolean(instantCommit) ? instantCommit : false;
    showChangeDialogs = isBoolean(showChangeDialogs) ? showChangeDialogs : true;

    // get the possibly blocked columns for the edit.
    const blockedColsSet = new Set(blockedCols.map((x) => String(x).trim().toLowerCase()));

    // get the table from the cell (tabulator table).
    const table = cell.getTable?.();
    const tableId = table?.element?.id;
    if (!tableId) return { ok: true };

    // get the specific enforced column types for that tableId
    const tableEnforcedTypes = Array.isArray(enforcedTypes[String(tableId).trim()]) ? enforcedTypes[String(tableId).trim()] : [];

    // This handler is bound on the rendered qty view grid, not on the base dtBudgetQty table.
    if (tableId !== sourceTableId) {
        return {
            ok: false,
            error: {
            message:
                "Error in [onCellDoubleClick]: sourceTableId does not match the grid table id",
            },
        };
    }

    // get the row from the cell
    const row = cell.getRow?.();
    if (!row) return { ok: true };

    // get the rowKey and colKey for logging and blockedCols check
    const rowKey = row.getIndex?.();
    const colKey = cell.getField?.();
    if (rowKey == null || !colKey) return { ok: true };

    // get the enforcedTypes
    const colEnforcedTypes = Array.isArray(enforcedTypes[String(colKey).trim()])
        ? enforcedTypes[String(colKey).trim()]
        : (String(colKey).trim().toLowerCase() === "value" ? ["numeric"] : tableEnforcedTypes);

    // if the colKey is the same as the blocked column, just return and do not open the editor.
    if (blockedColsSet.has(String(colKey).trim().toLowerCase())) return { ok: true };

    // get the row values before modification
    const columnValuesBeforeModification = { ...(row.getData?.() ?? {}) };     // all the col values before the modification.
    const oldValueRaw = cell.getValue?.();
    
    console.log(`[onDoubleCLickDtBudgetQtyTable] - rowKey: ${rowKey}, colKey: ${colKey}, oldValue: ${oldValueRaw}`);

    // initialize variables to manage the edit session state and listeners.
    let committed = false;
    let enterPressed = false;

    // initialize reverting variable to false, restoring must reset, otherwise you permanently ignore real commits
    let reverting = false;

    // initialize editor element variable to null, we will assign it when the editor is created to manage the keydown listener for Enter.
    let editorEl = null;
    // one edit session at a time per table
    if (table[sessionKey]) return { ok: true };
    table[sessionKey] = true;

    // cleanup helper to remove listeners and session key.
    const cleanup = () => {
        try { table.off("cellEdited", onCellEdited); } catch (_) {}
        try { table.off("cellEditCancelled", onCellEditCancelled); } catch (_) {}

        window.removeEventListener("keydown", onGlobalKeyDown, true);

        try { editorEl?.removeEventListener?.("keydown", onEditorKeyDown, true); } catch (_) {}
        editorEl = null;

        try { delete table[sessionKey]; } catch (_) { table[sessionKey] = false; }
    };

    // helper to revert the UI to it's old state before editor was opened.
    const revertUI = () => {
        if (reverting) return;
        reverting = true;
        try { cell.setValue?.(oldValueRaw); } catch (_) {}
        // allow future commits again
        setTimeout(() => { reverting = false; }, 0);
    };

    // helper to rollback UI and return a consistent error object for the binder.
    const rollbackAndFail = (msg) => {
        try { revertUI(); } catch (_) {}
        cleanup();

        console.log(`Rolling back edit due to error: ${msg ?? "Unknown error"}`);

        return {
            ok: false,
            error: { message: `Error in [onCellDoubleClick]: ${msg ?? "Unknown error"}` },
        };
    };

    // get groupId and opId for the operation of the callback.
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) return rollbackAndFail("invalid opId from tablesStates.getOpCounter");

    // helper to cancel the edit session without committing changes (used for Escape key and edit cancellation).
    const cancelEdit = () => {
        if (committed) return { ok: true };
        committed = true;
        try { cell.cancelEdit?.(); } catch (_) {}
        cleanup();
        return { ok: true };
    };

    // helper to check make didChange safe even if normalizeValue throws / undefined
    const safeNorm = (v) => {
        try { return normalizeValue(v); } catch (_) { return v == null ? "" : String(v); }
    }; 

    // helper to check if the value changed.
    const didChange = (a, b) => safeNorm(a) !== safeNorm(b);

    // Let Tabulator finish its active edit/cell event before touching grid data.
    // Even a light setData pass can race with Tabulator while it is still resolving
    // the Row/Cell components from the cellEdited/cellDblClick stack.
    const waitForActiveGridEventToSettle = () => new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });

    // helper to commit the editing of the value on the datacell.
    async function commitEdit(newValueRaw) {
        // if commited, just continue
        if (committed){
            console.log(`already committed value`);
            return { ok: true };
        } 
        // check if new value = old value.
        if (!didChange(oldValueRaw, newValueRaw)) {
            console.log("value did not change")
            cleanup();
            return { ok: true };
        }

        // try to convert the value to a valid datatype
        let newValueRawMapped;
        try{
            if (Array.isArray(colEnforcedTypes) && colEnforcedTypes.length !== 0) {
                newValueRawMapped = utils.unwrapSync(mapValueByAllowedTypes(newValueRaw, colEnforcedTypes));
            }
            else newValueRawMapped = newValueRaw;
        }catch(err){
            return rollbackAndFail(`Error mapping the new value to the allowed types: ${err?.message ?? "Invalid value type."}`);
        }

        const oldValueNumber = Number(oldValueRaw);
        const isSameNumericValue = String(colKey).trim().toLowerCase() === "value"
            && Number.isFinite(oldValueNumber)
            && Number.isFinite(newValueRawMapped)
            && oldValueNumber === newValueRawMapped;

        if (isSameNumericValue || !didChange(oldValueRaw, newValueRawMapped)) {
            console.log("value did not change after type mapping");
            cleanup();
            return { ok: true };
        }

        committed = true;

        // check that tablesStes has a valid idBudget
        if (!Number.isInteger(idBudget)) return rollbackAndFail("Invalid tablesStates.idBudget, it must be a numeric value to perform the edit.");

        // get the values from the columns that are important: 
        const requiredCols = ["IdBudgetQtyChanges", "FromDate", "ToDate", "Value"];
        
        // check that the columnValuesBeforeModification has the required columns.
        for (const col of requiredCols) {
            if (!Object.keys(columnValuesBeforeModification).includes(col)) {
                return rollbackAndFail(`The BudgetQtyChanges table must have the column "${col}" to perform the edit.`);
            }
        }; 

        // get the args needed to unapply the old coefficient and apply the new one.
        const fromDate = columnValuesBeforeModification.FromDate;
        const toDate = columnValuesBeforeModification.ToDate;
        const idBudgetQtyChanges = columnValuesBeforeModification.IdBudgetQtyChanges;
        const oldValue = columnValuesBeforeModification.Value;

        const applyArgs = [idBudgetQtyChanges, idBudget, newValueRawMapped, fromDate, toDate];
        const unapplyArgs = [idBudgetQtyChanges, idBudget, oldValue, fromDate, toDate];

        // get the query params for the edit operation.
        let queryParamsArray = []; 
        try{
            const queryParamsUnApply = utils.unwrapSync(unapplyQtySettingsOnBudgetQtyPassingCoefficientQueryParams(...unapplyArgs));
            console.log(queryParamsUnApply);
            const queryParamsUpdateValue = utils.unwrapSync(updateQtySettingsForBudgetScenarioQueryParams("Value", newValueRawMapped, idBudgetQtyChanges));
            console.log(queryParamsUpdateValue);
            const queryParamsApply = utils.unwrapSync(applyQtySettingsOnBudgetQtyPassingCoefficientQueryParams(...applyArgs));
            console.log(queryParamsApply);

            if (!isValidQueryParams(queryParamsUnApply)) return rollbackAndFail("Invalid query parameters for unapplying the old value.");
            if (!isValidQueryParams(queryParamsUpdateValue)) return rollbackAndFail("Invalid query parameters for updating the quantity-change value.");
            if (!isValidQueryParams(queryParamsApply)) return rollbackAndFail("Invalid query parameters for applying the new value.");

            queryParamsArray = [queryParamsUnApply, queryParamsUpdateValue, queryParamsApply];

        }catch(err){
            return rollbackAndFail(`Error caught in [onDoubleClickDtBudgetQtyTable - commitEdit]: ${err?.message ?? "Error getting the query params for the edit operation."}`);
        }

        // make the operation for the edit on the cell.
        const op = makeSetCellValueOpForComposedTable(
            groupId,
            opId,
            sourceTableId,          // in this case, the sourceBaseTableId is the dtBudgetQtyTableId
            rowKey,
            colKey,
            oldValueRaw,
            newValueRawMapped,
            columnValuesBeforeModification,
            queryParamsArray
        );

        // if there is no operation, rollback and fail.
        if (!op) return rollbackAndFail("makeSetCellValueOpForComposedTable returned null");

        // log operation
        tablesStates.op.push(op);

        // update the table on tablesStates
        try {
            // update mutable operation on tablesStates.
            utils.unwrapSync(updateTableOnTablesStates(sourceTableId, tablesStates));
            console.log("table updated on tablesStates with the new value");
        } catch (err) {
            console.log("error updating table on tablesStates: ", err);
            console.log(op);
            try { tablesStates.op.pop(); } catch (_) {}
            return rollbackAndFail(err?.message ?? "Error updating tablesStates");
        };

        cleanup();
        await waitForActiveGridEventToSettle();

        // if there is an instant commit option for the table, we commit the changes to the database inmediately.
        try{
            // if (instantCommit){
               await utils.unwrap(commitPendingMutableOpsForTable(e, sourceTableId, tablesStates, tablesInformation, options));
            // }
            console.log("Gracefully committed the edit operation to the database.");
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [onDoubleClickDtBudgetQtyTable - commitEdit]: ${err?.message ?? "Error committing the edit operation after applying it."}`
                }
            };
        };

        return { ok: true };
    }

    // callback that executes when the editing process finishes
    function onCellEdited(editedCell) {
        if (editedCell !== cell) return { ok: true };

        // Ignore events caused by our own revert
        if (reverting) return { ok: true };

        // If edit ended without Enter, revert to old value
        if (!enterPressed) {
            committed = true;
            revertUI();
            cleanup();
            return { ok: true };
        }

        enterPressed = false;
        return commitEdit(editedCell.getValue?.());
    }

    // callback that executes when the editing process is cancelled (e.g., by Escape key or programmatically)
    function onCellEditCancelled(cancelledCell) {
        if (cancelledCell !== cell) return { ok: true };
        console.log("edit cancelled");
        return cancelEdit();
    }

    // callback that will run when we press a keyboard key with editor open.
    function onEditorKeyDown(evt) {
        if (committed) return;
        // check for enter
        if (evt.key === "Enter") {
            enterPressed = true;
            return; // let Tabulator commit
        }
        // check for escape
        if (evt.key === "Escape") {
            evt.stopPropagation();
            cancelEdit();
        }
    }

    // callback that will run when we press a keyboard key with editor open but outside of the editor (e.g., global keydown).
    // we want to prevent escape from doing anything else in the app while editing.
    function onGlobalKeyDown(evt) {
        if (committed) return;
        if (evt.key === "Enter") {
            enterPressed = true;
            return;
        }
        if (evt.key === "Escape") {
            evt.stopPropagation();
            cancelEdit();
        }
    }

    // keydown callback binder.
    function bindEditorKeydown() {
        const cellEl = cell.getElement?.();
        editorEl =
            cellEl?.querySelector?.("input, textarea, select, [contenteditable='true']") ?? null;

        if (!editorEl) return;

        editorEl.addEventListener("keydown", onEditorKeyDown, true);
        // focus() keeps the editor open and prevents Tabulator from immediately ending the edit. (Otherwise, Tabulator blurs the editor immediately after opening it, triggering 'onCellEdited'and commits wrong value). 
        editorEl.focus?.();
        // select() highlights the existing value so typing replaces it instead of appending.
        editorEl.select?.();
    }

    // Bind listeners before edit
    try { table.on("cellEdited", onCellEdited); }
    catch (_) { cleanup(); return { ok: false, error: { message: "Error binding 'cellEdited' callback to grid" } }; }

    try { table.on("cellEditCancelled", onCellEditCancelled); }
    catch (_) { cleanup(); return { ok: false, error: { message: "Error binding 'cellEditCancelled' callback to grid" } }; }

    window.addEventListener("keydown", onGlobalKeyDown, true);

    // Start edit on next tick
    setTimeout(() => {
        if (committed) return;
        try {
            const cellEl = cell.getElement?.();
            if (cellEl?.classList?.contains?.("tabulator-editing")) return;

            cell.edit?.();

            // ensure editor exists before binding
            setTimeout(() => {
            if (committed) return;
            bindEditorKeydown();
            }, 0);
        } catch (_) {
            cleanup();
        }
    }, 0);

    return { ok: true };

}
