// renderer.js
// Import the modules with the pipeline functions we are going to use.
// Any external node library (not local file) should be imported from the .html 
// and loaded on the scripts that we import in here as window._libname_, 
// for example with arquero. 

// set the utils.js
import * as utils from '../../functions/utils.js';
import { 
  createOperationGroupId, 
  manualDatabaseLoadFromTableName,
  manualDatabaseLoadFromQuery 
} from "../../functions/callbacks/actions/data_load_callbacks.js";

// import the table constants from the script. 
import { tablesStates } from "./tables_states.js";
import { cssClasses } from "./tables_info.js";
import * as commitCallbacks from "../../functions/callbacks/actions/commit_callbacks.js";
import * as dataLoadCallbacks from "../../functions/callbacks/actions/data_load_callbacks.js";
import * as menuCallbacks from "../../functions/callbacks/ui/menus.js";
import { gridBehaviorProfiles, filterInstructions } from './table_behavior_profiles.js';
import { onResetButtonClick } from '../../functions/callbacks/actions/history_callbacks.js';
import { registry } from "../budgetManagement/grid_registry.js"; 
import { graphRegistry } from "../budgetManagement/graph_registry.js";
import { bindHistoryShortcuts, bindRefreshAction, bindCommitAllPendingOps } from "../../functions/binders/history_binder.js";
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from "../theme.js"; 
import { bindRemoveFiltersForTableId } from "../../functions/callbacks/actions/filters_callbacks.js";
import { renderAddQuantityPricePopup, renderCopyBudgetScenarioPopup } from "../../functions/callbacks/actions/render_popup_callbacks.js";
import { bindShowPopupOnClick} from "../../functions/binders/icon_binders.js";

import { priceChangeColorMapping, qtyChangeColorMapping, qtySourceColorMapping } from '../../../config_files/colorMappings.js';

import { renderBudgetScenarioSelector, onClickBudgetManagementFieldInputSelector, loadAllTables, bindBudgetScenarioDeleteButton, onClickValidateRowSelectionAndRenderHeader, onClickCopyScenarioRenderPopupHeaderAndOriginalBudgetScenarioName } from "./callbacks/callbacks.js";
import { renderSelectedBudgetSummary } from "./callbacks/ui_callbacks.js";

import { loadEDIImportationDatesQueryParams, getLoadImportationDatesQueryParams} from "../../../src/queries/loadTables/queryWrapper.js";
import { isValidQueryParams } from '../../functions/utilities/type_utilities.js';

import { bindMutuallyExclusiveAddRemoveClassContainersOnClick } from "../../functions/binders/icon_binders.js"; 
import { bindRecreationOfGraphs, bindRedrawTablesOnClick } from "./binders/binders.js";

import {
  orderDtBudgetPriceChangesByPartFromDateAndIdDefta,
  orderDtBudgetQtyChangesByFromDateAndIdDeftaParts,
  orderDtBudgetPriceByIdDeftaPartsAndDate,
  orderDtBudgetQtyByIdDeftaPartsAndDate
} from "./callbacks/hooks.js";
import { recreateGraphsForBudgetManagementPage } from "./graphs/hooks.js";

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

// declare the variables of the base tables
const dtBudgetManagementTableId = 'dtBudgetManagement'                // table that will be on the top
const dtBudgetPartsTableId ='dtBudgetParts';                          // table that contains the parts information of the budget
const dtBudgetPriceTableId = 'dtBudgetPrice';                         // table that contains the price information of the budget 
const dtBudgetPriceChangesTableId = 'dtBudgetPriceChanges';           // table that contains the price changes information of the budget
const dtBudgetQtyTableId = 'dtBudgetQty';                             // table that contains the quantity information of the budget
const dtBudgetQtyChangesTableId = 'dtBudgetQtyChanges';               // table that contains the quantity changes information of the budget
const dtBudgetPriceChangesAppTableId = 'dtBudgetPriceChangesApp';     // table that contains the price changes applied (that they have a price)
const dtBudgetQtyChangesAppTableId = 'dtBudgetQtyChangesApp';         // table that contains the quantity changes applied (that they have a price)
const budgetPriceChangesTypesTableId = 'budgetPriceChangesTypes';     // table that contains all the valid budget price changes available
const budgetQtyChangesTypesTableId = 'budgetQtyChangesTypes';         // table that contains all the valid budget quantity changes available
const importationDatesTableId = 'importationDatesTable';                         // table with the different dates of the volume importation dates.
const dateAnalysisTableId = 'dateAnalysisTable';                         // table with the dates of the EDI dateAnalysis.
const budgetScenariosTableId = 'budgetScenarios';                   // table that contains all the budget scenarios,

