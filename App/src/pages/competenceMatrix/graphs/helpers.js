// helper functions to get the positions, etc... 

import {isNonEmptyString, isArqueroTable, isObject, isEchartGraph} from "../../../functions/utilities/type_utilities.js"; 
import {unwrapSync, fail, failCatch} from "../../../functions/utils.js";
import {
    getRecordsThatMatchFilterPattern
} from "../../../functions/arquero_pipelines.js";

// regex rules for identifying different types of IDs
const departmentRequiredIdRegex = /^department-required$/;
const flexibilityCheckIdRegex = /^flexibility-check$/;


/** Return a graph without turning a normal registry miss into an error. */
export function getGraphUnsafe(graphId, graphRegistry) {
    if (typeof graphRegistry?.getGraphUnsafe === "function") {
        return graphRegistry.getGraphUnsafe(graphId);
    }

    const result = graphRegistry?.getGraph?.(graphId);
    return result?.ok && isEchartGraph(result.data) ? result.data : null;
}


/** Check that ECharts can measure its host before calling echarts.init(). */
export function hasRenderableGraphSize(container) {
    return Number(container?.clientWidth) > 0 && Number(container?.clientHeight) > 0;
}


/**
 * Render the numbered, interactive skill key beside the radar graph.
 * The list item values intentionally match the numeric radar-axis labels.
 */
export function renderRadarSkillMap(skillNames, skillList, onSkillEnter, onSkillLeave) {
    const functionName = 'renderRadarSkillMap';

    if (!Array.isArray(skillNames) || skillNames.some(skill => !isNonEmptyString(skill))) {
        return fail(functionName, 'skillNames must be an array of non-empty strings');
    }
    if (!(skillList instanceof HTMLElement)) {
        return fail(functionName, 'The radar skill-map list must be a valid HTML element');
    }
    if (typeof onSkillEnter !== 'function' || typeof onSkillLeave !== 'function') {
        return fail(functionName, 'Radar skill-map hover callbacks must be functions');
    }
    if (typeof document === 'undefined' || typeof document.createElement !== 'function') {
        return fail(functionName, 'The document cannot create radar skill-map entries');
    }

    const items = skillNames.map((skill, index) => {
        const item = document.createElement('li');
        item.value = index + 1;
        item.textContent = skill.trim();
        item.tabIndex = 0;
        item.dataset.skillIndex = String(index);
        item.addEventListener('mouseenter', () => onSkillEnter(index));
        item.addEventListener('mouseleave', onSkillLeave);
        item.addEventListener('focus', () => onSkillEnter(index));
        item.addEventListener('blur', onSkillLeave);
        return item;
    });

    skillList.replaceChildren(...items);

    return {ok: true};
}

/**
 * Extracts the employee ID from a formatted index string of the _id of the grid
 * @param {string} employeeIdIndex - The formatted employee ID index.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}} The extracted employee ID or an error message.
 */
export function getEmployeeIdFromFormattedIndex(employeeIdIndex){
    const functionName = 'getEmployeeIdFromFormattedIndex';

    if (!isNonEmptyString(employeeIdIndex)) return fail(functionName, 'Invalid employee ID index');

    // Strip the semantic row prefix and return the actual identifier portion.
    try{
        const match = employeeIdIndex.trim().match(/^employee-([\s\S]+)$/);
        if (!match) throw new Error('Invalid employee ID index format');
        return {ok: true, data: match[1]};
    }catch(err){
        return failCatch(functionName, err?.message?? 'Unknown error');
    }
    
}; 

/**
 * Extracts the position ID from a formatted index string of the _id of the grid.
 * @param {string} positionIdIndex - The formatted position ID index.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}} The extracted position ID or an error message.
 */
export function getPositionIdFromFormattedIndex(positionIdIndex){
    const functionName = 'getPositionIdFromFormattedIndex';

    if (!isNonEmptyString(positionIdIndex)) return fail(functionName, 'Invalid position ID index');

    // Strip the semantic row prefix and return the actual identifier portion.
    try{
        const match = positionIdIndex.trim().match(/^position-([\s\S]+)$/);
        if (!match) throw new Error('Invalid position ID index format');
        return {ok: true, data: match[1]};
    }catch(err){
        return failCatch(functionName, err?.message?? 'Unknown error');
    }
    
}; 

/**
 * Extracts the department required ID from a formatted index string of the _id of the grid.
 * @param {string} departmentRequiredIdIndex - The formatted department required ID index.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}} The extracted department required ID or an error message.
 */
export function getDepartmentRequiredIdFromFormattedIndex(departmentRequiredIdIndex){
    const functionName = 'getDepartmentRequiredIdFromFormattedIndex';

    // taking into account that the department required index has a specific format, we can make a regex 
    try{
        const match = departmentRequiredIdIndex.match(departmentRequiredIdRegex);
        if (!match) throw new Error('Invalid department required ID index format');
        return {ok: true, data: match[0]};
    }catch(err){
        return failCatch(functionName, err?.message?? 'Unknown error');
    }
    
}; 

