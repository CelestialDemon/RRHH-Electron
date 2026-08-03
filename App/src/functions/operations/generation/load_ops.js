// Module with the functions to register the load operations

const toTrimmedString = (value) => String(value).trim();

/**
 * Function to generate an operation from a file loading
 * 
 * Operation identificative will be 'load-table'
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {Number} opId id of the operation that we are going to log.
 * @param {String} filepath path to the local file that will be loaded.
 * @param {String} fileExtension extension of the file that will be loaded.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} containerId id of the element to which the rendered table will be appended to.
 * @param {String} databaseTableName name of the table (in this case, the real table, database table name). I save the real table name to make as easier as possible.
 * @param {Boolean} readConcat parameter to determine wether it was just a reading or a reading concating missing registers with database table.
 * @returns returns either 'null' or an object will all the data from the performed operation.
 */
export function makeFileLoadOperation(groupId, opId, filepath, fileExtension, targetTableId, containerId, databaseTableName, concat = false){

    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (containerId == null) return null;
    if (databaseTableName == null) return null;
    if (filepath == null) return null;
    if (fileExtension == null) return null;
    if (opId == null) return null;

    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    containerId = toTrimmedString(containerId);
    databaseTableName = toTrimmedString(databaseTableName);
    filepath = toTrimmedString(filepath);
    fileExtension = toTrimmedString(fileExtension);

    // check the concat just in case (default to false)
    concat = typeof concat === 'boolean' ? concat : false;

    return {
        kind: 'load-table',
        tableId: targetTableId,
        groupId,
        opId, 
        payload: {        
            from: 'file',
            filepath,
            containerId,
            databaseTableName,
            fileExtension, 
            concat
        }
    };
}


/**
 * Function to generate an operation log from a database loading from tablename.
 * 
 * Operation identificative will be 'load-table-from-name'
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {Number} opId id of the operation that we are going to log.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} containerId id of the element to which the rendered table will be appended to.
 * @param {String} databaseTableName name of the table (in this case, the real table, database table name).
 * @returns returns either 'null' or an object will all the data from the performed operation.
 */
export function makeDatabaseLoadOperationFromTableName(groupId, opId, targetTableId, containerId, databaseTableName){

    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (containerId == null) return null;
    if (databaseTableName == null) return null;
    if (opId == null) return null;

    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    containerId = toTrimmedString(containerId);
    databaseTableName = toTrimmedString(databaseTableName);

    return {
        kind: 'load-table-from-name',
        tableId: targetTableId, 
        groupId,
        opId,
        payload: {
            from: 'database', 
            containerId,
            databaseTableName, 
        }
    };
}

/**
 * Function to generate an operation log from a database loading configuration for the SELECT
 * 
 * Operation identificative will be 'load-table-from-cfg'
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {Number} opId id of the operation that we are going to log.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} containerId id of the element to which the rendered table will be appended to.
 * @param {String} databaseTableName name of the table (in this case, the real table, database table name).
 * @returns returns either 'null' or an object will all the data from the performed operation.
 */
export function makeDatabaseLoadOperationFromCfg(groupId, opId, targetTableId, containerId, databaseTableName, viewCfg){

    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (containerId == null) return null;
    if (databaseTableName == null) return null;
    if (opId == null) return null;
    if (viewCfg == null) return null;

    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    containerId = toTrimmedString(containerId);
    databaseTableName = toTrimmedString(databaseTableName);

    return {
        kind: 'load-table-from-cfg',
        tableId: targetTableId, 
        groupId,
        opId,
        payload: {
            from: 'database', 
            containerId,
            databaseTableName, 
            viewCfg
        }
    };
};


/**
 * Function to generate an operation log from a database loading configuration for the SELECT
 * 
 * Operation identificative will be 'load-table-from-query'
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {Number} opId id of the operation that we are going to log.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} containerId id of the element to which the rendered table will be appended to.
 * @param {String} databaseTableName name of the table (in this case, the real table, database table name).
 * @param {Object} queryParams object that contains the information for the query
 * @param {String} queryParams.sql string with the SQL query to perform the loading.
 * @param {Array} queryParams.params array with the parameters for the SQL query. 
 * @returns returns either 'null' or an object will all the data from the performed operation.
 */
