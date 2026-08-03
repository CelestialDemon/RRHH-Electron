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
import { gridBehaviorProfiles, filterInstructionsMasterTable} from './table_behavior_profiles.js';
import { onResetButtonClick } from '../../functions/callbacks/actions/history_callbacks.js';
import { registry } from "../vehicleLinkPage/grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js"
import { bindThemeElement, bindShowPopupOnClick } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../../../src/pages/theme.js"; 
import { 
  onClickDateImportedFieldInputSelectorLoadVolumes, 
  loadImportationDatesTable, 
  renderDateImportedSelector
} 
from './callbacks/callbacks.js';
import { onClickValidateSelectionRenderHeader } from './popup/hooks.js';

import { renderAddVolumesToVehiclePlantPopup, renderInsertNewVehiclePlantPopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";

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
const masterTableId = 'MasterTable';
const volumesTableId = 'VolumesTable'; 
const volumesTableViewId = 'VolumesTableView';
const importationDatesTableId = 'ImportationDatesTable';

// containers from the id.
const volumesTableContainerId = `container${volumesTableId}`;
const masterTableContainerId = `container${masterTableId}`;

// field input selector container for DateImported
const fieldInputSelectorContainerId = `DateImportedSelectorContainer`;
const fieldInputSelectorId = `DateImportedSelector`;

// filter removal
const removeFiltersMasterTableId = "removeFiltersMasterTable";
const removeFiltersVolumesTableId = "removeFiltersVolumesTable";

// popup container id 
const addVolumesToVehiclePlantPopupContainerId = "AddVolumesToVehiclePlantPopupContainer";
const insertNewVehiclePlantPopupContainerId = "InsertNewVehiclePlantPopupContainer";

// add volumes icon
const addVolumesIconId = "addRegisterVolumesTable";
const insertNewVehiclePlantIconId = "insertNewVehiclePlantIcon";

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [masterTableId]: {
      tableId: masterTableId,
      containerId: masterTableContainerId,
      render: true,
    },
    [volumesTableId]: {
      tableId: volumesTableId,
      containerId: 'no-render',
      render: false,
    }, 
    [importationDatesTableId]: {
      tableId: importationDatesTableId,
      containerId: 'no-render',
      render: false
    }
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {
    [volumesTableViewId]: {
      tableId: volumesTableViewId,
      sourceTableId: volumesTableId,
      containerId: volumesTableContainerId,
      render: true,
      colsToShow: ["DateRequested", "IHS", "Renault", "Stellantis"],
      link: {
        type: "onlyShowOnFiltering"
      }
    },
  }
};


// table behaviors 
// for the master table
let behaviorsMasterTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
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

let behaviorsVolumesTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "targetTable", 
      ctx: { 
        tableId: volumesTableViewId,
        sourceTableId: volumesTableViewId,
        sourceBaseTableId: volumesTableId,
        tablesStates,
        tableData,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 


// will take the global defaults and override them with the specific ones for the ModTable.
const optionsMasterTable = {
};


const optionsVolumesTable = {
  header: { enabled: false},
  columnSelector: {enabled: true, containerId: `colPicker${volumesTableId}`},
  search: {enabled: false},
};

/**
 * UI Configurations for the idBudget selector field.
 * It will render the input and the dropdown menu with the corresponding classes and structure.
 */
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


/**
 * options object that contains the hook configuration that will be binded by the 'bindShowPopupOnClick' function before showing the popup.
 */
const optionsAddQuantityPriceIcon = {
  hooks: [
    {
      when: ["beforePopupOpen"],
      callback: onClickValidateSelectionRenderHeader, 
      args: [
        addVolumesToVehiclePlantPopupContainerId,
        masterTableId, 
        {[masterTableId]: ["VehicleId", "ProjectCode","MGFGroup", "Name"]},
        tablesStates,
        registry, 
        popupCfg,
        false
       ]
    }
  ]
}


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

  [masterTableId]: optionsMasterTable,
  [volumesTableViewId]: optionsVolumesTable, 
  [addVolumesIconId]: optionsAddQuantityPriceIcon
};

// all behaviors in one object
let behaviors = {
  [volumesTableViewId]: behaviorsVolumesTable,
  [masterTableId]: behaviorsMasterTable
};


/**
 * UI Configurations for the idBudget selector field.
 * It will render the input and the dropdown menu with the corresponding classes and structure.
 */
