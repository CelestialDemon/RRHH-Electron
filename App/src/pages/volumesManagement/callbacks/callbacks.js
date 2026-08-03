/**
 * 
 * Module that contains specific callbacks for this page.
 * 
 * - 
 * 
 */

import { unwrapSync, unwrap} from "../../../functions/utils.js"; 
import { 
    isObject, 
    isString, 
    isNonEmptyString, 
    isValidQueryParams,  
    isBoolean, 
    isNonEmptyArqueroTable, 
    isDate,
    normalizeDateToMySQLString, 
    isValidMySQLDateString, 
} from "../../../functions/utilities/type_utilities.js";
import { manualDatabaseLoadFromQuery } from "../../../functions/callbacks/actions/data_load_callbacks.js";
import * as renderCallbacks from "../../../functions/callbacks/actions/render_callbacks.js";
import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import { getLoadVolumesQueryParams, getLoadImportationDatesQueryParams} from "../../../queries/loadTables/queryWrapper.js";

/**
 * Function that loads the importation dates into the dateImportationsTable.
 * 
 * It will read the distinct importation dates from the volumes table and load them into the dateImportationsTable.
 * 
 * @param {String} importationDatesTableId id of the date importations table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {String} groupId id assigned by the caller/binder for atomic operation logging.
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * 
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: String}}>} standard response for an async function.
 */
export async function loadImportationDatesTable(importationDatesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    // helper for the fail
    const functionName = `loadImportationDatesTable`;
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error'}`}});

    // validate the importationDatesTableId
    if (!isNonEmptyString(importationDatesTableId)) return fail("importationDatesTableId must be a non-empty string.");
    importationDatesTableId = importationDatesTableId.trim();
    
    // guard the tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    // check if tablesStates has a property with the name of importationDatesTableId.
    if (!(importationDatesTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the importationDatesTableId parameter ("${importationDatesTableId}").`);

    let queryParamsLoadDateImportationDates;
    // get the queryParams and load the table.
    try{
        queryParamsLoadDateImportationDates = unwrapSync(getLoadImportationDatesQueryParams());
        if (!isValidQueryParams(queryParamsLoadDateImportationDates)) return fail(`The query parameters generated for loading the importation dates are not valid. Please check the getLoadImportationDatesQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'Unknown error while loading the importation dates.'}`
            }
        }; 
    }; 

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'dateImportationsTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParamsLoadDateImportationDates, importationDatesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'Unknown error while loading the importation dates table.'}`
            }
        }
    }; 

    return {ok: true};
}; 


/**
 * Function to load the volumes table based on a dateImported, which is the date when the volumes were imported.
 *
 * @param {String} dateImported date when the volumes were imported.
 * @param {String} volumesTableId id of the volumes table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {String} groupId id assigned by the caller/binder for atomic operation logging.
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * 
 * @returns {Promise<{ok: true}> | Promise<{ok: false, error: {message: String}}>} standard response for an async function.
 */
export async function loadVolumesTable(dateImported, volumesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    // helper for the fail
    const functionName = `loadVolumesTable`;
    const fail = (message) => ({ok: false, error: {message: `Error in [${functionName}]: ${message?? 'Unknown error'}`}});

    // validate the dateImported
    if (!isNonEmptyString(dateImported) && !(dateImported instanceof Date)) return fail("dateImported must be a non-empty string or a Date object.");
    try{
        if (!isDate(dateImported)) dateImported = new Date(dateImported);
        dateImported = normalizeDateToMySQLString(dateImported);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'Unknown error while validating the dateImported parameter.'}`
            }
        }
    }

    // validate the volumnesTableId 
    if (!isNonEmptyString(volumesTableId)) return fail("volumesTableId must be a non-empty string.");
    volumesTableId = volumesTableId.trim(); 

    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    // check if tablesStates has a property with the name of volumesTableId.
    if (!(volumesTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the volumesTableId parameter ("${volumesTableId}").`);
    
    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // build and validate query params
    let queryParams;
    try{
        queryParams = unwrapSync(getLoadVolumesQueryParams(dateImported));
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the volumes table are not valid. Please check the getLoadVolumesQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'Unknown error while building the query parameters for loading the volumes table.'}`
            }
        };
    };

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'volumesTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, volumesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
        console.log(`Finished loading volumes for date imported ${dateImported}.`);
        console.log(tablesStates[volumesTableId]);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err.message ?? 'Unknown error while loading the volumes table.'}`
            }
        }
    }

    return {ok: true};
};


