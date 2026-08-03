/**
 * Graph option builders used by ECharts render callbacks.
 */

import { isNonEmptyString, isString, isNumeric, isObject} from "../../../functions/utilities/type_utilities.js";
import { aggregateSummaryRows } from "../callbacks/ui_callbacks.js";
import { unwrapSync, matchesPattern } from "../../../functions/utils.js";


// default titles
// const DEFAULT_BUDGET_PRICE_GRAPH_TITLE = "Price Evolution Graph";
// const DEFAULT_BUDGET_QTY_GRAPH_TITLE = "Qty Evolution Graph";
// const DEFAULT_BUDGET_AMOUNT_GRAPH_TITLE = "Amount Evolution Graph";
// const DEFAULT_BUDGET_MANAGEMENT_BAR_GRAPH_TITLE = "Budget Management Bar Graph";

// default colors for the graphs
const DEFAULT_BUDGET_PRICE_LINE_COLOR = "#6EE7B7";
const DEFAULT_BUDGET_QTY_LINE_COLOR = "#7CB5FF";
const DEFAULT_BUDGET_AMOUNT_LINE_COLOR = "#FFC857";
const DEFAULT_GRAPH_BACKGROUND_COLOR = "transparent";

const DEFAULT_BUDGET_MANAGEMENT_QTY_BAR_COLOR = "#4E73DF";
const DEFAULT_BUDGET_MANAGEMENT_AMOUNT_BAR_COLOR = "#F28E2B";
const DEFAULT_BUDGET_MANAGEMENT_LTA_BAR_COLOR = "#A3CB38";
const DEFAULT_BUDGET_MANAGEMENT_PRICE_ERROR_BAR_COLOR = "#2F5597";
const DEFAULT_BUDGET_MANAGEMENT_TOKEN_BAR_COLOR = "#9B6BDB";
const DEFAULT_BUDGET_MANAGEMENT_TOKEN1_BAR_COLOR = "#4DC3D9";
const DEFAULT_BUDGET_MANAGEMENT_RM_BAR_COLOR = "#FF4F87";
const DEFAULT_BUDGET_MANAGEMENT_TECHNICAL_MODIF_BAR_COLOR = "#2F5597";
const DEFAULT_GRAPH_GRID = {
    top: 18,
    left: 8,
    right: 8,
    bottom: 20,
    containLabel: true
};

// required keys for the rows used to generate the graphs
const REQUIRED_KEYS_BUDGET_PRICE_GRAPH = ["Date", "Price"];
const REQUIRED_KEYS_BUDGET_QTY_GRAPH = ["Date", "Qty"];
const REQUIRED_KEYS_BUDGET_AMOUNT_GRAPH = ["Date", "Amount"];                   // will be generated multiplying Price and Qty.
const REQUIRED_FIELDS_BUDGET_MANAGEMENT_BAR_GRAPH = ["Qty", "Amount", "LTA", "TOKEN", "TOKEN1", "RM", "PRICE ERROR", "TECHNICAL MODIF"];  // will be generated multiplying Price and Qty.
const BUDGET_MANAGEMENT_YEAR_SUFFIX_REGEX = /^(.+)\s+((?:19|20)\d{2})$/;

const HEX_COLOR_REGEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const CSS_COLOR_FUNCTION_REGEX = /^(?:rgb|rgba|hsl|hsla)\(\s*.+\)$/i;

/**
 * Create a standard sync failure response.
 *
 * @param {string} functionName name of the function reporting the error.
 * @param {string} msg error detail.
 * @returns {{ok: false, error: {message: string}}}
 */
function fail(functionName, msg) {
    return {
        ok: false,
        error: { message: `Error in [${functionName}]: ${msg ?? "Unknown error."}` }
    };
}

/**
 * Validate color values accepted by the graph option builders.
 *
 * @param {any} color candidate CSS color.
 * @returns {boolean}
 */
function isValidColor(color) {
    if (!isString(color)) return false;

    const value = color.trim();
    if (!isNonEmptyString(value)) return false;
    if (value.toLowerCase() === "transparent") return true;
    if (HEX_COLOR_REGEX.test(value) || CSS_COLOR_FUNCTION_REGEX.test(value)) return true;

    return typeof CSS !== "undefined"
        && typeof CSS.supports === "function"
        && CSS.supports("color", value);
}

/**
 * Normalize chart titles without applying a fallback.
 *
 * @param {any} title candidate chart title.
 * @returns {string | undefined}
 */
function normalizeTitle(title) {
    return isNonEmptyString(title) ? title.trim() : undefined;
}

/**
 * Build an ECharts title option only when a title is provided.
 *
 * @param {any} title candidate chart title.
 * @returns {object}
 */
function buildTitleOption(title) {
    const normalizedTitle = normalizeTitle(title);
    if (!normalizedTitle) return {};

    return {
        title: {
            text: normalizedTitle,
            left: "center",
            textStyle: {
                fontSize: 10,
                fontWeight: 600
            }
        }
    };
}

