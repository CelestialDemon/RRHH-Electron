import {
    unwrap,
    unwrapSync,
    fail,
    failCatch,
    createOperationGroupId
} from "../../../functions/utils.js";
import { 
    isString, 
    isNonEmptyString, 
    isObject,
    isEchartGraph,
    isTabulatorGrid
 } from "../../../functions/utilities/type_utilities.js";
import {
    formatToGridIndexString
} from "../../../functions/utilities/data_formatting_utilities.js";

import { 
    getEmployeeIdFromFormattedIndex,
    getPositionNamesFromEmployeeData,
    generateGraphIndexForRegistry,
    getGraphUnsafe,
    hasRenderableGraphSize,
    renderRadarSkillMap
} from "./helpers.js";
import {
    makeAddClassOp,
    makeRemoveClassOp
} from "../../../functions/operations/generation/class_ops.js";

// constants with the default color
// light mode
const DEFAULT_RADAR_GRAPH_POSITION_LINE_COLOR_LIGHT = "#C2410C";
const DEFAULT_RADAR_GRAPH_SKILL_LINE_COLOR_LIGHT = "#0369A1";
const DEFAULT_RADAR_GRAPH_LABEL_COLOR_LIGHT = "#1E293B";
const DEFAULT_RADAR_GRAPH_GRID_LINE_COLOR_LIGHT = "rgba(51, 65, 85, 0.38)";
const DEFAULT_RADAR_GRAPH_1_DIVISION_FILL_COLOR_LIGHT = "rgba(248, 250, 252, 0.58)";
const DEFAULT_RADAR_GRAPH_2_DIVISION_FILL_COLOR_LIGHT = "rgba(226, 232, 240, 0.56)";
const DEFAULT_RADAR_GRAPH_3_DIVISION_FILL_COLOR_LIGHT = "rgba(203, 213, 225, 0.5)";
const DEFAULT_RADAR_GRAPH_4_DIVISION_FILL_COLOR_LIGHT = "rgba(148, 163, 184, 0.34)";

