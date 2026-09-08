import { isObject, isNonEmptyString, isArqueroTable, isDate, isNumeric, normalizeDateToMySQLString, normalizeAnyDateToMySQLString, isValidMySQLDateString } from "../../utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../utils.js";
import * as renderCallbacks from "./render_callbacks.js";
import { bindFieldInput } from "../../binders/field_input_binders.js";
import { makeAddClassOp } from "../../operations/generation/class_ops.js";
import { makeLogTextContentOp, makeRemoveTextContentOp } from "../../operations/generation/visual_ops.js";
import { bindPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu } from "../../../pages/positions/popUp/binders.js";
import { onClickCancelButtonInsertPositionPopUp, onClickConfirmButtonInsertPositionPopUp } from "../../../pages/positions/popUp/callbacks.js";

const SVG_NS = "http://www.w3.org/2000/svg";
const DEFAULT_POPUP_TITLE = "Create new record on quantity budget settings";
const DEFAULT_BUDGET_SCENARIO_LABEL = "[BudgetScenario]";
const DEFAULT_INSERT_SKILL_POPUP_TITLE = "Create new skill";
const DEFAULT_INSERT_EMPLOYEE_POPUP_TITLE = "Create new employee";
const DEFAULT_INSERT_EMPLOYEE_CATEGORY_POPUP_TITLE = "Create new employee category";
const DEFAULT_INSERT_SKILL_GROUP_POPUP_TITLE = "Create new skill group";
const DEFAULT_INSERT_DEPARTMENTS_POPUP_TITLE = "Create new department";
const DEFAULT_INSERT_PLANTS_POPUP_TITLE = "Create new plant";

const REQUIRED_DEFTA_PART_COLUMNS = ["CompanyCode", "CustomerPlantCode", "ProductCode"];
const REQUIRED_QTY_CHANGE_TYPE_COLUMNS = ["IdQtyChangesType", "Type"];
const REQUIRED_PRICE_CHANGE_TYPE_COLUMNS = ["IdPriceChangesType", "Type"];
const REQUIRED_SKILL_GROUP_COLUMNS = ["skillGroupId", "skillGroup"];
const REQUIRED_EMPLOYEE_CATEGORY_COLUMNS = ["categoryId", "category"];
const REQUIRED_PLANT_COLUMNS = ["plantCode"];
const REQUIRED_INSERT_PLANT_COLUMNS = ["plantCode", "plantName", "country", "city"];
const DEFAULT_SKILLS_TABLE_ID = "skills";
const DEFAULT_EMPLOYEES_TABLE_ID = "employees";
const DEFAULT_DEPARTMENTS_TABLE_ID = "departments";
const DEFAULT_BUDGET_QTY_CHANGES_TABLE_ID = "BudgetQtyChanges";
const DEFAULT_BUDGET_PRICE_CHANGES_TABLE_ID = "BudgetPriceChanges";
const MISSING_FIELD_CLASS = "missing-field";

const PRIORITIES_OPTIONS = ["IHS", "OEM"];

const VALID_ID_STATUS_TYPES = [1, 2]; // 1: Open, 2: Closed (for the budget scenarios).

const OEM_CHECKBOX_ID = "getDataFromOem";
const DELIVERIES_CHECKBOX_ID = "getDataFromDeliveries";
const EDI_CHECKBOX_ID = "getDataFromEdi";

function bindCheckboxSourceSelectorFromCopyScenarioPopup(elementId, cfg = {}) {
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindCheckboxSourceSelectorFromCopyScenarioPopup]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(elementId)) return fail("elementId must be a non-empty string.");
    elementId = elementId.trim();

    const element = document.getElementById(elementId);
    if (!(element instanceof HTMLElement)) return fail(`No element found with id "${elementId}".`);

    cfg = isObject(cfg) ? cfg : {};
    element.addEventListener("click", async (event) => {
        const { onClickCheckBoxCopyScenarioPopup } = await import("../../../pages/budgetManagement/popup/callbacks.js");
        onClickCheckBoxCopyScenarioPopup(event, cfg);
    });

    return {ok: true};
}

const popupIds = {
    popup: "insertQuantityPopup",
    closeIcon: "insertQuantityPopupCloseIcon",
    budgetScenarioTitle: "insertQuantityBudgetScenarioTitle",
    leftFields: "insertQuantityDeftaPartKeyFields",
    rightFields: "insertQuantityDataFields",
    cancelButton: "insertQuantityCancelPopupButton",
    confirmButton: "insertQuantityConfirmPopupButton"
};

const manualFields = [
    {id: "TypeOfChangeInsertQtyInput", label: "Type of Change", fieldName: "Type", dropdownColumn: "Type", required: true},
    {id: "FromDateInsertQtyInput", label: "From date", fieldName: "FromDate", placeholder: "yyyy-mm-dd", required: true},
    {id: "ToDateInsertQtyInput", label: "To date", fieldName: "ToDate", placeholder: "yyyy-mm-dd", required: true},
    {id: "valueInsertQtyInput", label: "Value", fieldName: "Value", placeholder: ".", required: true},
    {id: "notesInsertQtyInput", label: "Notes", fieldName: "Notes", required: false}
];


const manualFieldsPriceChanges = [
    {id: "TypeOfChangeInsertPriceChangeInput", label: "Type of Change", fieldName: "Type", dropdownColumn: "Type", required: true},
    {id: "FromDateInsertPriceChangeInput", label: "From date", fieldName: "FromDate", placeholder: "yyyy-mm-dd", required: true},
    {id: "ToDateInsertPriceChangeInput", label: "To date", fieldName: "ToDate", placeholder: "yyyy-mm-dd", required: true},
    {id: "amountInsertPriceChangeInput", label: "Amount", fieldName: "Amount", placeholder: " . ", required: false},
    {id: "percentageInsertPriceChangeInput", label: "Percentage", fieldName: "Percent", placeholder: " . ", required: false},
    {id: "notesInsertPriceChangeInput", label: "Notes", fieldName: "Notes", required: false}
]

const newDeftaPartPopupIds = {
    popup: "insertNewDeftaPartPopup",
    closeIcon: "insertNewDeftaPartPopupCloseIcon",
    title: "insertNewDeftaPartPopupTitle",
    leftFields: "insertNewDeftaPartKeyFields",
    rightFields: "insertNewDeftaPartInformationFields",
    cancelButton: "insertNewDeftaPartCancelPopupButton",
    confirmButton: "insertNewDeftaPartConfirmPopupButton"
};

const newDeftaPartKeyFields = [
    {id: "CompanyCodeInsertNewDeftaPartInput", fieldName: "CompanyCode", label: "Company Code", dropdownColumn: "CompanyCode", required: true},
    {id: "CustomerPlantCodeInsertNewDeftaPartInput", fieldName: "CustomerPlantCode", label: "Customer Plant Code", dropdownColumn: "CustomerPlantCode", required: true},
    {id: "ProductCodeInsertNewDeftaPartInput", fieldName: "ProductCode", label: "Product Code", dropdownColumn: "ProductCode", required: true}
];

const newDeftaPartInformationFields = [
    {id: "CustomerPlantNameInsertNewDeftaPartInput", fieldName: "CustomerPlantName", label: "Customer Plant Name", required: true},
    {id: "CustomerProductCodeInsertNewDeftaPartInput", fieldName: "CustomerProductCode", label: "Customer Product Code", required: true},
    {id: "ProductNameInsertNewDeftaPartInput", fieldName: "ProductName", label: "ProductName", required: true},
    {id: "MGFGroupInsertNewDeftaPartInput", fieldName: "MGFGroup", label: "MGF Group", required: true},
    {id: "MGFSiteInsertNewDeftaPartInput", fieldName: "MGFSite", label: "MGF Site", required: true},
    {id: "VehicleDeftaIdInsertNewDeftaPartInput", fieldName: "VehicleDeftaId", label: "Vehicle Defta", dropdownColumn: "VehicleDeftaId", required: true},
    {id: "ActivityInsertNewDeftaPartInput", fieldName: "Activity", label: "Activity", dropdownColumn: "Activity", required: true},
    {id: "ProductFamilyInsertNewDeftaPartInput", fieldName: "ProductFamily", label: "Product Family", dropdownColumn: "ProductFamily", required: true},
    {id: "SubProductFamilyInsertNewDeftaPartInput", fieldName: "SubProductFamily", label: "SubProductFamily", dropdownColumn: "SubProductFamily", required: true},
    {id: "BUInsertNewDeftaPartInput", fieldName: "BU", label: "BU", dropdownColumn: "BU", required: true},
    {id: "KAMInsertNewDeftaPartInput", fieldName: "KAM", label: "KAM", dropdownColumn: "KAM", required: true},
    {id: "ProductSegmentInsertNewDeftaPartInput", fieldName: "ProductSegment", label: "ProductSegment", dropdownColumn: "ProductSegment", required: true},
    {id: "PositionInsertNewDeftaPartInput", fieldName: "Position", label: "Position", dropdownColumn: "Position", required: true}
];

const newDeftaPartKeyActionFields = new Set(["CustomerPlantCode", "ProductCode"]);
const newDeftaPartKeyActionIcon = "../../components/images/double-arrow-right.svg";

const newVehiclePlantPopupIds = {
    popup: "insertNewVehiclePlantPopup",
    closeIcon: "insertNewVehiclePlantPopupCloseIcon",
    title: "insertNewVehiclePlantPopupTitle",
    fields: "insertNewVehiclePlantInformationFields",
    cancelButton: "insertNewVehiclePlantCancelPopupButton",
    confirmButton: "insertNewVehiclePlantConfirmPopupButton"
};

const newVehiclePlantFields = [
    {id: "NameInsertNewVehiclePlantInput", fieldName: "Name", label: "Vehicle/Plant Name", dropdownColumn: "Name", required: true},
    {id: "IHSNameInsertNewVehiclePlantInput", fieldName: "IHSName", label: "IHS Name", required: false},
    {id: "ProjectCodeInsertNewVehiclePlantInput", fieldName: "ProjectCode", label: "Project Code", dropdownColumn: "ProjectCode", required: true},
    {id: "MGFGroupInsertNewVehiclePlantInput", fieldName: "MGFGroup", label: "MGF Group", dropdownColumn: "MGFGroup", required: true},
    {id: "MGFSiteInsertNewVehiclePlantInput", fieldName: "MGFSite", label: "MGF Site", dropdownColumn: "MGFSite", required: true},
    {id: "SOPInsertNewVehiclePlantInput", fieldName: "SOP", label: "SOP", placeholder: "yyyy-mm-dd", required: true},
    {id: "EOPInsertNewVehiclePlantInput", fieldName: "EOP", label: "EOP", placeholder: "yyyy-mm-dd", required: true}
];

const insertSkillPopupIds = {
    popup: "insertSkillPopup",
    closeIcon: "insertSkillPopupCloseIcon",
    leftFields: "insertSkillInfoFields",
    rightFields: "insertSkillGroupsInfoFields",
    cancelButton: "insertSkillCancelPopupButton",
    confirmButton: "insertSkillConfirmPopupButton"
};

const insertSkillInfoFields = [
    {id: "SkillNameInsertSkillInput", fieldName: "skillName", label: "Skill Name", required: true}
];

const insertSkillGroupInfoFields = [
    {id: "SkillGroupInsertSkillInput", fieldName: "skillGroup", label: "Skill Group", dropdownColumn: "skillGroup", valueColumn: "skillGroupId", required: true}
];

const insertEmployeePopupIds = {
    popup: "insertEmployeePopup",
    closeIcon: "insertEmployeePopupCloseIcon",
    leftFields: "insertEmployeeInfoFields",
    rightFields: "insertEmployeeCategoryFields",
    cancelButton: "insertEmployeeCancelPopupButton",
    confirmButton: "insertEmployeeConfirmPopupButton"
};

const insertEmployeeInfoFields = [
    {id: "EmployeeIdInsertEmployeeInput", fieldName: "employeeId", label: "Employee ID", required: true},
    {id: "NameInsertEmployeeInput", fieldName: "Name", label: "Name", required: true},
    {id: "SurnameInsertEmployeeInput", fieldName: "Surname", label: "Surname", required: true}
];

const insertEmployeeCategoryFields = [
    {id: "CategoryInsertEmployeeInput", fieldName: "category", label: "Category", dropdownColumn: "category", valueColumn: "categoryId", required: true, readOnly: true}
];

const insertEmployeeCategoriesPopupIds = {
    popup: "insertEmployeeCategoriesPopup",
    closeIcon: "insertEmployeeCategoriesPopupCloseIcon",
    fields: "insertEmployeeCategoriesDataFields",
    cancelButton: "insertEmployeeCategoriesCancelPopupButton",
    confirmButton: "insertEmployeeCategoriesConfirmPopupButton"
};

const insertEmployeeCategoriesDataFields = [
    {id: "CategoryInsertEmployeeCategoriesInput", fieldName: "category", label: "Category", required: true}
];

const insertSkillGroupPopupIds = {
    popup: "insertSkillGroupPopup",
    closeIcon: "insertSkillGroupPopupCloseIcon",
    fields: "insertSkillGroupDataFields",
    cancelButton: "insertSkillGroupCancelPopupButton",
    confirmButton: "insertSkillGroupConfirmPopupButton"
};

const insertSkillGroupDataFields = [
    {id: "SkillGroupInsertSkillGroupInput", fieldName: "skillGroup", label: "skillGroup", required: true}
];

const insertDepartmentsPopupIds = {
    popup: "insertDepartmentsPopup",
    closeIcon: "insertDepartmentsPopupCloseIcon",
    leftFields: "insertDepartmentsInfoFields",
    rightFields: "insertDepartmentsPlantFields",
    cancelButton: "insertDepartmentsCancelPopupButton",
    confirmButton: "insertDepartmentsConfirmPopupButton"
};

const insertDepartmentsInfoFields = [
    {id: "DepartmentNameInsertDepartmentsInput", fieldName: "departmentName", label: "Department Name", required: true}
];

const insertDepartmentsPlantFields = [
    {id: "PlantCodeInsertDepartmentsInput", fieldName: "plantCode", label: "Plant Code", dropdownColumn: "plantCode", required: true}
];

const insertPlantsPopupIds = {
    popup: "insertPlantsPopup",
    closeIcon: "insertPlantsPopupCloseIcon",
    leftFields: "insertPlantsInfoFields",
    rightFields: "insertPlantsLocationFields",
    cancelButton: "insertPlantsCancelPopupButton",
    confirmButton: "insertPlantsConfirmPopupButton"
};

const insertPlantsInfoFields = [
    {id: "PlantCodeInsertPlantsInput", fieldName: "plantCode", label: "Plant Code", required: true},
    {id: "PlantNameInsertPlantsInput", fieldName: "plantName", label: "Plant Name", required: true}
];

const insertPlantsLocationFields = [
    {id: "CountryInsertPlantsInput", fieldName: "country", label: "Country", required: true},
    {id: "CityInsertPlantsInput", fieldName: "city", label: "City", required: true}
];

const FIELD_NAME_ALIASES = {
    "Type of Change": "Type",
    "From date": "FromDate",
    "From Date": "FromDate",
    "Input_FromDate": "FromDate",
    "To date": "ToDate",
    "To Date": "ToDate",
    "Input_ToDate": "ToDate",
    "Value": "Value",
    "Quantity": "Quantity",
    "Input_Quantity": "Quantity",
    "Price": "Price",
    "Input_Price": "Price",
    "Actual Price": "ActualPrice",
    "ActualPrice": "ActualPrice",
    "Amount": "Amount",
    "Percentage": "Percent",
    "Percent": "Percent",
    "Notes": "Notes",
    "Skill Name": "skillName",
    "skillName": "skillName",
    "Skill Group": "skillGroup",
    "skillGroup": "skillGroup",
    "skillGroupId": "skillGroupId",
    "Employee ID": "employeeId",
    "employeeId": "employeeId",
    "Name": "Name",
    "Surname": "Surname",
    "Category": "category",
    "category": "category",
    "categoryId": "categoryId",
    "Department Name": "departmentName",
    "departmentName": "departmentName",
    "Plant Code": "plantCode",
    "plantCode": "plantCode",
    "Plant Name": "plantName",
    "plantName": "plantName",
    "Country": "country",
    "country": "country",
    "City": "city",
    "city": "city"
};

function emptyFieldInputCallback() {
    return {ok: true};
}

function mergePlainObjects(...objects) {
    const result = {};

    for (const obj of objects) {
        if (!isObject(obj)) continue;

        for (const [key, value] of Object.entries(obj)) {
            if (isObject(value) && isObject(result[key])) {
                result[key] = mergePlainObjects(result[key], value);
            } else if (isObject(value)) {
                result[key] = mergePlainObjects(value);
            } else if (Array.isArray(value)) {
                result[key] = [...value];
            } else {
                result[key] = value;
            }
        }
    }

    return result;
}

function hasConfiguredClickEvent(events = {}) {
    if (!isObject(events) || !Object.prototype.hasOwnProperty.call(events, "click")) return false;
    if (Array.isArray(events.click)) return events.click.length > 0;
    return isObject(events.click);
}

function cloneCfgForFieldInput(cfg, fieldInputId) {
    const nextCfg = mergePlainObjects(cfg);

    nextCfg.render = isObject(nextCfg.render) ? nextCfg.render : {};
    nextCfg.render.fieldInput = mergePlainObjects(nextCfg.render.fieldInput, {id: fieldInputId});

    if (!isObject(nextCfg.render.fieldInputInput)) nextCfg.render.fieldInputInput = {};
    if (!isObject(nextCfg.render.fieldInputDropdown)) nextCfg.render.fieldInputDropdown = {};

    delete nextCfg.render.fieldInputInput.id;
    delete nextCfg.render.fieldInputDropdown.id;

    return nextCfg;
}

