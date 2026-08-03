/**
 * Constant that states the behavior of how the navigation works in the menu page.
 * 
 * If there is a cardId and sidebar element in the object: 
 *  -> Shows SPA content and and also modifies the sidebar (highlight the actual SPA section).
 *  -> A click in the sidebar will also show the SPA section corresponding to the card, so both the card and the sidebar element will trigger the same content to show.
 * If there is a cardId and no sidebar element BUT there is a targetURL:
 *  -> Redirects to the URL when clicking the card, without modifying the sidebar (used for the links in the cards of the menu page).
 * If there is no cardId but there is a sidebar element:
 *  -> Shows SPA content and and also modifies the sidebar (highlight the actual SPA section).
 */
export const navigationInfo = [
    // sidebar element and card menu element that show a contentId and hides previous content. 
    {
        sidebarElementId: "budget-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuDepartments/index.html"
    }, 
    
    // sidebar element that shows contentId and hiddes previous content.
    {
        sidebarElementId: "home--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menu/index.html"    
    }, 
    
    // sidebar element and card menu element that show a contentId and hides previous content. 
    {
        sidebarElementId: "volumes-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuVolumes/index.html"
    }, 
    // sidebar element that shows contentId and hiddes previous content.
    // this is the current page, so we don't need to add the sidebar element to the navigationInfo array.
    // {
    //     cardId: "parts-manager--card",
    //     sidebarElementId: "parts-manager--button",
    //     sidebarContainerId: "sidebarContainer",
    //     contentContainerId: "contentContainer",
    //     targetURL: "../../pages/menuParts/index.html"
    // },  
    // card element with direct redirect to URL.
    {
        cardId: "part-manager--card",
        targetURL: "../masterParts/index.html"
    }, 
    // card element with direct redirect to URL.
    {
        cardId: "part--link--card",
        targetURL: "../partLinkPage/index.html"
    }, 
    // // card element with direct redirect to URL.
    {
        cardId: "actual--prices--card",
        targetURL: "../actualPrices/index.html"
    }, 
    // // card element with direct redirect to URL.
    // {
    //     cardId: "master-data-volumes--card",
    //     targetURL: "../volumesManagement/index.html"
    // }, 
    // // card element with direct redirect to URL.
    // {
    //     cardId: "link--part-to-vehicle-plant--card",
    //     targetURL: "../vehicleLinkPage/index.html"
    // },
    // // card element with direct redirect to URL.
    // {
    //     cardId: "budget-management--card",
    //     targetURL: "../budgetManagement/index.html"
    // }, 
    // // card element with direct redirect to URL.
    // {
    //     cardId: "budget-price-changes--card",
    //     targetURL: "../budgetPriceSetting/index.html"
    // }, 
    // // card element with direct redirect to URL.
    // {
    //     cardId: "budget-qty-changes--card",
    //     targetURL: "../budgetQtySetting/index.html"
    // }
]; 
