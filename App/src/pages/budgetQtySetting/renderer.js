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
import { registry } from "./grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 

import { qtyChangeColorMapping } from '../../../config_files/colorMappings.js';

import { renderBudgetScenarioSelector, onClickFieldInputSubMenuLoadBudgetQtyChanges } from "./callbacks/callbacks.js";
import { renderInsertQuantityChangePopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { bindRemoveBudgetQtyChangeButton } from "./callbacks/binders.js";
import { bindShowPopupOnClick } from "../../functions/binders/icon_binders.js";

import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";
import { bindRefreshAction, bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";
import { onClickRenderHeader } from "./popUp/hooks.js";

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
  console.error("Error in the loading of the filepaths");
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
const budgetQtyChangesTableId = 'BudgetQtyChanges';
const budgetScenariosTableId = 'BudgetScenarios';
const budgetScenarioSelectorContainerId = 'budgetScenarioSelectorContainer';
const budgetScenarioSelectorId = 'budgetScenarioSelector';
const deftaPartsTableId = 'deftaParts';
const qtyChangesTypeTableId = 'qtyChangesType';

const popUpContainerId = "AddBudgetQtyChangesPopup";
const addBudgetQtyChangeButtonId = "addBudgetQtyChangesButton";
const removeBudgetQtyChangeButtonId = "removeBudgetQtyChangesButton";

const uploadChangesToDatabaseButtonId = "databaseUploadButton";
const removeFiltersId = "removeFiltersBudgetQtyChanges";
const refreshButtonId = "refreshButtonBudgetQtyChanges";

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    BudgetQtyChanges: {
      tableId: budgetQtyChangesTableId,
      containerId: "containerBudgetQtyChanges",
      render: true
    }, 
    BudgetScenarios: {
      tableId: budgetScenariosTableId,
      containerId: "no-render",
      render: false
    },
    deftaParts: {
      tableId: deftaPartsTableId,
      containerId: "no-render",
      render: false
    },
    qtyChangesType: {
      tableId: qtyChangesTypeTableId,
      containerId: "no-render",
      render: false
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
        tableId: budgetQtyChangesTableId,
        sourceTableId: budgetQtyChangesTableId,
        sourceBaseTableId: budgetQtyChangesTableId,
        budgetScenariosTableId: budgetScenariosTableId,
        filterInstructions,
        tablesStates,
        tableData,
        blockedCols : [],
        enforcedTypes: { Value: ["numeric"] },
        tableClasses: {}
      }
    }
  ]
}; 


// test for the options pattern for the load from database callback.
const optionsMainTable = {
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  header: {
    enabled: false,
    calculateFromColumns : false,
    explicitName : "Budget Quantity Setting",
  },

  columns: {
    "Type": {
      colorMap: qtyChangeColorMapping,
      propagatesColorTo: []     
    },
    "Value": {
      editable: true,
      editor: "input"
    }
},

  // here we are going to give it a color -> Important stuff actually.   
  
};


const optionsBudgetScenariosTable = {
  header: { enabled: false},
  columnSelector: {enabled: false}, 
  search: {enabled: false}
}; 



/**
 * UI Configurations for the idBudget selector field.
 * It will render the input and the dropdown menu with the corresponding classes and structure.
 */
