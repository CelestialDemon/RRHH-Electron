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
import { renderHTMLCheckboxColumnSelector } from "../../functions/callbacks/actions/render_callbacks.js";
import { bindCheckBoxColumner, bindSearchFilter } from "../../functions/callbacks/actions/filters_callbacks.js";
import { gridBehaviorProfiles, filterInstructions } from './table_behavior_profiles.js';
import { onResetButtonClick } from '../../functions/callbacks/actions/history_callbacks.js';
import { registry } from "../vehicleLinkPage/grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../../../src/pages/theme.js"; 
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
const leftTableId = 'ModTable';
const leftContainerTableId = `container${leftTableId}`;
const rightTableId = 'MainTable';   
const rightContainerTableId = `container${rightTableId}`;
const removeFiltersModTableId = "removeFiltersModTable";


// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    MainTable: {
      tableId: "MainTable",
      containerId: "no-render",
      render: false,
    },
    ModTable: {
      tableId: "ModTable",
      containerId: "containerModTable",
      render: true,
    },
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {
    MainTableSite: {
      tableId: "MainTableSite",
      sourceTableId: "MainTable",
      containerId: "containerMainTableSite",
      render: true,

      // how this view is derived (actual column names)
      link: {
        type: "filterByLinkedFilters",           // or "filterByValue"
        columns: ["MGFSite"],                    // real column in data
      },
    },

    MainTableProject: {
      tableId: "MainTableProject",
      sourceTableId: "MainTable",
      containerId: "containerMainTableProject",
      render: true,
      link: {
        type: "filterByLinkedFilters",
        columns: ["ProjectCode"],
      },
    },

    // Example of a true child view driven by selection in another view:
    // Example is not working right now. 
    // MainTableSiteChild: {
    //   tableId: "MainTableSiteChild",
    //   sourceTableId: "MainTable",
    //   containerId: "containerMainTableSiteChild",
    //   render: true,

    //   parentTableId: "MainTableSite",
    //   link: {
    //     type: "filterByParentSelection",
    //     parentKeyColumn: "MGFSite",
    //     childKeyColumn: "MGFSite",
    //   },
    // },
  },
};


// table behaviors 
// for the mainTable
let behaviorsModTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "targetTable", 
      ctx: { 
        tableId: 'ModTable',
        sourceTableId: 'ModTable',
        sourceBaseTableId: 'ModTable',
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

  showLoadDialogs : false,
  showChangeDialogs: true,

  ModTable: {
    columns: {
      VehicleId: {
        editable: true,
        editor: "input",
      }
    },

    columnLinks: [
      {
        primaryTableId: "MainTable",
        secondaryTableId: "ModTable",
        columnName: "VehicleId"
      }
    ]
  },

  MainTable: {
    // Explicit block kept for pattern clarity; currently inherits global defaults.
    columnSelector: {enabled: true},
    search: {enabled: true},
  },
  MainTableSite: {
    header: { enabled: false},

  },
  MainTableProject: {
    header: { enabled: false},
    columnSelector: {enabled: false},
    search: {enabled: true},
   }
};

// for the ModTable
let behaviorsMainTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  // the possibility to override the tableId, allows to bind the behaviour of the views.
  bindings: [
    { 
      role: "sourceTable", 
      ctx: { 
        // id is crucial for the factory development.
        tableId: 'MainTableSite', 
        sourceTableId: 'MainTableSite',
        tablesStates
      } 
    },
    { 
      role: "sourceTable", 
      ctx: { 
        tableId: 'MainTableProject',
        sourceTableId: 'MainTableProject', 
        tablesStates
      } 
    }
  ]
};

// all behaviors in one object
let behaviors = {
  'ModTable': behaviorsModTable,
  'MainTable': behaviorsMainTable
}; 

