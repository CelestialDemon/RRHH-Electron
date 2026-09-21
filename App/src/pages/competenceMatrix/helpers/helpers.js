/**
 * Competence-matrix data, column-configuration, and rendering functions.
 *
 * Internal helper functions (not exported):
 * - stringValidation
 * - positiveIntegerIdValidation
 * - normalizeSkillValues
 * - decomposeSkillGroupsWithSkills
 * - generateFlexibilityCheckTable
 * - generatePositionRequiredSkillScoresData
 * - generateEmployeeSkillScoresData
 * - generateRequiredPeopleData
 * - generateFlexibilityCheckData
 * - generateAllDataForCompetenceMatrix
 * - mergeColumnCssClasses
 * - positivePixelValue
 * - columnOverrideWithout
 * - resolveCompetenceMatrixOptions
 * - ensureCompetenceMatrixTabulatorTheme
 * - getOrCreateCompetenceMatrixGridHost
 * - getTabulatorConstructor
 *
 * Main/public functions (exported):
 * - buildTypeAndNameColumns
 * - buildSkillGroupSkillsColumns
 * - buildCompetenceMatrixColumns
 * - generateCompetenceMatrixGridConfig
 * - renderCompetenceMatrixToContainer
 */

import {
    fail,
    failCatch,
    unwrapSync
} from "../../../functions/utils.js";
import {
    isNonEmptyString,
    isObject,
    isArqueroTable,
    resolveElementSpecificOptions
} from "../../../functions/utilities/type_utilities.js";
import { getUniqueColumnValues } from "../../../functions/arquero_pipelines.js";
import { isNoRenderKeyword } from "../../../functions/utilities/render_utilities.js";
import { competenceMatrixFormatter } from "./formatters.js";

/** get the arquero instance */
const aq = (
  typeof window !== "undefined" && window?.aq
) ? window.aq : (typeof globalThis !== "undefined" ? globalThis.aq : undefined);


const stringValidation = (str, functionName, variableName) => {
   if (!isNonEmptyString(str)) {
       throw new Error(`${functionName}: ${variableName} must be a non-empty string`);
   };
   
   // trim for safety
   return str.trim();
}; 


const positiveIntegerIdValidation = (value, fieldName) => {
    if (
        typeof value !== 'number'
        || !Number.isInteger(value)
        || value <= 0
    ) {
        throw new TypeError(`${fieldName} values must be positive integers`);
    }

    return value;
};


/** Normalize empty Arquero pivot values to the null value expected by the grid. */
const normalizeSkillValues = (skillValues) => Object.fromEntries(
    Object.entries(skillValues).map(([field, value]) => [
        field,
        value == null || (typeof value === 'number' && Number.isNaN(value))
            ? null
            : value
    ])
);


/**
 * Gets every skill group and its associated distinct skills.
 * 
 * Repeated source rows for a skill within the same group are collapsed. The
 * result is sorted by skill-group id and then skill id, so column order does not
 * depend on the order in which database rows happen to arrive.
 * 
 * {
 *   skillGroupsWithSkills: [{
 *     skillGroupId: 1,
 *     skillGroup: 'Strategy and Governance',
 *     skills: [{skillId: 97, skillName: 'Adapt the group HR strategy'}]
 *   }]
 * }
 * 
 * @param {import('arquero').Table} depTable table that contains all the supervised positions with their corresponding departments, skills and skill groups.
 * Note: depTable contains the following columns: positionId, positionName, skillId, skillName, skillGroupId,
 *                                                skillGroup, requiredScore, departmentId, departmentName, requiredPeople, plantCode, 
 *                                                country
 * @returns {{ok: true, data: {skillGroupsWithSkills: Array<{skillGroupId: number, skillGroup: string, skills: Array<{skillId: number, skillName: string}>}>}} | {ok: false, error: {message: string}}} standard response for a sync function.
 */
function decomposeSkillGroupsWithSkills(depTable) {
    const functionName = 'decomposeSkillGroupsWithSkills';

    if (!isArqueroTable(depTable)) {
        return fail(functionName, 'depTable must be a valid Arquero table');
    }

    try {
        const requiredColumns = [
            'skillGroupId',
            'skillGroup',
            'skillId',
            'skillName'
        ];
        const missingColumns = requiredColumns.filter(
            column => !depTable.columnNames().includes(column)
        );
        if (missingColumns.length > 0) {
            return fail(
                functionName,
                `Missing required columns in depTable: ${missingColumns.join(', ')}`
            );
        }

        const sourceRows = depTable
            .select(...requiredColumns)
            .objects();
        const groupsById = new Map();
        const groupIdsByName = new Map();
        const skillsById = new Map();

        sourceRows.forEach(row => {
            const skillGroupId = positiveIntegerIdValidation(
                row.skillGroupId,
                'skillGroupId'
            );
            const skillId = positiveIntegerIdValidation(
                row.skillId,
                'skillId'
            );
            const skillGroup = stringValidation(
                row.skillGroup,
                functionName,
                'skillGroup'
            );
            const skillName = stringValidation(
                row.skillName,
                functionName,
                'skillName'
            );

            const existingGroupId = groupIdsByName.get(skillGroup);
            if (existingGroupId != null && existingGroupId !== skillGroupId) {
                throw new Error(
                    `skillGroup "${skillGroup}" is associated with more than one skillGroupId`
                );
            }

            const existingGroup = groupsById.get(skillGroupId);
            if (existingGroup && existingGroup.skillGroup !== skillGroup) {
                throw new Error(
                    `skillGroupId ${skillGroupId} is associated with conflicting names`
                );
            }

            const existingSkill = skillsById.get(skillId);
            if (
                existingSkill
                && (
                    existingSkill.skillName !== skillName
                    || existingSkill.skillGroupId !== skillGroupId
                )
            ) {
                throw new Error(
                    `skillId ${skillId} is associated with conflicting skill or group data`
                );
            }

            if (!existingGroup) {
                groupsById.set(skillGroupId, {
                    skillGroupId,
                    skillGroup,
                    skillsById: new Map()
                });
                groupIdsByName.set(skillGroup, skillGroupId);
            }

            if (!existingSkill) {
                const skill = {skillId, skillName, skillGroupId};
                skillsById.set(skillId, skill);
                groupsById.get(skillGroupId).skillsById.set(skillId, skill);
            }
        });

        const skillGroupsWithSkills = [...groupsById.values()]
            .sort((left, right) => left.skillGroupId - right.skillGroupId)
            .map(({skillGroupId, skillGroup, skillsById: groupSkillsById}) => ({
                skillGroupId,
                skillGroup,
                skills: [...groupSkillsById.values()]
                    .sort((left, right) => left.skillId - right.skillId)
                    .map(({skillId, skillName}) => ({skillId, skillName}))
            }));

        return {
            ok: true,
            data: {skillGroupsWithSkills}
        };
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }
};


