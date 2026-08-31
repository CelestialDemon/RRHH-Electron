import constants from './preload/data.cjs';
import locationValidation from './preload/location_validation.cjs';
import {app, BrowserWindow, ipcMain, dialog} from 'electron';
import * as db from './main/ipcHandlers/DatabaseHandler.js'; 
import * as queryHandler from './main/ipcHandlers/QueryHandler.js';
import * as file from './main/ipcHandlers/FileHandler.js'
import * as system from './main/ipcHandlers/SystemHandler.js';
import { getAccessToken } from './main/ipcHandlers/MSALAuth.js';
import { isNonEmptyString } from './src/functions/utilities/type_utilities.js';
import * as path from 'path'; 
import * as fs from 'fs/promises';

globalThis.locationValidation = locationValidation;

const { IPC } = constants;     

// variable that initially is set to null
let sharepointAccessResult;
let sharepointToken; 
let username;
let appInfo; 

/**
 * Unwraps the app's standard sync result shape or throws its error message.
 * @param {{ok: boolean, data?: any, error?: {message?: string}}} res Standard result object.
 * @returns {any} Result data when present.
 */
function unwrapSync(res){
  if (!res || typeof res !== 'object') {
    throw new Error(`Invalid result in [main:unwrapSync]: Expected an object {ok, data, error}.`);
  }

  if (!('ok' in res)) {
    throw new Error(`Invalid result in [main:unwrapSync]: Missing "ok" property.`);
  }

  if (!res.ok) {
    throw new Error(res.error?.message || "Unknown error");
  }

  return ('data' in res) ? res.data : undefined;
};

/**
 * Promise returns from the main come like {ok: , data:, error: };
 * {ok: true, data: }
 * {ok: false, error: }
 * Has to be handled in a try-catch structure.
 * @param {*} returnPromise return from the async functions of the main.
 * @returns this function should be treated with a try-catch in case we throw the error.
 */
async function unwrap(resultPromise) {
  // await the promise response of the main.js function.
  const res = await resultPromise;

  // check for the result of the promise in case it is undefined. 
  if (!res || typeof res !== 'object'){
    throw new Error(`Invalid result promise in [unwrap]: Expected an object {ok, data, error} as a result of the promise.`);
  }

  // check if res has ok as a key.
  if (!('ok' in res)) {
    throw new Error(`Invalid result in [unwrap]: Missing "ok" property, expected an object {ok, data, error} as a result of the promise.`);
  }

  // if the result is ok return the data, otherwise return the error.
  if (!res.ok) {
    throw new Error(res.error?.message || "Unknown error");
  }
  
  // just return if there is no data.
  if (!('data' in res)) return;

  // return the data if there is something to return.
  return res.data;
}

const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * Reads the current operating-system username.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}}
 */
function getUsername() {
  const functionName = "getUsername";

  try {
    const userInfo = unwrapSync(system.getUserInfo());
    const username = userInfo?.username;

    if (typeof username !== "string" || username.trim() === "") {
      return { ok: false, error: { message: `Error in [${functionName}]: username is not available.` } };
    }

    return { ok: true, data: username };
  } catch (err) {
    return {
      ok: false,
      error: {
        message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error."}`
      }
    };
  }
}; 

// JSON with specific paths read to get database_info.
const paths = file.readFileSyncJSON(String.raw`C:\Users\diego.SPLELAP133\Desktop\RRHH\App\config_files\paths.json`);
const database_info = file.readFileSyncJSON(paths.database_info_path); 

// get the app information from the app_info.json file
try{
  appInfo = file.readFileSyncJSON(paths.app_info_path);
}catch(err){
  // error could also be logged or handled here
  console.error("Error caught while reading app info:", err?.message ?? "Unknown error");
}; 

// First is to get the pool connection to the database 
// We do it from the main for safety reasons. 
const conn = db.getPoolSyncMySQL(database_info);


// From here let's do the handling.
/**
 * Creates the main application browser window and loads the initial page.
 * @returns {void}
 */
