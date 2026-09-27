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
 * - scheduleSkillGroupHeaderScrollers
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
import { formatToGridIndexString } from "../../../functions/utilities/data_formatting_utilities.js";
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
 * @param {import("arquero").Table} deptTable position skill requirements.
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
 * @param {import("arquero").Table} empTable employee skill-score rows.
 * @param {import("arquero").Table} deptTable position skill requirements.
 * @returns {{ok: true, data: Object[]} || {ok: false, error: {message: String}}} return standard response for the function
 */     
function generateEmployeeSkillScoresData(empTable, deptTable) {
    // define the functionName 
    const functionName = 'generateEmployeeSkillScoresData';

    // check that the table contains the necessary columns
    const requiredColumns = [
        'positionId',
        'employeeId',
        'FullName',
        'skillId',
        'score'
    ];
    const missingColumns = requiredColumns.filter(col => !empTable.columnNames().includes(col));
    if (missingColumns.length > 0) {
        throw new Error(`${functionName}: Missing required columns in empTable: ${missingColumns.join(', ')}`);
    };

    const requiredDepartmentColumns = [
        'positionId',
        'skillId',
        'requiredScore'
    ];
    const missingDepartmentColumns = requiredDepartmentColumns.filter(
        col => !deptTable.columnNames().includes(col)
    );
    if (missingDepartmentColumns.length > 0) {
        throw new Error(
            `${functionName}: Missing required columns in deptTable: ${missingDepartmentColumns.join(', ')}`
        );
    }

    const firstPositionByEmployee = new Map();
    empTable.objects().forEach(row => {
        const employeeKey = String(row.employeeId);
        if (!firstPositionByEmployee.has(employeeKey)) {
            firstPositionByEmployee.set(employeeKey, row.positionId);
        }
    });

    // A joined source may repeat a position/skill row. Match the matrix pivot
    // by counting each skill once, using its greatest requirement.
    const requirementsByPosition = new Map();
    deptTable.objects().forEach(row => {
        const positionKey = String(row.positionId);
        if (!requirementsByPosition.has(positionKey)) {
            requirementsByPosition.set(positionKey, new Map());
        }

        const requirementsBySkill = requirementsByPosition.get(positionKey);
        const score = row.requiredScore == null
            ? 0
            : Number(row.requiredScore);
        if (!Number.isFinite(score)) return;

        const previousScore = requirementsBySkill.get(row.skillId);
        if (previousScore == null || score > previousScore) {
            requirementsBySkill.set(row.skillId, score);
        }
    });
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
    const rows = pivotedTable.objects().map(({employeeId, FullName, ...skillValues}) => {
        const normalizedSkillValues = normalizeSkillValues(skillValues);
        const totalScore = Object.values(normalizedSkillValues).reduce(
            (total, score) => total + (
                Number.isFinite(Number(score)) ? Number(score) : 0
            ),
            0
        );
        const firstPositionId = firstPositionByEmployee.get(String(employeeId));
        const totalRequiredScore = [
            ...(requirementsByPosition.get(String(firstPositionId))?.values() ?? [])
        ].reduce((total, score) => total + score, 0);

        return {
            employeeId,
            Type: 'E',
            name: FullName,
            ...normalizedSkillValues,
            totalScore,
            totalRequiredScore
        };
    });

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
        const employeeSkillScoresData = unwrapSync(
            generateEmployeeSkillScoresData(empTable, deptTable)
        );
        const departmentRequiredSkillScoresData = unwrapSync(generateRequiredPeopleData(deptTable));
        const flexibilityCheckData = unwrapSync(generateFlexibilityCheckData(flexibilityCheckTable));

        // Editable rows use their source-table identifiers so duplicate names
        // cannot resolve to the wrong Tabulator row. Summary rows retain their
        // normalized semantic names.
        const indexedData = [
            ...positionRequiredSkillScoresData,
            ...employeeSkillScoresData,
            ...departmentRequiredSkillScoresData,
            ...flexibilityCheckData
        ].map(row => {
            let rowIndex;

            if (row.Type === 'P') {
                rowIndex = `position-${formatToGridIndexString(row.positionId)}`;
            } else if (row.Type === 'E') {
                rowIndex = `employee-${formatToGridIndexString(row.employeeId)}`;
            } else {
                rowIndex = formatToGridIndexString(row.name);
            }

            return {
                _id: rowIndex,
                ...row
            };
        });

        return {
            ok: true,
            data: indexedData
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
 * Build the identity and total columns that frame the skill matrix.
 *
 * Keeping these columns separate lets buildCompetenceMatrixColumns place the
 * Name column on the left and Type plus employee totals on the right.
 *
 * @param {Object} options competence-matrix column options.
 * @returns {{nameColumn: Object, typeColumn: Object, totalScoreColumn: Object, totalRequiredScoreColumn: Object}} Tabulator column definitions.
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
            positivePixelValue(options.typeWidth, 40)
        )
    );
    const totalWidth = typeWidth;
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

    const totalScoreColumn = {
        title: 'TS',
        frozen: true,
        headerSort: false,
        resizable: false,
        hozAlign: 'center',
        vertAlign: 'middle',
        width: totalWidth,
        minWidth: totalWidth,
        maxWidth: totalWidth,
        widthShrink: 0,
        field: 'totalScore',
        editable: false,
        editor: false,
        formatter: competenceMatrixFormatter,
        cssClass: mergeColumnCssClasses(
            'competence-matrix__identity-column',
            'competence-matrix__total-column',
            'competence-matrix__total-score-column'
        )
    };

    const totalRequiredScoreColumn = {
        title: 'RS',
        frozen: true,
        headerSort: false,
        resizable: false,
        hozAlign: 'center',
        vertAlign: 'middle',
        width: totalWidth,
        minWidth: totalWidth,
        maxWidth: totalWidth,
        widthShrink: 0,
        field: 'totalRequiredScore',
        editable: false,
        editor: false,
        formatter: competenceMatrixFormatter,
        cssClass: mergeColumnCssClasses(
            'competence-matrix__identity-column',
            'competence-matrix__total-column',
            'competence-matrix__total-required-score-column'
        )
    };

    return {
        nameColumn,
        typeColumn,
        totalScoreColumn,
        totalRequiredScoreColumn
    };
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
    const skillGroupCharacterWidth = positivePixelValue(
        options.characterPixelRatio,
        9
    );
    const skillGroupHorizontalPadding = 20;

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

        const baseSkillWidths = group.skills.map(skill => {
            const field = `skill_${skill.skillId}`;
            const fieldOptions = isObject(columnOverrides[field])
                ? columnOverrides[field]
                : {};

            return positivePixelValue(
                fieldOptions.width,
                positivePixelValue(sharedSkillOptions.width, defaultSkillWidth)
            );
        });
        const currentGroupWidth = baseSkillWidths.reduce(
            (total, width) => total + width,
            0
        );
        const readableGroupWidth = (
            Array.from(group.skillGroup).length * skillGroupCharacterWidth
            + skillGroupHorizontalPadding
        );
        const missingGroupWidth = Math.max(
            0,
            readableGroupWidth - currentGroupWidth
        );
        const sharedExtraWidth = Math.floor(
            missingGroupWidth / group.skills.length
        );
        const extraWidthRemainder = (
            missingGroupWidth % group.skills.length
        );
        const skillWidths = baseSkillWidths.map((width, index) => (
            width
            + sharedExtraWidth
            + (index < extraWidthRemainder ? 1 : 0)
        ));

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
            const skillWidth = skillWidths[index];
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
 * Compose the complete matrix as Name + grouped skills + TS + RS + Type.
 *
 * @param {Array<Object>|Object<string, Array<Object>>} skillGroupsWithSkills skill groups and skills.
 * @param {Object} options competence-matrix column options.
 * @returns {Array<Object>} complete Tabulator columns configuration.
 */
