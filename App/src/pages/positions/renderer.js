// renderer.js
// Positions table page.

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
import * as updateQueryWrappers from "../../queries/UPDATE/queryWrapper.js";

import { renderInsertPositionPopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { bindRemovePositionsButton } from "./callbacks/binders.js";
import { bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";

const positionsTableId = "positions";
const plantsTableId = "plants";
const departmentsTableId = "departments";
const removeFiltersPositionsId = `removeFilters${positionsTableId}`;
const databaseUploadButtonId = "databaseUploadButton";

const insertPositionsButtonId = "insertPositionsButton";                  // button that onclick shows the popup
const insertPositionsPopupContainerId = "insertPositionPopUpContainer";   // id of the container that holds the popup
const removePositionsButtonId = "removePositionsButton";                  // button that onclick removes the selected positions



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
    [positionsTableId]: {
      tableId: positionsTableId,
      containerId: `${positionsTableId}Container`,
      render: true
    },
    [plantsTableId]: {
      tableId: plantsTableId,
      containerId: "no-render",
      render: false
    }, 
    [departmentsTableId]: {
      tableId: departmentsTableId,
      containerId: "no-render",
      render: false
    }
  },
  views: {}
};

const behaviorsPositionsTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "sourceTable",
      ctx: {
        tableId: positionsTableId,
        sourceTableId: positionsTableId,
        sourceBaseTableId: positionsTableId,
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
  [positionsTableId]: behaviorsPositionsTable
};

const optionsPositions = {
  editable: false,
  headerSort: false,
  resizable: true,
  hozAlign: "center",
  header: {
    enabled: false,
    calculateFromColumns: false,
    explicitName: "Positions Table"
  },
  columns: {
    positionName: {
      editable: true,
      editor: "input"
    }
  }
};

const options = {
  showLoadDialogs: false,
  showChangeDialogs: true,
  [positionsTableId]: optionsPositions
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
    inputId: `${positionsTableId}SearchFilter`,
    tableId: positionsTableId,
    field: "_search"
  },
  {
    dropdownMenuId: `colPicker${positionsTableId}`,
    tableId: positionsTableId
  }
];



const downloadIconDynamicsObjectTable = {
  id: `download${positionsTableId}`,
  events: {
    click: {
      key: "onClickDownloadIcon",
      callback: menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      args: [`download${positionsTableId}`],
      argsSpec: [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${positionsTableId}`,
  events: {
    click: {
      key: "onColumnsMenuClick",
      callback: menuCallbacks.onColumnsMenuClick,
      args: [`btnColumns${positionsTableId}`, `colPicker${positionsTableId}`, ".icon--triangle-right"],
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
  id: `downloadCSV${positionsTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${positionsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [positionsTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${positionsTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${positionsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [positionsTableId, tablesStates, tablesInformation],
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
  const positionsQueryParams = utils.unwrapSync(selectQueryWrappers.getAllPositionsQueryParams());

  await utils.unwrap(
    manualDatabaseLoadFromQuery(
      positionsQueryParams,
      positionsTableId,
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
  console.error(`Failed loading the ${positionsTableId} table: ${err?.message ?? "Unknown error"}`);
}; 

try {
  const groupId = createOperationGroupId();
  await utils.unwrap(
    manualDatabaseLoadFromTableName(
      departmentsTableId,
      departmentsTableId,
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
  console.error(`Failed loading the ${departmentsTableId} table: ${err?.message ?? "Unknown error"}`);
}; 


try {
  const groupId = createOperationGroupId();
  await utils.unwrap(
    manualDatabaseLoadFromTableName(
      plantsTableId,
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
  utils.unwrapSync(renderInsertPositionPopup(insertPositionsPopupContainerId, plantsTableId, departmentsTableId, tablesStates, tablesInformation, tableData, behaviors, registry, syncElements, cssClasses, options, {...popupCfg, positionsTableId}));
}catch(err){
  console.error(`Error rendering the insert positions popup: ${err?.message ?? "Unknown error"}`);
}

try {
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
} catch (err) {
  console.error(`Error binding history shortcuts: ${err?.message ?? "Unknown error"}`);
}; 

try {
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersPositionsId, positionsTableId, tablesStates, tableData, registry, syncElements, options));
} catch (err) {
  console.error(`Error binding remove filters button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindRemovePositionsButton(removePositionsButtonId, positionsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.error(`Error binding remove positions button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindShowPopupOnClick(insertPositionsButtonId, insertPositionsPopupContainerId, tablesStates, "hidden", 50));
}catch(err){
  console.error(`Error binding insert positions button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindCommitAllPendingOps(databaseUploadButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}