/**
 * Generates a flexibility check table for a single department.
 *
 * Compares each employee's proficiency score against the required
 * score for their position and skill.
 *
 * Employees meeting their requirements contribute 1 to the
 * corresponding skill count; otherwise, they contribute 0.
 *
 * The results are aggregated by skill and pivoted into a single
 * row, with each skill represented by a column named `skill_<skillId>`.
 *
 * If the input contains anything other than exactly one department,
 * the function returns a successful result with an empty data array.
 *
 * @param {import('arquero').Table} flexibilityCheckTable
 *   Arquero table containing employee evaluations and position
 *   skill requirements.
 *
 * @returns {{ok: boolean, data: Array|import('arquero').Table}}
 *   A result object containing:
 *   - ok: true when processing succeeds.
 *   - data: The pivoted flexibility table for one department,
 *     or an empty array when the department count is not exactly one.

 * // Example output:
 * // departmentId | skill_97 | skill_96 | skill_108
 * // 4            | 1        | 4        | 2
 */
function generateFlexibilityCheckTable(flexibilityCheckTable) {
    // define the function's name
    const functionName = 'generateFlexibilityCheckTable';

    // 1. Validate required columns
    const requiredColumns = [
        'departmentId',
        'employeeId',
        'positionId',
        'skillId',
        'requiredScore',
        'score'
    ];

    const missingColumns = requiredColumns.filter(
        col => !flexibilityCheckTable.columnNames().includes(col)
    );

    if (missingColumns.length > 0) {
        throw new Error(
            `${functionName}: Missing required columns: ${missingColumns.join(', ')}`
        );
    }

    // 2. Validate department
    try {
        const uniqueDepartments = unwrapSync(
            getUniqueColumnValues(
                flexibilityCheckTable,
                'departmentId',
                'flexibilityCheckTable'
            )
        );
        if (uniqueDepartments.length !== 1) {
            return {ok: true, data: []};
        }
    } catch (err) {

        return failCatch(
            functionName,
            err?.message ?? 'Unknown error'
        );

    }

    // 3. Generate flexibility check
    const result = flexibilityCheckTable
        // Keep only the columns needed for the calculation
        .select(
            'departmentId',
            'employeeId',
            'positionId',
            'skillId',
            'requiredScore',
            'score'
        )
        // Check whether each employee meets their position requirement
        .derive({
            isEnough: d =>
                d.score != null &&
                d.requiredScore != null &&
                d.score >= d.requiredScore
                    ? 1
                    : 0
        })
        // An employee can occupy more than one position. Collapse those rows
        // before counting so a person contributes at most once per skill.
        .groupby('departmentId', 'employeeId', 'skillId')
        .rollup({
            isEnough: d => aq.op.max(d.isEnough)
        })
        // Count qualified employees per skill.
        .groupby('departmentId', 'skillId')
        .rollup({
            qualifiedPeople: d => aq.op.sum(d.isEnough)
        })
        // Generate the field names expected by Tabulator
        .derive({
            skillField: d => `skill_${d.skillId}`
        })
        // Pivot skills into columns
        .groupby('departmentId')
        .pivot('skillField', 'qualifiedPeople');

    return {ok: true, data: result};
}; 

/**
 * Gets the table from the database reading with the columns:
 * - positionId
 * - positionName
 * - skillId
 * - skillName
 * - skillGroupId
 * - skillGroup
 * - requiredScore
 * - departmentId
 * - departmentName
 * - requiredPeople
 * - plantCode 
 * - country
 * 
 * And returns the corresponding part of the rows for the position requiredScores in the following way for the compentence matrix:
 * [{
 * _id: ...
 * Type: 'P'
 * name:
 * skill_1: requiredScore,
 * skill_2: requiredScore,
 * ...
 * }], 
 * @param {import("arquero").Table} deptTable 
 * @returns {{ok: true, data: Object[]} || {ok: false, error: {message: String}}} return standard response for the function
 */     
