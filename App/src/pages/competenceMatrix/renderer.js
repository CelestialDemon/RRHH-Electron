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

import { registry } from "./grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindShowPopupOnClick, bindThemeElement } from '../../functions/binders/icon_binders.js';
import { bindClosePopupOnClick } from "./popUp/binders.js";
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 

import { bindRefreshAction, bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";
import { onClickRenderHeader } from "./popUp/hooks.js";
import { renderCompetenceMatrixToContainer } from "./helpers/helpers.js";
import {
  onClickDepartmentNameFieldInputSelectorsSubMenu,
  onClickPlantCodeFieldInputSelectorsSubMenu,
  renderDepartmentNameSelector,
  renderPlantCodeSelector
} from "./callbacks/callbacks.js";

// get the queryWrappers for the supervised positions and employees with skills and scores.
import {
  getSupervisedPositionsWithSkillsAndRequiredScoreQueryParams,
  getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams,
  getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams,
  getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams
} from "../../queries/SELECT/queryWrappers.js";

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

// define the competence matrix grid id
const competenceMatrixGridName = 'competenceMatrix';

// define the constants that are going to be in the design
const dtSupervisedPositionRequirementSkillsTableId = 'dtSupervisedPositionRequirementSkills';
const dtSupervisedPositionEmployeesSkillCurrentScoresTableId = 'dtSupervisedPositionEmployeesSkillCurrentScores'
const dtSupervisedPositionEmployeesAllScoresTableId = 'dtSupervisedPositionEmployeesAllScores';
const dtSupervisedPositionEmployeesFlexibilityCheckTableId = 'dtSupervisedPositionEmployeesFlexibilityCheck';
const competenceMatrixId = 'competenceMatrix';
const plantCodeSelectorContainerId = 'plantCodeSelectorContainer';
const departmentNameSelectorContainerId = 'departmentNameSelectorContainer';
const plantCodeSelectorId = 'plantCodeSelector';
const departmentNameSelectorId = 'departmentNameSelector';
const plantCodeSelectorInputId = 'plantCodeSelectorInput';
const departmentNameSelectorInputId = 'departmentNameSelectorInput';
const plantCodeSelectorDropdownId = 'plantCodeSelectorDropdown';
const departmentNameSelectorDropdownId = 'departmentNameSelectorDropdown';

// define the constants for the popup elements
const infoButtonId = 'info';
const popupCloseButtonId = 'infoPopupCloseButton';
const popUpContainerId = 'infoPopup'

// define the contants for the buttons in the top toolbar
const uploadChangesToDatabaseButtonId = 'databaseUploadButton';

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    [dtSupervisedPositionRequirementSkillsTableId]: {
      tableId: dtSupervisedPositionRequirementSkillsTableId,
      containerId: "no-render",
      render: false 
    }, 
    [dtSupervisedPositionEmployeesSkillCurrentScoresTableId]: {
      tableId: dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
      containerId: "no-render",
      render: false
    },
    [dtSupervisedPositionEmployeesAllScoresTableId]: {
      tableId: dtSupervisedPositionEmployeesAllScoresTableId,
      containerId: "no-render",
      render: false
    },
    [dtSupervisedPositionEmployeesFlexibilityCheckTableId]: {
      tableId: dtSupervisedPositionEmployeesFlexibilityCheckTableId,
      containerId: "no-render",
      render: false
    },
    [competenceMatrixId]: {
      tableId: competenceMatrixId,
      containerId: `${competenceMatrixId}Container`,
      render: false
    }
  },

  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {}
};


// table behaviors 
// for the mainTable
// let behaviorsMainTable = {
//   enabled: true,
//   profiles: gridBehaviorProfiles,
//   bindings: [
//     { role: "sourceTable", 
//       ctx: { 
//         tableId: budgetQtyChangesTableId,
//         sourceTableId: budgetQtyChangesTableId,
//         sourceBaseTableId: budgetQtyChangesTableId,
//         budgetScenariosTableId: budgetScenariosTableId,
//         filterInstructions,
//         tablesStates,
//         tableData,
//         blockedCols : [],
//         enforcedTypes: { Value: ["numeric"] },
//         tableClasses: {}
//       }
//     }
//   ]
// }; 