/**
 * Callback used by the budget scenario selector to load all budget management tables.
 *
 * The callback mirrors the DOM/event handling flow used by the budget price setting page:
 * it stops the click event, resolves the clicked dropdown option, reads its text content,
 * and then delegates the actual table loading to loadAllTables.
 *
 * The textContent-specific mapping from the clicked option to the final budgetScenarioId is
 * intentionally left as a placeholder so it can be customized without changing the loading flow.
 *
 * @param {MouseEvent} e click event triggered from the field input dropdown option.
 * @param {String} volumesTableId id of the volumes table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...).
 * @param {object} tableData object that carries the hierarchical data from the tables (which ones are bases, which ones are views...).
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} cfg object that can contain additional configuration options of the field input to which we are assigning the callback.
 * @param {Object} cfg.render contains the information related to the rendering of the field input.
 * @param {Object} cfgRenderBudgetScenarioState configuration object specific for the rendering of the budget scenario selector state (passed to the event callbacks via closure, so it can be used to keep track of the current selected scenario, for example).
 * @param {Object} cfgRenderBudgetScenarioState.elementId this is an example of a property that can be included in the cfgRenderBudgetScenarioState to keep track of the current selected scenario. The actual properties and structure of cfgRenderBudgetScenarioState are not defined beforehand, so it can be customized as needed and used in the event callbacks.
 * @param {Object} cfgRenderBudgetScenarioState.classes this is another example of a property that can be included in the cfgRenderBudgetScenarioState to keep track of the CSS classes applied to the input field. Like elementId, the actual properties and structure of cfgRenderBudgetScenarioState are not defined beforehand and can be customized as needed.
 * @param {String[]} cfgRenderBudgetScenarioState.classes.OPEN array with the classes for the OPEN selector.
 * @param {String[]} cfgRenderBudgetScenarioState.classes.CLOSED array with the classes for the CLOSED selector.
 * @param {String} groupId id assigned by the caller/binder for atomic operation logging.
 * 
 * @returns {Promise<{ok: boolean, error?: {message: string}}>} resolves with the result returned by loadAllTables.
 */
