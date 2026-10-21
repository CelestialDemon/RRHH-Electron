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
import { validateDatabaseTablesManagementAccess } from "../../functions/callbacks/actions/menu_callbacks.js";

export const navigationInfo = [
    // sidebar element and card menu element that show a contentId and hides previous content. 
    // {
    //     sidebarElementId: "competences-manager--button",
    //     sidebarContainerId: "sidebarContainer",
    //     contentContainerId: "contentContainer",
    //     targetURL: "../../pages/menuDepartments/index.html"
    // }, 
    
    // sidebar element that shows contentId and hiddes previous content.
    {
        sidebarElementId: "home--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menu/index.html"    
    }, 
    {
        sidebarElementId: "competences-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuCompetenceMatrix/index.html"    
    }, 
    {
        sidebarElementId: "position-requirements-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuDepartments/index.html"    
    }, 
    {
        sidebarElementId: "management-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuDBTableManagement/index.html",
        accessCallback: validateDatabaseTablesManagementAccess
    }, 
    
    // sidebar element and card menu element that show a contentId and hides previous content. 
    // no required the sidebar element linked to the current running page.
    // sidebar element that shows contentId and hiddes previous content.
    // {
    //     sidebarElementId: "competences-manager--button",
    //     sidebarContainerId: "sidebarContainer",
    //     contentContainerId: "contentContainer",
    //     targetURL: "../../pages/competenceMatrix/index.html"
    // },  
    // card element with direct redirect to URL.
    {
        cardId: "department-matrix--card",
        targetURL: "../competenceMatrix/index.html"
    }, 
    // // card element with direct redirect to URL.
    {
        cardId: "global-matrix--card",
        targetURL: "../competenceMatrixGlobal/index.html"
    }
]; 
