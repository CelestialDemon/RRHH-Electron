import { isNonEmptyString, isObject } from "./type_utilities.js";

/**
 * Index cross-table filters by the source column used to read and style cells.
 * Instructions use { targetTableId: { sourceColName: targetColName } }.
 * Filter operations must use targetColumn; cell styles must use the source key.
 *
 * @param {Object<string, Object<string, string>>} filterInstructions
 * @returns {{ok: true, data: Map<string, {targetTableId: string, targetColumn: string}[]>} | {ok: false, error: {message: string}}}
 */
export function getCellFilterTargets(filterInstructions) {
  const fail = (message) => ({
    ok: false,
    error: { message: `Error in [getCellFilterTargets]: ${message}` },
  });

  if (!isObject(filterInstructions)) return fail("filterInstructions must be a plain object.");

  const targetsBySource = new Map();
  for (const [targetTableId, columnMappings] of Object.entries(filterInstructions)) {
    if (!isNonEmptyString(targetTableId)) return fail("target table ids must be non-empty strings.");
    if (!isObject(columnMappings)) {
      return fail(`filterInstructions[${targetTableId}] must be an object mapping source columns to target columns.`);
    }

    for (const [sourceColumn, targetColumn] of Object.entries(columnMappings)) {
      if (!isNonEmptyString(sourceColumn) || !isNonEmptyString(targetColumn)) {
        return fail(`column names for ${targetTableId} must be non-empty strings.`);
      }
      if (!targetsBySource.has(sourceColumn)) targetsBySource.set(sourceColumn, []);
      targetsBySource.get(sourceColumn).push({ targetTableId, targetColumn });
    }
  }

  return { ok: true, data: targetsBySource };
}