/**
 * Normalize a CSS color string, falling back when invalid.
 *
 * @param {any} color candidate CSS color.
 * @param {string} fallback color used when the candidate is invalid.
 * @returns {string}
 */
function normalizeColor(color, fallback = DEFAULT_GRAPH_BACKGROUND_COLOR) {
    if (!isString(color)) return fallback;

    const value = color.trim();
    return isValidColor(value) ? value : fallback;
}

/**
 * Read the budget price line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetPriceLineColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_PRICE_LINE_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = styles.getPropertyValue("--color-line-graph-budgetPrice").trim();
    return normalizeColor(colorLine, DEFAULT_BUDGET_PRICE_LINE_COLOR);
}

/**
 * Read the budget quantity line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetQtyLineColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_QTY_LINE_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = styles.getPropertyValue("--color-line-graph-budgetQty").trim();
    return normalizeColor(colorLine, DEFAULT_BUDGET_QTY_LINE_COLOR);
}

/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetAmountLineColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_AMOUNT_LINE_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-line-graph-budgetAmount").trim()
        || styles.getPropertyValue("--color-line-graph-budgetAmpount").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_AMOUNT_LINE_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementQtyBarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_QTY_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-qty").trim()
        || styles.getPropertyValue("--color-bar-graph-qty").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_QTY_BAR_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementAmountBarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_AMOUNT_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-amount").trim()
        || styles.getPropertyValue("--color-bar-graph-amount").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_AMOUNT_BAR_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementLTABarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_LTA_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-LTA").trim()
        || styles.getPropertyValue("--color-bar-graph-LTA").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_LTA_BAR_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementTOKENBarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_TOKEN_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-TOKEN").trim()
        || styles.getPropertyValue("--color-bar-graph-TOKEN").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_TOKEN_BAR_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementTOKEN1BarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_TOKEN1_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-TOKEN1").trim()
        || styles.getPropertyValue("--color-bar-graph-TOKEN1").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_TOKEN1_BAR_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementRMBarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_RM_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-RM").trim()
        || styles.getPropertyValue("--color-bar-graph-RM").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_RM_BAR_COLOR);
}


/**
 * Read the budget amount line color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementPRICEERRORBarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_PRICE_ERROR_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = (
        styles.getPropertyValue("--color-bar-graph-PRICE_ERROR").trim()
        || styles.getPropertyValue("--color-bar-graph-PRICE_ERROR").trim()
    );
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_PRICE_ERROR_BAR_COLOR);
}

/**
 * Read the technical-modification bar color from CSS variables when running in the renderer.
 *
 * @returns {string}
 */
function getBudgetManagementTechnicalModifBarColor() {
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return DEFAULT_BUDGET_MANAGEMENT_TECHNICAL_MODIF_BAR_COLOR;
    }

    const styles = getComputedStyle(document.documentElement);
    const colorLine = styles.getPropertyValue("--color-bar-graph-TECHNICAL_MODIF").trim();
    return normalizeColor(colorLine, DEFAULT_BUDGET_MANAGEMENT_TECHNICAL_MODIF_BAR_COLOR);
}


/**
 * Build the exact price graph payload expected by echartInstance.setOption(options).
 *
 * @param {object} cfg option builder config.
 * @param {string} cfg.title chart title.
 * @param {string} cfg.backgroundColor chart background color.
 * @param {Array} cfg.xAxisData Date values.
 * @param {Array} cfg.yAxisData Price values.
 * @returns {object}
 */
function buildBudgetPriceLineGraphOptions({
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR,
    xAxisData = [],
    yAxisData = []
} = {}) {
    const colorLine = getBudgetPriceLineColor();

    return {
        backgroundColor: normalizeColor(backgroundColor, DEFAULT_GRAPH_BACKGROUND_COLOR),
        ...buildTitleOption(title),
        tooltip: {
            trigger: "axis"
        },
        grid: {
            ...DEFAULT_GRAPH_GRID
        },
        xAxis: {
            type: "category",
            data: xAxisData
        },
        yAxis: {
            type: "value",
        },
        series: [
            {
                data: yAxisData,
                type: "line",
                showSymbol: false,
                lineStyle: {
                    color: colorLine
                },
                itemStyle: {
                    color: colorLine
                }
            }
        ]
    };
}

/**
 * Build the exact quantity graph payload expected by echartInstance.setOption(options).
 *
 * @param {object} cfg option builder config.
 * @param {string} cfg.title chart title.
 * @param {string} cfg.backgroundColor chart background color.
 * @param {Array} cfg.xAxisData Date values.
 * @param {Array} cfg.yAxisData Quantity values.
 * @returns {object}
 */
