// script for type utilities. 

const VALID_EXTENSIONS = new Set(["csv", "xlsx", "excel"]);
const VALID_SOURCES = new Set(["database", "file"]);

const VALID_HEADER_TYPES = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const VALID_DATA_TYPES = new Set(["string", "numeric", "datetime", "boolean", "array", "object", "function"]);

function unwrapSyncResult(res){
    if (!res || typeof res !== "object") {
        throw new Error(`Invalid result in [type_utilities:unwrapSyncResult]: Expected an object {ok, data, error}.`);
    }

    if (!("ok" in res)) {
        throw new Error(`Invalid result in [type_utilities:unwrapSyncResult]: Missing "ok" property.`);
    }

    if (!res.ok) {
        throw new Error(res.error?.message || "Unknown error");
    }

    return ("data" in res) ? res.data : undefined;
}

// Known render/grid options that may be provided as top-level defaults.
const GLOBAL_ELEMENT_SPECIFIC_OPTIONS = new Set([
    "editable",
    "headerSort",
    "resizable",
    "hozAlign",
    "editor",
    "minPx",
    "maxPx",
    "characterPixelRatio",
    "headerMinWidthCap",
    "proportionalStretch",
    "columns",
    "columnLinks",
    "header",
    "columnSelector",
    "search",
    "instantCommit",
    "showLoadDialogs",
    "showChangeDialogs",
    "strictBehavior",
    "timeout",
    "calledFromLoader",
    "selectable",
    "selectableRows",
    "selectableRowsRangeMode",
    "selectableRowsRollingSelection",
    "selectableRowsPersistence",
    "selectableRowsCheck",
    "layout",
    "layoutColumnsOnNewData",
    "height",
    "index",
    "editTriggerEvent",
    "columnDefaults",
    "movableColumns",
    "responsiveLayout",
    "pagination",
    "paginationSize",
    "reactiveData",
    "placeholder",
    "dataTree",
    "groupBy",
    "groupHeader",
    "rowHeight",
    "rowHeader",
    "maxHeight",
    "minHeight",
    "clipboard",
    "clipboardCopyStyled",
    "clipboardCopyRowRange",
    "downloadConfig",
    // App lifecycle hook configuration. This is recognized as a table-specific
    // option, but renderGridToContainer strips it before constructing Tabulator.
    "hooks",
]);

// global regex for the test of the MySQL date string.
const MySQL_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Function to convert date generated from Date(stringDate) to the proper MySQL date, 
 * otherwise we get GMT... and bunch more stuff.   
 * @param {Date} date date created from the string. 
 * @returns date in the proper format.
 */
export function toMySQLDatetime(date) {
    // check for the type of the date.
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
        throw new Error("Invalid Date");
    }
    // return "YYYY-MM-DD HH:mm:ss" format.f  
    return date.toISOString().slice(0, 19).replace("T", " ");
}


/**
 * Try to map a value to the first valid type from a list of allowed types.
 *
 * @param {any} value input value.
 * @param {Array | Set} types list of candidate types.
 * @returns {{ok: true, data: any} | {ok: false, error: {message: string}}} standard sync response with data.
 */
export function mapValueByAllowedTypes(value, types){
    // helper for consistent failures
    const fail = (msg) => ({ok: false, error: {message: `Error in [mapValueByAllowedTypes]: ${msg ?? 'Unknown error.'}`}});

    if (!Array.isArray(types) && !(types instanceof Set)) {
        return fail("types must be an array or a set.");
    }

    const sourceTypes = types instanceof Set ? Array.from(types) : types;
    const validTypes = sourceTypes
        .filter(isNonEmptyString)
        .map((x) => x.trim().toLowerCase())
        .filter((t) => VALID_DATA_TYPES.has(t));

    if (validTypes.length === 0) {
        return fail("no valid candidate types were provided.");
    }

    for (const type of validTypes){
        try {
            const mappedValue = unwrapSyncResult(mapValueToType(value, type));
            return {ok: true, data: mappedValue};
        } catch (_) {
            // keep trying the next candidate type
        }
    }

    return fail(`value does not match any candidate type. Candidates: ${validTypes.join(", ")}.`);
};