function withStandardDropdownSelectionEvent(cfg, fieldInputId) {
    const nextCfg = mergePlainObjects(cfg);
    nextCfg.events = isObject(nextCfg.events) ? nextCfg.events : {};

    if (!hasConfiguredClickEvent(nextCfg.events)) {
        nextCfg.events.click = [
            {
                key: `${fieldInputId}DropdownSelection`,
                callback: emptyFieldInputCallback,
                args: [],
                argsSpec: [],
                selector: "div.selectbox"
            }
        ];
    }

    return nextCfg;
}

function withHierarchySelectionEvent(cfg, fieldInputId, hierarchyContainerId, tablesStates) {
    const nextCfg = mergePlainObjects(cfg);
    nextCfg.eventsHierarchy = isObject(nextCfg.eventsHierarchy) ? nextCfg.eventsHierarchy : {};

    if (!hasConfiguredClickEvent(nextCfg.eventsHierarchy)) {
        nextCfg.eventsHierarchy.click = [
            {
                key: `${fieldInputId}HierarchySelection`,
                callback: renderCallbacks.onClickParentInputField,
                args: [hierarchyContainerId, tablesStates, nextCfg],
                argsSpec: [
                    {name: "containerId", type: "string", nonEmpty: true},
                    {name: "tablesStates", type: "object", requiredKeys: ["op"]},
                    {name: "cfg", type: "object"}
                ],
                selector: "div.selectbox"
            }
        ];
    }

    return nextCfg;
}


function withHierarchySelectionEventForActualPriceUpdate(
    cfg,
    fieldInputId,
    hierarchyContainerId,
    tablesStates,
    actualSalesPriceTableId,
    targetFieldName = "ActualPrice",
    filterFields = {"CompanyCode": {type: "string"}, "CustomerPlantCode": {type: "string"}, "ProductCode": {type: "string"}}
) {
    const nextCfg = mergePlainObjects(cfg);
    nextCfg.eventsHierarchy = isObject(nextCfg.eventsHierarchy) ? nextCfg.eventsHierarchy : {};

    if (!hasConfiguredClickEvent(nextCfg.eventsHierarchy)) {
        nextCfg.eventsHierarchy.click = [
            {
                key: `${fieldInputId}HierarchySelection`,
                callback: renderCallbacks.onClickParentInputFieldUpdateActualPrice,
                groupIdArgIndex: 4,
                args: [hierarchyContainerId, actualSalesPriceTableId, tablesStates, nextCfg, targetFieldName, filterFields],
                argsSpec: [
                    {name: "containerId", type: "string", nonEmpty: true},
                    {name: "actualSalesPriceTableId", type: "string", nonEmpty: true},
                    {name: "tablesStates", type: "object", requiredKeys: ["op"]},
                    {name: "cfg", type: "object"},
                    {name: "targetFieldName", type: "string", nonEmpty: true},
                    {name: "filterFields", type: "object"}
                ],
                selector: "div.selectbox"
            }
        ];
    }

    return nextCfg;
}


function normalizeHierarchyCfg(cfg, deftaPartsTableId) {
    const sourceHierarchy = isObject(cfg.hierarchy) ? cfg.hierarchy : {};
    const normalizedHierarchy = {};

    for (const [inputFieldId, node] of Object.entries(sourceHierarchy)) {
        if (!isNonEmptyString(inputFieldId) || !isObject(node)) continue;

        const fieldName = isNonEmptyString(node.fieldName)
            ? node.fieldName.trim()
            : (isNonEmptyString(node.sourceField) ? node.sourceField.trim() : "");

        if (!isNonEmptyString(fieldName)) continue;

        normalizedHierarchy[inputFieldId.trim()] = {
            ...node,
            sourceTableId: isNonEmptyString(node.sourceTableId) ? node.sourceTableId.trim() : deftaPartsTableId,
            fieldName,
            dependsOn: []
        };
    }

    for (const [inputFieldId, node] of Object.entries(sourceHierarchy)) {
        if (!Object.prototype.hasOwnProperty.call(normalizedHierarchy, inputFieldId)) continue;

        const dependencies = Array.isArray(node.dependsOn) ? node.dependsOn : [];
        normalizedHierarchy[inputFieldId].dependsOn = dependencies
            .map((dep) => {
                if (isNonEmptyString(dep)) {
                    const parentNode = normalizedHierarchy[dep.trim()];
                    if (!parentNode) return null;
                    return {inputFieldId: dep.trim(), fieldName: parentNode.fieldName};
                }

                if (!isObject(dep) || !isNonEmptyString(dep.inputFieldId)) return null;
                const parentInputFieldId = dep.inputFieldId.trim();
                const parentNode = normalizedHierarchy[parentInputFieldId];
                const dependencyFieldName = isNonEmptyString(dep.fieldName)
                    ? dep.fieldName.trim()
                    : parentNode?.fieldName;

                if (!isNonEmptyString(dependencyFieldName)) return null;
                return {inputFieldId: parentInputFieldId, fieldName: dependencyFieldName};
            })
            .filter(isObject);
    }

    return mergePlainObjects(cfg, {hierarchy: normalizedHierarchy});
}

function makeElement(tagName, {id = "", classes = [], text = ""} = {}) {
    const element = document.createElement(tagName);
    if (isNonEmptyString(id)) element.id = id.trim();
    if (Array.isArray(classes) && classes.length > 0) {
        element.className = classes
            .filter(isNonEmptyString)
            .map((className) => className.trim())
            .join(" ");
    }
    if (text !== "") element.textContent = String(text);
    return element;
}

function makeSvgIcon({id = "", classes = [], href = ""} = {}) {
    const svg = document.createElementNS(SVG_NS, "svg");
    if (isNonEmptyString(id)) svg.id = id.trim();
    if (Array.isArray(classes) && classes.length > 0) {
        svg.setAttribute("class", classes.filter(isNonEmptyString).map((className) => className.trim()).join(" "));
    }

    const use = document.createElementNS(SVG_NS, "use");
    use.setAttribute("href", isNonEmptyString(href) ? href.trim() : "../../components/images/sprite.svg#plus_1");
    svg.appendChild(use);

    return svg;
}

function assertTableColumns(table, requiredColumns, tableId, fail) {
    const columnNames = table.columnNames();
    if (!Array.isArray(columnNames)) return fail(`The table "${tableId}" columnNames() did not return an array.`);

    const columnSet = new Set(columnNames);
    for (const columnName of requiredColumns) {
        if (!columnSet.has(columnName)) return fail(`The table "${tableId}" must include column "${columnName}".`);
    }

    return {ok: true};
}

function getUniqueColumnValues(table, columnName) {
    const values = table.array(columnName)
        .filter((value) => value !== null && value !== undefined)
        .map((value) => String(value).trim())
        .filter((value) => value.length > 0);

    return [...new Set(values)];
}

function setInputOptionsMetadata(fieldInputElement, table, displayColumn, valueColumn) {
    if (!(fieldInputElement instanceof HTMLElement)) return;
    if (!isArqueroTable(table)) return;
    if (!table.columnNames().includes(displayColumn) || !table.columnNames().includes(valueColumn)) return;

    const valueByDisplay = new Map();

    for (const row of table.objects()) {
        const displayValue = row?.[displayColumn];
        const realValue = row?.[valueColumn];
        if (displayValue === null || displayValue === undefined || realValue === null || realValue === undefined) continue;
        valueByDisplay.set(String(displayValue).trim(), String(realValue).trim());
    }

    for (const button of fieldInputElement.querySelectorAll("button.cell-option")) {
        if (!(button instanceof HTMLButtonElement)) continue;
        const displayValue = button.textContent?.trim() ?? "";
        const realValue = valueByDisplay.get(displayValue);
        if (isNonEmptyString(realValue)) button.dataset.value = realValue;
    }
}

function setRequiredAndPlaceholder(fieldInputElement, placeholder = "", required = true) {
    if (!(fieldInputElement instanceof HTMLElement)) return;

    const input = fieldInputElement.querySelector("input.field-input__input, input");
    if (!(input instanceof HTMLInputElement)) return;

    input.required = required;
    if (isNonEmptyString(placeholder)) input.placeholder = placeholder.trim();
}

function getCanonicalFieldName(fieldInputElement, input) {
    const rawFieldName = fieldInputElement.dataset.sourceFieldName
        || input.dataset.sourceFieldName
        || input.dataset.fieldName
        || fieldInputElement.dataset.fieldName
        || input.name
        || input.id
        || fieldInputElement.querySelector(".field-input__label, label")?.textContent
        || "";

    const trimmedFieldName = isNonEmptyString(rawFieldName) ? rawFieldName.trim() : "";
    return FIELD_NAME_ALIASES[trimmedFieldName] ?? trimmedFieldName;
}

function clearPopupInputs(popup, fieldInputSelector, inputSelector) {
    for (const fieldInputElement of popup.querySelectorAll(fieldInputSelector)) {
        if (fieldInputElement instanceof HTMLElement) fieldInputElement.classList.remove(MISSING_FIELD_CLASS);

        const input = fieldInputElement.querySelector(inputSelector);
        if (!(input instanceof HTMLInputElement)) continue;
        input.value = "";
        input.classList.remove(MISSING_FIELD_CLASS);
        delete input.dataset.value;
        delete input.dataset.displayValue;
    }
}

function normalizePopupDateToMySQLString(value, label = "date") {
    if (!isNonEmptyString(value) && !isDate(value)) throw new Error(`${label} should be a non-empty date value.`);
    if (isDate(value)) return normalizeAnyDateToMySQLString(value, label);

    const raw = String(value).trim();
    const ymdMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw);
    if (ymdMatch) {
        const year = Number(ymdMatch[1]);
        const month = Number(ymdMatch[2]);
        const day = Number(ymdMatch[3]);
        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day
        ) {
            throw new Error(`${label} must be a valid date.`);
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    const dmyMatch = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(raw);
    if (dmyMatch) {
        const day = Number(dmyMatch[1]);
        const month = Number(dmyMatch[2]);
        const year = Number(dmyMatch[3]);
        const parsedDate = new Date(Date.UTC(year, month - 1, day));

        if (
            parsedDate.getUTCFullYear() !== year ||
            parsedDate.getUTCMonth() !== month - 1 ||
            parsedDate.getUTCDate() !== day
        ) {
            throw new Error(`${label} must be a valid date.`);
        }

        return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    }

    return normalizeAnyDateToMySQLString(raw, label);
}

function normalizeClassList(value, fallback = ["hidden"]) {
    if (Array.isArray(value)) {
        const normalized = value
            .filter(isNonEmptyString)
            .map((className) => className.trim());
        return normalized.length > 0 ? normalized : fallback;
    }

    if (isNonEmptyString(value)) return [value.trim()];
    return fallback;
}

function getPopupHiddenClasses(cfg) {
    const dynamics = isObject(cfg?.dynamics) ? cfg.dynamics : {};
    const popupDynamics = isObject(dynamics.popup) ? dynamics.popup : {};
    const formularyDynamics = isObject(dynamics.formulary) ? dynamics.formulary : {};

    const classCandidate = popupDynamics.click?.toggleClasses
        ?? popupDynamics.toggleClasses
        ?? formularyDynamics.click?.toggleClasses
        ?? formularyDynamics.toggleClasses
        ?? dynamics.hiddenClass;

    return normalizeClassList(classCandidate, ["hidden"]);
}

function stringEquals(a, b) {
    return String(a ?? "").trim() === String(b ?? "").trim();
}

function normalizeDateOnlyForCompare(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return value.toISOString().slice(0, 10);
    }

    const raw = String(value ?? "").trim();
    const match = raw.match(/^(\d{4})[-/](\d{2})[-/](\d{2})/);
    if (!match) return "";

    return `${match[1]}-${match[2]}-${match[3]}`;
}

function dateEquals(a, b) {
    const left = normalizeDateOnlyForCompare(a);
    const right = normalizeDateOnlyForCompare(b);
    return left.length > 0 && right.length > 0 && left === right;
}

function isNumericLike(value) {
    return isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));
}

function bindPopupField(fieldCfg, binderContext) {
    return bindFieldInput(
        binderContext.tablesStates,
        binderContext.tablesInformation,
        binderContext.tableData,
        binderContext.behaviors,
        binderContext.registry,
        binderContext.cssClasses,
        binderContext.options,
        fieldCfg
    );
}; 


// RENDER POPUPS


/**
 * Render a position insertion popup with Position Info on the left and
 * Department Info (plant code and dependent department name) on the right.
 * All inputs start blank. Plant checkboxes filter departments common to every
 * selected plant, and remain open to allow multiple selections.
 * @param {string} containerId Popup overlay id.
 * @param {string} plantsTableId Loaded plants table id.
 * @param {string} departmentsTableId Loaded departments table id.
 * @param {object} tablesStates Shared table state and operation buffer.
 * @param {object} tablesInformation Shared table metadata.
 * @param {object} tableData Base/view table definitions.
 * @param {object} behaviors Grid behaviors.
 * @param {object} registry Grid registry.
 * @param {Array} [syncElementInstructions=[]] Synchronization instructions.
 * @param {object} [cssClasses={}] Grid CSS configuration.
 * @param {object} [options={}] Render options.
 * @param {object} [cfg={}] Popup configuration, including positionsTableId.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertPositionPopup(containerId, plantsTableId, departmentsTableId, tablesStates, tablesInformation, tableData, behaviors, registry, syncElementInstructions = [], cssClasses = {}, options = {}, cfg = {}) {
    const fail = (message) => ({ok: false, error: {message: `Error in [renderInsertPositionPopup]: ${message}`}});
    if (![containerId, plantsTableId, departmentsTableId].every(isNonEmptyString)) return fail("Container and table ids must be non-empty strings.");
    containerId = containerId.trim();
    plantsTableId = plantsTableId.trim();
    departmentsTableId = departmentsTableId.trim();
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") return fail("Invalid shared table state.");
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("Invalid table metadata.");
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views.");
    if (!isObject(behaviors) || !isObject(registry) || typeof registry.getGrid !== "function") return fail("Invalid behaviors or grid registry.");

    const plants = tablesStates[plantsTableId];
    const departments = tablesStates[departmentsTableId];
    for (const [table, tableId, columns] of [
        [plants, plantsTableId, REQUIRED_PLANT_COLUMNS],
        [departments, departmentsTableId, ["departmentId", "departmentName", "plantCode"]]
    ]) {
        if (!isArqueroTable(table)) return fail(`The table "${tableId}" must be loaded.`);
        const result = assertTableColumns(table, columns, tableId, fail);
        if (!result.ok) return result;
    }

    cfg = mergePlainObjects({
        render: {
            fieldInput: {classes: ["field-input"]},
            fieldInputControl: {classes: ["field-input__control"]},
            fieldInputInput: {classes: ["field-input__input"]},
            fieldInputLabel: {classes: ["field-input__label"]},
            fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
            fieldInputDropdown: {classes: ["dropdown", "dropdown--selector", "dropdown--field", "dropdown--field--toolbar", "hidden"]},
            fieldInputDropdownButton: {classes: ["cell-option"]},
            fieldInputDropdownSelectBox: {classes: ["selectbox"]}
        },
        dynamics: {bindInputWritingEnabled: false}
    }, cfg);
    const positionsTableId = isNonEmptyString(cfg.positionsTableId) ? cfg.positionsTableId.trim() : "positions";
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No popup container found with id "${containerId}".`);

    const popup = makeElement("div", {id: "insertPositionPopup", classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {classes: ["popup__title"], text: isNonEmptyString(cfg.title) ? cfg.title.trim() : "Create new position"});
    const closeIcon = makeSvgIcon({id: "insertPositionPopupCloseIcon", classes: ["icon", "icon--close", "icon--white--filter"], href: "../../components/images/sprite.svg#plus_1"});
    header.append(title, closeIcon);
    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroups = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: "insertPositionInfoFields", classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Position Info"}), leftControl);
    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: "insertPositionDepartmentFields", classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Department Info"}), rightControl);
    fieldGroups.append(leftGroup, rightGroup);
    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: "insertPositionCancelPopupButton", classes: ["button", "button--cancel"], text: "Cancel"});
    const confirmButton = makeElement("button", {id: "insertPositionConfirmPopupButton", classes: ["button", "button--insert"], text: "Confirm"});
    cancelButton.type = confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);
    body.append(fieldGroups, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options};
    const fieldConfigs = {};
    try {
        for (const field of [
            {id: "PositionNameInsertPositionInput", fieldName: "positionName", label: "Position Name", parent: leftControl},
            {id: "PlantCodeInsertPositionInput", fieldName: "plantCode", label: "Plant Code", parent: rightControl},
            {id: "DepartmentNameInsertPositionInput", fieldName: "departmentName", label: "Department Name", parent: rightControl}
        ]) {
            let fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const isDropdown = field.fieldName !== "positionName";
            const values = field.fieldName === "plantCode" ? getUniqueColumnValues(plants, "plantCode") : [];
            fieldCfg.render.fieldInputDropdown.enabled = isDropdown;
            if (field.fieldName === "departmentName") fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);
            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;
            const input = fieldInput.querySelector("input");
            input.dataset.sourceFieldName = field.fieldName;
            input.dataset.fieldName = field.fieldName;
            input.readOnly = isDropdown;
            input.disabled = field.fieldName === "departmentName";
            setRequiredAndPlaceholder(fieldInput, field.fieldName === "departmentName" ? "Select a plant first" : "", true);
            field.parent.appendChild(fieldInput);
            if (field.fieldName === "plantCode") {
                const dropdown = fieldInput.querySelector("div.dropdown");
                dropdown.classList.remove("dropdown--selector");
                dropdown.classList.add("dropdown--checkbox");
                unwrapSync(renderCallbacks.renderHTMLCheckboxColumnSelector(values, dropdown.id, {
                    div: ["checkbox"], label: ["col-option"], ...cssClasses.classesMenu
                }));
                for (const checkbox of dropdown.querySelectorAll('input[type="checkbox"]')) {
                    checkbox.checked = false;
                    checkbox.value = checkbox.dataset.col;
                    checkbox.name = "plantCode";
                }
            }
            fieldConfigs[field.fieldName] = fieldCfg;
            // Plant binding waits until the dependent field exists.
            if (field.fieldName !== "plantCode") unwrapSync(bindPopupField({...fieldCfg, events: {}}, binderContext));
        }
        unwrapSync(bindPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu(
            "PlantCodeInsertPositionInput", "Dropdown_DepartmentNameInsertPositionInput", departmentsTableId,
            binderContext, fieldConfigs.plantCode, fieldConfigs.departmentName
        ));
    } catch (err) {
        return fail(err?.message ?? "Could not render or bind the position popup fields.");
    }

    for (const element of [cancelButton, closeIcon]) {
        element.addEventListener("click", async (event) => {
            try {
                unwrapSync(onClickCancelButtonInsertPositionPopUp(event, containerId, tablesStates, cfg));
            } catch (err) {
                await unwrap(window.api.showErrorDialog("The position popup could not be cancelled.", err?.message ?? "Unknown error", "Error"));
            }
        });
    }
    confirmButton.addEventListener("click", async (event) => {
        if (confirmButton.disabled) return;
        confirmButton.disabled = true;
        try {
            await unwrap(onClickConfirmButtonInsertPositionPopUp(event, positionsTableId, departmentsTableId, plantsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElementInstructions, options, cfg));
        } catch (err) {
            await unwrap(window.api.showErrorDialog("The position could not be inserted.", err?.message ?? "Unknown error", "Error"));
        } finally {
            confirmButton.disabled = false;
        }
    });
    return {ok: true, data: {popup}};
}


/**
 * Render the quantity-change insertion popup and bind its interactive controls.
 *
 * The left side is rendered from the DeftaParts hierarchy configured in `cfg.hierarchy`.
 * The right side is rendered from the local quantity-change fields defined in this module.
 * The Confirm button is bound to `onClickConfirmButtonInsertQuantityChangePopUp`, while
 * the Cancel button is bound to `onClickCancelButtonInsertQuantityChangePopUp`.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} deftaPartsTableId table-state id containing DeftaParts rows.
 * @param {string} qtyChangesTypeTableId table-state id containing QtyChangesType rows.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {object} cssClasses optional CSS class configuration.
 * @param {object} options optional render/binder options.
 * @param {object} cfg popup render, dynamics, hierarchy and event configuration.
 * @returns {{ok: true, data: {popup: HTMLElement, hierarchy: object}} | {ok: false, error: {message: string}}}
 */
