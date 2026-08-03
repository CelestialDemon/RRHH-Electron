/**
 * Module with the binders for the formulary elements. 
 * 
 * Formulary elements are:
 * 
 * 1. Input fields for table-field insertion.
 * 2. Icon inside the triangle fields.
 * 3. Dropdowns for the triangle fields.
 * 4. Cancel button callback.
 * 5. Insert button callback.
 * 
 */

import { unwrap, unwrapSync } from "../utils.js";
import { isObject, isString, isNonEmptyString } from "../utilities/type_utilities.js";
import { toggleClassToElement, toggleLogClassToElement } from "../utilities/render_utilities.js";
import { bindInputWriting } from "./input_binders.js";
import { onClickDropdownMenuInputField, onClickCancelButtonFormulary, onClickInsertButtonFormulary } from "../callbacks/actions/formulary_callbacks.js";


/**
 * Function to bind the behaviors to the input elements in the field menu.
 * Field inputs can have the following structures: 
 * 1. -| field-input (div)
 *     | -> field-input__label (label)
 *     | -> field-input__control (div)
 *     | --> field-input__input (input)
 *     | --> svg (svg)
 *     | -> dropdown dropdown--selected dropdown--field-input (div)
 *     | --> selector (div)
 *     | --> selector (div)
 *     | --> ...
 * 
 * 2. -| field-input (div)
 *     | -> field-input__label (label)
 *     | -> field-input__control (div)
 *     | --> field-input__input (input)
 * 
 * En el primer caso (1), habria que hacer lo siguiente: 
 * 1. callback para registrar las escrituras a mano del usuarion en el input.
 * 2. callback para toggle una class a un elemento
 * 3. callback para mostrar/ocultar el dropdown
 * 4. callback para seleccionar un item del dropdown y modificar el valor del input + log the input operation + toggle the dropdown to hide it.
 * 
 * En el segundo caso (2), solo habria que hacer lo siguiente:
 * 1. callback para registrar las escrituras a mano del usuarion en el input.
 * 
 * @param {string} containerId id of the container that has the field-input elements as children. This is used to query the field-input elements to bind the callbacks to them.
 * @param {object} tablesStates object that contains the states of the tables and the 'op' register buffer. This is used to log the operations of the input writing.
 * @param {object} cfg object that contains both the render and the dynamic configuration for the callback.
 * @param {Object} cfg.render object that contains the render configuration for the callback, including the selectors for the different elements to bind and the classes to toggle.
 * @param {object} cfg.dynamics object that contains the dynamic configuration for the callback.
 * 
 * example of cfg object: 
 * 
 * const formularyCfg = {
 * render: { 
 *   formulary: {classes: [], id: `insertRowForm${tableId}`},
 *   headerContainer: {classes: ["insertion-formulary__header"]},
 *   header: {classes: [], type: "h3", textContent: "Insert field values"},
 *   fieldGroupContainer : {classes: ["insertion-formulary__body"], id: ""},
 *   fieldInput : {classes: ["field-input"]},
 *   fieldInputControl : {classes: ["field-input__control"]},
 *   fieldInputInput : {classes: ["field-input__input"]},
 *   fieldInputLabel : {classes: ["field-input__label"]},
 *   fieldInputIcon : {classes: ["icon", "icon--triangle-right"]}, 
 *   fieldInputDropdown : {classes: ["dropdown",  "dropdown--selector", "dropdown--field", "hidden"]}, 
 *   fieldInputDropdownButton : {classes: ["cell-option"]},
 *   fieldInputDropdownSelectBox : {classes: ["selectbox"]}, 
 *   buttonContainer: {classes: ["insertion-formulary__tail"], id: `formulary-button-container-${tableId}`},
 *   insertButton: {classes: ["button", "button--insert"], id: `insertButton-${tableId}`, textContent: "Insert"},
 *   cancelButton: {classes: ["button", "button--reset"], id: `cancelButton-${tableId}`, textContent: "Cancel"}
 * },
 * 
 * dynamics: {
 *   fieldInputDropdown: {
 *     click: {
 *       toggleClasses : ["hidden"]
 *     },
 *     selector: 'div.dropdown--field'
 *   }, 
 *   
 *   fieldInputIcon: {
 *     click: {
 *       toggleClasses: ["icon--rotated"]
 *     }, 
 *     selector: 'input.field-input__icon'
 *   } 
 *  }
 * };
 *
 * 
 * @param {object} options optional parameters for the function, including 'timeout' for the input writing logging.
 * @param {Number} options.timeout time in milliseconds to wait after the user stops typing to register the input writing. Default is 250ms.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} response object with the result of the binding operation.
 */
