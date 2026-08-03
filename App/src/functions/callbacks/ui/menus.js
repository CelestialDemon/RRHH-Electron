import * as utils from '../../utils.js';
import * as themeUtils from '../../utilities/theme_utilities.js';
import { unwrapSync } from '../../utils.js';

/**
 * Script just for UI purposes and dynamics of elements.
 * 
 * The idea of this is to load all of "UI only" callbacks of the elements. 
 * 
 * 
 */



/**
 * Function to load the dynamics of the appearance of the columns menu from the toolbar.
 * Function should rotate the icon of the right triangle.
 * Function should also make the submenu appear to show the columns in checklists
 * (The loading of the columns and rendering will be done appart from this function, this is just pure dynamics).
 * 
 * 
 * @param {MouseEvent} e mouse event.
 * @param {String} buttonId id of the button. 
 * @param {String} menuId id of the menu that contains the columns on it.
 * @param {String} arrowSelector class of the icon. We will query the element from this name specifically.
 * @returns mutates the DOM and toggles the class 'hidden' to the menu element.
 */
export function onColumnsMenuClick(e, buttonId, menuId, arrowSelector = '.icon--triangle-right') {
  
    if (e?.stopPropagation) e.stopPropagation();

    const btn = document.getElementById(buttonId);
    const menu = document.getElementById(menuId);

    if (!btn) return {ok: false, error: {message: `Error in [onColumnsMenuClick]: buttonId must be the id of an element of the DOM.`}};
    if (!menu) return {ok: false, error: {message: `Error in [onColumnsMenuClick]: menuId must be the id of an element of the DOM.`}};

    menu.classList.toggle('hidden');

    const arrow = btn.querySelector(arrowSelector);
    if (arrow) arrow.classList.toggle('icon--rotated');

    const expanded = menu.classList.contains('hidden') ? 'false' : 'true';
    btn.setAttribute('aria-expanded', expanded);
    
    return {ok: true}; 
}




/**
 * Function to make the load dropdown menu from the load icon.
 * Function should open the load dropdown menu with the loading selection.
 * Function should close the download dropdown menu with the downloading selection. 
 * (Some elements from submenus can also use this callback if they have submenus on the submenus).
 * 
 * onClickLoadIcon and onClickDownloadIcon are coexhistent, meaning that to apply them we should have
 * both a load and a download icon. This part is crucial.
 *  
 * @param {MouseEvent} e Mouse event 
 * @param {String} loadButtonId id of the load button.
 * @param {String} downloadButtonId id of the download button.
 * @returns adds 'hidden' class to the elements.
 */
export function onClickLoadIcon(e, loadButtonId, downloadButtonId) {

    if (e?.stopPropagation) e.stopPropagation(); 
    
    // get load and download elements from their ids
    const loadBtn = document.getElementById(loadButtonId);
    const downloadBtn = document.getElementById(downloadButtonId); 
    
    // check elements
    if (!loadBtn || !(loadBtn instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickLoadIcon]: loadButtonId must be the id of an element of the DOM.`}};
    if (!downloadBtn || !(downloadBtn instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickLoadIcon]: downloadButtonId must be the id of an element of the DOM.`}};

    // get dropdownmenus of both icons
    const menuLoad = loadBtn.querySelector('.dropdown'); 
    const menuDownload = downloadBtn.querySelector('.dropdown'); 
    
    // check the dropdown menus of both icons
    if (!menuLoad || !(menuLoad instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickLoadIcon]: loadButtonId does not have a dropdown menu in the DOM.`}};
    if (!menuDownload || !(menuDownload instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickLoadIcon]: downloadButtonId does not have a dropdown menu in the DOM.`}};
    
    // toggle the hidden class to the load dropdown menu
    menuLoad.classList.toggle('hidden'); 
    
    // if the download menu is showing off, we hide it adding 'hidden' class to the element.
    if (!menuDownload.classList.contains('hidden')) menuDownload.classList.add('hidden');

    return {ok: true}; 
}