/**
 * Function to map a value as a function of the type.
 * Possible types: string, numeric and datetime.
 * @param {*} value value that enters to be casted.
 * @param {string} type one of the possible types. 
 * @returns {string, Date, Number} depends on the casting that we apply.
 */
export function mapValueToType(value, type) {
    
    // check for the types of the value and type variable.
    if (value === null) return { ok: true, data: null };
    if (value === undefined) return { ok: false, error: { message: "Error in [mapValueToType]: Value is undefined" } };

    // Treat empty string as NULL (recommended for form inputs)
    // if (value === "") return { ok: true, data: null };

    type = typeof type === "string" ? type.trim().toLowerCase() : type;

    try {
        switch (type) {
            case "string":
                return { ok: true, data: String(value) };

            case "numeric": {
                const n = typeof value === "number" ? value : Number(value);
                if (!Number.isFinite(n)) {
                    return { ok: false, error: { message: `Error in [mapValueToType]: Invalid numeric value: ${value}` } };
                }
                return { ok: true, data: n };
            }

            case "datetime": {
                const d = value instanceof Date ? value : new Date(value);
                if (Number.isNaN(d.getTime())) {
                    return { ok: false, error: { message: `Error in [mapValueToType]: Invalid datetime value: ${value}` } };
                }
                return { ok: true, data: toMySQLDatetime(d) };
            }

            case "null": {
                return {ok: true, data: null};
            }

            case "undefined": {
                return {ok: true, data: undefined};
            }

            default:
            return { ok: true, data: value };
            }

    } catch (err) {
        return {
            ok: false,
            error: { message: `Error caught in [mapValueToType]: ${err?.message ?? "Unknown error"}` }
        };
    }
};


/**
 * Validate a single argument against a spec.
 *
 * 
 * @param {any} value value of any type.
 * @param {Object} spec object with the specifications that the variable 'value' should satisfy.
 * Example of spec: 
 * 1. For simple datatypes      { name: 'sourceTableTopId', type: 'string', nonEmpty: true }            --> just check type and emptiness.
 * 2. For objects               { name: 'tablesStates', type: 'object', requiredKeys: ['op'] }          --> just check type and presence of specific fields.
 * 3. For id of DOM             { name: 'modTableId', type: 'idDom'}                                    --> check if string and its presence on the DOM.
 * @param {number} index if value and spec come from an array iteration, get the index of the array it's being iterated.
 * @param {string} context optional context to get a more specific error in case the function returns an error.
 * @returns {{ok:true} | {ok:false, error:{message:string}}}
 */