const HEX_COLOR_REGEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;
const CSS_COLOR_FUNCTION_REGEX = /^(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(.+\)$/i;
const DEFAULT_GRAPH_BACKGROUND_COLOR = "#ffffff";
const RADAR_SCORE_MAX = 4;
const RADAR_AXIS_NAME_BASE_GAP = 10;
const RADAR_RADIUS_PERCENT = 74;
const RADAR_START_ANGLE_DEGREES = 90;
const RADAR_HIGHLIGHT_GRAPHIC_IDS = [
    'radar-skill-highlight-axis',
    'radar-skill-highlight-position',
    'radar-skill-highlight-employee'
];


// dark mode
const DEFAULT_RADAR_GRAPH_POSITION_LINE_COLOR_DARK = "#FBBF24";
const DEFAULT_RADAR_GRAPH_SKILL_LINE_COLOR_DARK = "#22D3EE";
const DEFAULT_RADAR_GRAPH_LABEL_COLOR_DARK = "#F8FAFC";
const DEFAULT_RADAR_GRAPH_GRID_LINE_COLOR_DARK = "rgba(226, 232, 240, 0.45)";
const DEFAULT_RADAR_GRAPH_1_DIVISION_FILL_COLOR_DARK = "rgba(15, 23, 42, 0.28)";
const DEFAULT_RADAR_GRAPH_2_DIVISION_FILL_COLOR_DARK = "rgba(30, 41, 59, 0.36)";
const DEFAULT_RADAR_GRAPH_3_DIVISION_FILL_COLOR_DARK = "rgba(51, 65, 85, 0.4)";
const DEFAULT_RADAR_GRAPH_4_DIVISION_FILL_COLOR_DARK = "rgba(71, 85, 105, 0.42)";

// valid themes for the radar graph
const VALID_THEMES = new Set(['light', 'dark']);

// default hidden class
const DEFAULT_HIDDEN_CLASS = 'hidden';
const SKILL_FIELD_PATTERN = /^skill_\d+$/;

// Only one radar host exists in the popup. Keep the data for the graph currently
// attached to that host so a theme change can recreate it with the ECharts theme.
let activeRadarGraphState = null;

// Historical ECharts prototype retained as a visual reference. The production
// builder below uses the application's 0-4 score range and themed CSS colors.
/**
option = {
  color: ['#67F9D8', '#FFE434'],

  title: {
    text: 'Customized Radar Chart',
    left: 'center'
  },

  legend: {
    data: ['Data A', 'Data B'],
    bottom: 10
  },

  radar: {
    indicator: [
      { text: 'Indicator1' },
      { text: 'Indicator2' },
      { text: 'Indicator3' },
      { text: 'Indicator4' },
      { text: 'Indicator5' }
    ],

    center: ['50%', '50%'],
    radius: '65%',
    startAngle: 90,
    splitNumber: 5,
    shape: 'circle',

    axisName: {
      formatter: '【{value}】',
      color: '#428BD4'
    },

    splitArea: {
      areaStyle: {
        color: [
          '#77EADF',
          '#26C3BE',
          '#64AFE9',
          '#428BD4',
          '#64AFE9'
        ],
        shadowColor: 'rgba(0, 0, 0, 0.2)',
        shadowBlur: 10
      }
    },

    axisLine: {
      lineStyle: {
        color: 'rgba(211, 253, 250, 0.8)'
      }
    },

    splitLine: {
      lineStyle: {
        color: 'rgba(211, 253, 250, 0.8)'
      }
    }
  },

  series: [
    {
      type: 'radar',

      emphasis: {
        lineStyle: {
          width: 4
        }
      },

      data: [
        {
          value: [100, 8, 0.4, -80, 2000],
          name: 'Data A'
        },
        {
          value: [60, 5, 0.3, -100, 1500],
          name: 'Data B',
          areaStyle: {
            color: 'rgba(255, 228, 52, 0.6)'
          }
        }
      ]
    }
  ]
};
 */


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
 * Read the active theme from the document element dataset.
 * @returns {string} current theme OR 'light' if not found.
 */
function getTheme(){
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return "light";
    }
    const documentElementTheme = document.documentElement?.dataset?.theme;
    const theme = isNonEmptyString(documentElementTheme)
        ? documentElementTheme.trim().toLowerCase()
        : "light";

    return VALID_THEMES.has(theme) ? theme : "light";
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

/** Read a radar graph color from the active CSS theme, with a theme fallback. */
function getRadarGraphColor(cssVariable, lightFallback, darkFallback) {
    const theme = getTheme();
    const fallbackColor = theme === "dark" ? darkFallback : lightFallback;
    if (typeof document === "undefined" || typeof getComputedStyle !== "function") {
        return fallbackColor;
    }

    const styles = getComputedStyle(document.documentElement);
    const color = styles.getPropertyValue(cssVariable).trim();
    return normalizeColor(color, fallbackColor);
}

/** Read the radar graph position line color from the active CSS theme. */
function getRadarGraphPositionLineColor() {
    return getRadarGraphColor(
        "--radar-graph-position-line-color",
        DEFAULT_RADAR_GRAPH_POSITION_LINE_COLOR_LIGHT,
        DEFAULT_RADAR_GRAPH_POSITION_LINE_COLOR_DARK
    );
}

/** Read the radar graph skill line color from the active CSS theme. */
function getRadarGraphSkillLineColor() {
    return getRadarGraphColor(
        "--radar-graph-skill-line-color",
        DEFAULT_RADAR_GRAPH_SKILL_LINE_COLOR_LIGHT,
        DEFAULT_RADAR_GRAPH_SKILL_LINE_COLOR_DARK
    );
}

/** Read the first radar division fill color from the active CSS theme. */
function getRadarGraph1DivisionFillColor() {
    return getRadarGraphColor(
        "--radar-graph-1-division-fill-color",
        DEFAULT_RADAR_GRAPH_1_DIVISION_FILL_COLOR_LIGHT,
        DEFAULT_RADAR_GRAPH_1_DIVISION_FILL_COLOR_DARK
    );
}

/** Read the second radar division fill color from the active CSS theme. */
function getRadarGraph2DivisionFillColor() {
    return getRadarGraphColor(
        "--radar-graph-2-division-fill-color",
        DEFAULT_RADAR_GRAPH_2_DIVISION_FILL_COLOR_LIGHT,
        DEFAULT_RADAR_GRAPH_2_DIVISION_FILL_COLOR_DARK
    );
}

/** Read the third radar division fill color from the active CSS theme. */
function getRadarGraph3DivisionFillColor() {
    return getRadarGraphColor(
        "--radar-graph-3-division-fill-color",
        DEFAULT_RADAR_GRAPH_3_DIVISION_FILL_COLOR_LIGHT,
        DEFAULT_RADAR_GRAPH_3_DIVISION_FILL_COLOR_DARK
    );
}

/** Read the fourth radar division fill color from the active CSS theme. */
function getRadarGraph4DivisionFillColor() {
    return getRadarGraphColor(
        "--radar-graph-4-division-fill-color",
        DEFAULT_RADAR_GRAPH_4_DIVISION_FILL_COLOR_LIGHT,
        DEFAULT_RADAR_GRAPH_4_DIVISION_FILL_COLOR_DARK
    );
}; 


/** Show or clear the hovered skill's axis and both matching radar points. */
function setRadarSkillHighlight(graph, data, skillIndex = null) {
    const functionName = 'setRadarSkillHighlight';
    if (!isEchartGraph(graph)) return fail(functionName, 'graph must be a valid ECharts instance');

    try{
        if (skillIndex == null) {
            graph.setOption({
                graphic: RADAR_HIGHLIGHT_GRAPHIC_IDS.map(id => ({id, $action: 'remove'}))
            });
            return {ok: true};
        }

        if (!isObject(data) || !Array.isArray(data.skillNames)) {
            return fail(functionName, 'Radar skill data is invalid');
        }
        if (!Number.isInteger(skillIndex) || skillIndex < 0 || skillIndex >= data.skillNames.length) {
            return fail(functionName, 'skillIndex is outside the radar skill range');
        }

        const graphContainer = graph.getDom();
        const width = Number(graph.getWidth?.()) || Number(graphContainer?.clientWidth);
        const height = Number(graph.getHeight?.()) || Number(graphContainer?.clientHeight);
        if (!(width > 0) || !(height > 0)) {
            return fail(functionName, 'The radar graph has no renderable size');
        }

        const centerX = width / 2;
        const centerY = height / 2;
        const radarRadius = (Math.min(width, height) / 2) * (RADAR_RADIUS_PERCENT / 100);
        const angle = (
            RADAR_START_ANGLE_DEGREES
            + ((360 * skillIndex) / data.skillNames.length)
        ) * (Math.PI / 180);
        const getPoint = score => {
            const scoreRadius = radarRadius * (Math.max(0, Math.min(RADAR_SCORE_MAX, Number(score) || 0)) / RADAR_SCORE_MAX);
            return {
                x: centerX + (scoreRadius * Math.cos(angle)),
                y: centerY - (scoreRadius * Math.sin(angle))
            };
        };

        const positionPoint = getPoint(data.positionSkills?.[skillIndex]);
        const employeePoint = getPoint(data.employeeSkills?.[skillIndex]);
        const positionColor = getRadarGraphPositionLineColor();
        const employeeColor = getRadarGraphSkillLineColor();
        const axisColor = getRadarGraphColor(
            "--radar-graph-label-color",
            DEFAULT_RADAR_GRAPH_LABEL_COLOR_LIGHT,
            DEFAULT_RADAR_GRAPH_LABEL_COLOR_DARK
        );

        graph.setOption({
            graphic: [
                {
                    id: RADAR_HIGHLIGHT_GRAPHIC_IDS[0],
                    type: 'line',
                    silent: true,
                    z: 90,
                    shape: {
                        x1: centerX,
                        y1: centerY,
                        x2: centerX + (radarRadius * Math.cos(angle)),
                        y2: centerY - (radarRadius * Math.sin(angle))
                    },
                    style: {
                        stroke: axisColor,
                        lineWidth: 2,
                        lineDash: [6, 4],
                        opacity: 0.7
                    }
                },
                {
                    id: RADAR_HIGHLIGHT_GRAPHIC_IDS[1],
                    type: 'circle',
                    silent: true,
                    z: 100,
                    shape: {...positionPoint, r: 10},
                    style: {
                        fill: 'transparent',
                        stroke: positionColor,
                        lineWidth: 4
                    }
                },
                {
                    id: RADAR_HIGHLIGHT_GRAPHIC_IDS[2],
                    type: 'circle',
                    silent: true,
                    z: 101,
                    shape: {...employeePoint, r: 6},
                    style: {
                        fill: employeeColor,
                        stroke: axisColor,
                        lineWidth: 2
                    }
                }
            ]
        });
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Could not update the radar skill highlight');
    }

    return {ok: true};
}


// now the function that builds up the graph


/**
 * Position rows: position-${positionId} (normalized)
 * Employee rows: employee-${employeeId} (normalized)
 * Summary rows: department-required and flexibility-check
 * 
 * Function to generate radar graph options based on the data that we have.
 * @param {Object} data - The data object containing positionSkills, employeeSkills, and skillNames.
 * @returns {{ok: true, data: Object} | {ok: false, error: {message: String}}} standard return for sync functions.
 * 
 */
function generateRadarGraphOptions(data){
    const functionName = 'generateRadarGraphOptions';

    if (!isObject(data)) return fail(functionName, 'Invalid data format: data must be an object');

    let {
        positionSkills,
        employeeSkills,
        skillNames
    } = data;

    if (!Array.isArray(positionSkills)) return fail(functionName, 'Invalid data format: positionSkills must be an array');
    if (!Array.isArray(employeeSkills)) return fail(functionName, 'Invalid data format: employeeSkills must be an array');
    if (!Array.isArray(skillNames)) return fail(functionName, 'Invalid data format: skillNames must be an array');
    if (positionSkills.length === 0) return fail(functionName, 'Invalid data: positionSkills array is empty');
    if (employeeSkills.length === 0) return fail(functionName, 'Invalid data: employeeSkills array is empty');
    if (skillNames.length === 0) return fail(functionName, 'Invalid data: skillNames array is empty');
    if (positionSkills.length !== employeeSkills.length || positionSkills.length !== skillNames.length) {
        return fail(functionName, 'Position scores, employee scores, and skill names must have the same length');
    }
    if (positionSkills.some(score => !Number.isFinite(Number(score)))) {
        return fail(functionName, 'Every position skill score must be numeric');
    }
    if (employeeSkills.some(score => !Number.isFinite(Number(score)))) {
        return fail(functionName, 'Every employee skill score must be numeric');
    }
    if (skillNames.some(skillName => !isNonEmptyString(skillName))) {
        return fail(functionName, 'Every skill name must be a non-empty string');
    }

    positionSkills = positionSkills.map(Number);
    employeeSkills = employeeSkills.map(Number);
    skillNames = skillNames.map(skillName => skillName.trim());

    let 
        RADAR_GRAPH_POSITION_LINE_COLOR, 
        RADAR_GRAPH_SKILL_LINE_COLOR, 
        RADAR_GRAPH_LABEL_COLOR,
        RADAR_GRAPH_GRID_LINE_COLOR,
        RADAR_GRAPH_1_DIVISION_FILL_COLOR,
        RADAR_GRAPH_2_DIVISION_FILL_COLOR,
        RADAR_GRAPH_3_DIVISION_FILL_COLOR,
        RADAR_GRAPH_4_DIVISION_FILL_COLOR;

    try{
        RADAR_GRAPH_POSITION_LINE_COLOR = getRadarGraphPositionLineColor();
        RADAR_GRAPH_SKILL_LINE_COLOR = getRadarGraphSkillLineColor();
        RADAR_GRAPH_LABEL_COLOR = getRadarGraphColor(
            "--radar-graph-label-color",
            DEFAULT_RADAR_GRAPH_LABEL_COLOR_LIGHT,
            DEFAULT_RADAR_GRAPH_LABEL_COLOR_DARK
        );
        RADAR_GRAPH_GRID_LINE_COLOR = getRadarGraphColor(
            "--radar-graph-grid-line-color",
            DEFAULT_RADAR_GRAPH_GRID_LINE_COLOR_LIGHT,
            DEFAULT_RADAR_GRAPH_GRID_LINE_COLOR_DARK
        );
        RADAR_GRAPH_1_DIVISION_FILL_COLOR = getRadarGraph1DivisionFillColor();
        RADAR_GRAPH_2_DIVISION_FILL_COLOR = getRadarGraph2DivisionFillColor();
        RADAR_GRAPH_3_DIVISION_FILL_COLOR = getRadarGraph3DivisionFillColor();
        RADAR_GRAPH_4_DIVISION_FILL_COLOR = getRadarGraph4DivisionFillColor();
    }catch(err){
        return failCatch(functionName, err?.message?? 'Error in the process of reading radar graph colors');
    };

    // generate the option parameter
    const option =  {
        // Keep the canvas transparent so the graph inherits the popup's themed
        // background instead of ECharts' light/dark theme background.
        backgroundColor: 'transparent',
        color: [RADAR_GRAPH_POSITION_LINE_COLOR, RADAR_GRAPH_SKILL_LINE_COLOR],

        legend: {
            data: ['Position Requirements', 'Employee Score'],
            bottom: 10,
            textStyle: {
                color: RADAR_GRAPH_LABEL_COLOR
            }
        },

        radar: {
            // Numeric axes keep dense radars readable. Their skill-name mapping
            // is rendered as two HTML lists alongside the chart.
            indicator: skillNames.map((_, index) => ({
                name: String(index + 1),
                min: 0,
                max: RADAR_SCORE_MAX
            })),

            center: ['50%', '50%'],
            radius: `${RADAR_RADIUS_PERCENT}%`,
            startAngle: RADAR_START_ANGLE_DEGREES,
            clockwise: false,
            splitNumber: 4,
            shape: 'circle',
            axisNameGap: RADAR_AXIS_NAME_BASE_GAP,

            axisName: {
                formatter: '{value}',
                color: RADAR_GRAPH_LABEL_COLOR,
                fontSize: 12,
                fontWeight: 500,
                lineHeight: 15,
                verticalAlign: 'middle'
            },

            splitArea: {
            areaStyle: {
                color: [
                RADAR_GRAPH_1_DIVISION_FILL_COLOR,
                RADAR_GRAPH_2_DIVISION_FILL_COLOR,
                RADAR_GRAPH_3_DIVISION_FILL_COLOR,
                RADAR_GRAPH_4_DIVISION_FILL_COLOR,
                RADAR_GRAPH_3_DIVISION_FILL_COLOR
                ],
                shadowColor: 'rgba(0, 0, 0, 0.2)',
                shadowBlur: 10
            }
            },

            axisLine: {
            lineStyle: {
                color: RADAR_GRAPH_GRID_LINE_COLOR
            }
            },

            splitLine: {
            lineStyle: {
                color: RADAR_GRAPH_GRID_LINE_COLOR
            }
            }
        },

        series: [
            {
            type: 'radar',

            emphasis: {
                lineStyle: {
                width: 4
                }
            },

            data: [
                {
                value: positionSkills,
                name: 'Position Requirements',
                symbol: 'circle',
                symbolSize: 7,
                lineStyle: {
                    color: RADAR_GRAPH_POSITION_LINE_COLOR,
                    width: 3,
                    type: 'dashed'
                },
                itemStyle: {
                    color: RADAR_GRAPH_POSITION_LINE_COLOR
                },
                areaStyle: {
                    color: RADAR_GRAPH_POSITION_LINE_COLOR,
                    opacity: 0.08
                }
                },
                {
                value: employeeSkills,
                name: 'Employee Score',
                symbol: 'diamond',
                symbolSize: 8,
                lineStyle: {
                    color: RADAR_GRAPH_SKILL_LINE_COLOR,
                    width: 3
                },
                itemStyle: {
                    color: RADAR_GRAPH_SKILL_LINE_COLOR
                },
                areaStyle: {
                    color: RADAR_GRAPH_SKILL_LINE_COLOR,
                    opacity: 0.16
                }
                }
            ]
            }
        ]
    };
    
    return {ok: true, data: option};
};



/**
 * Update every option of an existing radar graph.
 *
 * Updating the complete option is important here: a different employee may
 * have a different skill set, not just different series values.
 */
function updateRadarGraph(graphId, graphOptions, graphRegistry){
    const functionName = 'updateRadarGraph';

    if (!isNonEmptyString(graphId)) return fail(functionName, 'graphId is required');
    if (!isObject(graphOptions)) return fail(functionName, 'graphOptions must be an object');

    const graph = getGraphUnsafe(graphId.trim(), graphRegistry);
    if (!isEchartGraph(graph)) {
        return fail(functionName, `Graph with name "${graphId}" is not a valid ECharts instance.`);
    }

    try{
        graph.setOption(graphOptions, true);
        graph.resize?.();
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Error setting the radar graph options');
    }

    return {ok: true, data: graph};
};


/** Create and register a radar graph in the popup's graph host. */
function generateRadarGraph(graphId, graphContainerId, graphOptions, graphRegistry){
    const functionName = 'generateRadarGraph';

    const graphContainer = document.getElementById(graphContainerId);
    if (!(graphContainer instanceof HTMLElement)) {
        return fail(functionName, `Graph container "${graphContainerId}" was not found.`);
    }
    if (!hasRenderableGraphSize(graphContainer)) {
        return fail(functionName, `Graph container "${graphContainerId}" has no renderable size.`);
    }

    const echarts = globalThis.window?.echarts;
    if (!echarts || typeof echarts.init !== 'function') {
        return fail(functionName, 'ECharts is not loaded on the page.');
    }

    let graph;
    let registered = false;
    try{
        graph = echarts.init(graphContainer, getTheme() === 'dark' ? 'dark' : null);
        if (!isEchartGraph(graph)) throw new Error('echarts.init() did not return a valid graph instance.');

        unwrapSync(graphRegistry.setGraph(graphId, graph));
        registered = true;
        graph.setOption(graphOptions, true);
        graph.resize?.();
    }catch(err){
        try {
            if (registered) unwrapSync(graphRegistry.destroyGraph(graphId));
            else graph?.dispose?.();
        } catch (_) {}
        return failCatch(functionName, err?.message ?? 'Could not create the radar graph');
    }

    return {ok: true, data: graph};
};


/**
 * Create or update the radar graph for an employee/position pair.
 *
 * The popup has one graph host. When the selected pair changes, the previous
 * instance is disposed before a differently keyed graph is attached to it.
 */
function createOrUpdateRadarGraph(
    graphId,
    graphContainerId,
    data,
    graphRegistry,
    forceRecreate = false
){
    const functionName = 'createOrUpdateRadarGraph';

    if (!isNonEmptyString(graphId)) return fail(functionName, 'graphId is required');
    if (!isNonEmptyString(graphContainerId)) return fail(functionName, 'graphContainerId is required');
    if (!isObject(data)) return fail(functionName, 'data must be an object');
    if (
        !isObject(graphRegistry)
        || typeof graphRegistry.getGraph !== 'function'
        || typeof graphRegistry.setGraph !== 'function'
        || typeof graphRegistry.destroyGraph !== 'function'
        || typeof graphRegistry.destroyAllGraphs !== 'function'
    ) {
        return fail(functionName, 'graphRegistry is missing required graph lifecycle methods');
    }

    graphId = graphId.trim();
    graphContainerId = graphContainerId.trim();

    let graphOptions;
    try{
        graphOptions = unwrapSync(generateRadarGraphOptions(data));
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Could not generate radar graph options');
    }

    const graphTheme = getTheme() === 'dark' ? 'dark' : 'light';
    let graph = getGraphUnsafe(graphId, graphRegistry);
    const graphThemeChanged = activeRadarGraphState?.graphId === graphId
        && activeRadarGraphState.theme !== graphTheme;

    try{
        if (graph && (forceRecreate || graphThemeChanged)) {
            unwrapSync(graphRegistry.destroyGraph(graphId));
            graph = null;
        }

        if (graph) {
            graph = unwrapSync(updateRadarGraph(graphId, graphOptions, graphRegistry));
        } else {
            // A second ECharts instance cannot be initialized on the same DOM
            // host. Dispose any graph for the previous employee/position first.
            unwrapSync(graphRegistry.destroyAllGraphs());
            graph = unwrapSync(generateRadarGraph(
                graphId,
                graphContainerId,
                graphOptions,
                graphRegistry
            ));
        }
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Could not create or update the radar graph');
    }

    activeRadarGraphState = {
        graphId,
        graphContainerId,
        theme: graphTheme,
        data: {
            positionSkills: [...data.positionSkills],
            employeeSkills: [...data.employeeSkills],
            skillNames: [...data.skillNames]
        }
    };

    return {ok: true, data: graph};
};


/**
 * Recreate the active radar graph after a light/dark theme change.
 *
 * This is bound after bindThemeElement, matching the budget-management graph
 * behavior. If the popup is hidden, the old graph is disposed and recreated on
 * the next employee double-click, once its container has a measurable size.
 */
export function recreateActiveRadarGraphForTheme(_event, graphRegistry){
    const functionName = 'recreateActiveRadarGraphForTheme';
    if (!activeRadarGraphState) return {ok: true};
    if (!isObject(graphRegistry) || typeof graphRegistry.destroyGraph !== 'function') {
        return fail(functionName, 'graphRegistry must expose destroyGraph().');
    }

    const state = activeRadarGraphState;
    try{
        unwrapSync(graphRegistry.destroyGraph(state.graphId));
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Could not destroy the previous radar graph');
    }

    const graphContainer = document.getElementById(state.graphContainerId);
    if (!hasRenderableGraphSize(graphContainer)) return {ok: true};

    return createOrUpdateRadarGraph(
        state.graphId,
        state.graphContainerId,
        state.data,
        graphRegistry,
        true
    );
};


/**
 * Handle the double-click event on an employee row to render the radar graph.
 */
export async function onDoubleClickEmployeeRenderGraphPopUp(
    eventArgs,
    ctx
){
    // define the function name
    const functionName = 'onDoubleClickEmployeeRenderGraphPopUp';
    // Unwrap the context shared by the derived-grid behavior profile.
    let {
        dtSupervisedPositionEmployeesFlexibilityCheckTableId,
        departmentNameSelectorInputId,
        departmentNameSelectorContainerId,
        gridId,
        graphPopupContainerId,
        graphContainerId,
        graphSkillMapId,
        graphPopupTitleId,
        registry,
        graphRegistry,
        tablesStates
    } = isObject(ctx) ? ctx : {};

    // De-structure the Tabulator event and ignore unrelated cells/rows.
    const [e, cell] = Array.isArray(eventArgs) ? eventArgs : [];
    if (!cell) return { ok: true };
    if (e?.target?.closest?.("input, textarea, select, [contenteditable='true']")) {
        return { ok: true };
    }

    const row = cell.getRow?.();
    if (!row) return { ok: true };

    const rowKey = row.getIndex?.();
    const colKey = cell.getField?.();
    if (rowKey == null || !isNonEmptyString(colKey)) return { ok: true };
    if (colKey.trim().toLowerCase() !== 'name') return {ok: true};

    const rowData = row.getData?.() ?? {};
    if (!isObject(rowData) || String(rowData.Type ?? '').trim().toUpperCase() !== 'E') {
        return {ok: true};
    }

    // Validate the dependencies used after the event has been narrowed to an
    // employee Name cell. Other double-click handlers can safely share the event.
    if (!isNonEmptyString(dtSupervisedPositionEmployeesFlexibilityCheckTableId)) return fail(functionName, 'dtSupervisedPositionEmployeesFlexibilityCheckTableId must be a string.');
    if (!isNonEmptyString(departmentNameSelectorInputId) && !isNonEmptyString(departmentNameSelectorContainerId)) {
        return fail(functionName, 'A department selector input or container id is required.');
    }
    if (!isNonEmptyString(gridId)) return fail(functionName, 'gridId must be a string.');
    if (!isNonEmptyString(graphPopupContainerId)) return fail(functionName, 'graphPopupContainerId must be a string.');
    if (!isNonEmptyString(graphContainerId)) return fail(functionName, 'graphContainerId must be a string.');
    if (!isNonEmptyString(graphSkillMapId)) return fail(functionName, 'graphSkillMapId must be a string.');
    if (!isNonEmptyString(graphPopupTitleId)) return fail(functionName, 'graphPopupTitleId must be a string.');
    if (!isObject(registry) || typeof registry.getGrid !== 'function') return fail(functionName, 'registry must be an object with .getGrid() as function attribute.');
    if (!isObject(graphRegistry) || typeof graphRegistry.getGraph !== 'function' || typeof graphRegistry.setGraph !== 'function') {
        return fail(functionName, 'graphRegistry must expose getGraph() and setGraph().');
    }
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== 'function') {
        return fail(functionName, 'tablesStates must contain op and getOpCounter().');
    }

    // Trim ids once before using them as registry or DOM keys.
    dtSupervisedPositionEmployeesFlexibilityCheckTableId = dtSupervisedPositionEmployeesFlexibilityCheckTableId.trim();
    departmentNameSelectorInputId = isNonEmptyString(departmentNameSelectorInputId)
        ? departmentNameSelectorInputId.trim()
        : '';
    departmentNameSelectorContainerId = isNonEmptyString(departmentNameSelectorContainerId)
        ? departmentNameSelectorContainerId.trim()
        : '';
    gridId = gridId.trim();
    graphPopupContainerId = graphPopupContainerId.trim();
    graphContainerId = graphContainerId.trim();
    graphSkillMapId = graphSkillMapId.trim();
    graphPopupTitleId = graphPopupTitleId.trim();

    // get the grid element
    let grid; 
    try{
        grid = unwrapSync(registry.getGrid(gridId));
        if (!isTabulatorGrid(grid)) return fail(functionName, 'grid element is not a Tabulator grid.');
    }catch(error){
        return failCatch(functionName, error?.message ?? 'Failed to get the competence matrix grid.');
    }; 
    
    // Read the selected department from the input itself. The container fallback
    // keeps the callback compatible with older selector contexts.
    const departmentInput = document.getElementById(departmentNameSelectorInputId)
        ?? document.getElementById(departmentNameSelectorContainerId)?.querySelector?.('input');
    const departmentName = departmentInput?.value?.trim();
    if (!isNonEmptyString(departmentName)) {
        return fail(functionName, 'A department must be selected before opening the graph.');
    }

    // Prefer the lossless source employeeId stored on the derived row. Fall back
    // to the formatted row index for compatibility with older matrix rows.
    let employeeId;
    try{
        employeeId = rowData.employeeId == null
            ? unwrapSync(getEmployeeIdFromFormattedIndex(String(rowKey)))
            : String(rowData.employeeId).trim();
        if (!isNonEmptyString(employeeId)) throw new Error('Employee row has no employeeId.');
    }catch(error){
        return failCatch(functionName, error?.message ?? 'Failed to get employeeId from the selected row.');
    }

    // get the positionNames of the employeeId inside the selected department
    let positionNameObject;
    // will have a format like this
    try{
        positionNameObject = unwrapSync(getPositionNamesFromEmployeeData(employeeId, departmentName, dtSupervisedPositionEmployeesFlexibilityCheckTableId, tablesStates));
    }catch(error){
        return failCatch(functionName, error?.message ?? 'Failed to get employee positions in the selected department.');
    }; 

    const positionNames = Object.keys(positionNameObject);
    if (positionNames.length === 0) return fail(functionName, 'No position names found for the employee in the selected department.');
    
    // A person may cover more than one position in the same department. Avoid an
    // unnecessary dialog for the common single-position case.
    let selectedPositionName, selectedPositionId;
    try{
        let selectedIndex = 0;
        if (positionNames.length > 1) {
            if (typeof globalThis.window?.api?.showChoiceDialog !== 'function') {
                throw new Error('The position-selection dialog is not available.');
            }

            const selection = await unwrap(globalThis.window.api.showChoiceDialog(
                `Select a position for employee ${employeeId}`,
                'Select Position',
                `This employee has multiple positions in ${departmentName}.`,
                positionNames
            ));
            selectedIndex = selection?.selectedIndex;
        }

        if (!Number.isInteger(selectedIndex) || selectedIndex < 0 || selectedIndex >= positionNames.length) {
            throw new Error('The position-selection dialog returned an invalid selection.');
        }

        selectedPositionName = positionNames[selectedIndex];
        selectedPositionId = String(positionNameObject[selectedPositionName] ?? '').trim();

        if (!isNonEmptyString(selectedPositionName)) return fail(functionName, 'Invalid selection for position name.');
        if (!isNonEmptyString(selectedPositionId)) return fail(functionName, 'Invalid selection for position ID.');

    }catch(error){
        return failCatch(functionName, error?.message ?? 'Failed to select a position name.');
    };

    // graph data generation
    let graphIndex;
    try{
        graphIndex = unwrapSync(generateGraphIndexForRegistry(employeeId, selectedPositionId, 'radar'));

    }catch(error){
        return failCatch(functionName, error?.message ?? 'Failed to generate the graph registry key.');
    };

    // from the positionName, we should generate the id of the grid.
    // format is something like this: 
    let rowPositionId;
    try{
        rowPositionId = `position-${formatToGridIndexString(selectedPositionId)}`;
        if (!isNonEmptyString(rowPositionId)) return fail(functionName, 'Invalid row position ID.');
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Failed to generate the position row ID.');
    };

    // get the row elements both of the position and the employee
    let positionSkills, employeeSkills, skillNames;
    try{
        let positionRow = grid.getRow(rowPositionId);

        // The global matrix uses one plant as the representative position
        // model while showing employees from every plant. Equivalent positions
        // can therefore have different source IDs. If the employee's
        // plant-specific row is absent, use the displayed position with the
        // same name.
        if (!positionRow && typeof grid.getData === 'function') {
            const normalizedPositionName = selectedPositionName.trim().toLowerCase();
            const displayedPosition = grid.getData().find(candidate => (
                String(candidate?.Type ?? '').trim().toUpperCase() === 'P'
                && isNonEmptyString(candidate?.name)
                && candidate.name.trim().toLowerCase() === normalizedPositionName
                && isNonEmptyString(candidate?._id)
            ));

            if (displayedPosition) {
                positionRow = grid.getRow(displayedPosition._id.trim());
            }
        }

        if (!positionRow) {
            throw new Error(
                `No displayed position row was found for "${selectedPositionName}" (${selectedPositionId}).`
            );
        }

        const positionCells = positionRow.getCells();
        const employeeCells = row.getCells();
        if (!Array.isArray(positionCells) || !Array.isArray(employeeCells)) {
            throw new Error('Could not retrieve cells from the position and employee rows.');
        }

        // Skill columns have stable skill_<id> fields. Filtering positively avoids
        // accidentally charting any new metadata/total column added to the grid.
        let positionSkillCells = positionCells.filter(cell => SKILL_FIELD_PATTERN.test(cell.getField?.() ?? ''));
        let employeeSkillCells = employeeCells.filter(cell => SKILL_FIELD_PATTERN.test(cell.getField?.() ?? ''));
        if (positionSkillCells.length === 0 || employeeSkillCells.length === 0) {
            throw new Error('The selected rows do not contain skill columns.');
        }

        const getSkillName = cell => {
            const skillName = cell.getColumn()?.getDefinition()?.title;
            if (!isNonEmptyString(skillName)) {
                throw new Error(`Could not determine the skill name for column "${cell.getField()}".`);
            }
            return skillName.trim();
        };
        const getSkillScore = cell => {
            const score = Number(cell.getValue?.());
            if (!Number.isFinite(score)) {
                throw new Error(`Skill column "${cell.getField?.()}" does not contain a numeric score.`);
            }
            return score;
        };
        const positionSkillNames = positionSkillCells.map(getSkillName);
        const employeeSkillNames = employeeSkillCells.map(getSkillName);

        const positionFields = positionSkillCells.map(cell => cell.getField());
        const employeeCellsByField = new Map(
            employeeSkillCells.map(cell => [cell.getField(), cell])
        );
        if (
            positionFields.length !== employeeSkillCells.length
            || employeeCellsByField.size !== employeeSkillCells.length
            || positionFields.some(field => !employeeCellsByField.has(field))
        ) {
            throw new Error('Position and employee rows do not contain the same skill columns.');
        }

        // Reorder the employee cells to match the position row's skill order.
        if (positionSkillNames.some((name, index) => name !== employeeSkillNames[index])) {
            employeeSkillCells = positionFields.map(field => employeeCellsByField.get(field));
        }

        const alignedEmployeeSkillNames = employeeSkillCells.map(getSkillName);
        if (positionSkillNames.some((name, index) => name !== alignedEmployeeSkillNames[index])) {
            throw new Error('Position and employee skill names do not match.');
        }
        skillNames = positionSkillNames;
        positionSkills = positionSkillCells.map(getSkillScore);
        employeeSkills = employeeSkillCells.map(getSkillScore);
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Failed to get skill cells for the position and employee rows.');
    };

    const graphPopupContainer = document.getElementById(graphPopupContainerId);
    const graphContainer = document.getElementById(graphContainerId);
    const graphSkillMap = document.getElementById(graphSkillMapId);
    const graphPopupTitle = document.getElementById(graphPopupTitleId);
    if (!(graphPopupContainer instanceof HTMLElement)) {
        return fail(functionName, `Graph popup container "${graphPopupContainerId}" was not found.`);
    }
    if (!(graphContainer instanceof HTMLElement)) {
        return fail(functionName, `Graph container "${graphContainerId}" was not found.`);
    }
    if (!(graphSkillMap instanceof HTMLElement)) {
        return fail(functionName, `Graph skill map "${graphSkillMapId}" was not found.`);
    }
    if (!(graphPopupTitle instanceof HTMLElement)) {
        return fail(functionName, `Graph popup title "${graphPopupTitleId}" was not found.`);
    }

    const employeeName = isNonEmptyString(rowData.name)
        ? rowData.name.trim()
        : 'Employee';
    const previousTitle = graphPopupTitle.textContent;
    const popupWasHidden = graphPopupContainer.classList.contains(DEFAULT_HIDDEN_CLASS);
    graphPopupTitle.textContent = `${selectedPositionName} - ${employeeName} - ${employeeId}`;

    // ECharts needs a visible, sized host. Removing the class and rendering both
    // happen in this event turn, before the browser paints the popup.
    if (popupWasHidden) graphPopupContainer.classList.remove(DEFAULT_HIDDEN_CLASS);

    try{
        unwrapSync(createOrUpdateRadarGraph(
            graphIndex,
            graphContainerId,
            {positionSkills, employeeSkills, skillNames},
            graphRegistry
        ));
        unwrapSync(renderRadarSkillMap(
            skillNames,
            graphSkillMap,
            skillIndex => setRadarSkillHighlight(
                getGraphUnsafe(graphIndex, graphRegistry),
                {positionSkills, employeeSkills, skillNames},
                skillIndex
            ),
            () => setRadarSkillHighlight(
                getGraphUnsafe(graphIndex, graphRegistry),
                {positionSkills, employeeSkills, skillNames}
            )
        ));

        if (popupWasHidden) {
            const groupId = createOperationGroupId();
            const operation = makeRemoveClassOp(
                groupId,
                tablesStates.getOpCounter(),
                graphPopupContainerId,
                DEFAULT_HIDDEN_CLASS
            );
            if (!operation) throw new Error('Could not create the popup show operation.');
            tablesStates.op.push(operation);
        }
    }catch(err){
        graphPopupTitle.textContent = previousTitle;
        if (popupWasHidden) graphPopupContainer.classList.add(DEFAULT_HIDDEN_CLASS);
        return failCatch(functionName, err?.message ?? 'Unknown error occurred while handling the graph.');
    };

    return {ok: true};
};