const dtBudgetAmountGraphId = 'dtBudgetAmountGraph'; // graph that will show the amount information (price * quantity) of the budget

// name of the table in the database of the BudgetScenarios table.
const budgetScenariosDatabaseName = "BudgetScenarios";

// declare the variables of the view tables (these four tables have a view).
const dtBudgetQtyViewTableId = 'dtBudgetQtyView';
const dtBudgetPriceViewTableId = 'dtBudgetPriceView';
const dtBudgetPriceChangesAppViewTableId = 'dtBudgetPriceChangesAppView';
const dtBudgetQtyChangesAppViewTableId = 'dtBudgetQtyChangesAppView';

// declare the id that the input field for the selector loading will have
const budgetScenarioSelectorId = 'idBudgetSelector';

// declare the id of the container where the fieldInput has to be rendered.
const budgetScenarioSelectorContainerId = "budgetScenarioSelectorContainer";

// declare the popup container id for the add quantity popup. 
const budgetAddQuantityPopupContainerId = "budgetAddQuantityPopupContainer";
const budgetAddQuantityPriceIconId = "addQtyBudgetManagement";
const copyBudgetScenarioPopupContainerId = "copyScenarioPopupContainer"; 
const copyBudgetScenarioButtonId = "copyBudgetScenario";

// id of the icons in the toolbar 
const refreshButtonId = "refreshButton";
const deleteBudgetScenarioButtonId = "deleteBudgetScenario";
const uploadChangesToDatabaseButtonId = "databaseUploadButton";
const removeFiltersButtonId = "removeFiltersdtBudgetManagement";
const showGraphButtonId = "showGraphBudgetManagement";
const showAnalysisButtonId = "showAnalysisBudgetManagement";

// declare the ids of the containers 
const downTableContainerId = "downTableContainer"; 
const downGraphContainerId = "downGraphContainer"; 

const containerDtBudgetManagement = `container${dtBudgetManagementTableId}`;
const containerDtBudgetManagementBarGraph = `container${dtBudgetManagementTableId}BarGraph`;

const containerBudgetQtyGraph = `containerQuantityGraph`;   // container that will have the graph with the quantity information.
const containerBudgetPriceGraph = `containerPriceViewGraph`; // container that will have the graph with the price information.
const containerBudgetAmountGraph = `containerAmountGraph`;  // container that will have the graph with the amount information (price * quantity).
const containerBudgetManagementGraph = `containerdtBudgetManagementBarGraph`;  // container that will have the graph with the general information of the budget management (this is the graph that appears when clicking on the 'show graph' button in the toolbar).

const budgetManagementGraphRecreationCfg = {
  dtBudgetQtyViewTableId,
  dtBudgetQtyViewContainerId: containerBudgetQtyGraph,
  dtBudgetPriceViewTableId,
  dtBudgetPriceContainerId: containerBudgetPriceGraph,
  dtBudgetManagementTableId,
  dtBudgetManagementContainerId: containerBudgetManagementGraph,
  dtBudgetAmountGraphId,
  dtBudgetAmountContainerId: containerBudgetAmountGraph,
  graphRegistry,
  registry
};