export function buildCompetenceMatrixColumns(skillGroupsWithSkills, options = {}) {
    const {
        nameColumn,
        typeColumn,
        totalScoreColumn,
        totalRequiredScoreColumn
    } = buildTypeAndNameColumns(options);
    const skillGroupColumns = buildSkillGroupSkillsColumns(
        skillGroupsWithSkills,
        options
    );
    return [
        nameColumn,
        ...skillGroupColumns,
        totalScoreColumn,
        totalRequiredScoreColumn,
        typeColumn
    ];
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

    host.classList.add('competence-matrix__grid-host');
    return host;
};


const skillHeaderTitleHolderSelector = (
    '.competence-matrix__skill-column .tabulator-col-title-holder'
);
const skillGroupHeaderSelector = (
    '.tabulator-col-group.competence-matrix__skill-group'
);
const skillGroupScrollControlClass = (
    'competence-matrix__skill-group-scroll-control'
);
const departmentRequiredRowId = formatToGridIndexString(
    'Department Required'
);
const flexibilityCheckRowId = formatToGridIndexString(
    'Flexibility Check'
);
const summaryRowsFooterClass = 'competence-matrix__summary-rows-footer';
const verticalScrollbarWidthProperty = (
    '--competence-matrix-vertical-scrollbar-width'
);
const summaryFooterBindings = new WeakSet();


