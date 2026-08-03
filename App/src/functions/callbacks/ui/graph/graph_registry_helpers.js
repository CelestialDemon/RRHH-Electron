// graph_registry_helpers.js 

/**
 * 
 * The idea behind is to have a module with helper functions to get or delete echart graph instances from a global
 * variable that is allocated per-page in the graph_registry.js module.
 * 
 * */

import { isMap, isObject, isEchartGraph } from "../../../utilities/type_utilities.js";
import { getViewsFromTableData } from "../../../utilities/table_data_utilities.js";
import { unwrapSync } from "../../../utils.js";

/**
 * Function to get the graph from the graphs function.
 * @param {string} tableId id of the table we want to get the graph from. 
 * @returns {{ok: true, data: Echart.graph} || {ok: false, error: {message: string}}} returns the graph element from the global variable.  
 */
export function getGraph(graphs, tableId) {
    
    if (!isMap(graphs)) {
        return {
            ok: false,
            error: {
                message: `Error in [getGraph]: graphs must be a Map variable.`
            }
        };
    };
    
    const graphElement = graphs.get(tableId);
        
    if (!graphElement){
        return {
            ok: false,
            error: {
                message: `Error caught in [getGraph]: graph not found for tableId "${tableId}".`
            }
        };
    };

    if (!isEchartGraph(graphElement)){
        return {
            ok: false,
            error: {
                message: `Error caught in [getGraph]: graphElement for tableId "${tableId}" must be a valid Echart graph.`
            }
        };
    };

    return {ok: true, data: graphElement}; 

};


/**
 * Function to get the Echart graph from the graphs variable.
 * (output format is not the standard for the app)
 * @param {string} tableId id of the table that we want to get the graph element from . 
 * @returns {Echart.graph || null} either the Echart graph (if found, or a null)
 */
export function getGraphUnsafe(graphs, tableId) {
  if (!isMap(graphs)) return null;
  const g = graphs.get(tableId);
  return isEchartGraph(g) ? g : null;
}


/**
 * Function to set a graph into a graphs variable with the tableId as key.
 * @param {Map<string, Echart.graph>} graphs map that contains all the graph elements.
 * @param {string} tableId id of the table that we created the graph for (will be stored as the key).
 * @param {Echart.graph} graph graph created for that specific tableId  
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} adds a new graph to the graphs map global variable.  
 */
export function setGraph(graphs, tableId, graph) {
    // check graphs
    if (!isMap(graphs)){
        return {
            ok: false,
            error: {
                message: `Error caught in [setGraph]: graphs must be a Map variable.`
            }
        };
    }; 

    if (!isEchartGraph(graph)){
        return {
            ok: false,
            error: {
                message: `Error caught in [setGraph]: graphElement for tableId "${tableId}" must be a valid Echart graph.`
            }
        };
    };

    try{
        graphs.set(tableId, graph);
    } catch {
        return {
            ok: false, 
            error: {
                message: `Error caught in [setGraph]: couldn't set graphs[${tableId}] to the graph passed as an argument.`
            }
        };
    };
    
    return {ok: true};

};


/**
 * Function to destroy the grid for a specific tableId
 * @param {string} tableId id of the table we want to suppress from the map. 
 */
export function destroyGraph(graphs, tableId) {

    if (!isMap(graphs)){
        return {
            ok: false,
            error: {
                message: `Error caught in [destroyGraph]: graphs must be a Map variable.`
            }
        };
    };

    // if the tableId is not ni the graphs, we just return ok true because in order to destroy it should have been already created. 
    // this makes the function reusable to try and destry possible renderable views.
    if (!graphs.has(tableId)){return { ok: true }; }

    // get the element from the graphs variable with tableId as the key.
    const g = graphs.get(tableId);
    if (g) {
        try {
            if (!isEchartGraph(g)){
                return {
                    ok: false,
                    error: {
                        message: `Error caught in [destroyGraph]: graphElement for tableId "${tableId}" must be a valid Echart graph.`
                    }
                };
            };

            // get ECharts root element.
            const el = g.getDom();
            // destroy the graph.
            g.dispose();
            if (el && typeof el.replaceChildren === "function") el.replaceChildren();

        } catch (err) {
            return { 
                ok: false, 
                error: { 
                    message: `Error in [destroyGraph]: ${err?.message?? 'Error somewhere is the destruction process.'}` 
                } 
            };
        };

        // delete the tableId from the map.
        graphs.delete(tableId);
    };

    return { ok: true };
}; 


