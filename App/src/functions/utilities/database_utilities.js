import {unwrapSync, unwrap} from "../utils.js";
import { getAutoIncrementValueForTableQueryParams } from "../../queries/SELECT/queryWrappers.js";
import {
    isValidQueryParams,
    normalizePositiveInteger
} from "./type_utilities.js";
import { getDbRows } from "./arquero_utilities.js";


/**
 * Read the next AUTO_INCREMENT value for a database table.
 *
 * The helper builds the SELECT query params, executes them through the renderer
 * database API, validates the one-row result, and normalizes the returned value
 * as a positive integer.
 *
 * @param {String} databaseTableName Name of the database table.
 * @returns {Promise<Number>} Next AUTO_INCREMENT value for the table.
 * @throws {Error} Throws when query params, database API, result rows, or returned value are invalid.
 */
export async function getNextAutoIncrementValue(databaseTableName) {
    const queryParams = unwrapSync(getAutoIncrementValueForTableQueryParams(databaseTableName));
    if (!isValidQueryParams(queryParams)) throw new Error(`Invalid AUTO_INCREMENT query params for table "${databaseTableName}".`);
    if (!globalThis.window?.api?.dbExecute) throw new Error("window.api.dbExecute is not available.");

    const dbResult = await unwrap(window.api.dbExecute(queryParams, true));
    const [row] = getDbRows(dbResult, databaseTableName, {exactRowCount: 1});
    const rawValue = row.AUTO_INCREMENT ?? row.auto_increment ?? Object.values(row)[0];

    return normalizePositiveInteger(rawValue, `AUTO_INCREMENT value for ${databaseTableName}`);
}
