/**
 * Navigation for the department selector page.
 */
import { onClickDepartmentCard } from "../menuDepartmentShared/card_callbacks.js";

const departmentCard = (cardId, targetURL, departmentKey, departmentName) => ({
    cardId,
    targetURL,
    callback: onClickDepartmentCard,
    callbackArgs: [{
        departmentKey,
        departmentName
    }]
});

export const navigationInfo = [
    {
        sidebarElementId: "home--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menu/index.html"
    },
    {
        sidebarElementId: "employees--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuParts/index.html"
    },
    {
        sidebarElementId: "position-requirements--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuVolumes/index.html"
    },
    {
        sidebarElementId: "competences--button",
        sidebarContainerId: "sidebarContainer",
        contentContainerId: "contentContainer",
        targetURL: "../../pages/menuDepartments/index.html"
    },
    departmentCard("finance--card", "../../pages/menuDepartmentsFinance/index.html", "finance", "Finance"),
    departmentCard("hr--card", "../../pages/menuDepartmentsHR/index.html", "hr", "HR"),
    departmentCard("maintenance--card", "../../pages/menuDepartmentsMaintenance/index.html", "maintenance", "Maintenance"),
    departmentCard("operations--card", "../../pages/menuDepartmentsOperations/index.html", "operations", "Operations"),
    departmentCard("plant-engineering--card", "../../pages/menuDepartmentsPlantEngineering/index.html", "plantEngineering", "Plant Engineering"),
    departmentCard("production--card", "../../pages/menuDepartmentsProduction/index.html", "production", "Production"),
    departmentCard("project-engineering--card", "../../pages/menuDepartmentsProjectEngineering/index.html", "projectEngineering", "Project Engineering"),
    departmentCard("purchasing--card", "../../pages/menuDepartmentsPurchasing/index.html", "purchasing", "Purchasing"),
    departmentCard("quality--card", "../../pages/menuDepartmentsQuality/index.html", "quality", "Quality")
];