/**
 * Add one hidden scroll control per skill group. Scrolling anywhere over a
 * group's skill headers moves only the clipped, flipped titles in that group.
 */
function scheduleSkillGroupHeaderScrollers(host) {
    const configureScroller = () => {
        host.querySelectorAll(skillGroupHeaderSelector).forEach(groupHeader => {
            const groupColumns = [...groupHeader.children].find(child => (
                child.classList?.contains('tabulator-col-group-cols')
            ));
            if (!groupColumns) return;

            const titleHolders = [
                ...groupColumns.querySelectorAll(skillHeaderTitleHolderSelector)
            ];
            if (titleHolders.length === 0) return;

            // A flipped vertical title can extend outside its holder only as
            // visual overflow. Give it an explicit physical height so that
            // each holder has a real, scrollable overflow range.
            const titleHeights = new Map();
            titleHolders.forEach(titleHolder => {
                const title = titleHolder.querySelector('.tabulator-col-title');
                if (!title) return;

                title.style.height = '';
                const titleHeight = Math.ceil(
                    title.getBoundingClientRect().height
                );
                const holderHeight = titleHolder.clientHeight;
                title.style.height = `${Math.max(holderHeight, titleHeight)}px`;
                titleHeights.set(titleHolder, titleHeight);
            });

            let scrollControl = [...groupColumns.children].find(child => (
                child.classList?.contains(skillGroupScrollControlClass)
            ));
            let spacer;

            if (!scrollControl) {
                scrollControl = document.createElement('div');
                spacer = document.createElement('div');
                scrollControl.className = skillGroupScrollControlClass;
                spacer.className = `${skillGroupScrollControlClass}-spacer`;
                scrollControl.setAttribute('aria-hidden', 'true');
                scrollControl.appendChild(spacer);
                groupColumns.appendChild(scrollControl);

                scrollControl.addEventListener('scroll', () => {
                    const scrollTop = scrollControl.scrollTop;
                    groupColumns.querySelectorAll(skillHeaderTitleHolderSelector)
                        .forEach(titleHolder => {
                            titleHolder.scrollTop = scrollTop;
                        });
                });

                groupColumns.addEventListener('wheel', event => {
                    if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;

                    const deltaMultiplier = event.deltaMode === 1
                        ? 16
                        : event.deltaMode === 2
                            ? scrollControl.clientHeight
                            : 1;
                    const previousScrollTop = scrollControl.scrollTop;
                    const maximumScrollTop = Math.max(
                        0,
                        scrollControl.scrollHeight - scrollControl.clientHeight
                    );
                    const nextScrollTop = Math.min(
                        maximumScrollTop,
                        Math.max(
                            0,
                            previousScrollTop + event.deltaY * deltaMultiplier
                        )
                    );

                    if (nextScrollTop === previousScrollTop) return;
                    scrollControl.scrollTop = nextScrollTop;
                    event.preventDefault();
                }, {passive: false});
            } else {
                spacer = scrollControl.firstElementChild;
            }

            if (!spacer) return;

            const maximumScroll = Math.max(
                0,
                ...titleHolders.map(titleHolder => (
                    Math.max(
                        titleHolder.scrollHeight - titleHolder.clientHeight,
                        (titleHeights.get(titleHolder) ?? 0)
                            - titleHolder.clientHeight
                    )
                ))
            );

            scrollControl.style.left = '0';
            scrollControl.style.top = '0';
            scrollControl.style.bottom = '0';
            // Keep the hidden scroll surface available for wheel input even
            // when all current titles fit within the header height.
            scrollControl.style.display = 'block';
            spacer.style.height = (
                `${scrollControl.clientHeight + maximumScroll}px`
            );

            // A flipped title reads from the bottom upward, so initialise
            // every group at the bottom to show the start of its skill names.
            scrollControl.scrollTop = maximumScroll;
            titleHolders.forEach(titleHolder => {
                titleHolder.scrollTop = maximumScroll;
            });
        });
    };

    if (typeof requestAnimationFrame === 'function') {
        // The first frame lets Tabulator finish the nested-header layout; the
        // second gives the browser final text measurements for rotated titles.
        requestAnimationFrame(() => requestAnimationFrame(configureScroller));
    } else {
        configureScroller();
    }
};


