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
import { iconsTheme } from "../../../src/pages/theme.js"; 
import { bindRemoveFiltersForTableId } from '../../functions/callbacks/actions/filters_callbacks.js';
import { renderInsertNewDeftaPartPopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { onClickConfirmButtonInsertNewDeftaPartPopup } from "./callbacks/callbacks.js";
import { bindFieldLinkerMasterParts } from "./popup/binders.js";
import { bindShowPopupOnClick } from "../../functions/binders/icon_binders.js";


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
const removeFiltersIconId = `removeFilters${deftaPartsTableId}`;
const addRegisterIconId = `addRegister${deftaPartsTableId}`;
const addRegisterPopupContainerId = `addRegisterPopup${deftaPartsTableId}`;
const insertNewDeftaPartConfirmButtonId = 'insertNewDeftaPartConfirmPopupButton';

const linkCustomerPlantCodeIconId = `linkCustomerPlantCode${deftaPartsTableId}`;
const linkProductCodeIconId = `linkProductCode${deftaPartsTableId}`;

const productCodeLinkInstructions = {
  [deftaPartsTableId]: ['ProductCode'],
  fieldsToFill: [
    'ProductName',
    'CustomerProductCode',
    'VehicleDeftaId',
    'Activity',
    'ProductFamily',
    'SubProductFamily',
    'BU',
    'KAM',
    'ProductSegment',
    'Position'
  ]
};

const customerPlantCodeLinkInstructions = {
  [deftaPartsTableId]: ['CustomerPlantCode'],
  fieldsToFill: [
    'CustomerPlantName',
    'MGFGroup',
    'MGFSite'
  ]
};


// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [deftaPartsTableId]: {
      tableId: deftaPartsTableId,
      containerId: `container${deftaPartsTableId}`,
      render: true
    }
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {}
};


// table behaviors 
// for the mainTable
let behaviorsDeftaParts = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "sourceTable", 
      ctx: { 
        tableId: deftaPartsTableId,
        sourceTableId: deftaPartsTableId,
        sourceBaseTableId: deftaPartsTableId,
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
const optionsDeftaParts = {
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center", 
};

// all behaviors in one object
let behaviors = {
  [deftaPartsTableId]: behaviorsDeftaParts
};

let options = {
  showLoadDialogs : false,
  showChangeDialogs: true,
  [deftaPartsTableId]: optionsDeftaParts
};


// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectTable = {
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

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectTable = {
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
const excelDownloaderTable = {
  id: `downloadExcel${deftaPartsTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${deftaPartsTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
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
  await utils.unwrap(manualDatabaseLoadFromTableName('DeftaParts' , deftaPartsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the table: ${err?.message ?? 'Unknown error'}`);
}

// define the render cfg for the insert new defta part 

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

// render the popup
try{
  utils.unwrapSync(renderInsertNewDeftaPartPopup(
    addRegisterPopupContainerId, 
    deftaPartsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses,
    options,
    popupCfg
  ));
}catch(err){
  console.error(`Error rendering the popup: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindFieldLinkerMasterParts(linkCustomerPlantCodeIconId, customerPlantCodeLinkInstructions, tablesStates, popupCfg));
  utils.unwrapSync(bindFieldLinkerMasterParts(linkProductCodeIconId, productCodeLinkInstructions, tablesStates, popupCfg));
}catch(err){
  console.error(`Error binding the popup field linkers: ${err?.message ?? 'Unknown error'}`);
}



// Manual load of the table.
// try {
//   await utils.unwrap(manualTableLoadFromDatabaseName('Master', 'MainTable', tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses));
// } catch (err) {
//   console.error(`Failed loading the Master table: ${err?.message ?? 'Unknow error'}`);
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
    inputId: `${deftaPartsTableId}SearchFilter`,     // id of the element 'inputId'
    tableId: deftaPartsTableId,                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    dropdownMenuId: `colPicker${deftaPartsTableId}`,
    tableId: deftaPartsTableId
  }
];

try{
  const confirmButton = document.getElementById(insertNewDeftaPartConfirmButtonId);
  if (!(confirmButton instanceof HTMLButtonElement)) {
    console.error(`Could not bind insert Defta Part confirm button: element "${insertNewDeftaPartConfirmButtonId}" was not found.`);
  } else {
    confirmButton.addEventListener('click', async (event) => {
      confirmButton.disabled = true;
      try{
        const result = await onClickConfirmButtonInsertNewDeftaPartPopup(
          event,
          deftaPartsTableId,
          tableData,
          tablesStates,
          registry,
          tablesInformation,
          behaviors,
          cssClasses,
          syncElements,
          options,
          popupCfg
        );

        if (result?.ok === false) {
          if (globalThis.window?.api?.showErrorDialog) {
            await utils.unwrap(window.api.showErrorDialog(
              "The new Defta Part could not be inserted.",
              result.error?.message ?? "Unknown error",
              "Insert Defta Part"
            ));
          } else {
            console.error(result.error?.message ?? "Unknown error inserting new Defta Part.");
          }
        }
      }catch(err){
        try{
          if (globalThis.window?.api?.showErrorDialog) {
            await utils.unwrap(window.api.showErrorDialog(
              "An error occurred while inserting the new Defta Part.",
              err?.message ?? "Unknown error",
              "Insert Defta Part"
            ));
          }
        }catch(_){}
        console.error(`Error inserting new Defta Part: ${err?.message ?? 'Unknown error'}`);
      }finally{
        confirmButton.disabled = false;
      }
    });
  }
}catch(err){
  console.error(`Error binding insert Defta Part confirm button: ${err?.message ?? 'Unknown error'}`);
}


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknow error'}`);
}; 


try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersIconId, deftaPartsTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}


// bind the addRegisterPopupDeftaParts to show the popup.
try{
  utils.unwrapSync(bindShowPopupOnClick(addRegisterIconId, addRegisterPopupContainerId, tablesStates, 'hidden'));
}catch(err){
  console.error(`Failed binding the add budget quantity change button: ${err?.message ?? 'Unknown error'}`);
}
