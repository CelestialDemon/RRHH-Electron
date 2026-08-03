/**
 * Budget management page callbacks.
 *
 * This module contains:
 * - table loaders for each source table used by the page
 * - the orchestrator that loads all required tables in order
 * - selector callbacks that trigger loading for a picked budget scenario
 * - grid edit callbacks for budget quantity updates
 */

import { unwrapSync, unwrap} from "../../../functions/utils.js"; 
import { isObject, isNumeric, isString, isNonEmptyString, isArqueroTable, isValidQueryParams,  mapValueByAllowedTypes, isBoolean, isNonEmptyArqueroTable, resolveElementSpecificOptions, normalizeValue } from "../../../functions/utilities/type_utilities.js";
import * as budgetScenarioLoadQueryWrappers from "../../../queries/budgetScenarioLoads/queryWrappers.js";
import * as genericQueryWrappers from "../../../queries/loadTables/queryWrapper.js";
import { manualDatabaseLoadFromQuery } from "../../../functions/callbacks/actions/data_load_callbacks.js";
import * as renderCallbacks from "../../../functions/callbacks/actions/render_callbacks.js";
import * as gridRegistryHelpers from "../../../functions/callbacks/ui/grid/grid_registry_helpers.js";
import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import * as loadOperations from "../../../functions/operations/generation/load_ops.js";
import { makeSetCellValueOp, makeSetCellValueOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js"; 
import { applyFilters, updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { purgeOpsByTableId } from "../../../functions/utilities/operation_utilities.js";
import { runTableHooks } from "../../../functions/utilities/hook_utilities.js";
import { initTableUI } from "../../../functions/callbacks/ui/init_table_ui.js";
import { renderBudgetScenarioState, renderSummary } from "./ui_callbacks.js"; 
import { rebuildIdAndSearchColumnsToTable } from "../../../functions/arquero_pipelines.js";
import { replaceInsertQtyForPartScenarioQueryParams } from "../../../queries/budgetScenarioOperations/queryWrappers.js";
import { deleteBudgetScenario } from "../../../functions/callbacks/actions/budget_operations_callbacks.js";
import { checkSpecificNumberOfRowsSelected } from "../../../functions/utilities/grid_utilities.js";
import { renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp, renderPopupHeaderScenarioFillScenarioNameCopyScenario } from "../../../functions/callbacks/actions/render_popup_callbacks.js";

import { checkBudgetScenarioIsValidAndOpen } from "../../../functions/utilities/budget_scenario_utilities.js";

const aq = window.aq;

const VALID_BUDGET_SCENARIO_STATUS_TYPES = new Set([1,2]);      // open and closed.


// This are the columns that i want to show on my budget table management.
export const priceChangesColsToShowOnBudgetManagementTable = new Set(['LTA', 'TOKEN', 'TOKEN1', 'RM', 'PRICE ERROR', 'TECHNICAL MODIF']);


/** 
 * Pure callback to compute the budget management table from already-loaded source tables.
 * This function only returns the Arquero table and does not mutate state or UI.
 */
export async function buildMainBudgetManagementTableForPart(
    idDeftaPart, 
    dtBudgetPartsTableId,
    dtBudgetPriceTableId,
    dtBudgetPriceChangesAppTableId,
    dtBudgetQtyChangesAppTableId,
    dtBudgetQtyTableId,
    priceChangesTypesTableId,
    tablesStates
){
    // helper for the fail
    const functionName = `buildMainBudgetManagementTableForPart`;
    const fail = (message) => ({ok: false, error: {message: `Error in [${functionName}]: ${message ?? 'Unknown error'}`}});

    // validate the string parameters
    if (idDeftaPart == null || (isString(idDeftaPart) && idDeftaPart.trim().length === 0)) return fail(`The idDeftaPart parameter must be a valid integer.`);
    if (!isNonEmptyString(dtBudgetPartsTableId)) return fail(`The dtBudgetPartsTableId parameter must be a non-empty string.`);
    if (!isNonEmptyString(dtBudgetPriceTableId)) return fail(`The dtBudgetPriceTableId parameter must be a non-empty string.`);
    if (!isNonEmptyString(dtBudgetPriceChangesAppTableId)) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a non-empty string.`);
    if (!isNonEmptyString(dtBudgetQtyChangesAppTableId)) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a non-empty string.`);
    if (!isNonEmptyString(dtBudgetQtyTableId)) return fail(`The dtBudgetQtyTableId parameter must be a non-empty string.`);
    if (!isNonEmptyString(priceChangesTypesTableId)) return fail(`The priceChangesTypesTableId parameter must be a non-empty string.`);

    // trim for safety
    dtBudgetPartsTableId = dtBudgetPartsTableId.trim();
    dtBudgetPriceTableId = dtBudgetPriceTableId.trim();
    dtBudgetPriceChangesAppTableId = dtBudgetPriceChangesAppTableId.trim();
    dtBudgetQtyChangesAppTableId = dtBudgetQtyChangesAppTableId.trim();
    dtBudgetQtyTableId = dtBudgetQtyTableId.trim();
    priceChangesTypesTableId = priceChangesTypesTableId.trim();

    // convert the idDeftaPart to a number
    idDeftaPart = Number(idDeftaPart);
    if (!Number.isInteger(idDeftaPart)) return fail(`The idDeftaPart parameter must be a valid integer.`);

    // validate the tablesStates
    if (!isObject(tablesStates)) return fail(`The tablesStates parameter must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`The tablesStates.op parameter must be an array.`);

    // check that the id's are in the tablesStates
    let InitDtBudgetParts = tablesStates[dtBudgetPartsTableId];
    let InitDtBudgetPrice = tablesStates[dtBudgetPriceTableId];
    let InitDtBudgetPriceChangesApp = tablesStates[dtBudgetPriceChangesAppTableId];
    let InitDtBudgetQtyChangesApp = tablesStates[dtBudgetQtyChangesAppTableId];
    let InitDtBudgetQty = tablesStates[dtBudgetQtyTableId];
    let InitPriceChangesTypes = tablesStates[priceChangesTypesTableId];

    // check they are aqTables
    if (!isArqueroTable(InitDtBudgetParts)) return fail(`tablesStates[${dtBudgetPartsTableId}] does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetPrice)) return fail(`tablesStates[${dtBudgetPriceTableId}] does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetPriceChangesApp)) return fail(`tablesStates[${dtBudgetPriceChangesAppTableId}] does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetQtyChangesApp)) return fail(`tablesStates[${dtBudgetQtyChangesAppTableId}] does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetQty)) return fail(`tablesStates[${dtBudgetQtyTableId}] does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitPriceChangesTypes)) return fail(`tablesStates[${priceChangesTypesTableId}] does not correspond to a valid aqTable in the tablesStates.`);

    // filter the tables that have the IdDeftaParts field
    InitDtBudgetParts = InitDtBudgetParts.filter(aq.escape(d => Number(d.IdDeftaParts) === idDeftaPart));
    InitDtBudgetPrice = InitDtBudgetPrice.filter(aq.escape(d => Number(d.IdDeftaParts) === idDeftaPart));
    InitDtBudgetQty = InitDtBudgetQty.filter(aq.escape(d => Number(d.IdDeftaParts) === idDeftaPart));

    const priceChangesAppColumns = InitDtBudgetPriceChangesApp.columnNames();
    const canUsePriceChangesByPart = priceChangesAppColumns.includes("IdDeftaParts");
    if (canUsePriceChangesByPart) {
        InitDtBudgetPriceChangesApp = InitDtBudgetPriceChangesApp.filter(aq.escape(d => Number(d.IdDeftaParts) === idDeftaPart));
    }

    // check that we filtered it correctly.
    if (InitDtBudgetParts.numRows() === 0) return fail(`No data found for IdDeftaPart ${idDeftaPart} in dtBudgetParts table.`);
    
    // get the price changes types as an array for later use in the pivot of the price changes by year and type.
    // we need to fill: LTA, TOKEN, TOKEN1, RM, TECHNICAL_MODIF and PRICE_ERROR
    let priceChangesCols;
    let priceChangesTypesColumns = InitPriceChangesTypes.columnNames();
    if (!priceChangesTypesColumns.includes("Type")) return fail(`The priceChangesTypes table must have a column named "Type" with the price changes types for the pivot calculation later.`);
    if (!priceChangesTypesColumns.includes("IdPriceChangesType")) return fail(`The priceChangesTypes table must have a column named "IdPriceChangesType" with the id of the price changes types to join with the dtBudgetPriceChangesApp table.`);

    // get all the cols.
    priceChangesCols = Object.fromEntries(
        InitPriceChangesTypes.objects().map(d => [d.IdPriceChangesType, d.Type])
    );

    // now we filter the object.
    priceChangesCols = Object.fromEntries(
        Object.entries(priceChangesCols).filter(([key, value]) => priceChangesColsToShowOnBudgetManagementTable.has(value))
    );

    // Convert the configured Set/list of price change columns into an ordered array.
    const configuredPriceChangeTypesInOrder = [...priceChangesColsToShowOnBudgetManagementTable];
    // Keep only the configured price change types that really exist in priceChangesCols.
    const validPriceChangeTypes = configuredPriceChangeTypesInOrder.filter(type =>
        Object.values(priceChangesCols).includes(type)
    );

    // 1. Add Year to Qty table
    // Add a Year column to the monthly quantity table using the Date field.
    const QtyWithYear = InitDtBudgetQty.derive({
        Year: aq.escape(d => new Date(d.Date).getFullYear())
    });
    // Get all years that exist in the quantity table, sorted ascending.
    const yearsInScope = [...new Set(
        QtyWithYear
            .objects()
            .map(d => Number(d.Year))
            .filter(Number.isFinite)
    )].sort((a, b) => a - b);

    // Build the expected yearly Qty column names, e.g. Qty 2026.
    const expectedQtyColumns = yearsInScope.map(year => `Qty ${year}`);
    // Build the expected yearly Amount column names, e.g. Amount 2026.
    const expectedAmountColumns = yearsInScope.map(year => `Amount ${year}`);
    // Build expected yearly price change columns, e.g. LTA 2026, TOKEN 2026, RM 2026.
    const expectedPriceChangeColumns = canUsePriceChangesByPart
        ? yearsInScope.flatMap(year =>
            validPriceChangeTypes.map(type => `${type} ${year}`)
        )
        : [];

    // 2. Qty YEAR columns.
    // Group quantities by IdDeftaParts and pivot Year into columns.
    // Result initially has columns like 2026, 2027, etc.
    const qtyByYearBase = QtyWithYear
        .groupby("IdDeftaParts")
        .pivot("Year", { Qty: d => aq.op.sum(d.Qty) });

    // Rename year columns from 2026 to Qty 2026, etc.
    const qtyByYear = qtyByYearBase.rename(
        Object.fromEntries(
            qtyByYearBase
                .columnNames()
                .filter(col => col !== "IdDeftaParts")
                .map(col => [col, `Qty ${col}`])
        )
    );

    // 3. Get the max price by date.
    // If there are multiple prices for the same part and date, keep only the max price.
    const dtBudgetPriceMax = InitDtBudgetPrice
        .groupby("IdDeftaParts", "Date")
        .rollup({
            Price: d => aq.op.max(d.Price)
        });

    // 4. Join Qty + Price to calculate Amount
    // Join quantities with prices by IdDeftaParts + Date.
    // Then calculate base Amount = Qty * Price.
    const qtyPrice = QtyWithYear
        .join_left(
            dtBudgetPriceMax,
            [["IdDeftaParts", "Date"], ["IdDeftaParts", "Date"]]
        )
        .derive({
            Amount: aq.escape(d => Number(d.Qty || 0) * Number(d.Price || 0))
        });

    // 5. Amount YEAR columns
    // Group calculated Amount by IdDeftaParts and pivot Year into columns.
    const amountByYearBase = qtyPrice.groupby("IdDeftaParts").pivot("Year", { Amount: d => aq.op.sum(d.Amount) });

    // Rename year columns from 2026 to Amount 2026, etc.
    const amountByYear = amountByYearBase.rename(
        Object.fromEntries(
            amountByYearBase
                .columnNames()
                .filter(col => col !== "IdDeftaParts")
                .map(col => [col, `Amount ${col}`])
        )
    );

    // 5. Price changes: LTA, TOKEN, RM, etc.
    // Add Year to price changes.
    // Also normalize the Type column: use d.Type if present, otherwise map IdPriceChangesType to its name.
    const priceChangesByYear = canUsePriceChangesByPart
        ? (() => {
            const priceChangesWithYear = InitDtBudgetPriceChangesApp
                .derive({
                    Year: aq.escape(d => new Date(d.Date).getFullYear()),
                    TypeNormalized: aq.escape(d => d.Type || priceChangesCols[d.IdPriceChangesType] || undefined)
                })
                // Keep only price change types configured to be shown.
                .filter(aq.escape(d => validPriceChangeTypes.includes(d.TypeNormalized)));

            // Join quantities with price changes by IdDeftaParts + Date.
            // Then calculate ChangeAmount = Qty * price change Amount.
            const priceChangesJoined = QtyWithYear
                .join_left(
                    priceChangesWithYear,
                    [["IdDeftaParts", "Date"], ["IdDeftaParts", "Date"]]
                )
                .derive({
                    ChangeAmount: aq.escape(d => Number(d.Qty || 0) * Number(d.Amount || 0))
                });

            // After the join:
            // Year_1 = Year from QtyWithYear.
            // Year_2 = Year from priceChangesWithYear.
            // We use Year_1 because QtyWithYear is the main/left table.

            // Remove rows without a valid price change type.
            // Group by part, type, and year.
            // Sum the total ChangeAmount.
            // Create dynamic column names like LTA 2026.
            // Pivot those column names into real columns.
            const priceChangesByYearBase = priceChangesJoined
                .filter(aq.escape(d => d.TypeNormalized != null))
                .groupby("IdDeftaParts", "TypeNormalized", "Year_1")
                .rollup({
                    ChangeAmount: d => aq.op.sum(d.ChangeAmount)
                })
                .derive({
                    ColumnName: aq.escape(d => `${d.TypeNormalized} ${d.Year_1}`)
                })
                .groupby("IdDeftaParts")
                .pivot("ColumnName", {
                    ChangeAmount: d => aq.op.sum(d.ChangeAmount)
                });

            // Ensure all expected price change columns exist.
            // Missing values are converted to 0.
            return expectedPriceChangeColumns.length > 0
                ? priceChangesByYearBase.derive(
                    Object.fromEntries(
                        expectedPriceChangeColumns.map(col => [col, aq.escape(d => Number(d[col] || 0))])
                    )
                )
                : priceChangesByYearBase;
        })()
        : null;

    // 6. Main table starts from dtBudgetParts
    // Start from the main parts table.
    // Add Qty yearly columns.
    // Add Amount yearly columns.
    // Add price change yearly columns.
    let calculatedTableBase = InitDtBudgetParts
        .join_left(qtyByYear, "IdDeftaParts")
        .join_left(amountByYear, "IdDeftaParts");

    if (priceChangesByYear) {
        calculatedTableBase = calculatedTableBase.join_left(priceChangesByYear, "IdDeftaParts");
    }

    // Qty columns should be integers.
    const qtyColumnsToInt = expectedQtyColumns;
    // Amount and price change columns should be numeric and default to 0 when missing.
    const numericColumnsToZeroFill = [
        ...expectedAmountColumns,
        ...expectedPriceChangeColumns
    ];

    // Clean calculated numeric columns.
    // Qty columns are truncated to integers.
    // Amount and price change columns are converted to numbers and null/undefined becomes 0.
    const calculatedTable = (qtyColumnsToInt.length + numericColumnsToZeroFill.length) > 0
        ? calculatedTableBase.derive(
            {
                ...Object.fromEntries(
                    qtyColumnsToInt.map(col => [col, aq.escape(d => Math.trunc(Number(d[col] || 0)))])
                ),
                ...Object.fromEntries(
                    numericColumnsToZeroFill.map(col => [col, aq.escape(d => Number(d[col] || 0))])
                )
            }
        )
        : calculatedTableBase;

    // Get all final column names.
    const calculatedColumnNames = calculatedTable.columnNames();
    // Get original dtBudgetParts column names.
    const baseColumnNames = InitDtBudgetParts.columnNames();

    // Build yearly columns in the desired order:
    // Qty YEAR, Amount YEAR, then price change types YEAR.
    const orderedYearlyColumns = yearsInScope.flatMap(year => {
        const yearColumns = [
            `Qty ${year}`,
            `Amount ${year}`,
            ...validPriceChangeTypes.map(type => `${type} ${year}`)
        ];
        // Keep only columns that really exist in the calculated table.
        return yearColumns.filter(col => calculatedColumnNames.includes(col));
    });

    // Final column order:
    // first original dtBudgetParts columns,
    // then calculated yearly columns.
    const orderedColumns = [
        ...baseColumnNames.filter(col => calculatedColumnNames.includes(col)),
        ...orderedYearlyColumns
    ];

    // Select columns in the final desired order.
    const orderedCalculatedTable = calculatedTable.select(...orderedColumns);

    // Rebuild helper columns from scratch so _id/_search are always fresh and consistent.
    const indexedCalculatedTable = rebuildIdAndSearchColumnsToTable(orderedCalculatedTable);

    // check that the table only has one row 
    if (indexedCalculatedTable.numRows() > 1) return fail(`Unexpectedly found more than one row for IdDeftaPart ${idDeftaPart} in the calculated table. Please check the source tables for duplicate data.`);
    if (indexedCalculatedTable.numRows() === 0) return fail(`No data found for IdDeftaPart ${idDeftaPart} in the calculated table.`);
    
    return {ok: true, data: indexedCalculatedTable};
};



