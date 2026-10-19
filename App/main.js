import constants from './preload/data.cjs';
import locationValidation from './preload/location_validation.cjs';
import {app, BrowserWindow, ipcMain, dialog, shell} from 'electron';
import * as db from './main/ipcHandlers/DatabaseHandler.js'; 
import * as queryHandler from './main/ipcHandlers/QueryHandler.js';
import * as file from './main/ipcHandlers/FileHandler.js'
import * as system from './main/ipcHandlers/SystemHandler.js';
import { getAccessToken } from './main/ipcHandlers/MSALAuth.js';
import { isFileBuffer, isMicrosoftGraphClient, isNonEmptyString } from './src/functions/utilities/type_utilities.js';
import * as path from 'path'; 
import * as fs from 'fs/promises';
import * as microsoftGraph from './main/ipcHandlers/MicrosoftGraph.js';
import { createGraphClient } from './main/ipcHandlers/MicrosoftGraph.js';
import { Client as MicrosoftGraphClientConstructor } from '@microsoft/microsoft-graph-client';
import { 
  getEmployeeAndPositionInformationForEmployeeIdQueryParams
} from "./src/queries/SELECT/queryWrappers.js";

globalThis.locationValidation = locationValidation;

const { IPC } = constants;     

/**
 * Helpers for the fail.
 * @param {String} functionName name of the function where the error occurred.
 * @param {String} msg error message describing the failure.
 * @returns {{ok: false, error: {message: string}}} Standardized error object.
 */
const failCatch = (functionName, msg) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${msg?? 'Unknown error.'}`}})
const fail = (functionName, msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? 'Unknown error.'}`}})


// variable that initially is set to null
let sharepointAccessResult;
let username;
let employeeId;
let employeeName, employeeSurname, employeePositions, employeeInitials, employeePositionIds;
// employeePositionIds and employeePositions should be arrays because they can have more than one.
let appInfo;
let microsoftGraphClient;
let microsoftGraphInitializationPromise;

/**
 * @typedef {Object} MicrosoftGraphDriveItemCacheEntry
 * @property {Object} driveItem Structured-cloneable DriveItem returned by Microsoft Graph.
 * @property {number} cachedAt Unix timestamp, in milliseconds, when the item was cached.
 */

/**
 * @typedef {Object} MicrosoftGraphCachedDrive
 * @property {string} id Microsoft Graph drive ID.
 * @property {string} name SharePoint drive name.
 * @property {Object.<string, MicrosoftGraphDriveItemCacheEntry>} itemsByPath Items indexed by canonical encoded path.
 */

/**
 * @typedef {Object} MicrosoftGraphCachedSite
 * @property {string} [siteId] Microsoft Graph site ID, once resolved.
 * @property {Object.<string, MicrosoftGraphCachedDrive>} drivesByName Drives indexed by their exact SharePoint names.
 */

/**
 * In-memory Microsoft Graph cache indexed by canonical site URL, exact drive
 * name, and canonical encoded DriveItem path. The cache contains no access
 * tokens or SDK client instances.
 *
 * {
 *   [siteURL]: {
 *     siteId: "<siteId>",
 *     drivesByName: {
 *       [driveName]: {
 *         ...driveData,
 *         itemsByPath: {
 *           [filePath]: { driveItem: {...}, cachedAt: Number }
 *         }
 *       }
 *     }
 *   }
 * }
 *
 * @type {Object.<string, MicrosoftGraphCachedSite>}
 */
let microsoftGraphDrivesCache = {};

/**
 * Clears all cached Microsoft Graph site, drive, and DriveItem data while
 * leaving authentication and client state unchanged.
 * @returns {void}
 */
function resetMicrosoftGraphDrivesCache() {
  microsoftGraphDrivesCache = {};
}

/**
 * Clears the Graph cache, current MSAL result, SDK client, and any stored
 * initialization promise. Called when Electron or the Windows user session is
 * ending.
 * @returns {void}
 */
function resetMicrosoftGraphSessionState() {
  resetMicrosoftGraphDrivesCache();
  sharepointAccessResult = undefined;
  microsoftGraphClient = undefined;
  microsoftGraphInitializationPromise = undefined;
}

/**
 * Produces one stable cache key for equivalent SharePoint site URLs.
 * @param {string} siteURL SharePoint site URL.
 * @returns {string} Canonical HTTPS site URL.
 * @throws {Error} If siteURL is malformed or does not use HTTPS.
 */
function normalizeMicrosoftGraphSiteURL(siteURL) {
  const parsedSiteURL = new URL(siteURL.trim());
  if (parsedSiteURL.protocol !== "https:") {
    throw new Error("siteURL must be a valid HTTPS URL.");
  }

  parsedSiteURL.search = "";
  parsedSiteURL.hash = "";
  const pathname = parsedSiteURL.pathname.replace(/\/+$/, "");
  return pathname ? `${parsedSiteURL.origin}${pathname}` : parsedSiteURL.origin;
}