function buildBudgetQtyLineGraphOptions({
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR,
    xAxisData = [],
    yAxisData = []
} = {}) {
    const colorLine = getBudgetQtyLineColor();

    return {
        backgroundColor: normalizeColor(backgroundColor, DEFAULT_GRAPH_BACKGROUND_COLOR),
        ...buildTitleOption(title),
        tooltip: {
            trigger: "axis"
        },
        grid: {
            ...DEFAULT_GRAPH_GRID
        },
        xAxis: {
            type: "category",
            data: xAxisData
        },
        yAxis: {
            type: "value",
        },
        series: [
            {
                data: yAxisData,
                type: "line",
                showSymbol: false,
                lineStyle: {
                    color: colorLine
                },
                itemStyle: {
                    color: colorLine
                }
            }
        ]
    };
}

/**
 * Build the exact amount graph payload expected by echartInstance.setOption(options).
 *
 * @param {object} cfg option builder config.
 * @param {string} cfg.title chart title.
 * @param {string} cfg.backgroundColor chart background color.
 * @param {Array} cfg.xAxisData Date values.
 * @param {Array} cfg.yAxisData Amount values.
 * @returns {object}
 */
function buildBudgetAmountLineGraphOptions({
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR,
    xAxisData = [],
    yAxisData = []
} = {}) {
    const colorLine = getBudgetAmountLineColor();

    return {
        backgroundColor: normalizeColor(backgroundColor, DEFAULT_GRAPH_BACKGROUND_COLOR),
        ...buildTitleOption(title),
        tooltip: {
            trigger: "axis"
        },
        grid: {
            ...DEFAULT_GRAPH_GRID
        },
        xAxis: {
            type: "category",
            data: xAxisData
        },
        yAxis: {
            type: "value",
        },
        series: [
            {
                data: yAxisData,
                type: "line",
                showSymbol: false,
                lineStyle: {
                    color: colorLine
                },
                itemStyle: {
                    color: colorLine
                }
            }
        ]
    };
};


/**
 * Build the exact budget management bar graph payload expected by echartInstance.setOption(options).
 *
 * @param {object} cfg option builder config.
 * @param {string} cfg.title chart title.
 * @param {string} cfg.backgroundColor chart background color.
 * @param {Object} cfg.dataByYear object keyed by year with values for each required field.
 *
 * @returns {object} options object for ECharts bar graph.
 */
function buildBudgetManagementBarGraphOptions({
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR,
    dataByYear = {}
} = {}) {
    const qtyBarColor = getBudgetManagementQtyBarColor();
    const amountBarColor = getBudgetManagementAmountBarColor();
    const ltaBarColor = getBudgetManagementLTABarColor();
    const tokenBarColor = getBudgetManagementTOKENBarColor();
    const token1BarColor = getBudgetManagementTOKEN1BarColor();
    const rmBarColor = getBudgetManagementRMBarColor();
    const priceErrorBarColor = getBudgetManagementPRICEERRORBarColor();
    const technicalModifBarColor = getBudgetManagementTechnicalModifBarColor();

    // generate the series for the bar graph
    // get the years
    const yearlyData = isRowObject(dataByYear) ? dataByYear : {};
    const years = Object.keys(yearlyData).sort((a, b) => Number(a) - Number(b));

    // generate the series for each required field
    const QtySeries = getBudgetManagementBarSeriesData(years, yearlyData, "Qty");
    const AmountSeries = getBudgetManagementBarSeriesData(years, yearlyData, "Amount");
    const LTASeries = getBudgetManagementBarSeriesData(years, yearlyData, "LTA");
    const TOKENSeries = getBudgetManagementBarSeriesData(years, yearlyData, "TOKEN");
    const TOKEN1Series = getBudgetManagementBarSeriesData(years, yearlyData, "TOKEN1");
    const RMSeries = getBudgetManagementBarSeriesData(years, yearlyData, "RM");
    const PRICEERRORSeries = getBudgetManagementBarSeriesData(years, yearlyData, "PRICE ERROR");
    const TECHNICALMODIFSeries = getBudgetManagementBarSeriesData(years, yearlyData, "TECHNICAL MODIF");

    // generate the options object for the bargraph
    const options = {
        backgroundColor: normalizeColor(backgroundColor, DEFAULT_GRAPH_BACKGROUND_COLOR),
        ...buildTitleOption(title),
        tooltip: {},
        grid: {
            ...DEFAULT_GRAPH_GRID
        },
        xAxis: {
            type: 'category',
            data: years
        },
        yAxis: {
            type: 'value'
        },
        series: [
            {
                name: "Qty",
                type: "bar",
                data: QtySeries,
                itemStyle: {
                    color: qtyBarColor
                }
            },
            {
                name: "Amount",
                type: "bar",
                data: AmountSeries,
                itemStyle: {
                    color: amountBarColor
                }
            },
            {
                name: "LTA",
                type: "bar",
                data: LTASeries,
                itemStyle: {
                    color: ltaBarColor
                }
            },
            {
                name: "TOKEN",
                type: "bar",
                data: TOKENSeries,
                itemStyle: {
                    color: tokenBarColor
                }
            },
            {
                name: "TOKEN1",
                type: "bar",
                data: TOKEN1Series,
                itemStyle: {
                    color: token1BarColor
                }
            },
            {
                name: "RM",
                type: "bar",
                data: RMSeries,
                itemStyle: {
                    color: rmBarColor
                }
            },
            {
                name: "PRICE ERROR",
                type: "bar",
                data: PRICEERRORSeries,
                itemStyle: {
                    color: priceErrorBarColor
                }
            },
            {
                name: "TECHNICAL MODIF",
                type: "bar",
                data: TECHNICALMODIFSeries,
                itemStyle: {
                    color: technicalModifBarColor
                }
            }
        ]
    };

    return options;

};