/**
 * Function to make the load dropdown menu from the load icon.
 * Function should open the load dropdown menu with the loading selection.
 * (Some elements from submenus can also use this callback if they have submenus on the submenus).
 * 
 * onClickLoadIconWithoutDownloadIcon can live alone, making it possible to have a load icon and not a download one.
 *  
 * @param {MouseEvent} e Mouse event 
 * @param {String} loadButtonId id of the load button.
 * @returns adds 'hidden' class to the dropdown menu for the loading.
*/
export function onClickLoadIconWithoutDownloadIcon(e, loadButtonId){

    if (e?.stopPropagation) e.stopPropagation(); 
    
    // get the load button from the loadButtonId 
    const loadBtn = document.getElementById(loadButtonId);

    // check the loadBtn element
    if (!loadBtn || !(loadBtn instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickLoadIconWithoutDownloadIcon]: loadButtonId must be the id of an element of the DOM.`}};
    
    // get the dropdown menu from the load icon.
    const menuLoad = loadBtn.querySelector('.dropdown');

    // check the menuLoad element
    if (!menuLoad || !(menuLoad instanceof HTMLELement)) return {ok: false, error: {message: `Error in [onClickLoadIconWithoutDownloadIcon]: loadButtonId does not have a dropdown menu in the DOM.`}};

    // toggle the hidden class to the dropdown menu
    menuLoad.classList.toggle('hidden'); 
    
    return {ok: true};
}



/**
 * Function to make the download dropdown menu from the main icon.
 * Function should open the download dropdown menu with the downloading selection.
 * Function should close the load dropdown menu with the loading selection. 
 * (Some elements from submenus can also use this callback if they have submenus on the submenus).
 * 
 * onClickLoadIcon and onClickDownloadIcon are coexhistent, meaning that to apply them we should have
 * both a load and a download icon. This part is crucial.
 *  
 * @param {MouseEvent} e Mouse event 
 * @param {String} loadButtonId id of the load button.
 * @param {String} downloadButtonId id of the download button.
 * @returns adds 'hidden' class to the elements.
 */
export function onClickDownloadIcon(e, downloadButtonId, loadButtonId) {

    if (e?.stopPropagation) e.stopPropagation();

    // get the load and download buttons
    const downloadBtn = document.getElementById(downloadButtonId);
    const loadBtn = document.getElementById(loadButtonId);

    // check the load and download elements
    if (!loadBtn || !(loadBtn instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickDownloadIcon]: loadButtonId must be the id of an element of the DOM.`}};
    if (!downloadBtn || !(downloadBtn instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickDownloadIcon]: downloadButtonId must be the id of an element of the DOM.`}};

    // get the dropdown menus of both icons
    const menuDownload = downloadBtn.querySelector('.dropdown');
    const menuLoad = loadBtn.querySelector('.dropdown');

    // check the dropdown menus of the icons
    if (!menuLoad || !(menuLoad instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickDownloadIcon]: loadButtonId does not have a dropdown menu in the DOM.`}};
    if (!menuDownload || !(menuDownload instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickDownloadIcon]: downloadButtonId does not have a dropdown menu in the DOM.`}};

    // toggle the hiden class to the menuDownload menu
    menuDownload.classList.toggle('hidden');

    // if menuLoad is showing of, add 'hidden' class to hide it
    if (!menuLoad.classList.contains('hidden')) menuLoad.classList.add('hidden');

    return {ok: true};
}


/**
 * Function to make the load dropdown menu from the download icon.
 * Function should open the load dropdown menu with the loading selection.
 * (Some elements from submenus can also use this callback if they have submenus on the submenus).
 * 
 * onClickDownloadIconWithoutLoadIcon can live alone, making it possible to have a load icon and not a download one.
 *  
 * @param {MouseEvent} e Mouse event 
 * @param {String} downloadButtonId id of the download button.
 * @returns adds 'hidden' class to the dropdown menu for the loading.
*/
export function onClickDownloadIconWithoutLoadIcon(e, downloadButtonId) {

    if (e?.stopPropagation) e.stopPropagation();

    // get the download button element
    const downloadBtn = document.getElementById(downloadButtonId);
    
    // check the download button
    if (!downloadBtn || !(downloadBtn instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickDownloadIconWithoutLoadIcon]: downloadButtonId must be the id of an element of the DOM.`}};

    // get the download menu that goes underneath the button
    const menuDownload = downloadBtn.querySelector('.dropdown');

    // check menu download
    if (!menuDownload || !(menuDownload instanceof HTMLElement)) return {ok: false, error: {message: `Error in [onClickDownloadIconWithoutLoadIcon]: downloadButtonId does not have a dropdown menu in the DOM.`}}; 

    // if there is a dropdown menu assigned to the downloadButton, then toggle hidden class to make it appear/disappear.
    menuDownload.classList.toggle('hidden');

    return {ok: true};
}


/**
 * Function to toggle the hidden class on the sun and moon icons for the light/dark mode change.
 * Function expects that one of the icons is hidden and the other one is showing. 
 * Function also expects that both icons are in the DOM and they are identified by their ids.
 * 
 * @param {MouseEvent} e Mouse event
 * @param {String} sunIconId id of the sun icon element in the DOM.
 * @param {String} moonIconId id of the moon icon element in the DOM.
 * @param {Number} delayMs delay in ms that we want to give to the element that shows off.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response to unwrap with Sync.
 */