// tableData element to declare possible variations.
export const tableData = {
  // base tables (tables that appear in the tablesStates variable).
  bases: {
    dtBudgetParts: {
      tableId: dtBudgetPartsTableId,
      containerId: "no-render", 
      render: false
    },

    budgetScenarios: {
      tableId: budgetScenariosTableId,
      containerId: "no-render",
      render: false
    },
    dtBudgetManagement: {
      tableId: dtBudgetManagementTableId,
      containerId: `container${dtBudgetManagementTableId}`,
      render: true
    }, 
    // quiza tenga que pensar en crear views para que solo se vea si existe un filtro sobre la tabla o algo asi. (esta seria la idea).
    dtBudgetQty: {
      tableId: dtBudgetQtyTableId,
      containerId: "no-render",
      render: false
    },

    dtBudgetQtyChangesApp: {
      tableId: dtBudgetQtyChangesAppTableId, 
      containerId: 'no-render',
      render: false
    },

    dtBudgetPrice: {
      tableId: dtBudgetPriceTableId,
      containerId: "no-render",
      render: false
    }, 

    dtBudgetPriceChangesApp: {
      tableId: dtBudgetPriceChangesAppTableId,
      containerId: "no-render",
      render: false
    },

    budgetPriceChangesTypes: {
      tableId: budgetPriceChangesTypesTableId,
      containerId: "no-render",
      render: false
    }, 
    dtBudgetScenarios: {
      tableId: budgetScenariosTableId,
      containerId: "no-render",
      render: false,
    },
    budgetQtyChangesTypes: {
      tableId: budgetQtyChangesTypesTableId, 
      containerId: "no-render",
      render: false,
    },
    [importationDatesTableId]: {
      tableId: importationDatesTableId,
      containerId: "no-render",
      render: false
    },
    [dateAnalysisTableId]: {
      tableId: dateAnalysisTableId,
      containerId: "no-render",
      render: false
    }
  },
  // tables that derive from the base ones and are shown and used in the DOM but 
  // don't have a place in tablesStates.
  views: {
      dtBudgetQtyView: {
        tableId: dtBudgetQtyViewTableId,
        sourceTableId: dtBudgetQtyTableId,
        containerId: `container${dtBudgetQtyViewTableId}`,
        render: true,
        colsToShow: ["Date", "Qty"],
        link: {
          type: "onlyShowOnFiltering"
        }
      },
      dtBudgetPriceView: {
        tableId: dtBudgetPriceViewTableId,
        sourceTableId: dtBudgetPriceTableId,
        containerId: `container${dtBudgetPriceViewTableId}`,
        render: true,
        colsToShow: ["Date", "Price"],
        link: {
          type: "onlyShowOnFiltering"
        }
      },
      dtBudgetPriceChangesAppView: {
        tableId: dtBudgetPriceChangesAppViewTableId,
        sourceTableId: dtBudgetPriceChangesAppTableId,
        containerId: `container${dtBudgetPriceChangesAppViewTableId}`,
        render: true,
        colsToShow : ["Date", "Amount", "Type"],
        link: {
          type: "onlyShowOnFiltering"
        }
      },
      dtBudgetQtyChangesAppView: {
        tableId: dtBudgetQtyChangesAppViewTableId,
        sourceTableId: dtBudgetQtyChangesAppTableId,
        containerId: `container${dtBudgetQtyChangesAppViewTableId}`,
        render: true,
        colsToShow : ["Date", "Value", "Type"],
        link: {
          type: "onlyShowOnFiltering"
        }
      }
  }
};


/**
 * Shared summary panel configuration for the budget-management table.
 *
 * This object is passed to the hook adapter instead of duplicated in every hook
 * registration, so the loader render and lifecycle hook render target the same
 * summary DOM nodes.
 */
const summaryTotalsDtBudgetManagement = {
  containerId: "summaryTotalsdtBudgetManagement",
  bodyId: "summaryTotalsBodydtBudgetManagement",
  headerText: "Totals"
};

/**
 * Hook adapter for budget-management summary totals.
 *
 * Lifecycle hooks receive a generic runtime payload. The existing summary
 * callback expects Tabulator-like event args plus a behavior context, so this
 * adapter bridges both shapes without duplicating the summary logic.
 *
 * @param {Object} payload runtime data produced by runTableHooks.
 * @param {Array} [payload.eventArgs] original Tabulator event args, when the hook was triggered by a row/cell callback.
 * @param {String} [payload.tableId] table id that owns the running hook.
 * @param {String} [payload.sourceTableId] source table id from the original callback.
 * @param {Object} [payload.tablesStates] current page table state.
 * @param {Object} [payload.tableData] tableData base/view configuration.
 * @param {Object} [payload.registry] page grid registry.
 * @param {Object} cfg stable hook configuration from options.
 * @param {Object} [cfg.summaryTotals] renderSummary configuration.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 * 
 */
