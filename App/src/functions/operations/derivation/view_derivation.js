/*
This script is to apply derivations from the base tables. 
*/

import {unwrap, unwrapSync} from "../../utils.js"; 
import * as opApplication from "../application/operation_application.js";
import * as opComputation from "../computation/operation_computation.js";
import {isObject, isEmptyObject} from "../../utilities/type_utilities.js";
import { removeAllRows } from "../../arquero_pipelines.js";


/**
 * Function has to calculate the table view derivations of the base tables.
 * 
 * Function to calculate the derive of a table from a parent table.
 * 
 * This would be the flow of execution for the table rendering:
 * Ex. We have a table called MainTable and we have two possible views, one that filters per a column 'Site' and 
 * the other that filters via 'ProjectId'.
 * (Filter operations are registered directly to the target table (view)).
 * 
 * Steps to get to the final version of the view:
 * InitMainTable -> (apply mutations) -> MainTable -> Apply column filters -> (derive table and calculate the view) -> calculated view based on config (tableData) info.
 * 
 * The derive table process is the one in charge of applying the operations depending on the type that the view has.
 * If the table in tableData has a link type of 'groupByValue', it will show the new column to make the count, etc...,
 * If the table in tableData has a link type of 'filterByParentSelection', then it will apply the filter registers to the table + column-selection of the parent table and will return the final data. 
 * 
 * The function can either go from the InitTableId table and apply all mutations and the filters OR go from the TableId table and skip the mutation application part (better in my opinion, 
 * since we are saving operations).
 * 
 * 
 * Possible types:
 * 1. "groupByValue" → groupBy over the specified columns in the link.columns array.
 * 2. "filterByValue" → filter over the specified columns in the link.columns array. (this is a static operation).
 * 3. "filterByLinkedFilters" → filter over the specified columns in the link.childKeyColumn based on the selection of the parent table in link.parentTableId and link.parentKeyColumn.
 * 
 * FOR the moment, we are just going to program the filterByParentSelection because it is the only one we need. (default) returns the same table with an ok response.
 * 
 * 
 * @param {String} tableId id of the table.
 * @param {object} viewConfig configuration of the view that we want to calculate. 
 * @param {object} tablesStates object that carries the performed operations and the state of the tables.
 * viewConfig is the result of getting the tableData.views and iterate over it.
 * 
 * Examples of views: 
    {   
      tableId: "MainTableSite",
      sourceTableId: "MainTable",
      containerId: "containerMainTableSite",
      render: true,

      // how this view is derived (actual column names)
      link: {
        type: "groupByValue",           // or "filterByValue"
        columns: ["MGFSite"],              // real column in data
      },
    },

    {
      tableId: "MainTableProject",
      sourceTableId: "MainTable",
      containerId: "containerMainTableProject",
      render: true,
      link: {
        type: "groupByValue",
        columns: ["ProjectCode"],
      },
    },

    // Example of a true child view driven by selection in another view:
    {
      tableId: "MainTableSite",
      sourceTableId: "MainTable",
      containerId: "containerMainTableSiteChild",
      render: true,
      link: {
        type: "filterByLinkedFilters",
        applyBaseColumnViews: true, 
        applyViewColumnViews: false, 
        renderToContainer: true
      },
    },
  ]
};
 * }
 */
export function deriveTable({ baseTable, viewConfig, operationBuffer }) {
    // check base table to be an arquero table
    if (!baseTable || typeof baseTable.columnNames !== "function") {
        return { ok: false, error: { message: "Error in [deriveTable]: Invalid base table" } };
    }

    // check viewConfig object
    if (!isObject(viewConfig)) {
        return { ok: false, error: { message: "Error in [deriveTable]: viewConfig must be an object." } };
    }

    // check operationBuffer
    if (!Array.isArray(operationBuffer)) {
        return { ok: false, error: { message: "Error in [deriveTable]: operationBuffer must be an array." } };
    }

    // de-structure the viewConfig object
    const { tableId, sourceTableId, link } = viewConfig;

    // check tableId
    if (!tableId || typeof tableId !== "string" || tableId.trim().length === 0) {
        return { ok: false, error: { message: `Error in [deriveTable]: viewConfig.tableId must be a non-empty string.` } };
    }

    // check sourceTableId
    if (!sourceTableId || typeof sourceTableId !== "string" || sourceTableId.trim().length === 0) {
        return { ok: false, error: { message: `Error in [deriveTable]: viewConfig.sourceTableId must be a non-empty string.` } };
    }

    // if there is no link, view is just a projection
    if (!isObject(link)) {
        return { ok: true, data: baseTable };
    }

    // switch link.type             (link is the type of relation between the source table and the view).
    switch (link.type) {
        // filters of the base table + filters of the table itself.
        case "filterByLinkedFilters":
            try {
                if (link.onlyShowOnSourceFiltering === true) {
                    const computedFiltersForSource = unwrapSync(
                        opComputation.computeFilters(operationBuffer, sourceTableId)
                    );

                    if (isEmptyObject(computedFiltersForSource)) {
                        const result = unwrapSync(removeAllRows(baseTable));
                        return { ok: true, data: result };
                    }
                }

                // 1) base filters
                const parentFiltered = unwrapSync(
                    opApplication.applyFilters(operationBuffer, sourceTableId, baseTable)
                );

                // 2) view filters
                let result = unwrapSync(
                    opApplication.applyFilters(operationBuffer, tableId, parentFiltered)
                );

                // check the result
                if (!result || typeof result.columnNames !== "function") {
                    return { 
                        ok: false, 
                        error: { message: "Error in [deriveTable]: result is not an Arquero table." } 
                    };
                }

                // return the derived table after all the operations. 
                return { ok: true, data: result };
            
            } catch (err) {
                return {
                    ok: false,
                    error: { message: `Error caught in [deriveTable]: ${err?.message ?? "Unknown error."}` }
                    };
            };

        // filters of the base + filters of the table itself, BUT if there are no filters applied to the view, it just returns the base table with the filters of the base table
        case "onlyShowOnFiltering": 
            try{
                // compute the table with the filters applied to the view.
                const computedFiltersForView = unwrapSync(
                    opComputation.computeFilters(operationBuffer, tableId)
                );

                // 1) get the parent filtered
                const parentFiltered = unwrapSync(
                    opApplication.applyFilters(operationBuffer, sourceTableId, baseTable)
                );

                // check if it is an empty object
                if (isEmptyObject(computedFiltersForView)) {
                    const result = unwrapSync(removeAllRows(parentFiltered));
                    return { ok: true, data: result };
                }

                // 2) view filters
                let result = unwrapSync(
                    opApplication.applyFilters(operationBuffer, tableId, parentFiltered)
                );

                // check the result
                if (!result || typeof result.columnNames !== "function") {
                    return { 
                        ok: false, 
                        error: { message: "Error in [deriveTable]: result is not an Arquero table." } 
                    };
                }

                // return the derived table after all the operations. 
                return { ok: true, data: result };
                


            }catch(err){
                return {
                    ok: false,
                    error: {
                        message: `Error caught in [deriveTable]: ${err?.message ?? "Unknown error."}`
                    }
                }
            }

        default:
            return {
                ok: false,
                error: { message: `Error in [deriveTable]: unsupported link.type "${link.type}".` },
            };
    }
}