export function onClickThemeIcon(e, oppositeElement, oppositeTheme, hiddenClass, delayMs) {
    // helper for fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickThemeIcon]: ${msg ?? 'Unknown error'}`}});
    
    // stop propagation to avoid triggering other click handlers. 
    e?.stopPropagation?.();

    // get the target element from the click event
    const targetElement = e?.currentTarget || e?.target;
    // check the target element
    if (!targetElement || !(targetElement instanceof HTMLElement)) return fail(`Could not determine the target element from the click event.`);

    // check if the opposite element is hidden at the beginning of the function. 
    if (!oppositeElement.classList.contains(hiddenClass)) return fail(`The opposite element should be hidden at the beginning of the function. Please check the initial state of the icons.`);
    if (targetElement.classList.contains(hiddenClass)) return fail(`The target element should be showing at the beginning of the function. Please check the initial state of the icons.`);

    // set the new theme and make the icon appearing disappearing animation. 
    try{
        // set the theme 
        unwrapSync(themeUtils.setTheme(oppositeTheme));
        // toggle the icon to disappear
        targetElement.classList.add(hiddenClass);
        // toggle the icon to appear with a small delay
        window.setTimeout(() => oppositeElement.classList.remove(hiddenClass), delayMs);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickThemeIcon] when trying to set the theme: ${err?.message ?? 'Unknown error.'}`
            }
        }; 
    }; 

    return { ok: true };
}


/**
 * Function to toggle the hidden class to the dropright menu
 * Function shows/hides a subMenu.
 * @param {MouseEvent} e mouse event
 * @param {String} selectorMenuId element that wraps the dropdown menu. 
 * @returns {object} {ok: true} or {ok: false, error: {message: ``}}
 */
export function toggleSubMenu(e, selectorMenuId) {
    e?.stopPropagation?.();

    // get the wrapper
    const wrapper = document.getElementById(selectorMenuId);
    // check wrapper
    if (!wrapper) {
    return {
        ok: false,
        error: { message: `Error in [toggleSubMenu]: Element #${selectorMenuId} not found.` }
    };
    }
    // get the dropright submenu
    const submenu = wrapper.querySelector('.dropright');
    // check submenu
    if (!submenu) {
    return {
        ok: false,
        error: { message: `Error in [toggleSubMenu]: No .dropright submenu inside #${selectorMenuId}.` }
    };
    }
    // toggle 'hidden' class to the submenu
    submenu.classList.toggle('hidden');
    
    return { ok: true };
};


/**
 * Function to stop propagation and closes the closest menu container.
 * Function to hide the container dropdown after a click inside a dropwdown/dropright element. 
 * @param {MouseEvent} e mouse event
 * @param {string} selector selector of the container that we want to hide after the click.
 * 
 * Usage: selector click inside dropdown/dropright.
 * Expects:
 *  - selector: css selector for menu container to close (default: 'div.dropdown')
 */
export function onCloseClosestMenu(e, selector = 'div.dropdown') {
  
    if (e?.stopPropagation) e.stopPropagation();

    // get the closest menu
    const menu = e.target?.closest?.(selector);
    
    // if the menu is not hidden, just toggle the 'hidden' class to it
    if (menu && !menu.classList.contains('hidden')) menu.classList.add('hidden');

    return {ok: true};
}


/**
 * Function to stop propagation and close all the parent dropdown menus of an element.
 * Function used when we want to close multiple dropwnmenus like:
 * - load
 * -- loadCSV
 * -- loadExcel
 * -- loadDatabase
 *  --- RSA
 *  --- Stellantis
 * 
 * If we click on stellantis we want to close the --- and the -- dropdown lists.
 * 
 * @param {MouseEvent} e mouse event.
 * @param {string} selector menu type that we want to check in the DOM  
 * @returns 
 */
export function onCloseAllMenusUp(e, selector = "div.dropdown") {
  if (e?.stopPropagation) e.stopPropagation();

  // get the element that we clicked
  let el = e?.target;

  // iterate and get the div.dropdown menu that contains the element.
  while (el && el instanceof Element) {
    // get the dropdown menu
    const menu = el.closest?.(selector);
    // break if no menu
    if (!menu) break;

    // add the 'hidden' class
    menu.classList.add("hidden");

    // jump above this menu to keep searching for parent menus and update the 'el' variable 
    // to keep iteration properly
    el = menu.parentElement;
  }

  return { ok: true };
}


/**
 * 
 * Function sets the header of a table in the toolbar, getting the name from the columns of the table.
 * Function checks also if the tables has an abbreviation in the 'tablesInformation' variable.
 * 
 * Conditions for proper working:
 * 1. Header of the table should have `toolbarHeader${tableId}` as the Id of the header. 
 * 2. tablesInformation should have the table with the corresponding columns to allow the search.
 * 
 * @param {String} tableId id of the table that we want to set the table to. 
 * @param {array} columnList list with the columns of the table to check the table from the columnNames.
 * @param {object} tablesInformation object result from the JSON reading of tables_info.json
 * @returns mutates the DOM.
 */
