import { isNonEmptyArqueroTable, isObject, isNonEmptyString } from "./type_utilities.js";
import * as opComputation from "../operations/computation/operation_computation.js"; 
import { unwrapSync } from "../utils.js";

/**
 * Function to get the table id of the views from the table bases.
 * 
 * @param {String} tableId id of the base table.
 * @param {object} tableData object that has the views and bases.
 * @param {boolean} onlyRendered if true, only the views that have render: true will be included. (optional parameter).
 * @returns {{ok: boolean, data: <Set[string]>} | {ok: boolean, error: {message: string}}}
 */
export function getViewsFromTableData(tableId, tableData, onlyRendered = false) {
    // check tableId
    if (typeof tableId !== "string" || tableId.trim().length === 0) {
        return {
            ok: false,
            error: {
                message: `Error in [getViewsFromTableData]: tableId must be a non-empty string.`
            }
        };
    };

    // trim the tableId
    tableId = tableId.trim();

    // check tableData
    if (!tableData || typeof tableData !== "object") {
        return { 
            ok: false, 
            error: { 
                message: `Error in [getViewsFromTableData]: invalid tableData (expected {bases, views}).` 
            } 
        };
    }
    
    // check if bases and views are keys 
    if (!('bases' in tableData) || !(`views` in tableData)){
        return {
            ok: false, 
            error: {
                message: `Error in [getViewsFromTableData]: expected {bases, views} as keys of tableData.`
            }
        };
    };

    // check if views is actually an object
    if (!isObject(tableData.views)) {
        return {
            ok: false,
            error: {
                message: `Error in [getViewsFromTableData]: tableData.views must be an object.`
            }
        };
    };

    // check bases as well
    if (!isObject(tableData.bases)) {
        return {
            ok: false,
            error: {
                message: `Error in [getViewsFromTableData]: tableData.bases must be an object.`
            }
        };
    }; 
    
    // create a set for the views
    const baseTableViews = new Set();

    

    // iterate over the configurations
    for (const cfg of Object.values(tableData.views)) {
        // check if cfg is an object
        if (!isObject(cfg)) {
            return { 
                ok: false, 
                error: { 
                    message: `Error in [getViewsFromTableData]: view config is not a valid object.` 
                } 
            };
        };

        // get viewId and sourceTableId
        const viewId = cfg.tableId;
        const sourceTableId = cfg.sourceTableId;

        // add views derived from this base table
        if (sourceTableId === tableId && typeof viewId === "string" && viewId.length > 0) {
            if (!onlyRendered || (onlyRendered && cfg.render === true)) {
                baseTableViews.add(viewId);
            }
        }; 
    }

    return { ok: true, data: baseTableViews };
}



/**
 * Returns the base table IDs corresponding to a set of table IDs.
 *
 * If an id in `tableIds` is already a base table id, it is included.
 * If an id in `tableIds` is a view table id, its `sourceTableId` (base table) is included.
 *
 * Unknown ids are ignored (no throw), by design.
 *
 * @param {Set<string>} tableIds set of table ids.
 * @param {object} tableData object that contains which tables are base tables and which tables are views.
 * @returns {{ok:true, data:Set<string>} | {ok:false, error:{message:string}}}
 */
export function getBaseTablesFromSet(tableIds, tableData) {

    // check tableIds
    if (!(tableIds instanceof Set)) {
        return { 
            ok: false, 
            error: { 
                message: `Error in [getBaseTablesFromSet]: tableIds must be a Set.` 
            } 
        };
    }; 

    // check tableData
    if (!tableData || typeof tableData !== "object") {
        return { 
            ok: false, 
            error: { 
                message: `Error in [getBaseTablesFromSet]: invalid tableData (expected {bases, views}).` 
            } 
        };
    }
    
    // check if bases and views are keys 
    if (!('bases' in tableData) || !(`views` in tableData)){
        return {
            ok: false, 
            error: {
                message: `Error in [getBaseTablesFromSet]: expected {bases, views} as keys of tableData.`
            }
        };
    };

    // make a set (doesn't allow duplicates, this is the idea).
    const baseTables = new Set();

    // if the id is a base table id, include it
    for (const baseTableId of Object.keys(tableData.bases)) {
        if (tableIds.has(baseTableId)) baseTables.add(baseTableId);
    }; 

    // if the id is a view id, include its source base table id
    for (const viewConfig of Object.values(tableData.views)) {
        const viewId = viewConfig?.tableId;
        const sourceTableId = viewConfig?.sourceTableId;
        // if it has viewId and sourceTableId, add the sourceTableId to the set.
        if (viewId && tableIds.has(viewId) && sourceTableId) {
            baseTables.add(sourceTableId);
        }
    };

    // return ok: true and the data.
    return { ok: true, data: baseTables };
};


/**
 * Helper function to get the base table id corresponding to tableId based on tableData.
 * 
 * @returns {string | null}
 */
export function getBaseId(tableData, tableId) {
    if (tableData?.bases?.[tableId]) return tableId;
    if (tableData?.views?.[tableId]) return tableData.views[tableId].sourceTableId;
    return null;
};


