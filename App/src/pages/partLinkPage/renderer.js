// renderer.js
// Import the modules with the pipeline functions we are going to use.
// Any external node library (not local file) should be imported from the .html 
// and loaded on the scripts that we import in here as window._libname_, 
// for example with arquero. 

// set the utils.js
import * as utils from '../../functions/utils.js';
import { createOperationGroupId, manualDatabaseLoadFromTableName } from "../../functions/callbacks/actions/data_load_callbacks.js";

// import the table constants from the script. 
import { tablesStates } from "./tables_states.js";
import { cssClasses } from "./tables_info.js";
import * as commitCallbacks from "../../functions/callbacks/actions/commit_callbacks.js";
import * as dataLoadCallbacks from "../../functions/callbacks/actions/data_load_callbacks.js";
import * as menuCallbacks from "../../functions/callbacks/ui/menus.js";
import { gridBehaviorProfiles, filterInstructionsMasterTable, filterInstructionsDeftaPartsTable } from './table_behavior_profiles.js';
import { onResetButtonClick } from '../../functions/callbacks/actions/history_callbacks.js';
import { registry } from "../vehicleLinkPage/grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../../../src/pages/theme.js"; 
import { bindKeydownSuppressTableRow } from '../../functions/binders/window_binder.js';

import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";

// access to the arquero library.
const aq = window.aq;
const Tabulator = window.Tabulator;

// load the theme (default to dark, can be changed in the 'actualTheme' variable in ../theme.js, and it is saved in the localStorage for persistence between sessions).
try{
  utils.unwrapSync(loadTheme());
}catch(err){
  console.error(`Error loading the theme: ${err?.message ?? 'Unknown error'}`);
}

// read the paths json to get the paths to read
let filepathsPath = 'C:/Users/diego.SPLELAP133/Desktop/RRHH/App/config_files/paths.json'
let filepaths;
try {
  filepaths = await utils.unwrap(window.api.readJSON(filepathsPath));
  console.log(`filepaths: ${filepaths}`);
} catch (err) {
  console.log("Error in the loading of the filepaths");
}

// declare the tablesInformation and read the json file from the config file
let tablesInformation;

// read the tablesInformation from the JSON file
try {
  tablesInformation = await utils.unwrap(window.api.readJSON(filepaths.tables_info_path));
  console.log(`tablesInformation: ${tablesInformation}`);
} catch (err) {
  console.error("Error reading the tablesInformation file");
}

// declare the id's of the tables
const deftaPartsTableId = 'DeftaParts';
const masterTableId = 'MasterTable';
const linkTableId = 'LinkTable';   

// containers from the id.
const masterTableContainerId = `container${masterTableId}`;
const deftaPartsTableContainerId = `container${deftaPartsTableId}`;
const linkContainerTableId = `container${linkTableId}`;

// filter removals
const removeFiltersDeftaPartsId = `removeFilters${deftaPartsTableId}`;
const removeFiltersMasterTableId = `removeFilters${masterTableId}`;

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [deftaPartsTableId]: {
      tableId: deftaPartsTableId,
      containerId: deftaPartsTableContainerId,
      render: true,
    },
    [masterTableId]: {
      tableId: masterTableId,
      containerId: masterTableContainerId,
      render: true,
    },
    [linkTableId]: {
      tableId: linkTableId,
      containerId: linkContainerTableId,
      render: true
    }
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {}
};


// table behaviors 
// for the master table
let behaviorsMasterTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "targetTable", 
      ctx: { 
        tableId: masterTableId,
        sourceTableId: masterTableId,
        sourceBaseTableId: masterTableId,
        filterInstructions: filterInstructionsMasterTable,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
};

let behaviorsDeftaPartsTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "targetTable", 
      ctx: { 
        tableId: deftaPartsTableId,
        sourceTableId: deftaPartsTableId,
        sourceBaseTableId: deftaPartsTableId,
        filterInstructions: filterInstructionsDeftaPartsTable,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

let behaviorsLinkTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
      ctx: { 
        tableId: linkTableId, 
        sourceTableId: linkTableId,
        tablesStates
      }
    }
  ]
}; 

// define the options for the tables.
const optionsLinkTable = {
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  // This table is rendered without toolbar header/search/column selector in this page.
  header: { enabled: false },
  search: { enabled: false },
  columnSelector: { enabled: false },

};


// will take the global defaults and override them with the specific ones for the ModTable.
const optionsMasterTable = {
    header: { enabled: false},
};


const optionsDeftaPartTable = {
      header: { enabled: false},
};


// Table-specific options map (global defaults + per-table overrides).
const options = {
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  showLoadDialogs: false,
  showChangeDialogs: true,

  header: { enabled: true},
  columnSelector: {enabled: true},
  search: {enabled: true},

  [deftaPartsTableId]: optionsDeftaPartTable,
  [masterTableId]: optionsMasterTable,
  [linkTableId]: optionsLinkTable
};

