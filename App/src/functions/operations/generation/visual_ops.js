// visual_ops.js
// helpers for visual-only operations (no data mutation).

import { isBoolean } from "../../utilities/type_utilities.js";

/**
 * Function to register a visual text content snapshot.
 * This operation only stores UI state and does not mutate table data.
 *
 * @param {String} elementId Id of the DOM element.
 * @param {String} groupId Id of the operation group.
 * @param {Number} opId Id of the operation that we will register.
 * @param {String} rawValue Text content value as captured from UI.
 * @param {String} value Normalized value (trimmed in this case).
 * @param {String} lastValue Last normalized value. (trimmed in this case).
 * @param {String} lastRaw Last raw value as captured from UI.
 * 
 * @returns {object|null} operation to log.
 * 
 */
export function makeLogTextContentOp(elementId, groupId, opId, value, raw, lastValue, lastRaw, isInput = false) {
    // make the proper checks
    if (groupId == null) return null;
    if (opId == null) return null;
    if (elementId == null) return null;
    if (raw == null) return null;
    if (value == null) return null;
    if (lastValue == null) return null;
    if (lastRaw == null) return null;
    if (raw === lastRaw) return null; // avoids logging duplicate consecutive values
    
    // guard  the isInput
    isInput = isBoolean(isInput) ? isInput : false;

    // return the object with the set operation.
    return {
        kind: "set-text-content",
        elementId: elementId, 
        groupId,
        opId,
        isInput,
        payload: {
            value,
            raw,
            lastValue,
            lastRaw
        }
    };
}


/**
 * Function to generate the log for text content removal of a DOM element.
 * 
 * @param {String} elementId Id of the DOM element.
 * @param {String} groupId Id of the operation group.
 * @param {Number} opId Id of the operation that we will register.
 * @return {object|null} operation to log.
 * 
 */
export function makeRemoveTextContentOp(elementId, groupId, opId, isInput = false) {
    // make the proper checks
    if (groupId == null) return null;
    if (opId == null) return null;
    if (elementId == null) return null;

    // guard the isInput
    isInput = isBoolean(isInput) ? isInput : false;

    // return the object with the remove operation
    return {
        kind : "remove-text-content",
        elementId: elementId,
        groupId,
        opId, 
        isInput
    }
}