/**
 * Pure callback to compute the budget management table from already-loaded source tables.
 * This function only returns the Arquero table and does not mutate state or UI.
 */
export async function buildMainBudgetManagementTable(
    dtBudgetPartsTableId,
    dtBudgetPriceTableId,
    dtBudgetPriceChangesAppTableId,
    dtBudgetQtyChangesAppTableId,
    dtBudgetQtyTableId,
    priceChangesTypesTableId,
    tablesStates
){
    const fail = (message) => ({ok: false, error: {message: `Error in [buildMainBudgetManagementTable]: ${message ?? 'Unknown error'}`}});

    // validate the string parameters
    if (!isString(dtBudgetPartsTableId)) return fail(`The dtBudgetPartsTableId parameter must be a string.`);
    if (!isString(dtBudgetPriceTableId)) return fail(`The dtBudgetPriceTableId parameter must be a string.`);
    if (!isString(dtBudgetPriceChangesAppTableId)) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a string.`);
    if (!isString(dtBudgetQtyChangesAppTableId)) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a string.`);
    if (!isString(dtBudgetQtyTableId)) return fail(`The dtBudgetQtyTableId parameter must be a string.`);
    if (!isString(priceChangesTypesTableId)) return fail(`The priceChangesTypesTableId parameter must be a string.`);

    // trim for safety
    dtBudgetPartsTableId = dtBudgetPartsTableId.trim();
    dtBudgetPriceTableId = dtBudgetPriceTableId.trim();
    dtBudgetPriceChangesAppTableId = dtBudgetPriceChangesAppTableId.trim();
    dtBudgetQtyChangesAppTableId = dtBudgetQtyChangesAppTableId.trim();
    dtBudgetQtyTableId = dtBudgetQtyTableId.trim();
    priceChangesTypesTableId = priceChangesTypesTableId.trim();

    // check the length
    if (dtBudgetPartsTableId.length === 0) return fail(`The dtBudgetPartsTableId parameter must be a non-empty string.`);
    if (dtBudgetPriceTableId.length === 0) return fail(`The dtBudgetPriceTableId parameter must be a non-empty string.`);
    if (dtBudgetPriceChangesAppTableId.length === 0) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a non-empty string.`);
    if (dtBudgetQtyChangesAppTableId.length === 0) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a non-empty string.`);
    if (dtBudgetQtyTableId.length === 0) return fail(`The dtBudgetQtyTableId parameter must be a non-empty string.`);
    if (priceChangesTypesTableId.length === 0) return fail(`The priceChangesTypesTableId parameter must be a non-empty string.`);

    // validate the tablesStates
    if (!isObject(tablesStates)) return fail(`The tablesStates parameter must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`The tablesStates.op parameter must be an array.`);

    // check that the id's are in the tablesStates
    let InitDtBudgetParts = tablesStates[dtBudgetPartsTableId];
    let InitDtBudgetPrice = tablesStates[dtBudgetPriceTableId];
    let InitDtBudgetPriceChangesApp = tablesStates[dtBudgetPriceChangesAppTableId];
    let InitDtBudgetQtyChangesApp = tablesStates[dtBudgetQtyChangesAppTableId];
    let InitDtBudgetQty = tablesStates[dtBudgetQtyTableId];
    let InitPriceChangesTypes = tablesStates[priceChangesTypesTableId];

    // check they are aqTables
    if (!isArqueroTable(InitDtBudgetParts)) return fail(`tablesStates.dtBudgetPartsTableId does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetPrice)) return fail(`tablesStates.dtBudgetPriceTableId  does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetPriceChangesApp)) return fail(`tablesStates.dtBudgetPriceChangesAppTableId does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetQtyChangesApp)) return fail(`tablesStates.dtBudgetQtyChangesAppTableId does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitDtBudgetQty)) return fail(`tablesStates.dtBudgetQtyTableId does not correspond to a valid aqTable in the tablesStates.`);
    if (!isArqueroTable(InitPriceChangesTypes)) return fail(`tablesStates.priceChangesTypesTableId does not correspond to a valid aqTable in the tablesStates.`);


    // get the price changes types as an array for later use in the pivot of the price changes by year and type.
    // we need to fill: LTA, TOKEN, TOKEN1, RM, TECHNICAL_MODIF and PRICE_ERROR
    let priceChangesCols;
    let priceChangesTypesColumns = InitPriceChangesTypes.columnNames();
    if (!priceChangesTypesColumns.includes("Type")) return fail(`The priceChangesTypes table must have a column named "Type" with the price changes types for the pivot calculation later.s`);
    if (!priceChangesTypesColumns.includes("IdPriceChangesType")) return fail(`The priceChangesTypes table must have a column named "IdPriceChangesType" with the id of the price changes types to join with the dtBudgetPriceChangesApp table.`);

    // get all the cols.
    priceChangesCols = Object.fromEntries(
        InitPriceChangesTypes.objects().map(d => [d.IdPriceChangesType, d.Type])
    );

    // now we filter the object.
    priceChangesCols = Object.fromEntries(
        Object.entries(priceChangesCols).filter(([key, value]) => priceChangesColsToShowOnBudgetManagementTable.has(value))
    );

    // Convert the configured Set/list of price change columns into an ordered array.
    const configuredPriceChangeTypesInOrder = [...priceChangesColsToShowOnBudgetManagementTable];
    // Keep only the configured price change types that really exist in priceChangesCols.
    const validPriceChangeTypes = configuredPriceChangeTypesInOrder.filter(type =>
        Object.values(priceChangesCols).includes(type)
    );

    // 1. Add Year to Qty table
    // Add a Year column to the monthly quantity table using the Date field.
    const QtyWithYear = InitDtBudgetQty.derive({
        Year: aq.escape(d => new Date(d.Date).getFullYear())
    });
    // Get all years that exist in the quantity table, sorted ascending.
    const yearsInScope = [...new Set(
        QtyWithYear
            .objects()
            .map(d => Number(d.Year))
            .filter(Number.isFinite)
    )].sort((a, b) => a - b);

    // Build the expected yearly Qty column names, e.g. Qty 2026.
    const expectedQtyColumns = yearsInScope.map(year => `Qty ${year}`);
    // Build the expected yearly Amount column names, e.g. Amount 2026.
    const expectedAmountColumns = yearsInScope.map(year => `Amount ${year}`);
    // Build expected yearly price change columns, e.g. LTA 2026, TOKEN 2026, RM 2026.
    const expectedPriceChangeColumns = yearsInScope.flatMap(year =>
        validPriceChangeTypes.map(type => `${type} ${year}`)
    );

    // 2. Qty YEAR columns.
    // Group quantities by IdDeftaParts and pivot Year into columns.
    // Result initially has columns like 2026, 2027, etc.
    const qtyByYearBase = QtyWithYear
        .groupby("IdDeftaParts")
        .pivot("Year", { Qty: d => aq.op.sum(d.Qty) });

    // Rename year columns from 2026 to Qty 2026, etc.
    const qtyByYear = qtyByYearBase.rename(
        Object.fromEntries(
            qtyByYearBase
                .columnNames()
                .filter(col => col !== "IdDeftaParts")
                .map(col => [col, `Qty ${col}`])
        )
    );

    // 3. Get the max price by date.
    // If there are multiple prices for the same part and date, keep only the max price.
    const dtBudgetPriceMax = InitDtBudgetPrice
        .groupby("IdDeftaParts", "Date")
        .rollup({
            Price: d => aq.op.max(d.Price)
        });

    // 4. Join Qty + Price to calculate Amount
    // Join quantities with prices by IdDeftaParts + Date.
    // Then calculate base Amount = Qty * Price.
    const qtyPrice = QtyWithYear
        .join_left(
            dtBudgetPriceMax,
            [["IdDeftaParts", "Date"], ["IdDeftaParts", "Date"]]
        )
        .derive({
            Amount: aq.escape(d => Number(d.Qty || 0) * Number(d.Price || 0))
        });

    // 5. Amount YEAR columns
    // Group calculated Amount by IdDeftaParts and pivot Year into columns.
    const amountByYearBase = qtyPrice.groupby("IdDeftaParts").pivot("Year", { Amount: d => aq.op.sum(d.Amount) });

    // Rename year columns from 2026 to Amount 2026, etc.
    const amountByYear = amountByYearBase.rename(
        Object.fromEntries(
            amountByYearBase
                .columnNames()
                .filter(col => col !== "IdDeftaParts")
                .map(col => [col, `Amount ${col}`])
        )
    );

    // 5. Price changes: LTA, TOKEN, RM, etc.
    // Add Year to price changes.
    // Also normalize the Type column: use d.Type if present, otherwise map IdPriceChangesType to its name.
    const priceChangesWithYear = InitDtBudgetPriceChangesApp
        .derive({
            Year: aq.escape(d => new Date(d.Date).getFullYear()),
            TypeNormalized: aq.escape(d => d.Type || priceChangesCols[d.IdPriceChangesType] || undefined)
        })
        // Keep only price change types configured to be shown.
        .filter(aq.escape(d => validPriceChangeTypes.includes(d.TypeNormalized)));

    // Join quantities with price changes by IdDeftaParts + Date.
    // Then calculate ChangeAmount = Qty * price change Amount.
    const priceChangesJoined = QtyWithYear
        .join_left(
            priceChangesWithYear,
            [["IdDeftaParts", "Date"], ["IdDeftaParts", "Date"]]
        )
        .derive({
            ChangeAmount: aq.escape(d => Number(d.Qty || 0) * Number(d.Amount || 0))
        });

    // After the join:
    // Year_1 = Year from QtyWithYear.
    // Year_2 = Year from priceChangesWithYear.
    // We use Year_1 because QtyWithYear is the main/left table.

    // Remove rows without a valid price change type.
    // Group by part, type, and year.
    // Sum the total ChangeAmount.
    // Create dynamic column names like LTA 2026.
    // Pivot those column names into real columns.
    const priceChangesByYearBase = priceChangesJoined
        .filter(aq.escape(d => d.TypeNormalized != null))
        .groupby("IdDeftaParts", "TypeNormalized", "Year_1")
        .rollup({
            ChangeAmount: d => aq.op.sum(d.ChangeAmount)
        })
        .derive({
            ColumnName: aq.escape(d => `${d.TypeNormalized} ${d.Year_1}`)
        })
        .groupby("IdDeftaParts")
        .pivot("ColumnName", {
            ChangeAmount: d => aq.op.sum(d.ChangeAmount)
        });

    // Ensure all expected price change columns exist.
    // Missing values are converted to 0.
    const priceChangesByYear = expectedPriceChangeColumns.length > 0
        ? priceChangesByYearBase.derive(
            Object.fromEntries(
                expectedPriceChangeColumns.map(col => [col, aq.escape(d => Number(d[col] || 0))])
            )
        )
        : priceChangesByYearBase;

    // 6. Main table starts from dtBudgetParts
    // Start from the main parts table.
    // Add Qty yearly columns.
    // Add Amount yearly columns.
    // Add price change yearly columns.
    const calculatedTableBase = InitDtBudgetParts
        .join_left(qtyByYear, "IdDeftaParts")
        .join_left(amountByYear, "IdDeftaParts")
        .join_left(priceChangesByYear, "IdDeftaParts");

    // Qty columns should be integers.
    const qtyColumnsToInt = expectedQtyColumns;
    // Amount and price change columns should be numeric and default to 0 when missing.
    const numericColumnsToZeroFill = [
        ...expectedAmountColumns,
        ...expectedPriceChangeColumns
    ];

    // Clean calculated numeric columns.
    // Qty columns are truncated to integers.
    // Amount and price change columns are converted to numbers and null/undefined becomes 0.
    const calculatedTable = (qtyColumnsToInt.length + numericColumnsToZeroFill.length) > 0
        ? calculatedTableBase.derive(
            {
                ...Object.fromEntries(
                    qtyColumnsToInt.map(col => [col, aq.escape(d => Math.trunc(Number(d[col] || 0)))])
                ),
                ...Object.fromEntries(
                    numericColumnsToZeroFill.map(col => [col, aq.escape(d => Number(d[col] || 0))])
                )
            }
        )
        : calculatedTableBase;

    // Get all final column names.
    const calculatedColumnNames = calculatedTable.columnNames();
    // Get original dtBudgetParts column names.
    const baseColumnNames = InitDtBudgetParts.columnNames();

    // Build yearly columns in the desired order:
    // Qty YEAR, Amount YEAR, then price change types YEAR.
    const orderedYearlyColumns = yearsInScope.flatMap(year => {
        const yearColumns = [
            `Qty ${year}`,
            `Amount ${year}`,
            ...validPriceChangeTypes.map(type => `${type} ${year}`)
        ];
        // Keep only columns that really exist in the calculated table.
        return yearColumns.filter(col => calculatedColumnNames.includes(col));
    });

    // Final column order:
    // first original dtBudgetParts columns,
    // then calculated yearly columns.
    const orderedColumns = [
        ...baseColumnNames.filter(col => calculatedColumnNames.includes(col)),
        ...orderedYearlyColumns
    ];

    // Select columns in the final desired order.
    let orderedCalculatedTable = calculatedTable.select(...orderedColumns);
    // sort by IdDeftaParts just for the view
    // check that the table has IdDeftaParts column before sorting
    if (!orderedCalculatedTable.columnNames().includes("IdDeftaParts")) {
        return fail(`The calculated table should have the IdDeftaParts column at this point, but it is missing. Please check the previous transformations to ensure IdDeftaParts is not dropped and that the joins are correct.`);
    }
    // sort by the table
    orderedCalculatedTable = orderedCalculatedTable.orderby("IdDeftaParts");


    // Rebuild helper columns from scratch so _id/_search are always fresh and consistent.
    const indexedCalculatedTable = rebuildIdAndSearchColumnsToTable(orderedCalculatedTable);

    return {ok: true, data: indexedCalculatedTable};
};


/**
 * Function to load the main table in the budget management page. 
 * 
 * Function needs the following tables to be generated:
 * - dtBudgetParts
 * - dtBudgetPrice
 * - dtBudgetPriceChangesApp
 * - dtBudgetQtyChangesApp
 * - dtBudgetQty
 * 
 * The output will be a table that will actually be a view of a table with a mutation applied (callback mutation applied).
 * 
 * The function uses de dtBudgetQty to calculate the Qty by year.
 * The function uses the dtBudgetPrice to calculate the Amount by year.
 * The function uses the dtBudgetPriceChangesApp to calculate the price changes by year and type (LTA, TOKEN, RM, etc.).
 * The function uses the dtBudgetParts as the base table and joins the calculated tables to it.
 * 
 * @param {String} dtBudgetPartsTableId id of the dtBudgetParts table in the tablesStates 
 * @param {String} dtBudgetManagementTableId id of the final budget-management table in tablesStates
 * @param {String} dtBudgetPriceTableId id of the dtBudgetPrice table in the tablesStates
 * @param {String} dtBudgetPriceChangesAppTableId id of the dtBudgetPriceChangesApp table in the tablesStates 
 * @param {String} dtBudgetQtyChangesAppTableId id of the dtBudgetQtyChangesApp table in the tablesStates 
 * @param {String} dtBudgetQtyTableId id of the dtBudgetQty table in the tablesStates 
 * @param {String} priceChangesTypesTableId id of the priceChangesTypes table in the tablesStates 
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making. (base initial table free of modifications)
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...) (base initial table free of modifications)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...) (base initial table free of modifications)
 * @param {object} behaviors contains the behaviors of the tables. (base initial table free of modifications)
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable). (base initial table free of modifications)
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu). (base initial table free of modifications)
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones. (base initial table free of modifications)
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options). (base initial table free of modifications)
 * @param {boolean} options[targetTableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true). (base initial table free of modifications)
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true). (base initial table free of modifications)
 * @param {object} options[targetTableId].header options for the header rendering. (base initial table free of modifications)
 * @param {object} options[targetTableId].columnSelector options for the column selector rendering. (base initial table free of modifications)
 * @param {object} options[targetTableId].search options for the search rendering. (base initial table free of modifications)
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export async function loadMainBudgetManagementTable(dtBudgetManagementTableId, dtBudgetPartsTableId, dtBudgetPriceTableId, dtBudgetPriceChangesAppTableId, dtBudgetQtyChangesAppTableId, dtBudgetQtyTableId, priceChangesTypesTableId, tablesStates, tablesInformation, tableData, behaviors, registry, groupId, cssClasses = {}, options = {}){
    // helper for the error handling 
    const fail = (message) => ({ok: false, error: {message: `Error in [loadMainBudgetManagementTable]: ${message?? 'Unknow error'}`}});

    // guard the options parameter 
    options = isObject(options) ? options : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // validate the string parameters
    if (!isString(dtBudgetPartsTableId)) return fail(`The dtBudgetPartsTableId parameter must be a string.`);
    if (!isString(dtBudgetPriceTableId)) return fail(`The dtBudgetPriceTableId parameter must be a string.`);
    if (!isString(dtBudgetPriceChangesAppTableId)) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a string.`);
    if (!isString(dtBudgetQtyChangesAppTableId)) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a string.`);
    if (!isString(dtBudgetQtyTableId)) return fail(`The dtBudgetQtyTableId parameter must be a string.`);
    if (!isString(priceChangesTypesTableId)) return fail(`The priceChangesTypesTableId parameter must be a string.`);

    // trim for safety 
    dtBudgetPartsTableId = dtBudgetPartsTableId.trim();
    dtBudgetPriceTableId = dtBudgetPriceTableId.trim();
    dtBudgetPriceChangesAppTableId = dtBudgetPriceChangesAppTableId.trim();
    dtBudgetQtyChangesAppTableId = dtBudgetQtyChangesAppTableId.trim();
    dtBudgetQtyTableId = dtBudgetQtyTableId.trim();
    priceChangesTypesTableId = priceChangesTypesTableId.trim();

    // check the length
    if (dtBudgetPartsTableId.length === 0) return fail(`The dtBudgetPartsTableId parameter must be a non-empty string.`);
    if (dtBudgetPriceTableId.length === 0) return fail(`The dtBudgetPriceTableId parameter must be a non-empty string.`);
    if (dtBudgetPriceChangesAppTableId.length === 0) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a non-empty string.`);
    if (dtBudgetQtyChangesAppTableId.length === 0) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a non-empty string.`);
    if (dtBudgetQtyTableId.length === 0) return fail(`The dtBudgetQtyTableId parameter must be a non-empty string.`);
    if (priceChangesTypesTableId.length === 0) return fail(`The priceChangesTypesTableId parameter must be a non-empty string.`);

    // validate the tablesStates
    if (!isObject(tablesStates)) return fail(`The tablesStates parameter must be an object.`);
    if (!Array.isArray(tablesStates.op)) return fail(`The tablesStates parameter must be an array.`);

    // validate the tableData
    if (!isObject(tableData)) return fail(`The tableData parameter must be an object.`);
    if (!isObject(tableData.bases)) return fail(`The tableData.bases parameter must be an object.`);
    if (!isObject(tableData.views)) return fail(`The tableData.views parameter must be an object.`);

    // check if dtBudgetManagementTableId already exists in the tablesStates (it must, having been initialised before this call).
    if (!(dtBudgetManagementTableId in tablesStates)) return fail(`The dtBudgetManagement table id "${dtBudgetManagementTableId}" should already exist in the tablesStates.`);
    if (!(`Init${dtBudgetManagementTableId}` in tablesStates)) return fail(`"Init${dtBudgetManagementTableId}" should already exist in the tablesStates.`);

    // check if it is in tableData.bases
    if (!(dtBudgetManagementTableId in tableData.bases)) return fail(`The dtBudgetManagement table id "${dtBudgetManagementTableId}" should already exist in tableData.bases.`);

    // check the behaviors
    if (!isObject(behaviors)) return fail(`The behaviors parameter must be an object.`);
    if (!isObject(registry)) return fail(`The registry parameter must be an object.`);
    if (typeof registry.getGrid !== 'function' || typeof registry.setGrid !== 'function' || typeof registry.destroyGrid !== 'function') return fail(`The registry parameter must have the methods getGrid, setGrid and destroyGrid.`);

    // guard cssClasses
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    // get the container id from the tableData for the base table for the rendering of the loaded table.
    const containerId = tableData.bases[dtBudgetManagementTableId].containerId;

    let orderedCalculatedTable;
    try {
        orderedCalculatedTable = await unwrap(buildMainBudgetManagementTable(
            dtBudgetPartsTableId,
            dtBudgetPriceTableId,
            dtBudgetPriceChangesAppTableId,
            dtBudgetQtyChangesAppTableId,
            dtBudgetQtyTableId,
            priceChangesTypesTableId,
            tablesStates
        ));
    } catch (err) {
        return {
            ok: false,
            error: {
                message: `Error caught in [loadMainBudgetManagementTable]: ${err.message ?? 'while building calculated budget management table.'}`
            }
        };
    }


    // Purge all operations related to the id of the table that is loaded. 
    // When we load a table, we want all the operations related to that table, deleted (the recomputing wouldn't be coherent).
    try{
        unwrapSync(purgeOpsByTableId(tablesStates, dtBudgetManagementTableId, tableData, {has: true, keepLoadOps: true}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error in [manualTableLoadFromQuery]: ${err?.message?? 'Error cleaning operations from the operation buffer before logging new operations'}`
            }
        };
    };

    // initialize the table in tablesStates and log the loading operation in the tablesStates.
    try{
        // log the operation
        // create the opId
        const opId = tablesStates.getOpCounter();
        // validate if it is a number
        if (!isNumeric(opId)) return fail("generated opId is not a number.");

        // Keep a replayable load op bound to this callback and concrete arguments.
        const callbackArgs = [
            dtBudgetPartsTableId,
            dtBudgetPriceTableId,
            dtBudgetPriceChangesAppTableId,
            dtBudgetQtyChangesAppTableId,
            dtBudgetQtyTableId,
            priceChangesTypesTableId,
            tablesStates
        ];

        const op = loadOperations.makeLoadOperationFromCallback(
            groupId,
            opId,
            dtBudgetManagementTableId,
            containerId,
            buildMainBudgetManagementTable,
            callbackArgs
        );
        if (op && Number.isFinite(op.opId)) tablesStates.op.push(op); 

        // upload the tablesStates
        tablesStates[dtBudgetManagementTableId] = orderedCalculatedTable;
        tablesStates[`Init${dtBudgetManagementTableId}`] = typeof orderedCalculatedTable.reify === "function" ? orderedCalculatedTable.reify() : orderedCalculatedTable;
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [loadMainBudgetManagementTable]: ${err.message ?? 'Error while initializing the table in tablesStates.'}`
            }
        }
    }

    // Rendering. 
    try{

        // destroy the grid before rendering a new grid to the container
        // utils.unwrapSync(registry.destroyGrid(tableId));
        unwrapSync(gridRegistryHelpers.destroyGridsFromBaseTable(dtBudgetManagementTableId, tableData, registry));

        // render base table grid
        unwrapSync(renderCallbacks.renderGridToContainer(orderedCalculatedTable, containerId, dtBudgetManagementTableId, tableData,registry, options));

        // render it´s derived views  (If it doesen't have nothing will happen)
        unwrapSync(renderCallbacks.renderDerivedViewsForBaseTable({baseTable: orderedCalculatedTable, baseTableId: dtBudgetManagementTableId, operationBuffer: tablesStates.op, tableData, registry, cssClasses, options})); 
        
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickLoadFromExcel]: ${err?.message?? `Error rendering the base table to its containerId "${containerId}" and the derived views.`}` 
            }
        }; 
    }


    // init the table UI 
    try{
        // use the initTableUI helper function to initialize the tableUI with the default options for the budget management table.
        await unwrap(initTableUI({tableId: dtBudgetManagementTableId, containerTableId: containerId, tablesStates, tablesInformation, tableData, baseTableId: dtBudgetManagementTableId, registry, behaviors, options}));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [loadMainBudgetManagementTable]: ${err.message ?? 'Error while initializing the table UI.'}`
            }
        }
    }

    try{
        unwrapSync(renderSummary(groupId, orderedCalculatedTable, tablesStates, tableData, {
            containerId: "summaryTotalsdtBudgetManagement",
            bodyId: "summaryTotalsBodydtBudgetManagement",
            headerText: "Totals"
        }));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadMainBudgetManagementTable]: ${err.message ?? 'Error while rendering the summary totals.'}`
            }
        }
    }

    // Run page-specific after-load hooks once the fresh grid and derived views
    // are available, so graph hooks can read the current rendered data.
    try{
        await unwrap(runTableHooks(options, dtBudgetManagementTableId, "afterTableLoading", {
            table: orderedCalculatedTable,
            loadedTable: orderedCalculatedTable,
            [dtBudgetManagementTableId]: orderedCalculatedTable,
            groupId,
            tablesStates,
            tablesInformation,
            tableData,
            behaviors,
            registry,
            cssClasses,
            options
        }));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadMainBudgetManagementTable]: ${err.message ?? 'Error while running afterTableLoading hooks.'}`
            }
        }
    }

    // return ok true if all went good.
    return { ok: true};
}   
    

/**
 * Load the dtBudgetParts table for the editing in the budget management page. This table is the base for the main table in the budget management page, so it needs to be loaded before loading the main table.
 * 
 * @param {String|Numeric} budgetScenarioId id of the budget scenario for which we want to load the parts.
 * @param {String} dtBudgetPartsTableId id of the dtBudgetParts table in the tablesStates where we want to load the data. This table should be already initialized in the tablesStates with an empty aqTable with the correct columns for the loading to work.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...) 
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu). 
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[targetTableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[targetTableId].header options for the header rendering.
 * @param {object} options[targetTableId].columnSelector options for the column selector rendering.
 * @param {object} options[targetTableId].search options for the search rendering.
 * @returns 
 */
export async function loadDtBudgetParts(budgetScenarioId, dtBudgetPartsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    // helper for the error handling 
    const fail = (message) => ({ok: false, error: {message: `Error in [loadDtBudgetParts]: ${message?? 'Unknow error'}`}});

    // guard the options parameter 
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // check budgetScenarioId
    try{
        if (!isNumeric(budgetScenarioId)) budgetScenarioId = Number(budgetScenarioId);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetParts]: ${err.message ?? 'Unknown error validating the budgetScenarioId parameter.'}`
            }
        };
    };

    // NOTE: no need for more validations cause manualDatabaseLoadFromQuery will do them for me.

    // args check    
    if (!isString(dtBudgetPartsTableId)) return fail(`The dtBudgetPartsTableId parameter must be a string.`);
    // trim for safety
    dtBudgetPartsTableId = dtBudgetPartsTableId.trim();
    // check the length
    if (dtBudgetPartsTableId.length === 0) return fail(`The dtBudgetPartsTableId parameter must be a non-empty string.`);

    // get the queryParams for the table loading
    let queryParams;
    // wrap the query operation in a try catch to catch any possible error in the query building.
    try{
        // get the query params 
        queryParams = unwrapSync(budgetScenarioLoadQueryWrappers.getDtBudgetPartsQueryParams(budgetScenarioId));
        // check the queryParams
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the dtBudgetParts table are not valid. Please check the getDtBudgetPartsQueryParams function for more details.`);

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetParts]: ${err.message ?? 'Unknown error while building the query parameters for loading the dtBudgetParts table.'}`
            }
        }; 
    };

    // load the table using the function loadTableFromQuery 
    try{
        // call the helper for the manual database loader and it will do everything for us.
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'dtBudgetPartsTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, dtBudgetPartsTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [loadDtBudgetParts]: ${err.message ?? 'Unknown error while loading the dtBudgetParts table.'}`
            }
        }
    }

    console.log(`Table with id ${dtBudgetPartsTableId} loaded successfully with the data for budget scenario id ${budgetScenarioId}.`);
    console.log(tablesStates[dtBudgetPartsTableId]);
        
    return {ok: true};
}