/**
 * Extracts the flexibility check ID from a formatted index string of the _id of the grid.
 * @param {string} flexibilityCheckIdIndex - The formatted flexibility check ID index.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}} The extracted flexibility check ID or an error message.
 */
export function getFlexibilityCheckIdFromFormattedIndex(flexibilityCheckIdIndex){
    const functionName = 'getFlexibilityCheckIdFromFormattedIndex';

    // taking into account that the flexibility check index has a specific format, we can make a regex 
    try{
        const match = flexibilityCheckIdIndex.match(flexibilityCheckIdRegex);
        if (!match) throw new Error('Invalid flexibility check ID index format');
        return {ok: true, data: match[0]};
    }catch(err){
        return failCatch(functionName, err?.message?? 'Unknown error');
    }
    
}; 


/**
 * Get the position name of an employee based on their ID and full name.
 * 
 * @param {string} employeeId - The ID of the employee.
 * @param {string} tableName - The name of the table to query.
 * @param {object} tablesStates - The current state of all tables.
 * @returns {{ok: true, data: Object.<string, string>} | {ok:false, error: {message: string}}} An object mapping position names to position IDs, or an error message.
 * 
 */
export function getPositionNamesFromEmployeeData(
    employeeId,
    departmentName,
    dtSupervisedPositionEmployeesFlexibilityCheckTableId,
    tablesStates
){
    const functionName = 'getPositionNameFromEmployeeData';

    // validate this 
    if (!isNonEmptyString(dtSupervisedPositionEmployeesFlexibilityCheckTableId)) return fail(functionName, 'Invalid table name');
    if (!isNonEmptyString(departmentName)) return fail(functionName, 'Invalid department name');
    if (!isObject(tablesStates)) return fail(functionName, 'Invalid tables states');
    if (!isNonEmptyString(employeeId)) return fail(functionName, 'Invalid employee ID');

    // get the operations
    if (!Array.isArray(tablesStates.op)) return fail(functionName, 'Invalid operations in tables states');
    // trim for safety
    dtSupervisedPositionEmployeesFlexibilityCheckTableId = dtSupervisedPositionEmployeesFlexibilityCheckTableId.trim(); 
    employeeId = employeeId.trim();

    // get the table 
    const table = tablesStates[dtSupervisedPositionEmployeesFlexibilityCheckTableId];
    if (!isArqueroTable(table)) return fail(functionName, 'Invalid table in tables states');

    const targetColumn = 'positionName';
    if (!table.columnNames().includes(targetColumn)) return fail(functionName, `Missing target column: ${targetColumn}`);
    const positionIdColumn = 'positionId';
    if (!table.columnNames().includes(positionIdColumn)) return fail(functionName, `Missing target column: ${positionIdColumn}`);

    // create the filter instructions
    const filterInstructions = {
        employeeId,
        departmentName
    };

    // get the filtered records that match the filter instructions
    let filteredRecords; 
    try{
        filteredRecords = unwrapSync(getRecordsThatMatchFilterPattern(table, filterInstructions));
        if (!Array.isArray(filteredRecords)) throw new Error('Filtered records are invalid');
        if (filteredRecords.length === 0) throw new Error('No values found for the given filter');

    }catch(err){
        return failCatch(functionName, err?.message ?? 'Unknown error');
    };

    // get the unique values of the column positionName and their corresponding positionId in an object.
    let positionNameObject;
    try{
        if (filteredRecords.length === 0) throw new Error('No values found for the given filter');

        positionNameObject = Object.fromEntries(
            filteredRecords.map(({positionName, positionId}) => [positionName, positionId])
        );
    }catch(err){
        return failCatch(functionName, err?.message ?? 'Unknown error');
    };

    return {ok: true, data: positionNameObject};
};


/**
 * Registry is a map that takes key-value pairs.
 * From the descriptive data, we should generate a key for the registry.
 * Generates a key with this shape: `${employeeId}_${positionId}_${graphType}`
 * @param {String} employeeId id of the employee
 * @param {String} positionId id of the position
 * @returns {{ok: true, data: String} || {ok:false, error: {message: String}}}
 */
export function generateGraphIndexForRegistry(
    employeeId,
    positionId,
    graphType = 'radar'
){
    const functionName = 'generateGraphIndexForRegistry';

    if (positionId == null || !isNonEmptyString(String(positionId))) return fail(functionName, 'Invalid position ID');
    if (employeeId == null || !isNonEmptyString(String(employeeId))) return fail(functionName, 'Invalid employee ID');

    positionId = String(positionId).trim();
    employeeId = String(employeeId).trim();

    // guard the graphType
    graphType = isNonEmptyString(graphType) ? graphType.trim() : 'radar';
    // generate the key
    const key = `${employeeId}_${positionId}_${graphType}`;

    return {ok: true, data: key};
};
