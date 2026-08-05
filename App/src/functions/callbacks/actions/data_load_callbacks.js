// Functions to make the loading of the data. 
import * as utils from "../../utils.js";
import * as renderCallbacks from "../../callbacks/actions/render_callbacks.js";
import * as aq_pipelines from "../../arquero_pipelines.js";
import * as loadOperations from "../../operations/generation/load_ops.js";
import * as gridRegistryHelpers from "../ui/grid/grid_registry_helpers.js";
import { getQueryParamsByTableId } from "../../operations/query/query_from_ops.js"; 
import { initTableUI } from "../ui/init_table_ui.js"; 
import { isObject, isNumeric, isNonEmptyString, isBoolean, isString, isArqueroTable, resolveElementSpecificOptions } from "../../utilities/type_utilities.js";
import { purgeOpsByTableId, getOpsByKindTableId, getCommitableOperations } from "../../utilities/operation_utilities.js"; 
import { commitPendingMutableOpsForTable } from "./commit_callbacks.js";

import { allMutableOperationTypes } from "../../operations/generation/all_operation_types.js";

import { runTableHooks } from "../../utilities/hook_utilities.js";


export function createOperationGroupId() {
    const randomUuid = globalThis.crypto?.randomUUID?.();
    const groupId = isNonEmptyString(randomUuid) ? randomUuid : `${Date.now()}-${Math.random()}`;
    return isNonEmptyString(groupId) ? groupId.trim() : "";
}

/**
 * Runs the afterTableLoading lifecycle point and adopts a transformed table when
 * a hook returns one.
 *
 * The payload intentionally includes both generic table keys and a dynamic key
 * named after the loaded table id. For example, loading "dtBudgetQty" provides
 * ctx.table, ctx.loadedTable, and ctx.dtBudgetQty to the hook callback.
 *
 * @param {object} options shared page options.
 * @param {string} tableId table id being loaded.
 * @param {object} table Arquero table that was just loaded.
 * @param {object} payload extra runtime context for hooks.
 * @returns {Promise<{ok: true, data: object} | {ok: false, error: {message: string}}>}
 */
async function applyAfterTableLoadingHooks(options, tableId, table, payload = {}) {
    const functionName = "applyAfterTableLoadingHooks";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(tableId)) return fail("tableId must be a non-empty string.");
    tableId = tableId.trim();

    if (!isArqueroTable(table)) return fail(`loaded table for "${tableId}" must be a valid Arquero table.`);

    let hookData;
    try {
        hookData = await utils.unwrap(runTableHooks(options, tableId, "afterTableLoading", {
            ...(isObject(payload) ? payload : {}),
            table,
            loadedTable: table,
            [tableId]: table
        }));
    } catch (err) {
        return fail(err?.message ?? `Error running afterTableLoading hooks for "${tableId}".`);
    }

    if (hookData === undefined) return {ok: true, data: table};
    if (!isArqueroTable(hookData)) return fail(`afterTableLoading hook for "${tableId}" must return an Arquero table when it returns data.`);

    return {ok: true, data: hookData};
}

