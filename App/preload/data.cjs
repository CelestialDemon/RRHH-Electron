// Constants to state how the renderer and the main process are going to communicate.

const IPC = {
    DB_INIT: "db:init",
    DB_SELECT: "db:select",
    DB_EXECUTE_TRANS: "db:execute",
    DB_INSERT: "db:insert",
    DB_UPDATE: "db:update",
    DB_DELETE: "db:delete",
    DB_EXECUTE_TRANS_BATCH: "db:executeBatch",
    FILE_READ_CSV: "file:readCSV",
    FILE_READ_EXCEL: "file:readExcel",
    FILE_READ_JSON: "file:readJSON",
    FILE_SAVE_CSV: "file:saveCSV",
    FILE_SAVE_EXCEL: "file:saveExcel",
    FILE_SAVE_JSON: "file:saveJSON",
    OPEN_FILE_DIALOG: "open-file-dialog",
    CONFIRM_INSERT: "confirm-insert",
    SHOW_ERROR_DIALOG: "show-error-dialog", 
    SHOW_SUCCESS_DIALOG: "show-success-dialog", 
    SAVE_FILE_DIALOG: "save-file-dialog", 
    CONFIRM_INSERT_KEY_COLUMN: "confirm-insert-projectid",
    REJECT_INSERT_KEY_COLUMN: "reject-insert-projectid", 
    CONFIRM_COMMIT_OP: "confirm-commit-op",
    SYSTEM_GET_USERNAME: "system:getUsername",
    MSAL_GET_AUTH_TOKEN: "msal:getAuthToken"
};

module.exports = {IPC}; 
