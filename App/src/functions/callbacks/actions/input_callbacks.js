/** 
 * Script to handle input-content operation logging.
 * 1. Writing operations over input fields (filter logic is handled in filters_callbacks.js).
*/

/**
 * IMPORTANTE.
 * x. Missing adding the renders to the filter-callbacks.
 */

import * as utils from '../../utils.js';
import {
    makeLogTextContentOp, 
    makeRemoveTextContentOp
} from '../../operations/generation/visual_ops.js'; 

import { isString, isObject, isNumeric, isNonEmptyString } from '../../utilities/type_utilities.js';


/**
 * Function to handle an input event for a table field insertion.
 * 
 * @param {InputEvent|null} e Event triggered by the modification of an input.
 * @param {String} elementId Id of the element that is being modified.
 * @param {String} raw Raw value from the input.
 * @param {String} lastRaw Previous raw value before last modification.
 * @param {Object} tablesStates Object that contains the states of the tables, including the 'op' register buffer and functions to get the unique opId.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: String}}} Result of the operation, with 'ok' and 'error' keys.
 */
export function onInputWriting(e, elementId, raw, lastRaw, tablesStates){
  // helper function for the failing 
  const fail = (msg) => ({ok: false, error: {message: `Error in [onInputWriting]: ${msg?? "Unknown error."}`}});

  // elementId is already checked in the binder, so we will just check for the presence.
  if (!elementId || elementId == null) return fail(`elementId is not defined.`);
  // tablesStates is already checked in the binder, so we will just check for the presence.
  if (!tablesStates || tablesStates == null) return fail(`tablesStates is not defined.`);

  // check that raw and lastRaw are strings
  if (!isString(raw)) return fail(`raw should be a string.`);
  if (!isString(lastRaw)) return fail(`lastRaw should be a string.`);

  // trim to get the normalized value for the checks and the operations.
  const value = raw.trim();
  const lastValue = lastRaw.trim();

  // create the groupId
  const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

  // get the opId for the operation.
  const opId = tablesStates.getOpCounter();
  // check opId
  if (!isNumeric(opId)) return fail(`opId should be a number.`);

  // now let's try to make the operation
  let op; 

  try{
    if (value === "" || value.length === 0) {
        // if the value is empty, we will log a remove-text-content operation.
        op = makeRemoveTextContentOp(elementId, groupId, opId);
    } else {
        // call the operation generator for visual operations 
        op = makeLogTextContentOp(elementId, groupId, opId, value, raw, lastValue, lastRaw);
    }
    // validate the operation
    if (!op || typeof op !== "object") return fail(`'op' should be an object type variable.`);

    // push the operation to the buffer.
    tablesStates.op.push(op);

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [onInputWriting]: ${err?.message? err.message : ' while creating or pushing the operation.'}`
      }
    }
  }

  return { ok: true };

};