import { isObject, isNonEmptyString } from "./type_utilities.js";
import { estimateColumnPx } from "./render_utilities.js";
import { unwrapSync } from "../utils.js";


/**
 * Function has to refactor the columnOverrides object from this: 
  columnOverrides = {
    PriceType: {
      colorMap: {
        LTA: "price-lta",
        manual: "price-manual",
        increasing: "price-increasing",
      },
      propagatesColorTo: ["Date", "Amount"]
    }
  }
 * 
 * to this:
  Columnoverrides = {
    PriceType: {
      sourceField: "PriceType",
      colorMap: { ... }
    },

    Date: {
      sourceField: "PriceType",
      colorMap: { ... }
    },

    Amount: {
      sourceField: "PriceType",
      colorMap: { ... }
    }
  } 
 * 
 * @param {Object} columnOverrides original columnOverrides object from the options.
 * @return {Object} refactored columnOverrides object to a lookup structure for the cellFormatter.
 * 
 * The refactored structure allows to easily access the sourceField and colorMap for any column that participates in the coloring logic, whether it's a source column or an extended column.
 * 
 */
export function deriveColumnOverridesLookUpStructure(columnOverrides) {
  // refactored structure to easily access the sourceField and colorMap for any column that participates in the coloring logic.
  const refactored = {};

  // check if columnOverrides is an object, if not return the empty refactored structure.
  if (!isObject(columnOverrides)) return refactored;

  // iterate over the entries of the columnOverrides to build the refactored structure.
  for (const [field, config] of Object.entries(columnOverrides)) {
    // check that the fields are not empty
    if (!isNonEmptyString(field) || !isObject(config)) continue;

    // validate the sourceField and the colorMap, if they are not valid, skip this entry.
    const sourceField = field.trim();
    const colorMap = isObject(config.colorMap) ? config.colorMap : null;
    const propagatesColorTo = Array.isArray(config.propagatesColorTo) ? config.propagatesColorTo : [];

    // Only create lookup entries for columns that actually define a colorMap.
    if (!colorMap) continue;

    // Source column colors itself.
    refactored[sourceField] = {
      sourceField,
      colorMap,
    };

    // Extended columns inherit color from sourceField.
    for (const extendedField of propagatesColorTo) {
      // validate the extendedField, if not valid just continue to the next one.
      if (!isNonEmptyString(extendedField)) continue;

      // get the target field by trimming the extendedField value.
      const targetField = extendedField.trim();

      refactored[targetField] = {
        sourceField,
        colorMap,
      };
    }
  }

  return refactored;
}


/**
 * Function to build the tabulator columns configuration.
 * @param {Array<string>} cols list of columns that we want to configure the grid for.
 * @param {object} options table-specific options already (was filtered to specific tableId before it was called).
 * 

This object will be the result of making a options[tableId] or options[targetTableId] from the original options object:
{
  editable: false,        // global default
  headerSort: false,
  resizable: true,
  hozAlign: "center",

  // tells the column creator, what type of column it is. If it can be an input editor or not, and if it is editable.
  columns: {
    "VehicleId": {
      editable: true,
      editor: "input",
      colorMap: {
        "LTA": "price-lta",
        "manual": "price-manual",
        "increasing": "price-increasing",
        },
      propagatesColorTo: ["Date", "Amount"]
    }
  },

  // used to check if before making an insertion, a value of a column has to exist previously in the other table. 
  // 'VehicleId' value from 'ModTable' should exist in 'MainTable' to allow the insertion in the LinkTable.
  columnLinks: [
    {
      primaryTableId: "MainTable",      
      secondaryTableId: "ModTable",
      columnName: "VehicleId"
    }
  ]
};
 *
 * @param {Boolean} options.editable global boolean that sets that generally no field is editable, if set to true, all fields will be editable.
 * @param {Boolean} options.headerSort global boolean that sets the header sorting for all columns, if set to true, all columns will be sortable.
 * @param {Boolean} options.resizable global boolean that sets the resizable property for all columns, if set to true, all columns will be resizable.
 * @param {String} options.hozAlign global string that sets the horizontal alignment for all columns, can be "left", "center" or "right".
 * @param {String|Object|Function} options.editor global value that sets the editor type for all columns, can be a string with the editor type, an object with editor configuration or a function that returns an editor configuration.
 * @param {Object} options.columns object that carries specific info for the columns, the key is the column name and the value is an object that can have the following properties:
 * @param {Boolean} options.columns[columnName].editable boolean that sets if the column is editable or not, if not defined, it will take the value of options.editable.
 * @param {String|Object|Function} options.columns[columnName].editor sets the type of the editor for the column (genarally "input").
 * @param {Object} options.columns[columnName].colorMap object that carries the mapping of the cell value to the CSS class that has to be applied to the cell for the coloring logic.
 * @param {Array<string>} options.columns[columnName].propagatesColorTo array of column names that should inherit the color from this column.
 * @param {Object[]} options.columnLinks array of objects that carries the information about the links between columns of different tables, each object has the following properties:
 * @param {String} options.columnLinks[].primaryTableId id of the primary table.
 * @param {String} options.columnLinks[].secondaryTableId id of the secondary table.
 * @param {String} options.columnLinks[].columnName column name that is the primary key to the primaryTableId and foreign key to the secondaryTableId.

 * @returns {Array<object>} cols mapped to objects.
 */