/**
 * Produces the same encoded representation for equivalent DriveItem paths by
 * normalizing separators, removing empty segments, and encoding each segment.
 * @param {string} filePath Path to a DriveItem within a drive.
 * @returns {string} Canonical encoded path used as the cache key.
 * @throws {Error} If the path is empty or contains relative segments.
 */
function normalizeMicrosoftGraphFilePath(filePath) {
  const rawSegments = filePath
    .trim()
    .replaceAll("\\", "/")
    .split("/")
    .filter((segment) => segment.length > 0);

  if (rawSegments.length === 0) {
    throw new Error("filePath must contain at least one path segment.");
  }

  return rawSegments.map((segment) => {
    let decodedSegment;
    try {
      decodedSegment = decodeURIComponent(segment);
    } catch {
      decodedSegment = segment;
    }

    if (decodedSegment === "." || decodedSegment === "..") {
      throw new Error("filePath must not contain relative path segments.");
    }
    return encodeURIComponent(decodedSegment);
  }).join("/");
}


const ACCESS_TOKEN_EXPIRY_SKEW_MS = 60_000;
const MICROSOFT_GRAPH_SIMPLE_UPLOAD_MAX_BYTES = 250 * 1024 * 1024;

// estos son los accesos permitidos para modificar ciertas funcionalidades dentro de la aplicación.
const ALLOWED_EMPLOYEEIDS_TO_MOD_POSITION_REEQUIREMENTS = new Set(['1/0087', '1/0002', '1/0013']);
const ALLOWED_EMPLOYEEIDS_TO_MOD_DATABASE_TABLES = new Set(['1/0087', '1/0002', '1/0013']);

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
 * Resolves and unwraps the app's standard asynchronous result shape.
 * @param {Promise<{ok: boolean, data?: any, error?: {message?: string}}>|{ok: boolean, data?: any, error?: {message?: string}}} resultPromise Result or promise to unwrap.
 * @returns {Promise<any>} The result's data property, or undefined when no data is present.
 * @throws {Error} If the result is malformed or represents a failed operation.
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


/**
 * Validation of a variable as an object.
 * @param {any} x object
 * @returns {boolean} True if the variable is an object and not an array, false otherwise.
 */
const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);


/**
 * Returns whether an MSAL result contains a token that will remain usable beyond
 * a small expiry buffer.
 * @param {*} result MSAL authentication result.
 * @returns {boolean}
 */
function hasUsableSharepointAccessToken(result) {
  if (!isObject(result) || !isNonEmptyString(result.accessToken)) return false;

  const expiresAt = result.expiresOn instanceof Date
    ? result.expiresOn.getTime()
    : new Date(result.expiresOn).getTime();

  return Number.isFinite(expiresAt)
    && expiresAt > Date.now() + ACCESS_TOKEN_EXPIRY_SKEW_MS;
}

/**
 * Acquires a current SharePoint/Microsoft Graph token and keeps it in the main
 * process. A new interactive flow is started when the previous token is absent
 * or close to expiry. Acquiring a new token also clears the Graph data cache.
 * @returns {Promise<object>} a valid MSAL authentication result.
 * @throws {Error} If application configuration is missing or authentication fails.
 */
async function getValidSharepointAccessResult() {
  if (hasUsableSharepointAccessToken(sharepointAccessResult)) {
    return sharepointAccessResult;
  }

  if (!isObject(appInfo)) {
    throw new Error("appInfo is not available.");
  }

  const nextAccessResult = await unwrap(getAccessToken(appInfo));
  if (!hasUsableSharepointAccessToken(nextAccessResult)) {
    throw new Error("SharePoint authentication did not return a usable access token.");
  }

  // A newly acquired token starts a new Graph session for cache purposes.
  resetMicrosoftGraphDrivesCache();
  sharepointAccessResult = nextAccessResult;
  microsoftGraphClient = undefined;
  return sharepointAccessResult;
}

/**
 * Creates a Microsoft Graph client with a current access token and stores it in
 * the main process. Concurrent initialization requests share the same promise.
 * @returns {Promise<import("@microsoft/microsoft-graph-client").Client>}
 */
async function initializeMicrosoftGraphClient() {
  if (microsoftGraphInitializationPromise) {
    return microsoftGraphInitializationPromise;
  }

  microsoftGraphInitializationPromise = (async () => {
    const accessResult = await getValidSharepointAccessResult();
    const graphClient = unwrapSync(createGraphClient(accessResult.accessToken));
    if (!isMicrosoftGraphClient(graphClient, MicrosoftGraphClientConstructor)) {
      throw new Error("Microsoft Graph client initialization returned an invalid client instance.");
    }
    microsoftGraphClient = graphClient;
    return microsoftGraphClient;
  })();

  try {
    return await microsoftGraphInitializationPromise;
  } finally {
    microsoftGraphInitializationPromise = undefined;
  }
}