/** Create Tabulator's native footer container for the two pinned summary rows. */
function createSummaryRowsFooter() {
    const footer = document.createElement('div');
    footer.className = `tabulator-footer ${summaryRowsFooterClass}`;
    footer.setAttribute('aria-label', 'Competence matrix summary');
    return footer;
};


/**
 * Move the complete summary rows into Tabulator's native footer. This makes
 * the whole row fixed vertically (Name, skills, and Type), while retaining
 * the table holder as the vertical scrolling region for people and positions.
 */
function scheduleSummaryRowsInFooter(host, grid) {
    const configureFooter = () => {
        const tableHolder = host.querySelector('.tabulator-tableholder');
        const table = tableHolder?.querySelector('.tabulator-table');
        const footer = host.querySelector(`.${summaryRowsFooterClass}`);
        const departmentRequiredRow = table?.querySelector(
            '.tabulator-row.competence-matrix__department-required-row'
        );
        const flexibilityRow = table?.querySelector(
            '.tabulator-row.competence-matrix__flexibility-row'
        );

        if (!tableHolder || !table || !footer || !departmentRequiredRow || !flexibilityRow) {
            return false;
        }

        // The original DOM rows move as a single footer block, so frozen Name
        // and Type cells remain part of the fixed rows rather than score-only
        // copies that can drift out of alignment.
        footer.replaceChildren(departmentRequiredRow, flexibilityRow);

        // The native footer participates in Tabulator's height calculation,
        // reserving enough vertical space for the scrolling body.
        grid?.rowManager?.adjustTableSize?.();

        // Tabulator already reserves the body's vertical-scrollbar width in
        // its header. Mirror that gutter in this custom footer as well. Without
        // it, the footer has a wider scroll viewport, so its skill columns and
        // right-frozen Type cell drift at the horizontal scroll limits.
        const syncFooterViewport = () => {
            const scrollbarWidth = Math.max(
                0,
                tableHolder.offsetWidth - tableHolder.clientWidth
            );
            host.style.setProperty(
                verticalScrollbarWidthProperty,
                `${scrollbarWidth}px`
            );
            footer.scrollLeft = tableHolder.scrollLeft;
        };

        syncFooterViewport();

        if (!footer._competenceMatrixFooterBound) {
            tableHolder.addEventListener('scroll', () => {
                footer.scrollLeft = tableHolder.scrollLeft;
            }, {passive: true});
            footer.addEventListener('scroll', () => {
                if (tableHolder.scrollLeft !== footer.scrollLeft) {
                    tableHolder.scrollLeft = footer.scrollLeft;
                }
            }, {passive: true});

            if (typeof ResizeObserver === 'function') {
                const viewportObserver = new ResizeObserver(
                    syncFooterViewport
                );
                viewportObserver.observe(tableHolder);
                footer._competenceMatrixViewportObserver = viewportObserver;
            }

            footer._competenceMatrixFooterBound = true;
        }

        return true;
    };

    // renderComplete fires after the row DOM is ready, so re-pinning from that
    // event can happen immediately without briefly exposing the rows inside
    // the vertically scrolling body.
    if (configureFooter()) return;

    if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(configureFooter));
    } else {
        configureFooter();
    }
};