/**
 * Function to get tableIds from tableData. 
 * 
 * If tableId is a base tableId, it will return a set with the baseTableId and the views derived from it.
 * If tableId is a view tableId, it will return a set with only the viewTableId.
 * onlyRendered flag will filter the tables that are returned, if they have render: true in their configuration. By default, it is false, so all the tables are returned.
 * 
 * @param {string} tableId id of the table.
 * @param {object} tableData object that contains the 'bases' and 'views'
 * @param {Boolean} onlyRendered boolean to check if we only want to get the tables that contain 'render: true' or not. 
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard response
 */
export function getAllTablesFromTableData(tableId, tableData, onlyRendered = false) {
    // helper fail return function.
    const fail = (msg) => ({ok: false, error: {message: `Error in [getAllTablesFromTableData]: ${msg?? 'Error getting all the ids tables.'}`}});
    
    // validate tableId 
    if (typeof tableId !== "string") return fail("tableId must be a string.");
    // trim it for safety
    tableId = tableId.trim();
    // check the length 
    if (tableId.length === 0) return fail("tableId must be a non-empty string.");
    
    // check the tableData
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!isObject(tableData.bases)) return fail("tableData.bases must be an object.");
    if (!isObject(tableData.views)) return fail("tableData.views must be an object.");

    // guard onlyRendered to be boolean, default to false
    onlyRendered = Boolean(onlyRendered)? onlyRendered : false;

    // check if the tableId is a base table or a view
    const isBaseTable = Object.prototype.hasOwnProperty.call(tableData.bases, tableId);
    const isViewTable = Object.prototype.hasOwnProperty.call(tableData.views, tableId);

    // if it is both, return error 
    if (isBaseTable && isViewTable) return fail("tableId cannot be both a base table and a view.");
    // if it is neither, return error
    if (!isBaseTable && !isViewTable) return fail("tableId does not exist in tableData.");

    // otherwise we go for it. 
    const baseAndViews = new Set();
    
    try{
    // if it is a baseTable and depending on the onlyRendered flag, we add it to the set. 
        if (isBaseTable){ 
            // if it is a base table, we add it to the set, depending on the onlyRendered flag.
            if (!onlyRendered || tableData.bases[tableId].render) baseAndViews.add(tableId);
            
            // get the views derived from this base table.
            const views = unwrapSync(getViewsFromTableData(tableId, tableData, onlyRendered));

            // validate views.
            if (!(views instanceof Set)) return fail("Unexpected error: getViewsFromTableData should return a Set.");

            // add the views to the set.
            for (const viewId of views) {
                baseAndViews.add(viewId);
            }

        }

        else {
            // if it is a view table, we just add it to the set, depending on the onlyRendered flag. 
            if (!onlyRendered || tableData.views[tableId].render) baseAndViews.add(tableId);
        }

        return {ok: true, data: baseAndViews};

        
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [getAllTablesFromTableData]: ${err?.message?? "when processing base table"}`
            }
        }; 
    }; 

}; 


/**
 * Function to check if a table is a base table or a view table.
 * 
 * @param {String} tableId id of the table that we want to check. 
 * @param {Object} tableData object that contains the views and the bases of the tables.
 * 
 * @returns {boolean} true if it is a base table, false if it is a view table or if there is an error.
 */
export function isBaseTable(tableId, tableData){
    if (!isNonEmptyString(tableId)) return false; 
    tableId = tableId.trim();

    // check if it is a base table
    return Object.prototype.hasOwnProperty.call(tableData?.bases ?? {}, tableId);
}


/**
 * Function to check if a table is a view table.
 * 
 * @param {String} tableId id of the table taht we want to check.
 * @param {Object} tableData object that contains the views and the bases of the tables.
 * 
 * @returns {boolean} true if it is a view table, false if it is a base table or if there is an error.
 */
export function isViewTable(tableId, tableData){
    // check for the length of the tableId
    if (!isNonEmptyString(tableId)) return false;
    tableId = tableId.trim(); 

    // check if it is a view table
    return Object.prototype.hasOwnProperty.call(tableData?.views ?? {}, tableId);

}


/**
 * Function that gets the configuration of a table from table data. 
 * @param {String} tableId id of the table that we want to search
 * @param {Object} tableData object that contains the data of the tables, including the views and the bases.
 */
export function getCfgFromTableDataForTableId(tableId, tableData){
    // helper for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [getCfgFromTableDataForTableId]: ${msg?? 'Error getting the configuration for the tableId.'}`}});

    // validate tableId
    if (!isNonEmptyString(tableId)) return fail("tableId must be a non-empty string.");
    // trim for safety
    tableId = tableId.trim();

    // validate tableData
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!isObject(tableData.views) || !isObject(tableData.bases)) return fail("tableData.views and tableData.bases must be objects.");

    // get if it is a base table or a view table
    const isBase = isBaseTable(tableId, tableData);
    const isView = isViewTable(tableId, tableData);
    // 
    if (isBase && isView) return fail("tableId cannot be both a base table and a view in tableData.");

    // depending on if it is a base table or a view table, we get the configuration.
    if (isBase){
        const cfg = tableData.bases[tableId];
        if (isObject(cfg)) return {ok: true, data: cfg};
        else return fail(`config for ${tableId} is not an object in tableData.bases.`);
    } 
    else if (isView){
        const cfg = tableData.views[tableId];
        if (isObject(cfg)) return {ok: true, data: cfg};
        else return fail(`config for ${tableId} is not an object in tableData.views.`);
    }

    return {ok: false, error: {message: `tableId ${tableId} does not exist in tableData.`}};
    
}