import {unwrap, unwrapSync, unwrapEventListenerCallback} from "../../functions/utils.js";
import { isObject, isNonEmptyString } from "../../functions/utilities/type_utilities.js";
import { onClickRedirectCardItem, onClickSidebarItem, onClickSPACardItem} from "../callbacks/actions/menu_callbacks.js";
import { bindInputWriting } from "./input_binders.js";
import { onClickLogToggleClass } from "../callbacks/actions/style_callbacks.js";

/**
 * Function to bind the behaviors to the navigation items in the sidebar menu.
 * 
 * Function should check the validity of the parameters (check that sidebarContainerId is a non-empty string and elementDict is an object)
 * Function should check that all the keys (navigation items from the sidebar) and values (containers to show) are valid HTML elements in the DOM.
 * 
 * @param {String} sidebarContainerId id of the sidebar container in the DOM.
 * @param {Array<Object>} navigationDict dictionary with the sidebar navigation items as keys and the container to show as values. For example:
 * navigationDict = 
    {
        cardId?: , 
        sidebarElementId?: , 
        sidebarContainerId: , 
        contentContainerId: , 
        contentId: 
    }, 
{...}}  
]
 * @param {string} contentContainerId id of the content container in the DOM. This is used to toggle the visibility of the content when a navigation item is clicked.
 * @param {string} selectClassName name of the class we are going to toggle to the selected sidebar item.
 * @param {string} hideClassName name of the class we are going to toggle to the containers we want to hide and untoggle to the one we want to show.
 * @param {Array<string>} containerClassesSkipQuerying array of class names to skip when querying the content container. This is useful to avoid selecting containers that are not part of the navigation logic, such as top bars (sun and moon, etc...), modals, etc. The function will skip any container that has any of the classes in this array when trying to find the currently selected content container to hide it.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export function bindSidebarElement(sidebarContainerId, contentContainerId, navigationDict, containerClassesSkipQuerying = [], selectClassName = "selected", hideClassName = "hidden"){
    // helper to fail the return 
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindSidebarElement]: ${msg?? "Unknown error."}`}});

    // validate the types
    if (!Array.isArray(navigationDict)) return fail("navigationDict must be an array.");

    console.log("Entered the bindSidebarElement function with parameters"); 

    // validate the container ids
    if (!sidebarContainerId || typeof sidebarContainerId !== "string") return fail("sidebarContainerId must be a non-empty string.");
    if (!contentContainerId || typeof contentContainerId !== "string") return fail("contentContainerId must be a non-empty string.");

    // trim for safety
    sidebarContainerId = sidebarContainerId.trim();
    contentContainerId = contentContainerId.trim();

    // validate the length 
    if (sidebarContainerId.length === 0) return fail("sidebarContainerId must be a non-empty string.");
    if (contentContainerId.length === 0) return fail("contentContainerId must be a non-empty string.");

    // get the containers
    const sidebarContainer = document.getElementById(sidebarContainerId);
    const contentContainer = document.getElementById(contentContainerId);

    // validate the containers
    if (!contentContainer || !(contentContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${contentContainerId}".`);
    if (!sidebarContainer || !(sidebarContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${sidebarContainerId}".`);

    // filter the navigationDic to only those that have the sidebarContainerId and contentContainerId matching the ones in the parameters.
    const filteredNavigationDict = navigationDict.filter(navItem => navItem.sidebarContainerId === sidebarContainerId && navItem.contentContainerId === contentContainerId);

    // if the object is empty, we just return {ok: true} since there is nothing to bind.
    if (filteredNavigationDict.length === 0) return {ok: true};

    // guard the containerClasses and filter it actually
    containerClassesSkipQuerying = Array.isArray(containerClassesSkipQuerying) ? containerClassesSkipQuerying.filter(cls => typeof cls === "string" && cls.trim().length > 0).map(cls => cls.trim()) : [];

    // guard the classNames for both the selected and the hiding class.
    selectClassName = (typeof selectClassName === "string" && selectClassName.trim().length > 0) ? selectClassName.trim() : "selected";
    hideClassName = (typeof hideClassName === "string" && hideClassName.trim().length > 0) ? hideClassName.trim() : "hidden";

    try{
        // iterate over the filteredNavigationDict.
        for (const navItem of filteredNavigationDict){
            // de-structure the element to the fields
            let {
                sidebarElementId, 
                contentId 
                } = navItem;
            
            // validate the fields
            // NOTA: since the containers are being used to filter the navigationDict, we can assume that the sidebarContainerId and contentContainerId are valid and exist in the DOM, so we don't need to validate them here. We just need to validate the sidebarElementId and contentId, since they are going to be used to show or hide the containers and toggle the selected class to the sidebar item.
            if (!sidebarElementId || typeof sidebarElementId !== "string") return fail("sidebarElementId must be a non-empty string.");
            if (!contentId || typeof contentId !== "string") return fail("contentId must be a non-empty string.");

            // trim for safety
            sidebarElementId = sidebarElementId.trim();
            contentId = contentId.trim();

            // check length
            if (sidebarElementId.length === 0) return fail("sidebarElementId must be a non-empty string.");
            if (contentId.length === 0) return fail("contentId must be a non-empty string.");

            // check if the sidebarElementId, and contentId exist in the DOM as HTML elements.
            const sidebarElement = document.getElementById(sidebarElementId);
            const contentElement = document.getElementById(contentId);

            // validate them
            if (!sidebarElement || !(sidebarElement instanceof HTMLElement)) return fail(`No HTML element found with id "${sidebarElementId}".`);
            if (!contentElement || !(contentElement instanceof HTMLElement)) return fail(`No HTML element found with id "${contentId}".`);

            // bind the callback to the sidebar element.
            sidebarElement.addEventListener('click', (e) => {
                const callbackResult = onClickSidebarItem(e, sidebarContainer, contentContainer, navItem, containerClassesSkipQuerying, selectClassName, hideClassName);
                if (!callbackResult?.ok) {
                    console.error(callbackResult?.error?.message ?? "Error in [bindSidebarElement] callback execution.");
                }
            }, false);
        }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [bindSidebarElement]: ${err?.message ?? "Unknown error."}`
            }
        }
    }

    return {ok: true};
};


/**
 * Function to bind the behaviors to the navigation items in the sidebar menu that redirect to a URL. 
 * 
 * Why this function? 
 * - They want to have 4 menu pages instead of one that has all the cards, so I need to be able to redirect from the pages to these menus.
 * - The sidebar won't now be the same for all the pages, and actually, It won't be really dynamic in terms of class, BUT, I will redirect and the
 *   corresponding sidebar will already be highlighted from the HTML.
 * - The function should check the validity of the parameters (check that id's are non-empty strings and that the navigationDict is an array of objects.
 * 
 * @param {String} sidebarContainerId id of the sidebar container in the DOM.
 * @param {String} contentContainerId id of the content container in the DOM.
 * @param {Object} navigationDict object that contains all the data for the redirects.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function bindSidebarElementToURL(sidebarContainerId, contentContainerId, navigationDict){
    // helper for the function
    const functionName = `bindSidebarElementToURL`;
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg?? "Unknown error."}`}});

    if (!sidebarContainerId || typeof sidebarContainerId !== "string") return fail("sidebarContainerId must be a non-empty string.");
    if (!contentContainerId || typeof contentContainerId !== "string") return fail("contentContainerId must be a non-empty string.");
    if (!Array.isArray(navigationDict)) return fail("navigationDict must be an array.");

    // trim for safety
    sidebarContainerId = sidebarContainerId.trim();
    contentContainerId = contentContainerId.trim();

    // validate the length
    if (sidebarContainerId.length === 0) return fail("sidebarContainerId must be a non-empty string.");
    if (contentContainerId.length === 0) return fail("contentContainerId must be a non-empty string.");

    // get the container
    const sidebarContainer = document.getElementById(sidebarContainerId);
    if (!sidebarContainer || !(sidebarContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${sidebarContainerId}".`);


    // get the container and validate it 
    const contentContainer = document.getElementById(contentContainerId);
    if (!contentContainer || !(contentContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${contentContainerId}".`);

    // filter the navigationDict to only the elements that match the sidebarContainerId and contentContainerId
    navigationDict = navigationDict.filter(navItem => navItem.sidebarContainerId === sidebarContainerId && navItem.contentContainerId === contentContainerId);

    // iterate over the navigation dict
    for (const navItem of navigationDict){
        // de-structure the navItem
        let {
            sidebarElementId, 
            targetURL
        } = navItem;
        const accessCallback = navItem.accessCallback;
        const accessCallbackArgs = navItem.accessCallbackArgs ?? [];

        // validate them
        if (!isNonEmptyString(sidebarElementId)) return fail("sidebarElementId must be a non-empty string.");
        if (!isNonEmptyString(targetURL)) return fail("targetURL must be a non-empty string.");
        if (accessCallback != null && typeof accessCallback !== "function") return fail(`accessCallback must be a function for sidebarElementId "${sidebarElementId}".`);
        if (!Array.isArray(accessCallbackArgs)) return fail(`accessCallbackArgs must be an array for sidebarElementId "${sidebarElementId}".`);
        
        // get the sidebar element and validate it
        const sidebarElement = document.getElementById(sidebarElementId);
        if (!sidebarElement || !(sidebarElement instanceof HTMLElement)) return fail(`No HTML element found with id "${sidebarElementId}".`);

        // bind the redirect to the new URL to the sidebar element
        sidebarElement.addEventListener('click', async (e) => {
            try {
                if (accessCallback) {
                    const callbackResult = await accessCallback(e, ...accessCallbackArgs);
                    if (typeof callbackResult !== "boolean") {
                        throw new Error(`accessCallback must return true or false for sidebarElementId "${sidebarElementId}".`);
                    }
                    if (callbackResult === false) return;
                }

                const redirectResult = onClickRedirectCardItem(e, targetURL);
                if (!redirectResult?.ok) {
                    console.error(redirectResult?.error?.message ?? `Error in [${functionName}] callback execution.`);
                }
            } catch (err) {
                console.error(`Error in [${functionName}] callback execution: ${err?.message ?? "Unknown error."}`);
            }
        }, false);
    }; 

    return {ok: true};

}


/**
 * Function to bind the behaviors to the navigation items in the sidebar menu.
 * 
 * Function should check the validity of the parameters (check that sidebarContainerId is a non-empty string and elementDict is an object)
 * Function should check that all the keys (navigation items from the sidebar) and values (containers to show) are valid HTML elements in the DOM.
 * 
 * @param {String} sidebarContainerId id of the sidebar container in the DOM.
 * @param {Array<Object>} navigationDict dictionary with the sidebar navigation items as keys and the container to show as values. For example:
 * navigationDict = 
    {
        cardId: , 
        sidebarElementId: , 
        sidebarContainerId: , 
        contentContainerId: , 
        contentId: 
    }, 
{...}}  
]
 * @param {object} redirectDict dictionary that contains the id of the card element as key and the url to redirect to as value. For example:
{
    "vehicle--link--card": "../vehicleLinkPage/index.html",
    "part--link--card": "../partLinkPage/index.html",
    "insert--card": "../insertPage/index.html"
}
 * @param {string} contentContainerId id of the content container in the DOM. This is used to toggle the visibility of the content when a navigation item is clicked.
 * @param {string} selectClassName name of the class we are going to toggle to the selected sidebar item.
 * @param {string} hideClassName name of the class we are going to toggle to the containers we want to hide and untoggle to the one we want to show.
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response
 */