/**
 * Function to read a csv file, get a aqTable, render it and modify the tablesStates variable.
 * Function will assign the result of the reading to both tablesStates[tableId] and tablesStates[`Init${tableId}`].
 * Function to render the result table to HTML and assign it to its container.
 * Function will also bind functionalities to the tables via 'init_table_ui'.
 * 
 * @param {MouseEvent} e mouse event 
 * @param {string} tableId id of the table to which the renderer will convert from aqTable to HTML and link it to an element.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' buffer variable.
 * @param {object} tableData object that carries the base tables and the views. 
 * @param {object} tablesInformation object result from reading the tables_info.js, with all the info from the tables, columns, views, etc...
 * @param {object} behaviors Behaviors configuration passed through to `initTableUI`:
 *   { enabled?: boolean, profiles?: object, bindings?: Array<{ role: string, ctx?: object }> }
 * @param {object} registry Registry object passed through to `initTableUI`.
 * @param {string} groupId id of the operation group for the logging of the operations.
 * @param {object} cssClasses object that contains the classes that the renderer should apply to the table (table, thead, tbody).
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[tableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[tableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[tableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[tableId].header options for the header rendering.
 * @param {object} options[tableId].columnSelector options for the column selector rendering.
 * @param {object} options[tableId].search options for the search rendering.
 * 
 * @returns {{ok: true} | {ok:false, error: {message: `` }}} we use unwrap to get the result of the operation (data).
*/
export async function onClickLoadFromCSV(e, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const functionName = "onClickLoadFromCSV";

    // helper for fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");

    // trim table for safety
    tableId = tableId.trim();
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!('op' in tablesStates)) return fail("'op' must be a key of tablesStates.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");

    // check tableData 
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!('bases' in tableData) || !('views' in tableData)) return fail("'bases' and 'views' must be keys of tablesData.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates must have a getOpCounter function to generate operation ids.");

    // check tablesInformation 
    if (!isObject(tablesInformation)) return fail("tablesInformation must be a non-empty object.");

    // check registry
    if (!isObject(registry) || typeof registry.getGrid !== 'function') return fail("registry must be a valid standard object.");

    // guard cssClasses 
    cssClasses = isObject(cssClasses)? cssClasses : {};

    // guard options (parameter used for the configuration of the grid rendering, editable cells, etc...)
    options = isObject(options)? options : {calledFromLoader: true};

    // resolve table-specific options from mixed/global options map.
    const tableSpecificOptions = resolveElementSpecificOptions(options, tableId);
    
    // guard the called from loader
    options.calledFromLoader = isBoolean(options.calledFromLoader)? options.calledFromLoader : true;

    // check if there are pending operations of a previous table loaded and modification.
    try{
        const hasPendingOps = utils.unwrapSync(getCommitableOperations(tablesStates.op)).filter(x=> x.tableId===tableId).length > 0;
        // if pending changes, we upload them before loading the new table.
        if (hasPendingOps){
            const message = `There are pending changes for this table.`;
            const detail = "Press 'Accept' if you want to commit the performed changes to the database. \nPress 'Cancel' if you want to discard the changes and keep the database data.";
            const commitChanges = await utils.unwrap(window.api.showCommitValidationDialog(message, detail));

            if (commitChanges) await utils.unwrap(commitPendingMutableOpsForTable(e, tableId, tablesStates, tablesInformation, tableSpecificOptions));
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error checking pending operations before loading the new table.'}`
            }
        }
    }; 

    // declare the table variable
    let table;
    let filepath;
    let fileExtension;

    // declare the databaseTableName as variable out of the block to use it later for the UI implementation. 
    let databaseTableName;

    // open the dialog, read and check the table.
    try{
        // open the dialog and load the .csv of the selected table
        const res = await utils.unwrap(utils.handleCSVLoadingDialog()); 

        // get the elements from the res object returned from the load handler
        table = res?.table;
        filepath = res?.filepath;
        fileExtension = res?.fileExtension;

        // check table.
        if (!table) return { ok:false, error:{ message: `Error in [${functionName}]: User cancelled or no file selected.` } };

        // check if the table is an arquero table
        if (typeof table.columnNames !== 'function') return {ok: false, error: {message: `Error in [${functionName}]: table resulting from the [handleCSVLoadingDialog] is not an arquero table.` }};

        // if the length of the columns of the table is 0, then just return.
        const cols = table.columnNames();
        if (cols.length === 0) return {ok: false, error: {message: `Error in [${functionName}]: table resulting from the .csv filepath reading has no columns.`}};

        // check the filepath
        if (!filepath || typeof filepath !== 'string' || filepath.trim().length === 0) return {ok: false, error: {message: `Error in [${functionName}]: filepath must be a non-empty string.`}}; 

        // check the fileExtension 
        if (!fileExtension || typeof fileExtension !== 'string' || fileExtension.trim().length === 0) return {ok: false, error: {message: `Error in [${functionName}]: fileExtension must be a non-empty string.`}};

        // get the tableName from columns (if no matching columns, it will just throw)
        databaseTableName = utils.unwrapSync(utils.getTableNameFromColumns(cols, tablesInformation)); 

        // get the view to reorder the table for the rendering
        const view = tablesInformation.tables?.[databaseTableName]?.view;
        // if there is a view
        if (view) table = await utils.unwrap(aq_pipelines.reorderTableColumns(table, view)); 

        // Let table-specific hooks normalize the freshly loaded table before
        // app helper columns are rebuilt.
        table = await utils.unwrap(applyAfterTableLoadingHooks(options, tableId, table, {databaseTableName}));

        // add _id and _search columns
        table = aq_pipelines.addIdAndSearchColumnsToTable(table);

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message? err.message : 'Unknown Error.'}` }}; 
    }

    // check if what we are loading is a base table.
    if (!Object.prototype.hasOwnProperty.call(tableData.bases, tableId)) {
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: table id "${tableId}" does not appear as a base table in tableData.`
            }
        }; 
    };

    // get the containerId from the base table (tableData.bases[tableId]), property checked before. 
    let containerTableId = tableData.bases[tableId].containerId; 

    // check containerId
    if (!containerTableId || typeof containerTableId !== 'string'){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: containerTableId must be a valid string.`
            }
        };
    }; 

    // get the container table id
    containerTableId = containerTableId.trim(); 

    // check the container table id 
    if (containerTableId.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: containerTableId must be a non-empty string (either the real containerId OR 'no-render' if the table is not rendered in the DOM).`
            }
        };
    }; 

    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        utils.unwrapSync(purgeOpsByTableId(tablesStates, tableId, tableData, {has: true, keepLoadOps: true}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };

    // log operation
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // get the opId 
    const opId = tablesStates.getOpCounter();
    // check it is a numeric value 
    if (!isNumeric(opId)) return fail("opId must be a numeric value.");

    // get the operation
    const op = loadOperations.makeFileLoadOperation(groupId, opId,filepath, fileExtension, tableId, containerTableId, databaseTableName, false); 
    if (op) tablesStates.op.push(op);

    // upload the tablesStates
    tablesStates[tableId] = table;
    tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;

    // Rendering. 
    try{
        // guard the table classes safely 
        const tableClasses = cssClasses?.classesTable?? {}; 

        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));
                
        // render grid to container
        utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerTableId, tableId, tableData, registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        utils.unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: table, baseTableId: tableId, operationBuffer: tablesStates.op, tableData, registry, tableClasses, options})); 
        

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message?? `Error rendering the table to its containerTableId "${containerTableId}".`}` }}; 
    }

    // initialize the table UI & bind functionalities to the tables (base and views).
    try{
        await utils.unwrap(initTableUI({tableId, containerTableId, tablesStates, tablesInformation, tableData, baseTableId: tableId, registry, options, behaviors, context: "Load from CSV"}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error initializing the UI of the table."}`
            }
        }; 
    }

    return {ok: true};
}; 