/**
 * Hide the radar popup and log the matching class operation.
 *
 * The download icon intentionally remains unbound until its export behavior is
 * defined; only the close control uses this callback.
 */
export function onClickCloseRadarGraphPopup(
    e,
    graphPopupContainerId,
    tablesStates,
    hiddenClass = DEFAULT_HIDDEN_CLASS
){
    const functionName = 'onClickCloseRadarGraphPopup';
    e?.preventDefault?.();
    e?.stopPropagation?.();

    if (!isNonEmptyString(graphPopupContainerId)) {
        return fail(functionName, 'graphPopupContainerId must be a non-empty string.');
    }
    if (!isNonEmptyString(hiddenClass)) {
        return fail(functionName, 'hiddenClass must be a non-empty string.');
    }
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== 'function') {
        return fail(functionName, 'tablesStates must contain op and getOpCounter().');
    }

    graphPopupContainerId = graphPopupContainerId.trim();
    hiddenClass = hiddenClass.trim();
    const popupContainer = document.getElementById(graphPopupContainerId);
    if (!(popupContainer instanceof HTMLElement)) {
        return fail(functionName, `Graph popup container "${graphPopupContainerId}" was not found.`);
    }
    if (popupContainer.classList.contains(hiddenClass)) return {ok: true};

    const operation = makeAddClassOp(
        createOperationGroupId(),
        tablesStates.getOpCounter(),
        graphPopupContainerId,
        hiddenClass
    );
    if (!operation) return fail(functionName, 'Could not create the popup close operation.');

    popupContainer.classList.add(hiddenClass);
    tablesStates.op.push(operation);
    return {ok: true};
};