function createWindow(){
  // Creation of the browser window.
  const win = new BrowserWindow({
  width: 1920,
  height: 1080,
  minWidth: 1000,
  minHeight: 700,
  webPreferences: {
    preload: path.join(paths.project_path, 'preload', 'preload.cjs'), 
    contextIsolation: true,
    nodeIntegration: false,
    sandbox: false,
    },
  }); 

  win.loadFile(path.join(paths.project_path, 'src', 'pages', 'plants', 'index.html')); 
  win.webContents.openDevTools(); 
};

app.whenReady().then(createWindow); 

 
 
 
 

















/*
                                                                HANDLING RENDER PROCESSES CALLS
// IMPORTANT: All of the Main call returns, have a standard format to make it easier, more scalable and 
// faster to implement it on the renderer + easier to handle errors, we pass from try-catch to conditional
// structures.
// format: {'ok': true/false, 'data': ____, 'error':{'message': ___} }
// the idea is to handle the error message code, for this we need to check the database driver codes.
// WIP in this part...

// SYSTEM.
/**
 * Function to get the current operating system username.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}}
 */
ipcMain.handle(IPC.SYSTEM_GET_USERNAME, async () => getUsername());

// DATABASES.
/**
 * Function to handle the render call IPC.DB_EXECUTE_TRANS.
 * Packs arguments passed by the renderer on args.
 * Standard output format for all of the functions: {ok, data, error}, this way we can 
 * also handle it and get more error from the front.
 */
ipcMain.handle(IPC.DB_EXECUTE_TRANS, async (_event, args) => {
    console.log("[Main] Entered execution function."); 
    console.log("[Main] raw args:", args);
    // Decouple to get the arguments required to get the INSERT INTO query.
    const { query_params, read } = args || {};
    console.log("[Main] query_params: ", query_params); 
    console.log("[Main] read: ", read); 
    try {
        // Check for the validity of the object used for the querying.
        if (!query_params) {
            return { ok: false, error: { message: 'Error in [DB_EXECUTE_TRANS]: Invalid arguments: query_params required' } };
        }
        // Check if the query is for reading or we want to write something over the database.
        // If we want to read.
        if (read) {
            const data = await db.executeMySQL(conn, query_params, true);
            return { ok: true, "data": data};
        // If we want to write.
        } else {
            await db.executeMySQL(conn, query_params, false);
            return { ok: true};
        }
    // Handle the error in the standard way.
    } catch (err) {
        return { ok: false, error: { message: `Error caught in [DB_EXECUTE_TRANS]: ${err.message?? 'Error during the transaction execution'}`}};
    }
});

/**
 * Function to handle the render call IPC.DB_EXECUTE_TRANS_BATCH.
 * Packs arguments passed by the renderer on args.
 * Standard output format for all of the functions: {ok, data, error}, this way we can 
 * also handle it and get more error from the front.
 */
ipcMain.handle(IPC.DB_EXECUTE_TRANS_BATCH, async (_event, args) => {
    // Decouple to get the arguments required to get the INSERT INTO query.
    const { query_params_array, max_batch_size } = args || {};
    try {
        // Check for the validity of the object used for the querying.
        if (!Array.isArray(query_params_array)) {
            return { ok: false, error: { message: 'Error in [DB_EXECUTE_TRANS_BATCH]: Invalid arguments: query_params_array must be a valid array.' } };
        }
        await db.executeMySQLBatch(conn, query_params_array, max_batch_size);
        return { ok: true };
    // Handle the error in the standard way.
    } catch (err) {
        return { ok: false, error: { message: `Error caught in [DB_EXECUTE_TRANS_BATCH]: ${err.message?? 'Error during the batch transaction execution'}`}};
    }
});