export async function onClickDateImportedFieldInputSelectorLoadVolumes(e, volumesTableId, tablesStates, tablesInformation, tableData, behaviors, registry, groupId, cssClasses = {}, options = {}, cfg = {}){
    // helper for the failing 
    const functionName = "onClickDateImportedFieldInputSelectorLoadVolumes";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error.'}`}});

    // stop default behavior and bubbling if we are handling a DOM event.
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    // get the target element.
    const target = e?.currentTarget ?? e?.target;
    if (!target || !(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // guard the arguments that can have a predefined value
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};         // contains additional configuration options of the field input
    cfg.render = isObject(cfg.render) ? cfg.render : {}; // contains the information related to the rendering of the field input.
    
    // get selector configs from cfg.render (no hardcoded selectors).
    let {
        fieldInputDropdownButton = {},
        fieldInputDropdownSelectBox = {}
    } = cfg.render ?? {}; 
    
    // guard selector config objects
    fieldInputDropdownButton = isObject(fieldInputDropdownButton) ? fieldInputDropdownButton : {};
    fieldInputDropdownSelectBox = isObject(fieldInputDropdownSelectBox) ? fieldInputDropdownSelectBox : {};

    // build selectors from cfg.render classes.
    const buildClassSelector = (classes, label) => {
        const validClasses = Array.isArray(classes)
            ? classes
                .filter(className => isNonEmptyString(className))
                .map(className => className.trim())
                .filter(className => className.length > 0)
            : [];
        if (validClasses.length === 0) return fail(`cfg.render.${label}.classes must contain at least one non-empty class name.`);
        return `.${validClasses.join(".")}`;
    };

    // helper to build class selectors from cfg.render and validate them.
    const dropdownButtonSelector = buildClassSelector(fieldInputDropdownButton.classes, "fieldInputDropdownButton");
    if (!isString(dropdownButtonSelector)) return dropdownButtonSelector;

    const selectBoxSelector = buildClassSelector(fieldInputDropdownSelectBox.classes, "fieldInputDropdownSelectBox");
    if (!isString(selectBoxSelector)) return selectBoxSelector;

    // find the closest selectbox and then the closest button inside/above it.
    const clickedSelectBox = target.closest(selectBoxSelector);
    if (!(clickedSelectBox instanceof HTMLElement)) return fail(`Could not resolve the dropdown selectbox using selector "${selectBoxSelector}".`);

    // get the clicked button.
    const clickedButton = clickedSelectBox.closest(dropdownButtonSelector) || clickedSelectBox.querySelector(dropdownButtonSelector);
    if (!(clickedButton instanceof HTMLElement)) return fail(`Could not resolve the dropdown option button using selector "${dropdownButtonSelector}".`);
    if (!(clickedButton instanceof HTMLButtonElement)) return fail("Resolved dropdown option element is not a button.");

    // get and validate the textcontent from the resolved button.
    let clickedTextContent = clickedButton.textContent;
    if (!isString(clickedTextContent)) return fail("textContent of the clicked dropdown button is not a string.");
    clickedTextContent = clickedTextContent.trim();
    if (clickedTextContent.length === 0) return fail("textContent of the clicked dropdown button is an empty string.");

    // parse the selected date imported from the clicked label.
    let dateImported;
    try{
        // validate the date string and store it for downstream loading.
        const dateImportedMatch = isValidMySQLDateString(clickedTextContent); 
        if (!dateImportedMatch) return fail(`Could not parse a valid date from "${clickedTextContent}".`);
        dateImported = clickedTextContent;
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadingCallbackBudgetManagementForFieldInputSelectors]: ${err?.message ?? 'Error converting the dateImported into a valid format.'}`
            }
        }
    }

    // add the variable to the tablesStates
    tablesStates.dateImported = dateImported;

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    try{
        console.log(`Loading volumes for date imported ${dateImported}...`);
        // load all the tables.
        await unwrap(loadVolumesTable(
            dateImported,
            volumesTableId,
            tablesStates,
            tableData,
            tablesInformation,
            behaviors,
            registry,
            groupId,
            cssClasses,
            options
        ));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickDateImportedFieldInputSelectorLoadVolumes]: ${err?.message ?? 'Error while loading the volumes table.'}`
            }
        };
    }; 

    return {ok: true};
};


