import * as aq_pipelines from "./arquero_pipelines.js"; 
import * as typeUtilities from '../functions/utilities/type_utilities.js'; 

// importation of aq is important guys!! 
const aq = (
  typeof window !== "undefined" && window?.aq
) ? window.aq : (typeof globalThis !== "undefined" ? globalThis.aq : undefined);

export function createOperationGroupId() {
  const randomUuid = globalThis.crypto?.randomUUID?.();
  const groupId = typeUtilities.isNonEmptyString(randomUuid) ? randomUuid : `${Date.now()}-${Math.random()}`;
  return typeUtilities.isNonEmptyString(groupId) ? groupId.trim() : "";
}

/**
 * Function that will take an object that containes the id of an HTML element and 
 * will apply a series of callbacks to that eelement based on events.
 * 
 * Also makes the validation before the assignation.
 * 
 * The event object will be something like: 
  ObjectFunctionality = {
    'id' : '', 
    'events':{
      'event1' : [{key: 'nameOfTheCallback', 'callback' : function, 'args' : [], argsSpec: [], groupIdArgIndex: 0}, {key: 'nameOfTheCallback', 'callback' : function, 'args' : [], argsSpec: []}, {} ...]
      'event2' : {key: 'nameOfTheCallback', 'callback' : function, 'args' : [], argsSpec: []}
    }
  }
 * The thing here is that if I want to assign multiple callbacks to one event 'click', 
 * I can't do 'events' : {'click': {}, 'click': {} ... } (overwritten) but 'events': [{}, {}, {}]
 * Which means that I have to support arrays.
  types are handled in src/functions/utilities/type_utilities.js on 'checkTypeArrays' and 'typeIsOk' functions.
  real example:
  const commitCfg = {
    id: buttonId,
    events: {
      click: [
        {callback: iconCallbacks.onCommitButtonClick1v2,
        args: [sourceTableTopId, sourceTableBottomId, targetTableId, targetColumn, tablesStates],
        argsSpec: [
          { name: 'sourceTableTopId', type: 'string', nonEmpty: true },
          { name: 'sourceTableBottomId', type: 'string', nonEmpty: true },
          { name: 'targetTableId', type: 'string', nonEmpty: true },
          { name: 'targetColumn', type: 'string', nonEmpty: true },
          { name: 'tablesStates', type: 'object', requiredKeys: ['op'] },
          { name: 'modTableId', type: 'idDOM', nonEmpty: true}
        ]}, 
        {}, 
        {}, 
        {}
      ], 

      dblclick: [{}, {}, {}],
      input: {}
  }
};

 * IMPORTANT: BOTH arrays of objects or the plain object itself have to be supported. 
 * If groupIdArgIndex is provided, a generated groupId is inserted into args at that index before calling the callback.
 * 
 * Future upgrade --> add a logger as an argument to write the errors there.
 * For now we just plot it.
 *
 * @param {object} eventCallbackObject object like object functionality.
 * @param {String} context parameter just in case we want to make the errors more descriptive and precise.
 * @returns Adds callbacks to the DOM elements.
 */
