import { validateDatabaseTablesManagementAccess } from "../../functions/callbacks/actions/menu_callbacks.js";

export const navigationInfo = [
    {
        sidebarElementId: "home--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menu/index.html"    
    }, 
    {
        sidebarElementId: "management-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuDBTableManagement/index.html",
        accessCallback: validateDatabaseTablesManagementAccess
    }, 
    {
        sidebarElementId: "position-requirements-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuDepartments/index.html"    
    }, 
    {
        sidebarElementId: "competences-manager--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuCompetenceMatrix/index.html"    
    }, 
];