/**
 * Function to get an SELECT query. It will get the args from the renderer.
 * And it will return the SELECT query for the fetching. (promise). 
 * @param {Object} args object argument that contains all the necessary information to build the query. It should have the following structure: e
 * @param {Object} args.from object with the table and alias of the FROM clause. 
 * @param {String} args.from.table name of the table we are going to query
 * @param {String} args.from.alias alias of the table for the query. 
 * @param {Object} args... the rest of the parameters are optional but basically they can be all the ones that queryHandler.dynamicSelect can actually support.
 * 
 * @returns {Promise<{ok: true, data: {sql: String, params: Array}} || {ok: false, error: {message: String}}>} standard response for async function with data return.
*/
ipcMain.handle(IPC.DB_SELECT, async (_event, args) => {
    // Decouple to get the arguments required to get the INSERT INTO query.
    const { cfg } = args || {};

    try {
        // Check for the validity of the object used for the querying.
      if (!cfg || typeof cfg !== 'object') {
        return { ok: false, error: { message: 'Error in [DB_SELECT]: Invalid arguments: cfg required' } };
        }
        
        // Get the SELECT query and params.
        const query_params = unwrapSync(queryHandler.dynamicSelect(cfg));
        // Return the standarized output.
        return { ok: true, data: query_params };
    } catch (err) {
        // Handle the error with the standard output.
        return { 
          ok: false, 
          error: { 
            message: `Error caught in main [IPC.DB_SELECT]: ${err?.message ?? 'Unknown error.'}`
          }
        };
    }
});

/**
 * Function to get an INSERT query. It will get the args from the renderer.
 * And it will return the INSERT query for the fetching. (promise). 
 */
ipcMain.handle(IPC.DB_INSERT, async (_event, args) => {
    // Decouple to get the arguments required to get the INSERT INTO query.
    const { options } = args || {};
    try{ 
        // Check for the validity of the object used for the querying. 
        if (!options || typeof options !== 'object') {
            return { ok: false, error: { message: 'Invalid arguments: options required' } };
        }
        // Get query parameters.
        const query_params = unwrapSync(queryHandler.dynamicInsert(options));
        // Return a standarized output with the data.
        return { ok: true, data: query_params };
    } catch (err) {
        // Handle the error with the standard output.
        return { 
          ok: false, 
          error: { 
            message: `Error caught in main [IPC.DB_INSERT]: ${err?.message ?? 'Unknown error.'}`}
          };
    }
});

/**
 * Function to get an UPDATE query. It will get the args from the renderer.
 * And it will return the INSERT query for the fetching. (promise). 
 */
ipcMain.handle(IPC.DB_UPDATE, async (_event, args) => {
    // Decouple to get the arguments required to get the UPDATE query.
    const { options } = args || {};
    try {
        // Check for the validity of the table. 
        if (!isObject(options)) {
            return { ok: false, error: { message: 'Invalid arguments' } };
        }
        // Get the UPDATE query.
        const query_params = unwrapSync(queryHandler.dynamicUpdate(options));
        // Return the standard input.
        return { ok: true, data: query_params };
    } catch (err) {
        // Handle the error also with the standard input.
        return { 
          ok: false, 
          error: { 
            message: `Error caught in main [IPC.DB_UPDATE]: ${err?.message ?? 'Unknown error.'}`}
          };
    }
});


/**
 * Function to get an UPDATE query. It will get the args from the renderer.
 * And it will return the INSERT query for the fetching. (promise). 
 */
ipcMain.handle(IPC.DB_DELETE, async (_event, args) => {
  // fail helper function
  const fail = (msg) => ({ok: false, error: {message: `Error in [IPC.DB_DELETE]: ${msg?? 'Unknown table.'}`}});

  // Decouple to get the arguments required to get the DELETE query
  const { options } = args || {};

    try {
      // Get the DELETE query.
      const query_params = unwrapSync(queryHandler.dynamicDelete(options));
      // Return the standard input.
      return { ok: true, data: query_params };
    } catch (err) {
        // Handle the error also with the standard input.
      return { 
          ok: false, 
          error: { 
            message: `Error caught in main [IPC.DB_DELETE]: ${err?.message ?? 'Unknown error.'}`
          }
      };
    }
});


// FILES 

/**
 * Function to read the CSV asynchronously from a filepath.
 */
