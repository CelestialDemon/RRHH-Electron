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
import { gridBehaviorProfiles, filterInstructionsTableEmployees } from './table_behavior_profiles.js';
import { registry } from "./grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../../../src/pages/theme.js"; 
import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";
import {
  bindLinkEmployeeToPosition,
  bindUnlinkEmployeeToPosition
} from "./binders/binders.js";

import * as selectQueries from "../../queries/SELECT/queryWrappers.js";

import { isValidQueryParams } from "../../functions/utilities/type_utilities.js";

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
const employeesTableId = 'employees';
const positionsTableId = 'positions';
const employeePositionsTableId = 'employeePositions';
const employeePositionsViewTableId = 'employeePositionsView';
const departmentSkillsTableId = 'deparmentSkills';
const scoresTableId = 'scores';
const linkTableId = employeePositionsTableId;

// containers from the id.
const employeesTableContainerId = `${employeesTableId}Container`;
const positionsTableContainerId = `${positionsTableId}Container`;
const employeePositionsViewTableContainerId = `${employeePositionsViewTableId}Container`;

// filter removals
const removeFiltersEmployeesId = `${employeesTableId}RemoveFilters`;
const removeFiltersPositionsId = `${positionsTableId}RemoveFilters`;

// ids of the employee-position link controls
const linkButtonId = "linkButton";
const unlinkButtonId = "unlinkButton";

const employeePositionDetailColumns = [
  "employeeId",
  "positionId",
  "positionName",
  "departmentName",
  "plantCode",
  "specifications"
];

/**
 * Preserve the joined employee-position schema when the query returns no rows.
 * The callbacks need the composite key columns and use the remaining columns to
 * build rows that can be rendered immediately before the changes are committed.
 *
 * @param {Object} context After-table-loading hook context.
 * @param {Object} context.table Freshly loaded Arquero table.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}}
 */
function restoreEmptyEmployeePositionSchema({table: employeePositionTable} = {}) {
  if (!employeePositionTable || typeof employeePositionTable.columnNames !== "function" || typeof employeePositionTable.numRows !== "function") {
    return {ok: false, error: {message: "Loaded employee-position state must be an Arquero table."}};
  }

  const columnNames = employeePositionTable.columnNames();
  const hasCompositeKey = columnNames.includes("employeeId") && columnNames.includes("positionId");
  if (employeePositionTable.numRows() > 0 || hasCompositeKey) {
    return {ok: true, data: employeePositionTable};
  }

  const emptyColumns = Object.fromEntries(employeePositionDetailColumns.map(columnName => [columnName, []]));
  return {ok: true, data: aq.table(emptyColumns)};
}

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [employeesTableId]: {
      tableId: employeesTableId,
      containerId: employeesTableContainerId,
      render: true,
    },
    [positionsTableId]: {
      tableId: positionsTableId,
      containerId: positionsTableContainerId,
      render: true,
    },
    [employeePositionsTableId]: {
      tableId: employeePositionsTableId,
      containerId: 'no-render',
      render: false
    }, 
    [departmentSkillsTableId]: {
      tableId: departmentSkillsTableId,
      containerId: 'no-render',
      render: false
    },
    [scoresTableId]: {
      tableId: scoresTableId,
      containerId: 'no-render',
      render: false
    }
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {
    [employeePositionsViewTableId]: {
      tableId: employeePositionsViewTableId,
      sourceTableId: employeePositionsTableId,
      containerId: employeePositionsViewTableContainerId,
      render: true,

      // how this view is derived (actual column names)
      link: {
        type: "filterByLinkedFilters",              // or "filterByValue"
        columns: ["employeeId"],                    // real column in data
      },
    },
  }
};


// table behaviors 
// for the master table
let behaviorsEmployeeTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "targetTable", 
      ctx: { 
        tableId: employeesTableId,
        sourceTableId: employeesTableId,
        sourceBaseTableId: employeesTableId,
        filterInstructions: filterInstructionsTableEmployees,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
};

let behaviorsPositionsTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
      ctx: { 
        tableId: positionsTableId,
        sourceTableId: positionsTableId,
        sourceBaseTableId: positionsTableId,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

let behaviorsEmployeePositionsViewTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "employeePositionsViewTable",
      ctx: { 
        tableId: employeePositionsViewTableId, 
        sourceTableId: employeePositionsViewTableId,
        sourceBaseTableId: employeePositionsTableId,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

// define the options for the tables.
const optionsEmployeePositionsViewTable = {
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  columns: {
    specifications: {
      editable: true,
      editor: "input"
    }
  },

  // This table is rendered without toolbar header/search/column selector in this page.
  header: { enabled: false },
  search: { enabled: false },
  columnSelector: { enabled: false },

};


// will take the global defaults and override them with the specific ones for the ModTable.
const optionsEmployeeTable = {
  header: { enabled: false},
  columnSelector: {
    enabled: true,
    containerId: `${employeesTableId}ColPicker`,
    classesMenu: cssClasses.classesMenu,
  },
};


const optionsPositionsTable = {
  header: { enabled: false},
  columnSelector: {
    enabled: true,
    containerId: `${positionsTableId}ColPicker`,
    classesMenu: cssClasses.classesMenu,
  },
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

  [positionsTableId]: optionsPositionsTable,
  [employeesTableId]: optionsEmployeeTable,
  [employeePositionsTableId]: {
    hooks: [
      {
        when: ["afterTableLoading"],
        callback: restoreEmptyEmployeePositionSchema
      }
    ]
  },
  [employeePositionsViewTableId]: optionsEmployeePositionsViewTable
};

// all behaviors in one object
let behaviors = {
  [employeesTableId]: behaviorsEmployeeTable,
  [positionsTableId]: behaviorsPositionsTable,
  [employeePositionsViewTableId]: behaviorsEmployeePositionsViewTable
};

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectLeftTable = {
  id: `${employeesTableId}Download`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`${employeesTableId}Download`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const downloadIconDynamicsObjectRightTable = {
  id: `${positionsTableId}Download`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`${positionsTableId}Download`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectLeftTable = {
  id: `${employeesTableId}BtnColumns`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`${employeesTableId}BtnColumns`, `${employeesTableId}ColPicker`, '.icon--triangle-right'],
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
  id: `${positionsTableId}BtnColumns`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`${positionsTableId}BtnColumns`, `${positionsTableId}ColPicker`, '.icon--triangle-right'],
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
  id: `${employeesTableId}DownloadCSV`,
  events: {
    click: [
      {
        key: `${employeesTableId}DownloadCSV`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [employeesTableId, tablesStates, tablesInformation],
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
  id: `${employeesTableId}DownloadExcel`,
  events: {
    click: [
      {
        key: `${employeesTableId}DownloadExcel`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [employeesTableId, tablesStates, tablesInformation],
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
const initialLoadGroupId = createOperationGroupId();
try {
  const employeesQueryParams = utils.unwrapSync(selectQueries.getAllEmployeesQueryParams()); 
  if(!isValidQueryParams(employeesQueryParams)) throw new Error("Invalid query params for employees table");
  
  // read the data 
  await utils.unwrap(manualDatabaseLoadFromQuery(employeesQueryParams, employeesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
  
} catch (err) {
  console.error(`Failed loading the employees table: ${err?.message ?? 'Unknow error'}`);
};

// try to load the right table (Positions table).
try {
  const positionsQueryParams = utils.unwrapSync(selectQueries.getAllPositionsQueryParams());
  if(!isValidQueryParams(positionsQueryParams)) throw new Error("Invalid query params for positions table");

  await utils.unwrap(manualDatabaseLoadFromQuery(positionsQueryParams, positionsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the positions table: ${err?.message ?? 'Unknow error'}`);
};

// try to load the right table (employee positions table).
try {
  const employeePositionsQueryParams = utils.unwrapSync(selectQueries.getAllEmployeePositionsQueryParams());
  if(!isValidQueryParams(employeePositionsQueryParams)) throw new Error("Invalid query params for employee positions table");
 
  await utils.unwrap(manualDatabaseLoadFromQuery(employeePositionsQueryParams, employeePositionsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the employee positions table: ${err?.message ?? 'Unknow error'}`);
};

// try to load the required skills table (just deparmtent id, skill id). 
try{
  const employeePositionsRequiredSkillsQueryParams = utils.unwrapSync(selectQueries.getAllEmployeePositionsQueryParams());
  if(!isValidQueryParams(employeePositionsRequiredSkillsQueryParams)) throw new Error("Invalid query params for required skills table");
  
  await utils.unwrap(manualDatabaseLoadFromQuery(employeePositionsRequiredSkillsQueryParams, departmentSkillsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the required skills table: ${err?.message ?? 'Unknow error'}`);
};

// try to load the scores table
try{
  const scoresQueryParams = utils.unwrapSync(selectQueries.getAllScoresQueryParams());
  if(!isValidQueryParams(scoresQueryParams)) throw new Error("Invalid query params for scores table");
  
  await utils.unwrap(manualDatabaseLoadFromQuery(scoresQueryParams, scoresTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));

}catch(err){
  console.error(`Failed loading the scores ta
    ble: ${err?.message ?? 'Unknow error'}`);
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
    inputId: `${positionsTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: positionsTableId,                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    inputId: `${employeesTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: employeesTableId,                 // id of the table to which the filter is applied.  
    field : "_search"                      // id where they are generating the filter on. 
  }, 
  {
    dropdownMenuId: `${positionsTableId}ColPicker`,
    tableId: positionsTableId
  }, 
  {
    dropdownMenuId: `${employeesTableId}ColPicker`,
    tableId: employeesTableId
  }
];


// id's of the table insidetablesStates
const buttonLinkSourceTablesInfo = {
  [positionsTableId] : ['positionId'], 
  [employeesTableId]: ['employeeId']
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


// try{
//   const linkButtonBindingResult = await utils.applyFunctionalities(linkButtonFunctionality);
//   if (!linkButtonBindingResult.ok) {
//     console.error(`Failed binding id="${linkButtonFunctionality.id}"`, linkButtonBindingResult.error);
//   }
// }catch(err){
//   console.log(`Error binding the link button: ${err?.message ?? 'Unknown error'}`);
// }


// // bind the keydown for the suppression of the rows in the tables with the 'suppress' key.
// try{
//   await utils.unwrap(bindKeydownSuppressTableRow(linkTableId, tablesStates, tableData, registry, tablesInformation, {instantCommit: true, showChangeDialogs: true}));
// }catch(err){
//   console.log(`Error binding the keydown for the suppression of the rows: ${err?.message ?? 'Unknown error'}`);
// }


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknown error'}`);
}; 

console.log(Object.keys(tablesStates));


try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersEmployeesId, employeesTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersPositionsId, positionsTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

try {
  utils.unwrapSync(bindLinkEmployeeToPosition(
    linkButtonId,
    employeesTableId,
    positionsTableId,
    employeePositionsTableId,
    tablesStates,
    registry,
    tableData,
    options
  ));
} catch (err) {
  console.error(`Error binding employee-position link button: ${err?.message ?? "Unknown error"}`);
}

try {
  utils.unwrapSync(bindUnlinkEmployeeToPosition(
    unlinkButtonId,
    employeesTableId,
    positionsTableId,
    employeePositionsTableId,
    tablesStates,
    registry,
    tableData,
    options
  ));
} catch (err) {
  console.error(`Error binding employee-position unlink button: ${err?.message ?? "Unknown error"}`);
}