/**
 * Build one numeric series array from the dataByYear map.
 *
 * @param {String[]} years ordered year labels.
 * @param {Object} dataByYear object keyed by year.
 * @param {String} field budget-management field name.
 * @returns {Number[]}
 */
function getBudgetManagementBarSeriesData(years, dataByYear, field) {
    return years.map(year => {
        const value = dataByYear?.[year]?.[field] ?? 0;
        const numericValue = Number(value);
        return Number.isFinite(numericValue) ? numericValue : 0;
    });
}

/**
 * Parse a yearly budget-management total column into its graph field and year.
 *
 * @param {String} columnName table column name.
 * @returns {{field: String, year: String} | null}
 */
function parseBudgetManagementTotalColumn(columnName) {
    const match = String(columnName ?? "").trim().match(BUDGET_MANAGEMENT_YEAR_SUFFIX_REGEX);
    if (!match) return null;

    const field = match[1].trim();
    const year = match[2];
    if (!REQUIRED_FIELDS_BUDGET_MANAGEMENT_BAR_GRAPH.includes(field)) return null;

    return { field, year };
}


/**
 * Check whether a value is a plain row object.
 *
 * @param {any} row candidate row.
 * @returns {boolean}
 */
function isRowObject(row) {
    return row !== null && typeof row === "object" && !Array.isArray(row);
}

/**
 * Validate that graph input rows have the keys needed to build an option payload.
 *
 * @param {object[]} rows row objects, usually from an Arquero row extraction.
 * @param {string[]} requiredKeys keys required by the chart.
 * @param {string} functionName caller name used in errors.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
function validateGraphRows(rows, requiredKeys, functionName) {
    if (!Array.isArray(rows)) {
        return fail(functionName, "Rows must be an array of row objects.");
    }

    for (let index = 0; index < rows.length; index++) {
        const row = rows[index];
        if (!isRowObject(row)) {
            return fail(functionName, `Row at index ${index} must be an object.`);
        }

        for (const key of requiredKeys) {
            if (!(key in row)) {
                return fail(
                    functionName,
                    `Row at index ${index} is missing required key "${key}". Required keys are: ${requiredKeys.join(", ")}.`
                );
            }
        }
    }

    return { ok: true };
}

/**
 * Extract a single column as a plain array from row objects.
 *
 * @param {object[]} rows row objects.
 * @param {string} columnName key to read from each row.
 * @returns {Array}
 */
function getRowsColumnArray(rows, columnName) {
    return rows.map(row => row[columnName]);
}

/**
 * Validate ECharts line data arrays after they are extracted from rows.
 *
 * @param {Array} xAxisData Date/category values.
 * @param {Array} yAxisData numeric series values.
 * @param {string} functionName caller name used in errors.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
function validateLineGraphDataArrays(xAxisData, yAxisData, functionName) {
    if (xAxisData.length !== yAxisData.length) {
        return fail(functionName, "X-axis and Y-axis data arrays must have the same length.");
    }

    if (yAxisData.some(value => !isNumeric(value))) {
        return fail(functionName, "Y-axis data array must contain only numeric values.");
    }

    if (xAxisData.some(value => !isNonEmptyString(value))) {
        return fail(functionName, "X-axis data array must contain only non-empty string values.");
    }

    return { ok: true };
}

/**
 * Generate the budget price line-chart options for ECharts.
 *
 * @param {object[]} rows Row objects with Date and Price keys.
 * @param {string} title chart title.
 * @param {string} backgroundColor valid CSS color for the chart background.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
export function generateOptionsForBudgetPriceGraphLineChart(
    rows,
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR
) {
    const functionName = "generateOptionsForBudgetPriceGraphLineChart";

    const rowsValidation = validateGraphRows(rows, REQUIRED_KEYS_BUDGET_PRICE_GRAPH, functionName);
    if (!rowsValidation.ok) return rowsValidation;

    // ECharts consumes plain arrays, so pull each needed field from the row objects.
    const xAxisData = getRowsColumnArray(rows, "Date");
    const yAxisData = getRowsColumnArray(rows, "Price");

    const dataValidation = validateLineGraphDataArrays(xAxisData, yAxisData, functionName);
    if (!dataValidation.ok) return dataValidation;

    return {
        ok: true,
        data: buildBudgetPriceLineGraphOptions({
            title,
            backgroundColor,
            xAxisData,
            yAxisData
        })
    };
}


/**
 * Generate an empty budget price line-chart option object for ECharts.
 *
 * @param {string} title chart title.
 * @param {string} backgroundColor valid CSS color for the chart background.
 * @returns {{ok: true, data: object}}
 */