function renderBudgetManagementSummaryHook(payload, cfg = {}) {
  // Normalize both inputs so hooks can be called defensively from different
  // table lifecycle points.
  const runtimeCtx = payload && typeof payload === "object" ? payload : {};
  const hookCfg = cfg && typeof cfg === "object" ? cfg : {};
  // Search-filter hooks do not have a row-click event payload; the summary
  // callback can handle an empty eventArgs array and will use registry fallback.
  const eventArgs = Array.isArray(runtimeCtx.eventArgs) ? runtimeCtx.eventArgs : [];

  return renderSelectedBudgetSummary(eventArgs, {
    // Runtime context wins for live table state; hook config can still override
    // static rendering settings like summaryTotals.
    ...runtimeCtx,
    ...hookCfg,
    // sourceTableId is the important table key for filtering selected rows.
    // Fall back to payload.tableId so non-row lifecycle hooks work too.
    sourceTableId: hookCfg.sourceTableId ?? runtimeCtx.sourceTableId ?? runtimeCtx.tableId,
    tablesStates: hookCfg.tablesStates ?? runtimeCtx.tablesStates,
    tableData: hookCfg.tableData ?? runtimeCtx.tableData,
    registry: hookCfg.registry ?? runtimeCtx.registry,
  });
};


const optionsDtBudgetManagement = {
  header: { enabled: false},    // header is not enabled, but column selector and filter, are.
  columnSelector: {enabled: true},
  search: {enabled: true}, 

  editable: false,              // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",
  // Table lifecycle hooks keep secondary UI updates outside the core search and
  // selection callbacks. For this table, both search changes and row-style
  // changes should refresh the summary panel.
  hooks: [
    {
      when: ["afterSearchFilter", "afterStyleApplication"],
      callback: renderBudgetManagementSummaryHook,
      args: [
        {
          // Stable DOM/render config passed after the runtime payload.
          summaryTotals: summaryTotalsDtBudgetManagement
        }
      ]
    },
    {
      when: ["afterTableLoading", "afterSearchFilter"],
      callback: recreateGraphsForBudgetManagementPage,
      args: [
        dtBudgetQtyViewTableId,
        dtBudgetPriceViewTableId,
        containerBudgetPriceGraph,
        dtBudgetManagementTableId,
        dtBudgetAmountGraphId,
        graphRegistry,
        registry
      ]
    }
  ]
};

/**
 * Options parameter for dtBudgetQty table
 */
const optionsDtBudgetQty = {
  header: { enabled: false},
  columnSelector: {enabled: false}, 
  search: {enabled: false},

  editable: false,              // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  columns: {
    "Type": {                // columna que sacamos con un JOIN de la QtySourceType table.
      // editable: true, 
      // editor: "input", 
      colorMap: qtySourceColorMapping, 
      propagatesColorTo: ["Date", "Qty"]
    },
    "Qty": {
      editable: true,
      editor: "input"
    }
  },
   hooks: [
    {
      when: ["afterTableLoading"],
      callback: orderDtBudgetQtyByIdDeftaPartsAndDate,          // args are passed by the hook adapter, so we don't need to specify them here (dynamically passed from the caller).
    }
  ]
}; 

/**
 * Options parameter for the dtBudgetPriceChangesApp table
 */
const optionsBudgetPriceChangesApp = {
  header: { enabled: false},
  columnSelector: {enabled: false}, 
  search: {enabled: false},

  editable: false,              // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",
  
  columns: {
    "Type": {
      colorMap: priceChangeColorMapping,
    }
  },

  hooks: [
    {
      when: ["afterTableLoading"],
      callback: orderDtBudgetPriceChangesByPartFromDateAndIdDefta,          // args are passed by the hook adapter, so we don't need to specify them here (dynamically passed from the caller).
    }
  ]
};

/**
 * Options parameter for dtBudgetPrice table
 */
