/**
 * Module that contains binders for the input fields.
 * Formulary bindings goes apart from this actually. Look in the formulary_binders.js file.
 */

import { isString, isNonEmptyString, isObject, isBoolean, isValidEvent, checkTypesArray } from "../utilities/type_utilities.js";
import { unwrapSync, unwrapEventListenerCallback } from "../utils.js";
import { bindInputWriting } from "./input_binders.js";
import { onClickDropdownMenuInputField} from "../../functions/callbacks/actions/formulary_callbacks.js";


/**
 * Binds the DOM events and optional input-writing tracking to a rendered field input element.
 *
 * Reads the field input element id from `cfg.render.fieldInput.id` and queries the DOM for it.
 * Optionally binds a writing tracker on the internal `<input>` (controlled by `cfg.dynamics.bindInputWritingEnabled`, default `true`).
 * Applies toggle dynamics (icon rotation, dropdown open/close) using selectors and toggleClasses from `cfg.dynamics`.
 * Attaches event listeners from either `cfg.events` or `cfg.eventsHierarchy`.
 * The choice is made by id: when `cfg.render.fieldInput.id` exists as a key in
 * `cfg.hierarchy`, the input is treated as hierarchy-created and the binder uses
 * `cfg.eventsHierarchy`; otherwise it uses `cfg.events`.
 *
 * Hierarchy inputs use delegated event binding from the field-input wrapper. This
 * matters because their dropdown options can be destroyed and recreated after a
 * parent value changes. The delegated listener keeps working for the newly
 * rendered options without rebinding the whole field input.
 *
 * Click execution order:
 * - Standard inputs: configured callback first, then the default dropdown write.
 * - Hierarchy inputs: default dropdown write first, then `cfg.eventsHierarchy`
 *   callbacks, so hierarchy callbacks read the already-selected parent value.
 *
 * @param {object} tablesStates object containing the states of the tables and the operation buffer (must have `op` array and `getOpCounter` function).
 * @param {object} tablesInformation object containing table metadata (columns, types, views, etc.). Must have a `tables` key.
 * @param {object} tableData object containing the hierarchical table data. Must have `bases` and `views` keys.
 * @param {object} behaviors object containing the behaviour profiles of the tables.
 * @param {object} registry object with methods to access grid instances. Must expose `getGrid`.
 * @param {object} cssClasses object containing the CSS classes for the field input elements.
 * @param {object} options optional parameters forwarded to inner binding helpers.
 * @param {object} cfg configuration object driving the binding.
 * @param {object} cfg.render rendering configuration.
 * @param {string} cfg.render.fieldInput.id id of the rendered field input HTML element to bind.
 * @param {object} cfg.dynamics dynamics configuration.
 * @param {boolean} cfg.dynamics.bindInputWritingEnabled=true] when true, binds the writing tracker on the internal `<input>`.
 * @param {string} cfg.dynamics.fieldInputInput.selector="input"] CSS selector used to locate the `<input>` inside the field input element.
 * @param {object} cfg.dynamics.fieldInputIcon dynamics config for the icon element (`selector` + `click.toggleClasses`).
 * @param {object} cfg.dynamics.fieldInputDropdown dynamics config for the dropdown element (`selector` + `click.toggleClasses`).
 * @param {object} cfg.dynamics.fieldInput dynamics config for the root field input element (`selector`).
 * @param {object} cfg.events event bindings for non-hierarchy field inputs.
 * @param {object} cfg.eventsHierarchy event bindings for hierarchy field inputs.
 * @param {object} cfg.hierarchy hierarchy config keyed by field-input id.
 * @param {Array} cfg.events.click array of click-event binding descriptors, each with:
 *   - `key` {string} unique identifier for the binding.
 *   - `callback` {Function} handler to attach (receives the event as first arg, then `args`).
 *   - `args` {Array} extra arguments forwarded to the callback after the event.
 *   - `argsSpec` {Array} optional validation spec for `args`.
 *   - `selector` {string} CSS selector for the child elements to attach the listener to.
 * @param {Array} cfg.events.otherEventNames... 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} result of the binding operation.
 *
 * @example
 * const idBudgetSelectorCfg = {
 *   // render configuration for the field input element and its sub-elements.
 *   render: { 
 *     fieldInput : {classes: ["field-input"]},
 *     fieldInputControl : {classes: ["field-input__control"]},
 *     fieldInputInput : {classes: ["field-input__input"]},
 *     fieldInputLabel : {classes: ["field-input__label"]},
 *     fieldInputIcon : {classes: ["icon", "icon--triangle-right"]}, 
 *     fieldInputDropdown : {classes: ["dropdown",  "dropdown--selector", "dropdown--field", "hidden"]}, 
 *     fieldInputDropdownButton : {classes: ["cell-option"]},
 *     fieldInputDropdownSelectBox : {classes: ["selectbox"]}, 
 *   },
 *   // classes that we should toggle for the dynamics of the field input element.
 *   // 1. clicking on the field input icon should open the dropdown menu and rotate the icon
 *   // 2. clicking on any of the field input dropdown options should close the dropdown menu and rotate back the icon and set the text content on the input.
 *   // (Just for the basic dynamics).
 *   dynamics: {
 *     fieldInputDropdown: {
 *       click: {
 *         toggleClasses : ["hidden"]
 *       },
 *       selector: 'div.dropdown--field'
 *     }, 
 *     fieldInputIcon: {
 *       click: {
 *         toggleClasses: ["icon--rotated"]
 *       }, 
 *       selector: 'svg.icon'
 *     }, 
 *     formulary: {
 *       click: {
 *         toggleClasses: ["hidden"]
 *       }
 *     }, 
 *     fieldInput: {
 *       selector: 'div.field-input'
 *     }, 
 *     aside: {
 *       click : {
 *         toggleClasses: ["hidden"]
 *       }
 *     }, 
 *     bindInputWritingEnabled: false, // if we want to bind the input writing to keep track of the writing in the input element and be able to use it for the dynamic behavior of the dropdown options and for the CtrlZ and CtrlY operations. Default is false.
 *   }, 
 *   
 *   // events to apply to the elements found inside the field input element with the specified selector.
 *   events: {
 *     click: [
 *       {
 *         key: "idBudgetSelectorClick",
 *         callback: onClickFieldInputSubMenuLoadBudgetPriceChanges,                   // importar el callback en esta parte.  
 *         groupIdArgIndex: 7,
 *         args: [budgetScenariosTableId, tableId, tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, cfg],                     // args para el callback.
 *         argsSpec: [
 *           { name: "budgetScenariosTableId", type: "string", nonEmpty: true },
 *           { name: "targetTableId", type: "string", nonEmpty: true },
 *           { name: "tablesStates", type: "object", requiredKeys: ['op'] },
 *           { name: "tablesInformation", type: "object" },
 *           { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
 *           { name: "behaviors", type: "object" },
 *           { name: "registry", type: "object", requiredKeys: ['getGrid'] },
 *           { name: "cssClasses", type: "object" },
 *           { name: "options", type: "object" },
 *           { name: "cfg", type: "object" }
 *         ],                 // argsCheck para validar los args antes de ejecutar el callback.
 *         selector: 'div.selectbox'     // identificador del element dentro del fieldInput al que tengo que aplicar el callback.
 *       }
 *     ]
 *   }
 * }; 
 */
