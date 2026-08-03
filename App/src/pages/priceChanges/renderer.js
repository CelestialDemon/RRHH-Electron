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
import { gridBehaviorProfiles, filterInstructions } from './table_behavior_profiles.js';
import { onResetButtonClick } from '../../functions/callbacks/actions/history_callbacks.js';
import { registry } from "../vehicleLinkPage/grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 

import { priceChangeColorMapping } from '../../../config_files/colorMappings.js';
import { bindRemoveFiltersForTableId } from '../../functions/callbacks/actions/filters_callbacks.js';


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
const tableId = 'MainTable';
// name of the table to load from the database with the manual load callback.
const tableName = 'PriceChangesView'; 
const removeFiltersIconId = "removeFiltersMainTable";

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    MainTable: {
      tableId: "MainTable",
      containerId: "containerMainTable",
      render: true
    }
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {}
};


// table behaviors 
// for the mainTable
let behaviorsMainTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
      ctx: { 
        tableId: 'MainTable',
        sourceTableId: 'MainTable',
        sourceBaseTableId: 'MainTable',
        filterInstructions,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

// test for the options pattern for the load from database callback.
const options = {
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  showLoadDialogs : false,   // global default for the load dialogs. It can be override in the specific tables.
  showChangeDialogs: true,   // global default for the change dialogs. It can be override in the specific tables.

  columns: {
  "Type": {
    editable: true,
    editor: "input",
    colorMap: priceChangeColorMapping,
    propagatesColorTo: []
  }
},

  // here we are going to give it a color -> Important stuff actually.   
  
};

// all behaviors in one object
let behaviors = {
  'MainTable': behaviorsMainTable
};


// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectTable = {
  id: `download${tableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`download${tableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${tableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${tableId}`, `colPicker${tableId}`, '.icon--triangle-right'],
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
  utils.unwrapSync(bindThemeElement(darkIconId, lightIconId, iconsTheme, 'hidden', 50)); 
  utils.unwrapSync(bindThemeElement(lightIconId, darkIconId, iconsTheme, 'hidden', 50)); 

  console.log("Theme icons are binded");

}catch(err){
  console.log(`Error binding the theme icons: ${err?.message ?? 'Unknown error'}`);
}; 


// bind the UI configs
const uiCfgs = [
  downloadIconDynamicsObjectTable,
  columnSelectorDynamicsObjectTable
];


// bind the UI configs
for (const cfg of uiCfgs) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
};

// make the csv downloader
const csvDownloaderTable = {
  id: `downloadCSV${tableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${tableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [tableId, tablesStates, tablesInformation],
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
const excelDownloaderTable = {
  id: `downloadExcel${tableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${tableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [tableId, tablesStates, tablesInformation],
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
  csvDownloaderTable,
  excelDownloaderTable
]


// apply them. 
// bind the download and upload configs.
for (const cfg of downloadUploadConfigLeftTable) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}

// load the table 
try{
  const groupId = createOperationGroupId();
  await utils.unwrap(manualDatabaseLoadFromTableName(tableName, tableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the table: ${err?.message ?? 'Unknown error'}`);
}



// Manual load of the table.
// try {
//   await utils.unwrap(manualTableLoadFromDatabaseName('Master', 'MainTable', tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses));
// } catch (err) {
//   console.error(`Failed loading the Master table: ${err?.message ?? 'Unknow error'}`);
// }

// what is the main target path.
const targetHTMLPath = "../menu/index.html";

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
    inputId: "MainTableSearchFilter",     // id of the element 'inputId'
    tableId: "MainTable",                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    dropdownMenuId: "colPickerMainTable",
    tableId: "MainTable"
  }
];


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknow error'}`);
}; 


try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersIconId, tableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}


