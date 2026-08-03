import { isMap, isObject, isTabulatorGrid } from "../../../utilities/type_utilities.js";
import { getViewsFromTableData } from "../../../utilities/table_data_utilities.js";
import { unwrapSync } from "../../../utils.js";

/**
 * Function to get the grid from the grids function.
 * @param {string} tableId if of the table we want to get the grid from. 
 * @returns {{ok: true, data: Tabulator.grid} || {ok: false, error: {message: string}}} returns the grid element from the global variable.  
 */
export function getGrid(grids, tableId) {
    
    if (!isMap(grids)) {
        return {
            ok: false,
            error: {
                message: `Error in [getGrid]: grids must be a Map variable.`
            }
        };
    };
    
    const gridElement = grids.get(tableId);
        
    if (!gridElement){
        return {
            ok: false,
            error: {
                message: `Error caught in [getGrid]: grid not found for tableId "${tableId}".`
            }
        };
    };

    if (!isTabulatorGrid(gridElement)){
        return {
            ok: false,
            error: {
                message: `Error caught in [getGrid]: gridElement for tableId "${tableId}" must be a valid Tabulator grid.`
            }
        };
    };

    return {ok: true, data: gridElement}; 

};


/**
 * Function to get the tabulator from the grids variable.
 * (output format is not the standard for the app)
 * @param {string} tableId id of the table that we want to get the grid element from . 
 * @returns {Tabulator.grid || null} either the table grid (if found, or a null)
 */
export function getGridUnsafe(grids, tableId) {
  if (!isMap(grids)) return null;
  const g = grids.get(tableId);
  return isTabulatorGrid(g) ? g : null;
}


/**
 * Function to set the grids.
 * @param {Map<string, Tabulator.grid>} grids map that contains all the grid elements.
 * @param {string} tableId id of the table that we created the grid for (will be stored as the key).
 * @param {Tabulator.grid} grid grid created for that specific tableId  
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} adds a new grid to the grids map global variable.  
 */
export function setGrid(grids, tableId, grid) {
    // check grids
    if (!isMap(grids)){
        return {
            ok: false,
            error: {
                message: `Error caught in [setGrid]: grids must be a Map variable.`
            }
        };
    }; 

    if (!isTabulatorGrid(grid)){
        return {
            ok: false,
            error: {
                message: `Error caught in [setGrid]: gridElement for tableId "${tableId}" must be a valid Tabulator grid.`
            }
        };
    };

    try{
        grids.set(tableId, grid);
    } catch {
        return {
            ok: false, 
            error: {
                message: `Error caught in [setGrid]: couldn't set grids[${tableId}] to the grid passed as an argument.`
            }
        };
    };
    
    return {ok: true};

};


/**
 * Function to destroy the grid for a specific tableId
 * @param {string} tableId if of the table we want to suppress from the map. 
 */
export function destroyGrid(grids, tableId) {

    if (!isMap(grids)){
        return {
            ok: false,
            error: {
                message: `Error caught in [destroyGrid]: grids must be a Map variable.`
            }
        };
    };

    // if the tableId is not ni the grids, we just return ok true because in order to destroy it should have been already created. 
    // this makes the function reusable to try and destry possible renderable views.
    if (!grids.has(tableId)){return { ok: true }; }

    // get the element from the grids variable with tableId as the key.
    const g = grids.get(tableId);
    if (g) {
        try {
            if (!isTabulatorGrid(g)){
                return {
                    ok: false,
                    error: {
                        message: `Error caught in [destroyGrid]: gridElement for tableId "${tableId}" must be a valid Tabulator grid.`
                    }
                };
            };

            // get tabulator root element.
            const el = g.element; 
            const parent = el?.parentNode;
            // destroy the grid.
            g.destroy();
            if (parent) parent.innerHTML = "";

        } catch (err) {
            return { 
                ok: false, 
                error: { 
                    message: `Error in [destroyGrid]: ${err?.message?? 'Error somewhere is the destruction process.'}` 
                } 
            };
        };

        // delete the tableId from the map.
        grids.delete(tableId);
    };

    return { ok: true };
}; 


/**
 * Function to destroy all grids.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard return error. 
 */
export function destroyAllGrids(grids) {

    if (!isMap(grids)){
        return {
            ok: false,
            error: {
                message: `Error caught in [destroyAllGrids]: grids must be a Mape variable.`
            }
        };
    };

    // array to log errors and be able to iterate over all elements and try to destroy them.
    const errors = [];

    // iterate over the grids map.
    for (const [tableId, g] of grids.entries()) {
        // try to destroy all without blocking.
        
        try {
            if (!g){ 
                throw new Error(`grid not found for tableId "${tableId}".`)
            };

            if (!isTabulatorGrid(g)){ 
                throw new Error(`gridElement for tableId "${tableId}" must be a valid Tabulator grid.`)
            };
            // get the element
            const el = g.element;
            // get the parent element (container)
            const parent = el?.parentNode;
            g.destroy();
            // if there is a parent element, destroy it's innerHTML.
            if (parent) parent.innerHTML = "";
        } catch (err) {
            errors.push({ tableId, message: err?.message ?? String(err) });
        }
    }

    // clear the grids.
    grids.clear();

    // check the errors.length.
    if (errors.length) {
        return { 
            ok: false, 
            error: { 
                message: `Errors destroying grids: ${JSON.stringify(errors)}` 
            } 
        };
    };

    return { ok: true };
}


