// tables_states.js

import { isObject } from '../functions/utilities/type_utilities.js';

/**
 * Attach non-enumerable helper methods to a state object.
 * 
 * Adds to an existing object the .incrementOpCounter() and getOpCounter() methods.
 * 
 * 
 * These methods are intentionally non-enumerable so reset loops over Object.keys
 * only touch state data fields.
 * @param {object} state
 * @returns {object}
 */
function attachStateMethods(state) {
  // if the state is not an object, just return it without attaching the methods, to avoid errors. 
  if (!isObject(state)) return state;

  Object.defineProperties(state, {
    incrementOpCounter: {
      enumerable: false,
      writable: false,
      configurable: false,
      value: function incrementOpCounter() {
        if (!Number.isInteger(this.opCounter)) this.opCounter = 0;
        this.opCounter += 1;
      }
    },
    getOpCounter: {
      enumerable: false,
      writable: false,
      configurable: false,
      value: function getOpCounter() {
        if (!Number.isInteger(this.opCounter)) this.opCounter = 0;
        const currentCounterValue = this.opCounter;
        this.incrementOpCounter();
        return currentCounterValue;
      }
    },
    reset: {
      enumerable: false,
      writable: false,
      configurable: false,
      value: function reset() {
        resetTablesStates(this);
      }
    }
  });

  // return the modified state with the attached methods.
  return state;
}

/**
 * Function to create the tableStates variable. 
 * @param {object} {} that contains the tableId key and inside an array that has the tableIds we want to set tables for.
 * @returns {object} tableStates object for the specific tableIds.
 */
export function createTablesStates({ tableIds = [] } = {}) {
  // create base state and keep metadata inside the same object.
  const safeTableIds = Array.isArray(tableIds) ? tableIds.map(String) : [];
  const state = {
    op: [],
    stackUndo: [],
    stackRedo: [],
    opCounter: 0,
    tableIds: safeTableIds,
  };
  // create both the tables and InitTables and set them to null initially.
  for (const id of safeTableIds) {
    state[id] = null;
    state[`Init${id}`] = null;
  }
  // attach the methods to the state and return it. (counter modifiers, but they can actually be more).
  return attachStateMethods(state);
}


/**
 * Store page metadata without including it in table-state reset loops.
 * Values such as access permissions describe the active page session rather
 * than a loaded table and must survive refresh/commit resets.
 * @param {object} state tables-state object.
 * @param {string} key metadata property name.
 * @param {*} value metadata value.
 * @returns {object} the same state object.
 */
export function setTablesStateMetadata(state, key, value) {
  if (!isObject(state)) throw new TypeError("state must be an object");
  if (typeof key !== "string" || key.trim().length === 0) {
    throw new TypeError("key must be a non-empty string");
  }

  Object.defineProperty(state, key.trim(), {
    configurable: true,
    enumerable: false,
    writable: true,
    value,
  });

  return state;
}


/**
 * Function to reset the tableStates variable. 
 * @param {object} state The current state object to reset.
 * @returns {void}
 * 
 * The returned object to become something empty like this: 
 
  {
    op: [],
    stackUndo: [],
    stackRedo: [],
    opCounter: 0,
    tableIds: [ 'MainTable', 'ModTable' ],
    MainTable: null,
    InitMainTable: null,
    ModTable: null,
    InitModTable: null
  }

with getOpCounter() and incrementOpCounter() methods attached as non-enumerable properties.
*/
function resetTablesStates(state) {
  // get the table ids linked to that tablesStates variable.
  const tableIdsFromState = Array.isArray(state?.tableIds) ? state.tableIds : [];

  // reset all the fields.
  for (const k of Object.keys(state)) {
    if (k === "op" || k === "stackUndo" || k === "stackRedo") {
      state[k] = [];
    } else if (k === "opCounter") {
      state[k] = 0;
    } else if (k === "tableIds") {
      state[k] = [...tableIdsFromState];
    } else {
      state[k] = null;
    }
  }
}
