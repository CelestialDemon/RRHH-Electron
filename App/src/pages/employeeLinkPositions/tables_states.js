// tables_states.js

import { createTablesStates } from "../../functions/tables_states.js";

/*
 * Table ids of the page where this tables_states.js is going to be imported.
*/
const tableIds = ["employees", "positions", "employeePositions", "employeePositionsView", "deparmentSkills", "scores"];


/**
 * Create the tablesStates for the corresponding tables and export it!!!
 */
export const tablesStates = createTablesStates({ tableIds });