export function typeIsOk(value, spec, index = 0, context = '') {
    // check the spec object
    if (spec == null || typeof spec !== 'object' || Array.isArray(spec)) {
        return {
            ok: false,
            error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: spec at index ${index} must be a plain object.` }
        };
    }

    // get the name from the spec object, if there is not a defined spec.name, just return arg${index} of the iteration.
    const name = typeof spec.name === 'string' && spec.name.trim() ? spec.name.trim() : `arg${index}`;
    
    // get the type from the spec.
    const type = spec.type;

    // check if a valid type was inserted. (types should be defined as strings)
    if (typeof type !== 'string' || type.trim().length === 0) {
        return {
            ok: false,
            error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" is missing a valid "type".` }
        };
    }

    // check the value, it can be empty, but it can't be null, this is compulsory.[]
    if (value == null) {
        return {
            ok: false,
            error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" is null/undefined but required.` }
        };
    }; 


    // switch over the possible datatypes.
    switch (type) {
        // if string, check type and emptines based on the spec condition.
        case 'string': {
            // check string type.
            if (typeof value !== 'string') {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a string.` } };
            };
            if (spec.nonEmpty && value.trim().length === 0) {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a non-empty string.` } };
            };
            break;
        }

        // if number, check the type and if it is finite.
        case 'number': {
            // check number type.
            if (typeof value !== 'number' || Number.isNaN(value) || !Number.isFinite(value)) {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a valid number.` } };
            };
            break;
        }

        // if boolean, just check the type.
        case 'boolean': {
            // check boolean type.
            if (typeof value !== 'boolean') {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a boolean.` } };
            };
            break;
        }

        // if array, just check the type.
        case 'array': {
            // check array type.
            if (!Array.isArray(value)) {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be an array.` } };
            }; 
            break;
        }

        // if an object, check the type and the compulsory fields described in requiredKeys.
        case 'object': {
            // check object type 
            if (typeof value !== 'object' || Array.isArray(value)) {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a plain object.` } };
            };
            // check the required keys
            if (Array.isArray(spec.requiredKeys)) {
                for (const k of spec.requiredKeys) {
                    if (!(k in value)) {
                        return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must contain key "${k}".` } };
                    }
                };
            };
            break;
        }
        // if function, just check the type.
        case 'function': {
            // check function type
            if (typeof value !== 'function') {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a function.` } };
            }
            break;
        }
        // idDom is the identifyer of 'ID' of an HTML DOM object.  
        // value is the id of any HTMLElement of the domain, this is the main idea.
        case 'idDOM': {
            // check if value is a string
            if (typeof value !== 'string') return {ok: false, error: {message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a string.`}};
            // check that it is not an empty-string.
            if (value.trim().length === 0) return {ok: false, error: {message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be a non-empty string.`}}; 

            // get the DOM element from the value (id of the DOM)
            const element = document.getElementById(value);
            // check the element in the DOM.
            if (!element || !(element instanceof HTMLElement)) {
                return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: "${name}" must be the id of an HTMLElement of the DOM.` } };
            }
            break;
        }
        // type not recognized, just return error.
        default: 
            return { ok: false, error: { message: `Error in [typeIsOk]${context ? ` (${context})` : ''}: Unknown type "${type}" for "${name}".` } };
        }

    // return ok as true 
    return { ok: true };
}


/**
 * Check the types/constraints of an array of values using an array of specs.
 *
 * spec example:
 * { name: 'sourceTableTopId', type: 'string', nonEmpty: true }
 * { name: 'tablesStates', type: 'object', requiredKeys: ['op'] }
 *
 * @param {any[]} valueArray array with all the argument values.
 * @param {Object[]} specArray array with the corresponding types that we should assign to the variables.
 * @param {string} context Optional context for better error messages.
 * @returns {{ok: true} | {ok:false, error:{message:string}}}
 */
export function checkTypesArray(valueArray, specArray, context = '') {
    // check value array
    if (!Array.isArray(valueArray)) {
        return { ok: false, error: { message: `Error in [checkTypesArray]${context ? ` (${context})` : ''}: valueArray must be an array.` } };
    }; 

    // check specifications array
    if (!Array.isArray(specArray)) {
        return { ok: false, error: { message: `Error in [checkTypesArray]${context ? ` (${context})` : ''}: specArray must be an array.` } };
    };

    // check array lengths, they should be equal
    if (valueArray.length !== specArray.length) {
        return {
            ok: false,
            error: {
            message: `Error in [checkTypesArray]${context ? ` (${context})` : ''}: valueArray length (${valueArray.length}) must match specArray length (${specArray.length}).`
        }};
    };

    // iterate over the arrays.
    for (let i = 0; i < valueArray.length; i++) {
        const arg = valueArray[i];
        const argSpec = specArray[i]; 
        
        // use this to be consistent with the metodology of the error handling process and structures.
        try{
            unwrapSyncResult(typeIsOk(arg, argSpec, i, context));
        }catch(err){
            return {ok: false, error: {message: `Error catched in [checkTypesArray]: ${err.message? err.message : 'Unknown error'}`}};
        }
    }

    // return result good
    return { ok: true };
}


/**
 * Function to `normalize` the extension of a file
 * Function trims the string, replaces the '.' for '' and puts the string to lowercase
 * @param {String} extension extension 
 * @returns extension normalized
 */
export function normalizeExtension(extension){
    if (typeof extension !== "string") return "";
    return extension.trim().toLowerCase().replace(/^\./, ""); // ".csv" -> "csv", ".xlsx" -> 'xlsx', ".excel" -> 'excel'
}; 


/**
 * Function to normalize normal text
 * Function trims the string and puts it to lowercase
 * @param {String} text normalization 
 * @returns normalized text
 */
export function normalizeText(text){
    return typeof text === "string" ? text.trim().toLowerCase() : "";
}; 


/**
 * Fuction to validate that a value is a non-empty string.
 * @param {any} value Value to validate as a non-empty string.
 * @param {String} fieldName Name of the field for error messages.
 * @returns {String} Trimmed non-empty string.
 */
export function requireNonEmptyString(value, fieldName = "value") {
    if (!isNonEmptyString(value)) {
        throw new Error(`${fieldName} must be a non-empty string.`);
    }
    return value.trim();
};


/**
 * Function to check if the extensions are valid
 * @param {String} extension extension (csv, excel, xlsx, ...)
 */
export function isValidExtension(extension) {
    // normalize the extension 
    const ext = normalizeExtension(extension);

    // validate with the global extension set
    return VALID_EXTENSIONS.has(ext);
}; 


/**
 * Function to check if the source of the data is valid
 * @param {String} source source (database, file)
 */
export function isValidSource(source){
    // sanity check for the extension
    const s = normalizeText(source);

    // validate with the global type set
    return VALID_SOURCES.has(s);
}

/**
 * Helper function to check if it is an object or not
 * @param {any} x variable to check
 * 
 * @returns {boolean} true if it is an object, false otherwise.
 */
export const isObject = (x) => x !== null && typeof x === "object" && !Array.isArray(x);

/**
 * Check whether a value contains file bytes returned by Node or Electron IPC.
 * Accepts Node.js Buffers, Uint8Arrays, and ArrayBuffers.
 *
 * @param {any} value value to check.
 * @returns {boolean} true when value is a supported binary file buffer.
 */
export function isFileBuffer(value){
    if (typeof Buffer !== "undefined" && typeof Buffer.isBuffer === "function" && Buffer.isBuffer(value)) {
        return true;
    }

    return value instanceof Uint8Array || value instanceof ArrayBuffer;
}


/**
 * Function to check if an the variable is an empty object
 * @param {any} x variable to check
 * 
 * @returns {boolean} true if it is an empty object, false otherwise.
 */
export const isEmptyObject = (x) => {
    if (!isObject(x)) return false; 
    if (Object.keys(x).length === 0) return true;
    return false;
}

/**
 * 
 * Options parameter will now bring the configuration in the following way: 
 * 
 * elementId can correspond to a table, button, or any other element that is keyed in the options object.
 * 
 * 1. General parameters as key-value
 * 2. Element specific parameters wrapped in an object with the elementId as key.
 * 
 * Function resolves options for a specific element supporting:
 * 
 * 1) legacy flat options object,
 * 2) mixed global + element-specific object,
 * 3) strict elementId -> options map.
 *
 * @param {object} options options input from callers.
 * @param {string} elementId element id we are rendering.
 * 
 * @returns {object} resolved options for this element.
 */
export function resolveElementSpecificOptions(options, elementId) {
    // if there is no object, just return an empty object, we can't do anything with it.
    if (!isObject(options)) return {};

    // get element scoped options if they exist, if not, it will be null.
    const elementScoped = isObject(options?.[elementId]) ? options[elementId] : null;

    // get the global options, only the known ones.
    const globalDefaults = {};
    // filter the global options.
    for (const key of GLOBAL_ELEMENT_SPECIFIC_OPTIONS) {
        if (Object.prototype.hasOwnProperty.call(options, key)) {
            globalDefaults[key] = options[key];
        }
    }

    if (elementScoped) {
        // element scoped parameters now actually higher priority than global defaults.
        return { ...globalDefaults, ...elementScoped };
    }

    // Inspect all top-level keys to infer whether this is a flat config or a elementId->config map.
    const optionKeys = Object.keys(options);
    // Any known global key means this is not a strict map-only payload.
    const hasKnownGlobal = Object.keys(globalDefaults).length > 0;
    // Unknown object-valued keys likely represent element entries, e.g. { elementA: {...}, elementB: {...} }.
    const unknownObjectKeys = optionKeys.filter(
        (key) => !GLOBAL_ELEMENT_SPECIFIC_OPTIONS.has(key) && isObject(options[key])
    );
    // Unknown primitive keys indicate mixed/legacy shapes, not a pure element map.
    const hasUnknownNonObject = optionKeys.some(
        (key) => !GLOBAL_ELEMENT_SPECIFIC_OPTIONS.has(key) && !isObject(options[key])
    );

    // Mixed shape with known globals + element maps: if this element has no scoped entry,
    // return only globals to avoid leaking unrelated element-specific objects.
    if (hasKnownGlobal && unknownObjectKeys.length > 0) {
        return globalDefaults;
    }

    // If it looks like a strict map and this element has no entry, do not forward unrelated map keys.
    const looksLikeMapOnlyConfig =
        !hasKnownGlobal &&
        unknownObjectKeys.length > 0 &&
        !hasUnknownNonObject;

    // if it looks like a map-only config but there is no entry for this element, return an empty object to avoid forwarding unrelated map keys.
    if (looksLikeMapOnlyConfig) return {};

    // Legacy behavior fallback: treat top-level object as direct element options.
    return options;
}


/**
 * Help to get if the variable is a function or not.
 * @param {} x variable to check.
 * @returns {boolean} true if it is a function, false otherwise.
 */
export const isFunction = (x) => typeof x === "function";


/**
 * Function to check is the variable is a map.
 * 
 * @param {} x input to the function (can be wathever) 
 * @returns {boolean} true/false, wether it is a map or not.
 */
export const isMap = (x) => x instanceof Map;


/**
 * Checks whether a value is an instance of the Microsoft Graph Client class.
 * The constructor is injected so this browser-shared utilities module does not
 * import the Node-side Microsoft Graph SDK.
 * @param {*} value Value to validate.
 * @param {Function} ClientConstructor Microsoft Graph Client constructor.
 * @returns {boolean} True only when value is an instance of ClientConstructor.
 */
export function isMicrosoftGraphClient(value, ClientConstructor) {
    if (typeof ClientConstructor !== "function") return false;

    try {
        return value instanceof ClientConstructor;
    } catch {
        return false;
    }
}


/**
 * Function to check is the object is a valid grid element.
 * Don't rely just on instanceof.
 * @param { } g input to the function. 
 * @returns {boolean} true if it is a valid grid element, false otherwise.
 */
export function isTabulatorGrid(g) {
  return g && typeof g.setData==="function" && typeof g.destroy==="function" &&
         g.element instanceof HTMLElement;
};


/**
 * 
 * Helper function to check if a variable is an Echart graph intance.
 * 
 * @param {} g input to the function (can be whatever).
 * @return {boolean} true if it is a echart graph, false if it is not.
 * */
export function isEchartGraph(g) {
    return g && typeof g.setOption === "function" && typeof g.dispose === "function" && typeof g.getDom === "function";
}


/**
 * Function to check if a value is numeric (number type, not NaN, and finite).
 * @param {*} value input to the function.
 * @returns {boolean} true if the value is a valid number, false otherwise.
 */
export function isNumeric(value) {
    return typeof value === 'number' && !Number.isNaN(value) && Number.isFinite(value);
}


/**
 * Check if a value is a finite number or a non-empty string convertible to one.
 * @param {*} value input to the function.
 * @returns {boolean} true if value can be safely treated as numeric.
 */
export function isNumericLike(value) {
    return isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));
}


/**
 * Normalize a number or numeric string into a positive integer.
 *
 * @param {any} value value to normalize.
 * @param {String} [fieldName="value"] label used in validation errors.
 * @returns {Number} normalized positive integer.
 * @throws {Error} Throws when value is not numeric, not an integer, or not positive.
 */
export function normalizePositiveInteger(value, fieldName = "value") {
    const label = isNonEmptyString(fieldName) ? fieldName.trim() : "value";

    if (!isNumericLike(value)) throw new Error(`${label} must be a numeric value or a string convertible to a number.`);

    const numericValue = Number(value);
    if (!Number.isInteger(numericValue) || numericValue <= 0) throw new Error(`${label} must be a positive integer.`);

    return numericValue;
}


/**
 * Function to check if a value is an integer (number type, finite, and with no decimal part).
 * @param {*} value input to the function.
 * @returns {boolean} true if the value is an integer, false otherwise.
 */
export function isInteger(value) {
    return Number.isInteger(value);
}


/**
 * Function to check if a value is a boolean.
 * @param {*} value input to the function.
 * @returns {boolean} true if the value is a boolean, false otherwise.
 */
export function isBoolean(value){
    return typeof value === 'boolean';
}


/**
 * Function to check if a variable is an arquero table.
 * @param {*}  
 * @returns {boolean} true if it is an arquero table, false otherwise.
 */
export function isArqueroTable(x){
    return (x && isObject(x) && typeof x.columnNames === "function" && typeof x.numRows === "function");
};


/**
 * Function to check if a variable is an arquero table and it is not empty.
 * @param {*} x variable to check.
 * @returns {boolean} true if it is a non-empty arquero table, false otherwise.
 */
export function isNonEmptyArqueroTable(x){
    if (isArqueroTable(x)) {
        return x.numRows() > 0;
    }
    return false;
}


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
 * Function to check if a value is a valid date.
 * @param {*} value 
 * @returns {boolean} true if it is a valid date, false otherwise.
 */
export function isDate(value){
    return isObject(value) && typeof value.toISOString === "function" && !Number.isNaN(value.getTime());
};


function callLocationValidator(methodName, ...args) {
    const validationProvider = globalThis.locationValidation ?? globalThis.api;
    const validator = validationProvider?.[methodName];

    if (typeof validator !== "function") return false;

    try {
        return validator(...args) === true;
    } catch (_) {
        return false;
    }
}


/**
 * Helper function to check if a country code is valid.
 * The check accepts surrounding whitespace and is case-insensitive, but only
 * ISO 3166-1 alpha-2 codes are valid.
 * @param {string} countryCode ISO 3166-1 alpha-2 country code to validate (for example, ES or US).
 * @returns {boolean} true if the country code is valid, false otherwise.
 */
export function isValidCountryCode(countryCode) {
    if (typeof countryCode !== "string") return false;

    const normalizedCountryCode = countryCode.trim().toUpperCase();
    if (!/^[A-Z]{2}$/.test(normalizedCountryCode)) return false;

    return callLocationValidator("isValidCountryCode", normalizedCountryCode);
}


/**
 * Helper function to check if an English or Spanish country name is valid.
 * @param {string} countryName name of the country to validate.
 * @returns {boolean} true if the country name is valid, false otherwise.
 */
export function isValidCountryName(countryName){
    if (typeof countryName !== "string") return false;

    const normalizedCountryName = countryName.trim();
    if (normalizedCountryName.length === 0) return false;

    return callLocationValidator("isValidCountryName", normalizedCountryName);
};


/**
 * Resolve an English or Spanish country name to its ISO 3166-1 alpha-2 code.
 * @param {string} countryName name of the country to resolve.
 * @returns {string|null} uppercase alpha-2 country code, or null when the name is invalid.
 */
export function getCountryCodeFromName(countryName) {
    if (typeof countryName !== "string") return null;

    const normalizedCountryName = countryName.trim();
    if (normalizedCountryName.length === 0) return null;

    const validationProvider = globalThis.locationValidation ?? globalThis.api;
    const resolver = validationProvider?.getCountryCodeFromName;
    if (typeof resolver !== "function") return null;

    try {
        const countryCode = resolver(normalizedCountryName);
        if (typeof countryCode !== "string") return null;

        const normalizedCountryCode = countryCode.trim().toUpperCase();
        return /^[A-Z]{2}$/.test(normalizedCountryCode) ? normalizedCountryCode : null;
    } catch (_) {
        return null;
    }
}


/**
 * Helper function to check if a city is valid for a given country code.
 * @param {string} cityName name of the city to validate.
 * @param {string} countryCode ISO 3166-1 alpha-2 country code to validate the city against.
 * @returns {boolean} true if the city is valid for the given country code, false otherwise.
 */
export function isValidCity(cityName, countryCode) {
    if (typeof cityName !== "string" || typeof countryCode !== "string") return false;

    const normalizedCityName = cityName.trim();
    const normalizedCountryCode = countryCode.trim().toUpperCase();

    if (normalizedCityName.length === 0 || !/^[A-Z]{2}$/.test(normalizedCountryCode)) {
        return false;
    }

    return callLocationValidator("isValidCity", normalizedCityName, normalizedCountryCode);
}


/**
 * Helper function to convert the element to an Array.
 * 
 * @param {*} x element that we want to convert to an array.
 * @returns {Array} return the array.
 */
export function toArray(x) {
    if (Array.isArray(x)) return x;
    if (x == null) return [];
    if (x instanceof Set) return Array.from(x);
    if (typeof x?.[Symbol.iterator] === "function") return Array.from(x);
    return []; // or throw
};


/**
 * Function to check if the elements of ctx object correspond with the type specifications in ctxSpec.
 * Function used to validate arguments.
 * 
 * @param {object} ctx object that contains the arguments for the callbacks.
 * @param {object} ctxSpec type that the elements should be of.
 * @param {string} label identificative variable for error location in the software.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response, no data in the ok:true
 */
export const checkCtxSpec = (ctx, ctxSpec, label) => {
    // helper for the fails
    const fail = (msg) => {return {ok: false, error: {message: `Error in [checkCtxSpec]: ${msg?? 'Error in checkCtxtSpec'}`}}};  
    
    if (!Array.isArray(ctxSpec)) return fail(`[${label}] ctxSpec must be an array`);
    if (!isObject(ctx) || Array.isArray(ctx)) return fail(`ctx must be a plain object`);

    for (const s of ctxSpec) {
        const {
            name,
            type,
            nonEmpty = false,
            requiredKeys,
            optional = false,
        } = s ?? {};

        if (!name || typeof name !== "string") {
            return fail(`[${label}] invalid ctxSpec entry: missing "name"`);
        }; 
        
        // check if ctx actually has the argument we are searching for.
        const has = Object.prototype.hasOwnProperty.call(ctx, name);
        const val = ctx[name];

        // check for the value and if it has the key
        if (!has || val === undefined || val === null) {
        if (optional) continue;
            return fail(`[${label}] missing required ctx.${name}`);
        }; 

        // type variable check
        if (!type || typeof type !== "string" || type.length === 0) return fail(`[${label}] ctxSpec for "${name}": "type" must be a non-empty string`); 
        
        // check if the type is okay an corresponds with the value;
        try{
            unwrapSyncResult(typeIsOk(val, s));
        }catch(err){
            return {
                ok: false,
                error: {
                    message: `[${label}] ctx.${name}: ${err?.message ?? "Type check failed"}`}
            }; 
        };
    };

    return { ok: true }

};


/**
 * Value normalization helper.
 * Used for tabulator cell value normalization.
 * 
 * @param {*} v input value 
 * @returns {*} normalized value
 */
export const normalizeValue = (v) => {
  if (v == null) return "";                 // null / undefined
  if (typeof v === "string") return v.trim();
  return v;                                 // numbers, booleans, objects, dates, etc.
};

/**
 * Function to check if it is an empty string or not.
 * @param {any} x input to the function
 * @returns {boolean} true if it is a non-empty string, false otherwise
 */
export const isNonEmptyString = (x) => typeof x === "string" && x.trim().length > 0;

/**
 * Simple helper function to check if a value is a string.
 * @param {any} x value to check the type of.
 * @returns {boolean} true if x is a string, false otherwise.
 */
export const isString = (x) => typeof x === "string";

/**
 * Simple helper function to check if the query params has the standard formats we are using.
 *  
 * @param {object} x query params that will be used for the database reading. 
 * @returns {boolean} true if the query params are valid, false otherwise.
 */
export const isValidQueryParams = (x) => {
    if (!isObject(x)) return false;
    const { sql, params } = x;
    if (!isString(sql) || sql.trim().length === 0) return false;
    if (!Array.isArray(params)) return false;

    const sqlPlaceholderCount = (sql.match(/\?/g) || []).length;
    if (sqlPlaceholderCount !== params.length) return false;

    return true;
}


/**
 * Function to check if a value is a valid header type.
 * @param {string} x value to check the type of.
 * @returns {boolean} true if x is a valid header type, false otherwise.
 */
export const isValidHeaderType = (x) => {
    return typeof x === "string" && VALID_HEADER_TYPES.has(x.trim().toLowerCase());
};


/**
 * Arrow function to normalize input and make it accent insensitive and case insensitive.
 * @param {*} s enter parameter, get's converted to a string and a transformation is applied. 
 * @returns Normalized string.
 */
export const normCaseInsensitive = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();


/**
 * Arrow function to normalize input and make it accent insensitive.
 * @param {*} s enter parameter, get's converted to ea strings and a tranformation is applied.
 * @returns Normalized string.
 */
export const normCaseSensitive = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '');


/**
 * Compares two values using strict equality first, then trimmed string equality.
 *
 * This is useful when values come from different sources with different runtime
 * types, for example DOM input values as strings and table values as numbers.
 * `null` and `undefined` do not match anything, including each other.
 *
 * @param {any} left first value to compare.
 * @param {any} right second value to compare.
 * @returns {boolean} true when the values should be treated as equivalent.
 */
export function valuesMatch(left, right) {
    if (left == null || right == null) return false;
    if (left === right) return true;
    return String(left).trim() === String(right).trim();
}


/**
 * Helper function to format the value of a summary total column based on its type. 
 * Make the numbers more readable by adding the thousands separator and fixing the number of decimals.
 * 
 * @param {*} value The value to be formatted.
 * @param {String} columnName The name of the column.
 * @returns {String} The formatted value.
 */
export function formatSummaryTotalValue(value, columnName){
    if (value == null || value === "") return "";

    const numericValue = Number(value);
    if (!Number.isFinite(numericValue)) return String(value);

    const isQtyColumn = /^Qty\s+\d{4}$/.test(String(columnName).trim());
    return new Intl.NumberFormat("es-ES", {
        minimumFractionDigits: 0,
        maximumFractionDigits: isQtyColumn ? 0 : 2
    }).format(numericValue);
}


/**
 * The function pad2 formats a value so it is at least 2 characters long, adding a leading zero when needed.
 * 
 * @param {any} value value that we get as an input.
 * 
 * @returns {String} padded value as a string, otherwise it will just return a error.
 */
export function pad2(value) {
    return String(value).padStart(2, "0");
};


/**
 * Function to normalize date values
 * 
 * @param {Date} date date value that we want to normalize. It should be a Date object.
 * @returns {String} date in "YYYY-MM-DD" format, which is the standard MySQL date format.
 * 
 */
export function normalizeDateToMySQLString(date) {
    // convert to "YYYY-MM-DD" format, which is the standard MySQL date format.
    return date.toISOString().split('T')[0].trim();
}; 


/**
 * Function to normalize either a Date object or a date string to the MySQL date format.
 * Database reads commonly return date columns as strings, while UI inputs may arrive as Date objects.
 * @param {String | Date} value date value to normalize.
 * @param {String} label label used for error messages.
 * @returns {String} date in YYYY-MM-DD format.
 */
export function normalizeAnyDateToMySQLString(value, label = "date") {
    if (!isNonEmptyString(value) && !isDate(value)) throw new Error(`${label} should be a non-empty string or a Date object.`);

    // Convert strings to Date objects before using the shared normalizer.
    const date = isDate(value) ? value : new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error(`${label} must be a valid date.`);

    return normalizeDateToMySQLString(date);
}


/**
 * Function to check if a string is a valid MySQL date string in "YYYY-MM-DD" format.
 * @param {String} s 
 * @returns {boolean} true if s is a valid MySQL date string, false otherwise.
 */
export function isValidMySQLDateString(s) {
    if (!isString(s)) return false;
    return MySQL_DATE_REGEX.test(s.trim());
}; 


/**
 * Function to parse a value as numeric, if the value is not numeric or convertible, we just return an error.
 * 
 * @param {any} value value that we get. 
 * @returns {Number | Error} numeric value, if it is convertible, otherwise it will throw an error.
 */
export function parseToNumeric(value) {
    // if the value is already a number, we just return it.
    if (isNumeric(value)) return value;
    if (value === null || value === undefined || value === "") return 0;

    const raw = String(value).trim();
    const normalized = raw.includes(",") && !raw.includes(".") ? raw.replace(",", ".") : raw;
    const numberValue = Number(normalized);

    if (!Number.isFinite(numberValue)) {
        throw new Error(`Error in [parseToNumeric]: value must be numeric or convertible to numeric. Received: ${value}`);
    }

    return numberValue;
}

/**
 * Round a number to it's 6th decimal.
 * Function generally useful for the normalization of numeric values (prices).
 * 
 * @param {Number} value number that we want to round.    
 * @returns {Number} rounded number.
 */
export function round6(value) {
    return Math.round((value + Number.EPSILON) * 1000000) / 1000000;
}

/**
 * Helper to trim the string.
 * 
 * @param {any} value value that we want to trim.
 * @returns {string} trimmed string.
 */
export function trimString(value) {
    return String(value ?? "").trim();
}