function bindMasterTableToolbar(tableId) {
  const aqTable = tablesStates[tableId];
  if (!aqTable || typeof aqTable.columnNames !== "function") {
    return {ok: false, error: {message: `Master toolbar cannot bind before "${tableId}" is loaded.`}};
  }

  const columnPickerId = `colPicker${tableId}`;
  const columnList = aqTable.columnNames();

  utils.unwrapSync(renderHTMLCheckboxColumnSelector(columnList, columnPickerId, cssClasses.classesMenu));
  utils.unwrapSync(bindCheckBoxColumner(columnPickerId, tableId, tablesStates, tableData, registry));
  utils.unwrapSync(bindSearchFilter(tableId, tablesStates, tableData, registry, "_search", options));

  return {ok: true};
}

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectLeftTable = {
  id: `download${leftTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIcon,
      "args": [`download${leftTableId}`, `load${leftTableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true },
        { name: "loadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const loadIconDynamicsObjectLeftTable = {
  id: `load${leftTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIcon,
      "args": [`load${leftTableId}`, `download${leftTableId}`],
      "argsSpec": [
        { name: "loadButtonId", type: "string", nonEmpty: true },
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectLeftTable = {
  id: `btnColumns${leftTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${leftTableId}`, `colPicker${leftTableId}`, '.icon--triangle-right'],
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
  id: `btnColumns${rightTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${rightTableId}`, `colPicker${rightTableId}`, '.icon--triangle-right'],
      'argsSpec': [
        { name: "buttonId", type: "string", nonEmpty: true },
        { name: "menuId", type: "string", nonEmpty: true },
        { name: "arrowSelector", type: "string", nonEmpty: true }
      ]
    }
  }
};


// UI dynamics for the database submenu inside the loads
const loadDatabaseElementId = `loadFromDatabase${leftTableId}`;

const databaseSubMenuIcon = {
  id: loadDatabaseElementId,
  events: {
    click: {
      key: '',
      callback: menuCallbacks.toggleSubMenu,
      args: [loadDatabaseElementId],
      argsSpec: [
        { name: "selectorMenuId", type: "string", nonEmpty: true }]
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
  loadIconDynamicsObjectLeftTable,
  columnSelectorDynamicsObjectLeftTable,
  columnSelectorDynamicsObjectRightTable,
  databaseSubMenuIcon
];


// bind the UI configs
for (const cfg of uiCfgs) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}


// Loading functionality to the icons
const databaseLoadersLeftTable = [
  `loadRSA${leftTableId}`,
  `loadStellantis${leftTableId}`,
  `loadMaster${leftTableId}`,
];

for (const databaseLoaderId of databaseLoadersLeftTable) {
  const cfg = {
    id: databaseLoaderId,
    events: {
      click: {
        key: `onClickLoadFromDatabase_${databaseLoaderId}`,
        callback: dataLoadCallbacks.onClickSubMenuLoadFromDatabase,
        groupIdArgIndex: 6,
        args: [leftTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses, options],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "tablesInformation", type: "object" },
          { name: "behaviors", type: "object"},
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "cssClasses", type: "object" },
          { name: "options", type: "object" }
        ],
      },
    },
  };

  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) {
    console.error(`Failed binding loader button "${databaseLoaderId}"`, res.error);
  }
}


// load commit button functionalities
const commitButtonFunctionality = {
  id: "commitButton",
  events: {
    click: [
      {
        key: "onCommitButtonClick1v2",
        callback: commitCallbacks.onCommitButtonClick1v2,
        args: ["MainTableSite", "MainTableProject", "ModTable", "ModTable", "VehicleId", tablesStates, registry, true],
        argsSpec: [
          { name: "sourceTableTopId", type: "string", nonEmpty: true },
          { name: "sourceTableBottomId", type: "string", nonEmpty: true },
          { name: "targetTableId", type: "string", nonEmpty: true },
          { name: "targetBaseTableId", type: "string", nonEmpty: true },
          { name: "targetColumn", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "showChangeDialogs", type: "boolean" }
        ]
      }
    ]
  }
};

let res = await utils.applyFunctionalities(commitButtonFunctionality);
if (!res.ok) console.error(`Failed binding id="${commitButtonFunctionality.id}"`, res.error);


// make the csv functionality loading on modTable
const csvLoaderLeftTable = {
  id: `loadCSV${leftTableId}`,
  events: {
    click: [
      {
        key: "loadCSV",
        callback: dataLoadCallbacks.onClickLoadFromCSV,
        groupIdArgIndex: 6,
        args: [leftTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "tablesInformation", type: "object" },
          { name: "behaviors", type: "object" },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "cssClasses", type: "object" }
        ]
      }
    ]
  }
};


// make the excel functionality loading
const excelLoaderLeftTable = {
  id: `loadExcel${leftTableId}`,
  events: {
    click: [
      {
        key: "loadExcelModTable",
        callback: dataLoadCallbacks.onClickLoadFromExcel,
        groupIdArgIndex: 6,
        args: [leftTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "tablesInformation", type: "object" },
          { name: "behaviors", type: "object" },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "cssClasses", type: "object" }
        ]
      }
    ]
  }
};


// make the csv downloader
const csvDownloaderLeftTable = {
  id: `downloadCSV${leftTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${leftTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [leftTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${leftTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${leftTableId}`,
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
  csvLoaderLeftTable,
  excelLoaderLeftTable,
  csvDownloaderLeftTable,
  excelDownloaderLeftTable
]


// apply them. 
// bind the download and upload configs.
for (const cfg of downloadUploadConfigLeftTable) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}

console.log(`Functionalities binded properly`);


// try to load the right table
try {
  console.log(`I  entered in here`);
  const groupId = createOperationGroupId();
  await utils.unwrap(manualDatabaseLoadFromTableName('Master', 'MainTable', tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
  utils.unwrapSync(bindMasterTableToolbar(rightTableId));
} catch (err) {
  console.error(`Failed loading or binding the Master table: ${err?.message ?? 'Unknow error'}`);
}


// load the reset buttons
const resetButtonLeftTable = {
  id: `resetButton${leftTableId}`,
  events: {
    click: [
      {
        key: `resetButton${leftTableId}`,
        callback: onResetButtonClick,
        args: [leftTableId, `${leftTableId}SearchFilter`, `colPicker${leftTableId}`, tableData, tablesStates, registry, cssClasses],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "searchFilterId", type: "string", nonEmpty: true },
          { name: "columnSelectorId", type: "string", nonEmpty: true },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "cssClasses", type: "object" },
        ]
      }
    ]
  }
};

// load the reset buttons
const resetButtonRightTable = {
  id: `resetButton${rightTableId}`,
  events: {
    click: [
      {
        key: `resetButton${rightTableId}`,
        callback: onResetButtonClick,
        args: [rightTableId, `${rightTableId}SearchFilter`, `colPicker${rightTableId}`, tableData, tablesStates, registry, cssClasses],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "searchFilterId", type: "string", nonEmpty: true },
          { name: "columnSelectorId", type: "string", nonEmpty: true },
          { name: "tableData", type: "object", requiredKeys: ['bases', 'views'] },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "registry", type: "object", requiredKeys: ['getGrid'] },
          { name: "cssClasses", type: "object" },
        ]
      }
    ]
  }
};


const resetButtons = [resetButtonLeftTable, resetButtonRightTable];
// apply them. 
// bind the reset buttons to both of the tables.
for (const cfg of resetButtons) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}


const databaseUploadLeftTable = {
  id: `databaseUpload${leftTableId}`,
  events: {
    click: [ 
      {
        key: `databaseUpload${leftTableId}`,
        callback: commitCallbacks.commitPendingMutableOpsForTable,
        args: [leftTableId, tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};

let r = await utils.applyFunctionalities(databaseUploadLeftTable);
if (!r.ok) console.error(`Failed binding id="${databaseUploadLeftTable.id}"`, r.error);

// what is the main target path.
const targetHTMLPath = "../menuVolumes/index.html";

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


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknow error'}`);
};

try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersModTableId, leftTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}