/**
 * Function to read an excel file, get a aqTable, render it and modify the tablesStates variable.
 * Function will assign the result of the reading to both tablesStates[tableId] and tablesStates[`Init${tableId}`].
 * Function to render the result table to HTML and assign it to its container.
 * Function will also bind functionalities to the tables via 'init_table_ui'.
 * 
 * @param {MouseEvent} e mouse event 
 * @param {string} tableId id of the table to which the renderer will convert from aqTable to HTML and link it to an element.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' buffer variable.
 * @param {object} tableData object that carries the base tables and the views. 
 * @param {object} tablesInformation object result from reading the tables_info.js, with all the info from the tables, columns, views, etc...
 * @param {object} behaviors Behaviors configuration passed through to `initTableUI`:
 *   { enabled?: boolean, profiles?: object, bindings?: Array<{ role: string, ctx?: object }> }
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {string} groupId id of the operation group for the logging of the operations.
 * @param {object} cssClasses object that contains the classes that the renderer should apply to the table (table, thead, tbody).
 * @param {object} options object that may contain configurations options ---> {calledFromLoader : true/false, columns: {'colName': {'editable':'true'}} with possible column specifications.
 * @returns {{ok: true} | {ok:false, error: {message: `` }}} we use unwrap to get the result of the operation (data).
*/
export async function onClickLoadFromExcel(e, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const functionName = "onClickLoadFromExcel";

    // helper for fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});
    
    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");

    // trim table for safety
    tableId = tableId.trim();
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!('op' in tablesStates)) return fail("'op' must be a key of tablesStates.");
    if (!Array.isArray(tablesStates.op)) return fail("tableStates.op must be an array.");

    // check tableData 
    if (!isObject(tableData)) return fail("tableData must be an object."); 
    if (!('bases' in tableData) || !('views' in tableData)) return fail("'bases' and 'views' must be keys of tablesData.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);

    // check tablesInformation 
    if (!isObject(tablesInformation)) return fail("tablesInformation must be a non-empty object."); 

    // check registry 
    if (!isObject(registry) || typeof registry.getGrid !== 'function') return fail("registry must be a valid standard object.");

    // guard cssClasses 
    cssClasses = isObject(cssClasses)? cssClasses : {};

    // guard options (parameter used for the configuration of the grid rendering, editable cells, etc...)
    options = isObject(options)? options : {calledFromLoader: true};

    // resolve table-specific options from mixed/global options map.
    const tableSpecificOptions = resolveElementSpecificOptions(options, tableId);

    // guard the called from loader
    options.calledFromLoader = isBoolean(options.calledFromLoader)? options.calledFromLoader : true;
    
    // check if there are pending operations of a previous table loaded and modification.
    try{
        const hasCommitOps = utils.unwrapSync(getCommitableOperations(tablesStates.op)).filter(op => op.tableId === tableId).length > 0;
        // if pending changes, we upload them before loading the new table.
        if (hasCommitOps){
            const message = `There are pending changes for this table.`;
            const detail = "Press 'Accept' if you want to commit the performed changes to the database. \nPress 'Cancel' if you want to discard the changes and keep the database data.";
            const commitChanges = await utils.unwrap(window.api.showCommitValidationDialog(message, detail));

            if (commitChanges) await utils.unwrap(commitPendingMutableOpsForTable(e, tableId, tablesStates, tablesInformation, tableSpecificOptions));
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error checking pending operations before loading the new table.'}`
            }
        }
    }; 


    // declare the table variable
    let table;
    let filepath;
    let fileExtension;

    // declare the databaseTableName as variable out of the block to use it later for the UI implementation. 
    let databaseTableName;

    // open the dialog, read and check the table.
    try{
        // open the dialog and load the .xlsx of the selected table
        const res = await utils.unwrap(utils.handleExcelLoadingDialog()); 

        // get the elements from the res object returned from the load handler
        table = res?.table;
        filepath = res?.filepath;
        fileExtension = res?.fileExtension;

        // check table.
        if (!table) return { ok:false, error:{ message: `Error in [${functionName}]: User cancelled or no file selected.` } };

        // check if the table is an arquero table
        if (typeof table.columnNames !== 'function') return {ok: false, error: {message: `Error in [${functionName}]: table resulting from the [handleExcelLoadingDialog] is not an arquero table.` }};

        // if the length of the columns of the table is 0, then just return.
        const cols = table.columnNames();
        if (cols.length === 0) return {ok: false, error: {message: `Error in [${functionName}]: table resulting from the .xlsx filepath reading has no columns.`}};

        // check the filepath
        if (!filepath || typeof filepath !== 'string' || filepath.trim().length === 0) return {ok: false, error: {message: `Error in [${functionName}]: filepath must be a non-empty string.`}}; 

        // check the fileExtension 
        if (!fileExtension || typeof fileExtension !== 'string' || fileExtension.trim().length === 0) return {ok: false, error: {message: `Error in [${functionName}]: fileExtension must be a non-empty string.`}};

        // get the tableName from columns (if no matching columns, it will just throw)
        databaseTableName = utils.unwrapSync(utils.getTableNameFromColumns(cols, tablesInformation)); 

        // get the view to reorder the table for the rendering
        const view = tablesInformation.tables?.[databaseTableName]?.view;
        // if there is a view
        if (view) table = await utils.unwrap(aq_pipelines.reorderTableColumns(table, view)); 

        // Let table-specific hooks normalize the freshly loaded table before
        // app helper columns are rebuilt.
        table = await utils.unwrap(applyAfterTableLoadingHooks(options, tableId, table, {databaseTableName}));

        // add _id and _search columns
        table = aq_pipelines.addIdAndSearchColumnsToTable(table);

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message? err.message : 'Unknown Error.'}` }}; 
    }

    // check if the tableId is in tableData.bases.
    if (!Object.prototype.hasOwnProperty.call(tableData.bases, tableId)) {
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: table id "${tableId}" does not appear as a base table in tableData.`
            }
        }; 
    };

    // get the containerId from the base table (tableData.bases[tableId])
    let containerTableId = tableData.bases[tableId].containerId; 

    // check containerId
    if (!containerTableId || typeof containerTableId !== 'string'){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: containerTableId must be a valid string.`
            }
        };
    }; 

    // get the container table id
    containerTableId = containerTableId.trim(); 

    // check the container table id 
    if (containerTableId.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: containerTableId must be a non-empty string (either the real containerId OR 'no-render' if the table is not rendered in the DOM).`
            }
        };
    }; 

    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        utils.unwrapSync(purgeOpsByTableId(tablesStates, tableId, tableData, {has: true, keepLoadOps: true}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };

    // log operation
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // get the opId 
    const opId = tablesStates.getOpCounter();
    // check it is a numeric value 
    if (!isNumeric(opId)) return fail("opId must be a numeric value.");

    // get the operation
    const op = loadOperations.makeFileLoadOperation(groupId, opId, filepath, fileExtension, tableId, containerTableId, databaseTableName, false); 
    if (op) tablesStates.op.push(op);

    // upload the tablesStates
    tablesStates[tableId] = table;
    tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;

    // Rendering. 
    try{

        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));
        
        // render base table grid
        utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerTableId, tableId, tableData, registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        utils.unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: table, baseTableId: tableId, operationBuffer: tablesStates.op, tableData, registry, options})); 
        
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message?? `Error rendering the table to its containerTableId "${containerTableId}".`}`
            }
        }; 
    }

    // initialize the table UI & bind functionalities to the tables (base and views).
    try{
        await utils.unwrap(initTableUI({tableId, containerTableId, tablesStates, tablesInformation, tableData, baseTableId: tableId, registry, options, behaviors, context: "Load from Excel"}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error initializing the UI of the table."}`
            }
        }; 
    }

    return {ok: true};
}; 