export function bindCardMenuElements(sidebarContainerId, contentContainerId, navigationDict, containerClassesSkipQuerying = [], selectClassName = "selected", hideClassName = "hidden"){
    // helper to fail the return 
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindCardMenuElements]: ${msg?? "Unknown error."}`}});
    const getCardCallbackConfig = (navItem, cardId) => {
        const callback = navItem?.callback;
        if (callback == null) return {ok: true, data: null};
        if (typeof callback !== "function") return fail(`callback must be a function for cardId "${cardId}".`);

        const callbackArgs = navItem.callbackArgs ?? [];
        if (!Array.isArray(callbackArgs)) return fail(`callbackArgs must be an array for cardId "${cardId}".`);

        let callbackKey = navItem.callbackKey;
        if (!isNonEmptyString(callbackKey)) callbackKey = callback.name;
        if (!isNonEmptyString(callbackKey)) callbackKey = `${cardId}--callback`;

        return {
            ok: true,
            data: {
                callback,
                callbackArgs,
                callbackKey: callbackKey.trim()
            }
        };
    };
    const getCardAccessCallbackConfig = (navItem, cardId) => {
        const accessCallback = navItem?.accessCallback;
        if (accessCallback == null) return {ok: true, data: null};
        if (typeof accessCallback !== "function") return fail(`accessCallback must be a function for cardId "${cardId}".`);

        const accessCallbackArgs = navItem.accessCallbackArgs ?? [];
        if (!Array.isArray(accessCallbackArgs)) return fail(`accessCallbackArgs must be an array for cardId "${cardId}".`);

        return {ok: true, data: {accessCallback, accessCallbackArgs}};
    };

    const runCardCallback = async (e, callbackConfig) => {
        if (!callbackConfig) return;
        return await unwrapEventListenerCallback(callbackConfig.callback(e, ...callbackConfig.callbackArgs));
    };

    // validate the types
    if (!Array.isArray(navigationDict)) return fail("navigationDict must be an array.");

    // validate the container ids
    if (!sidebarContainerId || typeof sidebarContainerId !== "string") return fail("sidebarContainerId must be a non-empty string.");
    if (!contentContainerId || typeof contentContainerId !== "string") return fail("contentContainerId must be a non-empty string.");

    // trim for safety
    sidebarContainerId = sidebarContainerId.trim();
    contentContainerId = contentContainerId.trim();

    // validate the length 
    if (sidebarContainerId.length === 0) return fail("sidebarContainerId must be a non-empty string.");
    if (contentContainerId.length === 0) return fail("contentContainerId must be a non-empty string.");

    // get the containers
    const sidebarContainer = document.getElementById(sidebarContainerId);
    const contentContainer = document.getElementById(contentContainerId);

    // validate the containers
    if (!contentContainer || !(contentContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${contentContainerId}".`);
    if (!sidebarContainer || !(sidebarContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${sidebarContainerId}".`);

    // filter the navigationDict to only those that have the sidebarContainerId and contentContainerId matching the ones in the parameters.
    const filteredNavigationDict = navigationDict.filter(navItem => {
        if (!navItem || typeof navItem !== "object") return false;
        const matchesContainers = navItem.sidebarContainerId === sidebarContainerId && navItem.contentContainerId === contentContainerId;
        const hasRedirectCard = Boolean(navItem.targetURL && navItem.cardId);
        const hasCallbackCard = Boolean(navItem.cardId && (navItem.callback != null || navItem.accessCallback != null));
        return matchesContainers || hasRedirectCard || hasCallbackCard;
    }); // we also want to include the items that are just redirects or callbacks, since they also need to be bound even if they don't have the sidebarContainerId and contentContainerId.

    // if the object is empty, we just return {ok: true} since there is nothing to bind.
    if (filteredNavigationDict.length === 0) return {ok: true};

    // guard the containerClassesSkipQuerying and filter it actually
    containerClassesSkipQuerying = Array.isArray(containerClassesSkipQuerying) ? containerClassesSkipQuerying.filter(cls => typeof cls === "string" && cls.trim().length > 0).map(cls => cls.trim()) : [];

    // guard the classNames for both the selected and the hiding class.
    selectClassName = (typeof selectClassName === "string" && selectClassName.trim().length > 0) ? selectClassName.trim() : "selected";
    hideClassName = (typeof hideClassName === "string" && hideClassName.trim().length > 0) ? hideClassName.trim() : "hidden";

    try{
        // iterate over the filteredNavigationDict.
        for (const navItem of filteredNavigationDict){
            // de-structure the element to the fields
            let {
                cardId, 
                sidebarElementId, 
                contentId, 
                targetURL
                } = navItem;
            
            // cardId presence
            if (!cardId) continue; 

            // check if there is a a targetURL
            const isRedirect = typeof targetURL === "string" && targetURL.trim().length > 0;
            console.log(`Processing navItem with cardId "${cardId}"${isRedirect ? ` and targetURL "${targetURL}"` : ""}.`);
            // validate the cardId
            if (typeof cardId !== "string") return fail("cardId must be a non-empty string if present in navItem.");
            // trim for safety
            cardId = cardId.trim();
            // check length
            if (cardId.length === 0) return fail("cardId must be a non-empty string if present in navItem.");

            // get the HTML of the card element
            const cardElement = document.getElementById(cardId);
            // validate the card element
            if (!cardElement || !(cardElement instanceof HTMLElement)) return fail(`No HTML element found with id "${cardId}".`);

            const callbackConfigResult = getCardCallbackConfig(navItem, cardId);
            if (!callbackConfigResult?.ok) return callbackConfigResult;
            const callbackConfig = callbackConfigResult.data;
            const accessCallbackConfigResult = getCardAccessCallbackConfig(navItem, cardId);
            if (!accessCallbackConfigResult?.ok) return accessCallbackConfigResult;
            const accessCallbackConfig = accessCallbackConfigResult.data;

            // if redirect, just check the URL, apply the callback to the cardId and thats it.
            if (isRedirect){
                // check the URL
                if (typeof targetURL !== "string") return fail("targetURL must be a non-empty string if present in navItem.");
                // trim for safety
                targetURL = targetURL.trim();
                // check length
                if (targetURL.length === 0) return fail("targetURL must be a non-empty string if present in navItem.");

                // apply the callback
                cardElement.addEventListener('click', async (e) => {
                    try{
                        if (accessCallbackConfig) {
                            const accessResult = await accessCallbackConfig.accessCallback(e, ...accessCallbackConfig.accessCallbackArgs);
                            if (typeof accessResult !== "boolean") {
                                throw new Error(`accessCallback must return true or false for cardId "${cardId}".`);
                            }
                            if (!accessResult) return;
                        }

                        await runCardCallback(e, callbackConfig);
                        unwrapSync(onClickRedirectCardItem(e, targetURL)); 
                    // possible logger implementation.
                    }catch(err){
                        console.error(`Error in [bindCardMenuElements] redirect callback execution for cardId "${cardId}": ${err?.message ?? "Unknown error."}`);
                    }
                }); 

                console.log(`Callback applied for cardId "${cardId}" with redirect to "${targetURL}".`);

                continue;
            }; 

            if (callbackConfig && (!sidebarElementId || !contentId)){
                cardElement.addEventListener('click', async (e) => {
                    try{
                        await runCardCallback(e, callbackConfig);
                    }catch(err){
                        console.error(`Error in [bindCardMenuElements] callback-only execution for cardId "${cardId}": ${err?.message ?? "Unknown error."}`);
                    }
                });

                console.log(`Callback applied for cardId "${cardId}".`);

                continue;
            }

            // validate the fields
            // NOTA: since the containers are being used to filter the navigationDict, we can assume that the sidebarContainerId and contentContainerId are valid and exist in the DOM, so we don't need to validate them here. We just need to validate the sidebarElementId and contentId, since they are going to be used to show or hide the containers and toggle the selected class to the sidebar item.
            if (!sidebarElementId || typeof sidebarElementId !== "string") return fail("sidebarElementId must be a non-empty string.");
            if (!contentId || typeof contentId !== "string") return fail("contentId must be a non-empty string.");
        
            // trim for safety
            sidebarElementId = sidebarElementId.trim();
            contentId = contentId.trim();

            // check length
            if (sidebarElementId.length === 0) return fail("sidebarElementId must be a non-empty string.");
            if (contentId.length === 0) return fail("contentId must be a non-empty string.");

            // check if the sidebarElementId, and contentId exist in the DOM as HTML elements.
            const sidebarElement = document.getElementById(sidebarElementId);
            const contentElement = document.getElementById(contentId);

            // validate them
            if (!sidebarElement || !(sidebarElement instanceof HTMLElement)) return fail(`No HTML element found with id "${sidebarElementId}".`);
            if (!contentElement || !(contentElement instanceof HTMLElement)) return fail(`No HTML element found with id "${contentId}".`);

            // bind the callback to the card element.
            cardElement.addEventListener('click', async (e) => {
                try{
                    await runCardCallback(e, callbackConfig);
                    unwrapSync(onClickSPACardItem(e, sidebarContainer, contentContainer, navItem, containerClassesSkipQuerying, selectClassName, hideClassName));
                }catch(err){
                    console.error(`Error in [bindCardMenuElements] SPA callback execution for cardId "${cardId}": ${err?.message ?? "Unknown error."}`);
                }
            });
        }

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [bindCardMenuElements]: ${err?.message ?? "Unknown error."}`
            }
        }
    }

    return {ok: true};
};