export function bindInsertionFormularyElements(containerId, tablesStates, cfg = {}, options = {}){
    // helper to fail the return
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindInsertionFormularyElements]: ${msg?? "Unknown error."}`}});

    // check the containerId 
    if (!isString(containerId)) return fail("containerId must be a string.");
    // trim for safety
    containerId = containerId.trim();
    // check length
    if (containerId.length === 0) return fail("containerId must be a non-empty string.");

    // validate the tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // guard the classes object
    cfg = isObject(cfg) ? cfg : {};

    // guard the dynamics object
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    // guard the classes and check their types
    let{
        fieldInputIcon = {},
        fieldInputDropdown = {}    
    } = cfg.dynamics;

    // check the fieldInputIcon and fieldInputDropdown objects
    if (!isObject(fieldInputIcon)) return fail("fieldInputIcon must be an object.");
    if (!isObject(fieldInputDropdown)) return fail("fieldInputDropdown must be an object.");

    // normalize classes list from cfg values.
    const normalizeClassList = (value, fallback = []) => {
        if (Array.isArray(value)) {
            return value.filter(cls => isNonEmptyString(cls)).map(cls => cls.trim());
        }
        if (isNonEmptyString(value)) return [value.trim()];
        return Array.isArray(fallback) ? fallback : [];
    };

    // get the container element
    const containerElement = document.getElementById(containerId); 
    // validate it as an HTML element
    if (!containerElement || !(containerElement instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    // query the field-inputs from the container
    const fieldInputElements = containerElement.querySelectorAll("div.field-input");
    // validate it is a nodeList
    if (!fieldInputElements || !(fieldInputElements instanceof NodeList)) return fail("No elements with class 'field-input' found in the container.");

    // filter the input elements to only get HTMLElements
    const fieldInputHTMLElements = Array.from(fieldInputElements).filter(el => el instanceof HTMLElement);

    // if the length is 0, we just return {ok: true} since there is nothing to bind.
    if (fieldInputHTMLElements.length === 0) return {ok: true};

    // resolve dynamic behavior config once.
    const iconToggleClasses = normalizeClassList(fieldInputIcon?.click?.toggleClasses ?? fieldInputIcon?.toggleClasses, ["icon--rotated"]);
    const dropdownToggleClasses = normalizeClassList(fieldInputDropdown?.click?.toggleClasses ?? fieldInputDropdown?.toggleClasses, ["hidden"]);

    const dropdownSelector = isNonEmptyString(fieldInputDropdown.selector)
        ? fieldInputDropdown.selector.trim()
        : "div.dropdown";

    const selectorItemSelector = isNonEmptyString(fieldInputDropdown.selectorItemSelector)
        ? fieldInputDropdown.selectorItemSelector.trim()
        : "div.selectbox, div.selector";

    // iterate over the fieldInputHTMLElements and bind the callbacks to the inputs and dropdowns if they exist.
    for (const fieldInputElement of fieldInputHTMLElements) {
        // query the input element
        const inputControlElement = fieldInputElement.querySelector("div.field-input__control");
        // validate it
        if (!inputControlElement || !(inputControlElement instanceof HTMLElement)) return fail("No input element with class 'field-input__control' found in a 'field-input' element.");

        // get the input element from the control element (it has to be inside)
        const inputElement = inputControlElement.querySelector("input.field-input__input");
        // validate it
        if (!inputElement || !(inputElement instanceof HTMLInputElement)) return fail("No input element with class 'field-input__input' found inside the 'field-input__control' element.");

        // we will call here the binder for the input writing. 
        try{
            // options is an optional callback. 
            unwrapSync(bindInputWriting(inputElement, tablesStates, options));
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [bindInsertionFormularyElements]: ${err?.message ?? "binding input writing callback."}`
                }
            }
        }

        // boolean variable to check if it has an svg element or not.
        let hasIcon = false; 

        // get the svg element if it exists (it has to be inside the control element)
        const svgElement = inputControlElement.querySelector("svg");
        // validate it if it exists
        if (svgElement && (svgElement instanceof SVGElement)){
            hasIcon = true;
        }
    
        // boolean variable to check if it has a dropdown element or not.
        let hasDropdownMenu = false;
        // get the dropdown element if it exists
        const dropdownElement = fieldInputElement.querySelector(dropdownSelector);
        // validate it if it exists
        if (dropdownElement && (dropdownElement instanceof HTMLElement)){
            hasDropdownMenu = true;
        }

        // if it has an icon, we bind the callback to toggle the class to the svg element when clicking on it.
        if (hasIcon){
            const iconBoundAttr = `data-bound-formulary-icon-${inputElement.id}`;
            if (svgElement.getAttribute(iconBoundAttr) !== "true") {
                svgElement.setAttribute(iconBoundAttr, "true");
                svgElement.addEventListener("click", () => {

                    // create a groupId
                    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
                    if (!isNonEmptyString(groupId)) throw new Error("Generated groupId is not a non-empty string.");

                    try{
                        for (const className of iconToggleClasses) {
                            unwrapSync(toggleLogClassToElement(svgElement, className, groupId, tablesStates));
                        }

                        if (hasDropdownMenu) {
                            for (const className of dropdownToggleClasses) {
                                unwrapSync(toggleLogClassToElement(dropdownElement, className, groupId, tablesStates));
                            }
                        }

                    }catch(err){
                        // place to log the error in case of implementing a logger
                        console.error(`Error in [bindInsertionFormularyElements]: ${err?.message ?? "Error toggling icon/dropdown classes."}`);
                    }
                });
            }
        }

        if (hasDropdownMenu) {
            // get the class of the div that acts as the button wrapper for the dropdown
            let {
                fieldInputDropdownSelectBox = {}
            } = cfg.render; 

            // guard the classes for the dropdown selector box
            fieldInputDropdownSelectBox.classes = normalizeClassList(fieldInputDropdownSelectBox.classes, ["selectbox"]);
            // make the selectBox query selector.
            let selectBoxSelector = "div.selectbox, div.selector";
            if (fieldInputDropdownSelectBox.classes.length > 0) {
                selectBoxSelector = fieldInputDropdownSelectBox.classes
                    .map(cls => `div.${cls}`)
                    .join(", ");
            }

            // get all the selector elements from the dropdown
            let selectorElements;
            try {
                selectorElements = dropdownElement.querySelectorAll(selectBoxSelector);
            } catch {
                selectorElements = dropdownElement.querySelectorAll("div.selectbox, div.selector");
            }
            // validate it is a nodeList
            if (!selectorElements || !(selectorElements instanceof NodeList)) return fail("No selector elements found in the dropdown element.");

            selectorElements.forEach(selectorElement => {
                // validate it as an HTMLElement
                if (!(selectorElement instanceof HTMLElement)) return;

                // // get the button element
                // const buttonElement = selectorElement.querySelector("button");
                // // validate it
                // if (!buttonElement || !(buttonElement instanceof HTMLButtonElement)) return;

                const selectorBoundAttr = `data-bound-formulary-selector-${inputElement.id}`;
                if (selectorElement.getAttribute(selectorBoundAttr) === "true") return;
                selectorElement.setAttribute(selectorBoundAttr, "true");

                // callback to the selectors to mod input value and log the operation of toggling
                selectorElement.addEventListener("click", (e) => {
                    try{
                        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
                        if (!isNonEmptyString(groupId)) throw new Error("Generated groupId is not a non-empty string.");
                        unwrapSync(onClickDropdownMenuInputField(e, tablesStates, groupId, cfg));
                    }catch(err){
                        // possible logger implementation.
                        console.error(`Error in [bindInsertionFormularyElements] selector callback execution for selector with id "${selectorElement.id}": ${err?.message ?? "Unknown error."}`);
                    }
                });
            });
        }

    }

    return {ok: true};

}