const popupCfg = {
  // render configuration for the field input element and its sub-elements.
  render: { 
    fieldInput : {id: budgetScenarioSelectorId, classes: ["field-input"]},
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
const optionsBudgetQtyChangeButtonId = {
  hooks: [
    {
      when: ["beforePopupOpen"],
      callback: onClickRenderHeader, 
      args: [
        popUpContainerId,
        budgetScenariosTableId,
        {[budgetScenariosTableId]: ["IdBudget", "Name"]},
        tablesStates,
        registry, 
        popupCfg,
        true
       ]
    }
  ]
}


const options = {
  showLoadDialogs : false,
  showChangeDialogs: true,
  [budgetQtyChangesTableId]: optionsMainTable,          
  [budgetScenariosTableId]: optionsBudgetScenariosTable, 
  [deftaPartsTableId]: optionsBudgetScenariosTable,
  [qtyChangesTypeTableId]: optionsBudgetScenariosTable,
  [addBudgetQtyChangeButtonId]: optionsBudgetQtyChangeButtonId
}


/**
 * Crear de las opciones algo asi.
 */
// const options = {
//   tableId: optionsMainTable,
//   budgetScenariosTableId: optionsBudgetScenariosTable
// }


// all behaviors in one object
let behaviors = {
  [budgetQtyChangesTableId]: behaviorsMainTable
};

/**
 * UI Configurations for the rendering of the budget scenario state in the selector.
 * It will render a colored indicator with the corresponding classes and structure.
 * OPEN / CLOSED states with different colors.
 */
const budgetScenarioStateRenderCfg = {
  elementId: 'BudgetStatus',
  classes: {
    "OPEN": ['indicator', 'budget-scenario--OPEN'], 
    "CLOSED": ['indicator', 'budget-scenario--CLOSED']
  }
};


/**
 * UI Configurations for the idBudget selector field.
 * It will render the input and the dropdown menu with the corresponding classes and structure.
 */
const idBudgetSelectorCfg = (() => {
  const cfg = {
    // render configuration for the field input element and its sub-elements.
    render: { 
      fieldInput : {id: budgetScenarioSelectorId, classes: ["field-input"]},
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
      bindInputWritingEnabled : false, 
      hiddenClass : "hidden"
    }, 
    // events to apply to the elements found inside the field input element with the specified selector.
    events: {
      click: [
        {
          key: "idBudgetSelectorClick",
          callback: onClickFieldInputSubMenuLoadBudgetQtyChanges,                   // importar el callback en esta parte.  
          groupIdArgIndex: 7,
          args: [ 
            budgetScenariosTableId, 
            budgetQtyChangesTableId,
            tablesStates,
            tablesInformation,
            tableData,
            behaviors,
            registry,
            cssClasses,
            options,
            null,
            budgetScenarioStateRenderCfg
          ],
          argsSpec: [  
            { name: "budgetScenariosTableId", type: "string", nonEmpty: true },
            { name: "targetTableId", type: "string", nonEmpty: true },
            { name: "tablesStates", type: "object", requiredKeys: ["op"] },
            { name: "tablesInformation", type: "object" },
            { name: "tableData", type: "object", requiredKeys: ["bases", "views"] },
            { name: "behaviors", type: "object" },
            { name: "registry", type: "object", requiredKeys: ["getGrid"] },
            { name: "cssClasses", type: "object" },
            { name: "options", type: "object" },
            { name: "cfg", type: "object" },
            { name: "cfgRenderBudgetScenarioState", type: "object" },
          ],                 // argsCheck para validar los args antes de ejecutar el callback.
          selector: 'div.selectbox'     // identificador del element dentro del fieldInput al que tengo que aplicar el callback.
        }
      ]
    }
  };

  // keep budgetScenarioStateRenderCfg as last arg; set cfg in the second-to-last arg.
  cfg.events.click[0].args[cfg.events.click[0].args.length - 2] = cfg;
  return cfg;
})();

// elements that are created from scratch, ready for applyFunctionalities.
// UI dynamics of loadIcon (only ModTable toolbar has download icon)
const downloadIconDynamicsObjectTable = {
  id: `download${budgetQtyChangesTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`download${budgetQtyChangesTableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${budgetQtyChangesTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${budgetQtyChangesTableId}`, `colPicker${budgetQtyChangesTableId}`, '.icon--triangle-right'],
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


// load the BudgetScenario table from the database with the manual load callback.
try{
  const groupId = createOperationGroupId();
  await utils.unwrap(manualDatabaseLoadFromTableName(budgetScenariosTableId, budgetScenariosTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the ${budgetScenariosTableId} table: ${err?.message ?? 'Unknown error'}`);
}

// check if the table was loaded
if (typeof tablesStates[budgetScenariosTableId]?.columnNames !== 'function') {
  console.error(`The table "${budgetScenariosTableId}" was not loaded correctly, columnNames function is not available.`);
}

if (typeof tablesStates[`Init${budgetScenariosTableId}`]?.columnNames !== 'function') {
  console.error(`The table "${budgetScenariosTableId}" was not loaded correctly, columnNames function is not available.`);
}

// render the field input.
try{
  let selectorContainer = document.getElementById(budgetScenarioSelectorContainerId);
  if (!(selectorContainer instanceof HTMLElement)) {
    const toolbarElement = document.querySelector(".toolbar");
    if (toolbarElement instanceof HTMLElement) {
      selectorContainer = document.createElement("div");
      selectorContainer.id = budgetScenarioSelectorContainerId;
      selectorContainer.className = "toolbar__element";
      toolbarElement.appendChild(selectorContainer);
    }
  }

  if (!(selectorContainer instanceof HTMLElement)) {
    console.warn(`Skipping budget scenario selector render because container "${budgetScenarioSelectorContainerId}" was not found and could not be created.`);
  } else {
    utils.unwrap(
      renderBudgetScenarioSelector(
        budgetScenarioSelectorContainerId,
        budgetQtyChangesTableId,
        budgetScenariosTableId,
        tablesStates,
        tablesInformation,
        tableData,
        behaviors,
        registry,
        cssClasses,
        options,
        idBudgetSelectorCfg
      )
    );
  }
}catch(err){
  console.error(`Error binding the field input: ${err?.message ?? 'Unknown error'}`);
}

// make the csv downloader
const csvDownloaderTable = {
  id: `downloadCSV${budgetQtyChangesTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${budgetQtyChangesTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [budgetQtyChangesTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${budgetQtyChangesTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${budgetQtyChangesTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [budgetQtyChangesTableId, tablesStates, tablesInformation],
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

// render the field input


// Manual load of the table.
// try {
//   await utils.unwrap(manualTableLoadFromDatabaseName('Master', 'BudgetQtyChanges', tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses));
// } catch (err) {
//   console.error(`Failed loading the Master table: ${err?.message ?? 'Unknow error'}`);
// }

// what is the main target path.
const targetHTMLPath = "../menuBudget/index.html";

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
    inputId: "BudgetQtyChangesSearchFilter",     // id of the element 'inputId'
    tableId: "BudgetQtyChanges",                 // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    dropdownMenuId: "colPickerBudgetQtyChanges",
    tableId: "BudgetQtyChanges"
  }
];


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.log(`Error binding history shortcuts: ${err?.message ?? 'Unknow error'}`);
}; 

// cfg for the rendering of the input fields in the popUp menu
/**
 * UI Configurations for the idBudget selector field.
 * It will render the input and the dropdown menu with the corresponding classes and structure.
 */
const fieldInputPopUpQtyCfg = (() => {
  const cfg = {
    // render configuration for the field input element and its sub-elements.
    render: { 
      fieldInput : {classes: ["field-input"]},
      fieldInputControl : {classes: ["field-input__control"]},
      fieldInputInput : {classes: ["field-input__input"]},
      fieldInputLabel : {classes: ["field-input__label"]},
      fieldInputIcon : {classes: ["icon", "icon--triangle-right"]}, 
      fieldInputDropdown : {classes: ["dropdown",  "dropdown--selector", "dropdown--field", "hidden"]}, 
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
        selector: 'div.dropdown--field'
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
      popup: {
        selector: 'div.popup',
      },

      popupHeaderContainer: {
        selector: 'div.popup__header',
      }, 

      popupTitle: {
        selector: 'h3'
      }, 

      popupBodyContainer: {
        selector: 'div.popup__body',
      },

      popupTailContainer: {
        selector: 'div.popup__tail',
      },

      fieldInput: {
        selector: 'div.field-input'
      }, 

      fieldInputInput: {
        selector: 'input'
      },
      
      aside: {
        click : {
          toggleClasses: ["hidden"]
        }
      },
      // default will be true so we need to overwrite it.
      bindInputWritingEnabled : true
    }, 
    // events to apply to the elements found inside the field input element with the specified selector.
    events: {},
    
    hierarchy: {
      'CompanyCodeInsertQtyInput': {
        label: "Company Code",
        sourceTableId: deftaPartsTableId,
        fieldName: "CompanyCode",
        dependsOn: []
      },
      'CustomerPlantCodeInsertQtyInput': {
        label: "Customer Plant Code",
        sourceTableId: deftaPartsTableId,
        fieldName: "CustomerPlantCode",
        dependsOn: [
          { inputFieldId: "CompanyCodeInsertQtyInput", fieldName: "CompanyCode" }
        ]
      }, 
      'ProductCodeInsertQtyInput': {
        label: "Product Code",
        sourceTableId: deftaPartsTableId,
        fieldName: "ProductCode",
        dependsOn: [
          { inputFieldId: "CompanyCodeInsertQtyInput", fieldName: "CompanyCode" },
          { inputFieldId: "CustomerPlantCodeInsertQtyInput", fieldName: "CustomerPlantCode" }
        ]
      }
    
    }, 
    // events to apply to the elements found inside the field input element.
    eventsHierarchy: {}

  };

  return cfg;
})();


// load the tables that i need:
try{
  const groupId = createOperationGroupId();
  
  // load the deftaParts table from the database with 
  await utils.unwrap(manualDatabaseLoadFromTableName('DeftaParts', deftaPartsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
  // load the qtyChangesType table from the database with
  await utils.unwrap(manualDatabaseLoadFromTableName('QtyChangesType', qtyChangesTypeTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the tables: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(renderInsertQuantityChangePopup(
    popUpContainerId,
    deftaPartsTableId,
    qtyChangesTypeTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    syncElements,
    cssClasses,
    options,
    fieldInputPopUpQtyCfg
  ));
}catch(err){
  console.error(`Failed rendering the insert quantity change popup: ${err?.message ?? 'Unknown error'}`);
}


// bind the addBudgetQtyChangeButton to show the insert quantity change popUp.
try{
  utils.unwrapSync(bindShowPopupOnClick(addBudgetQtyChangeButtonId, popUpContainerId, tablesStates, 'hidden', options));
}catch(err){
  console.error(`Failed binding the add budget quantity change button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRemoveBudgetQtyChangeButton(removeBudgetQtyChangeButtonId, budgetQtyChangesTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.error(`Failed binding the remove budget quantity change button: ${err?.message ?? 'Unknown error'}`);
}


try{
  utils.unwrapSync(bindCommitAllPendingOps(uploadChangesToDatabaseButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersId, budgetQtyChangesTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindRefreshAction(refreshButtonId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options, [budgetQtyChangesTableId]));
  }catch(err){
  console.error(`Error binding refresh button: ${err?.message ?? 'Unknown error'}`);
}

const keys = Object.keys(tablesStates);
console.log(`Tables states keys: ${keys}`);