/** Keep Tabulator redraws from moving the two summary rows back into the body. */
function bindSummaryRowsFooter(host, grid) {
    if (
        grid
        && typeof grid.on === 'function'
        && !summaryFooterBindings.has(grid)
    ) {
        const repinSummaryRows = () => (
            scheduleSummaryRowsInFooter(host, grid)
        );

        grid.on('renderComplete', repinSummaryRows);
        grid.on('tableBuilt', repinSummaryRows);
        summaryFooterBindings.add(grid);
    }

    scheduleSummaryRowsInFooter(host, grid);
};


/** Tag the two generated summary rows for the fixed bottom footer. */
function formatCompetenceMatrixRow(row, inheritedFormatter) {
    if (typeof inheritedFormatter === 'function') inheritedFormatter(row);

    const data = row.getData();
    const rowElement = row.getElement();
    const isDepartmentRequired = data?._id === departmentRequiredRowId;
    const isFlexibilityCheck = data?._id === flexibilityCheckRowId;

    rowElement.classList.toggle(
        'competence-matrix__summary-row',
        isDepartmentRequired || isFlexibilityCheck
    );
    rowElement.classList.toggle(
        'competence-matrix__department-required-row',
        isDepartmentRequired
    );
    rowElement.classList.toggle(
        'competence-matrix__flexibility-row',
        isFlexibilityCheck
    );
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
    const inheritedRowFormatter = typeof safeOptions.rowFormatter === 'function'
        ? safeOptions.rowFormatter
        : null;
    const rowFormatter = row => formatCompetenceMatrixRow(
        row,
        inheritedRowFormatter
    );
    const summaryRowsFooter = createSummaryRowsFooter();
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
        // The fixed footer uses the original row elements, so both summary
        // rows must remain rendered instead of being virtualized out of view.
        renderVertical: 'basic',
        rowFormatter,
        footerElement: summaryRowsFooter,
        data
    };

    const tabulatorConfig = {
        ...defaultConfig,
        ...safeOptions,
        index: '_id',
        columnDefaults: defaultConfig.columnDefaults,
        columns,
        renderVertical: 'basic',
        rowFormatter,
        footerElement: summaryRowsFooter,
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

            scheduleSkillGroupHeaderScrollers(host);
            bindSummaryRowsFooter(host, grid);
            return {ok: true, data: grid};
        }

        if (typeof grid.setColumns !== 'function') {
            return fail(functionName, 'Registered grid does not support setColumns()');
        }

        // Both schema and values are derived, so rebuild the grouped columns and
        // then replace the row data on every update.
        grid.setColumns(columns);
        grid.setData(data);
        scheduleSkillGroupHeaderScrollers(host);
        bindSummaryRowsFooter(host, grid);

        return {ok: true, data: grid};
    } catch (err) {
        return failCatch(functionName, err?.message ?? 'Unknown error');
    }
};