ipcMain.handle(IPC.FILE_SAVE_CSV, async (_event, args) => {
    // Decoupling to get the filepath and arquero table.
    const { rows, filepath } = args || {};
    try {
        // check for the filepath. 
        if (!filepath) return { ok: false, error: { message: 'Invalid arguments: filepath required' } };
        // save it to a .csv.
        await file.saveFileCSV(rows, filepath);
        // return ok as operation finished properly.
        return { ok: true};
    } catch (err) {
        console.error('[IPC:FILE_SAVE_CSV]', err);
        return { ok: false, error: { message: err.message || 'Unknown file error.' } };
    }
});

/**
 * Function to read the CSV asynchronously from a filepath.
 * @params {string} filepath Filepath where the .csv is located.
 * @params {string} encoding Mode of codification.
 */
ipcMain.handle(IPC.FILE_READ_CSV, async (_event, args) => {
    // Decoupling to get the variables.
    const { filepath, encoding } = args || {};
    // Globe it on a block to handle the error. 
    try {
        // Check for the validity of the filepath. 
        if (!filepath) {
            return { ok: false, error: { message: 'Invalid arguments: filepath required' }, data: null };
        }
        // single assignment; pass encoding if provided
        const rows = await file.readFileCSV(filepath, encoding ?? 'utf8');
        // return a result.
        return { ok: true, data: rows };
    // If we have an error, return a controlled error result.
    } catch (err) {
        console.error('[IPC:FILE_READ_CSV]', err);
        return { ok: false, error: { message: err.message || 'Unknown file error.' }, data: null };
    }
});



/**
 * Function to read the CSV asynchronously from a filepath.
 */
ipcMain.handle(IPC.FILE_READ_EXCEL, async (_event, args) =>{
    // Decouple the args object to get the filepath.
    const {filepath} = args || {};
    try{
        // If no filepath, return the error.
        if (!filepath) return { ok: false, error: { message: 'Invalid arguments: filepath required' } };
        // Get the data read from the .csv as an object.
        const data = await file.readFileExcel(filepath);  
        // Return standard response.
        return {"ok": true, "data": data}
    // Error handling.
    }catch(err){
        // returning the error message but wrapped in a standard output format.
        return{"ok":false,"error": err.message || "Unkown database error."}
    }}
); 

/**
 * Function to read the CSV asynchronously from a filepath.
 */
ipcMain.handle(IPC.FILE_SAVE_EXCEL, async (_event, args) =>{
    // Decouple the args object to get the filepath.
    const {rows, filepath} = args;
    try{ 
        // 
        if (!filepath) return { ok: false, error: { message: 'Invalid arguments: filepath required' } };
        // Save arquero table to a .xlsx.
        await file.saveFileExcel(rows, filepath);  
        // Return standard response.
        return {"ok": true}
    // Error handling.
    }catch(err){
        // returning the error message but wrapped in a standard output format.
        return{"ok":false,"error": err.message || "Unkown database error."}
    }}
); 


/**
 * Function to read the CSV asynchronously from a filepath.
 */
ipcMain.handle(IPC.FILE_READ_JSON, async (_event, args) =>{
    // Decouple the args object to get the filepath.
    const {filepath} = args;
    console.log('JSON file desde el main handler: ', filepath);
    try{
        if (!filepath) return { ok: false, error: { message: 'Invalid arguments: filepath required'}};
        // Get a plain object from a .JSON file.
        const data = await file.readFileJSON(filepath);  
        // Return standard response.
        return {"ok": true, 'data': data}
    // Error handling.
    }catch(err){
        // returning the error message but wrapped in a standard output format.
        return{"ok":false,"error": err.message || "Unkown database error."}
    }}
); 

// DIALOG HANDLING.


/**
 * Function to open the dialog for file loading. 
 */
ipcMain.handle(IPC.OPEN_FILE_DIALOG, async (_event, args) => {
  const { filters } = args || {};

  const result = await dialog.showOpenDialog({
    properties: ["openFile"],
    filters: filters || [
      { name: "All Files", extensions: ["*"] }
    ]
  });

  if (result.canceled || !result.filePaths.length) {
    return { ok: false, error: "User cancelled file selection"};
  }

  return { ok: true, data: result.filePaths[0] }; // first selected file
});