function generatePositionRequiredSkillScoresData(deptTable) {
    // define the functionName
    const functionName = 'generatePositionRequiredSkillScoresData';

    // check that the table contains the necessary columns
    const requiredColumns = ['positionId', 'positionName', 'skillId', 'requiredScore'];
    const missingColumns = requiredColumns.filter(col => !deptTable.columnNames().includes(col));
    if (missingColumns.length > 0) {
        throw new Error(`${functionName}: Missing required columns in deptTable: ${missingColumns.join(', ')}`);
    };

    // pivot over the skills to get the scores
    const pivotedTable = deptTable
        .select('positionId', 'positionName', 'skillId', 'requiredScore')
        .derive({
            skillField: d => `skill_${d.skillId}`
        })
        .groupby('positionId', 'positionName')
        .pivot('skillField', {
            skillValue: d => aq.op.max(d.requiredScore)
        });

    if (!isArqueroTable(pivotedTable)) return {ok: false, error: {message: `${functionName}: Pivoted table is not a valid Arquero table`}};
    const rows = pivotedTable.objects().map(({positionId, positionName, ...skillValues}) => ({
        positionId,
        Type: 'P',
        name: positionName,
        ...normalizeSkillValues(skillValues)
    }));

    return {ok: true, data: rows};

}; 


/**
 * Gets the table from the database reading with the columns:
 * - positionId
 * - positionName
 * - employeeId
 * - FullName
 * - skillId
 * - skillName
 * - scoreId
 * - score
 * 
 * And returns the corresponding part of the rows for the position requiredScores in the following way for the compentence matrix:
 * [{
 * _id: ...
 * Type: 'E'
 * name:
 * skill_1: score,
 * skill_2: score,
 * ...
 * }], 
 * @param {import("arquero").Table} deptTable 
 * @returns {{ok: true, data: Object[]} || {ok: false, error: {message: String}}} return standard response for the function
 */     
function generateEmployeeSkillScoresData(empTable) {
    // define the functionName 
    const functionName = 'generateEmployeeSkillScoresData';

    // check that the table contains the necessary columns
    const requiredColumns = ['employeeId', 'FullName', 'skillId', 'score'];
    const missingColumns = requiredColumns.filter(col => !empTable.columnNames().includes(col));
    if (missingColumns.length > 0) {
        throw new Error(`${functionName}: Missing required columns in empTable: ${missingColumns.join(', ')}`);
    };
    // pivot over the skills to get the scores
    const pivotedTable = empTable
        .select('employeeId', 'FullName', 'skillId', 'score')
        .derive({
            skillField: d => `skill_${d.skillId}`
        })
        .groupby('employeeId', 'FullName')
        .pivot('skillField', {
            skillValue: d => aq.op.max(d.score)
        });

    if (!isArqueroTable(pivotedTable)) return {ok: false, error: {message: `${functionName}: Pivoted table is not a valid Arquero table`}};
    const rows = pivotedTable.objects().map(({employeeId, FullName, ...skillValues}) => ({
        Type: 'E',
        name: FullName,
        ...normalizeSkillValues(skillValues)
    }));

    return {ok: true, data: rows};
};


/**
 * Gets the table from the database reading with the columns:
 * - positionId
 * - positionName
 * - skillId 
 * - skillName
 * - requiredScore
 * - departmentId
 * - departmentName
 * - plantCode
 * - requiredPeople
 * 
 * @param {import("arquero").Table} deptTable The table with supervised position department information with the scores and required people
 * @returns {{ok: true, data: Object[]} || {ok: false, error: {message: String}}} return standard response for the function
 */
function generateRequiredPeopleData(deptTable) {
    // define the functionName er
    const functionName = 'generateRequiredPeopleData';

    // check that the table contains the necessary columns
    const requiredColumns = ['departmentId', 'departmentName', 'skillId', 'requiredPeople']; 

    // guard that there are no missing required columns
    const missingColumns = requiredColumns.filter(col => !deptTable.columnNames().includes(col));
    if (missingColumns.length > 0) return fail(functionName, `Missing required columns in deptTable: ${missingColumns.join(', ')}`);
    
    // get the amount of departmentNames there are
    const departmentCount = deptTable.groupby('departmentId').count().objects().length;
    if (departmentCount > 1 || departmentCount === 0) {
        return {ok: true, data: []}             // we return the empty table cause it should always be filtered.
    }
    
    // pivot over the skills to get the scores
    const pivotedTable = deptTable
        .select('departmentId', 'departmentName', 'skillId', 'requiredPeople')
        .derive({
            skillField: d => `skill_${d.skillId}`
        })
        .groupby('departmentId', 'departmentName')
        .pivot('skillField', {
            skillValue: d => aq.op.max(d.requiredPeople)
        });

    const rows = pivotedTable.objects();
    if (rows.length > 1) return fail(functionName, 'More than one row found in pivoted table');

    if (!isArqueroTable(pivotedTable)) return fail(functionName, 'Pivoted table is not a valid Arquero table');
    const [{departmentId: _departmentId, departmentName: _departmentName, ...skillValues}] = rows;

    return {
        ok: true,
        data: [{
            _id: 'department-required',
            Type: 'PR',
            name: 'Department Required',
            ...normalizeSkillValues(skillValues)
        }]
    };
}; 


/**
 * Generates the flexibility check data for the skills matrix.
 *
 * Retrieves the flexibility check table and validates that it contains
 * exactly one row, corresponding to a single department.
 *
 * If the result contains no rows or more than one row, the function
 * returns a successful response with an empty data array.
 *
 * Any errors encountered during data generation or validation are
 * caught and returned through failCatch().
 *
 * @param {import('arquero').Table} flexibilityCheckTable
 *   Arquero table containing employee skill evaluations and position
 *   requirements.
 *
 * @returns {{ok: boolean, data?: Object[] | [empty]} | {ok: false, error: {message: String}}} standard object for sync elements.
 * */