/**
 * Returns the current Graph client when both it and its access token are usable;
 * otherwise initializes a new client.
 * @returns {Promise<{client: import("@microsoft/microsoft-graph-client").Client, reused: boolean}>}
 */
async function getOrInitializeMicrosoftGraphClient() {
  if (
    isMicrosoftGraphClient(microsoftGraphClient, MicrosoftGraphClientConstructor)
    && hasUsableSharepointAccessToken(sharepointAccessResult)
  ) {
    return { client: microsoftGraphClient, reused: true };
  }

  const client = await initializeMicrosoftGraphClient();
  return { client, reused: false };
}

/**
 * Converts Graph client initialization into an IPC-safe status response.
 * @param {string} functionName IPC handler name used in error messages.
 * @param {boolean} forceInitialization Whether to initialize without checking for an existing client.
 * @returns {Promise<{ok: true, data: {initialized: true, reused: boolean}} | {ok: false, error: {message: string}}>}
 */
async function handleMicrosoftGraphClientRequest(functionName, forceInitialization = false) {
  try {
    let reused = false;
    if (forceInitialization) {
      await initializeMicrosoftGraphClient();
    } else {
      ({ reused } = await getOrInitializeMicrosoftGraphClient());
    }

    return { ok: true, data: { initialized: true, reused } };
  } catch (err) {
    console.error(`Error in [${functionName}]:`, err);
    return {
      ok: false,
      error: { message: `Error in [${functionName}]: ${err?.message ?? "Unknown error."}` },
    };
  }
}

/**
 * Reads the current operating-system username.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}}
 */