const optionsBudgetPrice = {
  header: { enabled: false},
  columnSelector: {enabled: false}, 
  search: {enabled: false},

  editable: false,              // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  hooks: [
    {
      when: ["afterTableLoading"],
      callback: orderDtBudgetPriceByIdDeftaPartsAndDate,          // args are passed by the hook adapter, so we don't need to specify them here (dynamically passed from the caller).
    }
  ]

};


/**
 * Options parameter for dtBudgetQtyChangesApp table
 */
const optionsBudgetQtyChangesApp = {
  header: { enabled: false},
  columnSelector: {enabled: false},
  search: {enabled: false},

  editable: false,              // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  columns: {
    "Type": {
      colorMap: qtyChangeColorMapping
    }
  },

  hooks: [
    {
      when: ["afterTableLoading"],
      callback: orderDtBudgetQtyChangesByFromDateAndIdDeftaParts,          // args are passed by the hook adapter, so we don't need to specify them here (dynamically passed from the caller).
    }
  ]

}; 

/**
 * 
 */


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
const optionsAddQuantityPriceIcon = {
  hooks: [
    {
      when: ["beforePopupOpen"],
      callback: onClickValidateRowSelectionAndRenderHeader,
      args: [
        budgetAddQuantityPopupContainerId,
        budgetScenariosTableId, 
        {[dtBudgetManagementTableId]: ["IdDeftaParts", "CompanyCode","ProductCode", "ProductName"]},
        tablesStates,
        registry, 
        popupCfg,
        false
       ]
    }
  ]
};

// options with the hooks for the copy budget scenario button in the toolbar.
const optionsCopyBudgetScenarioButton = {
hooks: [
    {
      when: ["beforePopupOpen"],
      callback: onClickCopyScenarioRenderPopupHeaderAndOriginalBudgetScenarioName,
      args: [
        copyBudgetScenarioPopupContainerId,
        budgetScenariosTableId, 
        {[budgetScenariosTableId]: ["IdBudget", "Name", "CreationDate"]},
        tablesStates,
        registry, 
        popupCfg,
        true
       ]
    }
  ]
}; 


/**
 * Options parameter with the options for all tables.
 * 
 */
const options = {
  header: { enabled: false},
  columnSelector: {enabled: false},
  search: {enabled: false},

  editable: false,              // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  showLoadDialogs : false,
  showChangeDialogs: true,
  'dtBudgetManagement': optionsDtBudgetManagement,               // table that will be on the top
  [dtBudgetPriceTableId]: optionsBudgetPrice,
  [dtBudgetPriceChangesAppTableId]: optionsBudgetPriceChangesApp,
  [dtBudgetQtyChangesAppTableId]: optionsBudgetQtyChangesApp,
  [dtBudgetQtyTableId]: optionsDtBudgetQty,
  'dtBudgetPriceView': optionsBudgetPrice, 
  'dtBudgetPriceChangesAppView': optionsBudgetPriceChangesApp, 
  'dtBudgetQtyChangesAppView': optionsBudgetQtyChangesApp, 
  'dtBudgetQtyView': optionsDtBudgetQty,
  [budgetAddQuantityPriceIconId]: optionsAddQuantityPriceIcon, 
  [copyBudgetScenarioButtonId]: optionsCopyBudgetScenarioButton,
  [dateAnalysisTableId]: {},
  [importationDatesTableId]: {}
};


// table behaviors 
// for the mainTable
let behaviorsDtBudgetManagementTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    { role: "dtBudgetManagement", 
      ctx: { 
        tableId: dtBudgetManagementTableId,
        sourceTableId: dtBudgetManagementTableId,
        sourceBaseTableId: dtBudgetManagementTableId,
        filterInstructions,
        tablesStates,
        tableData,
        registry,
        options: null,
        blockedCols : [],
        tableClasses: {}
      }
    }
  ]
}; 

let behaviorsDtBudgetQtyTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "dtBudgetQty", 
      ctx: {
        tableId: dtBudgetQtyViewTableId,              // this is the table that is rendered, but the source of truth for the data and the behaviors is the dtBudgetQty table.
        sourceTableId: dtBudgetQtyViewTableId, 
        sourceBaseTableId: dtBudgetQtyTableId,              // dtBudgetQty table has the 'Date' column that contains the qty per month.  
        dtBudgetPartsTableId,
        dtBudgetPriceTableId,
        dtBudgetPriceChangesAppTableId,
        dtBudgetQtyChangesAppTableId,
        dtBudgetQtyTableId,
        priceChangesTypesTableId: budgetPriceChangesTypesTableId,
        dtBudgetManagementTableId,       // dtBudgetManagement table is the budget table that is show on the top part.
        tablesStates,
        registry,
        tablesInformation,
        behaviors: null,
        cssClasses: {},
        syncElementInstructions: [],
        tableData,
        blockedCols: ["Date"],                // (Optional parameter): list with the columns that should not trigger the edit.        
        enforcedTypes: {"Qty": ["numeric", "string"]},              // (Optional parameter): object with the types that should be forced for the edit. Per column.
        options
      }
    }
  ]
}; 

let behaviorsDtBudgetPriceTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "dummyTable",
      ctx: {
        tableId: dtBudgetPriceViewTableId,
        sourceTableId: dtBudgetPriceViewTableId,
        tablesStates
      }
    }
  ]
};

let behaviorsDtBudgetPriceChangesAppTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "dummyTable",
      ctx: {
        tableId: dtBudgetPriceChangesAppViewTableId,
        sourceTableId: dtBudgetPriceChangesAppViewTableId,
        tablesStates
      }
    }
  ]
};

let behaviorsDtBudgetQtyChangesAppTable = {
  enabled: true,
  profiles: gridBehaviorProfiles,
  bindings: [
    {
      role: "dummyTable",
      ctx: {
        tableId: dtBudgetQtyChangesAppViewTableId,
        sourceTableId: dtBudgetQtyChangesAppViewTableId,
        tablesStates
      }
    }
  ]
};


// all behaviors in one object (of all the tables that are going to be rendered).
let behaviors = {
  "dtBudgetManagement" : behaviorsDtBudgetManagementTable,
  "dtBudgetQtyView" : behaviorsDtBudgetQtyTable,
  "dtBudgetPriceView" : behaviorsDtBudgetPriceTable,
  "dtBudgetPriceChangesAppView" : behaviorsDtBudgetPriceChangesAppTable,
  "dtBudgetQtyChangesAppView" : behaviorsDtBudgetQtyChangesAppTable
};