export function renderInsertQuantityChangePopup(
    containerId,
    deftaPartsTableId,
    qtyChangesTypeTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertQuantityChangePopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(deftaPartsTableId)) return fail("deftaPartsTableId must be a non-empty string.");
    if (!isNonEmptyString(qtyChangesTypeTableId)) return fail("qtyChangesTypeTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");

    deftaPartsTableId = deftaPartsTableId.trim();
    qtyChangesTypeTableId = qtyChangesTypeTableId.trim();
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const deftaParts = tablesStates[deftaPartsTableId];
    const qtyChangesType = tablesStates[qtyChangesTypeTableId];
    if (!isArqueroTable(deftaParts)) return fail(`The table state for deftaPartsTableId "${deftaPartsTableId}" is not a valid Arquero table.`);
    if (!isArqueroTable(qtyChangesType)) return fail(`The table state for qtyChangesTypeTableId "${qtyChangesTypeTableId}" is not a valid Arquero table.`);

    const deftaPartColumnsOk = assertTableColumns(deftaParts, REQUIRED_DEFTA_PART_COLUMNS, deftaPartsTableId, fail);
    if (!deftaPartColumnsOk.ok) return deftaPartColumnsOk;

    const qtyChangeTypeColumnsOk = assertTableColumns(qtyChangesType, REQUIRED_QTY_CHANGE_TYPE_COLUMNS, qtyChangesTypeTableId, fail);
    if (!qtyChangeTypeColumnsOk.ok) return qtyChangeTypeColumnsOk;

    // guard default parameters and types for cfg 
    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: popupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: popupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const textContainer = makeElement("div", {classes: ["popup__text-container"]});
    const budgetScenarioTitle = makeElement("h3", {
        id: popupIds.budgetScenarioTitle,
        classes: ["popup__text-title"],
        text: isNonEmptyString(cfg.budgetScenarioLabel) ? cfg.budgetScenarioLabel.trim() : DEFAULT_BUDGET_SCENARIO_LABEL
    });
    textContainer.appendChild(budgetScenarioTitle);

    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: popupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Defta Part Key"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: popupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Data"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: popupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: popupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(textContainer, fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    const hierarchyCfg = normalizeHierarchyCfg(cfg, deftaPartsTableId);
    let hierarchyRenderData;

    try {
        hierarchyRenderData = unwrapSync(renderCallbacks.renderInputFieldGroupWithHierarchy(popupIds.leftFields, tablesStates, hierarchyCfg));

        for (const inputFieldId of Object.keys(hierarchyCfg.hierarchy)) {
            const fieldCfg = withHierarchySelectionEvent(
                cloneCfgForFieldInput(hierarchyCfg, inputFieldId),
                inputFieldId,
                popupIds.leftFields,
                tablesStates
            );
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding the Defta Part hierarchy fields."}`
            }
        };
    }

    for (const input of leftControl.querySelectorAll("input.field-input__input, input")) {
        if (input instanceof HTMLInputElement) input.required = true;
    }

    try {
        for (const field of manualFields) {
            let fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const dropdownValues = isNonEmptyString(field.dropdownColumn)
                ? getUniqueColumnValues(qtyChangesType, field.dropdownColumn)
                : [];

            if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);
            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }
            if (field.id === "TypeOfChangeInsertQtyInput") {
                setInputOptionsMetadata(fieldInput, qtyChangesType, "Type", "IdQtyChangesType");
            }

            rightControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding popup data fields."}`
            }
        };
    }

    // now we also log this
    const hidePopup = () => {
        // get the groupId
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        // get the opId
        const opId = tablesStates.getOpCounter();
        // generate the classes to hide the popup
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    }

    closeIcon.addEventListener("click", hidePopup);

    // bind the cancel button to the cancellation callback, which simply hides the popup and clears its inputs.
    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertQuantityChangePopUp } = await import("../../../pages/budgetQtySetting/popUp/callbacks.js");
            const result = onClickCancelButtonInsertQuantityChangePopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The quantity change popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the quantity change popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    // bind the confirmation button to the insertion callback.
    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertQuantityChangePopUp } = await import("../../../pages/budgetQtySetting/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertQuantityChangePopUp(
                event,
                isNonEmptyString(cfg.budgetQtyChangesTableId) ? cfg.budgetQtyChangesTableId.trim() : DEFAULT_BUDGET_QTY_CHANGES_TABLE_ID,
                deftaPartsTableId,
                qtyChangesTypeTableId,
                tableData,
                tablesStates,
                registry, 
                tablesInformation,
                behaviors, 
                cssClasses,
                syncElementInstructions,
                options,               
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The quantity change could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the quantity change.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            hierarchy: hierarchyRenderData
        }
    };
};


/**
 * Render the skill insertion popup.
 *
 * The left side renders the Skill Info fields.
 * The right side renders the SkillGroups Info fields from `skillGroupsTableId`.
 * The Cancel button is bound to `onClickCancelButtonInsertSkillPopUp`, while
 * the Confirm button is bound to the Skills popup insert callback from
 * `pages/skills/popUp/callbacks.js`.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} skillGroupsTableId table-state id containing skillGroups rows.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions kept for API parity.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {object} [options={}] optional render/binder options.
 * @param {object} [cfg={}] popup render, dynamics and event configuration.
 * @param {string} [cfg.skillsTableId="skills"] table-state id for the loaded skills table.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertSkillPopup(
    containerId,
    skillGroupsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertSkillPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(skillGroupsTableId)) return fail("skillGroupsTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");

    skillGroupsTableId = skillGroupsTableId.trim();
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const skillGroups = tablesStates[skillGroupsTableId];
    if (!isArqueroTable(skillGroups)) return fail(`The table state for skillGroupsTableId "${skillGroupsTableId}" is not a valid Arquero table.`);

    const skillGroupColumnsOk = assertTableColumns(skillGroups, REQUIRED_SKILL_GROUP_COLUMNS, skillGroupsTableId, fail);
    if (!skillGroupColumnsOk.ok) return skillGroupColumnsOk;

    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: insertSkillPopupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_INSERT_SKILL_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: insertSkillPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: insertSkillPopupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Skills Info"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: insertSkillPopupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "SkillGroups Info"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: insertSkillPopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: insertSkillPopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    try {
        for (const field of insertSkillInfoFields) {
            const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }

            leftControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding skill info fields."}`
            }
        };
    }

    try {
        for (const field of insertSkillGroupInfoFields) {
            let fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const dropdownValues = isNonEmptyString(field.dropdownColumn)
                ? getUniqueColumnValues(skillGroups, field.dropdownColumn)
                : [];

            if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }

            if (isNonEmptyString(field.dropdownColumn) && isNonEmptyString(field.valueColumn)) {
                setInputOptionsMetadata(fieldInput, skillGroups, field.dropdownColumn, field.valueColumn);
            }

            rightControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding skill group fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    // bind the cancel button to the cancellation callback, which simply hides the popup and clears its inputs.
    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertSkillPopUp } = await import("../../../pages/skills/popUp/callbacks.js");
            const result = onClickCancelButtonInsertSkillPopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The skill popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the skill popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    // bind the confirmation button to the insertion callback.
    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertSkillPopUp } = await import("../../../pages/skills/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertSkillPopUp(
                event,
                isNonEmptyString(cfg.skillsTableId) ? cfg.skillsTableId.trim() : DEFAULT_SKILLS_TABLE_ID,
                skillGroupsTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The skill could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the skill.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup
        }
    };
};

/**
 * Render the employee insertion popup.
 *
 * Employee ID, Name and Surname are free-text fields. Category is populated
 * from the loaded employeeCategories table and is read-only so its value can
 * only be changed by selecting one of the dropdown options.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} employeeCategoriesTableId table-state id containing employee category rows.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions kept for API parity.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {object} [options={}] optional render/binder options.
 * @param {object} [cfg={}] popup render, dynamics and event configuration.
 * @param {string} [cfg.employeesTableId="employees"] table-state id for the loaded employees table.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertEmployeePopup(
    containerId,
    employeeCategoriesTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertEmployeePopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(employeeCategoriesTableId)) return fail("employeeCategoriesTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");

    employeeCategoriesTableId = employeeCategoriesTableId.trim();
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const employeeCategories = tablesStates[employeeCategoriesTableId];
    if (!isArqueroTable(employeeCategories)) {
        return fail(`The table state for employeeCategoriesTableId "${employeeCategoriesTableId}" is not a valid Arquero table.`);
    }

    const employeeCategoryColumnsOk = assertTableColumns(
        employeeCategories,
        REQUIRED_EMPLOYEE_CATEGORY_COLUMNS,
        employeeCategoriesTableId,
        fail
    );
    if (!employeeCategoryColumnsOk.ok) return employeeCategoryColumnsOk;

    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: insertEmployeePopupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_INSERT_EMPLOYEE_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: insertEmployeePopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: insertEmployeePopupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Employee Info"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: insertEmployeePopupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Category"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: insertEmployeePopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: insertEmployeePopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    try {
        for (const field of insertEmployeeInfoFields) {
            const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }

            leftControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding employee info fields."}`
            }
        };
    }

    try {
        for (const field of insertEmployeeCategoryFields) {
            let fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const dropdownValues = getUniqueColumnValues(employeeCategories, field.dropdownColumn);

            if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
                input.readOnly = field.readOnly === true;
                input.setAttribute("aria-readonly", String(input.readOnly));
                input.setAttribute("aria-haspopup", "listbox");
            }

            setInputOptionsMetadata(fieldInput, employeeCategories, field.dropdownColumn, field.valueColumn);

            rightControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding employee category fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertEmployeePopUp } = await import("../../../pages/employees/popUp/callbacks.js");
            const result = onClickCancelButtonInsertEmployeePopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The employee popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the employee popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertEmployeePopUp } = await import("../../../pages/employees/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertEmployeePopUp(
                event,
                isNonEmptyString(cfg.employeesTableId) ? cfg.employeesTableId.trim() : DEFAULT_EMPLOYEES_TABLE_ID,
                employeeCategoriesTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The employee could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the employee.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup
        }
    };
};

/**
 * Render the employee-category insertion popup.
 *
 * The popup contains one required, writable `category` field. Cancel and
 * Confirm delegate to the employeeCategories page popup callbacks.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} employeeCategoriesTableId table-state id for the loaded employeeCategories table.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions kept for API parity.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {object} [options={}] optional render/binder options.
 * @param {object} [cfg={}] popup render, dynamics and event configuration.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertEmployeeCategoriesPopup(
    containerId,
    employeeCategoriesTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertEmployeeCategoriesPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(employeeCategoriesTableId)) return fail("employeeCategoriesTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");

    employeeCategoriesTableId = employeeCategoriesTableId.trim();
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const employeeCategories = tablesStates[employeeCategoriesTableId];
    if (!isArqueroTable(employeeCategories)) {
        return fail(`The table state for employeeCategoriesTableId "${employeeCategoriesTableId}" is not a valid Arquero table.`);
    }

    const employeeCategoryColumnsOk = assertTableColumns(
        employeeCategories,
        REQUIRED_EMPLOYEE_CATEGORY_COLUMNS,
        employeeCategoriesTableId,
        fail
    );
    if (!employeeCategoryColumnsOk.ok) return employeeCategoryColumnsOk;

    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: insertEmployeeCategoriesPopupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_INSERT_EMPLOYEE_CATEGORY_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: insertEmployeeCategoriesPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x1", "popup-field-groups-fit-content"]});
    const group = makeElement("div", {classes: ["field-input-group"]});
    const control = makeElement("div", {id: insertEmployeeCategoriesPopupIds.fields, classes: ["field-input-group__control", "vertical"]});
    group.append(makeElement("span", {classes: ["field-input-group__label"], text: "Employee Category Data"}), control);
    fieldGroupsGrid.append(group);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: insertEmployeeCategoriesPopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: insertEmployeeCategoriesPopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    try {
        for (const field of insertEmployeeCategoriesDataFields) {
            const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }

            control.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding the employee category field."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertEmployeeCategoryPopUp } = await import("../../../pages/employeeCategories/popUp/callbacks.js");
            const result = onClickCancelButtonInsertEmployeeCategoryPopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The employee category popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the employee category popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertEmployeeCategoryPopUp } = await import("../../../pages/employeeCategories/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertEmployeeCategoryPopUp(
                event,
                employeeCategoriesTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The employee category could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the employee category.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup
        }
    };
};

/**
 * Render the department insertion popup.
 *
 * The left side contains the department name input. The right side contains a
 * plant-code checkbox selector populated from the current plants table in
 * `tablesStates`. Confirm creates one department for each checked plant.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} plantsTableId table-state id containing the plants rows.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions kept for API parity.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {object} [options={}] optional render/binder options.
 * @param {object} [cfg={}] popup render, dynamics and event configuration.
 * @param {string} [cfg.departmentsTableId="departments"] table-state id for the loaded departments table.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertDepartmentsPopup(
    containerId,
    plantsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertDepartmentsPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(plantsTableId)) return fail("plantsTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");

    plantsTableId = plantsTableId.trim();
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const plants = tablesStates[plantsTableId];
    if (!isArqueroTable(plants)) return fail(`The table state for plantsTableId "${plantsTableId}" is not a valid Arquero table.`);

    const plantColumnsOk = assertTableColumns(plants, REQUIRED_PLANT_COLUMNS, plantsTableId, fail);
    if (!plantColumnsOk.ok) return plantColumnsOk;

    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: insertDepartmentsPopupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_INSERT_DEPARTMENTS_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: insertDepartmentsPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: insertDepartmentsPopupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Department Info"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: insertDepartmentsPopupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Plant Info"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: insertDepartmentsPopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: insertDepartmentsPopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    try {
        for (const field of insertDepartmentsInfoFields) {
            const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }

            leftControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding department fields."}`
            }
        };
    }

    try {
        for (const field of insertDepartmentsPlantFields) {
            const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const dropdownValues = getUniqueColumnValues(plants, field.dropdownColumn);
            fieldCfg.render.fieldInputDropdown.enabled = true;
            fieldCfg.events = {};

            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, "Select one or more plants", field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
                input.readOnly = true;
            }

            rightControl.appendChild(fieldInput);
            const dropdown = fieldInput.querySelector("div.dropdown");
            dropdown.classList.remove("dropdown--selector");
            dropdown.classList.add("dropdown--checkbox");
            unwrapSync(renderCallbacks.renderHTMLCheckboxColumnSelector(dropdownValues, dropdown.id, {
                div: ["checkbox"], label: ["col-option"], ...cssClasses.classesMenu
            }));
            for (const checkbox of dropdown.querySelectorAll('input[type="checkbox"]')) {
                checkbox.checked = false;
                checkbox.value = checkbox.dataset.col;
                checkbox.name = "plantCode";
            }
            dropdown.addEventListener("change", event => {
                if (!(event.target instanceof HTMLInputElement) || event.target.type !== "checkbox") return;
                event.stopPropagation();
                const plantCodes = Array.from(dropdown.querySelectorAll('input[type="checkbox"]:checked'), checkbox => checkbox.value);
                input.value = plantCodes.join(", ");
                input.title = input.value;
                input.dataset.value = JSON.stringify(plantCodes);
                input.dataset.displayValue = input.value;
                if (plantCodes.length > 0) fieldInput.classList.remove(MISSING_FIELD_CLASS);
            });
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding plant fields."}`
            }
        };
    }

    for (const cancelControl of [cancelButton, closeIcon]) {
        cancelControl.addEventListener("click", async (event) => {
            cancelButton.disabled = true;
            try {
                const { onClickCancelButtonInsertDepartmentsPopUp } = await import("../../../pages/departments/popUp/callbacks.js");
                const result = onClickCancelButtonInsertDepartmentsPopUp(event, containerId, tablesStates, cfg);
                if (result?.ok === false) {
                    await unwrap(window.api.showErrorDialog(
                        "The department popup could not be cancelled cleanly.",
                        result.error?.message ?? "Unknown error",
                        "Error"
                    ));
                }
            } catch (err) {
                try {
                    await unwrap(window.api.showErrorDialog(
                        "An error occurred while cancelling the department popup.",
                        err?.message ?? "Unknown error",
                        "Error"
                    ));
                } catch (_) {}
            } finally {
                cancelButton.disabled = false;
            }
        });
    }

    confirmButton.addEventListener("click", async (event) => {
        if (confirmButton.disabled) return;
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertDepartmentsPopUp } = await import("../../../pages/departments/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertDepartmentsPopUp(
                event,
                isNonEmptyString(cfg.departmentsTableId) ? cfg.departmentsTableId.trim() : DEFAULT_DEPARTMENTS_TABLE_ID,
                plantsTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The department could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the department.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup
        }
    };
};

/**
 * Render the plant insertion popup.
 *
 * Plant code and plant name are displayed under "Plant Info". Country and
 * city are displayed under "Location Info". All four inputs are required.
 * The Confirm button delegates insertion to the plants page popup callback.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} plantsTableId table-state id for the loaded plants table.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions kept for API parity.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {object} [options={}] optional render/binder options.
 * @param {object} [cfg={}] popup render, dynamics and event configuration.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertPlantsPopup(
    containerId,
    plantsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertPlantsPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    if (!isNonEmptyString(plantsTableId)) return fail("plantsTableId must be a non-empty string.");

    containerId = containerId.trim();
    plantsTableId = plantsTableId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const plants = tablesStates[plantsTableId];
    if (!isArqueroTable(plants)) return fail(`The table state for plantsTableId "${plantsTableId}" is not a valid Arquero table.`);

    const plantColumnsOk = assertTableColumns(plants, REQUIRED_INSERT_PLANT_COLUMNS, plantsTableId, fail);
    if (!plantColumnsOk.ok) return plantColumnsOk;

    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: insertPlantsPopupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_INSERT_PLANTS_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: insertPlantsPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});

    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: insertPlantsPopupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Plant Info"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: insertPlantsPopupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Location Info"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: insertPlantsPopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: insertPlantsPopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    try {
        const fieldGroups = [
            {fields: insertPlantsInfoFields, control: leftControl},
            {fields: insertPlantsLocationFields, control: rightControl}
        ];

        for (const {fields, control} of fieldGroups) {
            for (const field of fields) {
                const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
                const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
                if (!(fieldInput instanceof HTMLElement)) {
                    return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);
                }

                fieldInput.dataset.sourceFieldName = field.fieldName;
                fieldInput.dataset.fieldName = field.fieldName;

                setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
                const input = fieldInput.querySelector("input.field-input__input, input");
                if (input instanceof HTMLInputElement) {
                    input.dataset.sourceFieldName = field.fieldName;
                    input.dataset.fieldName = field.fieldName;
                }

                control.appendChild(fieldInput);
                unwrapSync(bindPopupField(fieldCfg, binderContext));
            }
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding plant fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertDepartmentsPopUp } = await import("../../../pages/plants/popUp/callbacks.js");
            const result = onClickCancelButtonInsertDepartmentsPopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The plant popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the plant popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertPlantsPopUp } = await import("../../../pages/plants/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertPlantsPopUp(
                event,
                plantsTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The plant could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the plant.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup
        }
    };
};

/**
 * Render the skill-group insertion popup.
 *
 * The popup contains one field group, "Skill Group Data", with one required
 * text input labelled `skillGroup`. The Cancel and Confirm buttons are bound to
 * the skillGroups page popup callbacks.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} skillGroupsTableId table-state id for the loaded skillGroups table.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions kept for API parity.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {object} [options={}] optional render/binder options.
 * @param {object} [cfg={}] popup render, dynamics and event configuration.
 * @returns {{ok: true, data: {popup: HTMLElement}} | {ok: false, error: {message: string}}}
 */