// all behaviors in one object
let behaviors = {
  [masterTableId]: behaviorsMasterTable,
  [deftaPartsTableId]: behaviorsDeftaPartsTable,
  [linkTableId]: behaviorsLinkTable
};

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectLeftTable = {
  id: `download${deftaPartsTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`download${deftaPartsTableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const downloadIconDynamicsObjectRightTable = {
  id: `download${masterTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`download${masterTableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectLeftTable = {
  id: `btnColumns${deftaPartsTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${deftaPartsTableId}`, `colPicker${deftaPartsTableId}`, '.icon--triangle-right'],
      'argsSpec': [
        { name: "buttonId", type: "string", nonEmpty: true },
        { name: "menuId", type: "string", nonEmpty: true },
        { name: "arrowSelector", type: "string", nonEmpty: true }
      ]
    }
  }
};


// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectRightTable = {
  id: `btnColumns${masterTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${masterTableId}`, `colPicker${masterTableId}`, '.icon--triangle-right'],
      'argsSpec': [
        { name: "buttonId", type: "string", nonEmpty: true },
        { name: "menuId", type: "string", nonEmpty: true },
        { name: "arrowSelector", type: "string", nonEmpty: true }
      ]
    }
  }
};

// Light mode dynamics
const darkIconId = "moon";
const lightIconId = "sun";


try{
  utils.unwrapSync(bindThemeElement(darkIconId, lightIconId, iconsTheme, 'hidden', 0)); 
  utils.unwrapSync(bindThemeElement(lightIconId, darkIconId, iconsTheme, 'hidden', 0)); 

  console.log("Theme icons are binded");

}catch(err){
  console.log(`Error binding the theme icons: ${err?.message ?? 'Unknown error'}`);
}; 


// bind the UI configs
const uiCfgs = [
  downloadIconDynamicsObjectLeftTable,
  downloadIconDynamicsObjectRightTable,
  columnSelectorDynamicsObjectLeftTable,
  columnSelectorDynamicsObjectRightTable
];


// bind the UI configs
for (const cfg of uiCfgs) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}


