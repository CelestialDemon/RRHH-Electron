// renderer.js
// Import the modules with the pipeline functions we are going to use.
// Any external node library (not local file) should be imported from the .html 
// and loaded on the scripts that we import in here as window._libname_, 
// for example with arquero. 

// set the utils.js
import * as utils from '../../functions/utils.js';
import { createOperationGroupId, manualDatabaseLoadFromQuery } from "../../functions/callbacks/actions/data_load_callbacks.js";

// import the table constants from the script. 
import { tablesStates } from "./tables_states.js";
import { cssClasses } from "./tables_info.js";
import * as commitCallbacks from "../../functions/callbacks/actions/commit_callbacks.js";
import * as dataLoadCallbacks from "../../functions/callbacks/actions/data_load_callbacks.js";
import * as menuCallbacks from "../../functions/callbacks/ui/menus.js";
import { gridBehaviorProfiles, filterInstructionsSupervisedPositionsLeftTable } from './table_behavior_profiles.js';
import { registry } from "./grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 
import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";

import * as selectQueries from "../../queries/SELECT/queryWrappers.js";

import { isNonEmptyString, isValidQueryParams } from "../../functions/utilities/type_utilities.js";
import {
  bindLinkSupervisorPositionToSupervisedPosition,
  bindUnlinkSupervisorToSupervisedPosition
} from "./binders/binders.js";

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

// declare the id's of the tables (four tables, positions left and right (are the same table).
const supervisedPositionsLeftTableId = 'positionsLeft';
const supervisedPositionsRightTableId = 'positionsRight';
const hierarchyTableId = 'hierarchy';
const hierarchyViewTableId = 'hierarchyView';

const supervisedPositionsRightTableContainerId = `${supervisedPositionsRightTableId}Container`;
const supervisedPositionsLeftTableContainerId = `${supervisedPositionsLeftTableId}Container`;
const hierarchyViewTableContainerId = `${hierarchyViewTableId}Container`;
const linkTableId = hierarchyTableId;


// filter removals
const removeFiltersSupervisedPositionsLeftId = `${supervisedPositionsLeftTableId}RemoveFilters`;
const removeFiltersSupervisedPositionsRightId = `${supervisedPositionsRightTableId}RemoveFilters`;

// id of the icons for the link and unlink actions
const linkIconId = 'linkButton';
const unlinkIconId = 'unlinkButton';

const hierarchyDetailColumns = [
  "supervisorPositionId",
  "supervisorPositionName",
  "supervisorDepartmentId",
  "supervisorDepartmentName",
  "supervisorPlantCode",
  "supervisorCountry",
  "supervisedPositionId",
  "supervisedPositionName",
  "supervisedDepartmentId",
  "supervisedDepartmentName",
  "supervisedPlantCode",
  "supervisedCountry"
];

/**
 * Restore the hierarchy-details schema when the SELECT returns no rows.
 *
 * Workflow:
 * 1. Leave a populated table, or an empty table that already exposes the two
 *    hierarchy key columns, unchanged.
 * 2. When an empty database result has lost its column metadata, create an
 *    empty Arquero table with the columns returned by the hierarchy query.
 * 3. Return the schema-bearing table to the loading pipeline before helper
 *    columns and the initial/current table states are created.
 *
 * @param {Object} context After-table-loading hook context.
 * @param {Object} context.table Freshly loaded Arquero hierarchy table.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} Hook result containing the normalized table.
 */