function generateFlexibilityCheckData(flexibilityCheckTable){
    const functionName = 'generateFlexibilityCheckData';
    
    let rows;
    try{
        const pivotedTable = unwrapSync(generateFlexibilityCheckTable(flexibilityCheckTable));
        if (Array.isArray(pivotedTable) && pivotedTable.length === 0) {
            return {ok: true, data: []};
        }
        if (!isArqueroTable(pivotedTable)) return fail(functionName, 'Pivoted table is not a valid Arquero table');

        rows = pivotedTable.objects();
        if (rows.length === 0 || rows.length > 1) return {ok: true, data: []}; 

        const [{departmentId: _departmentId, ...skillValues}] = rows;

        return {
            ok: true,
            data: [{
                _id: 'flexibility-check',
                Type: 'FC',
                name: 'Flexibility Check',
                ...normalizeSkillValues(skillValues)
            }]
        };

    }catch(error){
        return failCatch(functionName, error?.message ?? 'Unknown error'); 
    }
}; 
    

/**
 * Function to join the data generations from the positions, employees, department required and flexibility check scores.
 * Functions gets the data from the departments and employees (joins then and indexes them) and finally joins (if present) the flexibility check data.
 * @param {aq.Table} deptTable Department table containing department information and required skills.
 * @param {aq.Table} empTable Employee table containing employee information and skill scores.
 * @param {aq.Table} flexibilityCheckTable Flexibility check table containing flexibility check evaluations.
 * @returns {{ok: boolean, data?: Object[] | [empty]} | {ok: false, error: {message: String}}} standard object for sync elements.
 */
function generateAllDataForCompetenceMatrix(deptTable, empTable, flexibilityCheckTable){
    const functionName = 'generateAllDataForCompetenceMatrix';
    
    try{
        const positionRequiredSkillScoresData = unwrapSync(generatePositionRequiredSkillScoresData(deptTable));
        const employeeSkillScoresData = unwrapSync(generateEmployeeSkillScoresData(empTable));
        const departmentRequiredSkillScoresData = unwrapSync(generateRequiredPeopleData(deptTable));
        const flexibilityCheckData = unwrapSync(generateFlexibilityCheckData(flexibilityCheckTable));

        // Position and employee rows share one numeric Tabulator index.
        const numericIndexedData = [
            ...positionRequiredSkillScoresData,
            ...employeeSkillScoresData
        ].map((row, index) => ({_id: index, ...row}));

        return {
            ok: true,
            data: [
                ...numericIndexedData,
                ...departmentRequiredSkillScoresData,
                ...flexibilityCheckData
            ]
        };
    }catch(error){
        return failCatch(functionName, error?.message ?? 'Unknown error');
    }
};


const mergeColumnCssClasses = (...classValues) => [...new Set(
    classValues.flatMap(value => {
        if (Array.isArray(value)) return value;
        if (typeof value === 'string') return value.split(/\s+/);
        return [];
    }).map(value => String(value).trim()).filter(Boolean)
)].join(' ');


const positivePixelValue = (value, fallback) => (
    Number.isFinite(value) && value > 0
        ? Math.round(value)
        : fallback
);


const columnOverrideWithout = (override, immutableProperties = []) => {
    if (!isObject(override)) return {};

    return Object.fromEntries(
        Object.entries(override).filter(
            ([property]) => !immutableProperties.includes(property)
        )
    );
};


/**
 * Build the two identity columns that frame the skill matrix.
 *
 * Keeping these columns separate lets buildCompetenceMatrixColumns place the
 * Name column on the left and the Type column on the right of all skill groups.
 * The row fields remain exactly `name` and `Type`.
 *
 * @param {Object} options competence-matrix column options.
 * @returns {{nameColumn: Object, typeColumn: Object}} Tabulator column definitions.
 */