export async function applyFunctionalities(eventCallbackObject, context = '') {
  // validate the event callback object.
  if (eventCallbackObject == null) {
    return {
      ok: false,
      error: { message: 'Error in [applyFunctionalities]: eventCallbackObject is null or undefined.' }
    };
  }
  // check if it is a real object.
  if (typeof eventCallbackObject !== 'object' || Array.isArray(eventCallbackObject)) {
    return {
      ok: false,
      error: { message: 'Error in [applyFunctionalities]: eventCallbackObject must be a plain object (not an array, not a primitive).' }
    };
  }

  // validate if the id of the element we will assign the callbacks is a valid id of the DOM.
  if (!Object.prototype.hasOwnProperty.call(eventCallbackObject, 'id')) {
    return {
      ok: false,
      error: { message: 'Error in [applyFunctionalities]: Missing required property "id" in eventCallbackObject.' }
    };
  }

  if (typeof eventCallbackObject.id !== 'string') {
    return {
      ok: false,
      error: { message: 'Error in [applyFunctionalities]: eventCallbackObject.id must be a string.' }
    };
  }

  // get id from the object.
  const id = eventCallbackObject.id.trim();
  if (id.length === 0) {
    return {
      ok: false,
      error: { message: 'Error in [applyFunctionalities]: eventCallbackObject.id must be a non-empty string.' }
    };
  }

  // get html element efrom the id.
  const htmlElement = document.getElementById(id);
  // check element
  if (!htmlElement) {
    return {
      ok: false,
      error: { message: `Error in [applyFunctionalities]: No element found in the DOM with id="${id}".` }
    };
  }

  if (!(htmlElement instanceof HTMLElement)) {
    return {
      ok: false,
      error: { message: `Error in [applyFunctionalities]: Element with id="${id}" should be an HTMLElement.` }
    };
  }

  // validate if the object has an events container
  if (!Object.prototype.hasOwnProperty.call(eventCallbackObject, 'events')) {
    return {
      ok: false,
      error: { message: `Error in [applyFunctionalities]: Missing required property "events" for id="${id}".` }
    };
  }

  // get events container from the object.
  const events = eventCallbackObject.events;
  // check if the events is null, if it is, just return 
  if (events == null) {
    return {
      ok: false,
      error: { message: `Error in [applyFunctionalities]: "events" is null/undefined for id="${id}".` }
    };
  }

  // check if the events is not an object or if it is an array, and return error if so. 
  if (typeof events !== 'object' || Array.isArray(events)) {
    return {
      ok: false,
      error: { message: `Error in [applyFunctionalities]: "events" must be an object (eventName -> {callback, args}) for id="${id}".` }
    };
  }

  // get the callback assignation objects [eventName, callbackObject], if there aren't just return {ok: true} as if the operation was successfully completed.
  // get the entries of the container for the iteration.
  const entries = Object.entries(events);
  // check entries
  if (entries.length === 0) {
    return { ok:true };
  }

  // Attach listeners iterating over the entries.
  for (let [eventName, callbackGroup] of entries) {
    // check the eventName
    if (typeof eventName !== 'string' || eventName.trim().length === 0) {
      return {
        ok: false,
        error: { message: `Error in [applyFunctionalities]: Invalid event name for id="${id}". Event name must be a non-empty string.` }
      };
    }

    // validate the event 
    if (!isValidEvent(eventName)) {
      // get an array from the global set.
      const allowed = [...VALID_EVENTS]
      // return true or false depending if it is good or bad.
      return {
        ok: false,
        error: { message: `Error in [applyFunctionalities]: Unsupported event "${eventName}" for id="${id}". Allowed: ${allowed }.` }
      };
    }

    // check callbackGroup
    if (callbackGroup == null || typeof callbackGroup !== 'object') {
      return {
        ok: false,
        error: { message: `Error in [applyFunctionalities]: Event "${eventName}" for id="${id}" must map to a handler object or an array of handler objects` }
      };
    }
    // get if the callback object is an array of objects or a plain object itself. 
    const callbackObjects = Array.isArray(callbackGroup) ? callbackGroup : [callbackGroup];

    for (let callbackObject of callbackObjects){

      // ignore empty objects
      if (callbackObject == null) continue;
      if (typeof callbackObject !== 'object' || Array.isArray(callbackObject)) {
        return {
          ok: false,
          error: { message: `Error in [applyFunctionalities]: Handler for event "${eventName}" on id="${id}" must be a plain object.` }
        };
      }

      // ignore empty objects
      if (Object.keys(callbackObject).length === 0) continue;

      // check for the 'callback' property of the object container. 
      if (!Object.prototype.hasOwnProperty.call(callbackObject, 'callback')) {
        return {
          ok: false,
          error: { message: `Error in [applyFunctionalities]: Missing "callback" for event "${eventName}" on id="${id}".` }
        };
      }

      // get the callback
      const callback = callbackObject.callback;
      // check if it is a function.
      if (typeof callback !== 'function') {
        return {
          ok: false,
          error: { message: `Error in [applyFunctionalities]: "callback" for event "${eventName}" on id="${id}" must be a function.` }
        };
      }
      // get the args, if there are no args, just assign an empty array [] (empty).
      const args = callbackObject.args ?? [];

      // check that args is an Array.
      if (!Array.isArray(args)) {
        return {
          ok: false,
          error: { message: `Error in [applyFunctionalities]: "args" for event "${eventName}" on id="${id}" must be an array (or omitted).` }
        };
      }

      // check if it has argsSpecs
      // NOTA: If we don't have a argsSpec on the callback object, we don't make typecheck.
      // NOTA: We should make a argsSpec whenever we have args, it is a best practice.
      const hasArgsSpec = Object.prototype.hasOwnProperty.call(callbackObject, 'argsSpec');

      // in the case there are declared args (array with more than one element), argsSpec should be compulsory defined.
      if (!hasArgsSpec && args.length > 0){
        return{
          ok: false,
          error: {message: `Error in [applyFunctionalities]: if "args" for event "${eventName}" is a non-empty array, "argsSpec" should be defined.`}
        }
      }

      // if we have argsSpec, we make the type checking.
      if (hasArgsSpec){
        // get the argsSpec value.
        const argsSpec = callbackObject.argsSpec;
        
        // check the argsSpec type of data.
        if (!Array.isArray(argsSpec)) {
          return {
            ok: false,
            error: { message: `Error in [applyFunctionalities]: "argsSpec" for event "${eventName}" on id="${id}" must be an array (or omitted).` }
          };
        }

        // check that the types are valid. 
        // if lengths are !=, just throw.  
        try {
          unwrapSync(typeUtilities.checkTypesArray(args, argsSpec, context));
        }catch(err){
          return {ok: false, error: {message: `Error catched in [applyFunctionalities]: ${err.message? err.message : 'Unknown error'}`}};
        }
      }

      let groupIdArgIndex = null;
      if (Object.prototype.hasOwnProperty.call(callbackObject, "groupIdArgIndex")) {
        groupIdArgIndex = callbackObject.groupIdArgIndex;
        if (!Number.isInteger(groupIdArgIndex) || groupIdArgIndex < 0 || groupIdArgIndex > args.length) {
          return {
            ok: false,
            error: {
              message: `Error in [applyFunctionalities]: "groupIdArgIndex" for event "${eventName}" on id="${id}" must be an integer between 0 and args.length.`
            }
          };
        }
      }

      // get the key for the identifier of the callback
      let key = callbackObject.key;

      //  check key, if it is not defined or not a string, try to get the callback name
      if (!key || typeof key !== 'string' || key.trim().length === 0){
        // try to get the key from the callback name (if function is arrow, we will get nothing)
        key = callback.name;
        // check key
        if (!key || typeof key !== 'string' || key.trim().length === 0) {
          return {ok: false, 
            error: {
              message: `Error in [applyFunctionalities]: key for event "${eventName}" on id="${id}" must be a non-empty string (couldn't extract it from callback.name).`

            }}; 
          }; 
      }; 

      // trim the key just for security reasons
      key = key.trim();

      // in order to not apply functionalities twice, we set a flag as security-
      // if the element already has a callback binded to an event, that same callback shouldn't be
      // allowed to be binded again to the same element on the same event.
      // To avoid this, we create an attr with the eventName and the 'key' (name of the callback)
      const attr = `data-bound-${eventName}-${key}`;
      // setting the attributes, if duplicated throw because it is my error.
      if (htmlElement.getAttribute(attr) === 'true') {
        return { ok: false, error: { message: `Error in [applyFunctionalities]: Duplicate bind attempt for ${attr} on id="${id}". Keys must be unique per event.` } };
      }
      // set the attribute to the HTML element.
      htmlElement.setAttribute(attr, 'true');
      
      // add event listener to the HTML element, this is the whole idea behind it.
      // here is where a logger can be implemented (easier for the design). 
      htmlElement.addEventListener(eventName, async (e) => {
        try {
          let callbackArgs = args;
          if (Number.isInteger(groupIdArgIndex)) {
            const groupId = createOperationGroupId();
            if (!typeUtilities.isNonEmptyString(groupId)) throw new Error("groupId must be a non-empty string.");
            callbackArgs = [
              ...args.slice(0, groupIdArgIndex),
              groupId,
              ...args.slice(groupIdArgIndex)
            ];
          }

          await unwrapEventListenerCallback(callback(e, ...callbackArgs));
        } catch (err) {
          console.error(
            `Error in callback for event "${eventName}" on id="${id}"`,
            { id, key, eventName, args, err}
          );
        }
      });
    }
  } 

  // just return ok if it is all good.
  return { ok: true };
  
};




/**
 * Function to join the elements of an array, if there are no elements, return an empty string.
 * If the string/set is empty or it is not a string or a set, returns an empty string "". 
 * Otherwise, it will return the elements of the array or the set joined with " " in between.
 * @param {arr} arr Array with a series of elements. 
 * @returns joined string with all of the classes or empty string if there are no classes.
 */
export function joinArrayElements(arr){
  let arr_joined;

  if (Array.isArray(arr) && arr.length >= 1){
      arr_joined = arr.join(" "); 
  }

  else if (arr instanceof Set && arr.size >= 1){
    const myList = [...arr]; 
    arr_joined = myList.join(" ");
  }

  else{
    arr_joined = ""; 
  }

  return arr_joined; 

};


/**
 * Timout (handle with await).
 * Lambda function constant that creates a promise awaiting for response.
 */
export const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));


/**
 * Promise returns from the main come like {ok: , data:, error: };
 * {ok: true, data: }
 * {ok: false, error: }
 * Has to be handled in a try-catch structure.
 * @param {*} returnPromise return from the async functions of the main.
 * @returns this function should be treated with a try-catch in case we throw the error.
 */
export async function unwrap(resultPromise) {
  // await the promise response of the main.js function.
  const res = await resultPromise;

  // check for the result of the promise in case it is undefined. 
  if (!res || typeof res !== 'object'){
    throw new Error(`Invalid result promise in [unwrap]: Expected an object {ok, data, error} as a result of the promise.`);
  }

  // check if res has ok as a key.
  if (!('ok' in res)) {
    throw new Error(`Invalid result in [unwrap]: Missing "ok" property, expected an object {ok, data, error} as a result of the promise.`);
  }

  // if the result is ok return the data, otherwise return the error.
  if (!res.ok) {
    throw new Error(res.error?.message || "Unknown error");
  }
  
  // just return if there is no data.
  if (!('data' in res)) return;

  // return the data if there is something to return.
  return res.data;
}


/**
 * Return from the main code as {ok: true/false, error: {message: ``}, data: }; 
 * if ok===true then data: , otherwise, error: {message: ``}.
 * Has to be handled in a try-catch architecture.
 * @param {*} result 
 * @returns 
 */