// make the csv downloader
const csvDownloaderLeftTable = {
  id: `downloadCSV${deftaPartsTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${deftaPartsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [deftaPartsTableId, tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};


// make the .xlsx downloader
const excelDownloaderLeftTable = {
  id: `downloadExcel${deftaPartsTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${deftaPartsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: ["ModTable", tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};


// join them all.
const downloadUploadConfigLeftTable = [
  csvDownloaderLeftTable,
  excelDownloaderLeftTable
]


// apply them. 
// bind the download and upload configs.
for (const cfg of downloadUploadConfigLeftTable) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}


// try to load the right table (Master table).
const initialLoadGroupId = createOperationGroupId();
try {
  await utils.unwrap(manualDatabaseLoadFromTableName('VehicleTable', masterTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the Master table: ${err?.message ?? 'Unknow error'}`);
}

// try to load the right table (DeftaParts table).
try {
  await utils.unwrap(manualDatabaseLoadFromTableName('DeftaParts', deftaPartsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the DeftaParts table: ${err?.message ?? 'Unknow error'}`);
}

// try to load the right table (DeftaPartsLinkVehicle table).
try {
  await utils.unwrap(manualDatabaseLoadFromTableName('DeftaPartsLinkVehicle', linkTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the DeftaPartsLinkVehicle table: ${err?.message ?? 'Unknow error'}`);
}

// // load the reset buttons
// const resetButtonLeftTable = {
//   id: `resetButton${deftaPartsTableId}`,
//   events: {
//     click: [
//       {
//         key: `resetButton${deftaPartsTableId}`,
//         callback: onResetButtonClick,
//         args: [deftaPartsTableId, `${deftaPartsTableId}SearchFilter`, `colPicker${deftaPartsTableId}`, tableData, tablesStates, registry, cssClasses],
//         argsSpec: [
//           { name: "tableId", type: "string", nonEmpty: true },
//           { name: "searchFilterId", type: "string", nonEmpty: true },
//           { name: "columnSelectorId", type: "string", nonEmpty: true },
//           { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
//           { name: "tablesStates", type: "object", requiredKeys: ['op'] },
//           { name: "registry", type: "object", requiredKeys: ['getGrid'] },
//           { name: "cssClasses", type: "object" },
//         ]
//       }
//     ]
//   }
// };

// // load the reset buttons
// const resetButtonRightTable = {
//   id: `resetButton${masterTableId}`,
//   events: {
//     click: [
//       {
//         key: `resetButton${masterTableId}`,
//         callback: onResetButtonClick,
//         args: [masterTableId, `${masterTableId}SearchFilter`, `colPicker${masterTableId}`, tableData, tablesStates, registry, cssClasses],
//         argsSpec: [
//           { name: "tableId", type: "string", nonEmpty: true },
//           { name: "searchFilterId", type: "string", nonEmpty: true },
//           { name: "columnSelectorId", type: "string", nonEmpty: true },
//           { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
//           { name: "tablesStates", type: "object", requiredKeys: ['op'] },
//           { name: "registry", type: "object", requiredKeys: ['getGrid'] },
//           { name: "cssClasses", type: "object" },
//         ]
//       }
//     ]
//   }
// };


// const resetButtons = [resetButtonLeftTable, resetButtonRightTable];
// // apply them. 
// // bind the reset buttons to both of the tables.
// for (const cfg of resetButtons) {
//   const res = await utils.applyFunctionalities(cfg);
//   if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
// }


// what is the main target path.
const targetHTMLPath = "../menuParts/index.html";

// create the pageReturnButton functionality.
const pageReturnButton = {
  id: "returnButton",
  events: {
    click: [
      {
        key: "returnButton",
        callback: commitCallbacks.pageReturnCommitChangesDialog, 
        args: [tablesStates, tablesInformation, tableData, registry, targetHTMLPath],
        argsSpec: [
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tablesInformation", type: "object" },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "targetHTMLPath", type: "string", nonEmpty: true }
        ]
      }
    ]
  }
};

let s = await utils.applyFunctionalities(pageReturnButton);
if (!s.ok) console.error(`Failed return icon binding id="${pageReturnButton.id}"`, s.error);


/**
 * Array with the possible elements that we will have to re-sync after the crtl+Z, ctrl+V.
 * Filters are already supported in the reRenderTable, but the elements that generate those filters (inputs, dropdown menus, etc...) should be updated 
 * in consequence of the last filtering value that we actually  have.
 * 
 * For this page, just 2 search filters.
 * Input search filters are
 * 
 */
const syncElements = [
  {
    inputId: "ModTableSearchFilter",     // id of the element 'inputId'
    tableId: "ModTable",                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    inputId: "MainTableSearchFilter",     // id of the element 'inputId'
    tableId: "MainTable",                 // id of the table to which the filter is applied.  
    field : "_search"                      // id where they are generating the filter on. 
  }, 
  {
    dropdownMenuId: "colPickerModTable",
    tableId: "ModTable"
  }, 
  {
    dropdownMenuId: "colPickerMainTable",
    tableId: "MainTable"
  }
];


// id's of the table insidetablesStates
const buttonLinkSourceTablesInfo = {
  [deftaPartsTableId] : ['IdDeftaParts', 'ProductCode', 'CustomerPlantCode', 'CompanyCode'], 
  [masterTableId]: ['VehicleId']
}; 

// button link configuration 
const buttonLinkOptions = {
  // options for the re-rendering.
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  // cfg options for the commit callback. 
  instantCommit: false,       // isntant commit into the database, the second we make the insertion.
  showChangeDialogs: true,    // if we want to show the dialogs to confirm the insertion and to show possible errors, or if we want to skip them.
  strictBehavior: true,       // if true, we will be more strict with the validations and will return errors instead of trying to fix them or continue with possible issues.
}

// configuration of the link button. 
const linkButtonFunctionality = {
  id: "linkButton",
  events: {
    click: [
      {
        key: "onCommitButtonClick1v2",
        callback: commitCallbacks.onClickLinkButton,
        args: [buttonLinkSourceTablesInfo, linkTableId, registry, tablesInformation, tablesStates, tableData, buttonLinkOptions],
        argsSpec: [
          { name: "buttonLinkSourceTablesInfo", type: "object" },
          { name: "linkTableId", type: "string", nonEmpty: true },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "tablesInformation", type: "object" },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "buttonLinkConfig", type: "object" },

        ]
      }
    ]
  }
}; 


try{
  const linkButtonBindingResult = await utils.applyFunctionalities(linkButtonFunctionality);
  if (!linkButtonBindingResult.ok) {
    console.error(`Failed binding id="${linkButtonFunctionality.id}"`, linkButtonBindingResult.error);
  }
}catch(err){
  console.log(`Error binding the link button: ${err?.message ?? 'Unknown error'}`);
}


// bind the keydown for the suppression of the rows in the tables with the 'suppress' key.
try{
  await utils.unwrap(bindKeydownSuppressTableRow(linkTableId, tablesStates, tableData, registry, tablesInformation, {instantCommit: true, showChangeDialogs: true}));
}catch(err){
  console.log(`Error binding the keydown for the suppression of the rows: ${err?.message ?? 'Unknown error'}`);
}


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknown error'}`);
}; 

console.log(Object.keys(tablesStates));


try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersDeftaPartsId, deftaPartsTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersMasterTableId, masterTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}
