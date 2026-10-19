const { contextBridge, ipcRenderer } = require("electron");
const { IPC } = require("./data.cjs");  // or data.js, where your channel constants live
const locationValidation = require("./location_validation.cjs");

console.log('[preload] loaded');

// window.api.___ for the access from the renderer.


/*
 *
 * All of the functions that will posibly be called from the renderer
 * for the main to execute, are defined in here.
 * 
 * context bridge is exposed to new world as 'api' => window.api (acces point)
 * 
 * {___function_name_for_renderer___: (args passed by renderer) => 
 * 
 * ipcRender.invoke(___invoking_name___, {args we want to pass to main from renderer})}
 * 
 * So basically, renderer calls a function through api, and this invokes
 * a function on the main (IPC_xxxx is the summon name that maine will receive and 
 * have to handle.)
 * 
 * Parameters passed to the main will have to be unpacked to call
 * functions. 
 * 
 */


contextBridge.exposeInMainWorld("api", {
  isValidCountryCode: (countryCode) =>
    locationValidation.isValidCountryCode(countryCode),

  isValidCountryName: (countryName) =>
    locationValidation.isValidCountryName(countryName),

  getCountryCodeFromName: (countryName) =>
    locationValidation.getCountryCodeFromName(countryName),

  isValidCity: (cityName, countryCode) =>
    locationValidation.isValidCity(cityName, countryCode),

  /**
   * Initialize database connection from config file path
   * We will directly create the path access from the main.
   * @param {string} configPath
   */
  dbInit: () =>
    ipcRenderer.invoke(IPC.DB_INIT, {}),

  /**
   * Execute a SQL query through the main process
   * @param {{sql: string, params?: any[]}} query_params
   * @param {boolean} [read=true]
   * IMPORTANT: 
   * Missing conn that will be declared in the main for safety reasons.
   */
  dbExecute: (query_params, read = true) =>
    ipcRenderer.invoke(IPC.DB_EXECUTE_TRANS, {query_params, read}),
  
  /**
   * Execute a batch of SQL queries through the main process, with an optional max batch size to control transaction sizes.
   * @param {Array<{sql: string, params?: any[]}>} query_params_array - Array of query configurations to execute in batch.
   * @param {number} [max_batch_size=10000] - Maximum number of queries to execute in a single transaction batch.
   * @returns 
   */
  dbExecuteBatch: (query_params_array, max_batch_size = 10000) =>
    ipcRenderer.invoke(IPC.DB_EXECUTE_TRANS_BATCH, {query_params_array, max_batch_size}),

  /**
   * Read a .csv file. 
   * @param {string} filepath 
   * @return {Object <string, Array>} <sql_query, params>
   */
  db_getSelectQuery: (cfg) => 
    ipcRenderer.invoke(IPC.DB_SELECT, {cfg}),

  /**
   * Query to insert values into the database.
   * @param {Object} options 
   * @returns {Object<String, array>} <sql-query, values> 
   */
  db_getInsertQuery: (options) => 
    ipcRenderer.invoke(IPC.DB_INSERT, {options}), 

  /**
   * Query to delete values from the database.
   * @param {Object} options 
   * @returns {Object<String, array>} <sql-query, values> 
   */
  db_getDeleteQuery: (options) => 
    ipcRenderer.invoke(IPC.DB_DELETE, {options}), 


  /**
   * Query to update values inside a database.
   * @param {Object} options 
   * @returns {Object<String, array>} <sql-query, values> 
   */
  db_getUpdateQuery: (options) =>
    ipcRenderer.invoke(IPC.DB_UPDATE, {options}),

  /**
   * Function to read a .csv.
   * @param {string} filepath Filepath where the .csv is located. 
   * @returns 
   */
  readCSV: (filepath, encoding) => 
    ipcRenderer.invoke(IPC.FILE_READ_CSV, {filepath, encoding}), 

  /**
   * Read a .JSON file.
   * @param {string} filepath 
   * @param {string} encoding 
   */
  readJSON: (filepath, encoding) => 
    ipcRenderer.invoke(IPC.FILE_READ_JSON, {filepath}),   

  /**
   * Read a .xlsx file.
   * @param {string} filepath 
   */
  readExcel: (filepath) => 
    ipcRenderer.invoke(IPC.FILE_READ_EXCEL, {filepath}),

  /**
   * Read a .pdf file as binary data.
   * @param {string} filepath
   * @returns {Promise<{ok: true, data: Uint8Array} | {ok: false, error: {message: string}, data: null}>}
   */
  readPDF: (filepath) =>
    ipcRenderer.invoke(IPC.FILE_READ_PDF, {filepath}),

  /**
   * Save arquero dataframe to .csv.
   * @param {object} rows the dataframe from arquero converted to a plain object.
   * @param {string} filepath To save the file.
   * @returns 
   */
  saveCSV: (rows, filepath) =>
    ipcRenderer.invoke(IPC.FILE_SAVE_CSV, { rows, filepath }),
  
  /**
   * Save arquero dataframe to .xlsx.
   * @param {object} rows the dataframe from arquero converted to a plain object.
   * @param {string} filepath String to save the dataframe. 
   */
  saveExcel: (rows, filepath) =>
    ipcRenderer.invoke(IPC.FILE_SAVE_EXCEL, { rows, filepath }),

  /**
   * Save an already-generated XLSX workbook to a selected file path.
   * @param {ArrayBuffer|Uint8Array} fileBuffer generated workbook bytes.
   * @param {string} filepath destination .xlsx path.
   */
  saveExcelBuffer: (fileBuffer, filepath) =>
    ipcRenderer.invoke(IPC.FILE_SAVE_EXCEL_BUFFER, {fileBuffer, filepath}),


  /**
   * Function to save a JSON to a file (for internal debugging and development).
   * @param {object} object JSON object (plain JS object). 
   * @param {string} encoding 'utf-8' generally
   * @param {string} filepath filepath where we want to save it.
   * @returns 
   */
  saveJSON: (object, encoding, filepath) =>
    ipcRenderer.invoke(IPC.FILE_SAVE_JSON, {object, encoding, filepath}), 


  /**
   * Function to open the loadind dialog.
   * @param {string} mode csv, excel, or pdf (Otherwise, it will be undefined and then handled on the main).
   * @returns 
   */
  pickFile: (mode) => {
    let filters;
    if (mode === "csv") {
      filters = [{ name: "CSV files", extensions: ["csv"] }];
    } else if (mode === "excel") {
      filters = [
        { name: "Excel files", extensions: ["xlsx", "xls"] }
      ];
    } else if (mode === "pdf") {
      filters = [{ name: "PDF files", extensions: ["pdf"] }];
    } else {
      filters = [
      { name: "All Files", extensions: ["*"] }
      ];
    }
    // Open file dialog and make visibles 
    return ipcRenderer.invoke(IPC.OPEN_FILE_DIALOG, { filters });
  },

  /**
   * Gets the byte size of a file through the main process.
   * @param {string} path - Full file path to check.
   * @returns {Promise<{ok: true, data: number} | {ok: false, error: {message: string}}>}
   */
  getFileByteSize: (path) =>
    ipcRenderer.invoke(IPC.GET_FILE_BYTE_SIZE, { path }),

  /**
   * Function to open the download dialog. 
   * @param {string} mode csv or excel, otherwise, it will be all files and will get all of the extensions.
   * @param {string} [defaultPath] suggested filename or path.
   * @returns 
   */
  saveFile: (mode, defaultPath) => {
    let filters;
    if (mode === "csv"){
      filters = [{name: "CSV files", extensions: ['csv']}];
    } else if (mode === 'excel'){
      filters = [
        {name: "Excel files", extensions: ["xlsx"]}
      ];
    } else {
      filters = [
        { name: "All Files", extensions: ["*"] }
      ];
    }

    return ipcRenderer.invoke(IPC.SAVE_FILE_DIALOG, {filters, defaultPath});
  },

  
  /**
   * Function to confirm the insertion of the new rows. 
   * @param {number} rows number of rows that are going to be inserted.
   * @param {*} tableName name of the table in which the data is going to be inserted.
   * @returns 
   */
  confirmInsert: (rows, tableName) =>
    ipcRenderer.invoke(IPC.CONFIRM_INSERT, { rows, tableName }),


  /**
   * Function to show an error dialog (can be used for any process that does not work). 
   * @param {string} message 
   * @param {string} detail 
   * @param {string} title 
   * @returns 
   */
  showErrorDialog: (message, detail, title = "Error") =>
    ipcRenderer.invoke(IPC.SHOW_ERROR_DIALOG, { title, message, detail }),


  /**
   * Shows a dialog containing one button for each available option.
   * @param {string} header Main heading displayed by the dialog.
   * @param {string} title Dialog window title.
   * @param {string} message Additional explanatory text.
   * @param {string[]} options Labels of the options the user can select.
   * @returns {Promise<{ok: true, data: {selectedIndex: number, selectedOption: string}} | {ok: false, error: {message: string}}>} The selected option and its array index.
   */
  showChoiceDialog: (header, title, message, options) =>
    ipcRenderer.invoke(IPC.SHOW_CHOICE_DIALOG, { header, title, message, options }),


  /**
   * Function to show a success dialog. When we load the table directly from the database, we want to e
   * show it was well loaded.  
   * @param {string} message 
   * @param {string} detail 
   * @param {string} title 
   * @returns 
   */
  showSuccessDialog: (message, detail, title = "Success") =>
    ipcRenderer.invoke(IPC.SHOW_SUCCESS_DIALOG, { title, message, detail }),


  /**
   * Function to show a confirm/reject dialog for the insert of a new value into the master table.
   * @param {string} message 
   * @param {string} detail 
   * @param {string} title 
   * @returns 
   */
  confirmInsertKeyColumn: (message, detail, title = 'Confirm insert') => 
    ipcRenderer.invoke(IPC.CONFIRM_INSERT_KEY_COLUMN, {title, message, detail}), 


  /**
   * Function to show an error dialog that the value was not found and therefore, not inserted. 
   * It has to say to load it first in the Master table.
   * @param {string} message 
   * @param {string} detail 
   * @param {string} title 
   * @returns 
   */
  showRejectInsertKeyColumn: (message, detail, title = 'Insert rejection') =>
    ipcRenderer.invoke(IPC.REJECT_INSERT_KEY_COLUMN, {message, detail, title}), 


  /**
   * Function to show a confirm/reject dialog for the commit of the changes.
   * @param {String} message 
   * @param {String} detail 
   * @param {String} title 
   * @returns {{ok: true, data: boolean} || {ok: false, error: {message: string}}} 
   * data is true if the user confirms the commit, and false if the user cancels it.
   */
  showCommitValidationDialog: (message, detail, title = "Save changes") => {
    return ipcRenderer.invoke(IPC.CONFIRM_COMMIT_OP, { title, message, detail });
  },

  /**
   * Function to get the current operating system username.
   * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}}
   */
  getUsername: () =>
    ipcRenderer.invoke(IPC.SYSTEM_GET_USERNAME)
  ,


  /**
   * Function to get the employeeId from the main process.
   * @returns {Promise<{ok: true, data: string} | {ok: false, error: {message: string}}}
   */
  getEmployeeIdFromUsername: (employeeDatabaseTableName) =>
    ipcRenderer.invoke(IPC.SYSTEM_GET_EMPLOYEEID, {employeeDatabaseTableName})
  ,

  /**
   * Gets the current employee's full name and initials from the main process.
   * @param {string} employeeDatabaseTableName Name of the employee database table.
   * @returns {Promise<{ok: true, data: {fullName: string, initials: string}} | {ok: false, error: {message: string}}>}
   */
  getEmployeeAvatarInfo: () =>
    ipcRenderer.invoke(IPC.SYSTEM_GET_EMPLOYEE_AVATAR_INFO)
  ,

  /**
   * Gets the current employee's cached or queried base information.
   * @returns {Promise<{ok: true, data: {employeePositions: Array, employeePositionIds: Array, employeeName: string, employeeSurname: string, employeeInitials: string}} | {ok: false, error: {message: string}}>}
   */
  getAllEmployeeBaseInformation: () =>
    ipcRenderer.invoke(IPC.SYSTEM_GET_ALL_EMPLOYEE_BASE_INFORMATION),

  /**
   * Opens a validated HTTPS URL in the user's default browser through the main process.
   * @param {string} url URL to open.
   * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>}
   */
  openExternal: (url) =>
    ipcRenderer.invoke(IPC.OPEN_EXTERNAL, { url }),

  /**
   * Initializes the Microsoft Graph client in the main process. The access token
   * and SDK client are not exposed to the renderer.
   * @returns {Promise<{ok: true, data: {initialized: true, reused: boolean}} | {ok: false, error: {message: string}}>}
   */
  initializeMicrosoftGraphClient: () =>
    ipcRenderer.invoke(IPC.INIT_MICROSOFT_GRAPH_CLIENT),

  /**
   * Ensures a usable Microsoft Graph client exists in the main process. The SDK
   * client itself is not transferred through IPC.
   * @returns {Promise<{ok: true, data: {initialized: true, reused: boolean}} | {ok: false, error: {message: string}}>}
   */
  getMicrosoftGraphClient: () =>
    ipcRenderer.invoke(IPC.GET_MICROSOFT_GRAPH_CLIENT),

  /**
   * Gets a Microsoft Graph DriveItem by its SharePoint site, drive name, and
   * path. Resolution and caching occur in the Electron main process.
   * @param {string} siteURL HTTPS URL of the SharePoint site.
   * @param {string} driveName Exact name of the drive within the site.
   * @param {string} filePath Path to the DriveItem within the drive.
   * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} Standard IPC result containing the DriveItem.
   */
  getDriveItemByLocation: (siteURL, driveName, filePath) => {
    return ipcRenderer.invoke(IPC.GET_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH, { siteURL, driveName, filePath });
  },

  /**
   * Replaces an existing DriveItem in a single request.
   * @param {string} driveId Microsoft Graph drive ID.
   * @param {string} filePath Existing DriveItem path.
   * @param {Uint8Array|ArrayBuffer} fileBuffer Complete binary file data.
   * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} Standard upload result.
   */
  putDriveItemByPath: (driveId, filePath, fileBuffer) => {
    return ipcRenderer.invoke(IPC.PUT_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH, { driveId, filePath, fileBuffer });
  },

  /**
   * Creates an upload session and uploads a file buffer in sequential chunks.
   * @param {string} driveId Microsoft Graph drive ID.
   * @param {string} filePath Existing DriveItem path.
   * @param {Uint8Array|ArrayBuffer} fileBuffer Complete binary file data.
   * @param {number} [chunkSize] Optional chunk size in bytes; defaults to 10 MiB.
   * @returns {Promise<{ok: true, data: {driveItem: Object, bytesUploaded: number, chunksUploaded: number, chunkSize: number}} | {ok: false, error: {message: string}}>} Standard upload result.
   */
  createUploadSessionForDriveItem: (driveId, filePath, fileBuffer, chunkSize) => {
    return ipcRenderer.invoke(IPC.CREATE_MICROSOFT_GRAPH_UPLOAD_SESSION_FOR_DRIVE_ITEM, {
      driveId,
      filePath,
      fileBuffer,
      chunkSize,
    });
  },

  /**
   * Gets all Microsoft Graph DriveItems available through the drives associated
   * with a SharePoint site.
   * @param {string} siteURL HTTPS URL of the SharePoint site.
   * @returns {Promise<{ok: true, data: Object[]} | {ok: false, error: {message: string}}>} Standard IPC result containing the DriveItems.
   */
  getDriveItemsBySite: (siteURL) => {
    return ipcRenderer.invoke(IPC.GET_MICROSOFT_GRAPH_DRIVE_ITEMS_BY_SITE, { siteURL });
  },

  /**
   * Gets a Microsoft Graph drive by its exact name within a SharePoint site.
   * @param {string} siteURL HTTPS URL of the SharePoint site.
   * @param {string} driveName Exact name of the drive within the site.
   * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} Standard IPC result containing the drive.
   */
  getDriveByLocation: (siteURL, driveName) => {
    return ipcRenderer.invoke(IPC.GET_MICROSOFT_GRAPH_DRIVE_BY_LOCATION, { siteURL, driveName });
      },

  /**
   * Validates whether the current user may modify position requirements.
   * @param {string} employeeDatabaseTableName Name of the employee database table.
   * @returns {Promise<{ok: true, data: any} | {ok: false, error: {message: string}}>} Standard IPC result.
   */
  validateUserPositionRequirementsMod: (employeeDatabaseTableName) => {
    return ipcRenderer.invoke(IPC.VALIDATE_USER_POSITION_REQUIREMENTS_MOD, { employeeDatabaseTableName });
  },

  /**
   * Validates whether the current user may modify database tables.
   * @param {string} employeeDatabaseTableName Name of the employee database table.
   * @returns {Promise<{ok: true, data: any} | {ok: false, error: {message: string}}>} Standard IPC result.
   */
  validateUserDatabaseTablesMod: (employeeDatabaseTableName) => {
    return ipcRenderer.invoke(IPC.VALIDATE_USER_DATABASE_TABLES_MOD, { employeeDatabaseTableName });
  }

});