export function buildTypeAndNameColumns(options = {}) {
    options = isObject(options) ? options : {};

    const columnOverrides = isObject(options.columns)
        ? options.columns
        : {};
    const nameColumnOptions = isObject(options.nameColumn)
        ? options.nameColumn
        : {};
    const typeColumnOptions = isObject(options.typeColumn)
        ? options.typeColumn
        : {};
    const nameFieldOptions = isObject(columnOverrides.name)
        ? columnOverrides.name
        : {};
    const typeFieldOptions = isObject(columnOverrides.Type)
        ? columnOverrides.Type
        : {};

    const requestedNameWidth = positivePixelValue(
        nameFieldOptions.width,
        positivePixelValue(
            nameColumnOptions.width,
            positivePixelValue(options.nameWidth, 220)
        )
    );
    const nameMinWidth = positivePixelValue(
        nameFieldOptions.minWidth,
        positivePixelValue(
            nameColumnOptions.minWidth,
            positivePixelValue(
                options.nameMinWidth,
                Math.min(requestedNameWidth, 180)
            )
        )
    );
    const nameWidth = Math.max(requestedNameWidth, nameMinWidth);
    const typeWidth = positivePixelValue(
        typeFieldOptions.width,
        positivePixelValue(
            typeColumnOptions.width,
            positivePixelValue(options.typeWidth, 48)
        )
    );
    const headerSort = typeof options.headerSort === 'boolean'
        ? options.headerSort
        : false;
    const defaultEditable = typeof options.editable === 'boolean'
        ? options.editable
        : false;
    const nameEditable = typeof nameFieldOptions.editable === 'boolean'
        ? nameFieldOptions.editable
        : typeof nameColumnOptions.editable === 'boolean'
            ? nameColumnOptions.editable
            : defaultEditable;
    const nameEditor = nameEditable
        ? nameFieldOptions.editor
            ?? nameColumnOptions.editor
            ?? options.editor
            ?? 'input'
        : false;

    const immutableIdentityProperties = [
        'field',
        'formatter',
        'cssClass',
        'width',
        'minWidth',
        'maxWidth',
        'editable',
        'editor'
    ];
    const safeNameColumnOptions = columnOverrideWithout(
        nameColumnOptions,
        immutableIdentityProperties
    );
    const safeNameFieldOptions = columnOverrideWithout(
        nameFieldOptions,
        immutableIdentityProperties
    );
    const safeTypeColumnOptions = columnOverrideWithout(
        typeColumnOptions,
        immutableIdentityProperties
    );
    const safeTypeFieldOptions = columnOverrideWithout(
        typeFieldOptions,
        immutableIdentityProperties
    );

    const nameColumn = {
        title: 'Name',
        frozen: true,
        headerSort,
        resizable: true,
        hozAlign: 'left',
        vertAlign: 'middle',
        width: nameWidth,
        minWidth: nameMinWidth,
        widthShrink: 0,
        ...safeNameColumnOptions,
        ...safeNameFieldOptions,
        field: 'name',
        editable: nameEditable,
        editor: nameEditor,
        cssClass: mergeColumnCssClasses(
            'competence-matrix__identity-column',
            'competence-matrix__name-column',
            nameColumnOptions.cssClass,
            nameFieldOptions.cssClass
        )
    };

    const typeColumn = {
        title: 'Type',
        frozen: true,
        headerSort: false,
        resizable: false,
        hozAlign: 'center',
        vertAlign: 'middle',
        width: typeWidth,
        minWidth: typeWidth,
        maxWidth: typeWidth,
        widthShrink: 0,
        ...safeTypeColumnOptions,
        ...safeTypeFieldOptions,
        field: 'Type',
        editable: false,
        editor: false,
        formatter: competenceMatrixFormatter,
        cssClass: mergeColumnCssClasses(
            'competence-matrix__identity-column',
            'competence-matrix__type-column',
            typeColumnOptions.cssClass,
            typeFieldOptions.cssClass
        )
    };

    return {nameColumn, typeColumn};
};


/**
 * Build nested Tabulator groups from skill-group metadata.
 *
 * The preferred input is an ordered array of objects returned by
 * decomposeSkillGroupsWithSkills. For convenience, an object shaped as
 * `{GroupName: [{skillId, skillName}]}` is accepted as well.
 *
 * @param {Array<Object>|Object<string, Array<Object>>} skillGroupsWithSkills skill groups and their skills.
 * @param {Object} options competence-matrix column options.
 * @returns {Array<Object>} nested Tabulator group definitions.
 */
