// renderer.js
// Skills table page.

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

import { renderInsertPlantsPopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";

const plantsTableId = "plants";
const removeFiltersPlantsId = `removeFilters${plantsTableId}`;
const databaseUploadButtonId = "databaseUploadButton";

const insertPlantsButtonId = "insertPlantsButton";                  // button that onclick shows the popup
const insertPlantsPopupContainerId = "insertPlantsPopupContainer";   // id of the container that holds the popup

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
    [plantsTableId]: {
      tableId: plantsTableId,
      containerId: `${plantsTableId}Container`,
      render: true
    },
  },
  views: {}
};

const behaviorsDepartmentsTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "sourceTable",
      ctx: {
        tableId: plantsTableId,
        sourceTableId: plantsTableId,
        sourceBaseTableId: plantsTableId,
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
  [plantsTableId]: behaviorsDepartmentsTable
};

const optionsPlants = {
  editable: false,
  headerSort: false,
  resizable: true,
  hozAlign: "center",
  header: {
    enabled: false,
    calculateFromColumns: false,
    explicitName: "Plants Table"
  },
  columns: {
    skillName: {
      editable: true,
      editor: "input"
    }
  }
};

const options = {
  showLoadDialogs: false,
  showChangeDialogs: true,
  [plantsTableId]: optionsPlants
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
    inputId: `${plantsTableId}SearchFilter`,
    tableId: plantsTableId,
    field: "_search"
  },
  {
    dropdownMenuId: `colPicker${plantsTableId}`,
    tableId: plantsTableId
  }
];



const downloadIconDynamicsObjectTable = {
  id: `download${plantsTableId}`,
  events: {
    click: {
      key: "onClickDownloadIcon",
      callback: menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      args: [`download${plantsTableId}`],
      argsSpec: [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${plantsTableId}`,
  events: {
    click: {
      key: "onColumnsMenuClick",
      callback: menuCallbacks.onColumnsMenuClick,
      args: [`btnColumns${plantsTableId}`, `colPicker${plantsTableId}`, ".icon--triangle-right"],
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
  id: `downloadCSV${plantsTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${plantsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [plantsTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${plantsTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${plantsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [plantsTableId, tablesStates, tablesInformation],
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
  const plantsQueryParams = utils.unwrapSync(selectQueryWrappers.getAllPlantsQueryParams());
  await utils.unwrap(
    manualDatabaseLoadFromQuery(
      plantsQueryParams,
      plantsTableId,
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
  console.error(`Failed loading the ${plantsTableId} table: ${err?.message ?? "Unknown error"}`);
}; 

const targetHTMLPath = "../menuDepartmentsHR/index.html";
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
  utils.unwrapSync(renderInsertPlantsPopup(insertPlantsPopupContainerId, plantsTableId, tablesStates, tablesInformation, tableData, behaviors, registry, syncElements, cssClasses, options, popupCfg));
}catch(err){
  console.error(`Error rendering the insert plants popup: ${err?.message ?? "Unknown error"}`);
}

try {
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
} catch (err) {
  console.error(`Error binding history shortcuts: ${err?.message ?? "Unknown error"}`);
}; 

try {
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersPlantsId, plantsTableId, tablesStates, tableData, registry, syncElements, options));
} catch (err) {
  console.error(`Error binding remove filters plants button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindShowPopupOnClick(insertPlantsButtonId, insertPlantsPopupContainerId, tablesStates, "hidden", 50));
}catch(err){
  console.error(`Error binding insert plants button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindCommitAllPendingOps(databaseUploadButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}


const siteURL = "https://deftagroup.sharepoint.com/sites/Test";
const driveName = "RRHH Positions";
const filepath = "Finance/FP&A Analyst.pdf";


try{
  const driveItem = await utils.unwrap(window.api.getDriveItemByLocation(siteURL, driveName, filepath)); 
  console.log(`driveItem keys: ${Object.keys(driveItem).join(", ")}`);
  console.log(`driveItem webURL: ${driveItem.webUrl ?? "N/A"}`);

}catch(err){
  console.error(`Error retrieving the DriveItem by location: ${err?.message ?? "Unknown error"}`);
}