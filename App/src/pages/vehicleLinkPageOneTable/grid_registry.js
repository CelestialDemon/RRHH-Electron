// grid_registry.js 

import * as gridHelpers from '../../functions/callbacks/ui/grid/grid_registry_helpers.js';

/**
 * This module will help me track the grids for the tables.
 * I will store them in a key-value way.
 * tableId -> Tabulate.grid
 */

export const grids = new Map(); // tableId -> Tabulator instance


/**
 * Constant with the functions where we already pass grids as a parameter. 
 * Pros: Saving arguments in the functions.
 */
export const registry = {
  getGrid: (tableId) => gridHelpers.getGrid(grids, tableId),
  getGridUnsafe: (tableId) => gridHelpers.getGridUnsafe(grids, tableId),
  setGrid: (tableId, grid) => gridHelpers.setGrid(grids, tableId, grid),
  destroyGrid: (tableId) => gridHelpers.destroyGrid(grids, tableId),
  destroyAllGrids: () => gridHelpers.destroyAllGrids(grids),
};