/** 
 * Function that will show the number of uncommon rows that is going to be appended to the fatherTable (dbtable).
 * 
 */
ipcMain.handle(IPC.CONFIRM_INSERT, async (_event, args) => {
  const { rows, tableName } = args || {};

  const message = `You are about to insert ${rows} row${rows === 1 ? '' : 's'} into table "${tableName}".`;
  const detail  = `Press "Insert" to commit the changes.\nPress "Cancel" to discard and keep only the database data.`;

  const result = await dialog.showMessageBox({
    type: "question",
    buttons: ["Cancel", "Insert"],
    defaultId: 1,   // default to Insert
    cancelId: 0,
    title: "Confirm insertion",
    message,
    detail,
  });

  // result.response is index of clicked button
  const confirmed = result.response === 1;

  // We will unwrap this, in case it is true, then operation was accepted. 
  return { ok: true, data: confirmed};
});



/**
 * Function to confirm the insert of the projectId into the master table.
 */
ipcMain.handle(IPC.CONFIRM_INSERT_KEY_COLUMN, async (_event, args) => {
  const {
    title = "Confirm insertion",
    message = "The operation could not be completed successfully.",
    detail = "",
  } = args || {};

  const result = await dialog.showMessageBox({
    type: "question",
    buttons: ["Cancel", "Insert"],
    defaultId: 1,
    cancelId: 0,
    title,
    message,
    detail,
  });

  const confirmed = result.response === 1;
  return { ok: true, data: confirmed };
});


/**
 * Function to notify that the insertion of the projectId into the master table was rejected.
 */
ipcMain.handle(IPC.REJECT_INSERT_KEY_COLUMN, async (_event, args) => {
  const {
    title = "Insertion rejected",
    message = "The operation could not be completed successfully.",
    detail = "",
  } = args || {};

  await dialog.showMessageBox({
    type: "warning",
    buttons: ["Confirm"],
    defaultId: 0,
    title,
    message,
    detail,
  });

  return { ok: true, data: true };
});


/** 
 * Function to show that there is an error loading the data.
 * This will be launched due to column mismatch between the loaded file and columns of the defined tables. 
 */
ipcMain.handle(IPC.SHOW_ERROR_DIALOG, async (_event, args) => {
  const {
    title = "Error",
    message = "An error occurred.",
    detail = "",
  } = args || {};

  // pure informative checkboxes can be silenced.
  try{
    await dialog.showMessageBox({
      type: "error",
      buttons: ["OK"],
      defaultId: 0,
      title,
      message,
      detail,
    });
  }catch(_){}
  // nothing special to return, but keep the contract
  return { ok: true };
});


/**
 * Function to show a success dialog. 
 * This will be launched when data is loaded successfully.
 */
ipcMain.handle(IPC.SHOW_SUCCESS_DIALOG, async (_event, args) => {
  const {
    title = "Operation completed",
    message = "The operation finished successfully.",
    detail = "",
  } = args || {};

  // pure informative checkboxes can be silenced.
  try {
    await dialog.showMessageBox({
      type: "info",              // could also be "none"
      buttons: ["OK"],
      defaultId: 0,
      title,
      message,
      detail,
    });
  }catch(_){}

  return { ok: true };
});


/**
 * Function to show a success dialog. 
 * This will be launched when data is loaded successfully.
 */
ipcMain.handle(IPC.CONFIRM_COMMIT_OP, async (_event, args) => {
  console.log("Entered [main:CONFIRM_COMMIT_OP] with args: ", args);
  const {
    title = "Save changes",
    message = "Press 'Accept' if you want to commit the performed changes to the database. \nPress 'Cancel' if you want to discard the changes and keep the database data.",
    detail = "",
  } = args || {};

  // the response will be something like {response: 0, checkboxChecked: false} if 'ok' was pressed, {response: 1, checkboxChecked: false} if 'cancel' was pressed.
  // we will just unwrap the response to get the resolution of the confirmation.
  let resolution; 
  // wrap it in a try-catch block to be able to perform error handling in case the user presses 'esc' during the dialog opernning.
  try{
    resolution = await dialog.showMessageBox({
    type: "info",              // could also be "none"
    buttons: ["Accept", "Cancel"],
    defaultId: 0,
    title,
    message,
    detail,
  });
  } catch (err) {
    return {
      ok: false, 
      error: {
        message: `Error caught in [main:CONFIRM_COMMIT_OP]: ${err?.message?? 'Error somewhere in the dialog process.'}`
      }
    };
  }; 
  
  // data --> true if 'ok' was pressed, false if 'cancel' was pressed.
  // 'esc' will be taken as 'cancel' as well.
  return { ok: true, data: resolution.response === 0? true : false }; // true if 'ok' was pressed, false if 'cancel' was pressed
});