/**
 * Function to destroy all graphs.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard return error. 
 */
export function destroyAllGraphs(graphs) {

    if (!isMap(graphs)){
        return {
            ok: false,
            error: {
                message: `Error caught in [destroyAllGraphs]: graphs must be a Map variable.`
            }
        };
    };

    // array to log errors and be able to iterate over all elements and try to destroy them.
    const errors = [];

    // iterate over the graphs map.
    for (const [tableId, g] of graphs.entries()) {
        // try to destroy all without blocking.
        
        try {
            if (!g){ 
                throw new Error(`graph not found for tableId "${tableId}".`)
            };

            if (!isEchartGraph(g)){ 
                throw new Error(`graphElement for tableId "${tableId}" must be a valid Echart graph.`)
            };
            // get the ECharts root element
            const el = g.getDom();
            g.dispose();
            // clear the host without removing the host itself.
            if (el && typeof el.replaceChildren === "function") el.replaceChildren();
        } catch (err) {
            errors.push({ tableId, message: err?.message ?? String(err) });
        }
    }

    // clear the graphs.
    graphs.clear();

    // check the errors.length.
    if (errors.length) {
        return { 
            ok: false, 
            error: { 
                message: `Errors destroying graphs: ${JSON.stringify(errors)}` 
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
 * @param {object} registry registry that contains functions with access to the real e-chart graphs.
 * @returns {{ok: true, data: Array<Echart.graph>} || {ok: false, error: {message: string}}} array with the graphs that should be rendered for that base table.
*/
export function getGraphsFromBaseTable(tableData, tableId, registry){

    // check tableData
    if (!isObject(tableData)){
        return {
            ok: false, 
            error: {
                message: `Error in [getGraphsFromBaseTable]: tableData must be an object.`
            }
        };
    }; 

    if (!(`bases` in tableData) || !(`views` in tableData)){
        return {
            ok: false,
            error: {
                message: `Error in [getGraphsFromBaseTable]: tableData must have "bases" and "views" keys.`
            }
        };
    };

    // check tableId
    if (typeof tableId !== "string" || tableId.trim().length === 0){
        return {
            ok: false, 
            error: {
                message: `Error in [getGraphsFromBaseTable]: tableId must be a non-empty string.`
            }
        };
    }; 

    // check registry
    if (!isObject(registry) || typeof registry.getGraph !== "function"){
        return {
            ok: false,
            error: {
                message: `Error in [getGraphsFromBaseTable]: registry object does not have the standard format.`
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
                message: `Error in [getGraphsFromBaseTable]: tableId "${tableId}" is not a base table.`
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
                message: `Error caught in [getGraphsFromBaseTable]: ${err?.message?? `could not get views from tableData for tableId "${tableId}" or append to tableIdsToRender.`}`
            }
        };  
    }; 

    // now we get the graphs.
    const graphs = []; 

    try{
        for (const tId of tableIdsToRender){
            const graph = unwrapSync(registry.getGraph(tId));
            if (!isEchartGraph(graph)) continue; 
            graphs.push(graph);
        }; 
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [getGraphsFromBaseTable]: could not get graph from registry for one of the tableIds to render.`
            }
        }; 
    }; 


    // return the graphs.
    return {
        ok: true,
        data: graphs
    }; 
    
}; 


/**
 * Function to destroy all graphs from the base table.
 * @param {string} tableId id of the base table.
 * @param {object} tableData object that contains the information about the tables, bases, views, etc...
 * @param {object} registry registry that contains functions with access to the real e-chart graphs.
 * @returns {{ok: true, data: Array<Echart.graph>} || {ok: false, error: {message: string}}} array with the graphs that should be rendered for that base table.

 */
export function destroyGraphsFromBaseTable(tableId, tableData, registry){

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
                message: `Error caught in [destroyGraphsFromBaseTable]: ${err?.message?? `error getting the ids of the possible views to destroy (the ones that should be rendered).`}`
            }
        }; 
    };

    // iterate over them and try to destroy them
    for (const tId of allAffectedTableIds){
        try{
            // destroy all of the graphs.
            unwrapSync(registry.destroyGraph(tId));
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [destroyGraphsFromBaseTable]: ${err?.message?? `error destroying graph for tableId "${tId}".`}`
                }
            }
        };
    };

    return {ok: true};
}
