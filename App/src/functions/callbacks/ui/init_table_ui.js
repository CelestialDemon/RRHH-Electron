// module with functions for the initialization of the table ui
// loadig + rendering is done in the callbacks
//
// this module will export functions to:
//      1. Apply table functionalities once the table is loaded and rendered.
//      2. Render the colpicker
//      3. Assign functionality to the colpicker once it is rendered
//      4. render the header in the toolbar

// import callbacks for rendering the header, rendering the checkbox selector, and binding the column selector filter.
import { calculateSetToolbarHeader, setToolbarHeader } from "./menus.js";
import { renderHTMLCheckboxColumnSelector } from "../actions/render_callbacks.js";
import { bindCheckBoxColumner } from "../actions/filters_callbacks.js";
import { bindSearchFilter } from "../actions/filters_callbacks.js";
import { unwrap, unwrapSync } from "../../utils.js"; 
import { bindGridBehaviors } from "../tables/grid_binder.js";
import * as aq_pipelines from "../../arquero_pipelines.js";
import { getAllTablesFromTableData, getCfgFromTableDataForTableId } from "../../utilities/table_data_utilities.js";
import { isObject, isNonEmptyString, resolveElementSpecificOptions} from "../../utilities/type_utilities.js";


/**
 * Initializes and wires UI functionality for a rendered table.
 *
 * This function acts as an orchestration layer that connects an already-loaded
 * table (Arquero) with its surrounding UI elements such as:
 * - toolbar header
 * - column visibility selector (checkbox dropdown)
 * - search filter
 * - table behaviors (selection, interaction modes, etc.)
 *
 * All features are optional and configurable via grouped configuration objects.
 * The function is defensive: it validates inputs and returns a `{ ok, error }`
 * result instead of throwing.
 *
 * ---
 *
 * @param {Object} params
 * @param {String} params.tableId
 *   Identifier of the table to initialize. Must correspond to a key in
 *   `tablesStates` whose value is an Arquero table.
 *
 * @param {String} params.containerTableId
 *   Identifier of the DOM element that wraps the table. Used by behavior bindings.
 *
 * @param {Object} params.tablesStates
 *   Object containing table instances and shared UI state.
 *   Must contain an Arquero table at `tablesStates[tableId]`.
 *
 * @param {Object} params.tablesInformation
 *   Metadata object describing tables (names, keys, configuration),
 *   typically loaded from `tables_info.js`.
 * 
 * @param {Object} params.tableData
 *   Object that carries the information from the tables.
 *   Contains the 'views' and the 'bases' fields.
 *
 * @param {Object} [params.options={}]
 *   Global options object. UI-related config is read from this object and
 *   table-specific values are resolved through `resolveTableSpecificOptions`.
 *
 * @param {Object} [params.options.header]
 *   Global configuration for the toolbar header.
 *
 * @param {Boolean} [params.options.header.enabled=true]
 *   Whether to set the toolbar header.
 *
 * @param {Boolean} [params.options.header.calculateFromColumns=true]
 *   Whether to infer the header title from the table column names.
 *
 * @param {String|null} [params.options.header.explicitName=null]
 *   Explicit header name to use if `calculateFromColumns` is false
 *   or column inference is not desired.
 *
 * @param {Object} [params.options.columnSelector]
 *   Global config for the column visibility selector (checkbox dropdown).
 *
 * @param {Boolean} [params.options.columnSelector.enabled=true]
 *   Whether to render and bind the column selector.
 *
 * @param {String|null} [params.options.columnSelector.containerId]
 *   Optional DOM element ID where the column selector is rendered.
 *
 * @param {Object} [params.options.columnSelector.classesMenu={}]
 *   Optional CSS class mapping passed to the column selector renderer.
 *
 * @param {Object} [params.options.search]
 *   Global configuration for the search filter.
 *
 * @param {Boolean} [params.options.search.enabled=true]
 *   Whether to bind the search input.
 *
 * @param {String} [params.options.search.targetColumn="_search"]
 *   Column name (or virtual column) used as the search target.
 *
 * @param {Object} [params.behaviors]
 *   Configuration for table behaviors (selection modes, interaction rules, etc.).
 *
 * @param {Boolean} [params.behaviors.enabled=true]
 *   Whether to bind table behaviors.
 *
 * @param {Object|null} [params.behaviors.profiles=null]
 *   Behavior profiles definition object.
 *
 * @param {String|null} [params.behaviors.role=null]
 *   Role name identifying which behavior profile to apply to this table.
 *
 * @param {Object} [params.behaviors.ctx={}]
 *   Additional context object passed to the behavior bindings.
 *
 * @param {String} [params.context=""]
 *   Optional context string used for namespacing logs and functionality bindings.
 *
 * @param {object} [params.registry]
 *   Object that contains the methods withe access to the 'grids' variable of the local page.
 *   
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>}
 *   Resolves with `{ ok: true }` on success, or `{ ok: false, error }` if any
 *   validation or binding step fails.
 */