export function makeDatabaseLoadOperationFromQuery(groupId, opId, targetTableId, containerId, databaseTableName, queryParams){

    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (containerId == null) return null;
    if (databaseTableName == null) return null;
    if (opId == null) return null;
    if (queryParams == null) return null;

    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    containerId = toTrimmedString(containerId);
    databaseTableName = toTrimmedString(databaseTableName);

    return {
        kind: 'load-table-from-query',
        tableId: targetTableId, 
        groupId,
        opId,
        payload: {
            from: 'database', 
            containerId,
            databaseTableName, 
            queryParams
        }
    };
};


/**
 * Function to generate an operation log from a callback function execution. 
 * 
 * The idea is that the callback function will make a database read and generally after, will make a couple 
 * modifications. The callback function will do everything for us.
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {Number} opId id of the operation that we are going to log.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} containerId id of the element to which the rendered table will be appended to.
 * @param {Function} callback function that will make the database loading. 
 * @param {Array} args arguments of the function
 * NOTA: recommended to always use the init base tables for the callbacks loading:
 *  [`Init${tableId}] will always have the initial state of the table direct from the loading or with commited operations already.
 *  [tableId] can have some mutations (like callback mutations) or (set-cell) mutations that may not be performed yet.
 * @returns {Object | null} returns a null or an object depending if the operation was well or bad performed.
 */
export function makeLoadOperationFromCallback(groupId, opId, targetTableId, containerId, callback, args){
    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (containerId == null) return null;
    if (typeof callback !== 'function') return null;
    if (!Array.isArray(args)) return null;
    
    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    containerId = toTrimmedString(containerId);

    return {
        kind: 'load-table-from-callback',
        tableId: targetTableId,
        groupId,
        opId,
        payload: {
            from: 'callback',
            containerId,
            callback, 
            args                    // Recommended that if I use tables as args, always use the $`Init{tableId}` for the callback.
        }
    };
};



/**
 * Function to generate an operation from a file downloading.
 * 
 * Operation identificative will be 'download-table'
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {String} filepath path to the local file that will be loaded.
 * @param {String} fileExtension extension of the file that will be loaded.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} containerId id of the element to which the rendered table will be appended to.
 * @param {String} databaseTableName name of the table (in this case, the real table, database table name). I save the real table name to make as easier as possible.
 * @param {Boolean} readConcat parameter to determine wether it was just a reading or a reading concating missing registers with database table.
 * @param {Number} opId Id of the operation that we will register.
 * @returns returns either 'null' or an object will all the data from the performed operation.
 */
export function makeFileDownloadOperation(groupId, opId, filepath, fileExtension, targetTableId, databaseTableName){

    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (databaseTableName == null) return null;
    if (filepath == null) return null;
    if (fileExtension == null) return null;
    if (opId == null) return null;

    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    databaseTableName = toTrimmedString(databaseTableName);
    filepath = toTrimmedString(filepath);
    fileExtension = toTrimmedString(fileExtension);

    return {
        kind: 'download-table',
        tableId: targetTableId,
        groupId,
        opId,
        payload: {
            filepath,
            databaseTableName,
            fileExtension
        }
    };
}


/**
 * Function to generate an operation from a database upload.
 * 
 * Operation identificative will be 'upload-table' (just informative, probably won't be used). 
 * 
 * @param {String} groupId id of the operation group it will be part of (generally loading processes will go alone).
 * @param {Number} opId Id of the operation that we will register.
 * @param {String} targetTableId id of the table to which the render of the result table from the reading is going to be linked to.
 * @param {String} databaseTableName name of the table (in this case, the real table, database table name). I save the real table name to make as easier as possible.
 * @returns returns either 'null' or an object will all the data from the performed operation.
 */
export function makeDatabaseUploadOperation(groupId, opId, targetTableId, databaseTableName){

    // check the variables
    if (groupId == null) return null;
    if (targetTableId == null) return null;
    if (databaseTableName == null) return null;
    if (opId == null) return null;
    
    // trim the variables just in case
    groupId = toTrimmedString(groupId);
    targetTableId = toTrimmedString(targetTableId);
    databaseTableName = toTrimmedString(databaseTableName);

    return {
        kind: 'upload-table',
        tableId: targetTableId, 
        groupId, 
        opId,
        payload: {
            databaseTableName
        }
    };

}