export function unwrapSync(res){
  // check that the argument is an object. 
  if (!res || typeof res !== 'object'){
    throw new Error(`Invalid result promise in [unwrapSync]: Expected an object {ok, data, error}.`);
  }

  // check that the object has an 'ok' attribute.
  if (!('ok' in res)) {
    throw new Error(`Invalid result in [unwrapSync]: Missing "ok" property.`);
  }

  // if the result is ok, we just return the data
  if (!res.ok){
    throw new Error(res.error?.message || "Unknown error");
  }

  // if there is no res.data, just return.
  if (!('data' in res)) return;

  // if there is something to return as data, then return.
  return res.data;
};


/**
 * Function to unwrap eventListener callbacks.
 * Function allows to receive a return; and not throw an error.
 * Function if receives a result, just check the res.ok and throw the error or return the data of the structured response.
 * Function awaits the input to cover both Syncs and Asyncs funtions.
 * @param {any} maybePromiseOrValue A value or a Promise of a value returned by the callback.
 * @param {string} context context for the logging return.
 * @returns 
 */
export async function unwrapEventListenerCallback(maybePromiseOrValue) {
  // await the promise
  const res = await maybePromiseOrValue;

  // UI callbacks may legitimately do nothing
  if (res == null) return;

  // if they return a structured result, validate it strictly
  if (typeof res === 'object') {
    // check if ok in res
    if (!('ok' in res)) {
      throw new Error(`Error in [unwrapEventListenerCallback]: Invalid callback result: expected { ok, data?, error? } or undefined.`);
    }
    // if res is not okay, we just throw the error
    if (!res.ok) {
      throw new Error(res.error?.message || 'Unknown error');
    }
    // if res.ok = true, then we just return the data
    return ('data' in res) ? res.data : undefined;
  }

  // If uncatched, just throw a structured format result error
  throw new Error(`Error in [unwrapEventListenerCallback]: Invalid callback result: expected { ok, data?, error? } or undefined.`);
}; 



/**
 * Helper function for general fails in the functions in validation processes generally.
 * @param {String} functionName Name of the function where the error occurred.
 * @param {String} msg Error message describing what went wrong.
 * @returns {object} Structured error object with `ok: false` and `error.message`.
 */
export const fail = (functionName, msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});


/**
 * Helper function for general fails in the try-catch blocks.
 * @param {String} functionName Name of the function where the error occurred.
 * @param {String} msg Error message describing what went wrong.
 * @returns {object} Structured error object with `ok: false` and `error.message`.
 */
export const failCatch = (functionName, msg) => ({ok: false, error: {message: `Error caught in [${functionName}]: ${msg ?? "Unknown error"}`}});



// valid possible created type events
export const VALID_EVENTS = new Set(['dblclick', 'click', 'input', 'keydown', 'change', 'rowClick', 'rowDblClick', 'rowContext', 'cellClick', 'cellDblClick', 'cellContext', 'headerContext']);


/**
 * Function to get if the logged event is valid.
 * @param {*} event event name, it should be one of the following: 'dblclick', 'click', 'input', 'keydown', 'change' (change is for the checkbox column selector).
 * @returns {boolean} true/false.
 */
export function isValidEvent(event){
  return VALID_EVENTS.has(event);
}

/**
 * Function to get the database tablename.
 * 
 * @param {String} aliasName Name of the table that we are going to read. RSA, Stellantis, Master.
 * @param {object} alises Object that contains the possible aliases of the tables.
 * @returns 
 */
export function toDbTableName(aliasName, aliases) {

  // safe check of abbreviations, since it is indexed later and it must be an object.
  aliases = typeof aliases === 'object' ? aliases : {};

  const key = aliasName.trim();
  return aliases[key] ?? key; // if already a real table name, keep it
}



/**
 * Function to get the alias of the databae tablename (shown in buttons).
 * 
 * @param {String} databaseName Name of the table that we are going to read. RSALinkTable, StellantisLinkTable, MasterTable.
 * @param {object} alises Object that contains the possible aliases of the tables.
 * @returns 
 */
export function toAliasName(databaseName, aliases) {

  // safe check of abbreviations, since it is indexed later and it must be an object.
  aliases = typeof aliases === 'object' ? aliases : {};

  const target = databaseName.trim();

  for (const [alias, table] of Object.entries(aliases)) {
    if (table.trim() === target) return alias;
  }
  return target; // fallback to db name
}




/**
 * Function to get the key identifier columns of each row.
 * Used for the concatanation and probably for the unique searchs of the row for UPDATE or INSERT INTO queries. 
 * @param {string} databaseKeyColumnsFilepath String with the path of the folder 
 * @param {string} tableName Name of the database table already transformed and ok, like VehicleId, RSALinkTable, StellantisLinkTable ...  
 * @returns 
 */
export async function getDBTableKeyColumns(databaseKeyColumnsFilepath, tableName) {
  // type checks of the arguments
  if (typeof databaseKeyColumnsFilepath !== "string" || typeof tableName !== "string") {
    return {
      ok: false,
      error: { message: "Error in [getDBTableKeyColumns()]: filepath or tableName are not strings" },
    };
  }

  // empty string checks  
  if (
    databaseKeyColumnsFilepath.trim().length === 0 ||
    tableName.trim().length === 0
  ) {
    return {
      ok: false,
      error: { message: "Error in [getDBTableKeyColumns()]: filepath or tableName are empty strings." },
    };
  }

  // read JSON
  let keyColumnsObject;
  try {
    keyColumnsObject = await unwrap(window.api.readJSON(databaseKeyColumnsFilepath));
  } catch (error) {
    return {
      ok: false,
      error: { message: `Error in [window.api.readJSON]: ${error.message}` },
    };
  }

  // check tableName key
  if (Object.keys(keyColumnsObject).includes(tableName)) {
    return {
      ok: true,
      data: keyColumnsObject[tableName],
    };
  } else {
    return {
      ok: false,
      error: {
        message: `Error in [getDBTableKeyColumns()]: ${tableName} is not a key of the JSON object with keyColumns of the tables`,
      },
    };
  }
}



/**
 * Function to get the string content from a list of HTML elements.
 * The idea is to iterate over them and get the .textContent.
 * Function to use with unwrap.
 * @param {NodeList} elementList list with HTML elements. 
 * @returns {Array} with the textContent of each HTML element.
 */
export async function getContentFromHTMLElementList(elementList){
  // check if it is a NodeList.
  if (!elementList || typeof elementList.length !== "number") {
    return {
      ok: false,
      error: {
        message: "getContentFromElementList: expected NodeList or array-like",
        elementList
      }
    };
  }

  // get list with the textContent.
  const list = [...elementList].map(x=> x.textContent); 

  // return the values.
  return {
    ok: true, 
    data: list
  }; 

};



/**
 * Function to check for the type of the array elements.
 * @param {Array} arr array with all of the elements.
 * @param {string} type type that we want to check, generally it will be a string.
 * @returns {boolean} true or false if it satisfies the 
 */
export function checkTypesOfArrayElements(arr, type){
  // checking if the elements of the array are from a specific type.
  if (!Array.isArray(arr)) return false; 

  // Iterate over the elements to check its type. 
  for (let element of arr){
    if (typeof element !== type) {return false}
  }

  // if all is suffied, then we will return true. 
  return true;

}



/**
 * Function to check if two arrays are equal.
 * @param {Array} arr1 first array. 
 * @param {Array} arr2 second array.
 */