export function generateEmptyOptionsForBudgetPriceGraphLineChart(
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR
) {
    // Keep the axis/series shape identical to the populated chart so setOption can replace either state.
    return {
        ok: true,
        data: buildBudgetPriceLineGraphOptions({
            title,
            backgroundColor,
            xAxisData: [],
            yAxisData: []
        })
    };
}


/**
 * Generate the budget qty line-chart options for ECharts.
 *
 * @param {object[]} rows Row objects with Date and Qty keys.
 * @param {string} title chart title.
 * @param {string} backgroundColor valid CSS color for the chart background.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
export function generateOptionsForBudgetQtyGraphLineChart(
    rows,
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR
) {
    const functionName = "generateOptionsForBudgetQtyGraphLineChart";

    const rowsValidation = validateGraphRows(rows, REQUIRED_KEYS_BUDGET_QTY_GRAPH, functionName);
    if (!rowsValidation.ok) return rowsValidation;

    // ECharts consumes plain arrays, so pull each needed field from the row objects.
    const xAxisData = getRowsColumnArray(rows, "Date");
    const yAxisData = getRowsColumnArray(rows, "Qty");

    const dataValidation = validateLineGraphDataArrays(xAxisData, yAxisData, functionName);
    if (!dataValidation.ok) return dataValidation;

    return {
        ok: true,
        data: buildBudgetQtyLineGraphOptions({
            title,
            backgroundColor,
            xAxisData,
            yAxisData
        })
    };
}


/**
 * Generate an empty budget qty line-chart option object for ECharts.
 *
 * @param {string} title chart title.
 * @param {string} backgroundColor valid CSS color for the chart background.
 * @returns {{ok: true, data: object}}
 */
export function generateEmptyOptionsForBudgetQtyGraphLineChart(
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR
) {
    // Keep the axis/series shape identical to the populated chart so setOption can replace either state.
    return {
        ok: true,
        data: buildBudgetQtyLineGraphOptions({
            title,
            backgroundColor,
            xAxisData: [],
            yAxisData: []
        })
    };
}

/**
 * Generate the budget amount line-chart options for ECharts.
 *
 * Amount is calculated per matching Date as Qty * Price.
 *
 * @param {object[]} rowsBudgetQty Row objects with Date and Qty keys.
 * @param {object[]} rowsBudgetPrice Row objects with Date and Price keys.
 * @param {string} title chart title.
 * @param {string} backgroundColor valid CSS color for the chart background.
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
export function generateOptionsForBudgetAmountGraphLineChart(
    rowsBudgetQty,
    rowsBudgetPrice,
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR
){
    // first we need to validate the rowsBudgetQty and rowsBudgetPrice
    const functionName = "generateOptionsForBudgetAmountGraphLineChart";

    // validate the rows
    const qtyRowsValidation = validateGraphRows(rowsBudgetQty, REQUIRED_KEYS_BUDGET_QTY_GRAPH, functionName);
    if (!qtyRowsValidation.ok) return qtyRowsValidation;

    const priceRowsValidation = validateGraphRows(rowsBudgetPrice, REQUIRED_KEYS_BUDGET_PRICE_GRAPH, functionName);
    if (!priceRowsValidation.ok) return priceRowsValidation;

    const qtyDates = getRowsColumnArray(rowsBudgetQty, "Date");
    const qtyValues = getRowsColumnArray(rowsBudgetQty, "Qty");
    const priceDates = getRowsColumnArray(rowsBudgetPrice, "Date");
    const priceValues = getRowsColumnArray(rowsBudgetPrice, "Price");

    const qtyDataValidation = validateLineGraphDataArrays(qtyDates, qtyValues, functionName);
    if (!qtyDataValidation.ok) return qtyDataValidation;

    const priceDataValidation = validateLineGraphDataArrays(priceDates, priceValues, functionName);
    if (!priceDataValidation.ok) return priceDataValidation;

    // generate the rows for the amount graph by multiplying the qty and price for each date
    const priceRowsByDate = new Map(rowsBudgetPrice.map(rowPrice => [rowPrice.Date, rowPrice]));
    const rowsBudgetAmount = [];
    for (const rowQty of rowsBudgetQty) {
        const rowPrice = priceRowsByDate.get(rowQty.Date);
        if (!rowPrice) {
            return fail(functionName, `No matching price for date "${rowQty.Date}".`);
        }

        rowsBudgetAmount.push({
            Date: rowQty.Date,
            Amount: rowQty.Qty * rowPrice.Price
        });
    }

    const amountRowsValidation = validateGraphRows(rowsBudgetAmount, REQUIRED_KEYS_BUDGET_AMOUNT_GRAPH, functionName);
    if (!amountRowsValidation.ok) return amountRowsValidation;

    // ECharts consumes plain arrays, so pull each needed field from the row objects.
    const xAxisData = getRowsColumnArray(rowsBudgetAmount, "Date");
    const yAxisData = getRowsColumnArray(rowsBudgetAmount, "Amount");

    const amountDataValidation = validateLineGraphDataArrays(xAxisData, yAxisData, functionName);
    if (!amountDataValidation.ok) return amountDataValidation;

    return {
        ok: true,
        data: buildBudgetAmountLineGraphOptions({
            title,
            backgroundColor,
            xAxisData,
            yAxisData
        })
    };
}


/**
 * Generate an empty budget amount line-chart option object for ECharts.
 *
 * @param {string} title chart title.
 * @param {string} backgroundColor valid CSS color for the chart background.
 * @returns {{ok: true, data: object}}
 */