export function buildSkillGroupSkillsColumns(skillGroupsWithSkills, options = {}) {
    options = isObject(options) ? options : {};

    const sourceGroups = Array.isArray(skillGroupsWithSkills)
        ? skillGroupsWithSkills
        : isObject(skillGroupsWithSkills)
            ? Object.entries(skillGroupsWithSkills).map(([skillGroup, value]) => (
                Array.isArray(value)
                    ? {skillGroup, skills: value}
                    : {...value, skillGroup: value?.skillGroup ?? skillGroup}
            ))
            : [];

    const normalizedGroups = sourceGroups.map((group, sourceIndex) => {
        if (!isObject(group)) {
            throw new TypeError('Each skill group must be an object');
        }

        const skillGroup = stringValidation(
            group.skillGroup,
            'buildSkillGroupSkillsColumns',
            'skillGroup'
        );
        const rawSkillGroupId = group.skillGroupId;
        const skillGroupId = rawSkillGroupId == null
            ? null
            : positiveIntegerIdValidation(rawSkillGroupId, 'skillGroupId');
        if (!Array.isArray(group.skills) || group.skills.length === 0) {
            throw new TypeError(`Skill group "${skillGroup}" must contain at least one skill`);
        }

        const skills = group.skills.map(skill => {
            if (!isObject(skill)) {
                throw new TypeError(`Skills in "${skillGroup}" must be objects`);
            }

            const skillId = positiveIntegerIdValidation(
                skill.skillId,
                'skillId'
            );

            return {
                skillId,
                skillName: stringValidation(
                    skill.skillName,
                    'buildSkillGroupSkillsColumns',
                    'skillName'
                )
            };
        }).sort((left, right) => left.skillId - right.skillId);

        return {skillGroupId, skillGroup, skills, sourceIndex};
    }).sort((left, right) => {
        if (left.skillGroupId == null && right.skillGroupId == null) {
            return left.sourceIndex - right.sourceIndex;
        }
        if (left.skillGroupId == null) return 1;
        if (right.skillGroupId == null) return -1;
        return left.skillGroupId - right.skillGroupId;
    });

    const seenGroupIds = new Set();
    const seenGroupNames = new Set();
    const seenSkillIds = new Set();
    const defaultSkillWidth = positivePixelValue(options.skillWidth, 38);
    const defaultEditable = typeof options.editable === 'boolean'
        ? options.editable
        : false;
    const columnOverrides = isObject(options.columns)
        ? options.columns
        : {};
    const sharedSkillOptions = isObject(options.skillColumn)
        ? options.skillColumn
        : {};
    const sharedGroupOptions = isObject(options.skillGroupColumn)
        ? options.skillGroupColumn
        : {};
    const groupOverrides = isObject(options.skillGroups)
        ? options.skillGroups
        : {};

    return normalizedGroups.map(group => {
        if (
            group.skillGroupId != null
            && seenGroupIds.has(group.skillGroupId)
        ) {
            throw new TypeError(`Duplicate skillGroupId ${group.skillGroupId}`);
        }
        if (seenGroupNames.has(group.skillGroup)) {
            throw new TypeError(`Duplicate skill group "${group.skillGroup}"`);
        }

        if (group.skillGroupId != null) seenGroupIds.add(group.skillGroupId);
        seenGroupNames.add(group.skillGroup);

        const skillColumns = group.skills.map((skill, index) => {
            if (seenSkillIds.has(skill.skillId)) {
                throw new TypeError(`Duplicate skillId ${skill.skillId}`);
            }
            seenSkillIds.add(skill.skillId);

            const field = `skill_${skill.skillId}`;
            const fieldOptions = isObject(columnOverrides[field])
                ? columnOverrides[field]
                : {};
            const isLastSkill = index === group.skills.length - 1;
            const skillWidth = positivePixelValue(
                fieldOptions.width,
                positivePixelValue(sharedSkillOptions.width, defaultSkillWidth)
            );
            const editable = typeof fieldOptions.editable === 'boolean'
                ? fieldOptions.editable
                : typeof sharedSkillOptions.editable === 'boolean'
                    ? sharedSkillOptions.editable
                    : defaultEditable;
            const editor = editable
                ? fieldOptions.editor
                    ?? sharedSkillOptions.editor
                    ?? options.editor
                    ?? 'input'
                : false;
            const immutableSkillProperties = [
                'field',
                'formatter',
                'cssClass',
                'width',
                'minWidth',
                'maxWidth',
                'editable',
                'editor'
            ];

            return {
                title: skill.skillName,
                headerSort: false,
                headerVertical: 'flip',
                headerTooltip: skill.skillName,
                resizable: false,
                hozAlign: 'center',
                vertAlign: 'middle',
                width: skillWidth,
                minWidth: skillWidth,
                maxWidth: skillWidth,
                widthShrink: 0,
                ...columnOverrideWithout(
                    sharedSkillOptions,
                    immutableSkillProperties
                ),
                ...columnOverrideWithout(
                    fieldOptions,
                    immutableSkillProperties
                ),
                field,
                editable,
                editor,
                formatter: competenceMatrixFormatter,
                cssClass: mergeColumnCssClasses(
                    'competence-matrix__skill-column',
                    isLastSkill
                        ? 'competence-matrix__skill-column--group-end'
                        : '',
                    sharedSkillOptions.cssClass,
                    fieldOptions.cssClass
                )
            };
        });

        const specificGroupOptions = isObject(groupOverrides[group.skillGroup])
            ? groupOverrides[group.skillGroup]
            : group.skillGroupId != null && isObject(groupOverrides[group.skillGroupId])
                ? groupOverrides[group.skillGroupId]
                : {};
        const immutableGroupProperties = ['columns', 'cssClass'];

        return {
            title: group.skillGroup,
            headerHozAlign: 'center',
            headerSort: false,
            headerTooltip: group.skillGroup,
            ...columnOverrideWithout(
                sharedGroupOptions,
                immutableGroupProperties
            ),
            ...columnOverrideWithout(
                specificGroupOptions,
                immutableGroupProperties
            ),
            cssClass: mergeColumnCssClasses(
                'competence-matrix__skill-group',
                sharedGroupOptions.cssClass,
                specificGroupOptions.cssClass
            ),
            columns: skillColumns
        };
    });
};


/**
 * Compose the complete matrix as Name + grouped skill columns + Type.
 *
 * @param {Array<Object>|Object<string, Array<Object>>} skillGroupsWithSkills skill groups and skills.
 * @param {Object} options competence-matrix column options.
 * @returns {Array<Object>} complete Tabulator columns configuration.
 */
export function buildCompetenceMatrixColumns(skillGroupsWithSkills, options = {}) {
    const {nameColumn, typeColumn} = buildTypeAndNameColumns(options);
    const skillGroupColumns = buildSkillGroupSkillsColumns(
        skillGroupsWithSkills,
        options
    );

    return [nameColumn, ...skillGroupColumns, typeColumn];
};


/**
 * Generates the columns for the competence matrix based on the provided table names and their states.
 * 
 * The function should get the tables, and from them, it should be able to make the following: 
 * 1. Create the data (Getting the data from three tables: deptTable, empTable, scoresTable)
 * 2. Create the columns (using the formatters for the conversion to icons) for the competence matrix based on the data.
 * 3. Generate the cfg for creating the grid in the renderCompetenceMatrix function using the options + the overriding options.
 * 
 * Generate the data: 
 * 
 * data should have the following structure: 
 * 
   (generated by the generatePositionRequiredSkillScoresData)
 * departments quarter of the table:
 * {
 * _id:
 * Type: 'P'
 * name:
 * skill_1: requiredScore,
 * skill_2: requiredScore,
 * ...
 * }
 * 
 * (generated by the generateEmployeeSkillScoresData)
 * employees quarter of the table: 
 * 
 * {
 *  _id: 
 *  Type: 'E'
 *  name:
 *  skill_1: score,
 *  skill_2: score,
 * ...
 * }
 * 
 * (generated by generateRequiredPeopleData)
 * department required quarter of the table
 * {
 *  _id:
 *  Type: 'PR'
 *  name: 'Department Required'
 *  skill_1: departmentRequired (number of people that require they require to satisfy this skill)
 *  skill_2: departmentRequired (number of people that require they require to satisfy this skill)
 *  ...
 * }
 * 
 * flexibility check quarter of the table
 * {
 * _id:
 * Type: 'FC'
 * name: 'Flexibility Check'
 * skill_1: (calculation of the people that match the position requiredScore with their score at that skill)
 * skill_2: (calculation of the people that match the position requiredScore with their score at that skill)
 * ...
 * }
 * 
 * 
 * 
 * Columns structure has to be something like this: 
 * 
 * @param {aq.Table} deptTable  supervised positions with their corresponding deparment and required score and required 
 * people that accomplish the skill level for their position.
 * @param {aq.Table} empTable   supervised positions with their employees and their current scores
 * @param {aq.Table} flexibilityCheckTable  table containing flexibility check data for the skills matrix.
 * @param {Object} options competence-matrix column options.
 * @returns {{ok: true, data: {data: Object[], columns: Object[]}} | {ok: false, error: {message: String}}} standard response for sync functions.
 */