/**
 * Function to read a table from the database after the click of a button.
 * 
 * Conditions for the function to work:
 * 1. The textContent of the element that is usually clicked, has to be either the alias of a database tableName or the name itself.
 * 2. TablesInformation should have the possible names of the tables that can be read.
 * 3. tableData has the bases and views tables. containerId will be grasped from here. 
 * 4. tableId should be a non-empty string to assign it to the table element.
 * 
 * Example of the dropdown menu where this function can be implemented
 * 
 * - load
 * -- loadCSV
 * -- loadExcel
 * -- loadDatabase
 * --- RSA 
 * --- Stellantis
 * --- Master
 * 
 * (RSA, Stellantis and Master are alises of the real database tableNames, RSALinkTable, StellantisLinkTable, etc... This aliases appear in tablesInformation).
 * The textContent of the subMenu items where we should click, is the alias of the database tablename.
 * 
 * @param {MouseEvent} e Mouse Event (comming from the click generally).
 * @param {string} tableId id of the table that we are loading (should be part of the bases).
 * @param {object} tablesStates object that carries the state of the tables and the operation buffer logging.
 * @param {object} tableData object that carries the base tables and the views. 
 * @param {object} tablesInformation object that carries the information of the tables, columns, types and even aliases of the tables.
 * @param {object} behaviors Behaviors configuration passed through to `init_table_UI`
 *   { enabled?: boolean, profiles?: object, bindings?: Array<{ role: string, ctx?: object }> }
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {string} groupId id of the operation group for the logging of the operations.
 * @param {object} cssClasses object that carries the classes that will be assigned to the table when rendering. (thead, table, tbody)
 * @param {object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[tableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[tableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[tableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[tableId].header options for the header rendering.
 * @param {object} options[tableId].search options for the search rendering.
 * @param {object} options[tableId].columnSelector options for the column selector rendering.
 * @returns {{ok: true} | {ok:false, error: {message: `` }}} we use unwrap to get the result of the operation (data).
*/
export async function onClickSubMenuLoadFromDatabase(e, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const functionName = "onClickSubMenuLoadFromDatabase";
    // helper for the fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? "Unknown error."}`}});

    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");

    // trim tableId for consistency
    tableId = tableId.trim();

    // check the length
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");

    // check if tableData is an object
    if (!isObject(tableData)){
        return fail("tableData must be an object.");
    }; 

    // check if 'bases' or 'views' are in tableData
    if (!('bases' in tableData) || !('views' in tableData)){
        return fail("tableData must contain 'bases' and 'views' as keys.");
    };

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== 'function') return fail("tablesStates does not have the standard function, it must have an 'op' array and a 'getOpCounter' function.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);

    // check if tablesStates operation also exists
    if (!(`op` in tablesStates)) return fail("tablesStates.op does not exist.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");

    // check tables information
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");

    // check if what we are loading is a base table.
    if (!Object.prototype.hasOwnProperty.call(tableData.bases, tableId)) return fail(`table id "${tableId}" does not appear as a base table in tableData.`);


    // check registry
    if (!isObject(registry) || typeof registry.getGrid !== 'function') return fail("registry must be a valid standard object.");

    // get the containerId from the base table (tableData.bases[tableId])
    let containerTableId = tableData.bases[tableId].containerId; 

    // check containerId
    if (!containerTableId || typeof containerTableId !== 'string') return fail("containerTableId must be a valid string.");
            

    // get the container table id
    containerTableId = containerTableId.trim(); 

    // check the container table id 
    if (containerTableId.length === 0) return fail("containerTableId must be a non-empty string (either the real containerId OR 'no-render' if the table is not rendered in the DOM).");

    // get the aliasName from the textContent of the clicked element.
    const clickedElement = e?.currentTarget;
    
    // element checks
    if (!(clickedElement instanceof HTMLElement)) return {ok: false, error: {message: `Error in [${functionName}]: e.currentTarget must the an HTMLElement.`}};

    // get the textContent
    const aliasName = (clickedElement.textContent ?? "").trim();

    // check textContent
    if (aliasName.length === 0) return {ok: false, error: {message: `Error in [${functionName}]: aliasName must be a non-empty string.`}};
    
    // guard cssClasses
    cssClasses = isObject(cssClasses)? cssClasses : {}; 

    // guard options
    options = isObject(options)? options : {calledFromLoader: true};

    // resolve table-specific options from mixed/global options map.
    const tableSpecificOptions = resolveElementSpecificOptions(options, tableId);

    // check if there are pending operations of a previous table loaded and modification.
    try{
         const hasPendingOps = utils.unwrapSync(getCommitableOperations(tablesStates.op)).filter(x=> x.tableId===tableId).length > 0;
        // if pending changes, we upload them before loading the new table.
        if (hasPendingOps){
            const message = `There are pending changes for this table.`;
            const detail = "Press 'Accept' if you want to commit the performed changes to the database. \nPress 'Cancel' if you want to discard the changes and keep the database data.";
            const commitChanges = await utils.unwrap(window.api.showCommitValidationDialog(message, detail));

            if (commitChanges) await utils.unwrap(commitPendingMutableOpsForTable(e, tableId, tablesStates, tablesInformation, tableSpecificOptions));
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error checking commitable operations before loading the new table.'}`
            }
        }
    }; 


    // define the database name of the variable
    let databaseTableName;
    // define the table as well
    let table;
    try{
        // get the databaseName
        databaseTableName = utils.toDbTableName(aliasName, tablesInformation.aliases);
        
        // check databaseName
        if (!databaseTableName || typeof databaseTableName !== 'string') return fail("databaseTableName must be a string.");
        if (databaseTableName.trim().length === 0) return fail("databaseTableName must be a non-empty string.");

        // load table from database (this returns an aq.Table thanks to unwrap)
        // no need to check table later because the handling already checks if it is an arquero table
        table = await utils.unwrap(utils.handleDatabaseLoadingDialogFromTableName(databaseTableName, tableSpecificOptions));

        // get the view to reorder the table for the rendering
        const view = tablesInformation.tables?.[databaseTableName]?.view;
        // if there is a view
        if (view) table = await utils.unwrap(aq_pipelines.reorderTableColumns(table, view)); 

        // Let table-specific hooks normalize the freshly loaded table before
        // app helper columns are rebuilt.
        table = await utils.unwrap(applyAfterTableLoadingHooks(options, tableId, table, {databaseTableName}));

        // add _id and _search columns
        table = aq_pipelines.addIdAndSearchColumnsToTable(table);

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error somewhere in the reading and rendering process."}` }}; 
    }

    // check if the table is a valid arquero table
    if (!table || typeof table.columnNames !== 'function') return fail("table resulting from the [handleDatabaseLoadingDialog] is not an arquero table.");

    // Purge posible operations of previous tables.
    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        utils.unwrapSync(purgeOpsByTableId(tablesStates, tableId, tableData, {has: true, keepLoadOps: true}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };

    // log the operation
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // create the opId 
    const opId = tablesStates.getOpCounter();
    // check the opId 
    if (!isNumeric(opId)) return fail("generated opId is not a number.");

    // load the loading operation (since it will be only one operation, we can simply push it).
    const op = loadOperations.makeDatabaseLoadOperationFromTableName(groupId, opId, tableId, containerTableId, databaseTableName);
    if (op) tablesStates.op.push(op); 

    // upload the tablesStates
    tablesStates[tableId] = table;
    tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;

    // add that if the RENDER is false, just DONT RENDER ANY OF THIS.

    // Rendering. 
    try{
        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));
        
        // render base table grid
        utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerTableId, tableId, tableData, registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        utils.unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: table, baseTableId: tableId, operationBuffer: tablesStates.op, tableData, registry, options})); 

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message?? `Error in the rendering process of [renderBaseTable] or [renderDerivedViewsForBaseTable]".`}`
            }
        }; 
    };

    // initialize the table UI & bind functionalities to the tables (base and views).
    try{
        await utils.unwrap(initTableUI({tableId, containerTableId, tablesStates, tablesInformation, tableData, baseTableId: tableId, registry, options, behaviors, context: "Load from DB"}));
    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error initializing the table UI and functionality application."}`}};
    }

    return {ok: true};
}


