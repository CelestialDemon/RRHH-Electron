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
import { gridBehaviorProfiles, filterInstructionsEmployeeTable } from './table_behavior_profiles.js';
import { registry } from "./grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 
import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";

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
const departmentsTableId = 'departments';
const skillsTableId = 'skills';
const departmentSkillsTableId = 'departmentSkills';
const departmentSkillsViewTableId = 'departmentSkillsView';
const scoresTableId = 'scores';
const positionsTableId = 'positions';
const employeePositionsTableId = 'employeePositions';
const linkTableId = departmentSkillsTableId;

// containers from the id.
const departmentsTableContainerId = `${departmentsTableId}Container`;
const skillsTableContainerId = `${skillsTableId}Container`;
const departmentSkillsViewTableContainerId = `${departmentSkillsViewTableId}Container`;

// filter removals
const removeFiltersDepartmentsId = `${departmentsTableId}RemoveFilters`;
const removeFiltersSkillsId = `${skillsTableId}RemoveFilters`;

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [departmentsTableId]: {
      tableId: departmentsTableId,
      containerId: departmentsTableContainerId,
      render: true,
    },
    [skillsTableId]: {
      tableId: skillsTableId,
      containerId: skillsTableContainerId,
      render: true,
    },
    [departmentSkillsTableId]: {
      tableId: departmentSkillsTableId,
      containerId: 'no-render',
      render: false
    }, 
    [positionsTableId]: {
      tableId: positionsTableId,
      containerId: 'no-render',
      render: false
    },
    [scoresTableId]: {
      tableId: scoresTableId,
      containerId: 'no-render',
      render: false
    },
    [employeePositionsTableId]: {
      tableId: employeePositionsTableId,
      containerId: 'no-render',
      render: false
    },
},

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {
    [departmentSkillsViewTableId]: {
      tableId: departmentSkillsViewTableId,
      sourceTableId: departmentSkillsTableId,
      containerId: departmentSkillsViewTableContainerId,
      render: true,
      colsToShow: ["skillId", "departmentId", "skillName", "skillGroup"],

      // how this view is derived (actual column names)
      link: {
        type: "filterByLinkedFilters",              // or "filterByValue"
        columns: ["departmentId"],                    // real column in data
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
        tableId: departmentsTableId,
        sourceTableId: departmentsTableId,
        sourceBaseTableId: departmentsTableId,
        filterInstructions: filterInstructionsEmployeeTable,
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
        tableId: skillsTableId,
        sourceTableId: skillsTableId,
        sourceBaseTableId: skillsTableId,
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
    { role: "sourceTable", 
      ctx: { 
        tableId: departmentSkillsViewTableId, 
        sourceTableId: departmentSkillsViewTableId,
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

  // This table is rendered without toolbar header/search/column selector in this page.
  header: { enabled: false },
  search: { enabled: false },
  columnSelector: { enabled: false },

};


// will take the global defaults and override them with the specific ones for the ModTable.
const optionsEmployeeTable = {
    header: { enabled: false},
};


const optionsPositionsTable = {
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

  [skillsTableId]: optionsPositionsTable,
  [departmentsTableId]: optionsEmployeeTable,
  [departmentSkillsViewTableId]: optionsEmployeePositionsViewTable
};

// all behaviors in one object
let behaviors = {
  [departmentsTableId]: behaviorsEmployeeTable,
  [skillsTableId]: behaviorsPositionsTable,
  [departmentSkillsViewTableId]: behaviorsEmployeePositionsViewTable
};

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectLeftTable = {
  id: `${departmentsTableId}Download`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`${departmentsTableId}Download`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

const downloadIconDynamicsObjectRightTable = {
  id: `${skillsTableId}Download`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`${skillsTableId}Download`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectLeftTable = {
  id: `btnColumns${departmentsTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${departmentsTableId}`, `colPicker${departmentsTableId}`, '.icon--triangle-right'],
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
  id: `btnColumns${skillsTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${skillsTableId}`, `colPicker${skillsTableId}`, '.icon--triangle-right'],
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
  id: `${departmentsTableId}DownloadCSV`,
  events: {
    click: [
      {
        key: `${departmentsTableId}DownloadCSV`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [departmentsTableId, tablesStates, tablesInformation],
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
  id: `${departmentsTableId}DownloadExcel`,
  events: {
    click: [
      {
        key: `${departmentsTableId}DownloadExcel`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [departmentsTableId, tablesStates, tablesInformation],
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

// load departments table
try {
  const deparmentsQueryParams = utils.unwrapSync(selectQueries.getAllDepartmentsQueryParams()); 
  if(!isValidQueryParams(deparmentsQueryParams)) throw new Error("Invalid query params for departments table");
  
  await utils.unwrap(manualDatabaseLoadFromQuery(deparmentsQueryParams, departmentsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the departments table: ${err?.message ?? 'Unknow error'}`);
};


// load skills table
try{
  const skillsQueryParams = utils.unwrapSync(selectQueries.getAllSkillsQueryParams());
  if(!isValidQueryParams(skillsQueryParams)) throw new Error("Invalid query params for skills table");

  await utils.unwrap(manualDatabaseLoadFromQuery(skillsQueryParams, skillsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options)); 
}catch(err){
  console.error(`Failed loading the skills table: ${err?.message ?? 'Unknow error'}`);
}


// load positions table
try {
  const positionsQueryParams = utils.unwrapSync(selectQueries.getAllPositionsQueryParams());
  if(!isValidQueryParams(positionsQueryParams)) throw new Error("Invalid query params for positions table");

  await utils.unwrap(manualDatabaseLoadFromQuery(positionsQueryParams, positionsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the positions table: ${err?.message ?? 'Unknow error'}`);
};

// load employee positions table
try {
  const employeePositionsQueryParams = utils.unwrapSync(selectQueries.getAllEmployeePositionsQueryParams());
  if(!isValidQueryParams(employeePositionsQueryParams)) throw new Error("Invalid query params for employee positions table");
 
  await utils.unwrap(manualDatabaseLoadFromQuery(employeePositionsQueryParams, employeePositionsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the employee positions table: ${err?.message ?? 'Unknow error'}`);
};

// try to load the required skills table (just deparmtent id, skill id). 
try{
  const departmentSkillsQueryParams = utils.unwrapSync(selectQueries.getAllDepartmentsSkillsExtendedQueryParams());
  if(!isValidQueryParams(departmentSkillsQueryParams)) throw new Error("Invalid query params for required skills table");
  
  await utils.unwrap(manualDatabaseLoadFromQuery(departmentSkillsQueryParams, departmentSkillsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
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
    inputId: `${skillsTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: skillsTableId,                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    inputId: `${departmentsTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: departmentsTableId,                 // id of the table to which the filter is applied.  
    field : "_search"                      // id where they are generating the filter on. 
  }, 
  {
    dropdownMenuId: `colPicker${skillsTableId}`,
    tableId: skillsTableId
  }, 
  {
    dropdownMenuId: `colPicker${departmentsTableId}`,
    tableId: departmentsTableId
  }
];


// id's of the table insidetablesStates
const buttonLinkSourceTablesInfo = {
  [skillsTableId] : ['positionId'], 
  [departmentsTableId]: ['employeeId']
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
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersDepartmentsId, departmentsTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersSkillsId, skillsTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}