export function generateCompetenceMatrixGridConfig(
    deptTable,
    empTable,
    flexibilityCheckTable,
    options = {}
) {
    const functionName = 'generateCompetenceMatrixGridConfig';

    try {
        const data = unwrapSync(
            generateAllDataForCompetenceMatrix(
                deptTable,
                empTable,
                flexibilityCheckTable
            )
        );
        const {skillGroupsWithSkills} = unwrapSync(
            decomposeSkillGroupsWithSkills(deptTable)
        );
        const columns = buildCompetenceMatrixColumns(
            skillGroupsWithSkills,
            options
        );

        return {ok: true, data: {data, columns}};
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }
};


const COMPETENCE_MATRIX_COLUMN_OPTION_KEYS = Object.freeze([
    'nameWidth',
    'nameMinWidth',
    'typeWidth',
    'skillWidth',
    'nameColumn',
    'typeColumn',
    'skillColumn',
    'skillGroupColumn',
    'skillGroups'
]);


/** Resolve generic and matrix-specific options for the derived grid. */
function resolveCompetenceMatrixOptions(options, competenceMatrixName) {
    const resolvedOptions = resolveElementSpecificOptions(
        options,
        competenceMatrixName
    );
    if (!isObject(options)) return resolvedOptions;

    const matrixColumnDefaults = Object.fromEntries(
        COMPETENCE_MATRIX_COLUMN_OPTION_KEYS
            .filter(key => Object.prototype.hasOwnProperty.call(options, key))
            .map(key => [key, options[key]])
    );
    const matrixScopedOptions = isObject(options[competenceMatrixName])
        ? options[competenceMatrixName]
        : {};

    return {
        ...matrixColumnDefaults,
        ...resolvedOptions,
        ...matrixScopedOptions
    };
};


/** Add the shared Tabulator theme class to the matrix container. */
function ensureCompetenceMatrixTabulatorTheme(container) {
    container.classList.add('tabulator-theme-like-table-host');
};


/** Get or create the child element owned by the derived matrix grid. */
function getOrCreateCompetenceMatrixGridHost(container, competenceMatrixName) {
    const existingHosts = container.querySelectorAll('[data-grid-host]');
    let host = [...existingHosts].find(
        candidate => candidate.dataset.gridHost === competenceMatrixName
    );

    if (!host) {
        host = document.createElement('div');
        host.id = competenceMatrixName;
        host.dataset.gridHost = competenceMatrixName;
        host.style.width = '100%';
        host.style.height = '100%';
        container.appendChild(host);
    }

    return host;
};


/** Read Tabulator lazily so importing this module does not require a DOM. */
function getTabulatorConstructor() {
    if (typeof window !== 'undefined' && typeof window.Tabulator === 'function') {
        return window.Tabulator;
    }

    return typeof globalThis !== 'undefined'
        && typeof globalThis.Tabulator === 'function'
        ? globalThis.Tabulator
        : null;
};


/**
 * Render the competence matrix derived from three Arquero source tables.
 *
 * The grid has no one-to-one table source. Its data and grouped columns are
 * regenerated from the department requirements, current employee scores, and
 * flexibility-check tables. The resulting Tabulator instance is registered
 * only under `competenceMatrixName`.
 *
 * @param {string} deptTableName key of the department-requirements table in tablesStates.
 * @param {string} empTableName key of the current employee-scores table in tablesStates.
 * @param {string} flexibilityCheckTableName key of the flexibility-check table in tablesStates.
 * @param {string} containerId id of the DOM container that owns the matrix.
 * @param {string} competenceMatrixName registry key and child-host id for the derived grid.
 * @param {object} tablesStates page-local source-table state.
 * @param {object} registry page-local Tabulator grid registry.
 * @param {object} options global and/or competence-matrix-specific options.
 * @returns {{ok: true, data?: object} | {ok: false, error: {message: string}}} standard sync response.
 */
