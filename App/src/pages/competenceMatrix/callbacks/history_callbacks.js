import { isObject, isNonEmptyString, isString, isTabulatorGrid} from "../../../functions/utilities/type_utilities.js"; 
import { unwrapSync, unwrap, fail, failCatch} from "../../../functions/utils.js";
import { purgeOpsByTableId} from "../../utilities/operation_utilities.js";
import { getBaseTablesFromSet } from "../../utilities/table_data_utilities.js";  
import { reRenderTable } from "./render_callbacks.js";


export function onResetButtonClickCompetenceMatrix(e, tableIds, gridIds, tableData, tablesStates, registry, options = {}){
    // define the functionName
    const functionName = 'onResetButtonClickCompetenceMatrix';
    
    if (!Array.isArray(tableIds)) return fail(functionName, 'tableIds must be a non-empty array.');
    if (!Array.isArray(gridIds)) return fail(functionName, 'gridIds must be a non-empty array.');
    if (!('bases' in tableData) || !('views' in tableData)) return fail(functionName, 'tableData must contain "bases" and "views".');
    if (!Array.isArray(tablesStates.op)) return fail(functionName, 'tablesStates.op must be an array.');
    if (typeof registry.getGrid !== 'function') return fail(functionName, 'registry must have a getGrid() function.');

    // map the options 
    options = isObject(options) ? options : {};
    
    // check the tableId
    // guard tablesIds 
    
    try{
        tableIds = tableIds.map(id => id.trim());
        for (const tableId of tableIds){
            if (!isNonEmptyString(tableId)) throw new Error(`Invalid tableId: ${tableId}`);
        }
        
        gridIds = gridIds.map(id => id.trim());
        for (const gridId of gridIds){
            if (!isNonEmptyString(gridId)) throw new Error(`Invalid gridId: ${gridId}`);
        }
    }catch(err){
        return failCatch(functionName, err?.message?? 'Unknown error');
    };

    // trim the tableId
    tableIds = tableIds.map(id => id.trim());

    // filter
    let affectedTables;
    try{
        // this function also returns the affected tables, so we can re-render only those ones.
        // function takes all the groupIds where any of affectedTables appears as tableId, sourceTableId or targetTableId, 
        // and then purge all the operations with those groupIds. Finally, it returns the set of affected tables by those purged operations.
        affectedTables = unwrapSync(purgeOpsByTableId(tablesStates, tableIds, tableData, {has: true, keepLoadOps: true}));

        if (!(affectedTables instanceof Set)){
            return {
                ok: false, 
                error: {
                    message: `Error in [onResetButtonClick]: "affectedTables" must be a Set type variable.`
                }
            }
        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onResetButtonClick]: ${err?.message?? 'Error during the operation purge process'}`
            }
        }
    }
    
    // re-render (we can render this part afterwards).
    try{
        // get the baseIds of those tables, from both the views.
        const baseTablesIds = unwrapSync(getBaseTablesFromSet(affectedTables, tableData)); 

        // check baseTables after the function return.
        if (!(baseTablesIds instanceof Set)){
            return {
                ok: false, 
                error: {
                    message: `Error in [onResetButtonClick]: "baseTablesIds" must be a Set type variable.`
                }
            };
        };
        
        // if no tables found for the re-render
        if (baseTablesIds.size === 0){
            return { ok: true }
        }

        // run the baseTables for re-rendering
        for (let baseTableId of baseTablesIds){
            // update the tablesStates
            const initTable = tablesStates[`Init${baseTableId}`];
            
            // check initTableId
            if (!initTable || typeof initTable.columnNames !== 'function'){
                return {
                    ok: false, 
                    error: {
                        message: `Error in [onResetButtonClick]: tablesStates[Init${baseTableId}] must be a valid arquero table`
                    }
                };
            }; 

            // check baseTable 
            if (!baseTableId || typeof baseTableId !== 'string') return { ok: false, error: {message: `Error in [onResetButtonClick]: tableData.bases keys should be strings.`}};
            // trim baseTable for safety
            baseTableId = baseTableId.trim();
            
            // re-render baseTables -> this function also re-renders the derived views (it takes it from the tableData).
            // not necessary to check tablesStates[baseTable] as aqTable because reRenderTable already does that an throws in that case.
            unwrapSync(reRenderTable(initTable, baseTableId, tablesStates, tableData, registry, options));

            // reset the init table.
            tablesStates[baseTableId] = initTable;
        }
        
        // here, instead of making a re-redering of everything, what I can do is the following: 
        // get all the changes, get all the groupIds, and undo all the operations to set the old value



    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onResetButtonClick]: ${err?.message?? 'Error somewhere in the re-rendering process'}`
            }
        };
    }; 

    // re-render the competence matrix grid.
    
      

    return {ok: true};

};
