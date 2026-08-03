// tables_states.js

import { createTablesStates } from "../../functions/tables_states.js";

/*
 * Table ids of the page where this tables_states.js is going to be imported.
*/
const tableIds = [
    'dtBudgetManagement',               // table that will be on the top
    'dtBudgetParts',                    // table that contains the parts information of the budget
    'dtBudgetPrice',                    // table that contains the price information of the budget 
    'dtBudgetPriceChanges',             // table that contains the price changes information of the budget
    'dtBudgetQty',                      // table that contains the quantity information of the budget
    'dtBudgetQtyChanges',               // table that contains the quantity changes information of the budget
    'dtBudgetPriceChangesApp',          // table that contains the price changes applied (that they have a price)
    'dtBudgetQtyChangesApp',            // table that contains the quantity changes applied (that they have a price)
    'budgetPriceChangesTypes',          // table that contains all the valid budget price changes available
    'budgetScenarios',                   // table that contains all the budget scenarios,
    'importationDatesTable',            // table with the different dates of the volume importation dates.
    'dateAnalysisTable'                 // table with the dates of the EDI dateAnalysis.
];


/**
 * Create the tablesStates for the corresponding tables and export it!!!
 */
export const tablesStates = createTablesStates({ tableIds });
// add the IdBudget on the tablesStates as a variable
tablesStates.idBudget = null;