/** 
 * Function to save the file dialog. 
 * Filters are provided from the exterior. {name: Excel, extensions: ['xlsx']}
 */
ipcMain.handle(IPC.SAVE_FILE_DIALOG, async (_event, args) => {
  const {
    filters,
    defaultPath,
    title,
    buttonLabel,
  } = args || {};

  const result = await dialog.showSaveDialog({
    title: title || "Save file",
    buttonLabel: buttonLabel || "Save",
    defaultPath, // e.g. "myfile.txt" or an absolute path
    filters: filters || [
      { name: "All Files", extensions: ["*"] },
    ],
  });

  if (result.canceled || !result.filePath) {
    return { ok: false, error: "User cancelled file saving" };
  }

  // result.filePath is a string (not an array like openDialog)
  return { ok: true, data: result.filePath };
});




ipcMain.handle(IPC.FILE_SAVE_JSON, async (_event, args) => {
  const {
    object,
    encoding = "utf-8",
    filepath,
  } = args || {};

  try {
    // 1. Validate object
    if (object === undefined) {
      return {
        ok: false,
        error: { message: "Error in [FILE_SAVE_JSON]: 'object' is undefined." },
      };
    }

    // 2. Resolve filepath (use dialog if not provided)
    let targetPath = filepath;

    if (!targetPath) {
      const { canceled, filePath } = await dialog.showSaveDialog({
        title: "Save JSON file",
        defaultPath: "data.json",
        filters: [{ name: "JSON Files", extensions: ["json"] }],
      });

      if (canceled || !filePath) {
        return {
          ok: false,
          error: { message: "Error in [FILE_SAVE_JSON]: save operation canceled by user." },
        };
      }

      targetPath = filePath;
    }

    // 3. Stringify JSON
    const json = JSON.stringify(object, null, 2); // pretty-print with 2 spaces

    // 4. Write file
    await fs.writeFile(targetPath, json, { encoding });

    return {
      ok: true,
      data: { filepath: targetPath },
    };
  } catch (err) {
    console.error("Error in [FILE_SAVE_JSON]:", err);
    return {
      ok: false,
      error: { message: err.message },
    };
  }
});


/**
 * Function to get the sharepoint authorization token.
 * If sharepointToken is already available, it is returned without opening a new MSAL flow.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}} standard response for the operation.
 */
ipcMain.handle(IPC.MSAL_GET_AUTH_TOKEN, async () => {
  try {
    if (isNonEmptyString(sharepointToken)) {
      return { ok: true, data: sharepointToken };
    }

    if (!isObject(appInfo)) {
      return {
        ok: false,
        error: { message: "Error in [MSAL_GET_AUTH_TOKEN]: appInfo is not available." }
      };
    }

    sharepointAccessResult = await unwrap(getAccessToken(appInfo));

    if (!isObject(sharepointAccessResult) || !isNonEmptyString(sharepointAccessResult.accessToken)) {
      return {
        ok: false,
        error: { message: "Error in [MSAL_GET_AUTH_TOKEN]: SharePoint auth did not return a valid access token." }
      };
    }

    sharepointToken = sharepointAccessResult.accessToken;

    return { ok: true, data: sharepointToken };
  } catch (err) {
    console.error("Error in [MSAL_GET_AUTH_TOKEN]:", err);
    return { ok: false, error: { message: err?.message ?? "Unknown error." } };
  }
});