/**
 * Load the dtBudgetQty table for the editing flow in the budget management page.
 *
 * @param {String|Numeric} budgetScenarioId id of the budget scenario for which we want to load the quantity rows.
 * @param {String} dtBudgetQtyTableId id of the dtBudgetQty table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export async function loadDtBudgetQty(budgetScenarioId, dtBudgetQtyTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const fail = (message) => ({ok: false, error: {message: `Error in [loadDtBudgetQty]: ${message?? 'Unknow error'}`}});

    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // validate budget scenario id
    try{
        if (!isNumeric(budgetScenarioId)) budgetScenarioId = Number(budgetScenarioId);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetQty]: ${err.message ?? 'Unknown error validating the budgetScenarioId parameter.'}`
            }
        };
    };

    // validate table id
    if (!isString(dtBudgetQtyTableId)) return fail(`The dtBudgetQtyTableId parameter must be a string.`);
    dtBudgetQtyTableId = dtBudgetQtyTableId.trim();
    if (dtBudgetQtyTableId.length === 0) return fail(`The dtBudgetQtyTableId parameter must be a non-empty string.`);

    // build and validate query params
    let queryParams;
    try{
        queryParams = unwrapSync(budgetScenarioLoadQueryWrappers.getDtBudgetQuantityQueryParams(budgetScenarioId));
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the dtBudgetQty table are not valid. Please check the getDtBudgetQuantityQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetQty]: ${err.message ?? 'Unknown error while building the query parameters for loading the dtBudgetQty table.'}`
            }
        };
    };

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'dtBudgetQtyTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, dtBudgetQtyTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetQty]: ${err.message ?? 'Unknown error while loading the dtBudgetQty table.'}`
            }
        }
    }

    return {ok: true};
}


/**
 * Load the dtBudgetPrice table for the editing flow in the budget management page.
 *
 * @param {String|Numeric} budgetScenarioId id of the budget scenario for which we want to load the price rows.
 * @param {String} dtBudgetPriceTableId id of the dtBudgetPrice table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export async function loadDtBudgetPrice(budgetScenarioId, dtBudgetPriceTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const fail = (message) => ({ok: false, error: {message: `Error in [loadDtBudgetPrice]: ${message?? 'Unknow error'}`}});

    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // validate budget scenario id
    try{
        if (!isNumeric(budgetScenarioId)) budgetScenarioId = Number(budgetScenarioId);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetPrice]: ${err.message ?? 'Unknown error validating the budgetScenarioId parameter.'}`
            }
        };
    };

    // validate table id
    if (!isString(dtBudgetPriceTableId)) return fail(`The dtBudgetPriceTableId parameter must be a string.`);
    dtBudgetPriceTableId = dtBudgetPriceTableId.trim();
    if (dtBudgetPriceTableId.length === 0) return fail(`The dtBudgetPriceTableId parameter must be a non-empty string.`);

    // build and validate query params
    let queryParams;
    try{
        queryParams = unwrapSync(budgetScenarioLoadQueryWrappers.getBudgetPriceQueryParams(budgetScenarioId));
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the dtBudgetPrice table are not valid. Please check the getBudgetPriceQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetPrice]: ${err.message ?? 'Unknown error while building the query parameters for loading the dtBudgetPrice table.'}`
            }
        };
    };

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'dtBudgetPriceTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, dtBudgetPriceTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetPrice]: ${err.message ?? 'Unknown error while loading the dtBudgetPrice table.'}`
            }
        }
    }

    return {ok: true};
}


/**
 * Load the dtBudgetPriceChangesApp table for the editing flow in the budget management page.
 *
 * @param {String|Numeric} budgetScenarioId id of the budget scenario for which we want to load the applied price changes rows.
 * @param {String} dtBudgetPriceChangesAppTableId id of the dtBudgetPriceChangesApp table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export async function loadDtBudgetPriceChangesApp(budgetScenarioId, dtBudgetPriceChangesAppTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const fail = (message) => ({ok: false, error: {message: `Error in [loadDtBudgetPriceChangesApp]: ${message?? 'Unknow error'}`}});

    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // validate budget scenario id
    try{
        if (!isNumeric(budgetScenarioId)) budgetScenarioId = Number(budgetScenarioId);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetPriceChangesApp]: ${err.message ?? 'Unknown error validating the budgetScenarioId parameter.'}`
            }
        };
    };

    // validate table id
    if (!isString(dtBudgetPriceChangesAppTableId)) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a string.`);
    dtBudgetPriceChangesAppTableId = dtBudgetPriceChangesAppTableId.trim();
    if (dtBudgetPriceChangesAppTableId.length === 0) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a non-empty string.`);

    // build and validate query params
    let queryParams;
    try{
        queryParams = unwrapSync(budgetScenarioLoadQueryWrappers.getDtBudgetPriceChangesAppQueryParams(budgetScenarioId));
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the dtBudgetPriceChangesApp table are not valid. Please check the getDtBudgetPriceChangesAppQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetPriceChangesApp]: ${err.message ?? 'Unknown error while building the query parameters for loading the dtBudgetPriceChangesApp table.'}`
            }
        };
    };

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'dtBudgetPriceChangesAppTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, dtBudgetPriceChangesAppTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetPriceChangesApp]: ${err.message ?? 'Unknown error while loading the dtBudgetPriceChangesApp table.'}`
            }
        }
    }

    return {ok: true};
}


/**
 * Load the dtBudgetQtyChangesApp table for the editing flow in the budget management page.
 *
 * @param {String|Numeric} budgetScenarioId id of the budget scenario for which we want to load the applied quantity changes rows.
 * @param {String} dtBudgetQtyChangesAppTableId id of the dtBudgetQtyChangesApp table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export async function loadDtBudgetQtyChangesApp(budgetScenarioId, dtBudgetQtyChangesAppTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const fail = (message) => ({ok: false, error: {message: `Error in [loadDtBudgetQtyChangesApp]: ${message?? 'Unknow error'}`}});

    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // validate budget scenario id
    try{
        if (!isNumeric(budgetScenarioId)) budgetScenarioId = Number(budgetScenarioId);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetQtyChangesApp]: ${err.message ?? 'Unknown error validating the budgetScenarioId parameter.'}`
            }
        };
    };

    // validate table id
    if (!isString(dtBudgetQtyChangesAppTableId)) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a string.`);
    dtBudgetQtyChangesAppTableId = dtBudgetQtyChangesAppTableId.trim();
    if (dtBudgetQtyChangesAppTableId.length === 0) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a non-empty string.`);

    // build and validate query params
    let queryParams;
    try{
        queryParams = unwrapSync(budgetScenarioLoadQueryWrappers.getDtBudgetQuantityChangesAppQueryParams(budgetScenarioId));
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the dtBudgetQtyChangesApp table are not valid. Please check the getDtBudgetQuantityChangesAppQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetQtyChangesApp]: ${err.message ?? 'Unknown error while building the query parameters for loading the dtBudgetQtyChangesApp table.'}`
            }
        };
    };

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'dtBudgetQtyChangesAppTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, dtBudgetQtyChangesAppTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadDtBudgetQtyChangesApp]: ${err.message ?? 'Unknown error while loading the dtBudgetQtyChangesApp table.'}`
            }
        }
    }

    return {ok: true};
}


/**
 * Load the price changes types lookup table used by budget management.
 *
 * @param {String} priceChangesTypesTableId id of the price changes types table in tablesStates where we want to load the data.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tableData object that carries the hierarchical from the tables (which ones are bases, which ones are views...)
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...)
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic options.
 * @returns {{ok: true} | {ok: false, error: {message: String}}}
 */
