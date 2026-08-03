import {isNumeric, isString, isNonEmptyString, isObject, isBoolean, resolveElementSpecificOptions} from "../../utilities/type_utilities.js";
import {makeToggleClassOp, makeAddClassOp, makeRemoveClassOp} from "../../operations/generation/class_ops.js"; 
import {makeLogTextContentOp, makeRemoveTextContentOp} from "../../operations/generation/visual_ops.js";
import { makeInsertRowOp } from "../../operations/generation/mutable_ops.js";
import { reRenderTable } from "./render_callbacks.js";
import { commitPendingMutableOpsForTable } from "./commit_callbacks.js";
import { removeOpFromBuffer } from "../../utilities/operation_utilities.js";
import { getTableNameFromTableId, unwrap, unwrapSync } from "../../utils.js";
import { updateMutatedTableOnTablesStates, updateTableOnTablesStates } from "../../operations/application/operation_application.js";
/**
 * 
 * Callback function for handling the click event on an input field dropdown menu.
 * Function has to fill the input inside the input field from the text content of the item clicked in the dropdown menu.
 * Function has to check if the actual value of the input is different from the text cotent of the button clicked in the dropdown menu.
 * - If it is different, it has to update the value of the input with the text content of the button clicked and log the operation in tablesStates.
 * - If it is the same, it doesn't have to do anything.
 * 
 * Function has to hide the dropdown menu after selecting an item by toggling the class "hidden" and log the operation in tablesStates.
 *
 * Dropdown buttons may expose a separate `data-value`. In that case the visible
 * button text is written to the input, while `input.dataset.value` stores the
 * real value used by hierarchy filters. If `data-value` is missing, the visible
 * text is used for both.
 * 
 * NOTE: Function expects the event to be a click event coming from an element inside the dropdown menu.
 *       The listener can be bound either to the option button itself or to a wrapper element containing it.
 * 
 * @param {MouseEvent} e event comming from the mouse event (click generally)
 * @param {Object} tablesStates object containing the state of the tables, used for logging operations.
 * @param {String} groupId id assigned by the caller for all operations registered in this callback.
 * @param {Object} cfg configuration object for the callback, containing dynamic configuration for the field input dropdown behavior.
 * @param {Object} cfg.dynamics dynamic configuration for the callback.
 * @param {Object} cfg.dynamics.fieldInputDropdown dynamic configuration for the field input dropdown behavior.
 * @param {String|Array} cfg.dynamics.fieldInputDropdown.toggleClasses class or classes to toggle for the dropdown menu when one of it's buttons is clicked, default is 'hidden'.
 * 
 * @return {{ok: true} || {ok: false, error: {message: string}}} standard response for sync functions.
 * 
*/
export function onClickDropdownMenuInputField(e, tablesStates, groupId, cfg = {}){
    // helper function for the failing
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickDropdownMenuInputField]: ${msg?? "Unknown error."}`}});

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a valid array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // guard groupId
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // guard the config parameter
    cfg = isObject(cfg) ? cfg : {};
    // guard the dynamic configuration for the callback
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    // de-structure the dynamic configuration for the callback with default values
    let {
        fieldInputDropdown = {}
    } = cfg.dynamics;

    // default toggle class for the dropdown menu on click.
    let toggleClass = "hidden";

    // read toggle class from either click.toggleClasses or toggleClasses.
    const toggleClassCandidate = fieldInputDropdown?.click?.toggleClasses ?? fieldInputDropdown?.toggleClasses;
    if (Array.isArray(toggleClassCandidate)) {
        const firstValid = toggleClassCandidate.find(cls => isNonEmptyString(cls));
        if (isNonEmptyString(firstValid)) toggleClass = firstValid;
    } else if (isNonEmptyString(toggleClassCandidate)) {
        toggleClass = toggleClassCandidate;
    }
    // trim for safety
    toggleClass = toggleClass.trim();

    // get event target/currentTarget to support listeners bound on wrapper elements.
    const clickedElement = e?.target;
    const currentTargetElement = e?.currentTarget;

    let buttonElement = null;
    if (clickedElement instanceof HTMLElement) {
        if (clickedElement instanceof HTMLButtonElement) {
            buttonElement = clickedElement;
        } else {    
            buttonElement = clickedElement.querySelector("button");
        }
    }
    if (!(buttonElement instanceof HTMLButtonElement) && currentTargetElement instanceof HTMLElement) {
        if (currentTargetElement instanceof HTMLButtonElement) {
            buttonElement = currentTargetElement;
        } else {
            buttonElement = currentTargetElement.querySelector("button");
        }
    }
    if (!(buttonElement instanceof HTMLButtonElement)) {
        return fail("No button element found from event target/currentTarget in dropdown selector.");
    }

    const anchorElement = (clickedElement instanceof HTMLElement)
        ? clickedElement
        : (currentTargetElement instanceof HTMLElement ? currentTargetElement : buttonElement);

    // get the top input-field div.
    const inputFieldDiv = anchorElement.closest("div.field-input, div.input-field")
        || buttonElement.closest("div.field-input, div.input-field")
        || (currentTargetElement instanceof HTMLElement ? currentTargetElement.closest("div.field-input, div.input-field") : null);
    // validate the input field
    if (!inputFieldDiv || !(inputFieldDiv instanceof HTMLElement)) return fail("No parent div with class 'input-field' found for the clicked element.");

    // get the input from the input field div
    const inputElement = inputFieldDiv.querySelector("input.field-input__input, input");
    // validate the input element
    if (!inputElement || !(inputElement instanceof HTMLInputElement)) return fail("No input element found inside the input field div.");
    if (!isNonEmptyString(inputElement.id) || inputElement.id.trim().length === 0) return fail("Input element must have a non-empty id for operation logging.");

    // get the dropdown menu element (sibling of the input)
    let dropdownMenu = anchorElement.closest("div.dropdown, div.dropdown--selector");
    if (!dropdownMenu || !(dropdownMenu instanceof HTMLElement)) {
        dropdownMenu = inputFieldDiv.querySelector("div.dropdown, div.dropdown--selector, div.dropdown-menu");
    }
    // validate the dropdown menu
    if (!dropdownMenu || !(dropdownMenu instanceof HTMLElement)) return fail("No dropdown menu element found for the clicked selector button.");

    // get the text content of the clicked element to set it as the value of the input when an item is selected.
    let clickedElementTextContent = buttonElement.textContent;
    
    // validate the text content
    if (!isString(clickedElementTextContent)) return fail("The clicked element must have valid text content.");
    // trim for safety
    clickedElementTextContent = clickedElementTextContent.trim();
    const clickedElementValue = isNonEmptyString(buttonElement.dataset?.value)
        ? buttonElement.dataset.value.trim()
        : clickedElementTextContent;

    // get the text content of the input element
    let inputElementTextContent = inputElement.value;
    // validate the text content
    if (!isString(inputElementTextContent)) return fail("The input element must have valid text content.");
    // trim for safety
    inputElementTextContent = inputElementTextContent.trim();
    inputElement.dataset.value = clickedElementValue;
    inputElement.dataset.displayValue = clickedElementTextContent;

    // validate the text content of the clicked element and the input element are different.
    if (clickedElementTextContent !== inputElementTextContent){
        // set the value of the input to the text content of the clicked element
        inputElement.value = clickedElementTextContent;
        
        // create an operation to log the input change
        const opId = tablesStates.getOpCounter();
        if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);
        
        // create the operation for the input change and log it
        if (clickedElementTextContent.length === 0){
            // make the remove operation for the text content and log it
            const op = makeRemoveTextContentOp(inputElement.id, groupId, opId, true);
            // validate as object
            if (!isObject(op)) return fail("The operation generated is not a valid object.");
            // log the operation in the tablesStates
            tablesStates.op.push(op);
        }
        else {
            // make the log operation for the text content and log it
            const op = makeLogTextContentOp(inputElement.id, groupId, opId, clickedElementTextContent, clickedElementTextContent, inputElementTextContent, inputElementTextContent, true);
            // validate as object
            if (!isObject(op)) return fail("The operation generated is not a valid object.");
            // log the operation in the tablesStates
            tablesStates.op.push(op);
        }
    }

    // hide the dropdown menu after selection (idempotent behavior, happens in all cases after the click in the input field).
    try{
        if (!dropdownMenu.classList.contains(toggleClass)) {
            // add the hidden class to the dropdown menu
            dropdownMenu.classList.add(toggleClass);

            // log the add-class operation only when the dropdown has a valid id.
            const dropdownId = isString(dropdownMenu.id) ? dropdownMenu.id.trim() : "";
            if (dropdownId.length > 0) {
                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

                const op = makeAddClassOp(groupId, opId, dropdownId, toggleClass);
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                tablesStates.op.push(op);
            }

        }

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickDropdownMenuInputField]: ${err?.message ?? "Unknown error."}`
            }
        }
    }

    return {ok: true}; 
}


