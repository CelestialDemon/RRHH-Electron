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
    FILE_READ_PDF: "file:readPDF",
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
    SYSTEM_GET_EMPLOYEEID: "system:getEmployeeId",
    OPEN_EXTERNAL: "system:open-external",
    GET_FILE_BYTE_SIZE: "file:getByteSize",
    INIT_MICROSOFT_GRAPH_CLIENT: "microsoft-graph:initialize",
    GET_MICROSOFT_GRAPH_CLIENT: "microsoft-graph:get-client",
    GET_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH: "microsoft-graph:get-drive-item-by-path", 
    PUT_MICROSOFT_GRAPH_DRIVE_ITEM_BY_PATH: "microsoft-graph:put-drive-item-by-path",
    CREATE_MICROSOFT_GRAPH_UPLOAD_SESSION_FOR_DRIVE_ITEM: "microsoft-graph:create-upload-session-for-drive-item",
    GET_MICROSOFT_GRAPH_DRIVE_ITEMS_BY_SITE: "microsoft-graph:get-drive-items-by-site",
    GET_MICROSOFT_GRAPH_DRIVE_BY_LOCATION: "microsoft-graph:get-drive-by-location"
};

module.exports = {IPC}; 
