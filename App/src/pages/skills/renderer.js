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
import * as updateQueryWrappers from "../../queries/UPDATE/queryWrapper.js";

import { renderInsertSkillPopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { bindRemoveSkillsButton } from "./callbacks/binders.js";
import { bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";

const skillsTableId = "skills";
const skillGroupsTableId = "skillGroups";
const removeFiltersSkillsId = `removeFilters${skillsTableId}`;
const databaseUploadButtonId = "databaseUploadButton";

const insertSkillButtonId = "insertSkillsButton";                  // button that onclick shows the popup
const insertSkillPopupContainerId = "insertSkillPopUpContainer";   // id of the container that holds the popup
const removeSkillButtonId = "removeSkillsButton";                  // button that onclick removes the selected skill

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
    [skillsTableId]: {
      tableId: skillsTableId,
      containerId: `${skillsTableId}Container`,
      render: true
    },
    [skillGroupsTableId]: {
      tableId: skillGroupsTableId,
      containerId: "no-render",
      render: false
    }
  },
  views: {}
};

const behaviorsSkillsTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "sourceTable",
      ctx: {
        tableId: skillsTableId,
        sourceTableId: skillsTableId,
        sourceBaseTableId: skillsTableId,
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
  [skillsTableId]: behaviorsSkillsTable
};

const optionsSkills = {
  editable: false,
  headerSort: false,
  resizable: true,
  hozAlign: "center",
  header: {
    enabled: false,
    calculateFromColumns: false,
    explicitName: "Skills Table"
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
  [skillsTableId]: optionsSkills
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
    inputId: `${skillsTableId}SearchFilter`,
    tableId: skillsTableId,
    field: "_search"
  },
  {
    dropdownMenuId: `colPicker${skillsTableId}`,
    tableId: skillsTableId
  }
];



const downloadIconDynamicsObjectTable = {
  id: `download${skillsTableId}`,
  events: {
    click: {
      key: "onClickDownloadIcon",
      callback: menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      args: [`download${skillsTableId}`],
      argsSpec: [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${skillsTableId}`,
  events: {
    click: {
      key: "onColumnsMenuClick",
      callback: menuCallbacks.onColumnsMenuClick,
      args: [`btnColumns${skillsTableId}`, `colPicker${skillsTableId}`, ".icon--triangle-right"],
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
  id: `downloadCSV${skillsTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${skillsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [skillsTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${skillsTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${skillsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [skillsTableId, tablesStates, tablesInformation],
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
  const skillsQueryParams = utils.unwrapSync(selectQueryWrappers.getAllSkillsQueryParams());
  await utils.unwrap(
    manualDatabaseLoadFromQuery(
      skillsQueryParams,
      skillsTableId,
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
  console.error(`Failed loading the ${skillsTableId} table: ${err?.message ?? "Unknown error"}`);
}

try {
  const groupId = createOperationGroupId();
  await utils.unwrap(
    manualDatabaseLoadFromTableName(
      skillGroupsTableId,
      skillGroupsTableId,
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
  console.error(`Failed loading the ${skillGroupsTableId} table: ${err?.message ?? "Unknown error"}`);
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
  utils.unwrapSync(renderInsertSkillPopup(insertSkillPopupContainerId, skillGroupsTableId, tablesStates, tablesInformation, tableData, behaviors, registry, syncElements, cssClasses, options, popupCfg));
}catch(err){
  console.error(`Error rendering the insert skill popup: ${err?.message ?? "Unknown error"}`);
}

try {
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
} catch (err) {
  console.error(`Error binding history shortcuts: ${err?.message ?? "Unknown error"}`);
}; 

try {
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersSkillsId, skillsTableId, tablesStates, tableData, registry, syncElements, options));
} catch (err) {
  console.error(`Error binding remove filters button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindRemoveSkillsButton(removeSkillButtonId, skillsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.error(`Error binding remove skills button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindShowPopupOnClick(insertSkillButtonId, insertSkillPopupContainerId, tablesStates, "hidden", 50));
}catch(err){
  console.error(`Error binding insert skill button: ${err?.message ?? "Unknown error"}`);
}; 

try{
  utils.unwrapSync(bindCommitAllPendingOps(databaseUploadButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}