function restoreEmptyHierarchySchema({table: hierarchyTable} = {}) {
  if (!hierarchyTable || typeof hierarchyTable.columnNames !== "function" || typeof hierarchyTable.numRows !== "function") {
    return {ok: false, error: {message: "Loaded hierarchy state must be an Arquero table."}};
  }

  const columnNames = hierarchyTable.columnNames();
  const hasHierarchyKeys = columnNames.includes("supervisorPositionId") && columnNames.includes("supervisedPositionId");
  if (hierarchyTable.numRows() > 0 || hasHierarchyKeys) return {ok: true, data: hierarchyTable};

  const emptyColumns = Object.fromEntries(hierarchyDetailColumns.map(columnName => [columnName, []]));
  return {ok: true, data: aq.table(emptyColumns)};
}

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [supervisedPositionsLeftTableId]: {
      tableId: supervisedPositionsLeftTableId,
      containerId: supervisedPositionsLeftTableContainerId,
      render: true,
    },
    [supervisedPositionsRightTableId]: {
      tableId: supervisedPositionsRightTableId,
      containerId: supervisedPositionsRightTableContainerId,
      render: true,
    },
    [hierarchyTableId]: {
      tableId: hierarchyTableId,
      containerId: 'no-render',
      render: false
    }, 
},

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {
    [hierarchyViewTableId]: {
      tableId: hierarchyViewTableId,
      sourceTableId: hierarchyTableId ,
      containerId: hierarchyViewTableContainerId,
      render: true,
      colsToShow: ["supervisedPositionId", "supervisedPositionName", "supervisedDepartmentName", "supervisedPlantCode", "supervisedCountry"],

      // how this view is derived (actual column names)
      link: {
        type: "filterByLinkedFilters",              // or "filterByValue"
        onlyShowOnSourceFiltering: true,
        columns: ["supervisedPositionId"],                    // real column in data
      },
    },
  }
};


// table behaviors 
// for the master table
let behaviorsPositionsLeftTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "targetTable", 
      ctx: { 
        tableId: supervisedPositionsLeftTableId,
        sourceTableId: supervisedPositionsLeftTableId,
        sourceBaseTableId: supervisedPositionsLeftTableId,
        filterInstructions: filterInstructionsSupervisedPositionsLeftTable,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
};

let behaviorsPositionsRightTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
      ctx: { 
        tableId: supervisedPositionsRightTableId,
        sourceTableId: supervisedPositionsRightTableId,
        sourceBaseTableId: supervisedPositionsRightTableId,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

let behaviorsHierarchyViewTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
      ctx: { 
        tableId: hierarchyViewTableId, 
        sourceTableId: hierarchyTableId,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

// define the options for the tables.
const optionsHierarchyViewTable = {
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
const optionsPositionsLeftTable = {
    header: { enabled: false},
};


const optionsPositionsRightTable = {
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

  [supervisedPositionsRightTableId]: optionsPositionsRightTable,
  [supervisedPositionsLeftTableId]: optionsPositionsLeftTable,
  [hierarchyTableId]: {
    hooks: [
      {
        when: ["afterTableLoading"],
        callback: restoreEmptyHierarchySchema
      }
    ]
  },
  [hierarchyViewTableId]: optionsHierarchyViewTable
};

// all behaviors in one object
let behaviors = {
  [supervisedPositionsLeftTableId]: behaviorsPositionsLeftTable,
  [supervisedPositionsRightTableId]: behaviorsPositionsRightTable,
  [hierarchyViewTableId]: behaviorsHierarchyViewTable
};

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectLeftTable = {
  id: `${supervisedPositionsLeftTableId}Download`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`${supervisedPositionsLeftTableId}Download`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const downloadIconDynamicsObjectRightTable = {
  id: `${supervisedPositionsRightTableId}Download`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`${supervisedPositionsRightTableId}Download`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectLeftTable = {
  id: `btnColumns${supervisedPositionsLeftTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${supervisedPositionsLeftTableId}`, `colPicker${supervisedPositionsLeftTableId}`, '.icon--triangle-right'],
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
  id: `btnColumns${supervisedPositionsRightTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${supervisedPositionsRightTableId}`, `colPicker${supervisedPositionsRightTableId}`, '.icon--triangle-right'],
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
  id: `${supervisedPositionsLeftTableId}DownloadCSV`,
  events: {
    click: [
      {
        key: `${supervisedPositionsLeftTableId}DownloadCSV`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [supervisedPositionsLeftTableId, tablesStates, tablesInformation],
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
  id: `${supervisedPositionsLeftTableId}DownloadExcel`,
  events: {
    click: [
      {
        key: `${supervisedPositionsLeftTableId}DownloadExcel`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [supervisedPositionsLeftTableId, tablesStates, tablesInformation],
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


// try to load the employee table
// tables that I should get are:   
// - departments 
// - skills
// - deparmentSkills
// - scores
// - positions
// - employeePositions
const initialLoadGroupId = createOperationGroupId();


let employeeId, username;

try{
  username = await utils.unwrap(window.api.getUsername());
  if (!isNonEmptyString(username)) throw new Error("Invalid username");
  username = username.trim(); 

  // calculate the employeeId based on the username
  // byPassed for now

}catch(err){
  console.error(`Failed initializing employee context: ${err?.message ?? 'Unknown error'}`);
}




// Load the supervised positions table for the current user. -> Assigned for the left.
try{
  const supervisedPositionsLeftTableQueryParams = utils.unwrapSync(selectQueries.getSupervisedPositionsQueryParams('1/0087'));   // BYPASSED for now. 
  if(!isValidQueryParams(supervisedPositionsLeftTableQueryParams)) throw new Error("Invalid query params for supervised positions left table");

  await utils.unwrap(manualDatabaseLoadFromQuery(supervisedPositionsLeftTableQueryParams, supervisedPositionsLeftTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the supervised positions left table: ${err?.message ?? 'Unknow error'}`);
};

// load skills table
try{
  const supervisedPositionsRightTableQueryParams = utils.unwrapSync(selectQueries.getSupervisedPositionsQueryParams('1/0087'));   // BYPASSED for now. 
  if(!isValidQueryParams(supervisedPositionsRightTableQueryParams)) throw new Error("Invalid query params for supervised positions right table");

  await utils.unwrap(manualDatabaseLoadFromQuery(supervisedPositionsRightTableQueryParams, supervisedPositionsRightTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options)); 
}catch(err){
  console.error(`Failed loading the supervised positions right table: ${err?.message ?? 'Unknow error'}`);
}


// Load the hierarchy details used by the hidden base table and its visible view.
try {
  const hierarchyQueryParams = utils.unwrapSync(selectQueries.getHierarchyPositionDetailsQueryParams()); 
  if(!isValidQueryParams(hierarchyQueryParams)) throw new Error("Invalid query params for hierarchy table");

  await utils.unwrap(manualDatabaseLoadFromQuery(hierarchyQueryParams, hierarchyTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the hierarchy table: ${err?.message ?? 'Unknown error'}`);
};


// what is the main target path.
const targetHTMLPath = "../menuDBTableManagement/index.html";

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
    inputId: `${supervisedPositionsRightTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: supervisedPositionsRightTableId,                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    inputId: `${supervisedPositionsLeftTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: supervisedPositionsLeftTableId,                 // id of the table to which the filter is applied.  
    field : "_search"                      // id where they are generating the filter on. 
  }, 
  {
    dropdownMenuId: `colPicker${supervisedPositionsRightTableId}`,
    tableId: supervisedPositionsRightTableId
  }, 
  {
    dropdownMenuId: `colPicker${supervisedPositionsLeftTableId}`,
    tableId: supervisedPositionsLeftTableId
  }
];




// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknown error'}`);
}; 

console.log(Object.keys(tablesStates));


try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersSupervisedPositionsLeftId, supervisedPositionsLeftTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding left positions remove-filters button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersSupervisedPositionsRightId, supervisedPositionsRightTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding right positions remove-filters button: ${err?.message ?? 'Unknown error'}`);
}

// bind the link and unlink icons
try{
  await utils.unwrap(bindLinkSupervisorPositionToSupervisedPosition(
    linkIconId,
    supervisedPositionsLeftTableId,
    supervisedPositionsRightTableId,
    hierarchyTableId,
    tablesStates,
    registry,
    tableData,
    options
  ));
}catch(err){
  console.error(`Error binding link icon: ${err?.message ?? 'Unknown error'}`);
}

try{
  await utils.unwrap(bindUnlinkSupervisorToSupervisedPosition(
    unlinkIconId,
    supervisedPositionsLeftTableId,
    supervisedPositionsRightTableId,
    hierarchyTableId,
    tablesStates,
    registry,
    tableData,
    options
  ));
}catch(err){
  console.error(`Error binding unlink icon: ${err?.message ?? 'Unknown error'}`);
};