export function buildTabulatorColumns(cols, options = {}) {
  options = isObject(options) ? options : {};
  cols = Array.isArray(cols) ? cols : [];

  let {
    minPx = 90,
    maxPx = 280,
    characterPixelRatio = 9,
    headerMinWidthCap = 170,
    proportionalStretch = true,
  } = options;

  minPx = Number.isFinite(minPx) && minPx > 0 ? Math.round(minPx) : 90;
  maxPx = Number.isFinite(maxPx) && maxPx > 0 ? Math.round(maxPx) : 280;
  if (maxPx < minPx) maxPx = minPx;

  headerMinWidthCap =
    Number.isFinite(headerMinWidthCap) && headerMinWidthCap > 0
      ? Math.round(headerMinWidthCap)
      : 170;

  proportionalStretch =
    typeof proportionalStretch === "boolean" ? proportionalStretch : true;

  const {
    editable: defaultEditable = false,
    headerSort = false,
    resizable = true,
    hozAlign = "center",
    editor: defaultEditor = defaultEditable ? "input" : false,
    columns: columnOverrides = {},
  } = options;

  const colorLookup = deriveColumnOverridesLookUpStructure(columnOverrides);

  const mappedCols = cols.map((field) => {
    const fieldName = String(field ?? "").trim();

    // Original per-column overrides.
    const colOpts = isObject(columnOverrides[fieldName])
      ? columnOverrides[fieldName]
      : {};

    const editable =
      typeof colOpts.editable === "boolean"
        ? colOpts.editable
        : defaultEditable;

    const editor =
      editable
        ? (colOpts.editor ?? defaultEditor ?? "input")
        : false;

    // Remove config-only props so they are not passed directly to Tabulator.
    const {
      colorMap: _colorMap,
      propagatesColorTo: _propagatesColorTo,
      ...restColOpts
    } = colOpts;

    const column = {
      title: fieldName,
      field: fieldName,
      headerSort,
      resizable,
      hozAlign,

      ...restColOpts,

      editable,
      editor,
    };

    // Apply coloring rule if this column participates in the lookup.
    const colorRule = colorLookup[fieldName];

    if (isObject(colorRule) && isObject(colorRule.colorMap)) {
      const dynamicClasses = [...new Set(
        Object.values(colorRule.colorMap).filter(isNonEmptyString)
      )];
      
      column.formatter = function (cell) {
        const el = cell.getElement();
        const sourceValue = cell.getRow().getData()[colorRule.sourceField];

        for (const cls of dynamicClasses) {
          el.classList.remove(cls);
        }

        const mappedClass = colorRule.colorMap?.[sourceValue];
        if (isNonEmptyString(mappedClass)) {
          el.classList.add(mappedClass);
        }

        return cell.getValue();
      };
    }

    let estimatedHeaderWidth = minPx;

    if (!Number.isFinite(column.width)) {
      const estimated = estimateColumnPx(
        fieldName,
        minPx,
        maxPx,
        characterPixelRatio
      );

      if (estimated?.ok && Number.isFinite(estimated.data)) {
        estimatedHeaderWidth = estimated.data;

        if (proportionalStretch) {
          const growWeight = Math.max(
            1,
            Math.round(estimatedHeaderWidth / Math.max(1, minPx))
          );

          if (!Number.isFinite(column.widthGrow)) {
            column.widthGrow = growWeight;
          }

          if (!Number.isFinite(column.widthShrink)) {
            column.widthShrink = growWeight;
          }
        } else {
          column.width = estimatedHeaderWidth;
        }
      }
    }

    if (!Number.isFinite(column.minWidth)) {
      const headerAwareFloor = Math.min(
        headerMinWidthCap,
        Math.max(minPx, estimatedHeaderWidth)
      );
      column.minWidth = headerAwareFloor;
    }

    return column;
  });

  return mappedCols;
}