export function checkPermuttedArrays(arr1, arr2){

  // check for the arrays
  if (!Array.isArray(arr1) || !Array.isArray(arr2)) return false;
  if (arr1.length !== arr2.length) return false; 

  // make one of them a set
  const s2 = new Set(arr2);

  // iterate and check over the other
  for (let i of arr1){
    if (!s2.has(i)) return false;
  }

  return true;

}



/**'
 * Determines which table matches a given list of columns
 * @param {string[]} columnList list of columns.
 * @param {object} tablesInformation object that contains the information of the tables, like the columns and the types.
 * @returns {{ok: true, data: String} || {ok: false, error: {message: String}}} if it is ok, otherwise, {ok: false, error: {message: ``}} with the error message.
 */
export function getTableNameFromColumns(columnList, tablesInformation) {
  // if columnlist is not an array, return.
  if (!Array.isArray(columnList)) {
    return { ok: false, error: { message: "columnList must be an array" } };
  }
  // if there is no tablesInfo.tables, just return the error.
  if (!tablesInformation?.tables) {
    return { ok: false, error: { message: "tablesInformation.tables is missing" } };
  }

  // get the visible columns (we remove _id & _search)
  const visibleCols = columnList.filter(
    col => col !== "_id" && col !== "_search"
  );

  // if the length of visible columns is 0, then return.
  if (visibleCols.length === 0) {
    return { ok: false, error: { message: "No visible columns provided" } };
  }

  // iterate the tables and get the final tablename.
  for (const [tableName, tableDef] of Object.entries(tablesInformation.tables)) {
    const tableColumns = Object.keys(tableDef.columns);

    const matches = checkPermuttedArrays(visibleCols, tableColumns);

    if (matches) {
      return { ok: true, data: tableName};
    }
  }

  // if we reach this point, we return the error because no table was actually found. 
  return {
    ok: false,
    error: { message: "No matching table found for given columns" }
  };
}


/**
 * Determines which table from tablesInformation matches a given table with 'tableId' as the key in tablesStates.
 * @param {String} tableId id of the table in tablesStates that we want to identify. 
 * @param {Object} tablesStates object that contains the states of the tables both the mutable updated (tablesStates[tableId]) and the original from the loading (tablesStates[`Init${tableId}`])
 * @param {Object} tablesInformation object that contains the information of the tables, like the columns and the types.
 * @returns {{ok: true, data: String} || {ok: false, error: {message: String}}} if it is ok, otherwise, {ok: false, error: {message: ``}} with the error message.
 */
export function getTableNameFromTableId(tableId, tablesStates, tablesInformation){
  // helper function for the fail 
  const fail = (msg) => ({ok: false, error: {message: `Error in [getTableNameFromTableId]: ${msg?? 'Unknown error'}`}});

  // get the tableId from the tablesStates
  const table = tablesStates[tableId];

  // validate it as an aq table
  if (!table || typeof table.columnNames !== "function") return fail(`Table with id "${tableId}" not found or is not an aqTable.`);

  // get the column names of the table
  const columnList = table.columnNames();

  // define a table name variable
  let tableName; 
  // unwrap the function to get the table name from the columns calling the 'getTableNameFromColumns' function.
  try{
    tableName = unwrapSync(getTableNameFromColumns(columnList, tablesInformation));
    // validate the tableName
    if (typeof tableName !== "string" || tableName.trim().length === 0) return fail(`Invalid table name derived from columns of table with id "${tableId}".`);
  
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error in [getTableNameFromTableId]: ${err.message? err.message : 'Unknown error'}`
      }
    }
  }

  return {ok: true, data: tableName};
}



/**
 * Function to read a table from the database knowing its name. 
 * It will be use for both the fileRead + dbread + concat of uncommon rows.
 * 
 * @param {string} tableName DB name of the table directly to make a simple read with a "SELECT * FROM tableName" query.
 * 
 * @returns {Promise<{ok: true, data: Array}> || Promise<{ok: false, error: {message: String}}>} standard response for async functions, if it is ok, the data will be an array with the rows.
 * 
 * IMPORTANT: checking that the table reading is Ok should be done previous to this function. 
 */
export async function readDatabaseTableFromName(tableName) {
  // helper function for the fail 
  const fail = (msg) => ({ok: false, error: {message: `Error in [readDatabaseTableFromName]: ${msg?? 'Unknown error'}`}});

  // Type check
  if (typeof tableName !== "string") return fail("tableName argument is not a string.");
  // trim for safety 
  tableName = tableName.trim();
  // check for the length
  if (tableName.length === 0) return fail("tableName argument is an empty string.");

  // we just create the from cause it is going to be a simple SELECT * FROM tableName, so that's all we need.
  const from = {
    table: tableName
  };

  // we need a cfg object 
  const cfg = {from}; 

  try {
    // Build SELECT query
    
    console.log("Building query with cfg: ", cfg);
    const queryParams = await unwrap(
      window.api.db_getSelectQuery(cfg)    // cfg parameter with only the 'from' property, since it is a simple select from the tableName.
    );

    console.log("Query params obtained: ");
    console.log(queryParams);


    // validate query_params shape before dispatching to dbExecute
    if (!typeUtilities.isObject(queryParams)) {
      return fail("Query returned from window.api.db_getSelectQuery is not a valid object, expected return of {sql: String, params: Array}.");
    }
    if (!typeUtilities.isNonEmptyString(queryParams.sql)) {
      return fail("Query returned from window.api.db_getSelectQuery does not include a valid non-empty 'sql' string.");
    }
    if (queryParams.params !== undefined && !Array.isArray(queryParams.params)) {
      return fail("Query returned from window.api.db_getSelectQuery has an invalid 'params' property (expected array).");
    }
    if (queryParams.params === undefined) queryParams.params = [];

    // Execute query
    console.log("Started request: ", queryParams);
    const table = await unwrap(
      window.api.dbExecute(queryParams, true)   // can also be passed like {queryParams, read: true}, but the way it is is cleaner for now.
    );
    console.log("Ended request: ", queryParams);
    // Expect { rows, info } from executeMySQL
    if (table && Array.isArray(table.rows)) {
      return { ok: true, data: table.rows };
    } else {
      return fail("Object returned from window.api.dbExecute does not have 'rows' as an array.");
    }

  } catch (err) {
    return { ok: false, error: {message: `Error caught in [readDatabaseTableFromName]: ${err.message?? 'Error getting during the adquisition and execution of the query.'}` } };
  }
}


/**
 * Function to read the database table from a configuration object.
 * @param {object} cfg object that contains the configuration for the reading of the table, it has to be compatible with the 'db_getSelectQuery' function.
 *  
 * @returns {Promise<{ok: true, data: aq.Table} | {ok: false, error: {message: string}}>} standard response with data retrieval for async functions.
 */
export async function readDatabaseTableFromCfg(cfg){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [readDatabaseTableFromCfg]: ${msg?? 'Unknown error'}`}});

  // check the cfg
  if (!typeUtilities.isObject(cfg)) return fail("Configuration object is not a valid object.");
  // check it has a from parameter
  if (!typeUtilities.isObject(cfg.from)) return fail("Configuration object must have a 'from' property that is an object.");
  // check that the from has a table property
  if (!typeUtilities.isNonEmptyString(cfg.from?.table)) return fail("Configuration object's 'from' property must have a non-empty string 'table' property.");

  // get the query from the cfg
  let queryParams; 
  try{
    // get the query parameter (query and parameters at the same time). 
    queryParams = await unwrap(window.api.db_getSelectQuery(cfg));

    console.log("Query params obtained from cfg");
    console.log(queryParams.sql);

    // validate query_params shape
    if (!typeUtilities.isObject(queryParams)) return fail("Query derived from cfg is not a valid query object, expected {sql: String, params: Array}.");
    if (!typeUtilities.isNonEmptyString(queryParams.sql)) return fail("Query derived from cfg does not include a valid non-empty 'sql' string.");
    if (queryParams.params !== undefined && !Array.isArray(queryParams.params)) return fail("Query derived from cfg has an invalid 'params' property (expected array).");
    if (queryParams.params === undefined) queryParams.params = [];

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [readDatabaseTableFromCfg]: ${err.message?? 'Error getting the query from the configuration.'}]`
      }
    };
  };

  // get the table from the query
  let rows ;
  try{
    // get the reading
    let data = await unwrap(window.api.dbExecute(queryParams, true));
    // from mySQL, we expect {rows, info}, so we get the rows.
    rows = data?.rows;
    // check it is an array 
    if (!Array.isArray(rows)) return fail("Object returned from window.api.dbExecute does not have 'rows' as an array.");
    
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [readDatabaseTableFromCfg]: ${err.message?? 'Error executing the query to read the table from the database.'}]`
      }
    }
  }

  return {ok: true, data: rows};
  
};