const idBudgetSelectorCfg = (() => {
  const cfg = {
    // render configuration for the field input element and its sub-elements.
    render: { 
      fieldInput : {id: fieldInputSelectorId, classes: ["field-input"]},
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
      aside: {
        click : {
          toggleClasses: ["hidden"]
        }
      },
      // default will be true so we need to overwrite it.
      bindInputWritingEnabled : false
    }, 
    
    // events to apply to the elements found inside the field input element with the specified selector.
    events: {
      click: [
        {
          key: "DateImportedSelectorClick",
          callback: onClickDateImportedFieldInputSelectorLoadVolumes,
          groupIdArgIndex: 6,
          args: [ 
            volumesTableId,
            tablesStates,
            tablesInformation,
            tableData,
            behaviors,
            registry,
            cssClasses,
            options,
            null
          ],
          argsSpec: [  
            { name: "volumesTableId", type: "string", nonEmpty: true },
            { name: "tablesStates", type: "object", requiredKeys: ["op"] },
            { name: "tablesInformation", type: "object" },
            { name: "tableData", type: "object", requiredKeys: ["bases", "views"] },
            { name: "behaviors", type: "object" },
            { name: "registry", type: "object", requiredKeys: ["getGrid"] },
            { name: "cssClasses", type: "object" },
            { name: "options", type: "object" },
            { name: "cfg", type: "object" },
          ],                 // argsCheck para validar los args antes de ejecutar el callback.
          selector: 'div.selectbox'     // identificador del element dentro del fieldInput al que tengo que aplicar el callback.
        }
      ]
    }
  };

  // keep cfg as the last callback arg so bindFieldInput can forward it.
  cfg.events.click[0].args[cfg.events.click[0].args.length - 1] = cfg;
  return cfg;
})();

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectLeftTable = {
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

const downloadIconDynamicsObjectRightTable = {
  id: `download${volumesTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`download${volumesTableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectLeftTable = {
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


// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectRightTable = {
  id: `btnColumns${volumesTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${volumesTableId}`, `colPicker${volumesTableId}`, '.icon--triangle-right'],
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
  id: `downloadCSV${masterTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${masterTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [masterTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${masterTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${masterTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [masterTableId, tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};

// make the csv downloader for the volumes source table
const csvDownloaderRightTable = {
  id: `downloadCSV${volumesTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${volumesTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [volumesTableId, tablesStates, tablesInformation],
        argsSpec: [
          { name: "tableId", type: "string", nonEmpty: true },
          { name: "tablesStates", type: "object", requiredKeys: ['op'] },
          { name: "tablesInformation", type: "object" }
        ]
      }
    ]
  }
};

// make the .xlsx downloader for the volumes source table
const excelDownloaderRightTable = {
  id: `downloadExcel${volumesTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${volumesTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [volumesTableId, tablesStates, tablesInformation],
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

// join them all.
const downloadUploadConfigRightTable = [
  csvDownloaderRightTable,
  excelDownloaderRightTable
]


// apply them.
// bind the download configs.
for (const cfg of downloadUploadConfigRightTable) {
  const res = await utils.applyFunctionalities(cfg);
  if (!res.ok) console.error(`Failed binding id="${cfg.id}"`, res.error);
}


// Load the hidden volumes source first so its rendered view can react to Master filters.
const initialLoadGroupId = createOperationGroupId();

// load the importation dates table.
try{
  await utils.unwrap(loadImportationDatesTable(importationDatesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
  console.log("Importation Dates table loaded");
  console.log(tablesStates[importationDatesTableId]);
}catch(err){
  console.error(`Failed loading the Importation Dates table: ${err?.message ?? 'Unknown error'}`);
}

// try to load the left table (Master table).
try {
  await utils.unwrap(manualDatabaseLoadFromTableName('Master', masterTableId, tablesStates, tableData, tablesInformation, behaviors, registry, initialLoadGroupId, cssClasses, options));
} catch (err) {
  console.error(`Failed loading the Master table: ${err?.message ?? 'Unknow error'}`);
}

// render the field input selector for the DateImported field.
try{
  utils.unwrapSync(renderDateImportedSelector(fieldInputSelectorContainerId, importationDatesTableId, tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, idBudgetSelectorCfg));
}catch(err){
  console.error(`Failed rendering the field input selector for the DateImported field: ${err?.message ?? 'Unknown error'}`);
}


// render the popup
try{
  utils.unwrapSync(renderAddVolumesToVehiclePlantPopup(
    addVolumesToVehiclePlantPopupContainerId,
    masterTableId,
    volumesTableId,
    tablesStates,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    cssClasses,
    [],
    options,
    popupCfg
  ));
}catch(err){
  console.error(`Failed rendering the Add Volumes to Vehicle/Plant popup: ${err?.message ?? 'Unknown error'}`);
}


// render the popup
try{
  utils.unwrapSync(renderInsertNewVehiclePlantPopup(insertNewVehiclePlantPopupContainerId, masterTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses, options, popupCfg));
}catch(err){
  console.error(`Failed rendering the Insert New Vehicle/Plant popup: ${err?.message ?? 'Unknown error'}`);
};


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
    inputId: `${masterTableId}SearchFilter`,        // id of the element 'inputId'
    tableId: masterTableId,                         // id of the table to which the filter is applied
    field: "_search"                                // id where they are generating the filter on.
  }, 
  {
    dropdownMenuId: `colPicker${masterTableId}`,
    tableId: masterTableId
  }, 
  {
    dropdownMenuId: `colPicker${volumesTableId}`,
    tableId: volumesTableViewId
  }
];


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknown error'}`);
}; 

// bind the remove filters buttons for both tables.
try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersMasterTableId, masterTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

// bind the add register volumes icon.
try{
  utils.unwrapSync(bindShowPopupOnClick(addVolumesIconId, addVolumesToVehiclePlantPopupContainerId, tablesStates, 'hidden', options));
}catch(err){
  console.error(`Error binding the add volumes to vehicle/plant icon: ${err?.message ?? 'Unknown error'}`);
}

// bind the add register volumes icon.
try{
  utils.unwrapSync(bindShowPopupOnClick(insertNewVehiclePlantIconId, insertNewVehiclePlantPopupContainerId, tablesStates, 'hidden', options));
}catch(err){
  console.error(`Error binding the insert new vehicle/plant icon: ${err?.message ?? 'Unknown error'}`);
}
