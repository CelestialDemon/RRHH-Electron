// renderer.js
// Employees table page.

import * as utils from "../../functions/utils.js";
import {
  createOperationGroupId,
  manualDatabaseLoadFromQuery,
  manualDatabaseLoadFromTableName
} from "../../functions/callbacks/actions/data_load_callbacks.js";

import { tablesStates } from "./tables_states.js";
import { cssClasses } from "./tables_info.js";
import * as commitCallbacks from "../../functions/callbacks/actions/commit_callbacks.js";
import * as dataLoadCallbacks from "../../functions/callbacks/actions/data_load_callbacks.js";
import * as menuCallbacks from "../../functions/callbacks/ui/menus.js";
import { gridBehaviorProfiles, filterInstructions } from "./table_behavior_profiles.js";
import { registry } from "./grid_registry.js";
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindShowPopupOnClick, bindThemeElement } from "../../functions/binders/icon_binders.js";
import { loadTheme } from "../../functions/utilities/theme_utilities.js";
import { iconsTheme } from "../theme.js";
import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";
import * as selectQueryWrappers from "../../queries/SELECT/queryWrappers.js";
import { renderInsertEmployeePopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { bindRemoveEmployeesButton } from "./callbacks/binders.js";
import { bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";

const employeesTableId = "employees";
const employeeCategoriesTableId = "employeeCategories";
const removeFiltersEmployeesId = `removeFilters${employeesTableId}`;
const databaseUploadButtonId = "databaseUploadButton";

const insertEmployeeButtonId = "insertEmployeesButton";                  // button that onclick shows the popup
const insertEmployeePopupContainerId = "insertEmployeePopUpContainer";   // id of the container that holds the popup
const removeEmployeeButtonId = "removeEmployeesButton";                  // button that onclick removes the selected employee

try {
  utils.unwrapSync(loadTheme());
} catch (err) {
  console.error(`Error loading the theme: ${err?.message ?? "Unknown error"}`);
}

const filepathsPath = "C:/Users/diego.SPLELAP133/Desktop/RRHH/App/config_files/paths.json";
let filepaths;
try {
  filepaths = await utils.unwrap(window.api.readJSON(filepathsPath));
  console.log("filepaths:", filepaths);
} catch (err) {
  console.error(`Error loading the filepaths: ${err?.message ?? "Unknown error"}`);
}

let tablesInformation;
try {
  tablesInformation = await utils.unwrap(window.api.readJSON(filepaths.tables_info_path));
  console.log("tablesInformation:", tablesInformation);
} catch (err) {
  console.error(`Error reading the tablesInformation file: ${err?.message ?? "Unknown error"}`);
}

export const tableData = {
  bases: {
    [employeesTableId]: {
      tableId: employeesTableId,
      containerId: `${employeesTableId}Container`,
      render: true
    },
    [employeeCategoriesTableId]: {
      tableId: employeeCategoriesTableId,
      containerId: "no-render",
      render: false
    }
  },
  views: {}
};

const behaviorsEmployeesTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "sourceTable",
      ctx: {
        tableId: employeesTableId,
        sourceTableId: employeesTableId,
        sourceBaseTableId: employeesTableId,
        filterInstructions,
        tablesStates,
        tableData,
        blockedCols: [],
        tableClasses: {}
      }
    }
  ]
};

const behaviors = {
  [employeesTableId]: behaviorsEmployeesTable
};

const optionsEmployees = {
  editable: false,
  headerSort: false,
  resizable: true,
  hozAlign: "center",
  columns: {
    Name: {
      editable: true,
      editor: "input"
    },
    Surname: {
      editable: true,
      editor: "input"
    }
  },
  header: {
    enabled: false,
    calculateFromColumns: false,
    explicitName: "Employees Table"
  }
};

const options = {
  showLoadDialogs: false,
  showChangeDialogs: true,
  [employeesTableId]: optionsEmployees
};


const popupCfg = {
  // render configuration for the field input element and its sub-elements.
  render: { 
    fieldInput : {classes: ["field-input"]},
    fieldInputControl : {classes: ["field-input__control"]},
    fieldInputInput : {classes: ["field-input__input"]},
    fieldInputLabel : {classes: ["field-input__label"]},
    fieldInputIcon : {classes: ["icon", "icon--triangle-right"]}, 
    fieldInputDropdown : {classes: ["dropdown",  "dropdown--selector", "dropdown--field", "dropdown--field--toolbar", "hidden"]}, 
    fieldInputDropdownButton : {classes: ["cell-option"]},
    fieldInputDropdownSelectBox : {classes: ["selectbox"]}, 
  },
  // classes that we should toggle for the dynamics of the field input element.
  // 1. clicking on the field input icon should open the dropdown menu and rotate the icon
  // 2. clicking on any of the field input dropdown options should close the dropdown menu and rotate back the icon and set the text content on the input.
  // (Just for the basic dynamics).
  dynamics: {
    fieldInputDropdown: {
      click: {
        toggleClasses : ["hidden"]
      },
      selector: 'div.dropdown--field--toolbar'
    }, 
    fieldInputIcon: {
      click: {
        toggleClasses: ["icon--rotated"]
      }, 
      selector: 'svg.icon'
    }, 
    formulary: {
      click: {
        toggleClasses: ["hidden"]
      }
    }, 
    fieldInput: {
      selector: 'div.field-input'
    },
    fieldInputInput: {
      selector: 'input.field-input__input'
    }, 
    aside: {
      click : {
        toggleClasses: ["hidden"]
      }
    },
    popup: {
      selector: "div.popup"
    },
    
    // default will be true so we need to overwrite it.
    bindInputWritingEnabled : false
  }, 
  
  // events to apply to the elements found inside the field input element with the specified selector.
  events: {}
};