/**
 * Function to read the database table from a query.
 * 
 * @param {String | {sql: String, params: Array}} queryParams query for the reading of the table 
 * @returns {Promise<{ok: true, data: aq.Table} | {ok: false, error: {message: string}}>} standard response with data retrieval for async functions.
 */
export async function readDatabaseTableFromQuery(queryParams){
  // helper function for the fail
  const fail = (msg) => ({ok: false, error: {message: `Error in [readDatabaseTableFromQuery]: ${msg?? 'Unknown error'}`}});
  
  // if the queryParams is a string, we will transform it to standard input for the main ipc function. {sql: String, params: Array}
  if (typeUtilities.isString(queryParams)) {
    // validate the string as non-empty
    queryParams = queryParams.trim();
    // if it is empty, return the error.
    if (queryParams.length === 0) return fail("Query is an empty string.");

    // compose the ipc input with the query and empty parameters.
    queryParams = { sql: queryParams.trim(), params: [] };

  } else if (typeUtilities.isObject(queryParams)) {
    // if it is a queryParams object, we will validate its shape.
    if (!typeUtilities.isString(queryParams.sql)) return fail("Query object does not include a valid non-empty 'sql' string.");
    if (!Array.isArray(queryParams.params)) return fail("Query object has an invalid 'params' property (expected array).");
    
    // trim the sql for safety reasons.
    queryParams.sql = queryParams.sql.trim();
    // check the length 
    if (queryParams.sql.length === 0) return fail("Query object's 'sql' property is an empty string.");
  }
  
  // define the rows variable that we want to get from the query execution.
  let rows;
  // try to read the table from the query directly.
  try{
    // read the data return from the database
    let data = await unwrap(window.api.dbExecute(queryParams, true));
    // get the rows from the data retrieval
    rows = data?.rows;
    // check it is an array
    if (!Array.isArray(rows)) return fail("Object returned from window.api.dbExecute does not have 'rows' as an array.");

  }catch(err){
    return {
      ok: false,
      error: {
        message: `Error caught in [readDatabaseTableFromQuery]: ${err.message?? 'Unknown error executing the query to read the table from the database.'}`
      }
    };
  };

  // if everything is ok, we return the rows.
  return {ok: true, data: rows};  
};


// Dialog handlers for File reading.
/**
 * Function that loads a .csv file from a user dialog.
 * Will be implemented as part of a callback from an event listener.
 * @returns {object}
 * Like: {ok: true,
 *        data: {
 *          table,
 *          filepath,
 *          fileExtension}
 *        };
 * 
 * or: {ok: false, error: {message: ``}}; 
*/
export async function handleCSVLoadingDialog(){

  try{
    // get the filepath.
    const filepath = await unwrap(window.api.pickFile("csv")); 

    // check the filepath
    if (typeof filepath !== "string" || filepath.trim().length === 0) {
      return { ok: false, error: { message: "Error in [handleCSVLoadingDialog]: User cancelled or no file selected." } };
    }

    // get the data from the reading. 
    const data = await unwrap(window.api.readCSV(filepath));
    // get the aqTable. 
    const table = aq.from(data);

    return {
      ok: true, 
      data: {
        table,
        filepath: filepath.trim(),
        fileExtension: "csv"
      } 
    }; 

  }catch(err){
    console.log(err.message); 
    return {ok: false, error: {message:`Error caught in [handleCSVLoadingDialog]: ${err.message}`}};
  }

}; 


/**
 * Function that loads a .xlsx file from a user dialog.
 * Will be implemented as part of a callback from an event listener.
 * @returns {object}
 * Like: {ok: true,
 *        data: {
 *          table,
 *          filepath,
 *          fileExtension}
 *        };
 * 
 * or: {ok: false, error: {message: ``}}; 
 * This format allows easy logging
 */
export async function handleExcelLoadingDialog(){

  try{
    // get the filepath.
    const filepath = await unwrap(window.api.pickFile("excel")); 

    // check the filepath
    if (typeof filepath !== "string" || filepath.trim().length === 0) {
      return { ok: false, error: { message: "Error in [handleExcelLoadingDialog]: User cancelled or no file selected." } };
    }

    // get the data from the reading. 
    const data = await unwrap(window.api.readExcel(filepath));
    // get the aqTable. 
    const table = aq.from(data);

    return {
      ok: true,
      data: {
        table,
        filepath: filepath.trim(),
        fileExtension: "excel"
      }
    };  

  }catch(err){
    console.log(err.message); 
    return {ok: false, error: {message:`Error caught in [handleExcelLoadingDialog]: ${err.message}`}};
  }
  
}


/**
 * Function to save the table to a .csv with a dialog.
 * In case the saving is ok, it returns {ok: true, data: filepath} or {ok:false, error: ___ whatever the error __}
 * @param {aqTable} table table at the moment of the saving. 
 * @returns {object} 
 * Like: {ok: true,
 *        data: {
 *          filepath,
 *          fileExtension}
 *        };
 * 
 * or: {ok: false, error: {message: ``}}; 
 * This format allows easy logging
 */
export async function handleCSVDownloadingDialog(table) {

  if (!table) {
    return {
      ok: false,
      error: { message: "Error in [handleCSVDownloadingDialog]: table is undefined." }
    };
  }

  if (typeof table.columnNames !== "function") {
    return {
      ok: false,
      error: { message: "Error in [handleCSVDownloadingDialog]: table is not an aqTable." }
    };
  }

  try {
    // Use unwrap: it gives you filepath directly or throws if pickFile failed
    const filepath = await unwrap(window.api.saveFile("csv")); // or "excel" if that's how you wired it

    // Basic sanity checks
    if (typeof filepath !== "string" || filepath.trim().length === 0) {

      await window.api.showErrorDialog(`Failed to save the table to .csv file`, `Saving filepath should be a valid string.`)

      return {
        ok: false,
        error: { message: "Error in [handleCSVDownloadingDialog]: invalid filepath returned from pickFile." }
      };
    }

    // Arquero → plain rows
    const rows = table.objects();

    // Don't use unwrap here because we want saving.ok
    const saving = await window.api.saveCSV(rows, filepath);

    if (saving && saving.ok) {
      await window.api.showSuccessDialog(
        "Saved table to .csv file",
        `Saved in the selected destination: ${filepath}`
      );

      return {
        ok: true,
        data: {
          filepath,
          fileExtension : 'csv'
        }
      };
    } else {
      await window.api.showErrorDialog(
        "Failed to save table to .csv file",
        `Couldn't save table to the selected destination: ${filepath}`
      );

      return {
        ok: false,
        error: saving?.error || { message: "Unknown error in window.api.saveCSV." }
      };
    }

  } catch (err) {
    // This catch will trigger if:
    // - pickFile returns ok:false (and unwrap throws)
    // - saveCSV throws an exception
    await window.api.showErrorDialog(
      "Failed to save table to .csv file",
      `Unexpected error: ${err.message}`
    );

    return {
      ok: false,
      error: { message: `Error in [handleCSVDownloadingDialog]: ${err.message}` }
    };
  }
}