// we also generate the options 
const options = {
  showLoadDialogs : false,
  showChangeDialogs: true,

  header: { enabled: false},
  columnSelector: {enabled: false}, 
  search: {enabled: false}
};


/**
 * Crear de las opciones algo asi.
 */
// const options = {
//   tableId: optionsMainTable,
//   budgetScenariosTableId: optionsBudgetScenariosTable
// }


// all behaviors in one object
let behaviors = {
  // [budgetQtyChangesTableId]: behaviorsMainTable
};

/**
 * Configuration object for the popup behavior and rendering.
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
    events: {}
  };


// Both selector configs keep a reference to this object. It is populated once
// the source tables have loaded, before the dropdown callbacks can run.
const selectorContext = {};

const makeSelectorCfg = (fieldInputId, inputId, dropdownId, key, callback) => ({
  render: {
    fieldInput: {id: fieldInputId, classes: ["field-input"]},
    fieldInputControl: {classes: ["field-input__control"]},
    fieldInputInput: {id: inputId, classes: ["field-input__input"]},
    fieldInputLabel: {classes: ["field-input__label"]},
    fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
    fieldInputDropdown: {
      id: dropdownId,
      classes: [
        "dropdown",
        "dropdown--selector",
        "dropdown--field",
        "dropdown--field--toolbar",
        "hidden"
      ]
    },
    fieldInputDropdownButton: {classes: ["cell-option"]},
    fieldInputDropdownSelectBox: {classes: ["selectbox"]}
  },
  dynamics: {
    fieldInputDropdown: {
      click: {toggleClasses: ["hidden"]},
      selector: "div.dropdown--field--toolbar"
    },
    fieldInputIcon: {
      click: {toggleClasses: ["icon--rotated"]},
      selector: "svg.icon"
    },
    fieldInput: {selector: "div.field-input"},
    fieldInputInput: {selector: "input.field-input__input"},
    bindInputWritingEnabled: false,
    hiddenClass: "hidden"
  },
  events: {
    click: [{
      key,
      callback,
      args: [selectorContext],
      argsSpec: [{name: "selectorContext", type: "object"}],
      selector: "div.selectbox"
    }]
  }
});

const plantCodeSelectorCfg = makeSelectorCfg(
  plantCodeSelectorId,
  plantCodeSelectorInputId,
  plantCodeSelectorDropdownId,
  "plantCodeSelectorClick",
  onClickPlantCodeFieldInputSelectorsSubMenu
);

const departmentNameSelectorCfg = makeSelectorCfg(
  departmentNameSelectorId,
  departmentNameSelectorInputId,
  departmentNameSelectorDropdownId,
  "departmentNameSelectorClick",
  onClickDepartmentNameFieldInputSelectorsSubMenu
);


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
  // {
  //   inputId: "BudgetQtyChangesSearchFilter",     // id of the element 'inputId'
  //   tableId: "BudgetQtyChanges",                 // id of the table to which the filter is applied
  //   field: "_search"                      // id where they are generating the filter on.
  // }, 
  // {
  //   dropdownMenuId: "colPickerBudgetQtyChanges",
  //   tableId: "BudgetQtyChanges"
  // }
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

let employeeId;

try{
  // employeeId = await unwrap(window.api.getEmployeeId());
  employeeId = '1/0087'     // BYPASSED for now.
}catch(err){
  console.error(`Failed retrieving employeeId: ${err?.message ?? 'Unknown error'}`);
};

try{
  let i = 0;
  console.log(`Employee id: ${employeeId}`);
  // fill the groupId
  const groupId = createOperationGroupId();
  // load the budget table
  const supervisedPositionsWithSkillsAndRequiredScoreQueryParams = utils.unwrapSync(
    getSupervisedPositionsWithSkillsAndRequiredScoreQueryParams(employeeId)
  );
  console.log(`Loading supervised positions with skills and required score for employeeId: ${employeeId}...`); 
  console.log(`Query params: ${JSON.stringify(supervisedPositionsWithSkillsAndRequiredScoreQueryParams)}`); 
  await utils.unwrap(dataLoadCallbacks.manualDatabaseLoadFromQuery(
    supervisedPositionsWithSkillsAndRequiredScoreQueryParams, 
    dtSupervisedPositionRequirementSkillsTableId,
    tablesStates,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    groupId,
    cssClasses,
    options
  ));
  console.log("Loaded...");
  // load the flexibility check table (has a real lot of stuff)
  const supervisedPositionAndEmployeesFlexibilityCheckQueryParams = utils.unwrapSync(
    getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQueryParams(employeeId)
  );
  await utils.unwrap(dataLoadCallbacks.manualDatabaseLoadFromQuery(
    supervisedPositionAndEmployeesFlexibilityCheckQueryParams,
    dtSupervisedPositionEmployeesFlexibilityCheckTableId,
    tablesStates,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    groupId,
    cssClasses,
    options
  ));
  
      
  console.log(`Table loaded successfully ${i}`);
  i++;
  // load the 
  const supervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams = utils.unwrapSync(
    getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams(employeeId)
  );
  await utils.unwrap(dataLoadCallbacks.manualDatabaseLoadFromQuery(
    supervisedPositionAndEmployeesWithSkillsCurrentScoresQueryParams,
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
    tablesStates,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    groupId,
    cssClasses,
    options

  ));

  console.log(`Table loaded successfully ${i}`);
  i++;
  const selectorBindingContext = {
    tablesInformation,
    tableData,
    behaviors,
    registry
  };
  Object.assign(selectorContext, {
    plantCodeFieldInputId: plantCodeSelectorId,
    departmentNameFieldInputId: departmentNameSelectorId,
    departmentNameSelectorContainerId,
    depTableName: dtSupervisedPositionRequirementSkillsTableId,
    empTableName: dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
    flexibilityCheckTableName: dtSupervisedPositionEmployeesFlexibilityCheckTableId,
    competenceMatrixContainerId: `${competenceMatrixId}Container`,
    competenceMatrixGridName,
    tablesStates,
    registry,
    cssClasses,
    options,
    bindingContext: selectorBindingContext,
    cfgDepartmentNameSelector: departmentNameSelectorCfg
  });

  utils.unwrapSync(renderPlantCodeSelector(
    plantCodeSelectorContainerId,
    dtSupervisedPositionRequirementSkillsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses,
    options,
    plantCodeSelectorCfg
  ));
  utils.unwrapSync(renderDepartmentNameSelector(
    departmentNameSelectorContainerId,
    dtSupervisedPositionRequirementSkillsTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    cssClasses,
    options,
    departmentNameSelectorCfg
  ));

  // The matrix is a derived grid: it is generated from the three source tables
  // above and registered independently under competenceMatrixGridName.
  utils.unwrapSync(renderCompetenceMatrixToContainer(
    dtSupervisedPositionRequirementSkillsTableId,
    dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
    dtSupervisedPositionEmployeesFlexibilityCheckTableId,
    `${competenceMatrixId}Container`,
    competenceMatrixGridName,
    tablesStates,
    registry,
    options
  ));

  // Load the complete score history used by the rest of the page.
  const supervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams = utils.unwrapSync(
    getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams(employeeId)
  ); 
  await utils.unwrap(dataLoadCallbacks.manualDatabaseLoadFromQuery(
    supervisedPositionsAndEmployeesWithSkillsAndAllScoresQueryParams,
    dtSupervisedPositionEmployeesAllScoresTableId,
    tablesStates,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    groupId,
    cssClasses,
    options
  ));

}catch(err){
  console.error(`Failed loading the tables: ${err?.message ?? 'Unknown error'}`);
}; 


// bind the addBudgetQtyChangeButton to show the insert quantity change popUp.
try{
  utils.unwrapSync(bindShowPopupOnClick(infoButtonId, popUpContainerId, tablesStates, 'hidden', options));
}catch(err){
  console.error(`Failed binding the add budget quantity change button: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindClosePopupOnClick(popupCloseButtonId, popUpContainerId, popupCfg));
}catch(err){
  console.error(`Failed binding the popup close button: ${err?.message ?? 'Unknown error'}`);
}

// I will probably have to make a specific function for this rn to be honest.
try{
  utils.unwrapSync(bindCommitAllPendingOps(uploadChangesToDatabaseButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}

