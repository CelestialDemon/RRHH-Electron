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
import { setTablesStateMetadata } from "../../functions/tables_states.js";
import { cssClasses } from "./tables_info.js";
import * as commitCallbacks from "../../functions/callbacks/actions/commit_callbacks.js";
import * as dataLoadCallbacks from "../../functions/callbacks/actions/data_load_callbacks.js";

import { registry } from "./grid_registry.js"; 
import { bindHistoryShortcuts } from "../../functions/binders/history_binder.js";
import { bindShowPopupOnClick, bindThemeElement } from '../../functions/binders/icon_binders.js';
import { bindClosePopupOnClick } from "./popUp/binders.js";
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 
import { gridBehaviorProfiles } from "./table_behavior_profiles.js";
import { graphRegistry } from "./graph_registry.js";
import {
  onClickCloseRadarGraphPopup,
  recreateActiveRadarGraphForTheme
} from "./graphs/callbacks.js";

import { bindRefreshAction, bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";

import {
  onClickDownLoadCompetenceMatrix,
  onClickDepartmentNameFieldInputSelectorsSubMenu,
  onClickPlantCodeFieldInputSelectorsSubMenu,
  renderDepartmentNameSelector,
  renderPlantCodeSelector
} from "./callbacks/callbacks.js";

// get the queryWrappers for the supervised positions and employees with skills and scores.
import {
  loadSupervisedPositionsWithSkillsAndRequiredScore,
  loadSupervisedEmployeeSkillMatrixWithoutEmployeeIds, 
  loadSupervisedPositionAndEmployeesWithSkillsCurrentScores,
  loadSupervisedPositionsAndEmployeesWithSkillsAndAllScores
} from "./helpers/loaders.js";

// access to the arquero library.
const aq = window.aq;
const Tabulator = window.Tabulator;
const BYPASSED_EMPLOYEE_ID = '1/0087';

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
}; 


// validation of the username -> this is performed in the main.js
try{
    let hasAccess = await utils.unwrap(
      window.api.validateUserPositionRequirementsMod('employees')
    );
    hasAccess = typeof hasAccess === 'boolean' ? hasAccess : false;
    setTablesStateMetadata(tablesStates, 'hasAccess', hasAccess);
}catch(err){
    setTablesStateMetadata(tablesStates, 'hasAccess', false);
    console.log(err?.message?? 'Unknown error occurred while validating the username.');
};
  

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

// define the constants for the graph popup elements
const graphPopupContainerId = 'graphPopupContainer';
const graphContainerId = 'graphContainer';
const graphSkillMapId = 'graphSkillMap';
const graphPopupTitleId = 'infoGraphPopupTitle';
const graphPopupCloseButtonId = 'infoGraphPopupCloseButton';

// define the contants for the buttons in the top toolbar
const uploadChangesToDatabaseButtonId = 'databaseUploadButton';
const downloadCompetenceMatrixButtonId = 'databaseDownloadButton';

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


const competenceMatrixBehaviors = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "sourceTable",
      ctx: {
        tableId: competenceMatrixGridName,
        gridId: competenceMatrixGridName,
        requirementsTableId: dtSupervisedPositionRequirementSkillsTableId,
        flexibilityTableId: dtSupervisedPositionEmployeesFlexibilityCheckTableId,
        currentScoresTableId: dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
        dtSupervisedPositionRequirementSkillsTableId,
        dtSupervisedPositionEmployeesFlexibilityCheckTableId,
        dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
        dtSupervisedPositionEmployeesAllScoresTableId,
        plantCodeSelectorInputId,
        departmentNameSelectorInputId,
        departmentNameSelectorContainerId,
        graphPopupContainerId,
        graphContainerId,
        graphSkillMapId,
        graphPopupTitleId,
        graphRegistry
      }
    }
  ]
};