export function renderInsertSkillGroupPopup(
    containerId,
    skillGroupsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertSkillGroupPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(skillGroupsTableId)) return fail("skillGroupsTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");

    skillGroupsTableId = skillGroupsTableId.trim();
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const skillGroups = tablesStates[skillGroupsTableId];
    if (!isArqueroTable(skillGroups)) return fail(`The table state for skillGroupsTableId "${skillGroupsTableId}" is not a valid Arquero table.`);

    const skillGroupColumnsOk = assertTableColumns(skillGroups, REQUIRED_SKILL_GROUP_COLUMNS, skillGroupsTableId, fail);
    if (!skillGroupColumnsOk.ok) return skillGroupColumnsOk;

    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: insertSkillGroupPopupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_INSERT_SKILL_GROUP_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: insertSkillGroupPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x1", "popup-field-groups-fit-content"]});
    const group = makeElement("div", {classes: ["field-input-group"]});
    const control = makeElement("div", {id: insertSkillGroupPopupIds.fields, classes: ["field-input-group__control", "vertical"]});
    group.append(makeElement("span", {classes: ["field-input-group__label"], text: "Skill Group Data"}), control);
    fieldGroupsGrid.append(group);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: insertSkillGroupPopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: insertSkillGroupPopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    try {
        for (const field of insertSkillGroupDataFields) {
            const fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, [], fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }

            control.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding skill group fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertSkillGroupPopUp } = await import("../../../pages/skillGroups/popUp/callbacks.js");
            const result = onClickCancelButtonInsertSkillGroupPopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The skill group popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the skill group popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertSkillGroupPopUp } = await import("../../../pages/skillGroups/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertSkillGroupPopUp(
                event,
                skillGroupsTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The skill group could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the skill group.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup
        }
    };
};


/**
 * Render the quantity-change insertion popup and bind its interactive controls.
 *
 * The left side is rendered from the DeftaParts hierarchy configured in `cfg.hierarchy`.
 * The right side is rendered from the local quantity-change fields defined in this module.
 * The Confirm button is bound to `onClickConfirmButtonInsertQuantityChangePopUp`, while
 * the Cancel button is bound to `onClickCancelButtonInsertQuantityChangePopUp`.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} deftaPartsTableId table-state id containing DeftaParts rows.
 * @param {string} qtyChangesTypeTableId table-state id containing QtyChangesType rows.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {object} cssClasses optional CSS class configuration.
 * @param {object} options optional render/binder options.
 * @param {object} cfg popup render, dynamics, hierarchy and event configuration.
 * @returns {{ok: true, data: {popup: HTMLElement, hierarchy: object}} | {ok: false, error: {message: string}}}
 */
export function renderInsertPriceChangePopup(
    containerId,
    deftaPartsTableId,
    priceChangesTypeTableId,
    actualSalesPriceTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElementInstructions = [],
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertPriceChangePopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(deftaPartsTableId)) return fail("deftaPartsTableId must be a non-empty string.");
    if (!isNonEmptyString(priceChangesTypeTableId)) return fail("priceChangesTypeTableId must be a non-empty string.");
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    if (!isNonEmptyString(actualSalesPriceTableId)) return fail("actualSalesPriceTableId must be a non-empty string.");

    deftaPartsTableId = deftaPartsTableId.trim();
    priceChangesTypeTableId = priceChangesTypeTableId.trim();
    containerId = containerId.trim();
    actualSalesPriceTableId = actualSalesPriceTableId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    const deftaParts = tablesStates[deftaPartsTableId];
    const priceChangesType = tablesStates[priceChangesTypeTableId];
    const actualSalesPrice = tablesStates[actualSalesPriceTableId];
    if (!isArqueroTable(deftaParts)) return fail(`The table state for deftaPartsTableId "${deftaPartsTableId}" is not a valid Arquero table.`);
    if (!isArqueroTable(priceChangesType)) return fail(`The table state for priceChangesTypeTableId "${priceChangesTypeTableId}" is not a valid Arquero table.`);
    if (!isArqueroTable(actualSalesPrice)) return fail(`The table state for actualSalesPriceTableId "${actualSalesPriceTableId}" is not a valid Arquero table.`);

    const deftaPartColumnsOk = assertTableColumns(deftaParts, REQUIRED_DEFTA_PART_COLUMNS, deftaPartsTableId, fail);
    if (!deftaPartColumnsOk.ok) return deftaPartColumnsOk;

    const priceChangeTypeColumnsOk = assertTableColumns(priceChangesType, REQUIRED_PRICE_CHANGE_TYPE_COLUMNS, priceChangesTypeTableId, fail);
    if (!priceChangeTypeColumnsOk.ok) return priceChangeTypeColumnsOk;

    // guard default parameters and types for cfg
    cfg = isObject(cfg) ? cfg : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const popup = makeElement("div", {id: popupIds.popup, classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : DEFAULT_POPUP_TITLE
    });
    const closeIcon = makeSvgIcon({
        id: popupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const textContainer = makeElement("div", {classes: ["popup__text-container"]});
    const budgetScenarioTitle = makeElement("h3", {
        id: popupIds.budgetScenarioTitle,
        classes: ["popup__text-title"],
        text: isNonEmptyString(cfg.budgetScenarioLabel) ? cfg.budgetScenarioLabel.trim() : DEFAULT_BUDGET_SCENARIO_LABEL
    });
    textContainer.appendChild(budgetScenarioTitle);

    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: popupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Defta Part Key"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: popupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Data"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: popupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: popupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(textContainer, fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses: isObject(cssClasses) ? cssClasses : {},
        options: isObject(options) ? options : {}
    };

    const hierarchyCfg = normalizeHierarchyCfg(cfg, deftaPartsTableId);
    let hierarchyRenderData;

    let actualSalesPriceField = {
        id: "ActualSalesPriceInsertPriceChangeInput",
        label: "Actual Price",
        fieldName: "ActualPrice",
        required: true
    };

    try {
        hierarchyRenderData = unwrapSync(renderCallbacks.renderInputFieldGroupWithHierarchy(popupIds.leftFields, tablesStates, hierarchyCfg));
        // add the actual sales price
        for (const field of [actualSalesPriceField]) {
            let fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const dropdownValues = isNonEmptyString(field.dropdownColumn)
                ? getUniqueColumnValues(priceChangesType, field.dropdownColumn)
                : [];

            if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);
            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }
            leftControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
        for (const inputFieldId of Object.keys(hierarchyCfg.hierarchy)) {
            const fieldCfg = withHierarchySelectionEventForActualPriceUpdate(
                cloneCfgForFieldInput(hierarchyCfg, inputFieldId),
                inputFieldId,
                popupIds.leftFields,
                tablesStates,
                actualSalesPriceTableId
            );
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }


    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding the Defta Part hierarchy fields."}`
            }
        };
    }

    for (const input of leftControl.querySelectorAll("input.field-input__input, input")) {
        if (input instanceof HTMLInputElement) input.required = true;
    }

    try {
        for (const field of manualFieldsPriceChanges) {
            let fieldCfg = cloneCfgForFieldInput(cfg, field.id);
            const dropdownValues = isNonEmptyString(field.dropdownColumn)
                ? getUniqueColumnValues(priceChangesType, field.dropdownColumn)
                : [];

            if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

            const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
            if (!(fieldInput instanceof HTMLElement)) return fail(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);
            fieldInput.dataset.sourceFieldName = field.fieldName;
            fieldInput.dataset.fieldName = field.fieldName;

            setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);
            const input = fieldInput.querySelector("input.field-input__input, input");
            if (input instanceof HTMLInputElement) {
                input.dataset.sourceFieldName = field.fieldName;
                input.dataset.fieldName = field.fieldName;
            }
            if (field.id === "TypeOfChangeInsertPriceChangeInput") {
                setInputOptionsMetadata(fieldInput, priceChangesType, "Type", "IdPriceChangesType");
            }

            rightControl.appendChild(fieldInput);
            unwrapSync(bindPopupField(fieldCfg, binderContext));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding popup data fields."}`
            }
        };
    }

    // now we also log this
    const hidePopup = () => {
        // get the groupId
        const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        // get the opId
        const opId = tablesStates.getOpCounter();
        // generate the classes to hide the popup
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    }

    closeIcon.addEventListener("click", hidePopup);

    // bind the cancel button to the cancellation callback, which simply hides the popup and clears its inputs.
    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertPriceChangePopUp } = await import("../../../pages/budgetPriceSetting/popUp/callbacks.js");
            const result = onClickCancelButtonInsertPriceChangePopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The price change popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the price change popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    // bind the confirmation button to the insertion callback.
    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertPriceChangePopUp } = await import("../../../pages/budgetPriceSetting/popUp/callbacks.js");
            const result = await onClickConfirmButtonInsertPriceChangePopUp(
                event,
                isNonEmptyString(cfg.budgetPriceChangesTableId) ? cfg.budgetPriceChangesTableId.trim() : DEFAULT_BUDGET_PRICE_CHANGES_TABLE_ID,
                deftaPartsTableId,
                priceChangesTypeTableId,
                actualSalesPriceTableId,
                tableData,
                tablesStates,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The price change could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the price change.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            hierarchy: hierarchyRenderData
        }
    };
};


/**
 * Render the Add Volumes to Vehicle/Plant popup with fixed manual fields.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} vehiclePlantTableId table-state id for the Vehicle/Plant table.
 * @param {string} volumesTableId table-state id for the Volumes table.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tableData page table data definition.
 * @param {object} tablesInformation loaded tables metadata.
 * @param {object} behaviors page table behaviors.
 * @param {object} registry page grid registry.
 * @param {object} cssClasses page CSS class map.
 * @param {Array} syncElementInstructions elements to sync after refresh.
 * @param {object} options page render/options map.
 * @param {object} cfg popup render and dynamics configuration.
 * 
 * @returns {{ok: true, data: {popup: HTMLElement, fields: {left: HTMLElement[], right: HTMLElement[]}}} | {ok: false, error: {message: string}}} standard response for a sync task.
 */