export function generateEmptyOptionsForBudgetAmountGraphLineChart(
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR
) {
    // Keep the axis/series shape identical to the populated chart so setOption can replace either state.
    return {
        ok: true,
        data: buildBudgetAmountLineGraphOptions({
            title,
            backgroundColor,
            xAxisData: [],
            yAxisData: []
        })
    };
}


/**
 *
 * Function should generate the budget management bar graph options for ECharts.
 *
 * Function has to validate the rows as an array.
 * Function has to get the first row to get the columns that we need to generate the bar graph.
 * Function has to validate the input table and generate the options for the bar graph.
 * Function has to get the columns that we need to generate the bar graph and aggregate the rows by year.
 * Function has to get the aggregated values for each year and generate the dataByYear object.
 * Function should get the years from this columns and generate the dataByYear object.
 *
 * Function should generate the dataByYear object from the aggregate values of the columns:
 * dataByYear = {
 *   "2020": {
 *     "Qty": 100,
 *     "Amount": 1000,
 *     "LTA": 10,
 *     "TOKEN": 5,
 *     "TOKEN1": 2,
 *     "RM": 1,
 *     "PRICE ERROR": 0,
 *     },
 *    "2021": ...
 * }
 *
 * Function has to call the 'buildBudgetManagementBarGraphOptions' function to generate the options for the bar graph with the dataByYear object.
 * Function should return an object with the options for the bar graph.
 *
 * @param {Object[]} rows
 * @param {String} title
 * @param {String} backgroundColor
 * @returns {{ok: true, data: object} | {ok: false, error: {message: string}}}
 */
export function generateOptionsForBudgetManagementBarGraph(
    rows,
    title,
    backgroundColor = DEFAULT_GRAPH_BACKGROUND_COLOR,
){
    const functionName = `generateOptionsForBudgetManagementBarGraph`;

    // validate args
    if (!Array.isArray(rows)) {
        return fail(functionName, "Input must be an array of rows.");
    }
    // validate the rows are objects
    const rowsValidation = validateGraphRows(rows, [], functionName);
    if (!rowsValidation.ok) {
        return rowsValidation;
    }

    if (rows.length === 0) {
        return {
            ok: true,
            data: buildBudgetManagementBarGraphOptions({
                title,
                backgroundColor,
                dataByYear: {}
            })
        };
    }

    // get the first element of the array.
    const firstRow = rows[0];
    // get the keys of the first element of the array.
    const firstRowKeys = Object.keys(firstRow);

    // get the summary columns
    const summaryCols = firstRowKeys.filter(key => {
        if (!matchesPattern(key, null)) return false;
        return parseBudgetManagementTotalColumn(key) !== null;
    });
    if (summaryCols.length === 0) {
        return fail(functionName, "Rows must include at least one yearly budget-management total column.");
    }

    // get the aggregated columns
    const aggregatedRows = aggregateSummaryRows(rows, summaryCols);

    // get all the years for the column
    const years = Array.from(new Set(
        summaryCols
            .map(col => parseBudgetManagementTotalColumn(col)?.year)
            .filter(isNonEmptyString)
    )).sort((a, b) => Number(a) - Number(b));

    // generate an object where the years will be the keys
    const dataByYear = {};
    for (const year of years) {
        for (const field of REQUIRED_FIELDS_BUDGET_MANAGEMENT_BAR_GRAPH) {
            const fieldName = `${field} ${year}`;
            if (!dataByYear[year]) dataByYear[year] = {};
            dataByYear[year][field] = aggregatedRows[fieldName] ?? 0;
        }
    };

    // call the graph generator.
    const options = buildBudgetManagementBarGraphOptions({
        title,
        backgroundColor,
        dataByYear
    });

    // return ok and the options
    return {ok: true, data: options};
}

/**
 * Read a grid from the page grid registry.
 *
 * @param {Object} registry registry object that exposes getGrid.
 * @param {String} tableId table id to resolve.
 * @param {String} functionName caller name used in errors.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}}
 */