/**
 * Function to get the grids of the base table and corresponding views that should be rendered.
 * 
 * 1. function should check if tableId is part of 
 * 2. function should get the renderable views of the base table
 * 3. function should get the corresponding grids from the renderable base and views.
 * 
 * @param {string} tableId id of the base table.
 * @param {object} tableData object that contains the information about the tables, bases, views, etc...
 * @param {object} registry registry that contains functions with access to the real grids.
 * @returns {{ok: true, data: Array<Tabulator.grid>} || {ok: false, error: {message: string}}} array with the grids that should be rendered for that base table.
*/
export function getGridsFromBaseTable(tableData, tableId, registry){

    // check tableData
    if (!isObject(tableData)){
        return {
            ok: false, 
            error: {
                message: `Error in [getGridsFromBaseTable]: tableData must be an object.`
            }
        };
    }; 

    if (!(`bases` in tableData) || !(`views` in tableData)){
        return {
            ok: false,
            error: {
                message: `Error in [getGridsFromBaseTable]: tableData must have "bases" and "views" keys.`
            }
        };
    };

    // check tableId
    if (typeof tableId !== "string" || tableId.trim().length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [getGridsFromBaseTable]: tableId must be a non-empty string.`
            }
        };
    }; 

    // check registry
    if (!isObject(registry) || typeof registry.getGrid !== "function"){
        return {
            ok: false,
            error: {
                message: `Error in [getGridsFromBaseTable]: registry object does not have the standard format.`
            }
        };    
    }; 

    // trim the tableId
    tableId = tableId.trim();

    // check if tableId is a base table
    if (!(tableId in tableData.bases)){
        return {
            ok: false, 
            error: {
                message: `Error in [getGridsFromBaseTable]: tableId "${tableId}" is not a base table.`
            }
        }; 
    };

    // array with the id's of the tables that should be rendered.
    const tableIdsToRender = [];    

    // get the base table
    const renderBaseTable = tableData.bases[tableId]?.render ?? false;
    // if base table has to be rendered, add to the array.
    if (renderBaseTable) tableIdsToRender.push(tableId);

    // get the views from the base table that should be rendered.
    let views; 
    try{
        // gets a set with the views of the base tableId that should be rendered only. 
        views = unwrapSync(getViewsFromTableData(tableId, tableData, true));
        tableIdsToRender.push(...views);
    }catch(err){ 
        return {
            ok: false, 
            error: {
                message: `Error caught in [getGridsFromBaseTable]: ${err?.message?? `could not get views from tableData for tableId "${tableId}" or append to tableIdsToRender.`}`
            }
        };  
    }; 

    // now we get the grids.
    const grids = []; 

    try{
        for (const tId of tableIdsToRender){
            const grid = unwrapSync(registry.getGrid(tId));
            if (!isTabulatorGrid(grid)) continue; 
            grids.push(grid);
        }; 
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [getGridsFromBaseTable]: could not get grid from registry for one of the tableIds to render.`
            }
        }; 
    }; 


    // return the grids.
    return {
        ok: true,
        data: grids
    }; 
    
}; 


/**
 * Function to destroy all grids from the base table.
 * @param {string} tableId id of the base table.
 * @param {object} tableData object that contains the information about the tables, bases, views, etc...
 * @param {object} registry registry that contains functions with access to the real grids.
 * @returns {{ok: true, data: Array<Tabulator.grid>} || {ok: false, error: {message: string}}} array with the grids that should be rendered for that base table.

 */
export function destroyGridsFromBaseTable(tableId, tableData, registry){

    // variable to guard the affected tableIds (base + views) that should be destroyed.
    const allAffectedTableIds = new Set([tableId]); 
    try{
        // get all the tableIds that should be rendered from the base table.
        const views = unwrapSync(getViewsFromTableData(tableId, tableData, true));
        for (const view of views) allAffectedTableIds.add(view); 

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [destroyGridsFromBaseTable]: ${err?.message?? `error getting the ids of the possible views to destroy (the ones that should be rendered).`}`
            }
        }; 
    };

    // iterate over them and try to destroy them
    for (const tId of allAffectedTableIds){
        try{
            // destroy all of the grids.
            unwrapSync(registry.destroyGrid(tId));
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [destroyGridsFromBaseTable]: ${err?.message?? `error destroying grid for tableId "${tId}".`}`
                }
            }
        }
    };

    return {ok: true};
}