export function renderAddVolumesToVehiclePlantPopup(
    containerId,
    vehiclePlantTableId,
    volumesTableId,
    tablesStates,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    cssClasses = {},
    syncElementInstructions = [],
    options = {},
    cfg = {}
) {
    const functionName = "renderAddVolumesToVehiclePlantPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    containerId = containerId.trim();
    if (!isNonEmptyString(vehiclePlantTableId)) return fail("vehiclePlantTableId must be a non-empty string.");
    vehiclePlantTableId = vehiclePlantTableId.trim();
    if (!isNonEmptyString(volumesTableId)) return fail("volumesTableId must be a non-empty string.");
    volumesTableId = volumesTableId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");

    cfg = isObject(cfg) ? cfg : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const addVolumesPopupIds = {
        cancelButton: "cancelPopupButton",
        confirmButton: "confirmPopupButton"
    };

    const leftFields = [
        {
            inputId: "Input_FromDate",
            label: "From Date",
            placeholder: "yyyy-mm-dd",
            fieldName: "FromDate"
        },
        {
            inputId: "Input_ToDate",
            label: "To Date",
            placeholder: "yyyy-mm-dd",
            fieldName: "ToDate"
        }
    ];

    const rightFields = [
        {
            inputId: "Input_Quantity",
            label: "Quantity",
            fieldName: "Quantity"
        }
    ];

    const popup = makeElement("div", {classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : "Add Volumes to Vehicle/Plant"
    });
    const closeIcon = makeSvgIcon({
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const textContainer = makeElement("div", {classes: ["popup__text-container"]});
    const vehiclePlantTitle = makeElement("h3", {
        classes: ["popup__text-title"],
        text: isNonEmptyString(cfg.vehiclePlantLabel) ? cfg.vehiclePlantLabel.trim() : "[[CompanyCode][PlantName][Reference]]"
    });
    textContainer.appendChild(vehiclePlantTitle);

    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {classes: ["field-input-group__control"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Time"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {classes: ["field-input-group__control"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Data"}), rightControl);

    const renderedLeftFields = [];
    const renderedRightFields = [];

    try {
        for (const field of leftFields) {
            const fieldInput = makeElement("div", {classes: ["field-input"]});
            if ("fieldName" in field) fieldInput.dataset.fieldName = field.fieldName;
            const label = makeElement("label", {classes: ["field-input__label"], text: field.label});
            label.htmlFor = field.inputId;

            const fieldControl = makeElement("div", {classes: ["field-input__control"]});
            const input = makeElement("input", {id: field.inputId, classes: ["field-input__input"]});
            input.name = field.inputId;
            input.type = "text";
            input.autocomplete = "off";
            if (isNonEmptyString(field.placeholder)) input.placeholder = field.placeholder;
            input.required = true;

            fieldControl.appendChild(input);
            fieldInput.append(label, fieldControl);
            leftControl.appendChild(fieldInput);
            renderedLeftFields.push(fieldInput);
        }

        for (const field of rightFields) {
            const fieldInput = makeElement("div", {classes: ["field-input"]});
            if ("fieldName" in field) fieldInput.dataset.fieldName = field.fieldName;
            const label = makeElement("label", {classes: ["field-input__label"], text: field.label});
            label.htmlFor = field.inputId;

            const fieldControl = makeElement("div", {classes: ["field-input__control"]});
            const input = makeElement("input", {id: field.inputId, classes: ["field-input__input"]});
            input.name = field.inputId;
            input.type = "text";
            input.autocomplete = "off";
            if (isNonEmptyString(field.placeholder)) input.placeholder = field.placeholder;
            input.required = true;

            fieldControl.appendChild(input);
            fieldInput.append(label, fieldControl);
            rightControl.appendChild(fieldInput);
            renderedRightFields.push(fieldInput);
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering popup fields."}`
            }
        };
    }

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: addVolumesPopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: addVolumesPopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonAddVolumesToVehiclePlantPopup } = await import("../../../pages/volumesManagement/popup/callback.js");
            const result = await onClickConfirmButtonAddVolumesToVehiclePlantPopup(
                event,
                vehiclePlantTableId,
                volumesTableId,
                tablesStates,
                tableData,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                syncElementInstructions,
                options,
                cfg
            );

            if (result?.ok === false && globalThis.window?.api?.showErrorDialog) {
                await unwrap(window.api.showErrorDialog(
                    "The volumes could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Add Volumes"
                ));
            }
        } catch (err) {
            if (globalThis.window?.api?.showErrorDialog) {
                try {
                    await unwrap(window.api.showErrorDialog(
                        "An error occurred while adding volumes.",
                        err?.message ?? "Unknown error",
                        "Add Volumes"
                    ));
                } catch (_) {}
            }
        } finally {
            confirmButton.disabled = false;
        }
    });
    tail.append(cancelButton, confirmButton);

    body.append(textContainer, fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const hidePopup = () => {
        const groupId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertQuantityChangePopUp } = await import("../../../pages/budgetQtySetting/popUp/callbacks.js");
            const result = onClickCancelButtonInsertQuantityChangePopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The quantity change popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the quantity change popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            fields: {
                left: renderedLeftFields,
                right: renderedRightFields
            }
        }
    };
};

/**
 * Render the Add Quantities and Prices popup and bind its Insert button.
 *
 * The popup itself owns the button binding: when the user clicks Confirm,
 * this function calls onClickAddBudgetQtyPricePopUp with the table ids and
 * page dependencies received here. The final `cfg` argument is only for popup
 * rendering/dynamics, while `callbackCfg` is forwarded to the insert callback
 * for extra table ids such as dtBudgetPriceChangesApp/dtBudgetQtyChangesApp.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {string} dtBudgetQtyTableId id of the budget quantity table.
 * @param {string} dtBudgetPriceTableId id of the budget price table.
 * @param {string} dtBudgetManagementTableId id of the main budget management table.
 * @param {string} dtBudgetPartsTableId id of the budget parts table.
 * @param {object} tableData page table data definition.
 * @param {object} tablesInformation loaded tables metadata.
 * @param {object} behaviors page table behaviors.
 * @param {object} registry page grid registry.
 * @param {object} cssClasses page CSS class map.
 * @param {object} options page render/options map.
 * @param {object} callbackCfg callback-specific config passed to onClickAddBudgetQtyPricePopUp.
 * @param {object} cfg popup render and dynamics configuration.
 * @returns {{ok: true, data: {popup: HTMLElement, fields: {left: HTMLElement[], right: HTMLElement[]}}} | {ok: false, error: {message: string}}}
 */
export function renderAddQuantityPricePopup(
    containerId,
    tablesStates,
    dtBudgetQtyTableId,
    dtBudgetPriceTableId,
    dtBudgetManagementTableId,
    dtBudgetPartsTableId,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    cssClasses = {},
    options = {},
    callbackCfg = {},
    cfg = {}
) {
    const functionName = "renderAddQuantityPricePopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    containerId = containerId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }

    cfg = isObject(cfg) ? cfg : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    callbackCfg = isObject(callbackCfg) ? callbackCfg : {};

    if (!isNonEmptyString(dtBudgetQtyTableId)) return fail("dtBudgetQtyTableId must be a non-empty string.");
    if (!isNonEmptyString(dtBudgetPriceTableId)) return fail("dtBudgetPriceTableId must be a non-empty string.");
    if (!isNonEmptyString(dtBudgetManagementTableId)) return fail("dtBudgetManagementTableId must be a non-empty string.");
    if (!isNonEmptyString(dtBudgetPartsTableId)) return fail("dtBudgetPartsTableId must be a non-empty string.");
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const addQuantityPricePopupIds = {
        cancelButton: "cancelPopupButton",
        confirmButton: "confirmPopupButton"
    };

    const leftFields = [
        {
            inputId: "Input_FromDate",
            label: "From Date",
            placeholder: "yyyy-mm-dd",
            fieldName: "FromDate"
        },
        {
            inputId: "Input_ToDate",
            label: "To Date",
            fieldName: "ToDate",
            placeholder: "yyyy-mm-dd"
        }
    ];

    const rightFields = [
        {
            inputId: "Input_Quantity",
            label: "Quantity",
            fieldName: "Quantity"
        },
        {
            inputId: "Input_Price",
            label: "Price",
            fieldName: "Price"
        }
    ];

    const popup = makeElement("div", {classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(cfg.title) ? cfg.title.trim() : "Add Quantities and Prices on Budget Scenarios"
    });
    const closeIcon = makeSvgIcon({
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const textContainer = makeElement("div", {classes: ["popup__text-container"]});
    const partTitle = makeElement("h3", {
        classes: ["popup__text-title"],
        text: isNonEmptyString(cfg.partLabel)
            ? cfg.partLabel.trim()
            : "[[CompanyCode][CustomerPlantName][ProductCode][ProductName]]"
    });
    textContainer.appendChild(partTitle);

    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2"]});
    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {classes: ["field-input-group__control"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Time"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {classes: ["field-input-group__control"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Data"}), rightControl);

    const renderedLeftFields = [];
    const renderedRightFields = [];

    try {
        for (const field of leftFields) {
            const fieldInput = makeElement("div", {classes: ["field-input"]});
            if ("fieldName" in field) fieldInput.dataset.fieldName = field.fieldName;
            const label = makeElement("label", {classes: ["field-input__label"], text: field.label});
            label.htmlFor = field.inputId;

            const fieldControl = makeElement("div", {classes: ["field-input__control"]});
            const input = makeElement("input", {id: field.inputId, classes: ["field-input__input"]});
            input.name = field.inputId;
            input.type = "text";
            input.autocomplete = "off";
            if (isNonEmptyString(field.placeholder)) input.placeholder = field.placeholder;
            input.required = true;

            fieldControl.appendChild(input);
            fieldInput.append(label, fieldControl);
            leftControl.appendChild(fieldInput);
            renderedLeftFields.push(fieldInput);
        }

        for (const field of rightFields) {
            const fieldInput = makeElement("div", {classes: ["field-input"]});
            if ("fieldName" in field) fieldInput.dataset.fieldName = field.fieldName;
            const label = makeElement("label", {classes: ["field-input__label"], text: field.label});
            label.htmlFor = field.inputId;

            const fieldControl = makeElement("div", {classes: ["field-input__control"]});
            const input = makeElement("input", {id: field.inputId, classes: ["field-input__input"]});
            input.name = field.inputId;
            input.type = "text";
            input.autocomplete = "off";
            input.required = true;

            fieldControl.appendChild(input);
            fieldInput.append(label, fieldControl);
            rightControl.appendChild(fieldInput);
            renderedRightFields.push(fieldInput);
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering popup fields."}`
            }
        };
    }

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {id: addQuantityPricePopupIds.cancelButton, classes: ["button", "button--cancel"], text: "Cancel"});
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {id: addQuantityPricePopupIds.confirmButton, classes: ["button", "button--insert"], text: "Confirm"});
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(textContainer, fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const hidePopup = () => {
        const groupId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        const opId = tablesStates.getOpCounter();
        const op = makeAddClassOp(groupId, opId, container.id, "hidden");
        if (!op) throw new Error("Failed to generate operation to hide the popup.");
        container.classList.add("hidden");
        tablesStates.op.push(op);
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertQuantityChangePopUp } = await import("../../../pages/budgetQtySetting/popUp/callbacks.js");
            const result = onClickCancelButtonInsertQuantityChangePopUp(event, containerId, tablesStates, cfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The add quantity popup could not be cancelled cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while cancelling the add quantity popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickAddBudgetQuantityPricePopUp } = await import("../../../pages/budgetManagement/popup/callbacks.js");
            const result = await onClickAddBudgetQuantityPricePopUp(
                event,
                dtBudgetQtyTableId,
                dtBudgetPriceTableId,
                dtBudgetManagementTableId,
                dtBudgetPartsTableId,
                tablesStates,
                tableData,
                tablesInformation,
                behaviors,
                registry,
                cssClasses,
                options,
                callbackCfg
            );
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The quantity and price could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while inserting the quantity and price.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            fields: {
                left: renderedLeftFields,
                right: renderedRightFields
            }
        }
    };
};



/**
 * Render the popup used to create a new DeftaParts record.
 *
 * Dropdown values are read from the loaded DeftaParts table in `tablesStates`
 * using the `deftaPartsTableId` key. All field inputs are rendered through the
 * shared `renderInputFieldManually` helper and bound with the normal field-input
 * binder so dropdown selection behaves like the other popups in this module.
 *
 * @param {string} containerId DOM id of the popup wrapper/container.
 * @param {string} deftaPartsTableId table-state id containing DeftaParts rows.
 * @param {object} tablesStates shared table state and operation buffer.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} tableData current base/view table registry data.
 * @param {object} behaviors behavior configuration used by field binders.
 * @param {object} registry grid registry.
 * @param {object} cssClasses optional CSS class configuration.
 * @param {object} options optional render/binder options.
 * @param {object} cfg popup render, dynamics and event configuration.
 * @returns {{ok: true, data: {popup: HTMLElement, fields: {left: HTMLElement[], right: HTMLElement[]}}} | {ok: false, error: {message: string}}}
 */