/**
 * Renders the budget scenario selector input field and binds the dropdown interactions to it.
 *
 * Function reads the 'IdBudget' and 'Name' columns from the table stored in tablesStates under budgetScenariosTableId
 * and uses them to build the dropdown option labels in the form "${IdBudget} ${Name}". Both column names are fixed
 * because they map directly to the SQL table definition. The budget scenarios table must be loaded into tablesStates
 * before calling this function, otherwise it will fail.
 *
 * Steps performed:
 * 1) Validates all parameters and resolves the container HTML element.
 * 2) Checks that the budgetScenariosTable has the required 'IdBudget' and 'Name' columns.
 * 3) Builds a dictionary { IdBudget: Name } filtered to rows where IdBudget is numeric and Name is a non-empty string.
 * 4) Derives renderingFieldInputNames as "${IdBudget} ${Name}" labels from the dictionary.
 * 5) Removes any previously rendered input field from the container (identified via cfg.render.fieldInput.id).
 * 6) Renders the input field with renderingFieldInputNames as dropdown options using renderInputFieldManually.
 * 7) Appends the rendered input field to the container.
 * 8) Binds the field input events defined in cfg.events via bindFieldInput.
 *
 * @param {String} containerId id of the HTML container element where the input field should be rendered.
 * @param {String} targetTableId id of the table in tablesStates that will be loaded when a scenario is selected.
 * @param {String} budgetScenariosTableId id of the table in tablesStates that holds the budget scenario data (must have 'IdBudget' and 'Name' columns).
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...).
 * @param {object} tableData object that carries the hierarchical data from the tables (which ones are bases, which ones are views...).
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic ones.
 * @param {Object} cfg configuration object used to drive the rendering and binding.
 * @param {Object} cfg.render rendering configuration forwarded to renderInputFieldManually.
 * @param {String} cfg.render.fieldInput.id id of the previously rendered input field element to remove before re-rendering.
 * @param {Object} cfg.dynamics dynamics configuration (toggling icon rotation, closing the dropdown, etc.).
 * @param {Boolean} cfg.dynamics.bindInputWritingEnabled if true, the input field will be able to trigger events on writing (default: true).
 * @param {Object} cfg.events event bindings forwarded to bindFieldInput.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function renderDateImportedSelector(containerId, importationDatesTableId, tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the fail
    const functionName = `renderDateImportedSelector`;
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error'}`}});

    // guard and validate the parameters
    // strings first
    if (!isString(containerId)) return fail("containerId must be a string.");
    if (!isString(importationDatesTableId)) return fail("importationDatesTableId must be a string.");
    // trim for safety
    containerId = containerId.trim();
    importationDatesTableId = importationDatesTableId.trim();
    // check the length
    if (containerId.length === 0) return fail("containerId must be a non-empty string.");
    if (importationDatesTableId.length === 0) return fail("importationDatesTableId must be a non-empty string.");

    // get the container from containerId
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);
    
    // check the rest of the parameters
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!(importationDatesTableId in tablesStates) || !(`Init${importationDatesTableId}` in tablesStates)) return fail(`tablesStates does not have "${importationDatesTableId}" as a key.`);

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

    // get the date importations table from the tablesStates using the dateImportationsTableId
    const dateImportationsTable = tablesStates[importationDatesTableId];
    // check if it's a valid arquero table
    if (!isNonEmptyArqueroTable(dateImportationsTable)) return fail("The date importations table is not a valid arquero table or is empty.");

    // get the array with the date importation names from the date importations table, we will use it to render the dropdown menu of the input field.
    const dateImportationColumns = dateImportationsTable.columnNames();

    // check that it has the columnNames required DateImported.
    if (!dateImportationColumns.includes("DateImported")) {
        return fail("The date importations table must have 'DateImported' column to render the selector.");
    }

    // build a dictionary { id: Name } keeping only entries where id is numeric and Name is a non-empty string.
    const allImportationDates = 
        dateImportationsTable
            .objects()
            .filter(row => isNonEmptyString(row["DateImported"]) || isDate(row["DateImported"]))
            .map(row => row["DateImported"]);
    
    let allImportationDatesNormalized;

    try{
        allImportationDatesNormalized = new Set(
            allImportationDates.map((dateValue) => {
                if (isDate(dateValue)) return normalizeDateToMySQLString(dateValue);
                if (!isNonEmptyString(dateValue)) return null;

                const trimmedDate = dateValue.trim();
                if (isValidMySQLDateString(trimmedDate)) return trimmedDate;

                const parsedDate = new Date(trimmedDate);
                return isDate(parsedDate) ? normalizeDateToMySQLString(parsedDate) : null;
            })
        );

        // convert to an array back again.
        allImportationDatesNormalized = [...allImportationDatesNormalized].filter(isNonEmptyString); 

    }catch(err){
        return fail(`Error caught in [${functionName}]: ${err?.message ?? "Error normalizing the date importations."}`);
    }

    // check if we have at least one valid entry to render in the dropdown menu
    if (allImportationDatesNormalized.length === 0) return fail("The date importations table does not have enough dates to render in the dropdown menu.");

    // make the rendering and appending to the container process of the field input.
    try{
        const existingFieldInputId = isString(cfg?.render?.fieldInput?.id) ? cfg.render.fieldInput.id.trim() : "";
        if (existingFieldInputId.length > 0) {
            const existingFieldInput = document.getElementById(existingFieldInputId);
            if (existingFieldInput instanceof HTMLElement && container.contains(existingFieldInput)) {
                existingFieldInput.remove();
            }
        }

        // render the input field with the scenario labels as dropdown options using the renderInputFieldManually function from the render callbacks.
        const renderedInputField = unwrapSync(renderCallbacks.renderInputFieldManually("Importation Date", allImportationDatesNormalized, cfg));
        // check it is a HTML element
        if (!(renderedInputField instanceof HTMLElement)) return fail("renderInputFieldManually did not return a valid HTML element.");

        // append the rendered input field to the container
        container.appendChild(renderedInputField);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering the input field dropdown menu."}`
            }
        }
    }

    // make the binding of the input field

    try{
        // Bind the field input events defined in cfg (dropdown option callback included).
        unwrapSync(bindFieldInput(tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, cfg));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error binding the input field."}`
            }
        };
    };


    // return ok true if it all went good
    return {ok: true};
};


