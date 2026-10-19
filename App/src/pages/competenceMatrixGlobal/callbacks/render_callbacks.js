import {fail, failCatch, unwrap, unwrapSync, joinArrayElements } from "../../../functions/utils.js";
import {
    isNonEmptyString,
    isObject, 
    isString,
    isTabulatorGrid,
    isNumericLike
} from "../../../functions/utilities/type_utilities.js";


/**
 * Function to render the column selection menu for the filtering.
 *
 * Function generates the checkboxes for the column selection.
 * Function does not mutate the DOM or renders anything is the visibleCols array is empty (just returns {ok: true}).
 *
 * @param {Array} columnList List with the columns that we want to put in the menu.
 * @param {String} containerId Id of the container that will include the dropdown menu.
 * @param {object[]} classesMenu Plain object with an array per field. []
 * @returns {object} {ok: true/false, error: {message: ``}, data: }} + DOM rendering and mutation of the column checkbox in the dropdown menu.
 */
export function renderHTMLCheckboxColumnSelector(columnList, containerId, classesMenu = {}, baseLabelIdentifier= 'checkbox-input') {
    // Validate column list
    if (!Array.isArray(columnList)) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "columnList" must be a string.`}};

    // Validate container ID
    if (!containerId || typeof containerId !== 'string') return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "containerId" must be a string.`}};
    if (containerId.length === 0) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "containerId" must be a non-empty string.`}};

    if (!isNonEmptyString(baseLabelIdentifier)) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "baseLabelIdentifier" must be a non-empty string.`}};

    // get the container menu element from the DOM.
    const containerMenu = document.getElementById(containerId);
    if (!(containerMenu instanceof HTMLElement) ) return {ok: false, error: {message: `Error in [renderHTMLCheckboxColumnSelector]: "containerMenu" must be an HTMLElement from the DOM.` }};

    // columnList filter so that _id and _search are not included.
    columnList = columnList.filter(c => c !== "_id" && c !== "_search");

    // if the columnlist is empty, there is nothing to render, return and don't mutate the DOM.
    if (columnList.length === 0) return {ok: true};

    // guard classes object
    classesMenu = isObject(classesMenu) ? classesMenu : {};

    // Extract CSS classes
    const cssDiv = Array.isArray(classesMenu?.["div"])   ? joinArrayElements(classesMenu["div"])   : "";
    const cssLabel = Array.isArray(classesMenu?.["label"]) ? joinArrayElements(classesMenu["label"]) : "";

    // Clear previous menu content
    containerMenu.innerHTML = "";

    // Build each checkbox entry
    for (const col of columnList) {

    // <div class="checkbox">
    const div = document.createElement("div");
    if (cssDiv) div.className = cssDiv;

    // <label class="col-option">
    const label = document.createElement("label");
    if (cssLabel) label.className = cssLabel;

    // <input type="checkbox" data-col="xxx" checked>
    const input = document.createElement("input");
    input.type = "checkbox";
    input.checked = true;
    input.id = `${baseLabelIdentifier}-${col}`;
    input.dataset.col = col;

    // Attach input + text to label
    label.appendChild(input);
    label.appendChild(document.createTextNode(" " + col));

    // Attach to wrapper div
    div.appendChild(label);

    // Append into container menu
    containerMenu.appendChild(div);
    }

    return {ok: true};
};