export function renderInsertNewDeftaPartPopup(
    containerId,
    deftaPartsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses = {},
    options = {},
    cfg = {}
) {
    const functionName = "renderInsertNewDeftaPartPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    if (!isNonEmptyString(deftaPartsTableId)) return fail("deftaPartsTableId must be a non-empty string.");

    containerId = containerId.trim();
    deftaPartsTableId = deftaPartsTableId.trim();

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(tableData) || !("bases" in tableData) || !("views" in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must expose getGrid.");

    cfg = isObject(cfg) ? cfg : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const deftaParts = tablesStates[deftaPartsTableId];
    if (!isArqueroTable(deftaParts)) return fail(`The table state for deftaPartsTableId "${deftaPartsTableId}" is not a valid Arquero table.`);

    const allFields = [...newDeftaPartKeyFields, ...newDeftaPartInformationFields];
    const requiredColumns = [...new Set(allFields.map(field => field.fieldName))];
    const columnsOk = assertTableColumns(deftaParts, requiredColumns, deftaPartsTableId, fail);
    if (!columnsOk.ok) return columnsOk;

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    const defaultFieldInputCfg = {
        render: {
            fieldInput: {classes: ["field-input"]},
            fieldInputControl: {classes: ["field-input__control"]},
            fieldInputInput: {classes: ["field-input__input"]},
            fieldInputLabel: {classes: ["field-input__label"]},
            fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
            fieldInputDropdown: {classes: ["dropdown", "dropdown--selector", "dropdown--field", "hidden"]},
            fieldInputDropdownButton: {classes: ["cell-option"]},
            fieldInputDropdownSelectBox: {classes: ["selectbox"]}
        },
        dynamics: {
            fieldInput: {selector: "div.field-input"},
            fieldInputInput: {selector: "input.field-input__input"},
            fieldInputIcon: {
                selector: "svg.icon",
                click: {toggleClasses: ["icon--rotated"]}
            },
            fieldInputDropdown: {
                selector: "div.dropdown--field",
                click: {toggleClasses: ["hidden"]}
            },
            popup: {selector: "div.popup"},
            bindInputWritingEnabled: false,
            hiddenClass: "hidden"
        },
        events: {}
    };
    const fieldInputCfg = mergePlainObjects(defaultFieldInputCfg, cfg);

    const popup = makeElement("div", {id: newDeftaPartPopupIds.popup, classes: ["popup", "popup--insert-new-defta-part"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        id: newDeftaPartPopupIds.title,
        classes: ["popup__title"],
        text: isNonEmptyString(fieldInputCfg.title) ? fieldInputCfg.title.trim() : "Create new record on Defta Parts"
    });
    const closeIcon = makeSvgIcon({
        id: newDeftaPartPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroupsGrid = makeElement("div", {classes: ["grid", "grid--1x2", "popup-field-groups-fit-content"]});

    const leftGroup = makeElement("div", {classes: ["left", "field-input-group"]});
    const leftControl = makeElement("div", {id: newDeftaPartPopupIds.leftFields, classes: ["field-input-group__control", "vertical"]});
    leftGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Defta Part Key"}), leftControl);

    const rightGroup = makeElement("div", {classes: ["right", "field-input-group"]});
    const rightControl = makeElement("div", {id: newDeftaPartPopupIds.rightFields, classes: ["field-input-group__control", "vertical"]});
    rightGroup.append(makeElement("span", {classes: ["field-input-group__label"], text: "Part Information"}), rightControl);

    fieldGroupsGrid.append(leftGroup, rightGroup);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {
        id: newDeftaPartPopupIds.cancelButton,
        classes: ["button", "button--cancel"],
        text: isNonEmptyString(fieldInputCfg.cancelButtonText) ? fieldInputCfg.cancelButtonText.trim() : "Cancel"
    });
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {
        id: newDeftaPartPopupIds.confirmButton,
        classes: ["button", "button--insert"],
        text: isNonEmptyString(fieldInputCfg.confirmButtonText) ? fieldInputCfg.confirmButtonText.trim() : "Confirm"
    });
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroupsGrid, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    const renderedLeftFields = [];
    const renderedRightFields = [];

    const makeKeyActionButton = (field) => {
        const actionButton = makeElement("button", {
            id: `link${field.fieldName}${deftaPartsTableId}`,
            classes: ["popup-defta-part-key-field-action"]
        });
        actionButton.type = "button";
        actionButton.dataset.sourceFieldName = field.fieldName;
        actionButton.setAttribute("aria-label", field.label);

        const icon = makeElement("img", {classes: ["icon", "icon--plus", "icon--green"]});
        icon.src = newDeftaPartKeyActionIcon;
        icon.alt = "";
        icon.setAttribute("aria-hidden", "true");

        actionButton.appendChild(icon);
        return actionButton;
    };

    const appendFieldInput = (field, fieldInput, targetControl) => {
        if (!newDeftaPartKeyActionFields.has(field.fieldName)) {
            targetControl.appendChild(fieldInput);
            return;
        }

        const fieldRow = makeElement("div", {classes: ["popup-defta-part-key-field-row"]});
        fieldRow.dataset.fieldName = field.fieldName;
        fieldRow.append(fieldInput, makeKeyActionButton(field));
        targetControl.appendChild(fieldRow);
    };

    const renderFieldInput = (field, targetControl) => {
        let fieldCfg = cloneCfgForFieldInput(fieldInputCfg, field.id);
        const dropdownValues = isNonEmptyString(field.dropdownColumn)
            ? getUniqueColumnValues(deftaParts, field.dropdownColumn)
            : [];

        if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

        const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
        if (!(fieldInput instanceof HTMLElement)) throw new Error(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

        fieldInput.dataset.sourceTableId = deftaPartsTableId;
        fieldInput.dataset.sourceFieldName = field.fieldName;
        fieldInput.dataset.fieldName = field.fieldName;

        setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);

        const input = fieldInput.querySelector("input.field-input__input, input");
        if (input instanceof HTMLInputElement) {
            input.dataset.sourceTableId = deftaPartsTableId;
            input.dataset.sourceFieldName = field.fieldName;
            input.dataset.fieldName = field.fieldName;
        }

        appendFieldInput(field, fieldInput, targetControl);
        unwrapSync(bindPopupField(fieldCfg, binderContext));

        return fieldInput;
    };

    try {
        for (const field of newDeftaPartKeyFields) {
            renderedLeftFields.push(renderFieldInput(field, leftControl));
        }

        for (const field of newDeftaPartInformationFields) {
            renderedRightFields.push(renderFieldInput(field, rightControl));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding popup fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

        for (const hiddenClass of getPopupHiddenClasses(fieldInputCfg)) {
            const opId = tablesStates.getOpCounter();
            const op = makeAddClassOp(groupId, opId, container.id, hiddenClass);
            if (!op) throw new Error("Failed to generate operation to hide the popup.");
            container.classList.add(hiddenClass);
            tablesStates.op.push(op);
        }
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertQuantityChangePopUp } = await import("../../../pages/budgetQtySetting/popUp/callbacks.js");
            const result = onClickCancelButtonInsertQuantityChangePopUp(event, containerId, tablesStates, fieldInputCfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The new Defta Part popup could not be closed cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while closing the new Defta Part popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            fields: {
                left: renderedLeftFields,
                right: renderedRightFields
            }
        }
    };
};



export function renderCopyBudgetScenarioPopup(containerId, importationDatesTableId, dateAnalysisTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the fail
    const functionName = "renderCopyBudgetScenarioPopup";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // validate the variables
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    if (!isNonEmptyString(importationDatesTableId)) return fail("importationDatesTableId must be a non-empty string.");
    if (!isNonEmptyString(dateAnalysisTableId)) return fail("dateAnalysisTableId must be a non-empty string.");

    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!('bases' in tableData) || !('views' in tableData)) return fail("tableData must have bases and views.");

    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");

    // trim the strings for safety
    containerId = containerId.trim();
    importationDatesTableId = importationDatesTableId.trim();
    dateAnalysisTableId = dateAnalysisTableId.trim();

    // get the container element
    let container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) {
        const alternateContainerId = containerId === "CopyScenario"
            ? "copyScenario"
            : (containerId === "copyScenario" ? "CopyScenario" : "");
        if (isNonEmptyString(alternateContainerId)) container = document.getElementById(alternateContainerId);
    }
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);


    // get the tables
    const importationDatesTable = tablesStates[importationDatesTableId];
    if (!isArqueroTable(importationDatesTable)) return fail(`The table state for importationDatesTableId "${importationDatesTableId}" is not a valid Arquero table.`);
    const dateAnalysisTable = tablesStates[dateAnalysisTableId];
    if (!isArqueroTable(dateAnalysisTable)) return fail(`The table state for dateAnalysisTableId "${dateAnalysisTableId}" is not a valid Arquero table.`);

    // get the columns we are interested in for the dropdowns
    const getFirstExistingColumn = (table, candidateColumns, tableId, label) => {
        const columnNames = table.columnNames();
        const matchingColumn = candidateColumns.find(columnName => columnNames.includes(columnName));
        if (!isNonEmptyString(matchingColumn)) {
            throw new Error(`The table "${tableId}" must contain one of these columns for ${label}: ${candidateColumns.join(", ")}.`);
        }

        return matchingColumn;
    };

    let targetImportationDatesColumn;
    let targetDateAnalysisColumn;
    try {
        targetImportationDatesColumn = getFirstExistingColumn(importationDatesTable, ["DateImported", "ImportationDate", "ImportedDate"], importationDatesTableId, "OEM imported dates");
        targetDateAnalysisColumn = getFirstExistingColumn(dateAnalysisTable, ["DateAnalysis"], dateAnalysisTableId, "EDI date analysis");
    } catch (err) {
        return fail(err?.message ?? "Could not resolve the dropdown source columns.");
    }

    const normalizeDropdownOption = (value) => {
        if (value === null || value === undefined) return "";
        if (isDate(value)) return normalizeDateToMySQLString(value);

        const raw = String(value).trim();
        if (raw.length === 0) return "";

        const dateOnly = normalizeDateOnlyForCompare(raw);
        return dateOnly || raw;
    };

    const getDropdownValuesFromColumn = (table, columnName) => {
        return [...new Set(
            table.array(columnName)
                .map(normalizeDropdownOption)
                .filter(isNonEmptyString)
        )];
    };

    const dateAnalysisEDI = getDropdownValuesFromColumn(dateAnalysisTable, targetDateAnalysisColumn);
    const importationDatesOEM = getDropdownValuesFromColumn(importationDatesTable, targetImportationDatesColumn);

    if (dateAnalysisEDI.length === 0) return fail(`The table "${dateAnalysisTableId}" does not contain EDI date analysis values.`);
    if (importationDatesOEM.length === 0) return fail(`The table "${importationDatesTableId}" does not contain OEM imported date values.`);

    // guard the default variables
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};

    const copyScenarioPopupIds = {
        closeIcon: "copyBudgetScenarioPopupCloseIcon",
        cancelButton: "copyBudgetScenarioCancelPopupButton",
        confirmButton: "copyBudgetScenarioConfirmPopupButton"
    };

    const defaultFieldInputCfg = {
        render: {
            fieldInput: {classes: ["field-input"]},
            fieldInputControl: {classes: ["field-input__control"]},
            fieldInputInput: {classes: ["field-input__input"]},
            fieldInputLabel: {classes: ["field-input__label"]},
            fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
            fieldInputDropdown: {classes: ["dropdown", "dropdown--selector", "dropdown--field", "hidden"]},
            fieldInputDropdownButton: {classes: ["cell-option"]},
            fieldInputDropdownSelectBox: {classes: ["selectbox"]}
        },
        dynamics: {
            fieldInput: {selector: "div.field-input"},
            fieldInputInput: {selector: "input.field-input__input"},
            fieldInputIcon: {
                selector: "svg.icon",
                click: {toggleClasses: ["icon--rotated"]}
            },
            fieldInputDropdown: {
                selector: "div.dropdown--field",
                click: {toggleClasses: ["hidden"]}
            },
            popup: {selector: "div.popup"},
            bindInputWritingEnabled: false,
            hiddenClass: "hidden"
        },
        events: {}
    };
    const fieldInputCfg = mergePlainObjects(defaultFieldInputCfg, cfg);
    const resolveBudgetScenariosTableId = () => {
        if (isNonEmptyString(fieldInputCfg.budgetScenariosTableId)) return fieldInputCfg.budgetScenariosTableId.trim();
        if (isNonEmptyString(options.budgetScenariosTableId)) return options.budgetScenariosTableId.trim();

        const baseEntries = isObject(tableData.bases) ? Object.entries(tableData.bases) : [];
        for (const [baseKey, baseConfig] of baseEntries) {
            if (!isObject(baseConfig) || !isNonEmptyString(baseConfig.tableId)) continue;
            if (baseKey.toLowerCase().includes("budgetscenario") || baseConfig.tableId.toLowerCase().includes("budgetscenario")) {
                return baseConfig.tableId.trim();
            }
        }

        return "budgetScenarios";
    };
    fieldInputCfg.budgetScenariosTableId = resolveBudgetScenariosTableId();

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    const popup = makeElement("div", {classes: ["popup"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        classes: ["popup__title"],
        text: isNonEmptyString(fieldInputCfg.title) ? fieldInputCfg.title.trim() : "Copy Budget Scenario"
    });
    const closeIcon = makeSvgIcon({
        id: copyScenarioPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const textContainer = makeElement("div", {classes: ["popup__text-container"]});
    const popupSubtitle = makeElement("h3", {
        classes: ["popup__text-title"],
        text: isNonEmptyString(fieldInputCfg.budgetScenarioLabel)
            ? fieldInputCfg.budgetScenarioLabel.trim()
            : "[idBudget][BudgetScenario][time(00:00:00)]"
    });
    textContainer.appendChild(popupSubtitle);

    const makeFieldInput = ({
        fieldName,
        label,
        inputId,
        classes = ["field-input"],
        placeholder = "",
        required = true,
        readonly = false,
        value = ""
    }) => {
        const fieldInput = makeElement("div", {classes});
        fieldInput.dataset.fieldName = fieldName;

        const fieldLabel = makeElement("label", {classes: ["field-input__label"], text: label});
        fieldLabel.htmlFor = inputId;

        const fieldControl = makeElement("div", {classes: ["field-input__control"]});
        const input = document.createElement("input");
        input.id = inputId;
        input.name = inputId;
        input.className = "field-input__input";
        input.type = "text";
        input.autocomplete = "off";
        input.required = required;
        input.readOnly = readonly;
        input.dataset.fieldName = fieldName;
        if (isNonEmptyString(placeholder)) input.placeholder = placeholder.trim();
        if (value !== "") input.value = String(value);

        fieldControl.appendChild(input);
        fieldInput.append(fieldLabel, fieldControl);

        return fieldInput;
    };

    const makeFieldRow = (...fields) => {
        const row = makeElement("div", {classes: ["input-field-container--wrapper__push-aside", "input-field-container--wrapper__push-aside--grow"]});
        row.append(...fields);
        return row;
    };

    const makeFieldGroup = (label, fields, controlClasses = ["field-input-group__control"]) => {
        const group = makeElement("div", {classes: ["field-input-group"]});
        const control = makeElement("div", {classes: controlClasses});
        control.append(...fields);
        group.append(
            makeElement("span", {classes: ["field-input-group__label"], text: label}),
            control
        );
        return group;
    };

    const makeCheckbox = ({wrapperId = "", inputId, label}) => {
        const wrapper = makeElement("div", {id: wrapperId, classes: ["checkbox"]});
        const checkboxLabel = makeElement("label", {classes: ["col-option"]});
        const input = document.createElement("input");
        input.type = "checkbox";
        input.id = inputId;
        input.name = inputId;
        input.checked = false;
        checkboxLabel.append(input, document.createTextNode(` ${label}`));
        wrapper.appendChild(checkboxLabel);
        return wrapper;
    };

    const dropdownFieldCfgs = [];
    const renderDropdownFieldInput = (field, dropdownValues) => {
        let fieldCfg = cloneCfgForFieldInput(fieldInputCfg, field.id);
        fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);
        fieldCfg.render.fieldInput = mergePlainObjects(fieldCfg.render.fieldInput, {classes: field.classes});

        const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
        if (!(fieldInput instanceof HTMLElement)) throw new Error(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

        fieldInput.dataset.fieldName = field.fieldName;
        fieldInput.dataset.sourceFieldName = field.fieldName;
        setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);

        const input = fieldInput.querySelector("input.field-input__input, input");
        if (input instanceof HTMLInputElement) {
            input.dataset.fieldName = field.fieldName;
            input.dataset.sourceFieldName = field.fieldName;
            input.readOnly = field.readonly === true;
        }

        dropdownFieldCfgs.push(fieldCfg);
        return fieldInput;
    };

    let ediDateAnalysisField;
    let oemImportedDateField;
    let oemPrioritiesField;
    try {
        ediDateAnalysisField = renderDropdownFieldInput({
            id: "EDIDateAnalysisCopyScenarioField",
            fieldName: "EDIDateAnalysis",
            label: "EDI date",
            classes: ["field-input", "deactivated"],
            placeholder: "yyyy-mm-dd",
            required: true,
            readonly: true
        }, dateAnalysisEDI);
        oemImportedDateField = renderDropdownFieldInput({
            id: "OEMImportedDateCopyScenarioField",
            fieldName: "OEMImportedDate",
            label: "Imported date",
            classes: ["field-input", "deactivated"],
            placeholder: "yyyy-mm-dd",
            required: true,
            readonly: true
        }, importationDatesOEM);
        oemPrioritiesField = renderDropdownFieldInput({
            id: "OEMPrioritiesCopyScenarioField",
            fieldName: "OEMPriorities",
            label: "Priorites",
            classes: ["field-input", "deactivated"],
            required: true,
            readonly: true
        }, PRIORITIES_OPTIONS);
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding dropdown fields."}`
            }
        };
    }

    const originalScenarioName = makeFieldInput({
        fieldName: "OriginalScenarioName",
        label: "Original Scenario Name",
        inputId: "Input_OriginalScenarioName",
        value: "Original Scenario Name"
    });

    const newScenarioName = makeFieldInput({
        fieldName: "NewScenarioName",
        label: "New Scenario Name",
        inputId: "Input_NewScenarioName"
    });
    const newScenarioDate = makeFieldInput({
        fieldName: "NewScenarioDate",
        label: "New Scenario Date",
        inputId: "Input_NewScenarioDate",
        placeholder: "yyyy-mm-dd"
    });

    const originalScenarioDateRange = makeFieldRow(
        makeFieldGroup("Date Range For Original Budget Scenario", [
            makeFieldInput({
                fieldName: "OriginalScenarioFromDate",
                label: "From",
                inputId: "Input_OriginalScenarioFromDate",
                placeholder: "yyyy-mm-dd"
            }),
            makeFieldInput({
                fieldName: "OriginalScenarioToDate",
                label: "To",
                inputId: "Input_OriginalScenarioToDate",
                placeholder: "yyyy-mm-dd"
            })
        ])
    );

    const sourceContainerIds = {
        deliveries: "copyScenarioDeliveriesSourceContainer",
        edi: "copyScenarioEdiSourceContainer",
        oem: "copyScenarioOemSourceContainer"
    };
    const dataSourcesGrid = makeElement("div", {classes: ["grid", "grid--1x3", "popup-data-sources-grid"]});
    const deliveriesColumn = makeElement("div", {id: sourceContainerIds.deliveries, classes: ["left"]});
    deliveriesColumn.append(
        makeCheckbox({
            wrapperId: "DeliveriesActivator",
            inputId: DELIVERIES_CHECKBOX_ID,
            label: "Get Data from Deliveries"
        }),
        makeFieldGroup("Date Range For Real Data", [
            makeFieldInput({
                fieldName: "DeliveriesFromDate",
                label: "From",
                inputId: "Input_DeliveriesFromDate",
                classes: ["field-input", "deactivated"],
                placeholder: "dd/mm/yyyy",
                readonly: true
            }),
            makeFieldInput({
                fieldName: "DeliveriesToDate",
                label: "To",
                inputId: "Input_DeliveriesToDate",
                classes: ["field-input", "deactivated"],
                placeholder: "yyyy-mm-dd",
                readonly: true
            })
        ], ["field-input-group__control", "vertical"])
    );

    const ediColumn = makeElement("div", {id: sourceContainerIds.edi, classes: ["center"]});
    ediColumn.append(
        makeCheckbox({
            inputId: EDI_CHECKBOX_ID,
            label: "Get Data from EDI"
        }),
        makeFieldGroup("Date Range For EDI Data", [
            makeFieldInput({
                fieldName: "EDIFromDate",
                label: "From",
                inputId: "Input_EDIFromDate",
                classes: ["field-input", "deactivated"],
                placeholder: "yyyy-mm-dd",
                readonly: true
            }),
            makeFieldInput({
                fieldName: "EDIToDate",
                label: "To",
                inputId: "Input_EDIToDate",
                classes: ["field-input", "deactivated"],
                placeholder: "yyyy-mm-dd",
                readonly: true
            }),
            ediDateAnalysisField
        ], ["field-input-group__control", "vertical"])
    );

    const oemColumn = makeElement("div", {id: sourceContainerIds.oem, classes: ["right"]});
    oemColumn.append(
        makeCheckbox({
            inputId: OEM_CHECKBOX_ID,
            label: "Get Data from OEM"
        }),
        makeFieldGroup("Date Range For OEM Data", [
            makeFieldInput({
                fieldName: "OEMFromDate",
                label: "From",
                inputId: "Input_OEMFromDate",
                classes: ["field-input", "deactivated"],
                placeholder: "yyyy-mm-dd",
                readonly: true
            }),
            makeFieldInput({
                fieldName: "OEMToDate",
                label: "To",
                inputId: "Input_OEMToDate",
                classes: ["field-input", "deactivated"],
                placeholder: "yyyy-mm-dd",
                readonly: true
            }),
            oemImportedDateField,
            oemPrioritiesField
        ], ["field-input-group__control", "vertical"])
    );
    dataSourcesGrid.append(deliveriesColumn, ediColumn, oemColumn);

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const cancelButton = makeElement("button", {
        id: copyScenarioPopupIds.cancelButton,
        classes: ["button", "button--cancel"],
        text: "Cancel"
    });
    cancelButton.type = "button";
    const confirmButton = makeElement("button", {
        id: copyScenarioPopupIds.confirmButton,
        classes: ["button", "button--insert"],
        text: "Confirm"
    });
    confirmButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(
        textContainer,
        makeFieldRow(originalScenarioName),
        makeFieldRow(newScenarioName, newScenarioDate),
        originalScenarioDateRange,
        dataSourcesGrid,
        tail
    );
    popup.append(header, body);
    container.replaceChildren(popup);

    try {
        for (const dropdownFieldCfg of dropdownFieldCfgs) {
            unwrapSync(bindPopupField(dropdownFieldCfg, binderContext));
        }
        for (const sourceContainerId of Object.values(sourceContainerIds)) {
            unwrapSync(bindCheckboxSourceSelectorFromCopyScenarioPopup(sourceContainerId, fieldInputCfg));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error binding popup fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

        for (const hiddenClass of getPopupHiddenClasses(fieldInputCfg)) {
            const opId = tablesStates.getOpCounter();
            const op = makeAddClassOp(groupId, opId, container.id, hiddenClass);
            if (!op) throw new Error("Failed to generate operation to hide the popup.");
            container.classList.add(hiddenClass);
            tablesStates.op.push(op);
        }
    };

    closeIcon.addEventListener("click", hidePopup);
    cancelButton.addEventListener("click", hidePopup);
    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmCopyScenarioPopup } = await import("../../../pages/budgetManagement/popup/callbacks.js");
            const result = await onClickConfirmCopyScenarioPopup(
                event,
                tablesStates,
                registry,
                tablesInformation,
                fieldInputCfg,
                options,
                fieldInputCfg.idStatusType ?? 1
            );

            if (result?.ok === false && globalThis.window?.api?.showErrorDialog) {
                await unwrap(window.api.showErrorDialog(
                    "The budget scenario could not be copied.",
                    result.error?.message ?? "Unknown error",
                    "Copy Budget Scenario"
                ));
            }
        } catch (err) {
            if (globalThis.window?.api?.showErrorDialog) {
                try {
                    await unwrap(window.api.showErrorDialog(
                        "An error occurred while copying the budget scenario.",
                        err?.message ?? "Unknown error",
                        "Copy Budget Scenario"
                    ));
                } catch (_) {}
            }
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            fields: {
                EDI: {
                    dateAnalysis: ediDateAnalysisField
                },
                OEM: {
                    importedDate: oemImportedDateField,
                    priorities: oemPrioritiesField
                }
            }
        }
    };
};