/**
 * Function to save the table to a .xlsx with a dialog.
 * In case the saving is ok, it returns {ok: true, data: filepath} or {ok:false, error: ___ whatever the error __}
 * @param {aqTable} table table at the moment of the saving. 
 * @returns {object}
 * Like: {ok: true,
 *        data: {
 *          filepath,
 *          fileExtension}
 *        };
 * 
 * or: {ok: false, error: {message: ``}}; 
 * This format allows easy logging
 */
export async function handleExcelDownloadingDialog(table) {

  if (!table) {
    return {
      ok: false,
      error: { message: "Error in [handleExcelDownloadingDialog]: table is undefined." }
    };
  }

  if (typeof table.columnNames !== "function") {
    return {
      ok: false,
      error: { message: "Error in [handleExcelDownloadingDialog]: table is not an aqTable." }
    };
  }

  try {
    // Use unwrap: it gives you filepath directly or throws if pickFile failed
    const filepath = await unwrap(window.api.saveFile("excel"));

    // Basic sanity checks
    if (typeof filepath !== "string" || filepath.trim().length === 0) {

      await window.api.showErrorDialog(`Failed to save the table to .xlsx file`, `Saving filepath should be a valid string.`)

      return {
        ok: false,
        error: { message: "Error in [handleExcelDownloadingDialog]: invalid filepath returned from pickFile." }
      };
    }

    // Arquero → plain rows
    const rows = table.objects();

    // Don't use unwrap here because we want saving.ok
    const saving = await window.api.saveExcel(rows, filepath);

    if (saving && saving.ok) {
      await window.api.showSuccessDialog(
        "Saved table to .xlsx file",
        `Saved in the selected destination: ${filepath}`
      );

      return {
        ok: true,
        data: {
          filepath,
          fileExtension : 'excel'
        }
      };
    } else {
      await window.api.showErrorDialog(
        "Failed to save table to .xlsx file",
        `Couldn't save table to the selected destination: ${filepath}`
      );

      return {
        ok: false,
        error: saving?.error || { message: "Unknown error in window.api.saveExcel." }
      };
    }

  } catch (err) {
    // This catch will trigger if:
    // - pickFile returns ok:false (and unwrap throws)
    // - saveExcel throws an exception
    await window.api.showErrorDialog(
      "Failed to save table to .xlsx file",
      `Unexpected error: ${err.message}`
    );

    return {
      ok: false,
      error: { message: `Error in [handleExcelDownloadingDialog]: ${err?.message? err.message : "Unknown Error."}` }
    };
  }
}


/**
 * Function to read a database based on a reading configuration object structure (cfg).
 * @param {String} tableName name of the table that we want to load in the database.
 * @param {object} cfg object with the options for the function work. 
 * @param {boolean} cfg.showLoadDialogs boolean that indicates if we want to show the load dialogs of success or error, by default it is true.
 * 
 * @returns {Promise<{ok: true, data: aqTable}> || Promise<{ok: false, error: {message: String}}>} default sync function return.
 */
export async function handleDatabaseLoadingDialogFromTableName(tableName, options = {}) {
  // helper function for the fail 
  const fail = (msg) => ({ok: false, error: {message: `Error in [handleDatabaseLoadingDialogFromTableName]: ${msg?? 'Unknown error'}`}});

  // guard the tableName
  if (!typeUtilities.isString(tableName)) return fail("tableName must be a string.");
  // trim for safety
  tableName = tableName.trim();
  // check the length 
  if (tableName.length === 0) return fail("tableName cannot be an empty string.");

  // guard the options 
  options = typeUtilities.isObject(options) ? options : {};

  // get the showLoadDialogs options
  let {
    showLoadDialogs = true
  } = options;

  // normalize showLoadDialogs to a boolean
  showLoadDialogs = typeUtilities.isBoolean(showLoadDialogs) ? showLoadDialogs : true;


  try {
    // get the table passing the reading 
    const data = await unwrap(readDatabaseTableFromName(tableName));
    const table = aq.from(data);
    
    // check the table and perform the dialog if okey.
    if (table && typeof table.columnNames === "function") {
      if (showLoadDialogs) {
        await window.api.showSuccessDialog(
        `${tableName} loaded successfully`,
        `Found ${table.numRows()} rows in ${tableName}`
      );
      }
      return { ok: true, data: table };
    } else {
      if (showLoadDialogs) {
        await window.api.showErrorDialog(
          `Error loading ${tableName}`,
          "Loaded data is not a valid Arquero table."
        );
      }

      return fail("Error in [handleDatabaseLoadingDialogFromTableName]: loaded table is not an aqTable." );
    }
  } catch (err) {
    return { ok: false, error: {message:`Error caught in [handleDatabaseLoadingDialogFromTableName]: ${err.message}` }};
  }
}; 



/**
 * Function to read a database based on a query.
 * Function expects the query to:
 *  - Either be already SQL hardcoded
 *  - Or be parametrized in an object like {sql: String, params: Array} to be passed directly to the dbExecute function.
 * 
 * @param {String | {sql: String, params: Array}} queryParams query parameters (can be just pure SQL string or an object with SQL and parameters). 
 * @param {object} options object with the table-specific options already. (result of filtering the original witih options[tableId] or options[targetTableId]).
 * @param {boolean} options.showLoadDialogs boolean that indicates if we want to show the load dialogs of success or error, by default it is true.
 * 
 * @returns {Promise<{ok: true, data: aqTable}> || Promise<{ok: false, error: {message: String}}>} default sync function return.
 */
export async function handleDatabaseLoadingDialogFromQuery(queryParams, options = {}){
  // helper function for the fail 
  const fail = (msg) => ({ok: false, error: {message: `Error in [handleDatabaseLoadingDialogFromQuery]: ${msg?? 'Unknown error'}`}});

  // guard the options 
  options = typeUtilities.isObject(options) ? options : {};

  // fast guard for queryParams
  if (!typeUtilities.isString(queryParams) && !typeUtilities.isObject(queryParams)) return fail("queryParams must be either a string or an object with {sql: String, params: Array}.");

  // get the showLoadDialogs options
  let {
    showLoadDialogs = true
  } = options;

  // normalize showLoadDialogs to a boolean
  showLoadDialogs = typeUtilities.isBoolean(showLoadDialogs) ? showLoadDialogs : true;

  try {
    // get the table passing the reading 
    const data = await unwrap(readDatabaseTableFromQuery(queryParams));
    const table = aq.from(data);

    // check the table and perform the dialog if okey.
    if (table && typeof table.columnNames === "function") {
      if (showLoadDialogs) {
        await window.api.showSuccessDialog(
        `Query loaded successfully`,
        `Found ${table.numRows()} rows.`
      );
      }
      return { ok: true, data: table };
    } else {
      if (showLoadDialogs) {
        await window.api.showErrorDialog(
          `Error loading query result`,
          "Loaded data is not a valid Arquero table."
        );
      }
      return { ok: false, error: {message:"Error in [handleDatabaseLoadingDialogFromQuery]: loaded table is not an aqTable." }};
    }
  } catch (err) {
    return { ok: false, error: {message:`Error caught in [handleDatabaseLoadingDialogFromQuery]: ${err.message}` }};
  }  
};