export async function loadPriceChangesTypes(priceChangesTypesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses = {}, options = {}){
    const fail = (message) => ({ok: false, error: {message: `Error in [loadPriceChangesTypes]: ${message?? 'Unknow error'}`}});

    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // validate table id
    if (!isString(priceChangesTypesTableId)) return fail(`The priceChangesTypesTableId parameter must be a string.`);
    priceChangesTypesTableId = priceChangesTypesTableId.trim();
    if (priceChangesTypesTableId.length === 0) return fail(`The priceChangesTypesTableId parameter must be a non-empty string.`);

    // build and validate query params
    let queryParams;
    try{
        queryParams = unwrapSync(genericQueryWrappers.getPriceChangesTypesQueryParams());
        if (!isValidQueryParams(queryParams)) return fail(`The query parameters generated for loading the price changes types table are not valid. Please check the getPriceChangesTypesQueryParams function for more details.`);
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadPriceChangesTypes]: ${err.message ?? 'Unknown error while building the query parameters for loading the price changes types table.'}`
            }
        };
    };

    // execute the common database load callback
    try{
        // manualDatabaseLoadFromQuery will load the data into the tablesStates and remove previous operations related to the table with 'priceChangesTypesTableId' as table id.
        await unwrap(manualDatabaseLoadFromQuery(queryParams, priceChangesTypesTableId, tablesStates, tableData, tablesInformation, behaviors, registry, groupId, cssClasses, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadPriceChangesTypes]: ${err.message ?? 'Unknown error while loading the price changes types table.'}`
            }
        }
    }

    return {ok: true};
}



/**
 * Orchestrator that loads all budget management tables in a fixed order.
 * Each step is wrapped in its own try/catch so a failure in one step surfaces clearly
 * without masking subsequent ones.
 *
 * Load order:
 * 1) loadPriceChangesTypes
 * 2) loadDtBudgetQtyChangesApp
 * 3) loadDtBudgetPriceChangesApp
 * 4) loadDtBudgetPrice
 * 5) loadDtBudgetQty
 * 6) loadDtBudgetParts
 * 7) loadMainBudgetManagementTable
 *
 * @param {String|Numeric} budgetScenarioId id of the budget scenario to load data for.
 * @param {String} dtBudgetManagementTableId id of the main budget management (view) table in the tablesStates.
 * @param {String} dtBudgetPartsTableId id of the dtBudgetParts table in the tablesStates.
 * @param {String} dtBudgetPriceTableId id of the dtBudgetPrice table in the tablesStates.
 * @param {String} dtBudgetPriceChangesAppTableId id of the dtBudgetPriceChangesApp table in the tablesStates.
 * @param {String} dtBudgetQtyChangesAppTableId id of the dtBudgetQtyChangesApp table in the tablesStates.
 * @param {String} dtBudgetQtyTableId id of the dtBudgetQty table in the tablesStates.
 * @param {String} priceChangesTypesTableId id of the PriceChangesTypes lookup table in the tablesStates.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...).
 * @param {object} tableData object that carries the hierarchical data from the tables (which ones are bases, which ones are views...).
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {String} groupId id assigned by the caller for all operations registered by this grouped load.
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} options[targetTableId] object with specific options for the targetTableId (if not provided, it will use the default values for the options).
 * @param {boolean} options[targetTableId].showLoadDialogs boolean to indicate if we want to show loading dialogs or not (default: true).
 * @param {boolean} options[targetTableId].showChangeDialogs boolean to indicate if we want to show change/update dialogs or not (default: true).
 * @param {object} options[targetTableId].header options for the header rendering.
 * @param {object} options[targetTableId].columnSelector options for the column selector rendering.
 * @param {object} options[targetTableId].search options for the search rendering.
 * @returns {Promise<{ok: boolean, error?: {message: string}}>} resolves with {ok: true} on full success, or {ok: false, error} on the first failure.
 */