/**
 * Render the popup used to create a new vehicle plant record in our masters table.
 *
 * Dropdown values are read from the loaded VehicleTable table in `tablesStates`
 * using the `vehiclePlantTableId`. The `CreationDate` and `VehicleId` columns
 * are not rendered as fields.
 *
 * @param {String} containerId id of the HTML element that will contain the popup
 * @param {String} vehiclePlantTableId id of the table in `tablesStates` than contains the data for the dropdown fields in the popup.
 * @param {Object} tablesStates object that contains the operation buffer and the tables based on their id.
 * @param {Object} tableData object that contains the base and views configurations based on their id also.
 * @param {Object} tablesInformation object that contains the information about the tables (columns, types, etc) based on their id.
 * @param {Object} behaviors object that contains the behaviors of the tables.
 * @param {Object} registry object that contains the methods with access to the grids via the tableId.
 * @param {Object} cssClasses object that contains the cssClasses for the rendering.
 * @param {Object} options object that contains additional options for the popup.
 * @param {Object} cfg object that contains the configuration for the popup.
 * 
 * 
 * @returns {{ok: true}, {ok: false, error: {message: String}}} standard response for a sync function.
 */
export function renderInsertNewVehiclePlantPopup(containerId, vehiclePlantTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the fail
    const functionName = `${renderInsertNewVehiclePlantPopup.name}`;
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // validate the variables
    if (!isNonEmptyString(containerId)) return fail("containerId must be a non-empty string.");
    if (!isNonEmptyString(vehiclePlantTableId)) return fail("vehiclePlantTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }; 
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!('bases' in tableData) || !('views' in tableData)) return fail("tableData must have bases and views.");
    if (!isObject(tablesInformation) || !("tables" in tablesInformation)) return fail("tablesInformation must be a standard tables information object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");

    // trim the strings for safety
    containerId = containerId.trim();
    vehiclePlantTableId = vehiclePlantTableId.trim();
    
    // get the container element
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);

    // check that vehiclePlantTableId exists in tablesStates and is a valid Arquero table
    const vehiclePlantTable = tablesStates[vehiclePlantTableId];
    if (!isArqueroTable(vehiclePlantTable)) return fail(`The table state for vehiclePlantTableId "${vehiclePlantTableId}" is not a valid Arquero table.`);

    cfg = isObject(cfg) ? cfg : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};

    const requiredColumns = [...new Set(newVehiclePlantFields.map(field => field.fieldName))];
    const columnsOk = assertTableColumns(vehiclePlantTable, requiredColumns, vehiclePlantTableId, fail);
    if (!columnsOk.ok) return columnsOk;

    const defaultFieldInputCfg = {
        render: {
            fieldInput: {classes: ["field-input"]},
            fieldInputControl: {classes: ["field-input__control"]},
            fieldInputInput: {classes: ["field-input__input"]},
            fieldInputLabel: {classes: ["field-input__label"]},
            fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
            fieldInputDropdown: {classes: ["dropdown", "dropdown--selector", "dropdown--field", "hidden"]},
            fieldInputDropdownButton: {classes: ["cell-option"]},
            fieldInputDropdownSelectBox: {classes: ["selectbox"]}
        },
        dynamics: {
            fieldInput: {selector: "div.field-input"},
            fieldInputInput: {selector: "input.field-input__input"},
            fieldInputIcon: {
                selector: "svg.icon",
                click: {toggleClasses: ["icon--rotated"]}
            },
            fieldInputDropdown: {
                selector: "div.dropdown--field",
                click: {toggleClasses: ["hidden"]}
            },
            popup: {selector: "div.popup"},
            bindInputWritingEnabled: false,
            hiddenClass: "hidden"
        },
        events: {}
    };
    const fieldInputCfg = mergePlainObjects(defaultFieldInputCfg, cfg);

    const popup = makeElement("div", {id: newVehiclePlantPopupIds.popup, classes: ["popup", "popup--insert-new-vehicle-plant"]});
    const header = makeElement("div", {classes: ["popup__header"]});
    const title = makeElement("h3", {
        id: newVehiclePlantPopupIds.title,
        classes: ["popup__title"],
        text: isNonEmptyString(fieldInputCfg.title) ? fieldInputCfg.title.trim() : "Create new record on Vehicles/Plant"
    });
    const closeIcon = makeSvgIcon({
        id: newVehiclePlantPopupIds.closeIcon,
        classes: ["icon", "icon--close", "icon--white--filter"],
        href: "../../components/images/sprite.svg#plus_1"
    });
    header.append(title, closeIcon);

    const body = makeElement("div", {classes: ["popup__body"]});
    const fieldGroup = makeElement("div", {classes: ["field-input-group"]});
    const fieldsControl = makeElement("div", {
        id: newVehiclePlantPopupIds.fields,
        classes: ["field-input-group__control", "vertical"]
    });
    fieldGroup.append(
        makeElement("span", {classes: ["field-input-group__label"], text: "Vehicle/Plant Information"}),
        fieldsControl
    );

    const tail = makeElement("div", {classes: ["popup__tail"]});
    const confirmButton = makeElement("button", {
        id: newVehiclePlantPopupIds.confirmButton,
        classes: ["button", "button--insert"],
        text: isNonEmptyString(fieldInputCfg.confirmButtonText) ? fieldInputCfg.confirmButtonText.trim() : "Confirm"
    });
    confirmButton.type = "button";
    const cancelButton = makeElement("button", {
        id: newVehiclePlantPopupIds.cancelButton,
        classes: ["button", "button--cancel"],
        text: isNonEmptyString(fieldInputCfg.cancelButtonText) ? fieldInputCfg.cancelButtonText.trim() : "Cancel"
    });
    cancelButton.type = "button";
    tail.append(cancelButton, confirmButton);

    body.append(fieldGroup, tail);
    popup.append(header, body);
    container.replaceChildren(popup);

    const binderContext = {
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options
    };

    const renderedFields = [];

    const renderFieldInput = (field) => {
        let fieldCfg = cloneCfgForFieldInput(fieldInputCfg, field.id);
        const dropdownValues = isNonEmptyString(field.dropdownColumn)
            ? getUniqueColumnValues(vehiclePlantTable, field.dropdownColumn)
            : [];

        if (dropdownValues.length > 0) fieldCfg = withStandardDropdownSelectionEvent(fieldCfg, field.id);

        const fieldInput = unwrapSync(renderCallbacks.renderInputFieldManually(field.label, dropdownValues, fieldCfg));
        if (!(fieldInput instanceof HTMLElement)) throw new Error(`renderInputFieldManually did not return a valid HTMLElement for "${field.label}".`);

        fieldInput.dataset.sourceTableId = vehiclePlantTableId;
        fieldInput.dataset.sourceFieldName = field.fieldName;
        fieldInput.dataset.fieldName = field.fieldName;

        setRequiredAndPlaceholder(fieldInput, field.placeholder, field.required);

        const input = fieldInput.querySelector("input.field-input__input, input");
        if (input instanceof HTMLInputElement) {
            input.dataset.sourceTableId = vehiclePlantTableId;
            input.dataset.sourceFieldName = field.fieldName;
            input.dataset.fieldName = field.fieldName;
        }

        fieldsControl.appendChild(fieldInput);
        unwrapSync(bindPopupField(fieldCfg, binderContext));

        return fieldInput;
    };

    try {
        for (const field of newVehiclePlantFields) {
            renderedFields.push(renderFieldInput(field));
        }
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error rendering or binding popup fields."}`
            }
        };
    }

    const hidePopup = () => {
        const groupId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;

        for (const hiddenClass of getPopupHiddenClasses(fieldInputCfg)) {
            const opId = tablesStates.getOpCounter();
            const op = makeAddClassOp(groupId, opId, container.id, hiddenClass);
            if (!op) throw new Error("Failed to generate operation to hide the popup.");
            container.classList.add(hiddenClass);
            tablesStates.op.push(op);
        }
    };

    closeIcon.addEventListener("click", hidePopup);

    cancelButton.addEventListener("click", async (event) => {
        cancelButton.disabled = true;
        try {
            const { onClickCancelButtonInsertQuantityChangePopUp } = await import("../../../pages/budgetQtySetting/popUp/callbacks.js");
            const result = onClickCancelButtonInsertQuantityChangePopUp(event, containerId, tablesStates, fieldInputCfg);
            if (result?.ok === false) {
                await unwrap(window.api.showErrorDialog(
                    "The new Vehicle/Plant popup could not be closed cleanly.",
                    result.error?.message ?? "Unknown error",
                    "Error"
                ));
            }
        } catch (err) {
            try {
                await unwrap(window.api.showErrorDialog(
                    "An error occurred while closing the new Vehicle/Plant popup.",
                    err?.message ?? "Unknown error",
                    "Error"
                ));
            } catch (_) {}
        } finally {
            cancelButton.disabled = false;
        }
    });

    confirmButton.addEventListener("click", async (event) => {
        confirmButton.disabled = true;
        try {
            const { onClickConfirmButtonInsertNewVehiclePlantPopup } = await import("../../../pages/volumesManagement/popup/callback.js");
            const result = await onClickConfirmButtonInsertNewVehiclePlantPopup(
                event,
                vehiclePlantTableId,
                tablesStates,
                tableData,
                registry,
                tablesInformation,
                behaviors,
                cssClasses,
                Array.isArray(fieldInputCfg.syncElementInstructions) ? fieldInputCfg.syncElementInstructions : [],
                options,
                fieldInputCfg
            );

            if (result?.ok === false && globalThis.window?.api?.showErrorDialog) {
                await unwrap(window.api.showErrorDialog(
                    "The new Vehicle/Plant could not be inserted.",
                    result.error?.message ?? "Unknown error",
                    "Insert Vehicle/Plant"
                ));
            }
        } catch (err) {
            if (globalThis.window?.api?.showErrorDialog) {
                try {
                    await unwrap(window.api.showErrorDialog(
                        "An error occurred while inserting the new Vehicle/Plant.",
                        err?.message ?? "Unknown error",
                        "Insert Vehicle/Plant"
                    ));
                } catch (_) {}
            }
        } finally {
            confirmButton.disabled = false;
        }
    });

    return {
        ok: true,
        data: {
            popup,
            fields: renderedFields
        }
    };
};

// RENDER HEADERS


/**
 * Render or update the title/header text for the quantity-change popup.
 *
 * The header text is assembled from `fieldSelector`, which maps table ids to
 * one or more column names. For each configured table id:
 * - when the table id equals `budgetScenariosTableId`, values are read from the
 *   row in that table matching `tablesStates.idBudget` (only if
 *   `showBudgetScenarioInfo` is true);
 * - for any other table id, values are read from the currently selected row in
 *   the corresponding grid returned by `registry.getGrid(tableId)`.
 *
 * Values are appended in the final title as bracketed segments: `[value]`.
 *
 * Example `fieldSelector` shape:
 * {
 *   dtBudgetScenarios: ["CompanyCode", "CustomerPlantName"],
 *   dtBudgetParts: ["ProductCode", "ProductName"],
 *   dtBudgetQty: "Type"
 * }
 *
 * @param {MouseEvent} e click event used to stop bubbling/default behavior.
 * @param {string} popupContainerId DOM id of the popup container that holds the header.
 * @param {string} budgetScenariosTableId table id used to resolve budget-scenario fields by `IdBudget`.
 * @param {Object.<string, string|string[]>} fieldSelector map of `tableId -> column name(s)`.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, `idBudget`, and table data.
 * @param {object} registry grid registry exposing `getGrid(tableId)`.
 * @param {object} cfg optional selector configuration in `cfg.dynamics`.
 * @param {boolean} showBudgetScenarioInfo when false, skips the `budgetScenariosTableId` contribution.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard sync result with no standard response.
 *
 */