/**
 * Function to download a table to .xlsx
 * Function will open the dialog for where to save the file.
 * 
 * @param {MouseEvent} e mouse event 
 * @param {string} tableId id of the table to which the renderer will convert from aqTable to HTML and link it to an element.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' buffer variable.
 * @param {object} tablesInformation object result from the reading of 'tables_info.js', has the information of the tables, columns, views...
 * @returns downloads the table to .csv and mutates the tablesStates variable. 
 */
export async function onClickDownloadToExcel(e, tableId, tablesStates, tablesInformation){
    console.log("onClickDownloadToExcel called with tableId:", tableId);
    const functionName = "onClickDownloadToExcel";

    // helper function for the return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? "Unknown error."}`}});

    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");
    
    // trim tableId for safety
    tableId = tableId.trim();
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");

    // check tablesStates
    if (!tablesStates || typeof tablesStates !== 'object') return fail("tablesStates must be an object.");
    if (!(`op` in tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a non-empty array.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);

    // check tablesInformation
    if (!tablesInformation || typeof tablesInformation !== 'object') return fail("tablesInformation must be an object.");

    // get the table from the tablesStates
    const table = tablesStates[tableId];

    // check if table is actually present
    if (!table) return fail(`tablesStates[${tableId}] is not defined.`);

    // check if it is an arquero table
    if (typeof table?.columnNames !== "function") return fail(`tablesStates[${tableId}] must be an arquero table.`);

    // get the cols
    const cols = table.columnNames(); 
    // check cols
    if (!cols || !(Array.isArray(cols)) || cols.length === 0) return fail("cols must be a non-empty array.");

    // open the dialog, read and check the table
    try{
        // open the dialog and load the .xlsx of the selected table (returns the filepath)
        const {filepath, fileExtension} = await utils.unwrap(utils.handleExcelDownloadingDialog(table)); 

        // check the filepath
        if (!filepath || typeof filepath !== 'string' || filepath.trim().length === 0) return fail(`"filepath" must be a non-empty string.`);

        // get the database tablename
        const databaseTableName = utils.unwrapSync(utils.getTableNameFromColumns(cols, tablesInformation)); 

        // generate the groupId
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

        // get the opId for the operation
        const opId = tablesStates.getOpCounter();
        // check the opId as a number
        if (!isNumeric(opId)) return fail("generated opId is not a number.");

        // get the operation
        const op = loadOperations.makeFileDownloadOperation(groupId, opId, filepath, fileExtension, tableId, databaseTableName); 
        if (op) tablesStates.op.push(op);
        
        // for now, we wont update tableStates after the downloading of the table
        // upload the tablesStates 
        // tablesStates[tableId] = table;
        // tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message? err.message : 'Unknown Error.'}` }}; 
    }

    return {ok: true};
}; 





/**
 * Function to download a table to .csv
 * Function will open the dialog for where to save the file.
 * 
 * @param {MouseEvent} e mouse event 
 * @param {string} tableId id of the table to which the renderer will convert from aqTable to HTML and link it to an element.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' buffer variable.
 * @param {object} tablesInformation object result from the reading of 'tables_info.js', has the information of the tables, columns, views...
 * @returns downloads the table to .csv and mutates the tablesStates variable. 
 */
export async function onClickDownloadToCSV(e, tableId, tablesStates, tablesInformation){
    const functionName = "onClickDownloadToCSV";

    // helper function for the return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? "Unknown error."}`}});

    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");

    // trim tableId for safety
    tableId = tableId.trim();
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");

    // check tablesStates
    if (!tablesStates || typeof tablesStates !== 'object') return fail("tablesStates must be an object.");
    if (!(`op` in tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a non-empty array.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);

    // check tablesInformation
    if (!tablesInformation || typeof tablesInformation !== 'object') return fail("tablesInformation must be an object.");

    // get the table from the tablesStates
    const table = tablesStates[tableId];

    // check if table is actually present
    if (!table) return fail(`tablesStates[${tableId}] is not defined.`);

    // check if it is an arquero table
    if (typeof table?.columnNames !== "function") return fail(`tablesStates[${tableId}] must be an arquero table.`);

    // get the cols
    const cols = table.columnNames(); 
    // check cols
    if (!cols || !(Array.isArray(cols)) || cols.length === 0) return fail("cols must be a non-empty array.");

    // open the dialog, read and check the table
    try{
        // open the dialog and load the .csv of the selected table (returns the filepath)
        const {filepath, fileExtension} = await utils.unwrap(utils.handleCSVDownloadingDialog(table)); 

        // check the filepath
        if (!filepath || typeof filepath !== 'string' || filepath.trim().length === 0) return fail(`"filepath" must be a non-empty string.`);

        // get the database tablename
        const databaseTableName = utils.unwrapSync(utils.getTableNameFromColumns(cols, tablesInformation)); 

        // generate the groupId
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

        // make the opId
        const opId = tablesStates.getOpCounter();
        // check the value as a number
        if (!isNumeric(opId)) return fail("generated opId is not a number.");

        // get the operation
        const op = loadOperations.makeFileDownloadOperation(groupId, opId, filepath, fileExtension, tableId, databaseTableName); 
        if (op) tablesStates.op.push(op);
        
        // for now, we wont update tableStates after the downloading of the table
        // upload the tablesStates 
        // tablesStates[tableId] = table;
        // tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message? err.message : 'Unknown Error.'}` }}; 
    }

    return {ok: true};
}; 


/**
 * Function to load tables manually from the database.
 * Function allows to load, render and apply functionality to a table directly from the renderer without loading buttons.
 * 
 * NOTA: Function will be usually called in an normal way (without applyFunctionlities) because applyFunctionality checks for the presence of 
 * the id in the DOM as an HTMLElement, the table won't be an  element before rendering, so the table won't be loaded. I don't want to add more
 * parameters to the function. 
 * 
 * @param {String} realDatabaseTableName name of the table that we want to load (in the database) 
 * @param {String} tableId id of the baseTable (key in the tablesStates) that want to assign the table to.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...) 
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {string} groupId id of the operation group for the logging of the operations.
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu). 
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[targetTableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[targetTableId].header options for the header rendering.
 * @param {object} options[targetTableId].columnSelector options for the column selector rendering.
 * @param {object} options[targetTableId].search options for the search rendering.
 * 
 * @returns {{ok: true} | {ok:false, error: {message: `` }}} we use unwrap to get the result of the operation (data).
 * 
 */
export async function manualDatabaseLoadFromTableName(databaseTableName, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    // define the functionName 
    const functionName = "manualDatabaseLoadFromTableName";

    // helper function for the fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? "Unknown error."}`}});

    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");

    // check groupId
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();
    
    // trim tableId for consistency
    tableId = tableId.trim();
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");

    // check tableName
    if (!databaseTableName || typeof databaseTableName !== 'string') return fail("databaseTableName must be a string.");

    // normalize tableName without mutating the input parameter
    const normalizedDatabaseTableName = databaseTableName.trim();

    // check tableName
    if (normalizedDatabaseTableName.length === 0) return fail("databaseTableName must be a non-empty string.");

    // check if tableData is an object
    if (!isObject(tableData)){
        return fail("tableData must be an object.");
    }; 

    // check if 'bases' or 'views' are in tableData
    if (!('bases' in tableData) || !('views' in tableData)) return fail("tableData must contain 'bases' and 'views' as keys.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);

    // check if tablesStates operation also exists
    if (!(`op` in tablesStates)) return fail("tablesStates.op does not exist.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");

    // check tables information
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");

    // check if what we are loading is a base table.
    if (!Object.prototype.hasOwnProperty.call(tableData.bases, tableId)) return fail(`table id "${tableId}" does not appear as a base table in tableData.`);

    // check registry with all methods required by init/render/destroy helpers.
    if (
        !isObject(registry) ||
        typeof registry.getGrid !== 'function' ||
        typeof registry.getGridUnsafe !== 'function' ||
        typeof registry.setGrid !== 'function' ||
        typeof registry.destroyGrid !== 'function'
    ) return fail("registry must provide getGrid/getGridUnsafe/setGrid/destroyGrid methods.");

    // get the containerId from the base table (tableData.bases[tableId])
    let containerTableId = tableData.bases[tableId].containerId; 

    // check containerId
    if (!containerTableId || typeof containerTableId !== 'string') return fail("containerTableId must be a valid string.");

    // get the container table id
    containerTableId = containerTableId.trim(); 

    // check the container table id 
    if (containerTableId.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: containerTableId must be a non-empty string (either the real containerId OR 'no-render' if the table is not rendered in the DOM).`
            }
        };
    }; 

    // get the tableClasses, safety check
    cssClasses = isObject(cssClasses)? cssClasses : {}; 

    // guard options 
    options = isObject(options)? options : {calledFromLoader: true};

    // get the table specific options
    const tableSpecificOptions = resolveElementSpecificOptions(options, tableId);

    // define the final database tablename
    let realDatabaseTableName;

    // define the table as well
    let table, isView = false, viewCfg; 
    try{
        // get the databaseName
        realDatabaseTableName = utils.toDbTableName(normalizedDatabaseTableName, tablesInformation.aliases);

        // check databaseName
        if (!realDatabaseTableName || typeof realDatabaseTableName !== 'string') return fail("databaseTableName must be a string.");
        if (realDatabaseTableName.trim().length === 0) return fail("databaseTableName must be a non-empty string.");

        // check if it is a table or if it is a view
        isView = isBoolean(tablesInformation.tables?.[realDatabaseTableName]?.isView)? tablesInformation.tables[realDatabaseTableName].isView : false;

        // if is a view, we load the table from the view configuration, otherwise, we load it directly from the database.
        if (isView) {
            // get the cfg for the view
            viewCfg = tablesInformation.tables?.[realDatabaseTableName]?.viewCfg;
            // validate if it is an object
            if (!isObject(viewCfg)) return fail("The viewCfg for the view that you are trying to load is not an object or it does not exist, it is necessary to have it to load views.");

            // read the table from the config.
            table = await utils.unwrap(utils.handleDatabaseLoadingDialogFromCfg(viewCfg, tableSpecificOptions));

        } else {
            // load table from database (this returns an aq.Table thanks to unwrap)
            // no need to check table later because the handling already checks if it is an arquero table 
            table = await utils.unwrap(utils.handleDatabaseLoadingDialogFromTableName(realDatabaseTableName, tableSpecificOptions));
        }

        // get the view to reorder the table for the rendering
        const columnView = tablesInformation.tables?.[realDatabaseTableName]?.view;
        // if there is a view
        if (columnView) table = await utils.unwrap(aq_pipelines.reorderTableColumns(table, columnView)); 

        // Let table-specific hooks normalize the freshly loaded table before
        // app helper columns are rebuilt.
        table = await utils.unwrap(applyAfterTableLoadingHooks(options, tableId, table, {
            databaseTableName: realDatabaseTableName,
            isView,
            viewCfg
        }));

        // add _id and _search columns
        table = aq_pipelines.addIdAndSearchColumnsToTable(table);

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error somewhere in the reading and rendering process."}` }}; 
    }

    // check if the table is a valid arquero table
    if (!table || typeof table.columnNames !== 'function') return fail(`table resulting from the [handleDatabaseLoadingDialogFromTableName] is not an arquero table.`);


    // Purge posible operations of previous tables.
    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        utils.unwrapSync(purgeOpsByTableId(tablesStates, tableId, tableData, {has: true, keepLoadOps: true}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };

    // log the operation

    // create the opId
    const opId = tablesStates.getOpCounter();
    // validate if it is a number
    if (!isNumeric(opId)) return fail("generated opId is not a number.");

    // log with matching operation kind to keep replay/history coherent.
    const op = isView
        ? loadOperations.makeDatabaseLoadOperationFromCfg(groupId, opId, tableId, containerTableId, realDatabaseTableName, viewCfg)
        : loadOperations.makeDatabaseLoadOperationFromTableName(groupId, opId, tableId, containerTableId, realDatabaseTableName);
    if (op && Number.isFinite(op.opId)) tablesStates.op.push(op); 

    console.log(`Operation logged for loading table "${realDatabaseTableName}" into tableId "${tableId}":`);
    console.log(op);

    // upload the tablesStates
    tablesStates[tableId] = table;
    tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;


    // Rendering. 
    try{
        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));
        
        // render base table grid
        utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerTableId, tableId, tableData, registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        utils.unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: table, baseTableId: tableId, operationBuffer: tablesStates.op, tableData, registry, options})); 
        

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

        await utils.unwrap(initTableUI({tableId, containerTableId, tablesStates, tablesInformation, tableData, baseTableId: tableId, registry, behaviors, options, context: "Load from DB"}));
    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error initializing the table UI and functionality application."}`}}; 
    }

    return {ok: true};
}; 