// Bind options after declaration to avoid temporal dead zone access.
behaviorsDtBudgetManagementTable.bindings[0].ctx.options = options;
// Backfill self-reference now that behaviors is initialized.
behaviorsDtBudgetQtyTable.bindings[0].ctx.behaviors = behaviors;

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
    events: {
      click: [
        {
          key: "idBudgetSelectorClick",
          callback: onClickBudgetManagementFieldInputSelector,
          groupIdArgIndex: 13,
          args: [ 
            'dtBudgetManagement',
            'dtBudgetParts',
            'dtBudgetPrice',
            'dtBudgetPriceChangesApp',
            'dtBudgetQtyChangesApp',
            'dtBudgetQty',
            'budgetPriceChangesTypes',
            budgetScenariosTableId,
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
            { name: "dtBudgetManagementTableId", type: "string", nonEmpty: true },
            { name: "dtBudgetPartsTableId", type: "string", nonEmpty: true },
            { name: "dtBudgetPriceTableId", type: "string", nonEmpty: true },
            { name: "dtBudgetPriceChangesAppTableId", type: "string", nonEmpty: true },
            { name: "dtBudgetQtyChangesAppTableId", type: "string", nonEmpty: true },
            { name: "dtBudgetQtyTableId", type: "string", nonEmpty: true },
            { name: "priceChangesTypesTableId", type: "string", nonEmpty: true },
            { name: "budgetScenariosTableId", type: "string", nonEmpty: true },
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
  id: `download${dtBudgetManagementTableId}`,
  events: {
    'click': {
      "key": "onClickDownloadIcon",
      "callback": menuCallbacks.onClickDownloadIconWithoutLoadIcon,
      "args": [`download${dtBudgetManagementTableId}`],
      "argsSpec": [
        { name: "downloadButtonId", type: "string", nonEmpty: true }
      ]
    }
  }
};

// UI dynamics of columns selector (both tables have column selector)
const columnSelectorDynamicsObjectTable = {
  id: `btnColumns${dtBudgetManagementTableId}`,
  events: {
    'click': {
      'key': "onColumnsMenuClick",
      'callback': menuCallbacks.onColumnsMenuClick,
      'args': [`btnColumns${dtBudgetManagementTableId}`, `colPicker${dtBudgetManagementTableId}`, '.icon--triangle-right'],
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

  utils.unwrapSync(bindRecreationOfGraphs(darkIconId, budgetManagementGraphRecreationCfg));
  utils.unwrapSync(bindRecreationOfGraphs(lightIconId, budgetManagementGraphRecreationCfg));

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


// generate a groupId for the operations of loading the tables.
const groupId = createOperationGroupId();

// load budgetScenarios table
try{
  await utils.unwrap(manualDatabaseLoadFromTableName(budgetScenariosDatabaseName, budgetScenariosTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the ${budgetScenariosDatabaseName} table: ${err?.message ?? 'Unknown error'}`);
}

// load importationDates and dateAnalysis tables with the manual load from query callback, using the corresponding queryParams from the queryWrapper file.
try{ 
  const queryParams = utils.unwrapSync(getLoadImportationDatesQueryParams());
  if (!isValidQueryParams(queryParams)) throw new Error("Invalid query parameters for loading the importation dates table.");

  await utils.unwrap(manualDatabaseLoadFromQuery(queryParams, importationDatesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the ${importationDatesTableId} table: ${err?.message ?? 'Unknown error'}`);
}
try{
  const queryParams = utils.unwrapSync(loadEDIImportationDatesQueryParams()); 
  if (!isValidQueryParams(queryParams)) throw new Error("Invalid query parameters for loading the importation dates table.");

  await utils.unwrap(manualDatabaseLoadFromQuery(queryParams, dateAnalysisTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
}catch(err){
  console.error(`Failed loading the ${dateAnalysisTableId} table: ${err?.message ?? 'Unknown error'}`);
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
        dtBudgetManagementTableId,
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


// render the popup menu
try{
  const addBudgetQtyPriceCallbackCfg = {
    tableIds: {
      dtBudgetPriceChangesAppTableId,
      dtBudgetQtyChangesAppTableId,
      priceChangesTypesTableId: budgetPriceChangesTypesTableId
    }
  };

  // lugares desde donde meter la cantidad
  utils.unwrapSync(renderAddQuantityPricePopup(
    budgetAddQuantityPopupContainerId,
    tablesStates,
    dtBudgetQtyTableId,
    dtBudgetPriceTableId,
    dtBudgetManagementTableId,
    dtBudgetPartsTableId,
    tableData,
    tablesInformation,
    behaviors,
    registry,
    cssClasses,
    options,
    addBudgetQtyPriceCallbackCfg,
    idBudgetSelectorCfg
  ));
}catch(err){
  console.error(`Error rendering the popup menu: ${err?.message ?? 'Unknown error'}`);
}; 

// render the copy scenario popup
try{
    utils.unwrapSync(
      renderCopyBudgetScenarioPopup(
        copyBudgetScenarioPopupContainerId,
        importationDatesTableId,
        dateAnalysisTableId,
        tablesStates,
        tableData, 
        tablesInformation,
        behaviors,
        registry, 
        cssClasses,
        options, 
        popupCfg
      )
    )
}catch(err){
  console.error(`Error rendering the copy scenario popup: ${err?.message ?? 'Unknown error'}`);

}



// make the csv downloader
const csvDownloaderTable = {
  id: `downloadCSV${dtBudgetManagementTableId}`,
  events: {
    click: [
      {
        key: `downloadCSV${dtBudgetManagementTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToCSV,
        args: [dtBudgetManagementTableId, tablesStates, tablesInformation],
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
  id: `downloadExcel${dtBudgetManagementTableId}`,
  events: {
    click: [
      {
        key: `downloadExcel${dtBudgetManagementTableId}`,
        callback: dataLoadCallbacks.onClickDownloadToExcel,
        args: [dtBudgetManagementTableId, tablesStates, tablesInformation],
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
    inputId: "dtBudgetManagementSearchFilter",     // id of the element 'inputId'
    tableId: "dtBudgetManagement",       // id of the table to which the filter is applied
    field: "_search"                      // id where they are generating the filter on.
  }, 
  {
    dropdownMenuId: "colPickerdtBudgetManagement",
    tableId: "dtBudgetManagement",
  }
];


// bind the crtlY and ctrlZ
try{
  await utils.unwrap(bindHistoryShortcuts(tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
}catch(err){
  console.error(`Error binding history shortcuts: ${err?.message ?? 'Unknown error'}`);
}; 


// bind the refresh button
try{
  utils.unwrapSync(bindRefreshAction(refreshButtonId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses, syncElements, options));
  console.log(`Refresh button with id "${refreshButtonId}" is binded.`);
  
}catch(err){
  console.error(`Error binding refresh button: ${err?.message ?? 'Unknown error'}`);
}

// bind the remove filter button (actually is a container, not a button, but it's okay.
try{
  utils.unwrapSync(bindRemoveFiltersForTableId(removeFiltersButtonId, dtBudgetManagementTableId, tablesStates, tableData, registry, syncElements, options));
}catch(err){
  console.error(`Error binding remove filters button: ${err?.message ?? 'Unknown error'}`);
}

// bind the delete budget scenario button
// try{
//   utils.unwrapSync(bindBudgetScenarioDeleteButton(deleteBudgetScenarioButtonId, budgetScenariosTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses, options));
//   console.log(`Delete budget scenario button with id "${deleteBudgetScenarioButtonId}" is binded.`);
// }catch(err){
//   console.error(`Error binding delete budget scenario button: ${err?.message ?? 'Unknown error'}`);
// }

// bind the database upload for the tables that are editable
try{
  utils.unwrapSync(bindCommitAllPendingOps(uploadChangesToDatabaseButtonId, tablesStates, tableData, tablesInformation)); 
}catch(err){
  console.error(`Error binding upload changes to database button: ${err?.message ?? 'Unknown error'}`);
}

// bind the show of the add quantity/price icons on the budget management table.
try{
  utils.unwrapSync(bindShowPopupOnClick(budgetAddQuantityPriceIconId, budgetAddQuantityPopupContainerId, tablesStates, "hidden", options));
}catch(err){
  console.error(`Error binding the show of the icons: ${err?.message ?? 'Unknown error'}`);
} 

// bind the show of the copy scenario popup
try{
  utils.unwrapSync(bindShowPopupOnClick(copyBudgetScenarioButtonId, copyBudgetScenarioPopupContainerId, tablesStates, "hidden", options));
}catch(err){
  console.error(`Error binding the show of the copy scenario popup: ${err?.message ?? 'Unknown error'}`);
}


// bind the show / hide of the graphs with the mutually exclusive binder. 

const containersFirstShow = [containerDtBudgetManagement, downTableContainerId];  // these are the ones that are shown when openning (analysis).
const containersFirstHide = [containerDtBudgetManagementBarGraph, downGraphContainerId];  // these are the ones that are hidden when openning (graphs).

try{
  utils.unwrapSync(bindMutuallyExclusiveAddRemoveClassContainersOnClick(showGraphButtonId, containersFirstShow, containersFirstHide, tablesStates, "hidden", options));
  utils.unwrapSync(bindRecreationOfGraphs(showGraphButtonId, budgetManagementGraphRecreationCfg));
}catch(err){
  console.error(`Error binding the show of the graph and analysis sections: ${err?.message ?? 'Unknown error'}`);
}

try{
  utils.unwrapSync(bindMutuallyExclusiveAddRemoveClassContainersOnClick(showAnalysisButtonId, containersFirstHide, containersFirstShow, tablesStates, "hidden", options));
  utils.unwrapSync(bindRedrawTablesOnClick(
    showAnalysisButtonId,
    [
      dtBudgetManagementTableId,
      dtBudgetQtyViewTableId,
      dtBudgetPriceViewTableId,
      dtBudgetPriceChangesAppViewTableId,
      dtBudgetQtyChangesAppViewTableId
    ],
    registry,
    tablesStates
  ));
}catch(err){
  console.error(`Error binding the show of the analysis section: ${err?.message ?? 'Unknown error'}`);
}