export async function initTableUI({
    tableId,
    containerTableId,
    tablesStates,
    tablesInformation,
    tableData,
    baseTableId,
    registry,

    behaviors = {},   
    options = {},

    context = "",
}) {

    // helpers to keep the function readable
    const fail = (msg) => ({ ok: false, error: { message: `Error in [initTableUI]: ${msg ?? "Unknown error"}` } });

    // base type validation
    if (!isNonEmptyString(tableId)) return fail("tableId must be a non-empty string.");
    if (!isNonEmptyString(containerTableId)) return fail("containerTableId must be a non-empty string.");
    if (!isNonEmptyString(baseTableId)) return fail("baseTableId must be a non-empty string.");
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!isObject(tableData.bases)) return fail("tableData.bases must be an object.");
    if (!isObject(tableData.views)) return fail("tableData.views must be an object.");
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must provide getGrid(tableId).");
    if (!isObject(options)) return fail("options must be an object.");

    if (!Object.prototype.hasOwnProperty.call(tableData.bases, baseTableId)) {
        return fail(`baseTableId "${baseTableId}" must exist in tableData.bases.`);
    }

    const aqTable = tablesStates[baseTableId];
    if (!aqTable || typeof aqTable.columnNames !== "function") {
        return fail("tablesStates[baseTableId] must be an Arquero table.");
    }

    // include the rendered base table and all its rendered views
    let relatedTableIds = [];
    try {
        const idsSet = unwrapSync(getAllTablesFromTableData(baseTableId, tableData, true));
        relatedTableIds = idsSet instanceof Set ? [...idsSet] : [];
    } catch (err) {
        return fail(err?.message ?? "Error extracting related table ids from tableData.");
    }

    // fallback guard (should not happen for valid tableData, but keeps the function defensive)
    if (relatedTableIds.length === 0) relatedTableIds = [baseTableId];

    // resolve base columns once
    let baseColumnList = [];
    try {
        baseColumnList = aqTable.columnNames();
    } catch {
        baseColumnList = [];
    }

    for (const currentTableId of relatedTableIds) {
        
        console.log(`tableId: ${tableId}, containerTableId: ${containerTableId}, baseTableId: ${baseTableId} for initializing table`);

        // get the specific table cfg from tableData and skip non-rendered tables.
        let tableCfg;
        try{
            tableCfg = unwrapSync(getCfgFromTableDataForTableId(currentTableId, tableData));
        }catch(err){
            return fail(err?.message ?? `Error getting configuration for tableId "${currentTableId}" from tableData.`);
        }

        if (tableCfg?.render !== true) continue;

        // get the options specific for this tableId
        const tableSpecificOptions = resolveElementSpecificOptions(options, currentTableId);
        if (!isObject(tableSpecificOptions)) return fail(`Error resolving options for table "${currentTableId}".`);

        // log here what is getting actually 
        console.log(`[InitTableUI]: initializing table "${currentTableId}" with options:`, tableSpecificOptions);

        const globalHeaderOptions = isObject(options?.header) ? options.header : {};
        const globalColumnSelectorOptions = isObject(options?.columnSelector) ? options.columnSelector : {};
        const globalSearchOptions = isObject(options?.search) ? options.search : {};
        // check if it has to be rendered or not (this is the first point) and we get this from the tableData
        

        // 1) header
        const headerCfg = {
            enabled: true,
            calculateFromColumns: true,
            explicitName: null,
            ...globalHeaderOptions,
            ...(tableSpecificOptions.header ?? {}),
        };

        let currentColumnList = baseColumnList;
        if (currentTableId !== baseTableId) {
            const colsToShow = tableData?.views?.[currentTableId]?.colsToShow;
            if (Array.isArray(colsToShow) && colsToShow.length > 0) {
                currentColumnList = colsToShow;
            }
        }

        if (headerCfg.enabled) {
            try {
                if (headerCfg.calculateFromColumns && currentColumnList.length > 0) {
                    console.log(`Calculating header for table "${currentTableId}" based on columns:`, currentColumnList);
                    console.log(headerCfg);
                    await unwrap(calculateSetToolbarHeader(currentTableId, currentColumnList, tablesInformation));
                } else if (isNonEmptyString(headerCfg.explicitName)) {
                    unwrapSync(setToolbarHeader(currentTableId, headerCfg.explicitName, tablesInformation));
                }
            } catch (err) {
                return fail(err?.message ?? "Error setting table header.");
            }
        }

        // 2) column selector (optional per table)
        // this part of the code renders the column selector and binds the functionality, but only if the containerId is specified.
        console.log(`Initializing column selector for table "${currentTableId}" with global options and table options:`, globalColumnSelectorOptions, tableSpecificOptions.columnSelector);
        const defaultColumnSelectorContainerId = currentTableId === tableId
            ? (isNonEmptyString(globalColumnSelectorOptions?.containerId) ? globalColumnSelectorOptions.containerId : `colPicker${currentTableId}`)
            : `colPicker${currentTableId}`;

        // get the configuration for the column selector
        const columnSelectorCfg = {
            enabled: true,
            containerId: defaultColumnSelectorContainerId,
            classesMenu: isObject(globalColumnSelectorOptions?.classesMenu) ? globalColumnSelectorOptions.classesMenu : {},
            ...globalColumnSelectorOptions,
            ...(tableSpecificOptions.columnSelector ?? {}),
        };

        console.log(`Column selector config for table "${currentTableId}":`, columnSelectorCfg);

        // if the column selector is enabled and the containerId is specified, render and bind it
        if (columnSelectorCfg.enabled && isNonEmptyString(columnSelectorCfg.containerId)) {
            
            // get the element from the DOM
            const selectorContainer = document.getElementById(columnSelectorCfg.containerId);
            if (selectorContainer instanceof HTMLElement) {
                // get the visible cols of the table. And also check the colsToShow in tableData. (if there are colsToShow, we can only render those ones).
                const visibleColumnList = aq_pipelines.getVisibleCols(aqTable, currentTableId, tableData);
                // render the column selector and bind the functionality to it.
                try {
                    unwrapSync(renderHTMLCheckboxColumnSelector(visibleColumnList, columnSelectorCfg.containerId, columnSelectorCfg.classesMenu));
                    unwrapSync(bindCheckBoxColumner(columnSelectorCfg.containerId, currentTableId, tablesStates, tableData, registry));
                    console.log(`Selector container "${columnSelectorCfg.containerId}" found and column selector rendered and bound for table "${currentTableId}".`);
                } catch (err) {
                    return fail(err?.message ?? "Error rendering/binding column selector.");
                }
            }
        }

        // 3) search filter (optional per table)
        // this part of the code binds the functionality to the search input, but only if the input with the corresponding id exists.
        const searchCfg = {
            enabled: true,
            targetColumn: "_search",
            ...globalSearchOptions,
            ...(tableSpecificOptions.search ?? {}),
        };

        // check if it is enabled for this tableId.
        if (searchCfg.enabled) {
            const searchInput = document.getElementById(`${currentTableId}SearchFilter`);
            if (searchInput instanceof HTMLInputElement) {
                try {
                    unwrapSync(bindSearchFilter(currentTableId, tablesStates, tableData, registry, searchCfg.targetColumn, options));
                    console.log(`Search filter input "${currentTableId}SearchFilter" found and search filter bound for table "${currentTableId}".`);
                } catch (err) {
                    return fail(err?.message ?? "Error binding search filter.");
                }
            }
        }

        // 4) grid behaviors (optional per table)
        // Rendered views can inherit the behavior config declared for their
        // source/base table, while each view still binds only its own grid.
        const directBehaviorConfig = isObject(behaviors[currentTableId]) ? behaviors[currentTableId] : null;
        const inheritedBehaviorOwnerId = isNonEmptyString(tableCfg?.sourceTableId) ? tableCfg.sourceTableId : baseTableId;
        const inheritedBehaviorConfig = !directBehaviorConfig && isNonEmptyString(inheritedBehaviorOwnerId) && isObject(behaviors[inheritedBehaviorOwnerId])
            ? behaviors[inheritedBehaviorOwnerId]
            : null;
        const tableBehaviorConfig = directBehaviorConfig ?? inheritedBehaviorConfig;
        const restrictBindingsToCurrentTable = !directBehaviorConfig && !!inheritedBehaviorConfig;
        if (!tableBehaviorConfig) continue;

        const {
            enabled: behaviorsEnabled = true,
            profiles = null,
            bindings = [],
        } = tableBehaviorConfig;

        if (!behaviorsEnabled || !profiles) continue;
        if (!isObject(profiles)) return fail(`behavior profiles for "${currentTableId}" must be an object.`);
        if (!Array.isArray(bindings)) return fail(`bindings for "${currentTableId}" must be an array.`);
        if (bindings.length === 0) return fail(`behaviors.bindings for "${currentTableId}" is empty while behaviors.enabled=true.`);

        // for compatibility with old configs, infer ctx.tableId from ctx.sourceTableId/current table
        const normalizedBindings = bindings.map((binding) => {
            const bindingCtx = isObject(binding?.ctx) ? { ...binding.ctx } : {};
            if (!isNonEmptyString(bindingCtx.tableId)) {
                if (isNonEmptyString(bindingCtx.sourceTableId)) bindingCtx.tableId = bindingCtx.sourceTableId;
                else bindingCtx.tableId = currentTableId;
            }
            return { ...binding, ctx: bindingCtx };
        });

        // skip bindings for grids that are not rendered/registered
        const activeBindings = [];
        for (const binding of normalizedBindings) {
            const bindingTableId = binding?.ctx?.tableId;
            if (!isNonEmptyString(bindingTableId)) continue;
            if (restrictBindingsToCurrentTable && bindingTableId !== currentTableId) continue;

            try {
                unwrapSync(registry.getGrid(bindingTableId));
                activeBindings.push(binding);
            } catch {
                // not rendered, skip this binding
            }
        }

        if (activeBindings.length === 0) continue;

        // env is merged with each binding ctx inside bindGridBehaviors.
        // binding ctx values override env values when keys overlap.
        const env = {
            tableId: currentTableId,
            containerTableId,
            tablesStates,
            tablesInformation,
            tableData,
            baseTableId,
            registry,
            options,
        };

        try {
            console.log(`Binding grid behaviors for table "${currentTableId}" with profiles:`, profiles, "and active bindings:", activeBindings);
            await unwrap(bindGridBehaviors({
                profiles,
                bindings: activeBindings,
                registry,
                env,
                context: context ? `${context}:table:${currentTableId}` : `table:${currentTableId}`,
            }));
        } catch (err) {
            console.error(`Error binding grid behaviors for table "${currentTableId}":`, err);
            return fail(err?.message ?? "Error binding grid behaviors.");
        }
    }

    return { ok: true };
}