/**
 * Function to read the database based on a configuration object (cfg) for the dynamicSelect query generation .
 * 
 * @param {Object} cfg object that contains the configuration for the reading of the table, it has to be compatible with the 'db_getSelectQuery' function, meaning that it has to have at least a 'from' property with a 'table' property inside.
 * @param {Object} options object with the options that can set how the function actually works. 
 * @param {Boolean} options.showLoadDialogs boolean that indicates if we want to show the load dialogs of success or error, by default it is true.
 * @param {any} options.(...) can be many more parameters for the configuration.  
 * 
 * @returns {Promise<{ok: true, data: aq.Table}> || Promise<{ok: false, error: {message: String}}>} default sync function return. 
 */
export async function handleDatabaseLoadingDialogFromCfg(cfg, options = {}){
  // helper function for the fail 
  const fail = (msg) => ({ok: false, error: {message: `Error in [handleDatabaseDialog]: ${msg?? 'Unknown error'}`}});

  // guard the options
  options = typeUtilities.isObject(options) ? options : {};

  // get the showLoadDialogs options
  let {
    showLoadDialogs = true
  } = options;

  // guard the showLoadDialogs options for the default
  showLoadDialogs = typeUtilities.isBoolean(showLoadDialogs) ? showLoadDialogs : true;

  // validate the cfg
  if (!typeUtilities.isObject(cfg)) return fail("Configuration object is not a valid object.");
  if (!typeUtilities.isObject(cfg.from)) return fail("Configuration object must have a 'from' property that is an object.");
  if (!typeUtilities.isNonEmptyString(cfg.from?.table)) return fail("Configuration object's 'from' property must have a non-empty string 'table' property.");

  // name used by success/error dialogs
  const tableName = cfg.from.table.trim();

  // define the table variable
  let table;

  try{
    // get the rows from the table reading of the database.
    const rows = await unwrap(readDatabaseTableFromCfg(cfg));
    // get the table from the rows.
    table = aq.from(rows);

    // check the table and perform the dialog if okey.
    if (table && typeof table.columnNames === "function") {
      if (showLoadDialogs) {
        await window.api.showSuccessDialog(
        `${tableName} loaded successfully`,
        `Found ${table.numRows()} rows in ${tableName}`
        );
      }
    } else {
      if (showLoadDialogs) {
        await window.api.showErrorDialog(
          `Error loading ${tableName}`,
          "Loaded data is not a valid Arquero table."
        );
      }
        return { ok: false, error: {message:"Error in [handleDatabaseDialog]: loaded table is not an aqTable." }};
    }
  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [handleDatabaseLoadingDialogFromCfg]: ${err.message?? 'Unknown error'}`
      }
    }
  }

  return {ok: true, data: table}; 
}


/**
 * Function to handle the file load.
 * @param {string} extension extension of the file that we are going to read.
 * @param {object} tablesInfo object with all of the info from the tables.
 * @param {object} options object with options for the function work.
 * @param {boolean} options.showLoadDialogs boolean that indicates if we want to show load success dialogs, by default it is true.
 */
export async function handleReadConcatFileDB(extension, tablesInfo, options = {}){

  // guard options
  options = typeUtilities.isObject(options) ? options : {};
  let {
    showLoadDialogs = true
  } = options;
  showLoadDialogs = typeUtilities.isBoolean(showLoadDialogs) ? showLoadDialogs : true;

  // possible extensions
  const possibleExtension = ['csv', 'excel']; 

  // check for the validity of extension. 
  if (!extension) return {ok:false, error: {message:"Error in [handleReadConcatFileDB]: extension is an undefined variable."}}; 
  if (typeof extension !== "string") return {ok: false, error: {message:"Error in [handleReadConcatFileDB]: extension must be a string."}}; 
  if (!possibleExtension.includes(extension)) return {ok:false, error: {message:"Error in [handleReadConcatDB]: extension should be csv or excel."}};

  // check for the validity of filepathTableColumns.
  if (!tablesInfo) return {ok:false, error: {message:"Error in [handleReadConcatFileDB]: tablesInfo is undefined."}}; 
  if (typeof tablesInfo !== "object") return {ok: false, error: {message:"Error in [handleReadConcatFileDB]: tablesInfo should be an object."}}; 

  // declare the table File.
  let tableFile;

  // open the filedialog.
  if (extension === "csv") tableFile = await unwrap(handleCSVLoadingDialog()); 
  if (extension === "excel") tableFile = await unwrap(handleExcelLoadingDialog());

  console.log('selected table file: ', tableFile);
  
  // check for the dataFile reading.
  if (!tableFile) return {ok:false, error: {message:"Error in [handleReadConcatFileDB]: nothing returned from the local file reading."}}; 
  if (typeof tableFile.columnNames !== 'function') return {ok:false, error: {message:"Error in [handleReadConcatFileDB]: data returned from the reading is not aqTable."}}; 

  // get the columns.
  const columns = tableFile.columnNames();
  console.log('selected table file columns: ', columns);
  // check the columns.
  if (!columns || columns.length === 0) return {ok:false, error: {message:"Error in [handleReadConcatFileDB]: aqTable returned has no columns."}};

  // declare tableNameDB
  let tableNameDB;
  try{
  // get what table is from the columns.
    tableNameDB = unwrapSync(getTableNameFromColumns(columns, tablesInfo)); 
    console.log("Name of the selected table: ", tableNameDB);
  }catch(err){
    return {ok: false, error: {message: `Error catched in [handleReadConcatFileDB]: ${err?.message? err.message : 'Unknown Error.'}` }};
  }
  // check the tablename
  if (!tableNameDB) { 
    return {
      ok: false,
      error: {message:"Error in [handleReadConcatFileDB]: could not infer database table name from file columns."
    }};
  };

  // declare the dataDatabase variable.
  let dataDatabase;
  try{
    // Read the data from the database with the plain function.  
    dataDatabase = await unwrap(readDatabaseTableFromName(tableNameDB));
    console.log("table that we are reading: ", dataDatabase);
  } catch(err){
    return {ok: false, error: {message: `Error catched in [handleReadConcatFileDB]: ${err?.message? err.message : 'Unknown Error.'}` }};
  }
  
    // Check the reading froim the database.
  if (!dataDatabase) return {
    ok:false, 
    error: {message:"Error in [handleReadConcatFileDB]: No data returned from the database read."}
  }; 

  if (typeof dataDatabase !== 'object') return {
    ok:false, 
    error: {message:"Error in [handleReadConcatFileDB]: No data returned from the database read."}
  }; 

  // Convert it to arquero.
  const tableDatabase = aq.from(dataDatabase); 
  console.log('database aq result: ', tableDatabase);
  // Get the keyColumns. 
  console.log('filepath to read JSON for key columns: ', filepathKeyTableColumns); 
  const jsonKeyColumns = await unwrap(window.api.readJSON(filepathKeyTableColumns)); 
  console.log('jsonKeyColumns: ', jsonKeyColumns);
  // Check keycolumns.
  if (!jsonKeyColumns) return {ok: false, error: {message:"Error in [handleReadConcatFileDB]: JSON with the key column identifyers per table is undefined."}}; 
  if (typeof jsonKeyColumns !== 'object') return {ok:false, error: {message:"Error in [handleReadConcatFileDB]: reading of JSON with key identifiers does not return an object."}};
  
  // Get the columnList.
  console.log('JSON key columns')
  const keyColumns = jsonKeyColumns[tableNameDB];
  console.log(`keyColumns of ${tableNameDB}: `, keyColumns); 
  // Check JSON columns. 
  if (!keyColumns) return {ok: false, error: {message:`Error in [handleReadConcatFileDB]: column ${keyColumns} not found in json with the key column identifyers.`}}; 
  if (!Array.isArray(keyColumns)) return {ok: false, error: {message:'Error in [handleReadConcatFileDB]: KeyColumns variable should be an array.'}}; 

  // Concat the data. 
  console.log('keycolumns: ', keyColumns);
  console.log('tableDatabase: ', tableDatabase); 
  console.log('tableFile: ', tableFile);
  
  const [concatTable, numAppendedRows, rowInserts] = await unwrap(aq_pipelines.mergeUncommonRows(tableDatabase, tableFile, keyColumns))

  console.log('row inserts: ', rowInserts);

  // Check for the result of mergeUncommonRows.
  if (!concatTable) return {ok: false, error: {message:"Error in [handleReadConcatFileDB]: concatTable parameter undefined (wrong column merging process)."}}; 
  if (typeof concatTable.columnNames !== 'function') return {ok: false, error: {message:"Error in [handleReadConcatFileDB]: concatTable it not an aqTable"}};  
  if (numAppendedRows === undefined || numAppendedRows === null) return {ok: false, error: {message:"Error in [handleReadConcatFileDB]: numAppendedRows parameter undefined (wrong column merging process)."}};

  // Cases of reading.
  if (showLoadDialogs && numAppendedRows === 0) {
    await window.api.showSuccessDialog(
      `${tableNameDB} original table was loaded successfully`, 
      `No new rows were detected in the imported file`
    );
  } else if (showLoadDialogs) {
    await window.api.showSuccessDialog(
      `${tableNameDB} was loaded successfully`, 
      `${numAppendedRows} new rows detected and appended successfully to the table`
    );
  }

  return {
    ok: true,
    data: concatTable
  };

}; 




/**
 * Function to get a {column1: value, column2: value, column3: value} for the update querying later (makes it easier actually).
 * @param {HTMLTableRowElement} tr DOM tr of an HTML table.
 */
/**
 * Returns an object like { columnName: value } from a table row
 * @param {HTMLTableRowElement} tr
 */
export function getColumnValueObjectFromTr(tr) {
  // if the element is not a row, we just return the error.
  if (!(tr instanceof HTMLTableRowElement)) {return {ok: false, error: { message: 'tr must be an HTMLTableRowElement'}};}
  // get the tablecells of the row
  const tds = tr.querySelectorAll('td');
  // if there are no cells in the row, then return.
  if (tds.length === 0) {return {ok: false, error: { message: 'The row has no data cells'}};};

  // create the object that will get the key-values as column-cellValue 
  const columnValueObject = {};

  for (const td of tds) {
    // check if the datacell is a table cell element.
    if (!(td instanceof HTMLTableCellElement)) {return {ok: false, error: { message: 'td must be an HTMLTableCellElement' }};}

    // get the column and the value from the datacell.
    const col = td.dataset.col;
    const value = td.textContent?.trim();

    if (!col) {return {ok: false,error: { message: 'Each td must have a data-col attribute' }};}
    // set the column + value.
    columnValueObject[col] = value;
  }
  // return the key value object with the column and the rows.
  return { ok: true, data: columnValueObject };
}



/**
 * Filters an operation buffer by operation type.
 * @param {object[]} operationBuffer - Array of operation objects
 * @param {string[] | Set<StandardStringParam>} types - Operation type to match
 * @param {string} by - Object field to filter by
 */
export function filterOperationBuffer(operationBuffer, types, by = 'kind') {

  // check operationBuffer
  if (!Array.isArray(operationBuffer)) {
    return { ok: false, error: { message: "Error in [filterOperationBuffer]: operationBuffer must be an array." } };
  }
  // check operation buffer 
  if (operationBuffer.length === 0) return { ok: true, data: [] }

  // check types
  const isString = typeof types === 'string';
  const isArray = Array.isArray(types);
  const isSet = types instanceof Set;  

  if (!isArray && !isString && !isSet) {
    return { ok: false, error: { message: "Error in [filterOperationBuffer]: types must be a non-empty array, a string, or a Set." } };
  }

  // if a string, convert it to an array
  if (isString) {
    types = new Set([types.trim()]);
  } else if (isArray) {
    types = new Set(types.map(t => t.trim()));
  } else {
    types = new Set([...types].map(t => String(t).trim()));
  }

  // check by
  if (typeof by !== 'string') {
    return { ok: false, error: { message: "Error in [filterOperationBuffer]: by must be a non-empty string." } };
  }
  // trim for safety
  by = by.trim();
  // check the length
  if (by.length === 0) return {
    ok: false,
    error: {
      message: `Error in [filterOperationBuffer]: by must be a non-empty string.`
    }
  }; 

  // filter the buffer
  const filteredBuffer = operationBuffer.filter(op => op && typeof op === 'object' && types.has(op[by]));

  // return the data
  return { ok: true, data: filteredBuffer };
}


/**
 * Checks whether a column name follows the calculated yearly-total naming
 * convention used by the budget management table.
 *
 * The budget summary should not total identity or descriptive columns. By
 * default, it only accepts generated yearly numeric columns produced by
 * buildMainBudgetManagementTable.
 *
 * Examples:
 * - Qty 2026
 * - Amount 2026
 * - LTA 2026
 * - PRICE ERROR 2026
 *
 * @param {*} value table column name.
 * @returns {Boolean} true when the column can be included in summary totals.
 */
function isSummaryTotalColumn(value){
    if (!typeUtilities.isString(value)) return false;

    const columnName = value.trim();
    if (columnName.length === 0) return false;

    return /^(?:Qty|Amount|[A-Z][A-Z0-9]*(?:\s+[A-Z0-9]+)*)\s+(?:19|20)\d{2}$/.test(columnName);
}


/**
 * Checks whether a column name is valid for the summary totals.
 *
 * If a pattern is provided, that pattern becomes the caller-defined rule. If the
 * pattern is absent or invalid, the function falls back to the budget-management
 * yearly-total convention implemented by isSummaryTotalColumn.
 *
 * @param {String} value table column name.
 * @param {RegExp|String|null} pattern optional regex override.
 * @returns {Boolean} true when the column can be included in summary totals.
 */
export function matchesPattern(value, pattern = null){
    // guard the pattern 
    if (!typeUtilities.isString(value)) return false;

    // pattern has to be either a RegExp or a non-empty string to be considered valid to convert to a regex.
    if (pattern instanceof RegExp) {
        pattern.lastIndex = 0;
        return pattern.test(value);
    }

    // if it is a string, we convert it in to a regex.
    if (typeUtilities.isString(pattern) && pattern.trim().length > 0) {
        try {
            const regex = new RegExp(pattern.trim());
            return regex.test(value);
        } catch (_) {
            return isSummaryTotalColumn(value);
        }
    }

    // return the boolean as true/false.
    return isSummaryTotalColumn(value);
}
