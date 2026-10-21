import {unwrapSync} from "../../utils.js";
import { 
    addClassToElement,
    removeClassFromElement,
} from "../../utilities/render_utilities.js";
import {isNumeric, isString, isNonEmptyString, isObject} from "../../utilities/type_utilities.js";
import {makeToggleClassOp, makeRemoveClassOp} from "../../operations/generation/class_ops.js"; 
import {makeLogTextContentOp, makeRemoveTextContentOp} from "../../operations/generation/visual_ops.js";

export async function validateDatabaseTablesManagementAccess() {
    const result = await window.api.validateUserDatabaseTablesMod("employees");
    if (!result?.ok) {
        console.error(result?.error?.message ?? "Could not validate database tables management access.");
        return false;
    }

    return result.data === true;
}

/**
 * Callback to toggle the 'selected' (selectClassName) class to the navigation item clicked. 
 * Callback to toggle the 'hidden' (hideClassName) class to the containers that are not the one to show.
 * 
 * Callback has to be applied the the navigation items in the sidebar menu.
 * 
 * Allows for an SPA-like behavior in the menu, where when a navigation item is clicked, it shows the corresponding container and hides the others. It also toggles a class to the selected navigation item for styling purposes.
 * 
 * @param {MouseEvent} e mouse event (contains the clicked element via 'target' property).
 * @param {HTMLElement} sidebarContainer sidebar container that has the navigation items. This is used to get all the navigation items and hide the containers that are not the one to show.
 * @param {HTMLElement} contentContainer container that holds the content sections corresponding to the navigation items.
 * @param {Object} navigationDict object that contains the id of the navigation items as keys and the container to show (card menus) as a value. 
 * @param {Array<string>} containerClassesSkipQuerying array of class names to skip when querying the content container. This is useful to avoid selecting containers that are not part of the navigation logic, such as top bars (sun and moon, etc...), modals, etc. The function will skip any container that has any of the classes in this array when trying to find the currently selected content container to hide it.
 * @param {string} selectClassName name of the class we are going to toggle to the selected navigation item.
 * @param {string} hideClassName name of the class we are going to toggle to the containers we want to show or hide.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export function onClickSidebarItem(e, sidebarContainer, contentContainer, navigationDict, containerClassesSkipQuerying = [], selectClassName = "selected", hideClassName = "hidden"){

    // helper to fail the return
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickSidebarItem]: ${msg?? "Unknown error."}`}});

    console.log("entered the card sidebar callback");

    // de-structure the navigationDict 
    let {
        sidebarElementId,       // actually not very useful cause it is the same as the e.target.id (applied by the binder)
        sidebarContainerId, 
        contentContainerId, 
        contentId
    } = navigationDict || {};

    // validate strings and trim for safety
    if (!sidebarElementId || typeof sidebarElementId !== "string") return fail("sidebarElementId must be a non-empty string.");
    if (!sidebarContainerId || typeof sidebarContainerId !== "string") return fail("sidebarContainerId must be a non-empty string.");
    if (!contentContainerId || typeof contentContainerId !== "string") return fail("contentContainerId must be a non-empty string.");
    if (!contentId || typeof contentId !== "string") return fail("contentId must be a non-empty string.");

    // trim for safety
    sidebarElementId = sidebarElementId.trim();
    sidebarContainerId = sidebarContainerId.trim();
    contentContainerId = contentContainerId.trim();
    contentId = contentId.trim();

    // validate containers
    if (!sidebarContainer || !(sidebarContainer instanceof HTMLElement)) return fail("sidebarContainer must be an HTML element.");
    if (!contentContainer || !(contentContainer instanceof HTMLElement)) return fail("contentContainer must be an HTML element.");

    // guard class names
    selectClassName = typeof selectClassName === "string" && selectClassName.trim() ? selectClassName.trim() : "selected";
    hideClassName = typeof hideClassName === "string" && hideClassName.trim() ? hideClassName.trim() : "hidden";
    containerClassesSkipQuerying = Array.isArray(containerClassesSkipQuerying) ? containerClassesSkipQuerying.filter(cls => typeof cls === "string" && cls.trim().length > 0).map(cls => cls.trim()) : [];
    
    try{
        // get thes selected items in the sidebar container (should be only one).
        const currentlySelectedNavItems = sidebarContainer.querySelectorAll(`.nav__item.${selectClassName}`);
        console.log(`Currently selected navigation items in the sidebar:`);
        console.log(currentlySelectedNavItems);
        const contentQuery = `:scope > div:not(.${hideClassName})${containerClassesSkipQuerying.map(cls => `:not(.${cls})`).join("")}`;
        console.log(`Query string for currently selected content container: ${contentQuery}`);
        const currentlySelectedContentContainer = contentContainer.querySelector(`:scope > div:not(.${hideClassName})${containerClassesSkipQuerying.map(cls => `:not(.${cls})`).join("")}`);

        // get the element that was clicked (supports clicks on child icon/text nodes).
        const rawTarget = e?.target;
        if (!rawTarget || !(rawTarget instanceof Element)) return fail("element must be an HTML element.");

        const element = rawTarget.closest(".nav__item");
        if (!element || !(element instanceof HTMLElement)) return fail("No sidebar navigation item was clicked.");

        // get the id of the sidebar element clicked
        let rawTargetId = element.id;
        // check it 
        if (!rawTargetId || typeof rawTargetId !== "string") return fail("The clicked element must have a non-empty string id.");
        // trim it for safety
        const targetId = rawTargetId.trim();

        // make variables for the navigation items selected and container that is not hidden.
        let navItemSelected, contentContainerNotHidden; 
        // make a general flag variable to check if there is an already selected navigation item and content container.
        let navItemSelectedFlag = false;
        let contentShowingFlag = false; 
        
        // check if there are selected sidebar items
        if (currentlySelectedNavItems.length === 1){
            navItemSelectedFlag = true;
            navItemSelected = currentlySelectedNavItems[0];
        } 
        else if (currentlySelectedNavItems.length > 1) return fail("There should not be more than one selected navigation items. Please check the sidebar container for errors.");

        // check if there is a non-hidden content container
        if (currentlySelectedContentContainer){
            contentShowingFlag = true;
            contentContainerNotHidden = currentlySelectedContentContainer;
        } 

        // if there is a selected navigation item and content container, we check if it is the same as the one corresponding to the navigation item click.
        if (navItemSelectedFlag && contentShowingFlag) {
            // get the id's from the navidation item id and the content container not hidden.
            const selectedNavItemId = navItemSelected.id;
            const selectedContentId = contentContainerNotHidden.id;

            console.log(`Selected navigation item id: ${selectedNavItemId}, Selected content container id: ${selectedContentId}, Clicked navigation item id: ${targetId}, Content container to show id: ${contentId}`);

            // if the selected item has the same id as the one clicked, we don't make modifications in the UI.
            if (selectedNavItemId === targetId && selectedContentId === contentId) {
                return {ok: true};
            }

            else if ((selectedNavItemId === targetId && selectedContentId !== contentId) || (selectedNavItemId !== targetId && selectedContentId === contentId)){
                return fail("There is an inconsistency between the selected navigation item and the content container showing. Please check the sidebar and content containers for errors.");
            }

            // toggle the selected to the currently selected navigation item. (remove the selected)
            unwrapSync(removeClassFromElement(navItemSelected, selectClassName));
            // toggle the hidden class to the content container not hidden. (add the hidden)
            unwrapSync(addClassToElement(contentContainerNotHidden, hideClassName));
        }

        // get the container we need to toggle the class to the navigation item clicked and the content container to show.
        const contentContainerToShow = document.getElementById(contentId);
        // validate the container.
        if (!contentContainerToShow || !(contentContainerToShow instanceof HTMLElement)) return fail(`No content container found with id "${contentId}". Please check the content container id in the navigationDict.`);

        // now toggle the selected class to the navigation sidebar element. (add the selected)
        unwrapSync(addClassToElement(element, selectClassName));
        // toggle the hidden class to the content container to show. (remove the hidden)
        unwrapSync(removeClassFromElement(contentContainerToShow, hideClassName));

     }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickSidebarItem]: ${err?.message ?? "During the hiding and unselection of selected containers."}`
            }
        }; 
    }; 

    return {ok: true};

}; 



/**
 * Callback to toggle the 'selected' class to corresponding item of the sidebar menu when a card item is clicked.
 * Callback to toggle the 'hidden' class to the containers that are not the one to show. 
 * 
 * Callback has to be applied to the card items on the menu.
 * 
 * Allows for an SPA-like behavior in the menu, where when a card item is clicked, it shows the corresponding container and hides the others. It also toggles a class to the corresponding navigation item in the sidebar for styling purposes.
 * 
 * @param {MouseEvent} e mouse event (contains the clicked element via 'target' property).
 * @param {HTMLElement} sidebarContainer sidebar container that has the navigation items. This is used to get all the navigation items and hide the containers that are not the one to show.
 * @param {HTMLElement} contentContainer container that holds the content sections corresponding to the navigation items.
 * @param {Object} navigationDict object that contains the id of the navigation items as keys and the container to show (card menus) as a value. 
 * @param {string} selectClassName name of the class we are going to toggle to the selected navigation item.
 * @param {string} hideClassName name of the class we are going to toggle to the containers we want to show or hide.
 * @param {Array<string>} containerClassesSkipQuerying array of class names to skip when querying the content container. This is useful to avoid selecting containers that are not part of the navigation logic, such as top bars (sun and moon, etc...), modals, etc. The function will skip any container that has any of the classes in this array when trying to find the currently selected content container to hide it.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export function onClickSPACardItem(e, sidebarContainer, contentContainer, navigationDict, containerClassesSkipQuerying = [], selectClassName = "selected", hideClassName = "hidden"){

    // helper to fail the return 
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickSPACardItem]: ${msg?? "Unknown error."}`}});

    // guard the selected and hide class names
    selectClassName = typeof selectClassName === "string" && selectClassName.trim() ? selectClassName.trim() : "selected";
    hideClassName = typeof hideClassName === "string" && hideClassName.trim() ? hideClassName.trim() : "hidden";

    // check sidebarContainer as an HTML Element.
    if (!sidebarContainer || !(sidebarContainer instanceof HTMLElement)) return fail("sidebarContainer must be an HTML element.");
    // check the content container
    if (!contentContainer || !(contentContainer instanceof HTMLElement)) return fail("contentContainer must be an HTML element.");

    // binder passes the clicked element as `e`; keep event fallback for compatibility.
    const rawTarget = (e instanceof Element) ? e : e?.target;
    if (!rawTarget || !(rawTarget instanceof Element)) return fail("element must be an HTML element.");

    // check navigationDict as an object
    if (!isObject(navigationDict)) return fail("navigationDict must be an object.");

    // de-structure the navigationDict
    let {
        cardId,                     // actually not very useful cause it is the same as the e.target.id (applied by the binder)
        sidebarElementId, 
        sidebarContainerId, 
        contentContainerId, 
        contentId        
    } = navigationDict || {};

    // validate strings and trim for safety
    if (!cardId || typeof cardId !== "string") return fail("cardId must be a non-empty string.");
    if (!sidebarElementId || typeof sidebarElementId !== "string") return fail("sidebarElementId must be a non-empty string.");
    if (!sidebarContainerId || typeof sidebarContainerId !== "string") return fail("sidebarContainerId must be a non-empty string.");
    if (!contentContainerId || typeof contentContainerId !== "string") return fail("contentContainerId must be a non-empty string.");
    if (!contentId || typeof contentId !== "string") return fail("contentId must be a non-empty string.");

    // trim for safety
    cardId = cardId.trim();
    sidebarElementId = sidebarElementId.trim();
    sidebarContainerId = sidebarContainerId.trim();
    contentContainerId = contentContainerId.trim();
    contentId = contentId.trim();

    // check the length
    if (cardId.length === 0) return fail("cardId must be a non-empty string.");
    if (sidebarElementId.length === 0) return fail("sidebarElementId must be a non-empty string.");
    if (sidebarContainerId.length === 0) return fail("sidebarContainerId must be a non-empty string.");
    if (contentContainerId.length === 0) return fail("contentContainerId must be a non-empty string.");
    if (contentId.length === 0) return fail("contentId must be a non-empty string.");

    // guard the containerClasses and filter it for valid strings.
    containerClassesSkipQuerying = Array.isArray(containerClassesSkipQuerying) ? containerClassesSkipQuerying.filter(cls => typeof cls === "string" && cls.trim().length > 0).map(cls => cls.trim()) : [];

    // get the currently selected items in the sidebar container (should be only one).
    const currentlySelectedNavItems = sidebarContainer.querySelectorAll(`.nav__item.${selectClassName}`);
    const queryString = `:scope > div:not(.${hideClassName})${containerClassesSkipQuerying.map(cls => `:not(.${cls})`).join("")}`;
    console.log(`Query string for currently selected content container: ${queryString}`);
    const currentlySelectedContentContainer = contentContainer.querySelector(`:scope > div:not(.${hideClassName})${containerClassesSkipQuerying.map(cls => `:not(.${cls})`).join("")}`);

    try{
        // get the sidebar and content containers that should be activated for this card.
        const navItemToSelect = document.getElementById(sidebarElementId);
        const contentContainerToShow = document.getElementById(contentId);

        if (!navItemToSelect || !(navItemToSelect instanceof HTMLElement)) return fail(`No sidebar item found with id "${sidebarElementId}".`);
        if (!contentContainerToShow || !(contentContainerToShow instanceof HTMLElement)) return fail(`No content container found with id "${contentId}". Please check the content container id in the navigationDict.`);

        // check if there are selected sidebar items
        if (currentlySelectedNavItems.length === 1){
            // get the selected navigation item
            const navItemSelected = currentlySelectedNavItems[0];

            // get the id's from the navidation item id and the content container not hidden.
            const selectedNavItemId = navItemSelected.id;
            const selectedContentId = currentlySelectedContentContainer?.id;

            // if the selected item has the same id as the one clicked, we don't make modifications in the UI.
            if (selectedNavItemId === sidebarElementId && selectedContentId === contentId) {
                console.log("Entered here");
                return {ok: true};
            }
            if ((selectedNavItemId === sidebarElementId && selectedContentId !== contentId) || (selectedNavItemId !== sidebarElementId && selectedContentId === contentId)) {
                return fail("There is an inconsistency between the selected navigation item and the content container showing. Please check the sidebar and content containers for errors.");
            }

            // toggle the selected to the currently selected navigation item. (remove the selected)
            unwrapSync(removeClassFromElement(navItemSelected, selectClassName));
            // toggle the hidden class to the content container not hidden. (add the hidden)
            if (currentlySelectedContentContainer && currentlySelectedContentContainer instanceof HTMLElement) {
                console.log(`Yes, this should be like this, container to hide: ${currentlySelectedContentContainer.id}`);
                unwrapSync(addClassToElement(currentlySelectedContentContainer, hideClassName));
            }

        } 
        else if (currentlySelectedNavItems.length > 1) return fail("There should not be more than one selected navigation items. Please check the sidebar container for errors.");

        // now toggle the selected class to the navigation sidebar element. (add the selected)
        unwrapSync(addClassToElement(navItemToSelect, selectClassName));
        // toggle the hidden class to the content container to show. (remove the hidden)
        unwrapSync(removeClassFromElement(contentContainerToShow, hideClassName));

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickCardItem]: ${err?.message ?? "During the hiding and unselection of selected containers."}`
            }
        };
    };
    
    return {ok: true};
}


/**
 * Function to handle the click event on a card item and redirect to the specified URL.
 * 
 * @param {Mousevent} e mouse event (contains the clicked element via 'target' property). 
 * @param {String} targetURL URL to redirect to when the card is clicked. 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function onClickRedirectCardItem(e, targetURL){
    // validate the urls 
    const target = e?.target;

    // check if the target is an HTML element
    if (!target || !(target instanceof Element)) return {ok: false, error: {message: "The clicked element must be an HTML element (card)."}};

    // try the redirect.
    try{
        window.location.replace(targetURL);
    }catch(err){
        console.log('Error Redirecting to:', targetURL);
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickRedirectCardItem]: ${err?.message ?? "Unknown error."}`
            }
        }
    }
    console.log('Redirecting to:', targetURL);

    return {ok: true};
};