/**
 * Callback function for handling the click event on a formulary cancel button.
 * Function should:
 * 1. clean inputs and register the remove text operations.
 * 2. hide dropdowns with the corresponding classes taken from the cfg and log the add class operations.
 * 3. hide the formulary container with the corresponding classes taken from the cfg and log the add class operations.
 * 
 * 
 * @param {MouseEvent} e event comming from a click. 
 * @param {Object} tablesStates object that contains the state of the tables and the operation buffer.
 * @param {Object} cfg object containing the rendering and dynamic configurations for the formulary. This callback will use the dynamics for the toggleClass. 
 * 
 * @returns {{ok: true} || {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function onClickCancelButtonFormulary(e, tablesStates, cfg = {}){
    // helper function for the failing
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickCancelButtonFormulary]: ${msg?? "Unknown error."}`}});

    // resolve cancel button from event target/currentTarget to support clicks on button children.
    const clickedElement = e?.target;
    const currentTargetElement = e?.currentTarget;
    let targetElement = null;

    if (clickedElement instanceof HTMLButtonElement) {
        targetElement = clickedElement;
    } else if (clickedElement instanceof HTMLElement) {
        targetElement = clickedElement.closest("button");
    }

    if (!(targetElement instanceof HTMLButtonElement) && currentTargetElement instanceof HTMLButtonElement) {
        targetElement = currentTargetElement;
    }

    if (!(targetElement instanceof HTMLButtonElement)) return fail("Event target element is not valid.");

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a valid array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // guard the cfg element
    cfg = isObject(cfg) ? cfg : {};
    // guard the dynamic configuration for the callback
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    // guard the render cofiguration e
    cfg.render = isObject(cfg.render) ? cfg.render : {};

    // get the formulary container
    const asideContainer = targetElement.closest("aside");
    if (!asideContainer || !(asideContainer instanceof HTMLElement)) return fail("No parent 'aside' element found for the clicked cancel button.");
    
    // get the inputs inside the formulary container
    const inputElements = asideContainer.querySelectorAll("input");
    // get all the dropdown menus
    const dropdownMenus = asideContainer.querySelectorAll("div.dropdown, div.dropdown--selector");

    // normalize classes list from cfg values.
    const normalizeClassList = (value, fallback = []) => {
        if (Array.isArray(value)) {
            const normalized = value.filter(cls => isNonEmptyString(cls)).map(cls => cls.trim());
            if (normalized.length > 0) return normalized;
            return Array.isArray(fallback) ? fallback : [];
        }
        if (isNonEmptyString(value)) return [value.trim()];
        return Array.isArray(fallback) ? fallback : [];
    };

    // get the dropdown toggle class from the config (default is 'hidden')
    const toggleClassCandidate = cfg?.dynamics?.fieldInputDropdown?.click?.toggleClasses ?? cfg?.dynamics?.fieldInputDropdown?.toggleClasses;
    const dropdownToggleClasses = normalizeClassList(toggleClassCandidate, ["hidden"]);

    // create a groupId for the operations to group them in the logs. 
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    
    try{
        // iterate over the inputs to set the value to "" and log the operations.
        for (const input of inputElements) {
            // check if it is an input element.
            if (!input || !(input instanceof HTMLInputElement)) continue; // guard for valid input element

            let inputId = input.id;
            if (!isNonEmptyString(inputId)) continue;
            inputId = inputId.trim();

            const previousValue = isString(input.value) ? input.value : "";
            if (previousValue.length === 0) continue;

            // get the operation id
            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

            // get the operation from the generator
            const op = makeRemoveTextContentOp(inputId, groupId, opId, true);
            // validate as object
            if (!isObject(op)) return fail("The operation generated is not a valid object.");
            // log the operation in the tablesStates
            tablesStates.op.push(op);

            // update the input value to empty string
            input.value = ""; // set the value to empty string
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickCancelButtonFormulary]: ${err?.message ?? "Unknown error while resetting input values."}`
            }
        }
    }

    // hide the dropdown menus and toggle the class for the icon toi rotate to initial position.
    try{
        // iterate over the dropdown menus to set them to hidden and log the operations.
        for (const dropdown of dropdownMenus) {
            // validate it as an HTMLElement
            if (!(dropdown instanceof HTMLElement)) continue;

            const dropdownId = isString(dropdown.id) ? dropdown.id.trim() : "";

            // toggle the class to hidden if it is not already hidden.
            for (const className of dropdownToggleClasses){
                // if th element already has the class, it means that it is already hidden, so we don't need to toggle it again or log it.
                if (dropdown.classList.contains(className)) continue; 

                // add the hidden class to the dropdown menu
                dropdown.classList.add(className);

                // if there is no id, we skip logging but keep visual reset behavior.
                if (dropdownId.length === 0) continue;

                // get the opId
                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

                // get the operation from the generator
                const op = makeAddClassOp(groupId, opId, dropdownId, className);
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                
                // push the operation
                tablesStates.op.push(op);
            }

            // get the field-input div with the selector
            let {
                fieldInput = {},
                fieldInputIcon = {}
            } = cfg.dynamics;

            // guard the fieldInput
            fieldInput = isObject(fieldInput) ? fieldInput : {};

            // get the selector (default goes to div.field-input for safety)
            fieldInput.selector = isNonEmptyString(fieldInput.selector) ? fieldInput.selector.trim() : "div.field-input";
            fieldInputIcon.selector = isNonEmptyString(fieldInputIcon.selector) ? fieldInputIcon.selector.trim() : "svg.icon";

            // get the field div
            const fieldInputDiv = dropdown.closest(fieldInput.selector);
            // validate the fieldInputDiv
            if (!fieldInputDiv || !(fieldInputDiv instanceof HTMLElement)) return fail(`No parent element found for the dropdown menu with the selector "${fieldInput.selector}".`); 
        
            // get the icon element to rotate it back to initial position (we assume there is only one icon in the fieldInputDiv, if there are more than one, all of them will be toggled so it is recommended to have only one for the correct visual behavior).
            const iconElement = fieldInputDiv.querySelector(fieldInputIcon.selector);

            // get the icon toggle class from the config (default is 'icon--rotated')
            const iconToggleClassCandidate = fieldInputIcon?.click?.toggleClasses ?? fieldInputIcon?.toggleClasses;
            const iconToggleClasses = normalizeClassList(iconToggleClassCandidate, ["icon--rotated"]);

            // toggle the class to rotate the icon back to initial position if it is not already in the initial position.
            for (const className of iconToggleClasses){
                if (!iconElement.classList.contains(className)) continue;
                iconElement.classList.remove(className);

                // if there is no id, we skip logging but keep visual reset behavior.
                const iconId = isString(iconElement.id) ? iconElement.id.trim() : "";
                if (iconId.length === 0) continue;

                // get the opId
                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

                // get the operation from the generator
                const op = makeRemoveClassOp(groupId, opId, iconId, className);
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                
                // push the operation
                tablesStates.op.push(op);
            }
        }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickCancelButtonFormulary]: ${err?.message ?? "Unknown error while resetting dropdown visibility."}`
            }
        };
    };  

    // get the formulary class toggle
    const asideClassCandidate = cfg?.dynamics?.aside?.click?.toggleClasses; 

    const asideToggleClasses = normalizeClassList(asideClassCandidate, ["hidden"]);

    const asideId = isString(asideContainer.id) ? asideContainer.id.trim() : "";

    try{
        // toggle the class to hidden for the formulary container if it is not already hidden and log the operation.
        for (const className of asideToggleClasses){
            // if the element already has the class, it means that it is already hidden, so we don't need to toggle it again or log it.
            if (asideContainer.classList.contains(className)) continue;

            // add the hidden class to the formulary container
            asideContainer.classList.add(className);

            // skip logging when there is no valid id for the target element.
            if (asideId.length === 0) continue;

            // get the opId
            const opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

            // get the operation from the generator
            const op = makeAddClassOp(groupId, opId, asideId, className);
            if (!isObject(op)) return fail("The operation generated is not a valid object.");
            // push the operation
            tablesStates.op.push(op);
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickCancelButtonFormulary]: ${err?.message ?? "Unknown error while resetting formulary visibility."}`
            }
        }
    }; 

    return {ok: true};

}


/**
 * Function for the insert the values of the input fields into the table.
 * 
 * Function should: 
 * 1. get the inputs inside the formulary
 * 2. check that the 'colKey' inside the input.id is a valid column for the insertion.
 * 3. check that the required fields are not empty.
 * 4. generate a dictionary colkey: value with the new values inserted in the input.
 * 5. make the insert row operation with the generated dictionary and log it in tablesStates.
 * 6. if (instantCommit), commit the operation instantly with the commit callback and show a success message.
 * 7. if any error is caught during the process, show an error dialog with the corresponding message if showChangeDialogs is true, and return the error in the response. If showChangeDialogs is false, just return the error in the response without showing the dialog.
 * 9. reset inputs
 * 10. hide dropdowns and icons (rotated)
 * 
 * 
 * @param {MouseEvent} e Mouse event comming from the click on the insert button.
 * @param {String} targetTableId id of the target table string.
 * @param {Object} tablesStates object that contains the state of the tables and the operation buffer, used for logging the operations.
 * @param {Object} tablesInformation object that contains the keys, incrementalFields, views, etc... of the tables.
 * @param {Object} tableData object that contains the bases and views tables with it's information.
 * @param {Object} registry object that contains the functions to get the corresponding grid instance for the rendering.
 * @param {Object} cfg object that contains the formulary render and dynamics configuration.
 * @param {Object} cfg.render object that contains the configuration for the rendering of the formulary, such as the type of rendering for the grid in the formulary (default is "gridjs") and other useful configuration for the rendering.
 * @param {Object} cfg.dynamics object that contains the dynamic configuration for the formulary, such as the classes to toggle for the dropdowns and the formulary container, and other useful configuration for the behavior of the formulary.
 * @param {Object} cfg.dynamics.fieldInputDropdown object that contains the dynamic configuration for the field input dropdowns in the formulary, such as the classes to toggle for the dropdown menu and the icon when selecting an item in the dropdown, and other useful configuration for the behavior of the field input dropdowns.
 * @param {String} cfg.dynamics.fieldInputDropdown.selector string with the selector to get the field input dropdown from a parent container. 
 * @param {Object} cfg.dynamics.fieldInputIcon object that contains the dynamic configuration for the field input icons in the formulary, such as the classes to toggle for the icons and other useful configuration for the behavior of the field input icons.
 * @param {String} cfg.dynamics.fieldInputIcon.selector string with the selector to get the field input icon from a parent container.
 * @param {Object} cfg.dynamics.aside object that contains the dynamic configuration for the formulary wrapper container, such as the classes to toggle for the container and other useful configuration for the behavior of the formulary container.
 * @param {String} cfg.dynamics.aside.selector string with the selector to get the formulary wrapper container from a parent container.
 * @param {Object} options object that contains the configurations for the rendering of the grid and also the error dialog shown param and instant commit parameter.
 * @param {Object} options.targetTableId object that contains the configuration towards the table with that tableId in the tablesStates.
 * @param {Boolean} options.targetTableId.instantCommit boolean that indicates if the operations should be committed instantly after the insert or if they should stay in the buffer for a manual commit later. Default is false, meaning that the operations will stay in the buffer after the insert and they will have to be committed manually with a commit button or other mechanism.
 * @param {Boolean} options.targetTableId.showChangeDialogs boolean that indicates if the error dialogs should be shown in case of error during the insert process. Default is true, meaning that the dialogs will be shown when an error is caught during the insert process. If set to false, the function will return the error in the response and it will be up to the caller to show it or not. This can be useful for example when using this callback in a context where there is already a global error handling mechanism that shows the errors in a custom way and we want to avoid showing multiple dialogs for the same error.
 * 
 * @returns {Promise<{ok: true}> || Promise<{ok: false, error: {message: String}}>} standard response for async functions
 */