export function bindFieldInput(tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the failing
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindFieldInput]: ${msg?? 'Unknown error.'}`}});

    // check all the parameters
    if (!isObject(tablesStates)) return fail("Invalid tablesStates.");
    if (!isObject(tablesInformation)) return fail("Invalid tablesInformation.");
    if (!isObject(tableData)) return fail("Invalid tableData.");
    if (!isObject(behaviors)) return fail("Invalid behaviors.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("Invalid registry.");

    // validate table states contract
    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");
    if (typeof tablesStates.getOpCounter !== "function") return fail("tablesStates.getOpCounter must be a function.");

    // validate information objects
    if (!("tables" in tablesInformation)) return fail("No tables information found in tablesInformation.");
    if (!(("views" in tableData) && ("bases" in tableData))) return fail("No views or bases information found in tableData.");

    // guard options and cfg
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    // guard the cfg parameter and its sub-objects to avoid errors 
    cfg = isObject(cfg) ? cfg : {};
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    cfg.events = isObject(cfg.events) ? cfg.events : {};
    cfg.eventsHierarchy = isObject(cfg.eventsHierarchy) ? cfg.eventsHierarchy : {};
    cfg.hierarchy = isObject(cfg.hierarchy) ? cfg.hierarchy : {};
    
    // get the bindInputWritingEnabled parameter from the cfg.dynamics, default to false if not defined or not a boolean.
    let bindInputWritingEnabled = isBoolean(cfg.dynamics.bindInputWritingEnabled) ? cfg.dynamics.bindInputWritingEnabled : true;

    // get the field input from the renderer to get the id
    let fieldInputId = cfg.render.fieldInput?.id;
    // check if string
    if (!isString(fieldInputId)) return fail("No valid fieldInput id found in cfg.render.fieldInput.");
    // trim for safety and check non-empty
    fieldInputId = fieldInputId.trim();
    // check the length 
    if (fieldInputId.length === 0) return fail("fieldInput id in cfg.render.fieldInput must be a non-empty string.");
    // This is the switch between `cfg.events` and `cfg.eventsHierarchy`.
    // If the rendered field-input id is a key in `cfg.hierarchy`, the input was
    // created as part of the hierarchy and gets hierarchy-specific callbacks.
    const isHierarchyFieldInput = Object.prototype.hasOwnProperty.call(cfg.hierarchy, fieldInputId);

    // get the fieldInput element and check it
    const fieldInputElement = document.getElementById(fieldInputId);
    if (!fieldInputElement || !(fieldInputElement instanceof HTMLElement)) {
        return fail(`No element found with id "${fieldInputId}" or element is not an HTML element.`);
    }

    // optional input-writing binder
    if (bindInputWritingEnabled) {
        try {

            // get the field input input using the selector defined in the dynamics configuration for the field input.
            let { 
                fieldInputInput = {} 
            } = cfg.dynamics;
            
            // validate it 
            fieldInputInput = isObject(fieldInputInput) ? fieldInputInput : {};

            // get the input selector from the cfg.dynamics, if it is not defined, try to query it from input. 
            const inputSelector = isNonEmptyString(fieldInputInput.selector)
                ? fieldInputInput.selector.trim()
                : "input";

            // get the input element from the selector querying the field input element and check if it is an input element.
            const inputElement = fieldInputElement.querySelector(inputSelector);
            if (!inputElement || !(inputElement instanceof HTMLInputElement)) {
                return fail(`No input element found in fieldInput with selector "${inputSelector}".`);
            }

            // attribute checking to only make the binding once is inside the bindInputWritingToInput
            // bind the writing (to keep track of the writing itself, necessary to keep the dynamic behavior with the CrtlZ and CrtlY). 
            unwrapSync(bindInputWriting(inputElement, tablesStates, options));

        } catch (err) {
            return {
                ok: false,
                error: {
                    message: `Error in [bindFieldInput]: ${err?.message ?? "binding input writing callback."}`
                }
            };
        };
    }

    // resolve dynamics once.
    let {
        fieldInputIcon = {},
        fieldInputDropdown = {},
        fieldInput = {}
    } = cfg.dynamics;

    // quard dynamic configurations for the key elements inside the dynamics.
    fieldInputIcon = isObject(fieldInputIcon) ? fieldInputIcon : {};
    fieldInputDropdown = isObject(fieldInputDropdown) ? fieldInputDropdown : {};
    fieldInput = isObject(fieldInput) ? fieldInput : {};

    // helper function to normalize the toggleClasses.
    const normalizeClassList = (value, fallback = []) => {
        if (Array.isArray(value)) {
            return value.filter((cls) => isNonEmptyString(cls)).map((cls) => cls.trim());
        }
        if (isNonEmptyString(value)) return [value.trim()];
        return Array.isArray(fallback) ? fallback : [];
    };

    // helper function to make stable-safe tokens for data-attribute names.
    const toAttrToken = (value, fallback = "na") => {
        if (!isNonEmptyString(value)) return fallback;
        return value.trim().replace(/[^a-zA-Z0-9_-]/g, "_");
    };

    // noramalize the classes to toggle to each of the elements.
    const iconToggleClasses = normalizeClassList(fieldInputIcon?.click?.toggleClasses ?? fieldInputIcon?.toggleClasses, ["icon--rotated"]);
    const dropdownToggleClasses = normalizeClassList(fieldInputDropdown?.click?.toggleClasses ?? fieldInputDropdown?.toggleClasses, ["hidden"]);

    // get the field input selector to use for the querying from the field input.
    const fieldInputSelector = isNonEmptyString(fieldInput.selector)
        ? fieldInput.selector.trim()
        : "div.field-input";

    // get the field input icon selector 
    const iconSelector = isNonEmptyString(fieldInputIcon.selector)
        ? fieldInputIcon.selector.trim()
        : "svg";

    // get the dropdown selector
    const dropdownSelector = isNonEmptyString(fieldInputDropdown.selector)
        ? fieldInputDropdown.selector.trim()
        : "div.dropdown";

    // ensures the binder works even if the element found by id is not the wrapper itself.
    const scopedFieldInputElement = fieldInputElement.matches(fieldInputSelector)
        ? fieldInputElement
        : (fieldInputElement.closest(fieldInputSelector) || fieldInputElement);

    // attribute used to avoid binding the same field input multiple times.
    const fieldInputBoundAttr = `data-bound-field-input-${fieldInputId}`;
    if (scopedFieldInputElement.getAttribute(fieldInputBoundAttr) === "true") return {ok: true};

    // get the icon element and the dropdown element from the field input element 
    const iconElement = scopedFieldInputElement.querySelector(iconSelector);
    const dropdownElement = scopedFieldInputElement.querySelector(dropdownSelector);

    // basic icon-click dynamics for open/close.
    if (iconElement instanceof SVGElement) {
        // specific attribute to make the click binding on the icon only once.
        const iconBoundAttr = `data-bound-field-input-icon-click-${fieldInputId}`;
        if (iconElement.getAttribute(iconBoundAttr) !== "true") {
            iconElement.setAttribute(iconBoundAttr, "true");
            console.log(`icon click about to be binded`);
            iconElement.addEventListener("click", () => {               // MAYBE log the operation here as well.
                for (const className of iconToggleClasses) {
                    iconElement.classList.toggle(className);
                }

                if (dropdownElement instanceof HTMLElement) {
                    for (const className of dropdownToggleClasses) {
                        dropdownElement.classList.toggle(className);
                    }
                }
            });
            console.log(`icon click successfully binded`);
        }
    }

    // Choose which event map to process. The descriptors have the same shape in
    // both objects; only the source changes.
    const eventsConfig = isHierarchyFieldInput ? cfg.eventsHierarchy : cfg.events;
    const events = Object.keys(eventsConfig);
    if (events.length === 0) {
        scopedFieldInputElement.setAttribute(fieldInputBoundAttr, "true");
        return {ok: true};
    }

    try {
    for (const eventName of events) {
        // check if the event name is a valid event using the type helper
        if (!isValidEvent(eventName)) {
            return fail(`Invalid event "${eventName}" in cfg.events.`);
        }

        // get all the callbacks configurations for this event
        const callbackEntries = Array.isArray(eventsConfig[eventName])
            ? eventsConfig[eventName]
            : [eventsConfig[eventName]];

        // iterate over the callback configuration entries and apply the bindings
        for (const [callbackIndex, callbackConfig] of callbackEntries.entries()) {
            // if the callback configuration is not a valid object, skip it and continue with the next entry.
            if (!isObject(callbackConfig)) continue;

            // de-structure the callback configuration and check the required properties.
            const {
                callback,
                selector,
                key,
                args = [],
            } = callbackConfig;

            if (typeof callback !== "function") {
                return fail(`callback for event "${eventName}" must be a function.`);
            }

            if (!isNonEmptyString(selector)) {
                return fail(`selector is not valid for event "${eventName}".`);
            }

            if (!Array.isArray(args)) {
                return fail(`args for event "${eventName}" must be an array.`);
            }

            const hasArgsSpec = Object.prototype.hasOwnProperty.call(callbackConfig, "argsSpec");
            if (!hasArgsSpec && args.length > 0) {
                return fail(`argsSpec must be defined for event "${eventName}" when args is non-empty.`);
            }

            const argsSpec = hasArgsSpec ? callbackConfig.argsSpec : [];
            if (!Array.isArray(argsSpec)) {
                return fail(`argsSpec for event "${eventName}" must be an array.`);
            }

            // check if the args types correspond to the argsSpec indicatives
            unwrapSync(checkTypesArray(args, argsSpec, `selector "${selector}" in fieldInput "${fieldInputId}"`));

            let groupIdArgIndex = null;
            if (Object.prototype.hasOwnProperty.call(callbackConfig, "groupIdArgIndex")) {
                groupIdArgIndex = callbackConfig.groupIdArgIndex;
                if (!Number.isInteger(groupIdArgIndex) || groupIdArgIndex < 0 || groupIdArgIndex > args.length) {
                    return fail(`groupIdArgIndex for event "${eventName}" must be an integer between 0 and args.length.`);
                }
            }

            // find the elements that we have to bind the event to.
            // For hierarchy inputs, the listener is delegated from the field-input wrapper so
            // re-rendered dropdown options keep working without rebinding the whole field.
            const elementsToBind = isHierarchyFieldInput ? [scopedFieldInputElement] : Array.from(scopedFieldInputElement.querySelectorAll(selector));
            if (elementsToBind.length === 0) {
                return fail(`No elements found for selector "${selector}" inside fieldInput "${fieldInputId}".`);
            }

            for (const element of elementsToBind) {
                // checkea que el elemento sea un HTMLElement antes de intentar bindear el callback.
                if (!(element instanceof HTMLElement)) {
                    return fail(`Element found for selector "${selector}" is not a valid HTML element.`);
                }
                
                const safeKey = isNonEmptyString(key) ? key.trim() : "";
                const callbackName = isNonEmptyString(callback?.name)
                    ? callback.name.trim()
                    : "";
                const callbackIdentity = callbackName || safeKey || String(callbackIndex);
                const bindAttr = [
                    "data-bound-field-input",
                    toAttrToken(fieldInputId, "field"),
                    toAttrToken(eventName, "event"),
                    isHierarchyFieldInput ? "hierarchy" : "standard",
                    toAttrToken(callbackIdentity, "callback")
                ].join("-");

                if (element.getAttribute(bindAttr) === "true") continue;
                element.setAttribute(bindAttr, "true");

                element.addEventListener(eventName, async (e) => {
                    try {
                        const delegatedTarget = isHierarchyFieldInput
                            ? (e.target instanceof Element ? e.target.closest(selector) : null)
                            : element;

                        if (isHierarchyFieldInput) {
                            if (!(delegatedTarget instanceof HTMLElement)) return;
                            if (!scopedFieldInputElement.contains(delegatedTarget)) return;
                        }

                        // create the groupId for the event.
                        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
                        //validate the groupId
                        if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");

                        // Hierarchy callbacks must see the parent value after the
                        // dropdown click has written it into the input.
                        if (isHierarchyFieldInput && eventName === "click" && !(iconElement instanceof SVGElement && delegatedTarget === iconElement)) {
                            unwrapSync(onClickDropdownMenuInputField(e, tablesStates, groupId, cfg));
                        }

                        const groupIdIndex = Number.isInteger(groupIdArgIndex) ? groupIdArgIndex : args.length;
                        const enrichedArgs = [
                            ...args.slice(0, groupIdIndex),
                            groupId,
                            ...args.slice(groupIdIndex)
                        ];

                        await unwrapEventListenerCallback(callback(e, ...enrichedArgs));

                        // Keep the existing standard-input behavior: the custom
                        // callback runs first, then the dropdown writes the value.
                        if (!isHierarchyFieldInput && eventName === "click" && !(iconElement instanceof SVGElement && element === iconElement)) {
                            unwrapSync(onClickDropdownMenuInputField(e, tablesStates, groupId, cfg));
                        }
                    } catch (err) {
                        console.error(
                            `Error caught in [bindFieldInput] listener for event "${eventName}" on selector "${selector}" in fieldInput "${fieldInputId}": ${err?.message ?? "Unknown error."}`
                        );
                    };
                });
            }
        }
    }
    } catch (err) {
    return {
        ok: false,
        error: {
            message: `Error caught in [bindFieldInput]: ${err?.message ?? "binding events to field input."}`
        }
    };
    }

    scopedFieldInputElement.setAttribute(fieldInputBoundAttr, "true");

    return {ok: true};
    }