/**
 * Get the plain data objects for the currently selected rows in a Tabulator grid.
 *
 * @param {Object} grid Tabulator grid instance.
 * @param {String} [tableLabel="grid"] Label used in validation errors.
 * @returns {Object[]} Selected row data objects.
 * @throws {Error} Throws when the grid or selected row data shape is invalid.
 */
export function getSelectedRowData(grid, tableLabel = "grid") {
  const label = isNonEmptyString(tableLabel) ? tableLabel.trim() : "grid";

  if (!grid || typeof grid.getSelectedRows !== "function") throw new Error(`${label} grid must expose getSelectedRows().`);

  const selectedRows = grid.getSelectedRows();
  if (!Array.isArray(selectedRows)) throw new Error(`${label} grid getSelectedRows() must return an array.`);

  const selectedData = selectedRows.map((row) => row?.getData?.()).filter(isObject);
  if (selectedData.length !== selectedRows.length) throw new Error(`Every selected row in ${label} must expose valid row data.`);

  return selectedData;
}


/**
 * Helper function to check if a specific number of rows is selected in the grid.
 * 
 * @param {String} tableId id of the table in the registry to check the selected rows from.
 * @param {Object} registry registry object that has the getGrid function to retrieve the grid instance and check the selected rows.
 * @param {Number} numberOfRows number of rows that we want to check if they are selected, default is 1.
 * 
 * @returns {{ok: true, data: {isMatch: Boolean, numberOfSelectedRows: Number}}||{ok: false, error: {message: String}}} standard response to unwrap with sync functions that returns data.
 */
export function checkSpecificNumberOfRowsSelected(tableId, registry, numberOfRows = 1) {
  // helper for the fail
  const functionName = 'checkSpecificNumberOfRowsSelected';
  const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? 'Unknown error'}`}});

  // validate the args
  if (!isNonEmptyString(tableId)) return fail('Invalid tableId');
  if (!isObject(registry)) return fail('Invalid registry');
  if (typeof registry.getGrid !== 'function') return fail('Registry does not have getGrid function');
  if (!Number.isInteger(numberOfRows) || numberOfRows < 0) return fail('numberOfRows should be a non-negative integer');

  // trim tableId for safety
  tableId = tableId.trim();

  // get the grid instance from the registry
  let selectedRows; 

  try{
    const grid = unwrapSync(registry.getGrid(tableId));
    if (!grid || typeof grid.getSelectedRows !== 'function') {
      return fail('Grid instance not found or does not have getSelectedRows function');
    }

    selectedRows = grid.getSelectedRows();

  }catch(err){
    return {
      ok: false, 
      error: {
        message: `Error caught in [${functionName}]: ${err?.message ?? 'getting the grid instance.'}`
      }
    }; 
  }; 

  // validate that selectedRows is an array
  if (!Array.isArray(selectedRows)) {
    return fail('getSelectedRows did not return an array');
  }

  // define a variable to indicate the number of selected rows
  const numberOfSelectedRows = selectedRows.length;
  // define a boolean variable to indicate if the column match or not
  const isMatch = numberOfSelectedRows === numberOfRows; 

  // check if the number of selected rows is equal to the expected number
  return {ok: true, data: {isMatch, numberOfSelectedRows}}; 

};