export async function loadAllTables(
    budgetScenarioId,
    dtBudgetManagementTableId,
    dtBudgetPartsTableId,
    dtBudgetPriceTableId,
    dtBudgetPriceChangesAppTableId,
    dtBudgetQtyChangesAppTableId,
    dtBudgetQtyTableId,
    priceChangesTypesTableId,
    tablesStates,
    tablesInformation,
    tableData,
    behaviors,
    registry,
    groupId,
    cssClasses = {},
    options = {}
){
    const fail = (message) => ({ok: false, error: {message: `Error in [loadAllTables]: ${message ?? 'Unknown error'}`}});

    // guard optional parameters
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    // guard the budgetScenarioId.
    try{
        if (!isNumeric(budgetScenarioId)) budgetScenarioId = Number(budgetScenarioId);
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [loadAllTables]: ${err.message ?? 'Error converting the budgetScenarioId into a valid format.'}`
            }
        }
    }

    // check the tableIds
    if (!isString(dtBudgetManagementTableId)) return fail(`The dtBudgetManagementTableId parameter must be a string.`);
    if (!isString(dtBudgetPartsTableId)) return fail(`The dtBudgetPartsTableId parameter must be a string.`);
    if (!isString(dtBudgetPriceTableId)) return fail(`The dtBudgetPriceTableId parameter must be a string.`);
    if (!isString(dtBudgetPriceChangesAppTableId)) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a string.`);
    if (!isString(dtBudgetQtyChangesAppTableId)) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a string.`);
    if (!isString(dtBudgetQtyTableId)) return fail(`The dtBudgetQtyTableId parameter must be a string.`);
    if (!isString(priceChangesTypesTableId)) return fail(`The priceChangesTypesTableId parameter must be a string.`);

    // trim for safety
    dtBudgetManagementTableId = dtBudgetManagementTableId.trim();
    dtBudgetPartsTableId = dtBudgetPartsTableId.trim();
    dtBudgetPriceTableId = dtBudgetPriceTableId.trim();
    dtBudgetPriceChangesAppTableId = dtBudgetPriceChangesAppTableId.trim();
    dtBudgetQtyChangesAppTableId = dtBudgetQtyChangesAppTableId.trim();
    dtBudgetQtyTableId = dtBudgetQtyTableId.trim();
    priceChangesTypesTableId = priceChangesTypesTableId.trim();

    // check the length 
    if (dtBudgetManagementTableId.length === 0) return fail(`The dtBudgetManagementTableId parameter must be a non-empty string.`);
    if (dtBudgetPartsTableId.length === 0) return fail(`The dtBudgetPartsTableId parameter must be a non-empty string.`);
    if (dtBudgetPriceTableId.length === 0) return fail(`The dtBudgetPriceTableId parameter must be a non-empty string.`);
    if (dtBudgetPriceChangesAppTableId.length === 0) return fail(`The dtBudgetPriceChangesAppTableId parameter must be a non-empty string.`);
    if (dtBudgetQtyChangesAppTableId.length === 0) return fail(`The dtBudgetQtyChangesAppTableId parameter must be a non-empty string.`);
    if (dtBudgetQtyTableId.length === 0) return fail(`The dtBudgetQtyTableId parameter must be a non-empty string.`);
    if (priceChangesTypesTableId.length === 0) return fail(`The priceChangesTypesTableId parameter must be a non-empty string.`);

    // check objects
    if (!isObject(tablesStates)) return fail(`The tablesStates parameter must be an object.`);
    if (!isObject(tableData)) return fail(`The tableData parameter must be an object.`);
    if (!isObject(tablesInformation)) return fail(`The tablesInformation parameter must be an object.`);
    if (!isObject(behaviors)) return fail(`The behaviors parameter must be an object.`);
    if (!isObject(registry)) return fail(`The registry parameter must be an object.`);

    // specific checks for tablesStates (it should have the table ids as properties and also the Init{tableId} properties)
    if (!Array.isArray(tablesStates.op)) return fail(`The tablesStates object must have a property "op" which is an array to store the stack of operations.`);

    // check the tablesStates for the table ids
    if (!(dtBudgetManagementTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the dtBudgetManagementTableId parameter.`);
    if (!(dtBudgetPartsTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the dtBudgetPartsTableId parameter.`);
    if (!(dtBudgetPriceTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the dtBudgetPriceTableId parameter.`);
    if (!(dtBudgetPriceChangesAppTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the dtBudgetPriceChangesAppTableId parameter.`);
    if (!(dtBudgetQtyChangesAppTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the dtBudgetQtyChangesAppTableId parameter.`);
    if (!(dtBudgetQtyTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the dtBudgetQtyTableId parameter.`);
    if (!(priceChangesTypesTableId in tablesStates)) return fail(`The tablesStates object must have a property with the name of the priceChangesTypesTableId parameter.`);

    if (!(`Init${dtBudgetManagementTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${dtBudgetManagementTableId}.`);
    if (!(`Init${dtBudgetPartsTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${dtBudgetPartsTableId}.`);
    if (!(`Init${dtBudgetPriceTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${dtBudgetPriceTableId}.`);
    if (!(`Init${dtBudgetPriceChangesAppTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${dtBudgetPriceChangesAppTableId}.`);
    if (!(`Init${dtBudgetQtyChangesAppTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${dtBudgetQtyChangesAppTableId}.`);
    if (!(`Init${dtBudgetQtyTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${dtBudgetQtyTableId}.`);
    if (!(`Init${priceChangesTypesTableId}` in tablesStates)) return fail(`The tablesStates object must have a property with the name Init${priceChangesTypesTableId}.`);
    
    // specific table data checks
    if (!(`bases`) in tableData) return fail(`The tableData object must have a property "bases" which is an array with the ids of the base tables.`);
    if (!(`views`) in tableData) return fail(`The tableData object must have a property "views" which is an array with the ids of the views tables.`);

    // specific tablesInformation checks 
    if (typeof registry.setGrid !== 'function') return fail(`The registry object must have a function "setGrid".`);
    if (typeof registry.getGrid !== 'function') return fail(`The registry object must have a function "getGrid".`);
    if (typeof registry.destroyGrid !== 'function') return fail(`The registry object must have a function "destroyGrid".`);
    

    // 1) loadPriceChangesTypes
    try{
        await unwrap(loadPriceChangesTypes(
            priceChangesTypesTableId,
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
        return fail(`Step 1 [loadPriceChangesTypes] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    // 2) loadDtBudgetQtyChangesApp
    try{
        await unwrap(loadDtBudgetQtyChangesApp(
            budgetScenarioId,
            dtBudgetQtyChangesAppTableId,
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
        return fail(`Step 2 [loadDtBudgetQtyChangesApp] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    // 3) loadDtBudgetPriceChangesApp
    try{
        await unwrap(loadDtBudgetPriceChangesApp(
            budgetScenarioId,
            dtBudgetPriceChangesAppTableId,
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
        return fail(`Step 3 [loadDtBudgetPriceChangesApp] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    // 4) loadDtBudgetPrice
    try{
        await unwrap(loadDtBudgetPrice(
            budgetScenarioId,
            dtBudgetPriceTableId,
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
        return fail(`Step 4 [loadDtBudgetPrice] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    // 5) loadDtBudgetQty
    try{
        await unwrap(loadDtBudgetQty(
            budgetScenarioId,
            dtBudgetQtyTableId,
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
        return fail(`Step 5 [loadDtBudgetQty] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    // 6) loadDtBudgetParts
    try{
        await unwrap(loadDtBudgetParts(
            budgetScenarioId,
            dtBudgetPartsTableId,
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
        return fail(`Step 6 [loadDtBudgetParts] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    // 7) loadMainBudgetManagementTable
    try{
        await unwrap(loadMainBudgetManagementTable(
            dtBudgetManagementTableId,
            dtBudgetPartsTableId,
            dtBudgetPriceTableId,
            dtBudgetPriceChangesAppTableId,
            dtBudgetQtyChangesAppTableId,
            dtBudgetQtyTableId,
            priceChangesTypesTableId,
            tablesStates,
            tablesInformation,
            tableData,
            behaviors,
            registry,
            groupId,
            cssClasses,
            options
        ));
    }catch(err){
        return fail(`Step 7 [loadMainBudgetManagementTable] failed: ${err?.message ?? 'Unknown error.'}`);
    }

    console.log('PRINT dtBudgetManagementTable');
    console.log(tablesStates[dtBudgetManagementTableId]);

    return {ok: true};
}


/**
 * Callback used by the budget scenario selector to load all budget management tables.
 *
 * The callback mirrors the DOM/event handling flow used by the budget price setting page:
 * it stops the click event, resolves the clicked dropdown option, reads its text content,
 * and then delegates the actual table loading to loadAllTables.
 *
 * The textContent-specific mapping from the clicked option to the final budgetScenarioId is
 * intentionally left as a placeholder so it can be customized without changing the loading flow.
 *
 * @param {MouseEvent} e click event triggered from the field input dropdown option.
 * @param {String|Numeric} budgetScenarioId id of the budget scenario whose tables should be loaded.
 * @param {String} dtBudgetManagementTableId id of the main budget management table in tablesStates.
 * @param {String} dtBudgetPartsTableId id of the dtBudgetParts table in tablesStates.
 * @param {String} dtBudgetPriceTableId id of the dtBudgetPrice table in tablesStates.
 * @param {String} dtBudgetPriceChangesAppTableId id of the dtBudgetPriceChangesApp table in tablesStates.
 * @param {String} dtBudgetQtyChangesAppTableId id of the dtBudgetQtyChangesApp table in tablesStates.
 * @param {String} dtBudgetQtyTableId id of the dtBudgetQty table in tablesStates.
 * @param {String} priceChangesTypesTableId id of the price changes types lookup table in tablesStates.
 * @param {String} budgetScenariosTableId id of the budget scenarios table in tablesStates.
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...).
 * @param {object} tableData object that carries the hierarchical data from the tables (which ones are bases, which ones are views...).
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain the table-specific options like showLoadDialogs, showChangeDialogs and also general ones.
 * @param {Object} cfg object that can contain additional configuration options of the field input to which we are assigning the callback.
 * @param {Object} cfg.render contains the information related to the rendering of the field input.
 * @param {Object} cfgRenderBudgetScenarioState configuration object specific for the rendering of the budget scenario selector state (passed to the event callbacks via closure, so it can be used to keep track of the current selected scenario, for example).
 * @param {Object} cfgRenderBudgetScenarioState.elementId this is an example of a property that can be included in the cfgRenderBudgetScenarioState to keep track of the current selected scenario. The actual properties and structure of cfgRenderBudgetScenarioState are not defined beforehand, so it can be customized as needed and used in the event callbacks.
 * @param {Object} cfgRenderBudgetScenarioState.classes this is another example of a property that can be included in the cfgRenderBudgetScenarioState to keep track of the CSS classes applied to the input field. Like elementId, the actual properties and structure of cfgRenderBudgetScenarioState are not defined beforehand and can be customized as needed.
 * @param {String[]} cfgRenderBudgetScenarioState.classes.OPEN array with the classes for the OPEN selector.
 * @param {String[]} cfgRenderBudgetScenarioState.classes.CLOSED array with the classes for the CLOSED selector.
 * @param {String} groupId id assigned by the caller/binder for atomic operation logging.
 * 
 * @returns {Promise<{ok: boolean, error?: {message: string}}>} resolves with the result returned by loadAllTables.
 */
export async function onClickBudgetManagementFieldInputSelector(e, dtBudgetManagementTableId, dtBudgetPartsTableId, dtBudgetPriceTableId, dtBudgetPriceChangesAppTableId, dtBudgetQtyChangesAppTableId, dtBudgetQtyTableId, priceChangesTypesTableId, budgetScenariosTableId, tablesStates, tablesInformation, tableData, behaviors, registry, groupId, cssClasses = {}, options = {}, cfg = {}, cfgRenderBudgetScenarioState = {}){
    // helper for the failing 
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickBudgetManagementFieldInputSelector]: ${msg ?? 'Unknown error.'}`}});

    // stop default behavior and bubbling if we are handling a DOM event.
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    // check that tablesStates has the 'idBudget' as a variable (we need to store globally somwehere).
    if (!('idBudget' in tablesStates)) return fail(`The tablesStates object must have a property "idBudget" to store the current selected budget scenario id.`);

    // get the target element.
    const target = e?.currentTarget ?? e?.target;
    if (!target || !(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // guard the arguments that can have a predefined value
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};         // contains additional configuration options of the field input
    cfg.render = isObject(cfg.render) ? cfg.render : {}; // contains the information related to the rendering of the field input.
    cfgRenderBudgetScenarioState = isObject(cfgRenderBudgetScenarioState) ? cfgRenderBudgetScenarioState : {}; // contains the configuration specific for the rendering of the budget scenario selector state (passed to the event callbacks via closure, so it can be used to keep track of the current selected scenario, for example).
    cfgRenderBudgetScenarioState.classes = isObject(cfgRenderBudgetScenarioState.classes) ? cfgRenderBudgetScenarioState.classes : {}; // contains the classes for the different states of the budget scenario selector (OPEN, CLOSED, etc...).

    // get selector configs from cfg.render (no hardcoded selectors).
    let {
        fieldInputDropdownButton = {},
        fieldInputDropdownSelectBox = {}
    } = cfg.render ?? {}; 
    
    // guard selector config objects
    fieldInputDropdownButton = isObject(fieldInputDropdownButton) ? fieldInputDropdownButton : {};
    fieldInputDropdownSelectBox = isObject(fieldInputDropdownSelectBox) ? fieldInputDropdownSelectBox : {};

    // build selectors from cfg.render classes.
    const buildClassSelector = (classes, label) => {
        const validClasses = Array.isArray(classes)
            ? classes
                .filter(className => isNonEmptyString(className))
                .map(className => className.trim())
                .filter(className => className.length > 0)
            : [];
        if (validClasses.length === 0) return fail(`cfg.render.${label}.classes must contain at least one non-empty class name.`);
        return `.${validClasses.join(".")}`;
    };

    // helper to build class selectors from cfg.render and validate them.
    const dropdownButtonSelector = buildClassSelector(fieldInputDropdownButton.classes, "fieldInputDropdownButton");
    if (!isString(dropdownButtonSelector)) return dropdownButtonSelector;

    const selectBoxSelector = buildClassSelector(fieldInputDropdownSelectBox.classes, "fieldInputDropdownSelectBox");
    if (!isString(selectBoxSelector)) return selectBoxSelector;

    // find the closest selectbox and then the closest button inside/above it.
    const clickedSelectBox = target.closest(selectBoxSelector);
    if (!(clickedSelectBox instanceof HTMLElement)) return fail(`Could not resolve the dropdown selectbox using selector "${selectBoxSelector}".`);

    // get the clicked button.
    const clickedButton = clickedSelectBox.closest(dropdownButtonSelector) || clickedSelectBox.querySelector(dropdownButtonSelector);
    if (!(clickedButton instanceof HTMLElement)) return fail(`Could not resolve the dropdown option button using selector "${dropdownButtonSelector}".`);
    if (!(clickedButton instanceof HTMLButtonElement)) return fail("Resolved dropdown option element is not a button.");

    // get the budgetScenarios table
    const budgetScenariosTable = tablesStates[budgetScenariosTableId];
    if (!isArqueroTable(budgetScenariosTable)) return fail(`Could not find the budget scenarios table in tablesStates using the provided budgetScenariosTableId "${budgetScenariosTableId}".`);

    // get and validate the textcontent from the resolved button.
    let clickedTextContent = clickedButton.textContent;
    if (!isString(clickedTextContent)) return fail("textContent of the clicked dropdown button is not a string.");
    clickedTextContent = clickedTextContent.trim();
    if (clickedTextContent.length === 0) return fail("textContent of the clicked dropdown button is an empty string.");

    // parse the budget scenario id from labels in the shape "${idBudget} ${Name}".
    let budgetScenarioId;
    try{
        // check that the budgetScenario is valid. (returns the captured group that should be the idBudget).
        const budgetScenarioMatch = clickedTextContent.match(/^([+-]?\d+(?:\.\d+)?)/);
        if (!budgetScenarioMatch) return fail(`Could not parse a numeric budgetScenarioId from "${clickedTextContent}".`);

        // try to convert to numeric
        budgetScenarioId = Number(budgetScenarioMatch[1]);

        // set the budgetScenarioId to the tablesStates
        tablesStates.idBudget = budgetScenarioId;

        // if not possible to convert to numeric, fail
        if (!isNumeric(budgetScenarioId)) return fail("Parsed budgetScenarioId is not numeric.");
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [loadingCallbackBudgetManagementForFieldInputSelectors]: ${err?.message ?? 'Error converting the budgetScenarioId into a valid format.'}`
            }
        }
    };

    // get if the scenario is open or closed from the budgetScenariosTable in tablesStates.
    try{
        const scenarioRow = budgetScenariosTable.filter(aq.escape(row => row.IdBudget === budgetScenarioId));
        if (scenarioRow.numRows() === 0) return fail(`Could not find a row in the budget scenarios table with IdBudget equal to the parsed budgetScenarioId ${budgetScenarioId}.`);
        if (scenarioRow.numRows() > 1) return fail(`Multiple rows found in the budget scenarios table with IdBudget equal to the parsed budgetScenarioId ${budgetScenarioId}. IdBudget should be unique.`);

        if (!scenarioRow.columnNames().includes('IdStatusType')) return fail(`The budget scenarios table must have a column named "IdStatusType" to determine if the scenario is open or closed.`);
        const idStatusType = scenarioRow.objects()[0]['IdStatusType'];
        
        if (!VALID_BUDGET_SCENARIO_STATUS_TYPES.has(idStatusType)) return fail(`Invalid IdStatusType "${idStatusType}" found in the budget scenarios table for the selected scenario. Found IdStatusType should be one of ${Array.from(VALID_BUDGET_SCENARIO_STATUS_TYPES).join(", ")}.`);

        if (idStatusType === 1){
            tablesStates.isScenarioOpen = true;
        } else {
            tablesStates.isScenarioOpen = false;
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickBudgetManagementFieldInputSelector]: ${err?.message ?? 'Error while determining if the selected budget scenario is open or closed.'}`
            }
        };
    }; 

    if (!isNonEmptyString(groupId)) return fail("groupId must be a non-empty string.");
    groupId = groupId.trim();

    try{
        console.log(`Loading tables for budget scenario id ${budgetScenarioId}...`);
        // load all the tables.
        await unwrap(loadAllTables(
            budgetScenarioId,
            dtBudgetManagementTableId,
            dtBudgetPartsTableId,
            dtBudgetPriceTableId,
            dtBudgetPriceChangesAppTableId,
            dtBudgetQtyChangesAppTableId,
            dtBudgetQtyTableId,
            priceChangesTypesTableId,
            tablesStates,
            tablesInformation,
            tableData,
            behaviors,
            registry,
            groupId,
            cssClasses,
            options
        ));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickBudgetManagementFieldInputSelector]: ${err?.message ?? 'Error while loading the budget management tables.'}`
            }
        };
    }; 

    // render the render the budget scenario state -> OPEN, CLOSED.
    try{
        unwrapSync(renderBudgetScenarioState(groupId, budgetScenarioId, budgetScenariosTableId, tablesStates, cfgRenderBudgetScenarioState));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickBudgetManagementFieldInputSelector]: ${err?.message ?? 'Error while rendering the budget scenario selector state.'}`
            }
        }
    };

    return {ok: true};
};


/**
 * Renders the budget scenario selector input field and binds the dropdown interactions to it.
 *
 * Function reads the 'IdBudget' and 'Name' columns from the table stored in tablesStates under budgetScenariosTableId
 * and uses them to build the dropdown option labels in the form "${IdBudget} ${Name}". Both column names are fixed
 * because they map directly to the SQL table definition. The budget scenarios table must be loaded into tablesStates
 * before calling this function, otherwise it will fail.
 *
 * Steps performed:
 * 1) Validates all parameters and resolves the container HTML element.
 * 2) Checks that the budgetScenariosTable has the required 'IdBudget' and 'Name' columns.
 * 3) Builds a dictionary { IdBudget: Name } filtered to rows where IdBudget is numeric and Name is a non-empty string.
 * 4) Derives renderingFieldInputNames as "${IdBudget} ${Name}" labels from the dictionary.
 * 5) Removes any previously rendered input field from the container (identified via cfg.render.fieldInput.id).
 * 6) Renders the input field with renderingFieldInputNames as dropdown options using renderInputFieldManually.
 * 7) Appends the rendered input field to the container.
 * 8) Binds the field input events defined in cfg.events via bindFieldInput.
 *
 * @param {String} containerId id of the HTML container element where the input field should be rendered.
 * @param {String} targetTableId id of the table in tablesStates that will be loaded when a scenario is selected.
 * @param {String} budgetScenariosTableId id of the table in tablesStates that holds the budget scenario data (must have 'IdBudget' and 'Name' columns).
 * @param {object} tablesStates object that carries both the states and the stack of operations we are making.
 * @param {object} tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...).
 * @param {object} tableData object that carries the hierarchical data from the tables (which ones are bases, which ones are views...).
 * @param {object} behaviors contains the behaviors of the tables.
 * @param {object} registry object that contains the functions with access to the 'grids' variable (local page variable).
 * @param {object} cssClasses contains the classes from the tables (classesTable) and the menu classes (classesMenu).
 * @param {Object} options object that can contain table-specific options and generic ones.
 * @param {Object} cfg configuration object used to drive the rendering and binding.
 * @param {Object} cfg.render rendering configuration forwarded to renderInputFieldManually.
 * @param {String} cfg.render.fieldInput.id id of the previously rendered input field element to remove before re-rendering.
 * @param {Object} cfg.dynamics dynamics configuration (toggling icon rotation, closing the dropdown, etc.).
 * @param {Boolean} cfg.dynamics.bindInputWritingEnabled if true, the input field will be able to trigger events on writing (default: true).
 * @param {Object} cfg.events event bindings forwarded to bindFieldInput.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function renderBudgetScenarioSelector(containerId, targetTableId, budgetScenariosTableId, tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [renderBudgetScenarioSelector]: ${msg?? 'Unknown error'}`}});

    // guard and validate the parameters
    // strings first
    if (!isString(containerId)) return fail("containerId must be a string.");
    if (!isString(targetTableId)) return fail("targetTableId must be a string.");
    if (!isString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a string.");
    // trim for safety
    containerId = containerId.trim();
    targetTableId = targetTableId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();
    // check the length
    if (containerId.length === 0) return fail("containerId must be a non-empty string.");
    if (targetTableId.length === 0) return fail("targetTableId must be a non-empty string.");
    if (budgetScenariosTableId.length === 0) return fail("budgetScenariosTableId must be a non-empty string.");

    // get the container from containerId
    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) return fail(`No HTML element found with id "${containerId}".`);
    
    // check the rest of the parameters
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!(budgetScenariosTableId in tablesStates) || !(`Init${budgetScenariosTableId}` in tablesStates)) return fail(`tablesStates does not have "${budgetScenariosTableId}" as a key.`);
    if (!(targetTableId in tablesStates) || !(`Init${targetTableId}` in tablesStates)) return fail(`tablesStates does not have "${targetTableId}" as a key.`);
    
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!(`tables` in tablesInformation)) return fail("tablesInformation must have a 'tables' key.");

    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be a standard object with a getGrid function.");

    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!("bases" in tableData) || !("views" in tableData)) return fail("tableData must have 'bases' and 'views' keys.");

    // guard the optional parameters
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};

    // get input field id from the cfg.render
    cfg.render = isObject(cfg.render) ? cfg.render : {};
    cfg.dynamics = isObject(cfg.dynamics) ? cfg.dynamics : {};
    
    // get the attribute from the dynamics of the cfg, default is true.
    let {
        bindInputWritingEnabled = true
    } = cfg.dynamics ?? {};

    // guard the paremeter
    bindInputWritingEnabled = isBoolean(bindInputWritingEnabled) ? bindInputWritingEnabled : true;

    // get the budget scenarios table from the tablesStates using the budgetScenariosTableId
    const budgetScenariosTable = tablesStates[budgetScenariosTableId];
    // check if it's a valid arquero table
    if (!isNonEmptyArqueroTable(budgetScenariosTable)) return fail("The budget scenarios table is not a valid arquero table or is empty.");

    // get the array with the budget scenario names from the budget scenarios table, we will use it to render the dropdown menu of the input field.
    const scenarioColumns = budgetScenariosTable.columnNames();

    // check that it has the columnNames required IdBudget and Name (these names are hardcoded and fixed cause they are defined like this in the table).
    if (!scenarioColumns.includes("Name") || !scenarioColumns.includes("IdBudget")) {
        return fail("The budget scenarios table must have 'Name' and 'IdBudget' columns to render the selector.");
    }

    // build a dictionary { id: Name } keeping only entries where id is numeric and Name is a non-empty string.
    const scenarioDictionary = Object.fromEntries(
        budgetScenariosTable
            .objects()
            .filter(row => isNumeric(row["IdBudget"]) && isNonEmptyString(row["Name"]))
            .map(row => [row["IdBudget"], row["Name"].trim()])
    );

    // check if we have at least one valid entry to render in the dropdown menu
    if (Object.keys(scenarioDictionary).length === 0) return fail("The budget scenarios table does not have any valid entry to render in the dropdown menu.");

    // build the display labels as "${idBudget} ${Name}" — these are the strings that will appear in the dropdown.
    const renderingFieldInputNames = Object.entries(scenarioDictionary).map(([id, name]) => `${id} ${name}`);

    // make the rendering and appending to the container process of the field input.
    try{
        const existingFieldInputId = isString(cfg?.render?.fieldInput?.id) ? cfg.render.fieldInput.id.trim() : "";
        if (existingFieldInputId.length > 0) {
            const existingFieldInput = document.getElementById(existingFieldInputId);
            if (existingFieldInput instanceof HTMLElement && container.contains(existingFieldInput)) {
                existingFieldInput.remove();
            }
        }

        // render the input field with the scenario labels as dropdown options using the renderInputFieldManually function from the render callbacks.
        const renderedInputField = unwrapSync(renderCallbacks.renderInputFieldManually("Budget Scenario", renderingFieldInputNames, cfg));
        // check it is a HTML element
        if (!(renderedInputField instanceof HTMLElement)) return fail("renderInputFieldManually did not return a valid HTML element.");

        // append the rendered input field to the container
        container.appendChild(renderedInputField);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [renderBudgetScenarioSelector]: ${err?.message ?? "Error rendering the input field dropdown menu."}`
            }
        }
    }

    // make the binding of the input field

    try{
        // Bind the field input events defined in cfg (dropdown option callback included).
        unwrapSync(bindFieldInput(tablesStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, cfg));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [renderBudgetScenarioSelector]: ${err?.message ?? "Error binding the input field."}`
            }
        };
    };


    // return ok true if it all went good
    return {ok: true};
};


/**
 * Function to modify the dtBudgetQty table when double clicking on the Qty cell. 
 * 
 * Function has to do the same as the simple onRowDoubleClick behavior for the qty column over the dtBudgeQty.
 * Function has to get the 'Date' value corresponding to that 
 * 
 * @param {Array} eventArgs list with the event and the cell or row that has been clicked, depends on what event is the callbacks applied. 
 * @param {Object} ctx context object that contains all the necessary information and parameters to perform the required operations. 
 * @param {String} ctx.dtBudgetPartsTableId id of the dtBudgetParts table in tablesStates.
 * @param {String} ctx.dtBudgetPriceTableId id of the dtBudgetPrice table in tablesStates.
 * @param {String} ctx.dtBudgetPriceChangesAppTableId id of the dtBudgetPriceChangesApp table in tablesStates.
 * @param {String} ctx.dtBudgetQtyChangesAppTableId id of the dtBudgetQtyChangesApp table in tablesStates.
 * @param {String} ctx.dtBudgetQtyTableId id of the dtBudgetQty table in tablesStates. This table has the 'Date' column that contains the qty per month.
 * @param {String} ctx.priceChangesTypesTableId id of the budget price changes types table in tablesStates.
 * @param {String} ctx.dtButgetPriceTableId id of the dtBudgetPrice table in tablesStates. This table has the 'Date' column that contains the price per month, we need it to get the price corresponding to the date of the clicked row.
 * @param {String} ctx.dtBudgetManagementTableId id of the dtBudgetManagement table in tablesStates. This table is the budget table that is show on the top part, we need it to update the corresponding cell with the new calculated price*qty value after the edit.
 * @param {Object} ctx.tablesStates object that carries both the states and the stack of operations we are making, we need it to get the tables from the tableIds and also to update them with the new values after the edit.
 * @param {Object} ctx.registry object with helpers to access the page grid registry.
 * @param {Object} ctx.tablesInformation object that carries the information of the tables (keys, views, columns, columnTypes, etc...), we need it to get the column types of the tables to do the necessary conversions for the edit and also to update the tables information if needed after the edit.   
 * @param {Object} ctx.behaviors object with behavior callbacks required by refresh orchestration.
 * @param {Object} ctx.cssClasses (Optional parameter): css classes map passed to refresh flow.
 * @param {Array<object>} ctx.syncElementInstructions (Optional parameter): sync instructions passed to refresh flow.
 * @param {Object} ctx.tableData object that carries the hierarchical data from the tables (which ones are bases, which ones are views...), we need it to update the data of the tables after the edit if needed.
 * @param {Array} ctx.blockedCols (Optional parameter): list with the columns that should not trigger the edit.
 * @param {Object} ctx.enforcedTypes (Optional parameter): object with the types that should be forced for the edit. Per column.
 * enforcedTypes: {
 * 'colKey': [] // list with all the valid types that the colKey can have
 * }
 * @param {Object} ctx.options (Optional parameter): object with additional options for the edit.
 * 
 * @returns {{ok: true} || {ok: false, error: {message: string}}} standard response without data for async operation. 
 */
export async function onDoubleClickDtBudgetQtyTable(eventArgs, ctx) {
    // helper function for the failing
    const fail = (msg) => ({ok: false, error: {message: `Error in [onDoubleClickDtBudgetQtyTable]: ${msg?? 'Unknown error.'}`}});

    // attribute that will be assigned to the table to manage that only one edit session at a time is possible.
    const sessionKey = "__editing__";

    // de-structure the eventArgs
    const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];
    // check the cell
    if (!cell) return { ok: true };
    // if the closest element is an input, just return silently return
    if (e?.target?.closest?.("input")) return { ok: true };

    // de-structure the eventArgs to get the information we need
    let {
        sourceTableId,
        dtBudgetPartsTableId,
        dtBudgetPriceTableId,
        dtBudgetPriceChangesAppTableId,
        dtBudgetQtyChangesAppTableId,
        dtBudgetQtyTableId,              // dtBudgetQty table has the 'Date' column that contains the qty per month.  
        priceChangesTypesTableId,
        dtBudgetManagementTableId,       // dtBudgetManagement table is the budget table that is show on the top part.
        tablesStates,
        registry,
        tablesInformation,
        behaviors,
        cssClasses = {},
        syncElementInstructions = [],
        tableData,
        blockedCols = [],                // (Optional parameter): list with the columns that should not trigger the edit.        
        enforcedTypes = {},              // (Optional parameter): object with the types that should be forced for the edit. Per column.
        options = {}
    } = ctx ?? {};

    // check that the budget scenario is open and valid
    try{
        unwrapSync(checkBudgetScenarioIsValidAndOpen(tablesStates));
    }catch(err){
        return {ok: true};  // silently return.
    }; 

    // guard options parameter
    options = isObject(options) ? options : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    // guard the blockedCols parameter
    blockedCols = Array.isArray(blockedCols) ? blockedCols : [];
    // guard the enforced types 
    enforcedTypes = isObject(enforcedTypes) ? enforcedTypes : {};

    // validate required objects used by commitEdit -> reRenderTable flow.
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op)) return fail("tablesStates must be a valid object with an op array.");
    if (!isObject(tableData)) return fail("tableData must be a valid object.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be a valid object.");
    if (!isObject(behaviors)) return fail("behaviors must be a valid object.");
    if (!isObject(registry) || (typeof registry.getGrid !== "function")) return fail("registry must be a valid object with getGrid() function.");

    // get the specific enforced types for the dtBudgetQtyTable if they exist in the options, otherwise, we use an 

    // get the options for the qty table 
    if (!isNonEmptyString(dtBudgetQtyTableId)) return fail("dtBudgetQtyTableId must be a string.");
    if (!isNonEmptyString(dtBudgetPartsTableId)) return fail("dtBudgetPartsTableId must be a string.");
    if (!isNonEmptyString(dtBudgetPriceTableId)) return fail("dtBudgetPriceTableId must be a string.");
    if (!isNonEmptyString(dtBudgetPriceChangesAppTableId)) return fail("dtBudgetPriceChangesAppTableId must be a string.");
    if (!isNonEmptyString(dtBudgetQtyChangesAppTableId)) return fail("dtBudgetQtyChangesAppTableId must be a string.");
    if (!isNonEmptyString(priceChangesTypesTableId)) return fail("priceChangesTypesTableId must be a string.");
    if (!isNonEmptyString(dtBudgetManagementTableId)) return fail("dtBudgetManagementTableId must be a string.");
    if (!isNonEmptyString(sourceTableId)) return fail("sourceTableId must be a string.");
    // trim to get the trimmed safe values
    sourceTableId = sourceTableId.trim();
    dtBudgetPartsTableId = dtBudgetPartsTableId.trim();
    dtBudgetPriceTableId = dtBudgetPriceTableId.trim();
    dtBudgetPriceChangesAppTableId = dtBudgetPriceChangesAppTableId.trim();
    dtBudgetQtyChangesAppTableId = dtBudgetQtyChangesAppTableId.trim();
    dtBudgetQtyTableId = dtBudgetQtyTableId.trim();
    priceChangesTypesTableId = priceChangesTypesTableId.trim();
    dtBudgetManagementTableId = dtBudgetManagementTableId.trim();

    // get the tables that cannot be taken with the click event
    const dtBudgetManagementTable = tablesStates[dtBudgetManagementTableId];
    const dtBudgetQtyTable = tablesStates[dtBudgetQtyTableId];

    // validate they are aqTables
    if (!isArqueroTable(dtBudgetQtyTable)) return fail("dtBudgetQtyTableId does not correspond to a valid arquero table in tablesStates.");
    if (!isArqueroTable(dtBudgetManagementTable)) return fail("dtBudgetManagementTableId does not correspond to a valid arquero table in tablesStates.");

    // guard the blocked cols here
    if (blockedCols.length === 0){
        // get the cols of the dtBudgetQtyTable and then the 'Qty' field.
        let dtBudgetQtyCols = dtBudgetQtyTable.columnNames();
        // filter the Qty field
        blockedCols = dtBudgetQtyCols.filter(col => String(col).trim().toLowerCase() !== "qty");
    }
    
    // get the options for the dtBudgetQty table.
    const dtBudgetQtyOptions = resolveElementSpecificOptions(options, dtBudgetQtyTableId);
    
    // unwrap the options to get the instantCommit and showChangeDialogs
    let {
        instantCommit = false,
        showChangeDialogs = true
    } = isObject(dtBudgetQtyOptions)? dtBudgetQtyOptions : {};

    // get the possibly blocked columns for the edit.
    const blockedColsSet = new Set(blockedCols.map((x) => String(x).trim()));

    // get the table from the cell (tabulator table).
    const table = cell.getTable?.();
    const tableId = table?.element?.id;
    if (!tableId) return { ok: true };

    // get the specific enforced column types for that tableId
    const tableEnforcedTypes = Array.isArray(enforcedTypes[String(tableId).trim()]) ? enforcedTypes[String(tableId).trim()]:    [];

    // This handler is bound on the rendered qty view grid, not on the base dtBudgetQty table.
    if (tableId !== sourceTableId) {
        return {
            ok: false,
            error: {
            message:
                "Error in [onCellDoubleClick]: sourceTableId does not match the grid table id",
            },
        };
    }

    // get the row from the cell
    const row = cell.getRow?.();
    if (!row) return { ok: true };

    // get the rowKey and colKey for logging and blockedCols check
    const rowKey = row.getIndex?.();
    const colKey = cell.getField?.();
    if (rowKey == null || !colKey) return { ok: true };

    // get the enforcedTypes
    const colEnforcedTypes = enforcedTypes[String(colKey).trim()];

    // if the colKey is the same as the blocked column, just return and do not open the editor.
    if (blockedColsSet.has(String(colKey).trim())) return { ok: true };

    // get the row values before modification
    const columnValuesBeforeModification = { ...(row.getData?.() ?? {}) };     // all the col values before the modification.
    const oldValueRaw = cell.getValue?.();
    
    console.log(`[onDoubleCLickDtBudgetQtyTable] - rowKey: ${rowKey}, colKey: ${colKey}, oldValue: ${oldValueRaw}`);

    // initialize variables to manage the edit session state and listeners.
    let committed = false;
    let enterPressed = false;

    // initialize reverting variable to false, restoring must reset, otherwise you permanently ignore real commits
    let reverting = false;

    // initialize editor element variable to null, we will assign it when the editor is created to manage the keydown listener for Enter.
    let editorEl = null;
    // one edit session at a time per table
    if (table[sessionKey]) return { ok: true };
    table[sessionKey] = true;

    // get groupId (will be used for the operation of the callback) 
    const groupId = crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
    // get opId
    const opId = tablesStates.getOpCounter();
    if (!isNumeric(opId)) return rollbackAndFail("invalid opId from tablesStates.getOpCounter");

    // cleanup helper to remove listeners and session key.
    const cleanup = () => {
        try { table.off("cellEdited", onCellEdited); } catch (_) {}
        try { table.off("cellEditCancelled", onCellEditCancelled); } catch (_) {}

        window.removeEventListener("keydown", onGlobalKeyDown, true);

        try { editorEl?.removeEventListener?.("keydown", onEditorKeyDown, true); } catch (_) {}
        editorEl = null;

        try { delete table[sessionKey]; } catch (_) { table[sessionKey] = false; }
    };

    // helper to revert the UI to it's old state before editor was opened.
    const revertUI = () => {
        if (reverting) return;
        reverting = true;
        try { cell.setValue?.(oldValueRaw); } catch (_) {}
        // allow future commits again
        setTimeout(() => { reverting = false; }, 0);
    };

    // helper to rollback UI and return a consistent error object for the binder.
    const rollbackAndFail = (msg) => {
        try { revertUI(); } catch (_) {}
        cleanup();

        console.log(`Rolling back edit due to error: ${msg ?? "Unknown error"}`);

        return {
            ok: false,
            error: { message: `Error in [onCellDoubleClick]: ${msg ?? "Unknown error"}` },
        };
    };

    // helper to cancel the edit session without committing changes (used for Escape key and edit cancellation).
    const cancelEdit = () => {
        if (committed) return { ok: true };
        committed = true;
        try { cell.cancelEdit?.(); } catch (_) {}
        cleanup();
        return { ok: true };
    };

    // helper to check make didChange safe even if normalizeValue throws / undefined
    const safeNorm = (v) => {
        try { return normalizeValue(v); } catch (_) { return v == null ? "" : String(v); }
    }; 

    // helper to check if the value changed.
    const didChange = (a, b) => safeNorm(a) !== safeNorm(b);

    // Let Tabulator finish its active edit/cell event before touching grid data.
    // Even a light setData pass can race with Tabulator while it is still resolving
    // the Row/Cell components from the cellEdited/cellDblClick stack.
    const waitForActiveGridEventToSettle = () => new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });

    // helper to commit the editing of the value on the datacell.
    async function commitEdit(newValueRaw) {
        // if commited, just continue
        if (committed){
            console.log(`already committed value`);
            return { ok: true };
        } 
        // check if new value = old value.
        if (!didChange(oldValueRaw, newValueRaw)) {
            console.log("value did not change")
            cleanup();
            return { ok: true };
        }

        // try to convert the value to a valid datatype
        let newValueRawMapped;
        try{
            if (Array.isArray(colEnforcedTypes) && colEnforcedTypes.length !== 0) {
                newValueRawMapped = unwrapSync(mapValueByAllowedTypes(newValueRaw, colEnforcedTypes));
            }
            else newValueRawMapped = newValueRaw;
        }catch(err){
            return rollbackAndFail(`Error mapping the new value to the allowed types: ${err?.message ?? "Invalid value type."}`);
        }

        committed = true;

        // check that tablesStes has a valid idBudget
        if (!isNumeric(tablesStates.idBudget)) return rollbackAndFail("Invalid tablesStates.idBudget, it must be a numeric value to perform the edit.");

        // get the values from the columns that are important: 
        const requiredCols = ["IdDeftaParts", "Qty", "Date", "IdQtySourceType"];
        // check that the required columns are in the table, otherwise we cannot continue with the edit.
        const dtBudgetQtyCols = dtBudgetQtyTable.columnNames();
        
        // check that the columnValuesBeforeModification has the required columns.
        for (const col of requiredCols) {
            if (!Object.keys(columnValuesBeforeModification).includes(col)) {
                return rollbackAndFail(`The dtBudgetQtyTable must have the column "${col}" to perform the edit.`);
            }
        }; 

        // get the args to query the queryParam ['IdBudget', 'IdDeftaParts', 'Date', 'Qty', 'IdQtySourceType'] from the columnValuesBeforeModification and the newValueRawMapped for the Qty column.
        const args = requiredCols.map(col => {
            if (col === "Qty") return newValueRawMapped; // for the Qty column, we use the new value that we want to set, because it is needed for the calculations and the rest of the operations.
            else if (col == "IdQtySourceType") return 2; // this is the id for manual modification. 
            return columnValuesBeforeModification[col]; // for the rest of the columns, we use the values before the modification, because they are needed to identify the row and perform the necessary calculations with the new Qty value. 
        });

        console.log("columnValuesBeforeModification: ", columnValuesBeforeModification);

        // get the query params for the edit operation.
        let queryParams; 
        try{
            queryParams = unwrapSync(replaceInsertQtyForPartScenarioQueryParams(tablesStates.idBudget, ...args)); 
        }catch(err){
            return rollbackAndFail(`Error caught in [onDoubleClickDtBudgetQtyTable - commitEdit]: ${err?.message ?? "Error getting the query params for the edit operation."}`);
        }

        // make the operation for the edit on the cell.
        const op = makeSetCellValueOpForComposedTable(
            groupId,
            opId,
            dtBudgetQtyTableId,          // in this case, the sourceBaseTableId is the dtBudgetQtyTableId
            rowKey,
            colKey,
            oldValueRaw,
            newValueRawMapped,
            columnValuesBeforeModification,
            [queryParams]
        );



        // if there is no operation, rollback and fail.
        if (!op) return rollbackAndFail("makeSetCellValueOpForComposedTable returned null");

        // log operation
        tablesStates.op.push(op);

        // update the table on tablesStates
        try {
            // update mutable operation on tablesStates.
            unwrapSync(updateTableOnTablesStates(dtBudgetQtyTableId, tablesStates));
            console.log("table updated on tablesStates with the new value");
        } catch (err) {
            console.log("error updating table on tablesStates: ", err);
            console.log(op);
            try { tablesStates.op.pop(); } catch (_) {}
            return rollbackAndFail(err?.message ?? "Error updating tablesStates");
        };

        cleanup();
        await waitForActiveGridEventToSettle();

        // Re-render the already-updated base table and its derived view.
        // Do not use refreshTable() here: for tables with load operations that path
        // can reload/destroy/rebind grids while Tabulator is recovering from the edit
        // event, leaving stale row/cell components behind.
        try{
            unwrapSync(renderCallbacks.reRenderTable(tablesStates[dtBudgetQtyTableId], dtBudgetQtyTableId, tablesStates, tableData, registry, options));
            console.log("dtBudgetQty table was re-rendered after the edit");
        }catch(err){
            return {
                ok: false, 
                error: {
                    message: `Error caught in [onDoubleClickDtBudgetQtyTable - commitEdit]: ${err?.message ?? "Error re-rendering the table after the edit operation."}`
                }
            }
        }

        // dtBudgetManagement is a calculated base table, not a declared derived view
        // of dtBudgetQty in tableData. Re-rendering dtBudgetQty updates dtBudgetQtyView,
        // but it does not recalculate the top management table. The refresh-all button
        // works because it replays the dtBudgetManagement callback load operation; here
        // we do the same calculation directly, then use a light reRenderTable pass so we
        // do not destroy/rebind the grid during the edit flow.
        try {
            const recalculatedBudgetManagementTable = await unwrap(buildMainBudgetManagementTable(
                dtBudgetPartsTableId,
                dtBudgetPriceTableId,
                dtBudgetPriceChangesAppTableId,
                dtBudgetQtyChangesAppTableId,
                dtBudgetQtyTableId,
                priceChangesTypesTableId,
                tablesStates
            ));

            tablesStates[dtBudgetManagementTableId] = recalculatedBudgetManagementTable;
            tablesStates[`Init${dtBudgetManagementTableId}`] = typeof recalculatedBudgetManagementTable.reify === "function"
                ? recalculatedBudgetManagementTable.reify()
                : recalculatedBudgetManagementTable;

            unwrapSync(renderCallbacks.reRenderTable(recalculatedBudgetManagementTable, dtBudgetManagementTableId, tablesStates, tableData, registry, options));
            console.log("dtBudgetManagement table was recalculated and re-rendered after the qty edit");

            const editedPartId = columnValuesBeforeModification.IdDeftaParts;
            const updatedSummaryRow = recalculatedBudgetManagementTable
                .objects()
                .find(rowData => normalizeValue(rowData.IdDeftaParts) === normalizeValue(editedPartId));

            unwrapSync(renderSummary(groupId, recalculatedBudgetManagementTable, tablesStates, tableData, {
                containerId: "summaryTotalsdtBudgetManagement",
                bodyId: "summaryTotalsBodydtBudgetManagement",
                headerText: "Totals",
                rowData: updatedSummaryRow ?? null
            }));
        } catch (err) {
            return {
                ok: false,
                error: {
                    message: `Error caught in [onDoubleClickDtBudgetQtyTable - commitEdit]: ${err?.message ?? "Error recalculating dtBudgetManagement after the qty edit."}`
                }
            };
        }

        return { ok: true };
    }

    // callback that executes when the editing process finishes
    function onCellEdited(editedCell) {
        if (editedCell !== cell) return { ok: true };

        // Ignore events caused by our own revert
        if (reverting) return { ok: true };

        // If edit ended without Enter, revert to old value
        if (!enterPressed) {
            committed = true;
            revertUI();
            cleanup();
            return { ok: true };
        }

        enterPressed = false;
        return commitEdit(editedCell.getValue?.());
    }

    // callback that executes when the editing process is cancelled (e.g., by Escape key or programmatically)
    function onCellEditCancelled(cancelledCell) {
        if (cancelledCell !== cell) return { ok: true };
        console.log("edit cancelled");
        return cancelEdit();
    }

    // callback that will run when we press a keyboard key with editor open.
    function onEditorKeyDown(evt) {
        if (committed) return;
        // check for enter
        if (evt.key === "Enter") {
            enterPressed = true;
            return; // let Tabulator commit
        }
        // check for escape
        if (evt.key === "Escape") {
            evt.stopPropagation();
            cancelEdit();
        }
    }

    // callback that will run when we press a keyboard key with editor open but outside of the editor (e.g., global keydown).
    // we want to prevent escape from doing anything else in the app while editing.
    function onGlobalKeyDown(evt) {
        if (committed) return;
        if (evt.key === "Enter") {
            enterPressed = true;
            return;
        }
        if (evt.key === "Escape") {
            evt.stopPropagation();
            cancelEdit();
        }
    }

    // keydown callback binder.
    function bindEditorKeydown() {
        const cellEl = cell.getElement?.();
        editorEl =
            cellEl?.querySelector?.("input, textarea, select, [contenteditable='true']") ?? null;

        if (!editorEl) return;

        editorEl.addEventListener("keydown", onEditorKeyDown, true);
        // focus() keeps the editor open and prevents Tabulator from immediately ending the edit. (Otherwise, Tabulator blurs the editor immediately after opening it, triggering 'onCellEdited'and commits wrong value). 
        editorEl.focus?.();
        // select() highlights the existing value so typing replaces it instead of appending.
        editorEl.select?.();
    }

    // Bind listeners before edit
    try { table.on("cellEdited", onCellEdited); }
    catch (_) { cleanup(); return { ok: false, error: { message: "Error binding 'cellEdited' callback to grid" } }; }

    try { table.on("cellEditCancelled", onCellEditCancelled); }
    catch (_) { cleanup(); return { ok: false, error: { message: "Error binding 'cellEditCancelled' callback to grid" } }; }

    window.addEventListener("keydown", onGlobalKeyDown, true);

    // Start edit on next tick
    setTimeout(() => {
        if (committed) return;
        try {
            const cellEl = cell.getElement?.();
            if (cellEl?.classList?.contains?.("tabulator-editing")) return;

            cell.edit?.();

            // ensure editor exists before binding
            setTimeout(() => {
            if (committed) return;
            bindEditorKeydown();
            }, 0);
        } catch (_) {
            cleanup();
        }
    }, 0);

    return { ok: true };
};
    

/**
 * Deletes the currently selected budget scenario after user confirmation.
 *
 * Flow:
 * 1) Validates state and renderer API dependencies.
 * 2) Delegates the confirmed batch delete to the budget operation action.
 * 3) Shows a success dialog after a completed deletion.
 *
 * If no budget scenario is currently selected (`tablesStates.idBudget` is null/undefined),
 * the function shows an informational success-style dialog and exits without performing deletes.
 *
 * @param {MouseEvent|Event} e click event from the delete button.
 * @param {String} budgetScenariosTableId table id for the loaded budget scenarios table.
 * @param {Object} tablesStates state object that must include `idBudget` and `op`.
 * @param {Object} tableData hierarchical table data configuration.
 * @param {Object} tablesInformation table metadata.
 * @param {Object} behaviors table behavior profiles.
 * @param {Object} registry table/grid registry object with a `getGrid` function.
 * @param {Object} cssClasses optional css classes object.
 * @param {Object} options optional behavior flags.
 * @param {Object} cfg optional configuration object.
 * @returns {Promise<{ok: true} | {ok: false, error: {message: string}}>} standard async result object.
 */
export async function onClickDeleteBudgetScenario(e, budgetScenariosTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the failing 
    const fail = (msg) => ({ok: false, error: {message: `Error in [onClickDeleteBudgetScenario]: ${msg?? 'Unknown error.'}`}});

    // stop the event propagation 
    if (e?.preventDefault) e.preventDefault();
    if (e?.stopPropagation) e.stopPropagation();

    // guard the required arguments
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");

    if (!Array.isArray(tablesStates.op)) return fail("tablesStates.op must be an array.");
    if (!(`bases` in tableData) || !(`views` in tableData)) return fail("tableData must have 'bases' or 'views' properties.");
    if (!(`tables` in tablesInformation)) return fail("tablesInformation must have a 'tables' property.");

    if (typeof registry.getGrid !== "function") return fail("registry must have a getGrid function.");

    // guard optional objects
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};

    // verify renderer API bridge methods used in this callback.
    if (!window?.api || !isObject(window.api)) return fail("window.api is not available in renderer context.");
    if (typeof window.api.showSuccessDialog !== "function") return fail("window.api.showSuccessDialog is not available.");

    // check if the tablesStates has a budgetId
    const idBudget = tablesStates.idBudget;
    
    // validate idBudget: if missing, notify the user and stop the delete flow.
    try{
        if (idBudget === undefined || idBudget === null){
            await unwrap(window.api.showSuccessDialog(
                "No budget scenario selected", 
                "Please select a budget scenario before trying to delete it.", 
                "No Scenario Selected"
            ));
            return {ok: true};
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickDeleteBudgetScenario]: ${err?.message ?? "Error validating tablesStates.idBudget."}`
            }
        }
    }

    try{
        await unwrap(deleteBudgetScenario(budgetScenariosTableId, tablesStates));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [onClickDeleteBudgetScenario]: ${err?.message ?? "Error deleting the budget scenario."}`
            }
        }
    }

    // show a success message to the user after deleting the scenario.
    try{
        // message
        const message = `Budget scenario with id ${idBudget} has been successfully deleted.`;
        // detail
        const detail = `Please, press Ctrl+R to reload the page.`
        // show a success message to the user after deleting the scenario.
        await unwrap(window.api.showSuccessDialog(message, detail, "Budget Scenario Deleted")); 
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [onClickDeleteBudgetScenario]: ${err?.message ?? "Error showing the success dialog."}`
            }
        }
    }


    return {ok: true};
}



/**
 * Binds the budget scenario delete button to the delete callback.
 *
 * The binder is idempotent: if the element is already bound, it returns `{ok: true}`
 * without adding a duplicate click listener.
 *
 * @param {string} elementId id of the button that triggers the delete callback.
 * @param {String} budgetScenariosTableId table id for the loaded budget scenarios table.
 * @param {Object} tablesStates state object used by the delete callback.
 * @param {Object} tableData hierarchical table data configuration.
 * @param {Object} tablesInformation table metadata.
 * @param {Object} behaviors table behavior profiles.
 * @param {Object} registry table/grid registry object.
 * @param {Object} cssClasses optional css classes object.
 * @param {Object} options optional behavior flags.
 * @param {Object} cfg optional configuration object.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard synchronous result object.
 */
export function bindBudgetScenarioDeleteButton(elementId, budgetScenariosTableId, tablesStates, tableData, tablesInformation, behaviors, registry, cssClasses = {}, options = {}, cfg = {}) {
    // helper function for the failing 
    const fail = (msg) => ({ok: false, error: {message: `Error in [bindBudgetScenarioDeleteButton]: ${msg?? 'Unknown error.'}`}});

    // check the elementId
    if (!isNonEmptyString(elementId)) return fail("elementId must be a non-empty string.");
    elementId = elementId.trim();
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    budgetScenariosTableId = budgetScenariosTableId.trim();

    // get the DOM element by the elementId
    const element = document.getElementById(elementId);
    if (!element || !(element instanceof HTMLElement)) return fail(`No HTML element found with id "${elementId}".`);

    // check the args 
    if (!isObject(tablesStates)) return fail("tablesStates must be an object.");
    if (!isObject(tableData)) return fail("tableData must be an object.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");


    // guard the optional parameters
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    options = isObject(options) ? options : {};
    cfg = isObject(cfg) ? cfg : {};

    const bindAttr = "data-bound-click-deleteBudgetScenario";
    if (element.getAttribute(bindAttr) === "true") return {ok: true};
    
    // bind the click event to the element and make async callback that calls the onClickDeleteBudgetScenario function.
    const clickHandler = async (e) => {
        try {
            const result = await onClickDeleteBudgetScenario(
                e,
                budgetScenariosTableId,
                tablesStates,
                tableData,
                tablesInformation,
                behaviors,
                registry,
                cssClasses,
                options,
                cfg
            );

            if (!result?.ok) {
                console.error(result?.error?.message ?? "Delete budget scenario operation failed.");
            }
        } catch (err) {
            console.error(`Error caught in [bindBudgetScenarioDeleteButton.clickHandler]: ${err?.message ?? "Unknown error."}`);
        }
    };

    element.addEventListener("click", clickHandler);
    element.setAttribute(bindAttr, "true");


    return {ok: true};
}



/**
 * Callback that will be binded to the behavior of the + sign in the dtBudgetManagement table to open the popup to insert a new budget scenario.
 * 
 * Callback will check if there is 1 row selected in the dtBudgetManagement table, otherwise it will show an error an throw (returning a fail over the catch method).
 * Callback will render the header of the popup using the 'renderPopUpHeaderBudgetQuantityChangePopUp' function, passing the information of the selected row to render specific information in the header of the popup.
 * 
 * @param {MouseEvent} e MouseEvent from the click on the + sign in the dtBudgetManagement table.
 * @param {String} popupContainerId id of the container that has the popup we want to render the herader of, inside.
 * @param {String} budgetScenariosTableId id of the table that contains the budget scenarios (from the id we can get the name).
 * @param {Object} fieldSelector object that contains the fields that we want to render in the header and from which table. 
 * @param {Object} tablesStates object that contains the states of the tables and the operation buffer.
 * @param {Object} registry object that contains the functions with access to the tabulator grids corresponding to the tables.
 * @param {Object} cfg object that contains configuration for the header rendering and more things not used in this callback.
 * @param {Boolean} showBudgetScenarioInfo flag to indicate whether to show budget scenario information in the header.
 * 
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard async result object with no data return.
 */
export async function onClickValidateRowSelectionAndRenderHeader(e, popupContainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg = {}, showBudgetScenarioInfo = true){
    // helper for the fail
    const functionName = 'onClickValidateRowSelectionAndRenderHeader';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error.'}`}});

    // event 
    e?.stopPropagation?.();
    e?.preventDefault?.();
    
    // validate the args
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // guard default parameters
    popupContainerId = popupContainerId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();
    // guard optional parameters
    showBudgetScenarioInfo = typeof showBudgetScenarioInfo === "boolean" ? showBudgetScenarioInfo : true;
    cfg = isObject(cfg) ? cfg : {};

    const fieldSelectorTableIds = Object.keys(fieldSelector)
        .filter(isNonEmptyString)
        .map(tableId => tableId.trim());
    const selectionTableId = fieldSelectorTableIds.find(tableId => tableId !== budgetScenariosTableId) ?? budgetScenariosTableId;

    // before rendering or showing anything, we need to validate that there is a budgetScenarioId in the tablesStates and 
    // that the budget scenario is open. 
    try{
        unwrapSync(checkBudgetScenarioIsValidAndOpen(tablesStates));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while validating the budget scenario selection."}`
            }
        }
    }

    // check that there is just one row selected in the target table before rendering the header of the popup.
    try{
        // get if it is a match and also get the number of selected rows to give better feedback to the user.
        const {isMatch, numberOfSelectedRows} = unwrapSync(checkSpecificNumberOfRowsSelected(selectionTableId, registry, 1));

        if (!isMatch && numberOfSelectedRows === 0) {
            const message = `Please select one row in table "${selectionTableId}", corresponding to the IdDeftaParts you want to edit.`;
            const detail = `No rows selected.`;
            const title = `Error loading the insert popup`;

            await unwrap(window.api.showErrorDialog(message, detail, title));
            throw new Error("No rows selected");
        }; 

        if (!isMatch && numberOfSelectedRows > 1) {
            const message = `Please select only one row in table "${selectionTableId}", corresponding to the IdDeftaParts you want to edit.`;
            const detail = `Multiple rows selected: ${numberOfSelectedRows} rows are currently selected.`;
            const title = `Error loading the insert popup`;

            await unwrap(window.api.showErrorDialog(message, detail, title));
            throw new Error("Multiple rows selected");
        }; 


    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while validating the selection."}`
            }
        };
    };

    // render the header of the popup
    try{
        unwrapSync(renderPopUpHeaderBudgetQuantityChangeOrPriceChangePopUp(e, popupContainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg, showBudgetScenarioInfo));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while rendering the header of the popup."}`
            }
        }
    }

    return {ok: true}; 
}