export function calculateSetToolbarHeader(tableId, columnList, tablesInformation) {
    // check tableId
    if (typeof tableId !== "string" || tableId.trim().length === 0) {
        return { ok: false, error: { message: "Error in [calculateSetToolbarHeader]: tableId must be a non-empty string." } };
    }

    // check columnList
    if (!Array.isArray(columnList) || columnList.length === 0) {
        return { ok: false, error: { message: "Error in [calculateSetToolbarHeader]: columnList must be a non-empty array." } };
    }

    // check tablesInformation
    if (!tablesInformation || typeof tablesInformation !== "object" || Array.isArray(tablesInformation) || Object.keys(tablesInformation).length === 0) {
        return { ok: false, error: { message: "Error in [calculateSetToolbarHeader]: tablesInformation must be a non-empty object." } };
    }

    // find table name
    let tableName;
    try {
        tableName = utils.unwrapSync(utils.getTableNameFromColumns(columnList, tablesInformation));
    } catch (err) {
        return { ok: false, error: { message: `Error in [calculateSetToolbarHeader]: ${err?.message ?? "Unknown error."}` } };
    }

    if (typeof tableName !== "string" || tableName.length === 0) {
        return { ok: false, error: { message: "Error in [calculateSetToolbarHeader]: tableName is invalid." } };
    }

    // header element
    const containerHeader = document.getElementById(`toolbarHeader${tableId}`);
    if (!containerHeader) {
        return { ok: false, error: { message: `Error in [calculateSetToolbarHeader]: #toolbarHeader${tableId} not found in DOM.` } };
    }

    // alias
    const aliases = tablesInformation.aliases;
    const hasAliases = aliases && typeof aliases === "object" && !Array.isArray(aliases);

    let headerName = tableName;
    if (hasAliases) {
        const alias = utils.toAliasName(tableName, aliases);
        if (typeof alias === "string" && alias.trim().length > 0) {
            headerName = alias.trim();
        }
    // else: fallback to tableName (not an error)
    }; 

    containerHeader.textContent = `${headerName} Table`;
    return { ok: true };
}



/**
 * Sets the toolbar header title for a table.
 *
 * Conditions:
 * 1. Toolbar header element must have id `toolbarHeader${tableId}`
 * 2. tableName must exist in tablesInformation.tables as a key
 *
 * @param {string} tableId - Id of the table
 * @param {string} tableName - Resolved table name
 * @param {object} tablesInformation - Parsed tables_info.json
 * @returns {{ok: boolean, error?: {message: string}}}
 */
/**
 * Sets the toolbar header title for a table.
 *
 * Conditions:
 * 1. Toolbar header element must have id `toolbarHeader${tableId}`
 * 2. tableName must exist in tablesInformation.tables as a key
 *
 * @param {string} tableId - Id of the table
 * @param {string} tableName - Resolved table name
 * @param {object} tablesInformation - Parsed tables_info.json
 * @returns {{ok: boolean, error?: {message: string}}}
 */
export function setToolbarHeader(tableId, tableName, tablesInformation) {

    // tableId checks
    if (typeof tableId !== 'string' || tableId.trim().length === 0) {
        return {
            ok: false,
            error: { message: 'Error in [setToolbarHeader]: tableId must be a non-empty string.' }
        };
    }

    // tableName checks
    if (typeof tableName !== 'string' || tableName.trim().length === 0) {
        return {
            ok: false,
            error: { message: 'Error in [setToolbarHeader]: tableName must be a non-empty string.' }
        };
    }

    // tablesInformation.tables check
    const tables = tablesInformation?.tables;
    if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
        return {
            ok: false,
            error: { message: 'Error in [setToolbarHeader]: tablesInformation.tables must be a valid object.' }
        };
    }

    if (!Object.prototype.hasOwnProperty.call(tables, tableName)) {
        return {
            ok: false,
            error: {
            message: `Error in [setToolbarHeader]: tableName "${tableName}" does not exist in tablesInformation.tables.`
            }
        };
    }

    // DOM element
    const headerEl = document.getElementById(`toolbarHeader${tableId}`);
    if (!headerEl) {
        return {
            ok: false,
            error: { message: `Error in [setToolbarHeader]: #toolbarHeader${tableId} not found in DOM.` }
        };
    }

    // aliases (optional)
    let finalName = tableName.trim();
    const aliases = tablesInformation?.aliases;

    if (aliases && typeof aliases === 'object' && !Array.isArray(aliases)) {
        let alias;
        for (const [key, value] of Object.entries(aliases)){
            if (value === finalName){
                alias = key;
            }
            if (typeof alias === 'string' && alias.trim().length > 0) {
                finalName = alias.trim();
            }
        }
    }

    // set header
    headerEl.textContent = `${finalName} Table`;

    return { ok: true };
}