/**
 * Function to be able to load a table directly from a query, this is useful for the complex queries that may not be supported by the current
 * query handler for the dynamicSelect function from configuration. 
 * 
 * NOTA: Function will be usually called in an normal way (without applyFunctionlities) because applyFunctionality checks for the presence of 
 * the id in the DOM as an HTMLElement, the table won't be an  element before rendering, so the table won't be loaded. I don't want to add more
 * parameters to the function. 
 * 
 * NOTA: Function directly expects a query as a String, not queryParams-> {sql, params} 
 * 
 * @param {String | {sql: string, params: Array}} queryParams String that contains the SQL query to execute in the database and load the resulting table. 
 * @param {String} tableId id of the baseTable (key in the tablesStates) that want to assign the table to.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...) 
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {string} groupId id of the operation group for the logging of the operations.
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu). 
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[targetTableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[targetTableId].header options for the header rendering.
 * @param {object} options[targetTableId].columnSelector options for the column selector rendering.
 * @param {object} options[targetTableId].search options for the search rendering.
 * 
 * @returns {{ok: true} | {ok:false, error: {message: `` }}} we use unwrap to get the result of the operation (data).
 */
export async function manualDatabaseLoadFromQuery(queryParams, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const functionName = "manualDatabaseLoadFromQuery";
    // helper function for the fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? "Unknown error."}`}});

    // normalized query object for execution/logging compatibility
    let normalizedQueryParams;

    // check groupId
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // check queryParams
    if (!queryParams || (!isString(queryParams) && !isObject(queryParams)) ) return fail("queryParams must be a string or an object."); 

    // if queryParams is a String
    if (isString(queryParams)){
        // trim for safety
        queryParams = queryParams.trim();
        // check the length
        if (queryParams.length === 0) return fail("query must be a non-empty string.");

        // normalize for operation replay (expects {sql, params})
        normalizedQueryParams = {
            sql: queryParams,
            params: []
        };
    }
    else {
        // if it is an object, we expect it to have the shape {sql: string, params: Array}
        if (!('sql' in queryParams) || !('params' in queryParams)) return fail("If queryParams is an object, it must have 'sql' and 'params' as keys.");
        if (!isString(queryParams.sql)) return fail("queryParams.sql must be a string.");
        if (!Array.isArray(queryParams.params)) return fail("queryParams.params must be an array.");
        // trim the sql for safety
        queryParams.sql = queryParams.sql.trim();
        // check the length of the sql
        if (queryParams.sql.length === 0) return fail("queryParams.sql must be a non-empty string.");

        // normalize for operation replay (expects {sql, params})
        normalizedQueryParams = {
            sql: queryParams.sql,
            params: [...queryParams.params]
        };
    }; 

    // check tableId
    if (!tableId) return fail("tableId is not defined.");
    if (typeof tableId !== 'string') return fail("tableId should be a string type argument.");
    
    // trim tableId for consistency
    tableId = tableId.trim();
    if (tableId.length === 0) return fail("tableId should be a non-empty string.");
    
    // check if tableData is an object
    if (!isObject(tableData)){
        return fail("tableData must be an object.");
    }; 

    // check if 'bases' or 'views' are in tableData
    if (!('bases' in tableData) || !('views' in tableData)) return fail("tableData must contain 'bases' and 'views' as keys.");

    // check tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");

    // check if tableStates has tableId and `Init${tableId}` as keys
    if (!(tableId in tablesStates)) return fail(`tablesStates does not have "${tableId}" as a key.`);
    if (!(`Init${tableId}` in tablesStates)) return fail(`tablesStates does not have "Init${tableId}" as a key.`);

    // check if tablesStates operation also exists
    if (!(`op` in tablesStates)) return fail("tablesStates.op does not exist.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");

    // check tables information
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");

    // check if what we are loading is a base table.
    if (!Object.prototype.hasOwnProperty.call(tableData.bases, tableId)) return fail(`table id "${tableId}" does not appear as a base table in tableData.`);

    // check registry with all methods required by init/render/destroy helpers.
    if (
        !isObject(registry) ||
        typeof registry.getGrid !== 'function' ||
        typeof registry.getGridUnsafe !== 'function' ||
        typeof registry.setGrid !== 'function' ||
        typeof registry.destroyGrid !== 'function'
    ) return fail("registry must provide getGrid/getGridUnsafe/setGrid/destroyGrid methods.");

    // get the containerId from the base table (tableData.bases[tableId])
    let containerTableId = tableData.bases[tableId].containerId; 

    // check containerId
    if (!containerTableId || typeof containerTableId !== 'string') return fail("containerTableId must be a valid string.");

    // get the container table id
    containerTableId = containerTableId.trim(); 

    // check the container table id 
    if (containerTableId.length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: containerTableId must be a non-empty string (either the real containerId OR 'no-render' if the table is not rendered in the DOM).`
            }
        };
    }; 

    // get the tableClasses, safety check
    cssClasses = isObject(cssClasses)? cssClasses : {}; 

    // guard options 
    options = isObject(options)? options : {calledFromLoader: true};
    // get the table specific options
    const tableSpecificOptions = resolveElementSpecificOptions(options, tableId);
    // guard tableSpecificOptions just in case
    if (!isObject(tableSpecificOptions)) return fail("tableSpecificOptions must be an object.");

    // define the final database tablename
    let realDatabaseTableName;

    // define the table as well
    let table; 
    try{
        // handle the loading of the table from the query.
        table = await utils.unwrap(utils.handleDatabaseLoadingDialogFromQuery(normalizedQueryParams, tableSpecificOptions));
        // check if the table is a valid arquero table
        if (!table || typeof table.columnNames !== 'function') return fail("The result of the query must be a valid Arquero table.");

        // Let table-specific hooks normalize the freshly loaded table before
        // app helper columns are rebuilt.
        table = await utils.unwrap(applyAfterTableLoadingHooks(options, tableId, table, {
            queryParams: normalizedQueryParams
        }));

        // add _id and _search columns
        table = aq_pipelines.addIdAndSearchColumnsToTable(table);

        // try to infer the real database table name from columns to keep history/UI coherent.
        try {
            const cols = table.columnNames();
            realDatabaseTableName = utils.unwrapSync(utils.getTableNameFromColumns(cols, tablesInformation));
            if (!isString(realDatabaseTableName) || realDatabaseTableName.trim().length === 0) {
                realDatabaseTableName = "query-result";
            } else {
                realDatabaseTableName = realDatabaseTableName.trim();
            }
        } catch (_) {
            realDatabaseTableName = "query-result";
        }

    }catch(err){
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error somewhere in the table reading and _id _search indexing."}` }}; 
    }

    // check if the table is a valid arquero table
    if (!table || typeof table.columnNames !== 'function') return fail(`table resulting from the [handleDatabaseLoadingDialog] is not an arquero table.`);


    // Purge posible operations of previous tables.
    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        utils.unwrapSync(purgeOpsByTableId(tablesStates, tableId, tableData, {has: true, keepLoadOps: true}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };

    // log the operation

    // create the opId
    const opId = tablesStates.getOpCounter();
    // validate if it is a number
    if (!isNumeric(opId)) return fail("generated opId is not a number.");

    // load the loading operation (since it will be only one operation, we can simply push it).
    const op = loadOperations.makeDatabaseLoadOperationFromQuery(groupId, opId, tableId, containerTableId, realDatabaseTableName, normalizedQueryParams);
    if (op && Number.isFinite(op.opId)) tablesStates.op.push(op); 

    console.log(`Operation logged for loading table from query into tableId "${tableId}":`);
    console.log(op);

    // upload the tablesStates
    tablesStates[tableId] = table;
    tablesStates[`Init${tableId}`] = typeof table.reify === "function" ? table.reify() : table;


    // Rendering. 
    try{
        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        utils.unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(tableId, tableData, registry));
        
        // render base table grid
        utils.unwrapSync(renderCallbacks.renderGridToContainer(table, containerTableId, tableId, tableData, registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        utils.unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: table, baseTableId: tableId, operationBuffer: tablesStates.op, tableData, registry, options})); 
        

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
        // initialize the table UI and functionalities of the base table
        await utils.unwrap(initTableUI({tableId, containerTableId, tablesStates, tablesInformation, tableData, baseTableId: tableId, registry, behaviors, options, context: "Load from DB"})); 

    }catch(err){    
        return {ok: false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error initializing the table UI and functionality application."}`}}; 
    }

    return {ok: true};
}





