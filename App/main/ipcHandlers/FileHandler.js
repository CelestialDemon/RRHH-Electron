import fs from "fs";  
import * as aq from "arquero";
import * as excel from "xlsx";

/*                                                                           READING FILES                                                                             */

// NOTE: .csv, .xlsx and .json return a JS plain object with the data. (Can be parsed with aq.from(), standarizing the output)

/**
 * Function to check for the validity of a file based on the extension.
 * @param {string} filepath 
 * @param {string} ending 
 * @returns 
 */
function isValidFile(filepath, ending){
    return filepath.endsWith(ending);
}

/**
 * Function to read a .csv file from a filepath.
 * @param {string} filepath 
 * @param {string} encoding 
 * @returns {string} csv string to be parsed by arquero.
 */
async function readFileCSV(filepath, encoding="utf-8"){

    // Check for the validity of the path.
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.csv')) return null;
    
    // Data reading via node::fs. 
    const data = await fs.promises.readFile(filepath, {"encoding": encoding}); 
    const df = aq.fromCSV(data); 
    
    return df.objects(); 
}

/**
 * Function to read JSONs sychronously.
 * @param {string} filepath Filepath where the JSON is. 
 * @param {string} encoding Type of encoding "utf-8"
 * @returns JSON object.
 */
function readFileSyncJSON(filepath, encoding="utf-8"){

    // Check for the validity of the path
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.json')) return null;

    // Read JSON file. 
    const data = fs.readFileSync(filepath, {encoding:encoding});
    const rows = JSON.parse(data);

    // Check the state here. 
    return rows;

}

/**
 * 
 * @param {string} filepath: Filepath to the .xlsx file to read.
 * @returns JSON object (parsed by arquero with aq.from())
 */
async function readFileExcel(filepath){

    // Check for validity of the path.
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.xlsx')) return null;

    // Always read the file buffer first (avoids path issues)
    const buffer = await fs.promises.readFile(filepath);

    // Parse it as a workbook
    const workbook = excel.read(buffer, { type: "buffer" });

    // Grab the first sheet
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    // Convert to JSON
    const rows = excel.utils.sheet_to_json(sheet);

    return rows
}

/**
 * Function to read a .pdf file from a filepath.
 * @param {string} filepath Filepath where the PDF is located.
 * @returns {Promise<Buffer|null>} PDF contents as binary data.
 */
async function readFilePDF(filepath){

    // Check for validity of the path.
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath.toLowerCase(), '.pdf')) return null;

    // Return the file contents so they can be transferred or processed by the caller.
    return fs.promises.readFile(filepath);
}


/**
 * Function to read a JSON file.
 * @param {string} filepath 
 * @param {string} encoding 
 * @returns 
 */
async function readFileJSON(filepath, encoding="utf-8"){

    // Check for the validity of the path
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.json')) return null;

    // Read JSON file. 
    const data = await fs.promises.readFile(filepath, {encoding:encoding});
    const object = JSON.parse(data);

    // Check the state here. 
    return object;

}

/*                                                                                      SAVING FILES                                                                             */

// Input data is standarized to be objects.

/**
 * Function to save arquero tables to .csv.
 * @param {object} data JSON object with the table. 
 * @param {string} filepath to save the dataframe.
 * @returns 
 */
async function saveFileCSV(data, filepath, encoding="utf-8"){
    // Check for the validity of the path.
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.csv')) return null;
    if(!data) throw error("Cannot save an empty dataframe."); 

    // Save to .csv
    // From JSON to arquero table and to .csv string.
    let csv_string = aq.from(data).toCSV();
    console.log("csv_string:", csv_string); 
    // Save the string text into the filepath .csv.
    await fs.promises.writeFile(filepath, csv_string, {encoding}); 
    return 
}


async function saveFileJSON(data, filepath, encoding="utf-8"){
    // Check for the validity of the path.
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.json')) return null;
    if(!data) throw error("Cannot save an empty object."); 

    // Save the string of the JSON object to a .JSON file.
    await fs.promises.writeFile(filepath, JSON.stringify(data), {encoding});
    return;     
}


/**
 * Function to save dataframes to .xlsx.
 * @param {object} data object comming from table.objects().
 * @param {string} filepath filepath to save the dataframe to excel.
 * @returns 
 */
async function saveFileExcel(data, filepath){
    // Check for the validity of the path.
    if(!filepath || typeof filepath !== "string" || !isValidFile(filepath, '.xlsx')) return null;
    if(!data) throw error("Cannot save an empty dataframe empty")

    // Create a worksheet and workbook
    const ws = excel.utils.json_to_sheet(data);
    const wb = excel.utils.book_new();
    excel.utils.book_append_sheet(wb, ws, "Sheet1");

    // Write to file (Synhcronous task). 
    excel.writeFile(wb, filepath);

    return;
};


/**
 * Saves a workbook that has already been generated as binary XLSX data.
 * @param {ArrayBuffer|Uint8Array|Buffer} fileBuffer generated workbook bytes.
 * @param {string} filepath destination .xlsx path.
 * @returns {Promise<void>}
 */
async function saveFileExcelBuffer(fileBuffer, filepath){
    if (
        typeof filepath !== "string" ||
        !isValidFile(filepath.trim().toLowerCase(), ".xlsx")
    ) {
        throw new Error("Excel filepath must be a non-empty .xlsx path.");
    }

    let buffer;
    if (Buffer.isBuffer(fileBuffer)) {
        buffer = fileBuffer;
    } else if (fileBuffer instanceof ArrayBuffer) {
        buffer = Buffer.from(fileBuffer);
    } else if (ArrayBuffer.isView(fileBuffer)) {
        buffer = Buffer.from(
            fileBuffer.buffer,
            fileBuffer.byteOffset,
            fileBuffer.byteLength
        );
    } else {
        throw new Error("Excel file data must be an ArrayBuffer or typed array.");
    }

    if (buffer.byteLength === 0) {
        throw new Error("Excel file data cannot be empty.");
    }

    await fs.promises.writeFile(filepath.trim(), buffer);
}


/**
 * Gets the byte size of a regular file.
 * @param {string} filePath - Full file path to check.
 * @returns {Promise<{ok: true, data: number} | {ok: false, error: {message: string}}>} Standard response format.
 */
export async function getFileByteSize(filePath){
    const functionName = "getFileByteSize";

    if (typeof filePath !== "string" || filePath.trim() === "") {
        return {ok: false, error: {message: `Error in ${functionName}: path must be a non-empty string.`}};
    }

    filePath = filePath.trim();

    try{
        const stats = await fs.promises.stat(filePath);
        if (!stats.isFile()) {
            return {ok: false, error: {message: `Error in ${functionName}: path must point to a file.`}};
        }

        const size = stats.size;

        if (!Number.isSafeInteger(size) || size < 0) {
            return {ok: false, error: {message: `Error in ${functionName}: file size is not a valid number.`}};
        }

        return {ok: true, data: size};
    }catch(err){
        return {ok: false, error: {message: `Error caught in ${functionName}: ${err?.message ?? "Unknown error."}`}};
    }
}

// Functions to export from this handler. 
export {isValidFile, readFileCSV, readFileExcel, readFilePDF, readFileJSON, saveFileCSV, saveFileExcel, saveFileExcelBuffer, saveFileJSON, readFileSyncJSON};