export function renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp(e, popupContainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg = {}, showBudgetScenarioInfo = true){
    // helper for the fail
    const functionName = "renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // validate the args
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // guard default parameters
    popupContainerId = popupContainerId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();
    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};  // contains the selectors

    showBudgetScenarioInfo = typeof showBudgetScenarioInfo === "boolean" ? showBudgetScenarioInfo : true;

    // get the popupContainer
    const popupContainer = document.getElementById(popupContainerId);
    if (!(popupContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${popupContainerId}".`);

    // get the header of the popup
    let popupHeaderContainerSelector = isNonEmptyString(cfg.dynamics.popupHeader?.selector) ? cfg.dynamics.popupHeader.selector.trim() : 'div.popup__header';
    const popupHeaderContainer = popupContainer.querySelector(popupHeaderContainerSelector);
    if (!(popupHeaderContainer instanceof HTMLElement)) return fail(`No HTML element found for the popup header with selector "${popupHeaderContainerSelector}".`);

    const titleSelector = isNonEmptyString(cfg.dynamics.popupHeaderTitle?.selector)
        ? cfg.dynamics.popupHeaderTitle.selector.trim()
        : (isNonEmptyString(cfg.dynamics.popupTitle?.selector)
            ? cfg.dynamics.popupTitle.selector.trim()
            : `#${popupIds.budgetScenarioTitle}, .popup__text-title`);
    let titleElement = popupContainer.querySelector(titleSelector);
    if (!(titleElement instanceof HTMLElement)) titleElement = popupHeaderContainer.querySelector(".popup__title");
    if (!(titleElement instanceof HTMLElement)) return fail(`No HTML title element found for selector "${titleSelector}".`);

    // define the variable that will get the title element (empty string).
    let title = "";
    // define a variable that will contain the trimmed ones.
    const affectedTableIdsTrimmed = {};

    // now we iterate over the fieldSelector entries to validate and trim the keys and values, and store them in the affectedTableIdsTrimmed variable. We will use this variable to check if the current tablesStates match any of the values and decide whether to render the header or not.
    for (const [key, values] of Object.entries(fieldSelector)) {
        // guard and trim the key
        if (!isNonEmptyString(key)) continue;       // skip non-string or empty-string keys
        const keyTrimmed = key.trim();
        let valuesTrimmed = values;

        // validate the value and the string to be non-empty
        if (!Array.isArray(valuesTrimmed) && isNonEmptyString(valuesTrimmed)) valuesTrimmed = [valuesTrimmed]
        else if (Array.isArray(valuesTrimmed)) valuesTrimmed = valuesTrimmed.filter(isNonEmptyString).map(v => v.trim());
        else valuesTrimmed = [];

        if (valuesTrimmed.length > 0) affectedTableIdsTrimmed[keyTrimmed] = valuesTrimmed;
    };

    const affectedTableIds = Object.keys(affectedTableIdsTrimmed);
    if (affectedTableIds.length === 0) {
        titleElement.textContent = "";
        return {ok: true};
    }

    // get the budget scenario id only when it is needed.
    let idBudget = null;
    if (showBudgetScenarioInfo && affectedTableIds.includes(budgetScenariosTableId)) {
        idBudget = tablesStates.idBudget;
        if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget is missing or not a number in tablesStates.");
        try{
            idBudget = Number(idBudget);
            if (!Number.isInteger(idBudget) || idBudget < 0) return fail("idBudget must be a positive integer.");
        }catch(err){
            return {ok:false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error processing idBudget from tablesStates."}`}}
        }
    }

    // iterate over the trimmed affectedTableIds to check if the current tablesStates match any of the values.
    for (const [tableId, targetColumns] of Object.entries(affectedTableIdsTrimmed)) {
        if (tableId === budgetScenariosTableId && !showBudgetScenarioInfo) continue;     // if the tableId is the budgetScenariosTableId but we don't want to show the budget scenario info, we skip the check for this table and continue with the next one.

        if (tableId === budgetScenariosTableId) {
            console.log("He entrado aqui en el if");
            const table = tablesStates[tableId];
            if (!isArqueroTable(table)) return fail(`The table state for budgetScenariosTableId "${tableId}" is not a valid Arquero table.`);

            const columnNames = table.columnNames();
            if (!targetColumns.every(colName => columnNames.includes(colName))) return fail(`The table with id "${tableId}" does not contain all the target columns.`);
            if (!columnNames.includes("IdBudget")) return fail(`The table with id "${tableId}" must contain IdBudget to render the budget scenario info.`);

            const filteredRows = table.objects().filter(row => Number(row.IdBudget) === idBudget);
            if (filteredRows.length === 0) return fail(`No rows found with IdBudget equal to ${idBudget} in the table with id "${tableId}". This is required to render the budget scenario info in the header, so if you don't want to show this info, set showBudgetScenarioInfo to false.`);

            for (const colName of targetColumns) {
                title += `[${filteredRows[0][colName] ?? ""}]`;
            }

            continue;
        }

        // get the table
        const table = tablesStates[tableId];
        if (!isArqueroTable(table)) continue;

        // check that the table contains all the columns
        const columnNames = table.columnNames();
        if (!targetColumns.every(colName => columnNames.includes(colName))) return fail(`The table with id "${tableId}" does not contain all the target columns, which should not happen for the header rendering logic. Please check the fieldSelector configuration.`);

        // get the selected rows in the grid for any other table
        let grid;
        try {
            grid = unwrapSync(registry.getGrid(tableId));
        } catch (err) {
            return fail(err?.message ?? `No grid found in registry for table id "${tableId}".`);
        }

        // get the selected rows in the grid
        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];

        // check there is only 1, otherwise throw. If there is no row selected, continue.
        if (selectedRows.length > 1) return fail(`Only one row can be selected in table "${tableId}" to render the popup header. Selected rows: ${selectedRows.length}.`);
        if (selectedRows.length === 0) continue;

        const selectedRow = selectedRows[0];
        if (!selectedRow || typeof selectedRow.getData !== "function") return fail(`Selected row for table "${tableId}" must be a valid Tabulator row component.`);

        // iterate over key, value and just append them to the title in the format [${value}]
        const rowData = selectedRow.getData();
        if (!isObject(rowData)) return fail(`Selected row data for table "${tableId}" must be a valid object.`);

        for (const colName of targetColumns) {
            title += `[${rowData[colName] ?? ""}]`;
        }
    }

    titleElement.textContent = "";
    titleElement.textContent = title;

    return {ok: true};
};


/**
 * Method to render or update the popup header of the quantity change popup.
 * @param { MouseEvent } e
 * @param { String } popupContainerId
 * @param { String } fieldSelector
 * @param { Object } tablesStates
 * @param { Object } registry
 * @param { Object } cfg
 * @returns
 */
export function renderPopUpHeaderAddVolumesToVehiclesPopUp(e, popupContainerId, fieldSelector, tablesStates, registry, cfg = {}, showDateImportedInfo = true){
    // helper for the fail
    const functionName = "renderPopUpHeaderAddVolumesToVehiclesPopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // validate the args
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // guard default parameters
    popupContainerId = popupContainerId.trim();
    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};  // contains the selectors

    showDateImportedInfo = typeof showDateImportedInfo === "boolean" ? showDateImportedInfo : false;

    // get the popupContainer
    const popupContainer = document.getElementById(popupContainerId);
    if (!(popupContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${popupContainerId}".`);

    // get the header of the popup
    let popupHeaderContainerSelector = isNonEmptyString(cfg.dynamics.popupHeader?.selector) ? cfg.dynamics.popupHeader.selector.trim() : 'div.popup__header';
    const popupHeaderContainer = popupContainer.querySelector(popupHeaderContainerSelector);
    if (!(popupHeaderContainer instanceof HTMLElement)) return fail(`No HTML element found for the popup header with selector "${popupHeaderContainerSelector}".`);

    const titleSelector = isNonEmptyString(cfg.dynamics.popupHeaderTitle?.selector)
        ? cfg.dynamics.popupHeaderTitle.selector.trim()
        : (isNonEmptyString(cfg.dynamics.popupTitle?.selector)
            ? cfg.dynamics.popupTitle.selector.trim()
            : `#${popupIds.budgetScenarioTitle}, .popup__text-title`);
    let titleElement = popupContainer.querySelector(titleSelector);
    if (!(titleElement instanceof HTMLElement)) titleElement = popupHeaderContainer.querySelector(".popup__title");
    if (!(titleElement instanceof HTMLElement)) return fail(`No HTML title element found for selector "${titleSelector}".`);

    // define the variable that will get the title element (empty string).
    let title = "";

    // define a variable that will contain the trimmed ones.
    const affectedTableIdsTrimmed = {};

    // now we iterate over the fieldSelector entries to validate and trim the keys and values, and store them in the affectedTableIdsTrimmed variable. We will use this variable to check if the current tablesStates match any of the values and decide whether to render the header or not.
    for (const [key, values] of Object.entries(fieldSelector)) {
        // guard and trim the key
        if (!isNonEmptyString(key)) continue;       // skip non-string or empty-string keys
        const keyTrimmed = key.trim();
        let valuesTrimmed = values;

        // validate the value and the string to be non-empty
        if (!Array.isArray(valuesTrimmed) && isNonEmptyString(valuesTrimmed)) valuesTrimmed = [valuesTrimmed]
        else if (Array.isArray(valuesTrimmed)) valuesTrimmed = valuesTrimmed.filter(isNonEmptyString).map(v => v.trim());
        else valuesTrimmed = [];

        if (valuesTrimmed.length > 0) affectedTableIdsTrimmed[keyTrimmed] = valuesTrimmed;
    };

    const affectedTableIds = Object.keys(affectedTableIdsTrimmed);
    if (affectedTableIds.length === 0) {
        titleElement.textContent = "";
        return {ok: true};
    }

    // iterate over the trimmed affectedTableIds to check if the current tablesStates match any of the values.
    for (const [tableId, targetColumns] of Object.entries(affectedTableIdsTrimmed)) {

        // get the table
        const table = tablesStates[tableId];
        if (!isArqueroTable(table)) continue;

        // check that the table contains all the columns
        const columnNames = table.columnNames();
        if (!targetColumns.every(colName => columnNames.includes(colName))) return fail(`The table with id "${tableId}" does not contain all the target columns, which should not happen for the header rendering logic. Please check the fieldSelector configuration.`);

        // get the selected rows in the grid for any other table
        let grid;
        try {
            grid = unwrapSync(registry.getGrid(tableId));
        } catch (err) {
            return fail(err?.message ?? `No grid found in registry for table id "${tableId}".`);
        }

        // get the selected rows in the grid
        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];

        // check there is only 1, otherwise throw. If there is no row selected, continue.
        if (selectedRows.length > 1) return fail(`Only one row can be selected in table "${tableId}" to render the popup header. Selected rows: ${selectedRows.length}.`);
        if (selectedRows.length === 0) continue;

        const selectedRow = selectedRows[0];
        if (!selectedRow || typeof selectedRow.getData !== "function") return fail(`Selected row for table "${tableId}" must be a valid Tabulator row component.`);

        // iterate over key, value and just append them to the title in the format [${value}]
        const rowData = selectedRow.getData();
        if (!isObject(rowData)) return fail(`Selected row data for table "${tableId}" must be a valid object.`);

        for (const colName of targetColumns) {
            title += `[${rowData[colName] ?? ""}]`;
        }
    }

    if (showDateImportedInfo) {
        let dateImported = tablesStates.dateImported;
        if (!isNonEmptyString(dateImported) && !isDate(dateImported)) return fail("dateImported is missing or not a valid date in tablesStates.");
        if (isDate(dateImported)) dateImported = normalizeDateToMySQLString(dateImported);
        if (!isValidMySQLDateString(dateImported)) return fail("dateImported in tablesStates is not a valid date string.");

        title += `[${dateImported}]`;
    }

    titleElement.textContent = "";
    titleElement.textContent = title;

    return {ok: true};
}



/**
 * Render or update the title/header text for the copy scenario popup.
 * Render or update the name of the old budget scenario in the corresponding field in the popup.
 *
 * The header text is assembled from `fieldSelector`, which maps table ids to
 * one or more column names. For each configured table id:
 * - when the table id equals `budgetScenariosTableId`, values are read from the
 *   row in that table matching `tablesStates.idBudget` (only if
 *   `showBudgetScenarioInfo` is true);
 * - for any other table id, values are read from the currently selected row in
 *   the corresponding grid returned by `registry.getGrid(tableId)`.
 *
 * Values are appended in the final title as bracketed segments: `[value]`.
 *
 * Example `fieldSelector` shape:
 * {
 *   dtBudgetScenarios: ["CompanyCode", "CustomerPlantName"],
 *   dtBudgetParts: ["ProductCode", "ProductName"],
 *   dtBudgetQty: "Type"
 * }
 *
 * @param {MouseEvent} e click event used to stop bubbling/default behavior.
 * @param {string} popupContainerId DOM id of the popup container that holds the header.
 * @param {string} budgetScenariosTableId table id used to resolve budget-scenario fields by `IdBudget`.
 * @param {Object.<string, string|string[]>} fieldSelector map of `tableId -> column name(s)`.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, `idBudget`, and table data.
 * @param {object} registry grid registry exposing `getGrid(tableId)`.
 * @param {object} cfg optional selector configuration in `cfg.dynamics`.
 * @param {boolean} showBudgetScenarioInfo when false, skips the `budgetScenariosTableId` contribution.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard sync result with no standard response.
 *
 */
export function renderPopupHeaderScenarioFillScenarioNameCopyScenario(e, popupContainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg = {}, showBudgetScenarioInfo = true){
    // helper for the fail
    const functionName = "renderPopupHeaderScenarioFillScenarioNameCopyScenario";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // validate the args
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // guard default parameters
    popupContainerId = popupContainerId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();
    cfg = isObject(cfg) ? cfg : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};  // contains the selectors

    showBudgetScenarioInfo = typeof showBudgetScenarioInfo === "boolean" ? showBudgetScenarioInfo : true;

    // get the budgetScenariosTable
    const budgetScenariosTable = tablesStates[budgetScenariosTableId];
    if (!isArqueroTable(budgetScenariosTable)) return fail(`The table state for budgetScenariosTableId "${budgetScenariosTableId}" is not a valid Arquero table.`);
    const budgetScenarioTabeColumns = budgetScenariosTable.columnNames();
    if (!(budgetScenarioTabeColumns.includes('Name'))) return fail(`The table state for budgetScenariosTableId "${budgetScenariosTableId}" does not contain a "Name" column.`);
    if (!(budgetScenarioTabeColumns.includes('IdBudget'))) return fail(`The table state for budgetScenariosTableId "${budgetScenariosTableId}" does not contain an "IdBudget" column, which is required to fill the name of the budget scenario in the copy scenario popup.`);

    // get the popupContainer
    const popupContainer = document.getElementById(popupContainerId);
    if (!(popupContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${popupContainerId}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(cfg.dynamics.fieldInput?.selector) ? cfg.dynamics.fieldInput.selector.trim() : 'div.field-input';
    const fieldInputInputSelector = isNonEmptyString(cfg.dynamics.fieldInputInput?.selector) ? cfg.dynamics.fieldInputInput.selector.trim() : 'input';

    // get all fieldInput elements
    const fieldInputElements = popupContainer.querySelectorAll(fieldInputSelector);

    // get the header of the popup
    let popupHeaderContainerSelector = isNonEmptyString(cfg.dynamics.popupHeader?.selector) ? cfg.dynamics.popupHeader.selector.trim() : 'div.popup__header';
    const popupHeaderContainer = popupContainer.querySelector(popupHeaderContainerSelector);
    if (!(popupHeaderContainer instanceof HTMLElement)) return fail(`No HTML element found for the popup header with selector "${popupHeaderContainerSelector}".`);

    const titleSelector = isNonEmptyString(cfg.dynamics.popupHeaderTitle?.selector)
        ? cfg.dynamics.popupHeaderTitle.selector.trim()
        : (isNonEmptyString(cfg.dynamics.popupTitle?.selector)
            ? cfg.dynamics.popupTitle.selector.trim()
            : `#${popupIds.budgetScenarioTitle}, .popup__text-title`);
    let titleElement = popupContainer.querySelector(titleSelector);
    if (!(titleElement instanceof HTMLElement)) titleElement = popupHeaderContainer.querySelector(".popup__title");
    if (!(titleElement instanceof HTMLElement)) return fail(`No HTML title element found for selector "${titleSelector}".`);

    // define the variable that will get the title element (empty string).
    let title = "";
    // define a variable that will contain the trimmed ones.
    const affectedTableIdsTrimmed = {};

    // now we iterate over the fieldSelector entries to validate and trim the keys and values, and store them in the affectedTableIdsTrimmed variable. We will use this variable to check if the current tablesStates match any of the values and decide whether to render the header or not.
    for (const [key, values] of Object.entries(fieldSelector)) {
        // guard and trim the key
        if (!isNonEmptyString(key)) continue;       // skip non-string or empty-string keys
        const keyTrimmed = key.trim();
        let valuesTrimmed = values;

        // validate the value and the string to be non-empty
        if (!Array.isArray(valuesTrimmed) && isNonEmptyString(valuesTrimmed)) valuesTrimmed = [valuesTrimmed]
        else if (Array.isArray(valuesTrimmed)) valuesTrimmed = valuesTrimmed.filter(isNonEmptyString).map(v => v.trim());
        else valuesTrimmed = [];

        if (valuesTrimmed.length > 0) affectedTableIdsTrimmed[keyTrimmed] = valuesTrimmed;
    };

    const affectedTableIds = Object.keys(affectedTableIdsTrimmed);
    if (affectedTableIds.length === 0) {
        titleElement.textContent = "";
        return {ok: true};
    }

    // get the budget scenario id only when it is needed.
    let idBudget = null;
    if (showBudgetScenarioInfo && affectedTableIds.includes(budgetScenariosTableId)) {
        idBudget = tablesStates.idBudget;
        if (!isNumeric(idBudget) && !isNonEmptyString(idBudget)) return fail("idBudget is missing or not a number in tablesStates.");
        try{
            idBudget = Number(idBudget);
            if (!Number.isInteger(idBudget) || idBudget < 0) return fail("idBudget must be a positive integer.");
        }catch(err){
            return {ok:false, error: {message: `Error caught in [${functionName}]: ${err?.message ?? "Error processing idBudget from tablesStates."}`}}
        }
    }

    // get the corresponding name of the fieldInput.
    let budgetScenarioName = null;

    // get the name of the budgetScenario from the id checking in the budgetScenariosTable.
    try{
        const filteredRows = budgetScenariosTable.objects().filter(row => Number(row.IdBudget) === idBudget);
        if (!Array.isArray(filteredRows) || filteredRows.length === 0) return fail(`No rows found with IdBudget equal to ${idBudget} in the table with id "${budgetScenariosTableId}". This is required to render the budget scenario info in the header, so if you don't want to show this info, set showBudgetScenarioInfo to false.`);
        // get the name of the budget scenario from the first row.
        budgetScenarioName = filteredRows[0].Name;
        if (!isNonEmptyString(budgetScenarioName)) return fail(`The Name field for the row with IdBudget equal to ${idBudget} in the table with id "${budgetScenariosTableId}" is empty or not a string, which is required to fill the name of the budget scenario in the copy scenario popup.`);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error getting the name of the fieldInput to fill in the copy scenario popup."}`
            }
        };
    };


    // iterate over the trimmed affectedTableIds to check if the current tablesStates match any of the values.
    for (const [tableId, targetColumns] of Object.entries(affectedTableIdsTrimmed)) {
        if (tableId === budgetScenariosTableId && !showBudgetScenarioInfo) continue;     // if the tableId is the budgetScenariosTableId but we don't want to show the budget scenario info, we skip the check for this table and continue with the next one.

        if (tableId === budgetScenariosTableId) {
            console.log("He entrado aqui en el if");
            const table = tablesStates[tableId];
            if (!isArqueroTable(table)) return fail(`The table state for budgetScenariosTableId "${tableId}" is not a valid Arquero table.`);

            const columnNames = table.columnNames();
            if (!targetColumns.every(colName => columnNames.includes(colName))) return fail(`The table with id "${tableId}" does not contain all the target columns.`);
            if (!columnNames.includes("IdBudget")) return fail(`The table with id "${tableId}" must contain IdBudget to render the budget scenario info.`);

            const filteredRows = table.objects().filter(row => Number(row.IdBudget) === idBudget);
            if (filteredRows.length === 0) return fail(`No rows found with IdBudget equal to ${idBudget} in the table with id "${tableId}". This is required to render the budget scenario info in the header, so if you don't want to show this info, set showBudgetScenarioInfo to false.`);

            for (const colName of targetColumns) {
                title += `[${filteredRows[0][colName] ?? ""}]`;
            }

            continue;
        }

        // get the table
        const table = tablesStates[tableId];
        if (!isArqueroTable(table)) continue;

        // check that the table contains all the columns
        const columnNames = table.columnNames();
        if (!targetColumns.every(colName => columnNames.includes(colName))) return fail(`The table with id "${tableId}" does not contain all the target columns, which should not happen for the header rendering logic. Please check the fieldSelector configuration.`);

        // get the selected rows in the grid for any other table
        let grid;
        try {
            grid = unwrapSync(registry.getGrid(tableId));
        } catch (err) {
            return fail(err?.message ?? `No grid found in registry for table id "${tableId}".`);
        }

        // get the selected rows in the grid
        const selectedRows = Array.isArray(grid.getSelectedRows?.()) ? grid.getSelectedRows() : [];

        // check there is only 1, otherwise throw. If there is no row selected, continue.
        if (selectedRows.length > 1) return fail(`Only one row can be selected in table "${tableId}" to render the popup header. Selected rows: ${selectedRows.length}.`);
        if (selectedRows.length === 0) continue;

        const selectedRow = selectedRows[0];
        if (!selectedRow || typeof selectedRow.getData !== "function") return fail(`Selected row for table "${tableId}" must be a valid Tabulator row component.`);

        // iterate over key, value and just append them to the title in the format [${value}]
        const rowData = selectedRow.getData();
        if (!isObject(rowData)) return fail(`Selected row data for table "${tableId}" must be a valid object.`);

        for (const colName of targetColumns) {
            title += `[${rowData[colName] ?? ""}]`;
        }
    }

    titleElement.textContent = "";
    titleElement.textContent = title;

    // find the input field with the fieldName 'OriginalScenarioName' and fill it with the name of the budget scenario we got from the tablesStates.
    try{
        // get the fieldInput element with the fieldName 'OriginalScenarioName'.
        const originalScenarioNameFieldInputElement = Array.from(fieldInputElements).find(el => {
            const fieldName = el.getAttribute('data-field-name')?.trim();
            return fieldName === 'OriginalScenarioName';
        });
        if (!(originalScenarioNameFieldInputElement instanceof HTMLElement)) return {ok: true}; // we just skip

        // get the input
        const originalScenarioNameInputElement = originalScenarioNameFieldInputElement.querySelector(fieldInputInputSelector);
        if (!(originalScenarioNameInputElement instanceof HTMLInputElement)) return fail(`No input element found inside the field input element with data-field-name="OriginalScenarioName" using the selector "${fieldInputInputSelector}".`);

        // fill the input with the name of the budget scenario.
        originalScenarioNameInputElement.value = budgetScenarioName;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Error filling the name of the budget scenario in the copy scenario popup."}`
            }
        };
    };

    return {ok: true};
};