function getUsername() {
  const functionName = "getUsername";

  if (isNonEmptyString(username)) { return {ok: true, data: username}};

  try {
    const userInfo = unwrapSync(system.getUserInfo());
    username = userInfo?.username;

    if (typeof username !== "string" || username.trim() === "") {
      return { ok: false, error: { message: `Error in [${functionName}]: username is not available.` } };
    }

    username = username.trim();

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


/**
 * Function to get the employee ID associated with a given username.
 * @param {string} employeeDatabaseTableName The name of the database table containing employee information.
 * @returns {Promise<{ok: true, data: string} | {ok: false, error: {message: string}}>} The employee ID associated with the given username, or an error if not found.
 */
async function getEmployeeIdFromUsername(employeeDatabaseTableName) {
  const functionName = "getEmployeeIdFromUsername";

  try {
    const currentUsername = unwrapSync(getUsername());
    const selectCfg = {
      select: ["employeeId"],
      from: { table: employeeDatabaseTableName },
      filters: { username: currentUsername },
      allowedCols: ["employeeId", "username"],
      limit: 2
    };

    const queryParams = unwrapSync(queryHandler.dynamicSelect(selectCfg));
    const data = await db.executeMySQL(conn, queryParams, true);
    const rows = data?.rows;

    if (!Array.isArray(rows) || rows.length === 0) {
      return fail(functionName, "No employee found for the given username.");
    }
    if (rows.length > 1) {
      return fail(functionName, "Multiple rows were returned.");
    }

    const row = rows[0];
    const employeeId = row?.employeeId;
    if (!isNonEmptyString(employeeId)) {
      return fail(functionName, "The employee record does not contain a valid employeeId.");
    }

    return { ok: true, data: employeeId.trim() };

  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }
}; 


/**
 * Function to get all the base information of a user based on the employee ID.
 * @returns {Promise<{ok: true, data: {employeePositions: string[], employeePositionIds: Array, employeeName: string, employeeSurname: string, employeeInitials: string}} | {ok: false, error: {message: string}}>} The base information of the employee, or an error if not found.
 */
async function getAllEmployeeBaseInformation() {
  const functionName = 'getAllEmployeeBaseInformation';
  
  // get the employee ID for the user
  try{
    if (!isNonEmptyString(employeeId)) {
      employeeId = await unwrap(getEmployeeIdFromUsername('employees'));
    };
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }; 

  if (
    !Array.isArray(employeePositions)
    || !Array.isArray(employeePositionIds)
    || !isNonEmptyString(employeeName)
    || !isNonEmptyString(employeeSurname)
    || !isNonEmptyString(employeeInitials)
  ) {
    try {
      const queryParams = unwrapSync(getEmployeeAndPositionInformationForEmployeeIdQueryParams(employeeId));
      const result = await db.executeMySQL(conn, queryParams, true);
      const rows = result?.rows;

      if (!Array.isArray(rows) || rows.length === 0) {
        return fail(functionName, "No employee found for the given employeeId.");
      }

      const row = rows[0];
      if (!isNonEmptyString(row?.Name) || !isNonEmptyString(row?.Surname)) {
        return fail(functionName, "The employee record does not contain a valid Name or Surname.");
      }

      employeeName = row.Name.trim();
      employeeSurname = row.Surname.trim();
      employeeInitials = `${employeeName.charAt(0)}${employeeSurname.charAt(0)}`.toUpperCase();

      const positionNames = new Set();
      const positionIds = new Set();
      for (const employeeRow of rows) {
        const names = Array.isArray(employeeRow?.positionName) ? employeeRow.positionName : [employeeRow?.positionName];
        const ids = Array.isArray(employeeRow?.positionId) ? employeeRow.positionId : [employeeRow?.positionId];
        for (const name of names) {
          if (isNonEmptyString(name)) positionNames.add(name.trim());
        }
        for (const id of ids) {
          if (id !== null && id !== undefined && id !== "") positionIds.add(id);
        }
      }
      employeePositions = Array.from(positionNames);
      employeePositionIds = Array.from(positionIds);
    } catch (err) {
      return failCatch(functionName, err?.message ?? "Unknown error.");
    }
  }

  return {
    ok: true,
    data: { employeePositions, employeePositionIds, employeeName, employeeSurname, employeeInitials },
  };
}


/**
 * Gets the current employee's avatar details from the shared base-information lookup.
 * @returns {Promise<{ok: true, data: {position: string | null, fullName: string, avatar: string, initials: string}} | {ok: false, error: {message: string}}>}
 */
async function getUserAvatarInfo() {
  const functionName = "getUserAvatarInfo";

  try {
    const employeeInfo = await unwrap(getAllEmployeeBaseInformation());
    const fullName = `${employeeInfo.employeeName} ${employeeInfo.employeeSurname}`;
    const avatar = employeeInfo.employeeInitials;
    return {
      ok: true,
      data: {
        position: employeeInfo.employeePositions[0] ?? null,
        fullName,
        avatar,
        initials: avatar,
      },
    };
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }
}

// JSON with specific paths read to get database_info.
const paths = file.readFileSyncJSON(String.raw`C:\Users\diego.SPLELAP133\Desktop\RRHH\App\config_files\paths.json`);
const database_info = file.readFileSyncJSON(paths.database_info_path); 

// get the username
try{
  username = unwrapSync(getUsername());
}catch(err){
  console.error("Error getting the username from the OS:", err?.message ?? "Unknown error");
}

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

  win.loadFile(path.join(paths.project_path, 'src', 'pages', 'menu', 'index.html')); 
  win.webContents.openDevTools(); 

  // Windows can end the OS session without Electron's normal quit sequence.
  win.on("session-end", resetMicrosoftGraphSessionState);
};

app.on("before-quit", resetMicrosoftGraphSessionState);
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


/**
 * Function to get the employeeId associated with a given username.
 * Function checks the validity of the provided username and retrieves the corresponding employeeId from the employees database table.
*/
ipcMain.handle(IPC.SYSTEM_GET_EMPLOYEEID, async (_event, args) => {
  const functionName = "IPC:SYSTEM_GET_EMPLOYEEID";

  if (isNonEmptyString(employeeId)) return {ok: true, data: employeeId};

  let {
    employeeDatabaseTableName
  } = args || {};

  if (!isNonEmptyString(employeeDatabaseTableName)) return fail(functionName, "employeeDatabaseTableName must be a non-empty string.");

  employeeDatabaseTableName = employeeDatabaseTableName.trim();

  try {
    employeeId = await unwrap(getEmployeeIdFromUsername(employeeDatabaseTableName));
  } catch (err) {
    return failCatch(functionName, err?.message);
  }

  return {ok: true, data: employeeId};
});


/** 
 * Function to get the full name and initials of the current employee.
 * @returns {Promise<{ok: true, data: {fullName: string, initials: string}} | {ok: false, error: {message: string}}>} The full name and initials of the employee, or an error if not found.
 */
ipcMain.handle(IPC.SYSTEM_GET_EMPLOYEE_AVATAR_INFO, async () => await getUserAvatarInfo());

/**
 * Returns cached or queried base information for the current employee.
 * @returns {Promise<{ok: true, data: {employeePositions: string[], employeePositionIds: Array, employeeName: string, employeeSurname: string, employeeInitials: string}} | {ok: false, error: {message: string}}>}
 */
ipcMain.handle(IPC.SYSTEM_GET_ALL_EMPLOYEE_BASE_INFORMATION, async () => await getAllEmployeeBaseInformation());


/**
 * Opens a validated HTTPS URL in the user's default browser.
 * @param {import("electron").IpcMainInvokeEvent} _event Electron IPC invocation event.
 * @param {{url?: string}} args Renderer arguments.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} Standard IPC result.
 */
ipcMain.handle(IPC.OPEN_EXTERNAL, async (_event, args) => {
  const functionName = "IPC:OPEN_EXTERNAL";
  const fail = (message) => ({
    ok: false,
    error: { message: `Error in [${functionName}]: ${message ?? "Unknown error."}` },
  });
  const failCatch = (message) => ({
    ok: false,
    error: { message: `Error caught in [${functionName}]: ${message ?? "Unknown error."}` },
  });

  if (!isNonEmptyString(args?.url)) {
    return fail("'url' must be a non-empty string.");
  }

  let parsedURL;
  try {
    parsedURL = new URL(args.url.trim());
  } catch {
    return fail("'url' must be a valid URL.");
  }

  if (parsedURL.protocol !== "https:") {
    return fail("Only HTTPS URLs can be opened externally.");
  }

  try {
    await shell.openExternal(parsedURL.href);
    return { ok: true };
  } catch (err) {
    return failCatch(err?.message);
  }
});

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
 * Function to read a PDF asynchronously from a filepath.
 */
ipcMain.handle(IPC.FILE_READ_PDF, async (_event, args) => {
    const {filepath} = args || {};
    try {
        if (!filepath) return { ok: false, error: { message: 'Invalid arguments: filepath required' }, data: null };
        const data = await file.readFilePDF(filepath);
        return {ok: true, data};
    } catch (err) {
        console.error('[IPC:FILE_READ_PDF]', err);
        return {ok: false, error: {message: err.message || 'Unknown file error.'}, data: null};
    }
});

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
 * Saves XLSX bytes generated by Tabulator/SheetJS in the renderer.
 */
ipcMain.handle(IPC.FILE_SAVE_EXCEL_BUFFER, async (_event, args) => {
    const {fileBuffer, filepath} = args || {};

    try {
        await file.saveFileExcelBuffer(fileBuffer, filepath);
        return {ok: true};
    } catch (err) {
        return {
            ok: false,
            error: {message: err?.message ?? "Unknown Excel file error."}
        };
    }
});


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
 * Shows a dialog in which the user chooses one of the supplied options.
 * Electron displays `header` as the main heading and `message` as its detail.
 * @params {MouseEvent} _event The mouse event that triggered the dialog.
 * @params {object} args The arguments containing header, title, message, and options.
 * @params {String[]} options The array of options the user can choose from.
 * @returns {Promise<{ok: true, data: {selectedIndex: number, selectedOption: string}} | {ok: false, error: {message: string}}>} The selected option and its array index.
 */
ipcMain.handle(IPC.SHOW_CHOICE_DIALOG, async (_event, args) => {
  const functionName = "IPC:SHOW_CHOICE_DIALOG";
  const {
    header,
    title,
    message,
    options,
  } = args || {};

  if (typeof header !== "string" || header.trim().length === 0) {
    return fail(functionName, "header must be a non-empty string.");
  }

  if (typeof title !== "string" || title.trim().length === 0) {
    return fail(functionName, "title must be a non-empty string.");
  }

  if (typeof message !== "string") {
    return fail(functionName, "message must be a string.");
  }

  if (
    !Array.isArray(options)
    || options.length === 0
    || options.some((option) => typeof option !== "string" || option.trim().length === 0)
  ) {
    return fail(functionName, "options must be a non-empty array of non-empty strings.");
  }

  const normalizedOptions = options.map((option) => option.trim());

  try {
    const result = await dialog.showMessageBox({
      type: "question",
      buttons: normalizedOptions,
      defaultId: 0,
      title: title.trim(),
      message: header.trim(),
      detail: message.trim(),
    });

    return {
      ok: true,
      data: {
        selectedIndex: result.response,
        selectedOption: normalizedOptions[result.response],
      },
    };
  } catch (err) {
    return failCatch(functionName, err?.message);
  }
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


/**
 * Gets the byte size of a file without blocking the main process.
 * Expects a valid file path as input.
 * @param {Object} args - The arguments object.
 * @param {string} args.path - Full file path to check.
 * @returns {Promise<{ok: true, data: number} | {ok: false, error: {message: string}}>}
 */
ipcMain.handle(IPC.GET_FILE_BYTE_SIZE, async (_event, args) => {
  return file.getFileByteSize(args?.path);
});


/**
 * IPC handler to save a JSON file.
 * Expects an object, encoding, and optional filepath.
 */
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
 * IPC handler to validate user position requirements modification permissions.
 * Expects an object with the employeeDatabaseTableName.
 */
ipcMain.handle(IPC.VALIDATE_USER_POSITION_REQUIREMENTS_MOD, async (_event, args) => {

  const fail = (message) => ({ ok: false, error: { message: `Error in [IPC.VALIDATE_USER_POSITION_REQUIREMENTS_MOD]: ${message ?? 'Unknown Error'}` } });
  const failCatch = (message) => ({ ok: false, error: { message: `Error caught in [IPC.VALIDATE_USER_POSITION_REQUIREMENTS_MOD]: ${message ?? 'Unknown Error'}` } });

  let {
    employeeDatabaseTableName 
  } = args || {};

  if (!isNonEmptyString(employeeDatabaseTableName)) return fail("employeeDatabaseTableName must be a non-empty string."); 

  // get the current user id 
  let userId;
  try{
    userId = await unwrap(window.api.getEmployeeIdFromUsername()); // Replace with actual logic to get the current user ID.
    if (!isNonEmptyString(userId)) return fail('Invalid user ID retrieved from the username.');
  
  }catch(err){
    return failCatch(err.message?? 'Error getting user ID from the username in the database table');
  };

  // check if the userId is a valid employeeId 
  return {
    ok: true, 
    data: ALLOWED_EMPLOYEEIDS_TO_MOD_POSITION_REEQUIREMENTS.has(userId)
  };

});


/** 
 * IPC handler to validate user database tables modification permissions.
 * Expects an object with the employeeDatabaseTableName.
 */
ipcMain.handle(IPC.VALIDATE_USER_DATABASE_TABLES_MOD, async (_event, args) => {

  const fail = (message) => ({ ok: false, error: { message: `Error in [IPC.VALIDATE_USER_DATABASE_TABLES_MOD]: ${message ?? 'Unknown Error'}` } });
  const failCatch = (message) => ({ ok: false, error: { message: `Error caught in [IPC.VALIDATE_USER_DATABASE_TABLES_MOD]: ${message ?? 'Unknown Error'}` } });

  let {
    employeeDatabaseTableName 
  } = args || {};

  if (!isNonEmptyString(employeeDatabaseTableName)) return fail("employeeDatabaseTableName must be a non-empty string."); 

  let userId;
  try {
    userId = await unwrap(getEmployeeIdFromUsername(employeeDatabaseTableName.trim()));
    if (!isNonEmptyString(userId)) return fail('Invalid user ID retrieved from the username.');
  } catch (err) {
    return failCatch(err.message?? 'Error getting user ID from the username in the database table');
  }

  return {
    ok: true, 
    data: ALLOWED_EMPLOYEEIDS_TO_MOD_DATABASE_TABLES.has(userId)
  };

});



/**
 * Initializes and retains a Microsoft Graph client in the main process.
 * SDK client instances are intentionally not returned because Electron IPC can
 * only transfer structured-cloneable values.
 * @returns {Promise<{ok: true, data: {initialized: true, reused: boolean}} | {ok: false, error: {message: string}}>} IPC-safe initialization status.
 */
ipcMain.handle(IPC.INIT_MICROSOFT_GRAPH_CLIENT, async () => {
  return handleMicrosoftGraphClientRequest("IPC:INIT_MICROSOFT_GRAPH_CLIENT", true);
});

/**
 * Ensures a usable Microsoft Graph client exists in the main process. If the
 * client is missing or its token is expired, the shared initializer is called.
 * The SDK client itself is not returned through Electron IPC.
 * @returns {Promise<{ok: true, data: {initialized: true, reused: boolean}} | {ok: false, error: {message: string}}>} IPC-safe client status.
 */
ipcMain.handle(IPC.GET_MICROSOFT_GRAPH_CLIENT, async () => {
  return handleMicrosoftGraphClientRequest("IPC:GET_MICROSOFT_GRAPH_CLIENT");
});


/**
 * Retrieves a Microsoft Graph DriveItem by SharePoint site URL, drive name, and
 * item path. Site IDs, drive metadata, and DriveItems are resolved lazily and
 * cached in the main process. A valid cache hit avoids Microsoft Graph calls.
 *
 * The returned value is structured-cloneable and never exposes the Graph SDK
 * client or access token to the renderer.
 *
 * @param {import("electron").IpcMainInvokeEvent} _event Electron IPC invocation event.
 * @param {Object} args Renderer arguments.
 * @param {string} args.siteURL HTTPS URL of the SharePoint site.
 * @param {string} args.driveName Exact name of the drive within the site.
 * @param {string} args.filePath Path to the DriveItem within the drive.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} Standard IPC result containing the cached or retrieved DriveItem.
 */
ipcMain.handle(IPC.GET_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH, async (_event, args) => {
  const functionName = "IPC:GET_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH";

  let { siteURL, driveName, filePath } = args || {};

  if (!isNonEmptyString(siteURL) || !isNonEmptyString(driveName) || !isNonEmptyString(filePath)) {
    return fail(functionName, "'siteURL', 'driveName', and 'filePath' must be non-empty strings.");
  }

  try {
    siteURL = normalizeMicrosoftGraphSiteURL(siteURL);
    driveName = driveName.trim();
    filePath = normalizeMicrosoftGraphFilePath(filePath);
  } catch (err) {
    return fail(functionName, err?.message);
  }

  try {
    const { client } = await getOrInitializeMicrosoftGraphClient();
    if (!isMicrosoftGraphClient(client, MicrosoftGraphClientConstructor)) {
      return fail(functionName, "Failed to initialize a valid Microsoft Graph client.");
    }

    let siteEntry = isObject(microsoftGraphDrivesCache[siteURL])
      ? microsoftGraphDrivesCache[siteURL]
      : { drivesByName: {} };
    let drivesByName = isObject(siteEntry.drivesByName) ? siteEntry.drivesByName : {};
    let driveEntry = isObject(drivesByName[driveName]) ? drivesByName[driveName] : undefined;
    const cachedDriveItem = driveEntry?.itemsByPath?.[filePath]?.driveItem;

    if (isObject(cachedDriveItem) && isNonEmptyString(cachedDriveItem.id)) {
      return { ok: true, data: cachedDriveItem };
    }

    let siteId = siteEntry.siteId;
    if (!isNonEmptyString(siteId)) {
      siteId = await unwrap(microsoftGraph.getSiteId(client, siteURL));
      siteEntry = { ...siteEntry, siteId, drivesByName };
      microsoftGraphDrivesCache = {
        ...microsoftGraphDrivesCache,
        [siteURL]: siteEntry,
      };
    }

    let driveId = driveEntry?.id;
    if (!isNonEmptyString(driveId)) {
      const drives = await unwrap(microsoftGraph.getDrives(client, siteId));
      if (!Array.isArray(drives)) {
        return fail(functionName, "Microsoft Graph did not return a valid drives array.");
      }

      for (const drive of drives) {
        if (!isObject(drive) || !isNonEmptyString(drive.id) || !isNonEmptyString(drive.name)) {
          continue;
        }

        const normalizedDriveName = drive.name.trim();
        const existingDrive = isObject(drivesByName[normalizedDriveName])
          ? drivesByName[normalizedDriveName]
          : {};
        drivesByName = {
          ...drivesByName,
          [normalizedDriveName]: {
            ...existingDrive,
            ...drive,
            id: drive.id.trim(),
            name: normalizedDriveName,
            itemsByPath: isObject(existingDrive.itemsByPath) ? existingDrive.itemsByPath : {},
          },
        };
      }

      siteEntry = { ...siteEntry, siteId, drivesByName };
      microsoftGraphDrivesCache = {
        ...microsoftGraphDrivesCache,
        [siteURL]: siteEntry,
      };

      driveEntry = drivesByName[driveName];
      driveId = driveEntry?.id;
      if (!isNonEmptyString(driveId)) {
        return fail(functionName, `Drive with the specified name '${driveName}' was not found.`);
      }
    }

    const driveItem = await unwrap(microsoftGraph.getDriveItemByPath(client, driveId, filePath));

    // Re-read the latest entries before the spread update so concurrent requests
    // for other paths do not overwrite data added while this request was pending.
    const latestSiteEntry = isObject(microsoftGraphDrivesCache[siteURL])
      ? microsoftGraphDrivesCache[siteURL]
      : { siteId, drivesByName: {} };
    const latestDrivesByName = isObject(latestSiteEntry.drivesByName)
      ? latestSiteEntry.drivesByName
      : {};
    const latestDriveEntry = isObject(latestDrivesByName[driveName])
      ? latestDrivesByName[driveName]
      : { id: driveId, name: driveName, itemsByPath: {} };
    const latestItemsByPath = isObject(latestDriveEntry.itemsByPath)
      ? latestDriveEntry.itemsByPath
      : {};

    microsoftGraphDrivesCache = {
      ...microsoftGraphDrivesCache,
      [siteURL]: {
        ...latestSiteEntry,
        siteId,
        drivesByName: {
          ...latestDrivesByName,
          [driveName]: {
            ...latestDriveEntry,
            id: driveId,
            name: driveName,
            itemsByPath: {
              ...latestItemsByPath,
              [filePath]: {
                driveItem,
                cachedAt: Date.now(),
              },
            },
          },
        },
      },
    };

    return { ok: true, data: driveItem };
  } catch (err) {
    console.error(`Error in [${functionName}]:`, err);
    return fail(functionName, err?.message);
  }
});


/**
 * Replaces an existing Microsoft Graph DriveItem with one direct PUT request.
 * Use the upload-session handler for files larger than 250 MiB or when resumable
 * chunked transfer is preferred.
 *
 * @param {import("electron").IpcMainInvokeEvent} _event Electron IPC invocation event.
 * @param {{driveId?: string, filePath?: string, fileBuffer?: Buffer|Uint8Array|ArrayBuffer}} args Renderer arguments.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} Standard upload result.
 */
ipcMain.handle(IPC.PUT_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH, async (_event, args) => {
  const functionName = "IPC:PUT_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH";
  let { driveId, filePath, fileBuffer } = args || {};

  if (!isNonEmptyString(driveId) || !isNonEmptyString(filePath)) {
    return fail(functionName, "'driveId' and 'filePath' must be non-empty strings.");
  }
  if (!isFileBuffer(fileBuffer)) {
    return fail(functionName, "'fileBuffer' must contain binary file data.");
  }
  if (fileBuffer.byteLength === 0) {
    return fail(functionName, "'fileBuffer' must not be empty.");
  }
  if (fileBuffer.byteLength > MICROSOFT_GRAPH_SIMPLE_UPLOAD_MAX_BYTES) {
    return fail(functionName, "Direct uploads cannot exceed 250 MiB; use an upload session instead.");
  }

  try {
    driveId = driveId.trim();
    filePath = normalizeMicrosoftGraphFilePath(filePath);

    const { client } = await getOrInitializeMicrosoftGraphClient();
    if (!isMicrosoftGraphClient(client, MicrosoftGraphClientConstructor)) {
      return fail(functionName, "Failed to initialize a valid Microsoft Graph client.");
    }

    const result = await microsoftGraph.putDriveItemByPath(client, driveId, filePath, fileBuffer);
    if (result?.ok) resetMicrosoftGraphDrivesCache();
    return result;
  } catch (error) {
    return failCatch(functionName, error?.message);
  }
});


/**
 * Creates a Microsoft Graph upload session and uploads a complete file buffer
 * through sequential chunks. The preauthenticated upload URL remains in the
 * main process. Failed uploads cancel their session; successful final chunks
 * are committed and close their session automatically.
 *
 * @param {import("electron").IpcMainInvokeEvent} _event Electron IPC invocation event.
 * @param {Object} args Renderer arguments.
 * @param {string} args.driveId Microsoft Graph drive ID.
 * @param {string} args.filePath Existing DriveItem path.
 * @param {Buffer|Uint8Array|ArrayBuffer} args.fileBuffer Complete binary file data.
 * @param {number} [args.chunkSize=10485760] Chunk size in bytes; must be a multiple of 320 KiB and less than 60 MiB.
 * @returns {Promise<{ok: true, data: {driveItem: Object, bytesUploaded: number, chunksUploaded: number, chunkSize: number}} | {ok: false, error: {message: string}}>} Standard upload result.
 */
ipcMain.handle(IPC.CREATE_MICROSOFT_GRAPH_UPLOAD_SESSION_FOR_DRIVE_ITEM, async (_event, args) => {
  const functionName = "IPC:CREATE_MICROSOFT_GRAPH_UPLOAD_SESSION_FOR_DRIVE_ITEM";
  let {
    driveId,
    filePath: graphFilePath,    // filepath of the item in graph.
    fileBuffer,
    chunkSize = microsoftGraph.MICROSOFT_GRAPH_DEFAULT_UPLOAD_CHUNK_SIZE_BYTES,
  } = args || {};

  if (!isNonEmptyString(driveId) || !isNonEmptyString(graphFilePath)) {
    return fail(functionName, "'driveId' and 'filePath' must be non-empty strings.");
  }
  if (!isFileBuffer(fileBuffer) || fileBuffer.byteLength === 0) {
    return fail(functionName, "'fileBuffer' must contain non-empty binary file data.");
  }
  if (!microsoftGraph.isValidMicrosoftGraphUploadChunkSize(chunkSize)) {
    return fail(
      functionName,
      `'chunkSize' must be a multiple of ${microsoftGraph.MICROSOFT_GRAPH_UPLOAD_CHUNK_GRANULARITY_BYTES} bytes and smaller than ${microsoftGraph.MICROSOFT_GRAPH_MAX_UPLOAD_CHUNK_SIZE_BYTES} bytes.`,
    );
  }

  try {
    driveId = driveId.trim();
    graphFilePath = normalizeMicrosoftGraphFilePath(graphFilePath);
    const fileName = decodeURIComponent(graphFilePath.split("/").at(-1));

    const { client } = await getOrInitializeMicrosoftGraphClient();
    if (!isMicrosoftGraphClient(client, MicrosoftGraphClientConstructor)) {
      return fail(functionName, "Failed to initialize a valid Microsoft Graph client.");
    }

    const uploadSession = await unwrap(
      microsoftGraph.createUploadSessionForDriveItem(client, driveId, graphFilePath),
    );
    const result = await microsoftGraph.uploadFileBufferToUploadSession(
      client,
      uploadSession,
      fileBuffer,
      fileName,
      chunkSize,
    );

    if (result?.ok) resetMicrosoftGraphDrivesCache();
    return result;
  } catch (error) {
    return failCatch(functionName, error?.message);
  }
});