export function renderCompetenceMatrixToContainer(
    deptTableName,
    empTableName,
    flexibilityCheckTableName,
    containerId,
    competenceMatrixName,
    tablesStates,
    registry,
    options = {}
) {
    const functionName = 'renderCompetenceMatrixToContainer';

    try {
        deptTableName = stringValidation(deptTableName, functionName, 'deptTableName');
        empTableName = stringValidation(empTableName, functionName, 'empTableName');
        flexibilityCheckTableName = stringValidation(
            flexibilityCheckTableName,
            functionName,
            'flexibilityCheckTableName'
        );
        containerId = stringValidation(containerId, functionName, 'containerId');
        competenceMatrixName = stringValidation(
            competenceMatrixName,
            functionName,
            'competenceMatrixName'
        );
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }

    if (!isObject(tablesStates)) {
        return fail(functionName, 'tablesStates must be an object');
    }
    if (
        !isObject(registry)
        || typeof registry.getGridUnsafe !== 'function'
        || typeof registry.setGrid !== 'function'
    ) {
        return fail(
            functionName,
            'registry must provide getGridUnsafe() and setGrid()'
        );
    }

    const depTable = tablesStates[deptTableName];
    const empTable = tablesStates[empTableName];
    const flexibilityCheckTable = tablesStates[flexibilityCheckTableName];

    if (!isArqueroTable(depTable)) {
        return fail(
            functionName,
            `Department table "${deptTableName}" is not a valid Arquero table`
        );
    }
    if (!isArqueroTable(empTable)) {
        return fail(
            functionName,
            `Employee table "${empTableName}" is not a valid Arquero table`
        );
    }
    if (!isArqueroTable(flexibilityCheckTable)) {
        return fail(
            functionName,
            `Flexibility-check table "${flexibilityCheckTableName}" is not a valid Arquero table`
        );
    }

    let tableOptions, data, columns;
    try {
        tableOptions = resolveCompetenceMatrixOptions(
            options,
            competenceMatrixName
        );
        if (unwrapSync(isNoRenderKeyword(containerId))) return {ok: true};

        ({data, columns} = unwrapSync(
            generateCompetenceMatrixGridConfig(
                depTable,
                empTable,
                flexibilityCheckTable,
                tableOptions
            )
        ));
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }

    if (
        typeof document === 'undefined'
        || typeof HTMLElement === 'undefined'
    ) {
        return fail(functionName, 'a browser DOM is required to render the grid');
    }

    const container = document.getElementById(containerId);
    if (!(container instanceof HTMLElement)) {
        return fail(functionName, `Container "${containerId}" was not found`);
    }

    ensureCompetenceMatrixTabulatorTheme(container);
    const host = getOrCreateCompetenceMatrixGridHost(
        container,
        competenceMatrixName
    );

    // Column-builder and application-lifecycle options must not be forwarded as
    // unknown Tabulator constructor properties.
    const {
        columns: _ignoreColumns,
        data: _ignoreData,
        index: _ignoreIndex,
        editable: _ignoreEditable,
        headerSort: _ignoreHeaderSort,
        resizable: _ignoreResizable,
        hozAlign: _ignoreHozAlign,
        editor: _ignoreEditor,
        nameWidth: _ignoreNameWidth,
        nameMinWidth: _ignoreNameMinWidth,
        typeWidth: _ignoreTypeWidth,
        skillWidth: _ignoreSkillWidth,
        nameColumn: _ignoreNameColumn,
        typeColumn: _ignoreTypeColumn,
        skillColumn: _ignoreSkillColumn,
        skillGroupColumn: _ignoreSkillGroupColumn,
        skillGroups: _ignoreSkillGroups,
        minPx: _ignoreMinPx,
        maxPx: _ignoreMaxPx,
        characterPixelRatio: _ignoreCharacterPixelRatio,
        headerMinWidthCap: _ignoreHeaderMinWidthCap,
        proportionalStretch: _ignoreProportionalStretch,
        columnLinks: _ignoreColumnLinks,
        header: _ignoreHeader,
        columnSelector: _ignoreColumnSelector,
        search: _ignoreSearch,
        hooks: _ignoreHooks,
        instantCommit: _ignoreInstantCommit,
        showLoadDialogs: _ignoreShowLoadDialogs,
        showChangeDialogs: _ignoreShowChangeDialogs,
        strictBehavior: _ignoreStrictBehavior,
        calledFromLoader: _ignoreCalledFromLoader,
        timeout: _ignoreTimeout,
        selectable: legacySelectable,
        ...safeOptions
    } = tableOptions;

    if (
        legacySelectable !== undefined
        && safeOptions.selectableRows === undefined
    ) {
        safeOptions.selectableRows = legacySelectable;
    }

    const defaultColumnOptions = {
        resizable: false,
        minWidth: 38,
        tooltip: true
    };
    const defaultConfig = {
        height: '100%',
        index: '_id',
        selectableRows: 'highlight',
        editTriggerEvent: 'none',
        columnDefaults: {
            ...defaultColumnOptions,
            ...(isObject(safeOptions.columnDefaults)
                ? safeOptions.columnDefaults
                : {})
        },
        columns,
        layout: 'fitDataTable',
        layoutColumnsOnNewData: true,
        data
    };

    const tabulatorConfig = {
        ...defaultConfig,
        ...safeOptions,
        index: '_id',
        columnDefaults: defaultConfig.columnDefaults,
        columns,
        data
    };

    let grid;
    try {
        grid = registry.getGridUnsafe(competenceMatrixName);

        if (!grid || !grid.initialized) {
            if (grid && typeof grid.destroy === 'function') grid.destroy();

            const TabulatorConstructor = getTabulatorConstructor();
            if (typeof TabulatorConstructor !== 'function') {
                return fail(functionName, 'Tabulator is not available');
            }

            grid = new TabulatorConstructor(host, tabulatorConfig);
            const registrationResult = registry.setGrid(
                competenceMatrixName,
                grid
            );
            if (registrationResult?.ok === false) {
                grid.destroy();
                return fail(
                    functionName,
                    registrationResult.error?.message
                        ?? 'Could not register the competence-matrix grid'
                );
            }

            return {ok: true, data: grid};
        }

        if (typeof grid.setColumns !== 'function') {
            return fail(functionName, 'Registered grid does not support setColumns()');
        }

        // Both schema and values are derived, so rebuild the grouped columns and
        // then replace the row data on every update.
        grid.setColumns(columns);
        grid.setData(data);

        return {ok: true, data: grid};
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }
};