function getGridFromRegistry(registry, tableId, functionName) {
    if (!isObject(registry) || typeof registry.getGrid !== "function") {
        return fail(functionName, "Invalid registry: missing getGrid method.");
    }

    try {
        return {
            ok: true,
            data: unwrapSync(registry.getGrid(tableId))
        };
    } catch (err) {
        return fail(functionName, `Could not get grid for tableId "${tableId}". Error: ${err?.message ?? "Unknown error."}`);
    }
}

/**
 * Read a graph from the page graph registry.
 *
 * @param {Object} graphRegistry registry object that exposes getGraph.
 * @param {String} graphId graph id to resolve.
 * @param {String} functionName caller name used in errors.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: string}}}
 */
function getGraphFromRegistry(graphRegistry, graphId, functionName) {
    if (!isObject(graphRegistry) || typeof graphRegistry.getGraph !== "function") {
        return fail(functionName, "Invalid graphRegistry: missing getGraph method.");
    }

    try {
        return {
            ok: true,
            data: unwrapSync(graphRegistry.getGraph(graphId))
        };
    } catch (err) {
        return fail(functionName, `Could not get graph for id "${graphId}". Error: ${err?.message ?? "Unknown error."}`);
    }
}

/**
 * Get all row objects from a Tabulator grid.
 *
 * @param {Object} grid Tabulator grid-like object.
 * @param {String} gridName readable grid name for error messages.
 * @param {String} functionName caller name used in errors.
 * @returns {{ok: true, data: Object[]} | {ok: false, error: {message: string}}}
 */
function getGridDataRows(grid, gridName, functionName) {
    if (!grid || typeof grid.getData !== "function") {
        return fail(functionName, `${gridName} must expose getData().`);
    }

    const rows = grid.getData();
    if (!Array.isArray(rows)) {
        return fail(functionName, `Could not get data from ${gridName}.`);
    }

    return { ok: true, data: rows };
}

/**
 * Get selected row data objects from a Tabulator grid.
 *
 * @param {Object} grid Tabulator grid-like object.
 * @param {String} gridName readable grid name for error messages.
 * @param {String} functionName caller name used in errors.
 * @returns {{ok: true, data: Object[]} | {ok: false, error: {message: string}}}
 */
function getSelectedGridRowsData(grid, gridName, functionName) {
    if (!grid || typeof grid.getSelectedRows !== "function") {
        return fail(functionName, `${gridName} must expose getSelectedRows().`);
    }

    const selectedRows = grid.getSelectedRows();
    if (!Array.isArray(selectedRows)) {
        return fail(functionName, `Could not get selected rows from ${gridName}.`);
    }

    return {
        ok: true,
        data: selectedRows.map(row => row?.getData?.()).filter(isObject)
    };
}