/**
 * Function to load a table from the database and render the formulary for the insertion of new rows.
 * Function is JUST A WRAPPER of the `onClickSubMenuLoadFromDatabase` and the `renderTableInsertionFormulary` functions, so all the conditions for those functions apply here as well.
 * Function does not make any parameter validation cause the validation is already done in the specific functions, so if there is an error in the parameters, it will be caught in those functions and returned properly.
 * @param {MouseEvent} e Mouse Event (comming from the click generally).
 * @param {string} tableId id of the table that we are loading (should be part of the bases).
 * @param {object} tablesStates object that carries the state of the tables and the operation buffer logging.
 * @param {object} tableData object that carries the base tables and the views. 
 * @param {object} tablesInformation object that carries the information of the tables, columns, types and even aliases of the tables.
 * @param {object} behaviors Behaviors configuration passed through to `init_table_UI`
 *   { enabled?: boolean, profiles?: object, bindings?: Array<{ role: string, ctx?: object }> }
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {String} containerFormulary container that will carry the formulary for the insertion of the new rows.
 * @param {string} groupId id of the operation group for the logging of the operations.
 * @param {object} cssClasses object that carries the classes that will be assigned to the table when rendering. (thead, table, tbody)
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[targetTableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[targetTableId].header options for the header rendering.
 * @param {object} options[targetTableId].columnSelector options for the column selector rendering.
 * @param {object} options[targetTableId].search options for the search rendering.
 * @param {Object} cfgFormulary object that contains all the parametrization for the rendering of the formulary (contains the configuration for each element, class names, id, text content, etc...)
 * @returns {{ok: true} | {ok:false, error: {message: String}}} we use unwrap to get the result of the operation (data).
 */
export async function onClickSubMenuLoadFromDatabaseAndRenderFormulary(e, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, containerFormularyId, groupId, cssClasses = {}, options = {}, cfgFormulary = {}){
    // data checks are done in the specific functions, since this function is just a wrapper of them.
    const functionName = "onClickSubMenuLoadFromDatabaseAndRenderFormulary";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error."}`}});

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // first the callback for the loading part.
    try{
        await utils.unwrap(onClickSubMenuLoadFromDatabase(e, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? "Error in the loading part of the function."}`
            }
        };
    };

    // callback for the menu rendering part.
    try{
        utils.unwrapSync(renderCallbacks.renderTableInsertionFormulary(containerFormularyId, tableId, tablesStates, tableData, tablesInformation, registry, cfgFormulary, options));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [${functionName}]: ${err?.message?? "Error in the formulary rendering part of the function."}`
            }
        }
    }
    
    return {ok: true}; 
}