export async function onClickInsertButtonFormulary(e, targetTableId, tablesStates, tablesInformation, tableData, registry, cfg = {}, options = {}){
    // helper function for the failing
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickInsertButtonFormulary]: ${msg?? "Unknown error."}`}});

    // prevent native form submission/reset behavior from submit-like interactions.
    e?.preventDefault?.();
    e?.stopPropagation?.();

    // helper function for the error throwing.
    const error = (msg) => {throw new Error(`${msg?? "Unknown error."}`)};
    
    // guard the cfg element
    cfg = isObject(cfg) ? cfg : {};
    // guard the render and dynamics
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};

    // used for the rendering of the grid in the dialogs.
    options = isObject(options) ? options : {};

    // get the table options from the options
    let tableOptions = resolveElementSpecificOptions(options, targetTableId);

    // resolve behavior flags from options first, then cfg as fallback.
    // this keeps backward compatibility while honoring the function docs.
    const cfgInstantCommit = cfg.instantCommit;
    const cfgShowChangeDialogs = cfg.showChangeDialogs;

    const instantCommit = isBoolean(tableOptions.instantCommit)
        ? tableOptions.instantCommit
        : (isBoolean(cfgInstantCommit) ? cfgInstantCommit : false);

    const showChangeDialogs = isBoolean(tableOptions.showChangeDialogs)
        ? tableOptions.showChangeDialogs
        : (isBoolean(cfgShowChangeDialogs) ? cfgShowChangeDialogs : true);

    // get the target element from the event
    const clickedElement = e?.target;
    // check if it is a button or has a button as ancestor
    let buttonElement = null;
    if (clickedElement instanceof HTMLElement) {
        if (clickedElement instanceof HTMLButtonElement) {
            buttonElement = clickedElement;
        } else {
            buttonElement = clickedElement.closest("button");
            if (!(buttonElement instanceof HTMLButtonElement)) return fail("No button element found from event target in insert button callback.");
        }
    }

    else return fail("Event target is not a valid HTMLElement in insert button callback.");

    // get the formulary from the button
    const formularyElement = buttonElement.closest("form");
    // validate the formulary element
    if (!formularyElement || !(formularyElement instanceof HTMLFormElement)) return fail("No parent form element found for the clicked insert button.");

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates.op must be a valid array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // validate the tablesInformation
    if (!tablesInformation || !isObject(tablesInformation)) return fail(`tableData must be an object with the tables information.`);
    if (!('tables' in tablesInformation) || !isObject(tablesInformation.tables)) return fail(`tablesInformation should have a 'tables' key with the tables information object.`);

    // validate the tableData
    if (!isObject(tableData)) return fail(`tableData must be an object with the current data of the tables.`);
    if (!('bases' in tableData) || !('views' in tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail(`tableData should have 'bases' and 'views' keys with the current data of the tables.`);

    // guard the registry object
    if (!isObject(registry)) return fail(`registry must be an object with the current state of the registry.`);
    if (typeof registry.getGrid !== 'function') return fail(`registry should have a getGrid function to get the current grid instance for the tables.`);

    // get the table from the targetTableId 
    const table = tablesStates[targetTableId];
    // check that it is an arquero table
    if (!table || typeof table.columnNames !== 'function') return fail(`The targetTableId does not correspond to a valid Arquero table in tablesStates.`);
    // get the column names
    const columnNames = table.columnNames();


    // get the selectors for both the field input and the input inside the field input
    let {
        fieldInput = {}, 
        fieldInputInput = {}
    } = cfg.render; 

    // guard the fieldInput
    fieldInput = isObject(fieldInput) ? fieldInput : {};
    fieldInputInput = isObject(fieldInputInput) ? fieldInputInput : {};

    // get the selector for the field input.
    let fieldInputSelector = "div.field-input";                             // defualt value.
    const fieldInputSelectorCandidate = fieldInput.selector;
    // validate and trim the selector for the field input dropdown, default is "div.field-input" for safety.
    if (isNonEmptyString(fieldInputSelectorCandidate)) {
        fieldInputSelector = fieldInputSelectorCandidate.trim();
    }

    // get the selector of the input inside the field input container from the config
    let fieldInputInputSelector = "input.field-input__input";                             // default value.
    const fieldInputInputSelectorCandidate = fieldInputInput.selector   ;
    // validate and trim the selector for the input inside the field input container, default is "input" for safety.
    if (isNonEmptyString(fieldInputInputSelectorCandidate)) {
        fieldInputInputSelector = fieldInputInputSelectorCandidate.trim();
    }

    // get a groupId for the operations to group them in the logs.
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`; 
    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");

    // get the database table name for the target table from the tablesInformation
    let tableName;
    try{
        // get the tableName
        tableName = unwrapSync(getTableNameFromTableId(targetTableId, tablesStates, tablesInformation));
        // validate it 
        if (!isNonEmptyString(tableName)) return fail(`No valid table name found for the targetTableId in tablesInformation.`);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickInsertButtonFormulary]: ${err?.message ?? "Unknown error while getting the table name from tablesInformation."}`
            }
        }
    }; 

    // get the info for the target table from the tablesinformation object to get the database name and other useful information.
    let tableInfo = tablesInformation.tables[tableName];
    if (!tableInfo || !isObject(tableInfo)) return fail(`No valid table information found for the targetTableId in tablesInformation.`);

    // get the incremental fields for the table from the tablesInformation
    const incrementalFields = Array.isArray(tableInfo.incrementalFields) ? tableInfo.incrementalFields : [];

    // get the required fields for the table from the tablesInformation
    const requiredFields = Array.isArray(tableInfo.requiredFields) ? tableInfo.requiredFields : [];

    // get the valid columns for the rendering 
    const validColumns = columnNames.filter(col => isNonEmptyString(col) && !incrementalFields.includes(col)).map(col => col.trim());
    // check the length of validColumns.
    if (validColumns.length === 0) return fail(`No valid columns found for the target table. Check if the table has columns and if all the columns are incremental fields in tablesInformation.`);

    // iterate over the input elements to get the values for the valid columns and create the insert dictionary.
    const insertDict = {};

    // get all the field input container in the formulary
    const fieldInputContainers = formularyElement.querySelectorAll(fieldInputSelector);
    // validate the length of the node list
    if (!fieldInputContainers || fieldInputContainers.length === 0) return {ok: true};


    // variable with the missing fields
    const missingFields = [];
    const inputElements = [];

    try{
        
        // input id has to be like this: `Input_${colKey}_${targetTableId}` colKey has to be inside the valid columns for the table to be considered.
        for (const fieldInput of fieldInputContainers) {
            // each fieldInput container should be an element that wraps the actual input.
            if (!fieldInput || !(fieldInput instanceof HTMLElement)) error("Invalid field input container found in the formulary.");
            
            // query the input inside the field input container with the selector from the config.
            const input = fieldInput.querySelector(fieldInputInputSelector);
            // validate the input element
            if (!input || !(input instanceof HTMLInputElement)) error(`No input element found inside the field input container with the selector "${fieldInputInputSelector}".`);
            inputElements.push(input);

            // get the inputId
            let inputId = input.id;
            if (!isNonEmptyString(inputId)) error("Input element must have a non-empty id for operation logging.");
            inputId = inputId.trim();

            // `Input_${colKey}_${targetTableId}`
            // parse using prefix/suffix so colKey may contain underscores safely.
            const prefix = "Input_";
            const suffix = `_${targetTableId}`;
            if (!inputId.startsWith(prefix) || !inputId.endsWith(suffix) || inputId.length <= (prefix.length + suffix.length)) {
                error("Input element id does not have the expected format 'Input_{colKey}_{targetTableId}'.");
            }

            // get the colKey from the middle slice.
            let colKey = inputId.slice(prefix.length, inputId.length - suffix.length);
            // check as string and trim
            if (!isString(colKey)) error("Column key extracted from input element id is not a valid string.");
            colKey = colKey.trim();
            // check if it is a valid column for the insertion.
            if (!validColumns.includes(colKey)) error(`column "${colKey}" is not a valid column for insertion.`); // if the column key is not in the valid columns for the table, we skip it.

            // get the value from the input and add it to the insert diccionary with the colKey as key.
            let inputValue = input.value; 
            // check that the value is a string and trim it.
            if (!isString(inputValue)) error("Input value must be a string.");
            inputValue = inputValue.trim();

            // if the value is empty and it is a required field, we return an error.
            if (inputValue.length === 0 && requiredFields.includes(colKey)) {
                // check if the field already has the missing candidate class, if it does not have it, we add it.
                // this toggling operation won't be logged because it is just a visual aid for the user, and crt+Z or crtl+Y behavior for this kind of visual might be confusing and just wrong.
                if (!fieldInput.classList.contains("missing-field")) fieldInput.classList.add("missing-field"); 
                
                // add it to the missing fields array
                missingFields.push(colKey);
            }
            else {
                if (fieldInput.classList.contains("missing-field")) fieldInput.classList.remove("missing-field");
            }

            // add the value to the insert dictionary with the colKey as key.
            insertDict[colKey] = inputValue;
        }

        if (missingFields.length > 0){
            let message = `Error in the insertion of a new row in the table "${targetTableId}".`;
            const missingFieldsText = missingFields.join("\n\t- ");
            let detail = `The following required field(s) are empty: \n-${missingFieldsText}. \nPlease fill in a value to proceed with the insertion.`;
            if (showChangeDialogs) await unwrap(window.api.showErrorDialog(message, detail));

            return fail(detail);
        }
               
    }catch(err){
        if (showChangeDialogs){
            let message = `Error while creating the insert dictionary for a new row in the table "${targetTableId}".`;
            let detail = isNonEmptyString(err?.message) ? err.message : "Unknown error while creating the insert dictionary.";
            await unwrap(window.api.showErrorDialog(message, detail));
        }
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickInsertButtonFormulary]: ${isNonEmptyString(err?.message) ? err.message : "Unknown error while creating insert dictionary."}`
            }
        }
    }

    // make the tableInsertion and log the operation in tablesStates.
    let insertOp;
    try{
        // get the opId from tablesStates
        const opId = tablesStates.getOpCounter();
        if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

        // make the insert row operation and log it in tablesStates.
        insertOp = makeInsertRowOp(groupId, opId, targetTableId, insertDict); 
        // validate the operation 
        if (!isObject(insertOp)) error("Couldn't make the insert operation.");
        
        // push the operation to tablesStates
        tablesStates.op.push(insertOp);

        // update the table on tablesStates
        unwrapSync(updateTableOnTablesStates(targetTableId, tablesStates)); 

        // get the init table
        const table = tablesStates[targetTableId];
        if (!table || typeof table.columnNames !== 'function') error(`The targetTableId does not correspond to a valid Arquero table in tablesStates.`);


        // try to re-render the table to see if the insertion was successful.
        unwrapSync(reRenderTable(table, targetTableId, tablesStates, tableData, registry, options)); 
    
        // if instant commit
        if (instantCommit){
            await unwrap(commitPendingMutableOpsForTable(e, targetTableId, tablesStates, tablesInformation, options)); 
            if (showChangeDialogs) await unwrap(window.api.showSuccessMessage(`Row inserted successfully`));
        };

        // remove the missing field visual from the field inputs after a successful insertion. 
        for (const fieldInput of fieldInputContainers) {
            if (!(fieldInput instanceof HTMLElement)) continue;
            if (fieldInput.classList.contains("missing-field")) fieldInput.classList.remove("missing-field");
        };

    }catch(err){
        // remove the operation from the buffer.
        if (isObject(insertOp)){
            console.log("Error in the insertion of the operation");
            try{
                // remove the operation
                unwrapSync(removeOpFromBuffer(tablesStates, insertOp));
                // update the mutated table in tablesStates to the state before the insertion.
                unwrapSync(updateTableOnTablesStates(targetTableId, tablesStates));
                // get the table from tablesStates to re-render it in the formulary with the state before the insertion.
                const table = tablesStates[targetTableId];
                if (!table || typeof table.columnNames !== 'function') error(`The targetTableId does not correspond to a valid Arquero table in tablesStates.`);
                // re-render the table with the state before the insertion. 
                unwrapSync(reRenderTable(table, targetTableId, tablesStates, tableData, registry, options));
            }catch(err){
                let message = `Error while removing insert operation and re-rendering table.`;
                let detail = `opId: ${insertOp.opId} \n targetTableId: ${targetTableId}`;
                if (showChangeDialogs) await unwrap(window.api.showErrorDialog(message, detail));
            }
        }
        // return the error message
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickInsertButtonFormulary]: ${isNonEmptyString(err?.message) ? err.message : "Unknown error while inserting the new row in the table."}`
            }
        };
    }


    // now we try to clean the inputs.
    try{
        for (const input of inputElements) {
            if (!input || !(input instanceof HTMLInputElement)) continue;

            // get the value.
            const lastRaw = isString(input.value) ? input.value : "";
            if (lastRaw.length === 0) continue;

            // get the inputId
            let inputId = input.id;
            if (!isNonEmptyString(inputId)) continue; // guard for valid input id
            inputId = inputId.trim();

            // get the opId
            let opId = tablesStates.getOpCounter();
            if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

            // make the text content operation and log it.
            let textContentOp = makeRemoveTextContentOp(inputId, groupId, opId, true);
            if (!isObject(textContentOp)) continue; // guard for valid operation object
            tablesStates.op.push(textContentOp);

            // set the value to "".
            input.value = "";
        }
    }catch(err){
        return fail(`Error while cleaning the inputs after the insertion of the new row in the table: ${err?.message ?? "Unknown error."}`);
    }


    // hide the dropdowns and toggle the icons to the non-rotated position after the insertion.
    try{
        // normalize classes list from cfg values.
        const normalizeClassList = (value, fallback = []) => {
            if (Array.isArray(value)) {
                const normalized = value.filter(cls => isNonEmptyString(cls)).map(cls => cls.trim());
                if (normalized.length > 0) return normalized;
                return Array.isArray(fallback) ? fallback : [];
            }
            if (isNonEmptyString(value)) return [value.trim()];
            return Array.isArray(fallback) ? fallback : [];
        };

        // get all the dropdown menus in the formulary container.
        const dropdownMenus = formularyElement.querySelectorAll("div.dropdown, div.dropdown--selector");

        // get the dropdown toggle classes from the config (default is 'hidden').
        const toggleClassCandidate = cfg?.dynamics?.fieldInputDropdown?.click?.toggleClasses ?? cfg?.dynamics?.fieldInputDropdown?.toggleClasses;
        const dropdownToggleClasses = normalizeClassList(toggleClassCandidate, ["hidden"]);

        // get field input and icon config.
        let {
            fieldInput = {},
            fieldInputIcon = {}
        } = cfg?.dynamics ?? {};

        fieldInput = isObject(fieldInput) ? fieldInput : {};
        fieldInputIcon = isObject(fieldInputIcon) ? fieldInputIcon : {};

        // get selectors with safe defaults.
        fieldInput.selector = isNonEmptyString(fieldInput.selector) ? fieldInput.selector.trim() : "div.field-input";
        fieldInputIcon.selector = isNonEmptyString(fieldInputIcon.selector) ? fieldInputIcon.selector.trim() : "svg.icon";

        // get the icon toggle class from the config (default is 'icon--rotated').
        const iconToggleClassCandidate = fieldInputIcon?.click?.toggleClasses ?? fieldInputIcon?.toggleClasses;
        const iconToggleClasses = normalizeClassList(iconToggleClassCandidate, ["icon--rotated"]);

        for (const dropdown of dropdownMenus) {
            if (!(dropdown instanceof HTMLElement)) continue;

            const dropdownId = isString(dropdown.id) ? dropdown.id.trim() : "";

            // hide dropdown using configured classes.
            for (const className of dropdownToggleClasses) {
                if (dropdown.classList.contains(className)) continue;
                dropdown.classList.add(className);

                if (dropdownId.length === 0) continue;

                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

                const op = makeAddClassOp(groupId, opId, dropdownId, className);
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                tablesStates.op.push(op);
            }

            // reset icon by removing rotate class when present.
            const fieldInputDiv = dropdown.closest(fieldInput.selector);
            if (!fieldInputDiv || !(fieldInputDiv instanceof HTMLElement)) continue;

            const iconElement = fieldInputDiv.querySelector(fieldInputIcon.selector);
            if (!iconElement || !(iconElement instanceof HTMLElement)) continue;

            for (const className of iconToggleClasses) {
                if (!iconElement.classList.contains(className)) continue;
                iconElement.classList.remove(className);

                const iconId = isString(iconElement.id) ? iconElement.id.trim() : "";
                if (iconId.length === 0) continue;

                const opId = tablesStates.getOpCounter();
                if (!isNumeric(opId)) return fail(`operationId must be a valid numeric value.`);

                const op = makeRemoveClassOp(groupId, opId, iconId, className);
                if (!isObject(op)) return fail("The operation generated is not a valid object.");
                tablesStates.op.push(op);
            }
        }
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickInsertButtonFormulary]: ${err?.message ?? "Unknown error while resetting dropdown visibility after insertion."}`
            }
        }
    }


    // return
    return {ok: true}; 
}