/**
 * Function that will be used as a helper for the hook function 'recreateGraphsForBudgetManagementPage' after the event 'afterGraphContainersShown'.
 *
 * Function has to validate that the dtBudgetManagementGrid has one selected row.
 * Function has to render if there is only one selected row, and empty the graph under any other circumstance.
 *
 * If we have to render the graphs and not empty them:
 *  - get the grid of each table
 *  - pass the rows to the options generator
 *  - set the options to the graphs.
 *
 * Function has to render the quantity, amount and price linegraphs.
 *
 * @param {String} dtBudgetQtyViewTableId id of the grid that feeds the quantity graph.
 * @param {String} dtBudgetPriceViewTableId id of the grid that feeds the price graph.
 * @param {String} dtBudgetManagementTableId id of the grid that feeds the management data.
 * @param {String} dtBudgetAmountGraphId id of the graph that will show the amount data.
 * @param {Object} registry registry object that provides access to grids.
 * @param {Object} graphRegistry graphRegistry object that provides access to graphs.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function renderQtyAmountPriceGraphs(
    dtBudgetQtyViewTableId,
    dtBudgetPriceViewTableId,
    dtBudgetManagementTableId,
    dtBudgetAmountGraphId,
    registry,
    graphRegistry
) {
    const functionName = "renderQtyAmountPriceGraphs";

    const qtyGridResult = getGridFromRegistry(registry, dtBudgetQtyViewTableId, functionName);
    if (!qtyGridResult.ok) return qtyGridResult;

    const priceGridResult = getGridFromRegistry(registry, dtBudgetPriceViewTableId, functionName);
    if (!priceGridResult.ok) return priceGridResult;

    const managementGridResult = getGridFromRegistry(registry, dtBudgetManagementTableId, functionName);
    if (!managementGridResult.ok) return managementGridResult;

    const qtyGraphResult = getGraphFromRegistry(graphRegistry, dtBudgetQtyViewTableId, functionName);
    if (!qtyGraphResult.ok) return qtyGraphResult;

    const priceGraphResult = getGraphFromRegistry(graphRegistry, dtBudgetPriceViewTableId, functionName);
    if (!priceGraphResult.ok) return priceGraphResult;

    const amountGraphResult = getGraphFromRegistry(graphRegistry, dtBudgetAmountGraphId, functionName);
    if (!amountGraphResult.ok) return amountGraphResult;

    const dtBudgetQtyViewGrid = qtyGridResult.data;
    const dtBudgetPriceViewGrid = priceGridResult.data;
    const dtBudgetManagementGrid = managementGridResult.data;
    const dtBudgetQtyViewGraph = qtyGraphResult.data;
    const dtBudgetPriceViewGraph = priceGraphResult.data;
    const dtBudgetAmountGraph = amountGraphResult.data;

    const selectedRowsResult = getSelectedGridRowsData(dtBudgetManagementGrid, "dtBudgetManagementGrid", functionName);
    if (!selectedRowsResult.ok) return selectedRowsResult;

    try {
        if (selectedRowsResult.data.length !== 1) {
            dtBudgetQtyViewGraph.setOption(unwrapSync(generateEmptyOptionsForBudgetQtyGraphLineChart()), true);
            dtBudgetAmountGraph.setOption(unwrapSync(generateEmptyOptionsForBudgetAmountGraphLineChart()), true);
            dtBudgetPriceViewGraph.setOption(unwrapSync(generateEmptyOptionsForBudgetPriceGraphLineChart()), true);

            return { ok: true };
        }

        const qtyRowsResult = getGridDataRows(dtBudgetQtyViewGrid, "dtBudgetQtyViewGrid", functionName);
        if (!qtyRowsResult.ok) return qtyRowsResult;

        const priceRowsResult = getGridDataRows(dtBudgetPriceViewGrid, "dtBudgetPriceViewGrid", functionName);
        if (!priceRowsResult.ok) return priceRowsResult;

        const budgetQtyGraphOptions = unwrapSync(generateOptionsForBudgetQtyGraphLineChart(qtyRowsResult.data));
        const budgetAmountGraphOptions = unwrapSync(generateOptionsForBudgetAmountGraphLineChart(qtyRowsResult.data, priceRowsResult.data));
        const budgetPriceGraphOptions = unwrapSync(generateOptionsForBudgetPriceGraphLineChart(priceRowsResult.data));

        dtBudgetQtyViewGraph.setOption(budgetQtyGraphOptions, true);
        dtBudgetAmountGraph.setOption(budgetAmountGraphOptions, true);
        dtBudgetPriceViewGraph.setOption(budgetPriceGraphOptions, true);

        return { ok: true };
    } catch (err) {
        return fail(
            functionName,
            `Could not render graphs for ids [${dtBudgetQtyViewTableId}, ${dtBudgetPriceViewTableId}, ${dtBudgetAmountGraphId}]. Error: ${err?.message ?? "Unknown error."}`
        );
    }
}

/**
 * Function that will be set as a hook after the event 'afterGraphContainersShown'.
 *
 * Function has to get the selected rows from the grid OR all the rows if no row is selected.
 *
 * Function has to get the options for the graph from the ./callbacks file and set them to the graph.
 *
 * @param {String} dtBudgetManagementTableId id of the grid that feeds the management data.
 * @param {Object} registry registry object that provides access to grids.
 * @param {Object} graphRegistry graphRegistry object that provides access to graphs.
 *
 * @returns {{ok: true} | {ok: false, error: {message: string}}} standard response for sync functions.
 */
export function renderDtBudgetManagementBarGraph(dtBudgetManagementTableId, registry, graphRegistry) {
    const functionName = "renderDtBudgetManagementBarGraph";

    const managementGridResult = getGridFromRegistry(registry, dtBudgetManagementTableId, functionName);
    if (!managementGridResult.ok) return managementGridResult;

    const managementGraphResult = getGraphFromRegistry(graphRegistry, dtBudgetManagementTableId, functionName);
    if (!managementGraphResult.ok) return managementGraphResult;

    const selectedRowsResult = getSelectedGridRowsData(managementGridResult.data, "dtBudgetManagementGrid", functionName);
    if (!selectedRowsResult.ok) return selectedRowsResult;

    let rowsForGraph = selectedRowsResult.data;
    if (rowsForGraph.length === 0) {
        const allRowsResult = getGridDataRows(managementGridResult.data, "dtBudgetManagementGrid", functionName);
        if (!allRowsResult.ok) return allRowsResult;
        rowsForGraph = allRowsResult.data;
    }

    try {
        const budgetManagementGraphOptions = unwrapSync(generateOptionsForBudgetManagementBarGraph(rowsForGraph));
        managementGraphResult.data.setOption(budgetManagementGraphOptions, true);
    } catch (err) {
        return fail(
            functionName,
            `Could not render graph for tableId "${dtBudgetManagementTableId}". Error: ${err?.message ?? "Unknown error."}`
        );
    }

    return { ok: true };
}