/**
 * Binder for the formulary cancel button.
 * Function will assing the callback 'onCLickCancelFormularyButton' to the button with the id 'buttonId', which will hide the formulary and clear the input values when clicked.
 * 
 * 
 * @param {String} buttonId id of the cancel button in DOM.
 * @param {Object} tablesStates object that contains the states of the tables and the 'op' register buffer. 
 * @param {Object} cfg object with the configuration for the rendering and dynamics.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for an async function.
 * 
 * 
 * */
export function bindCancelFormularyButton(buttonId, tablesStates, cfg = {}){

    // helper to fail the return
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindCancelFormularyButton]: ${msg?? "Unknown error."}`}}); 

    // check the  buttonId
    if (!isString(buttonId)) return fail("buttonId must be a string.");
    // trim for safety
    buttonId = buttonId.trim();
    // check length
    if (buttonId.length === 0) return fail("buttonId must be a non-empty string.");

    // validate the tablesStates
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // guard the cfg button
    cfg = isObject(cfg) ? cfg : {};
    
    // get the button element from the DOM
    const buttonElement = document.getElementById(buttonId);
    // validate it as an HTML button element
    if (!buttonElement || !(buttonElement instanceof HTMLButtonElement)) return fail(`No HTML button element found with id "${buttonId}".`);

    // attribute just to bind the callback one time
    const boundAttr = "data-bound-formulary-cancel";
    if (buttonElement.getAttribute(boundAttr) === "true") return {ok: true};
    buttonElement.setAttribute(boundAttr, "true");

    // bind the callback to the button
    buttonElement.addEventListener("click", (e) => {
        try{
            // we will call the callback to hide the formulary and clear the input values.
            unwrapSync(onClickCancelButtonFormulary(e, tablesStates, cfg));
            console.log("Cancel the logs");
            console.log(tablesStates.op);
        }catch(err){
            // place to log the error in case of implementing a logger.
            console.error(`Error in [bindCancelFormularyButton] click callback execution for button with id "${buttonId}": ${err?.message ?? "Unknown error."}`);
        }
    
    });

    // return normal response.
    return {ok: true};
}


export function bindInsertFormularyButton(buttonId, targetTableId, tablesStates, tablesInformation, tableData, registry, cfg = {}, options = {}){
    // helper to fail the return
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindInsertFormularyButton]: ${msg?? "Unknown error."}`}});

    // check the targetTableId
    if (!isString(targetTableId)) return fail("targetTableId must be a string.");
    // trim for safety
    targetTableId = targetTableId.trim();
    // check length
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string.");

    // check the buttonId
    if (!isString(buttonId)) return fail("buttonId must be a string.");
    // trim for safety
    buttonId = buttonId.trim();
    // check length
    if (buttonId.length === 0) return fail("buttonId must be a non-empty string.");

    // tablesStates 
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    // check the operation buffer of the tablesStates
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");
    // check if tablesStates has the function to get the current operation counter for logging
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // check the registry
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry.getGrid must be a function.");

    // check the tablesInformation
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(tablesInformation.tables)) return fail("tablesInformation.tables must be an object.");

    // check the tableData
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!('bases' in tableData) || !('views' in tableData)) return fail("tableData must have 'bases' and 'views' keys with the corresponding data.");

    // guard the cfg object
    cfg = isObject(cfg) ? cfg : {};
    // guard the options object
    options = isObject(options) ? options : {};

    // get the button element from the DOM
    const buttonElement = document.getElementById(buttonId);
    // validate it as an HTML button element
    if (!buttonElement || !(buttonElement instanceof HTMLButtonElement)) return fail(`No HTML button element found with id "${buttonId}".`);

    // attribute just to bind the callback one time 
    const boundAttr = `data-bound-formulary-insert-${targetTableId}`;
    if (buttonElement.getAttribute(boundAttr) === "true") return {ok: true};
    // set the attribute to true to avoid binding multiple times
    buttonElement.setAttribute(boundAttr, "true");

    // TEMPORALY, options will be:
    options = {
        timeout: 250,                       // general parameter 
        targetTableId: {                    // table-specific parameters
            instantCommit: false,           
            showChangeDialogs: true
        }
        
    }

    // add the event listener on the click
    buttonElement.addEventListener("click", async (e) => {
        try{
            // basicamente esto vale para esto
            await unwrap(onClickInsertButtonFormulary(e, targetTableId, tablesStates, tablesInformation, tableData, registry, cfg, options));
        }catch(err){
            // place to log the error in case of implementing a logger
            console.error(`Error in [bindInsertFormularyButton] click callback execution for button with id "${buttonId}": ${err?.message ?? "Unknown error."}`);
        };
    });

    return {ok: true};
}