/**
 * Callback that will be used as a hook for the click.
 * @param {*} e 
 * @param {*} popupcontainerId 
 * @param {*} budgetScenariosTableId 
 * @param {*} fieldSelector 
 * @param {*} tablesStates 
 * @param {*} registry 
 * @param {*} cfg 
 * @param {*} showBudgetScenarioInfo 
 * @returns 
 */
export async function onClickCopyScenarioRenderPopupHeaderAndOriginalBudgetScenarioName(e, popupcontainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg = {}, showBudgetScenarioInfo = true){
    // helper for the fail
    const functionName = 'onClickCopyScenarioRenderPopupHeaderAndOriginalBudgetScenarioName';
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error.'}`}});

    // get the target
    const target = e?.target;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // guard the variables
    if (!isNonEmptyString(popupcontainerId)) return fail("popupcontainerId must be a non-empty string.");
    if (!isNonEmptyString(budgetScenariosTableId)) return fail("budgetScenariosTableId must be a non-empty string.");
    if (!isObject(fieldSelector)) return fail("fieldSelector must be an object.");
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isObject(registry)) return fail("registry must be an object.");
    if (typeof registry.getGrid !== "function") return fail("registry must expose a getGrid function.");

    // trim for safety
    popupcontainerId = popupcontainerId.trim();
    budgetScenariosTableId = budgetScenariosTableId.trim();

    // guard default parameters
    showBudgetScenarioInfo = typeof showBudgetScenarioInfo === "boolean" ? showBudgetScenarioInfo : true;
    cfg = isObject(cfg) ? cfg : {};

    try{
        unwrapSync(
            renderPopupHeaderScenarioFillScenarioNameCopyScenario(e, popupcontainerId, budgetScenariosTableId, fieldSelector, tablesStates, registry, cfg, showBudgetScenarioInfo)
        );
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error while validating the selection."}`
            }
        }; 
    }; 

    return {ok: true};

}; 