const syncElements = [
  {
    inputId: `${employeesTableId}SearchFilter`,
    tableId: employeesTableId,
    field: "_search"
  },
  {
    dropdownMenuId: `colPicker${employeesTableId}`,
    tableId: employeesTableId
  }
];



const downloadIconDynamicsObjectTable = {
  id: `download${employeesTableId}`,
  events: {
    click: {
      key: "onClickDownloadIcon",
      callback: menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      args: [`download${employeesTableId}`],
      argsSpec: [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${employeesTableId}`,
  events: {
    click: {
      key: "onColumnsMenuClick",
      callback: menuCallbacks.onColumnsMenuClick,
      args: [`btnColumns${employeesTableId}`, `colPicker${employeesTableId}`, ".icon--triangle-right"],
      argsSpec: [
        { name: "buttonId", type: "string", nonEmpty: true },
        { name: "menuId", type: "string", nonEmpty: true },
        { name: "arrowSelector", type: "string", nonEmpty: true }
      ]
    }
  }
};

try {
  utils.unwrapSync(bindThemeElement("moon", "sun", iconsTheme, "hidden", 50));
  utils.unwrapSync(bindThemeElement("sun", "moon", iconsTheme, "hidden", 50));
  console.log("Theme icons are binded");
} catch (err) {
  console.error(`Error binding the theme icons: ${err?.message ?? "Unknown error"}`);
}

for (const cfg of [downloadIconDynamicsObjectTable, columnSelectorDynamicsObjectTable]) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}

const csvDownloaderTable = {
  id: `downloadCSV${employeesTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${employeesTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [employeesTableId, tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ["op"] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};

const excelDownloaderTable = {
  id: `downloadExcel${employeesTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${employeesTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [employeesTableId, tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ["op"] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};

for (const cfg of [csvDownloaderTable, excelDownloaderTable]) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}

try {
  const groupId = createOperationGroupId();
  const employeesQueryParams = utils.unwrapSync(selectQueryWrappers.getAllEmployeesQueryParams());
  await utils.unwrap(
    manualDatabaseLoadFromQuery(
      employeesQueryParams,
      employeesTableId,
      tablesStates,
      tableData,
      tablesInformation,
      behaviors,
      registry,
      groupId,
      cssClasses,
      options
    )
  );
} catch (err) {
  console.error(`Failed loading the ${employeesTableId} table: ${err?.message ?? "Unknown error"}`);
}

try {
  const groupId = createOperationGroupId();
  await utils.unwrap(
    manualDatabaseLoadFromTableName(
      employeeCategoriesTableId,
      employeeCategoriesTableId,
      tablesStates,
      tableData,
      tablesInformation,
      behaviors,
      registry,
      groupId,
      cssClasses,
      options
    )
  );
} catch (err) {
  console.error(`Failed loading the ${employeeCategoriesTableId} table: ${err?.message ?? "Unknown error"}`);
}

const targetHTMLPath = "../menuDBTableManagement/index.html";
const pageReturnButton = {
  id: "returnButton",
  events: {
    click: [
      {
        key: "returnButton",
        callback: commitCallbacks.pageReturnCommitChangesDialog,
        args: [tablesStates, tablesInformation, tableData, registry, targetHTMLPath],
        argsSpec: [
          { name: "tablesStates", type: "object", requiredKeys: ["op"] },
          { name: "tablesInformation", type: "object" },
          { name: "tableData", type: "object", requiredKeys: ["bases", "views"] },
          { name: "registry", type: "object", requiredKeys: ["getGrid"] },
          { name: "targetHTMLPath", type: "string", nonEmpty: true }
        ]
      }
    ]
  }
};

const returnBinding = await utils.applyFunctionalities(pageReturnButton);
if (!returnBinding.ok) console.error(`Failed return icon binding id="${pageReturnButton.id}"`, returnBinding.error);


// render the popup
try{
  utils.unwrapSync(renderInsertEmployeePopup(insertEmployeePopupContainerId, employeeCategoriesTableId, tablesStates, tablesInformation, tableData, behaviors, registry, syncElements, cssClasses, options, popupCfg));
}catch(err){
  console.error(`Error rendering the insert employee popup: ${err?.message ?? "Unknown error"}`);
}

try {
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
} catch (err) {
  console.error(`Error binding history shortcuts: ${err?.message ?? "Unknown error"}`);
}; 

try {
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersEmployeesId, employeesTableId, tablesStates, tableData, registry, syncElements, options));
} catch (err) {
  console.error(`Error binding remove filters button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindRemoveEmployeesButton(removeEmployeeButtonId, employeesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.error(`Error binding remove employees button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindShowPopupOnClick(insertEmployeeButtonId, insertEmployeePopupContainerId, tablesStates, "hidden", 50));
}catch(err){
  console.error(`Error binding insert employee button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindCommitAllPendingOps(databaseUploadButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}