// we also generate the options 
const options = {
  showLoadDialogs : false,
  showChangeDialogs: true,

  // Editing remains programmatic because the matrix sets
  // editTriggerEvent: "none". The double-click behavior only calls edit() for
  // the Department Required (PR) summary row.
  skillColumn: {
    editable: true,
    editor: "number",
    editorParams: {min: 0, step: 1}
  },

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
const behaviors = {
  [competenceMatrixId]: competenceMatrixBehaviors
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

  // bindThemeElement changes document.documentElement.dataset.theme first. The
  // second listener then recreates (or invalidates, while hidden) the ECharts
  // instance using the new theme, as on the budget-management page.
  for (const themeIconId of [darkIconId, lightIconId]) {
    await utils.unwrap(utils.applyFunctionalities({
      id: themeIconId,
      events: {
        click: {
          key: "recreateCompetenceRadarGraph",
          callback: recreateActiveRadarGraphForTheme,
          args: [graphRegistry],
          argsSpec: [
            {
              name: "graphRegistry",
              type: "object",
              requiredKeys: ["getGraph", "setGraph", "destroyGraph", "destroyAllGraphs"]
            }
          ]
        }
      }
    }));
  }

  console.log("Theme icons are binded");

}catch(err){
  console.log(`Error binding the theme icons: ${err?.message ?? 'Unknown error'}`);
}; 



// what is the main target path.
const targetHTMLPath = "../menuCompetenceMatrix/index.html";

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
  employeeId = BYPASSED_EMPLOYEE_ID;     // BYPASSED for now.
  setTablesStateMetadata(
    tablesStates,
    'hasAccess',
    tablesStates.hasAccess === true || employeeId === BYPASSED_EMPLOYEE_ID
  );
}catch(err){
  console.error(`Failed retrieving employeeId: ${err?.message ?? 'Unknown error'}`);
};


// Load the tables for the renderer
try{
  // fill the groupId
  const groupId = createOperationGroupId();
  console.log(`Generated groupId: ${groupId}`);

  // load the supervised positions 
  await utils.unwrap(loadSupervisedPositionsWithSkillsAndRequiredScore(
    employeeId, 
    dtSupervisedPositionRequirementSkillsTableId,
    tablesStates, 
    tablesInformation, 
    tableData, 
    registry, 
    behaviors,
    cssClasses, 
    groupId,
    options
  ));

  // The selectors only depend on the requirements table, so render them
  // before starting the heavier matrix queries.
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

  // load the rest of the tables in paralell for heavy exec
  await Promise.all(
    [  
      utils.unwrap(loadSupervisedEmployeeSkillMatrixWithoutEmployeeIds(
        employeeId, 
        dtSupervisedPositionEmployeesFlexibilityCheckTableId,
        tablesStates, 
        tablesInformation, 
        tableData, 
        registry, 
        behaviors,
        cssClasses, 
        groupId,
        options
      )),
      utils.unwrap(loadSupervisedPositionAndEmployeesWithSkillsCurrentScores(
        employeeId, 
        dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
        tablesStates, 
        tablesInformation, 
        tableData, 
        registry, 
        behaviors,
        cssClasses, 
        groupId,
        options
      )),
      utils.unwrap(loadSupervisedPositionsAndEmployeesWithSkillsAndAllScores(
        employeeId, 
        dtSupervisedPositionEmployeesAllScoresTableId,
        tablesStates, 
        tablesInformation, 
        tableData, 
        registry, 
        behaviors,
        cssClasses, 
        groupId,
        options
      ))
    ]
  );
  
  // The matrix is a derived grid: it is generated from the three source tables
  // above and registered independently under competenceMatrixGridName.
  // utils.unwrapSync(renderCompetenceMatrixToContainer(
  //   dtSupervisedPositionRequirementSkillsTableId,
  //   dtSupervisedPositionEmployeesSkillCurrentScoresTableId,
  //   dtSupervisedPositionEmployeesFlexibilityCheckTableId,
  //   `${competenceMatrixId}Container`,
  //   competenceMatrixGridName,
  //   tablesStates,
  //   registry,
  //   options
  // ));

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

try{
  await utils.unwrap(utils.applyFunctionalities({
    id: graphPopupCloseButtonId,
    events: {
      click: {
        key: "closeCompetenceRadarGraphPopup",
        callback: onClickCloseRadarGraphPopup,
        args: [graphPopupContainerId, tablesStates, 'hidden'],
        argsSpec: [
          {name: "graphPopupContainerId", type: "string", nonEmpty: true},
          {name: "tablesStates", type: "object", requiredKeys: ["op", "getOpCounter"]},
          {name: "hiddenClass", type: "string", nonEmpty: true}
        ]
      }
    }
  }));
}catch(err){
  console.error(`Failed binding the radar graph popup close button: ${err?.message ?? 'Unknown error'}`);
}

// I will probably have to make a specific function for this rn to be honest.
try{
  utils.unwrapSync(bindCommitAllPendingOps(uploadChangesToDatabaseButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}

try{
  await utils.unwrap(utils.applyFunctionalities({
    id: downloadCompetenceMatrixButtonId,
    events: {
      click: {
        key: "downloadCompetenceMatrix",
        callback: onClickDownLoadCompetenceMatrix,
        args: [competenceMatrixGridName, registry],
        argsSpec: [
          {name: "competenceMatrixGridId", type: "string", nonEmpty: true},
          {name: "registry", type: "object", requiredKeys: ["getGrid"]}
        ]
      }
    }
  }));
}catch(err){
  console.error(`Error binding competence matrix download button: ${err?.message ?? 'Unknown error'}`);
}

