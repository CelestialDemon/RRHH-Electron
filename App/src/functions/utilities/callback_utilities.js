// helper functions for the callbacks

import { unwrapSync } from "../utils.js";

/**
 * Function to check if an event is triggered with the crtl button pressed or not.
 * @param {MouseEvent} e mouse event 
 * @returns {Boolean} true/false if the control button is pressed or not.
 */
const isCtrlLike = (e) => e.ctrlKey; 


/**
 * Callback wrapper for onCtrlClick functions.
 * Callbacks wrapper set for my new grid callbacks. 
 * 
 * @param {function} fn function that we want to wrap.
 * @returns callback to assign to the element for a specific event.
 */
export function onlyCtrlClick(fn) {
  return (e, ...args) => {
    if (!isCtrlLike(e)) return {ok: true};
    return fn(e, ...args);
  };
}

/**
 * Callback wrapper for normal only click functions.
 * Callback wrapper set for my new grid callbacks.
 *  
 * @param {function} fn fucntion that we want to wrap.
 * @returns callback to assign to the element for a specific event.
 */
export function onlyNormalClick(fn) {
  return (e, ...args) => {
    if (isCtrlLike(e)) return {ok: true};
    return fn(e, ...args);
  };
}


/**
 * WeakMap 
 * Stores a key - value
 * Where the value is the timer id returned by timeout 
 */
const clickTimersByTable = new WeakMap();


/**
 * Function to solve if e.target is an element or not.
 * Sometimes when we click an element, it is not always a DOM element, it can also be a Text Node.
 * (Helper function)
 * @param {MouseEvent} e event 
 * @param {String} where function from where we are checking (makes it easier to log the possible errors)
 * @returns 
 */
function elementTarget(e, where) {
  if (!e) {
    return {
      ok: false, 
      error: {
        message: `Error in [elementTarget]: [${where}] missing event`
      }
    };
  }; 

  // get the target from the element 
  const raw = e.target;
  if (!raw) {
    return {
      ok: false, 
      error: {
        message: `Error in [elementTarget]: [${where}] missing e.target`
      }
    };
  };

  // normal DOM case: clicking text can produce Text node targets
  // in order for the target to be valid, it should be a Node.TEXT_NODE or a HTMLElement.
  const target = raw.nodeType === Node.TEXT_NODE ? raw.parentElement : raw;

  // if there is not target, return the error.
  if (!target){
    return {
      ok: false, 
      error: {
        message: `Error in [elementTarget]: [${where}] Text target has no parentElement.`
      }
    };
  };
  
  // check it is a DOM element 
  if (typeof target.closest !== "function") {
    return {
      ok: false, 
      error: {
        message: `Error in [elementTarget]: [${where}] target has no closest() type=${raw?.constructor?.name}`
      }
    };
  };

  return {ok: true, data: target};

};


/**
 * Wrapper function for the single click operation.
 * Function to make a delay over a single click, unless a double click is registered.
 * 
 * Function helpful for direct DOM callbacks, tabulator already handles this scenarios.
 * For my HTML created tables, this can be helpful, but not for Tabulator grids. 
 * 
 * @param {function} fn function that will go inside the setTimeout.
 * @param {Number} delayMs number of milliseconds that we will delay.
 * @returns {{ok: boolean} || {ok: boolean, error: {message: string}}} standard response.
 */
export function delayClickUnlessDblclick(fn, delayMs = 150) {
  // check if function is a function
  if (typeof fn !== "function") {
    return {
      ok: false, 
      error: {
        message: `Error in [elementTarget]: [delayClickUnlessDblclick] expected a function, got ${typeof fn}`
      }
    };
  };

  // return an arrow function with the event
  return {ok: true, data: (e, ...args) => {
    let target; 
    try{
      // get the target element using the helper function
      target = unwrapSync(elementTarget(e, "delayClickUnlessDblclick"));
    }catch(err){
      return {
        ok: false, 
        error:{
          message: `Error caught in [elementTarget]: Error getting the target from the event`
        }
      };
    };

    // if it is an input or has an insertion class or cell-editor assigned, just return true and don't do nothing
    if (target.closest("input, .insertion, .cell-editor")) return { ok: true };

    // get the tableElement from the target
    const tableEl = target.closest("table");
    if (!tableEl) return { ok: true };

    // if there is a time registered in the weakmap, reset.
    const prev = clickTimersByTable.get(tableEl);
    if (prev) clearTimeout(prev);

    // set a tiemout and delete afterwards.
    const timer = setTimeout(() => {
      clickTimersByTable.delete(tableEl);
      fn(e, ...args);
    }, delayMs);

    // set the callback timer to the tableElement inside the weakmap. 
    clickTimersByTable.set(tableEl, timer);
    
    return { ok: true };
  }
  };
}; 


/**
 * Function to cancel a delayed click.
 * 
 * Function helpful for direct DOM callbacks, tabulator already handles this scenarios.
 * For my HTML created tables, this can be helpful, but not for Tabulator grids. 
 * 
 * @param {MouseEvent} e mouse event.
 */
export function cancelDelayedClick(e) {
  // get the target from the event
  let target;
  try{
    target = unwrapSync(elementTarget(e, "cancelDelayedClick"));
  }catch(err){
    return {
      ok: false,
      error: {
        message: `Error caught in [cancelDelayedClick]: ${err?.message?? 'Error getting the target from the event'}`
      }
    };
  };
  
  // get the table element
  const tableEl = target.closest("table");
  // if no table element, return true.
  if (!tableEl) return { ok: true}

  // get the timer callback registered in the weakMap
  const t = clickTimersByTable.get(tableEl);
  // if there is one, clear the timeout and delete the element from the weakmap.
  if (t) {
    clearTimeout(t);
    clickTimersByTable.delete(tableEl);
  }

  return { ok: true }

}


/**
 * Wrapper function for the double click.
 * If a double-click is located, it will remove the operation logged by delayClickUnlessDblClick.
 * 
 * Function helpful for direct DOM callbacks, tabulator already handles this scenarios.
 * For my HTML created tables, this can be helpful, but not for Tabulator grids. 
 * 
 * @param {function} fn callback function that we want to apply. 
 * @returns 
 */
export function cancelClickThen(fn) {
  if (typeof fn !== "function") {
    return {
      ok: false,
      error: {
        message: `Error in [cancelClickThen]: [cancelClickThen] expected a function, got ${typeof fn}`
      }
    };
  };

  return {ok: true, data: (e, ...args) => {
    unwrapSync(cancelDelayedClick(e));
    e.preventDefault();
    e.stopPropagation();
    return fn(e, ...args);
    }
  };
};
