// --> delete skill by its id

/**
 * Delete the employee based on the employee ID.
 * Number of parameters: 1
 * - employeeId (String): The employee identifier used to delete the employee row.
 */
export const deleteEmployeeByIdQuery = `
DELETE FROM employees
WHERE employeeId = ?;
`;


/**
 * Delete query for a skill by its ID.
 * Number of parameters: 1
 * - skillId (Number): The skill identifier used to delete the skill row.
 */
export const deleteSkillByIdQuery = `
DELETE FROM skills
WHERE skillId = ?;
`;

/**
 * Delete query for scores associated with a skill ID.
 * Number of parameters: 1
 * - skillId (Number): The skill identifier used to delete related score rows.
 */
export const deleteScoresForSkillByIdQuery = `
DELETE FROM scores
WHERE skillId = ?;
`; 



/**
 * Delete query for a current score by its ID.
 * Number of parameters: 1
 * - scoreId (Number): The score identifier used to delete the current score row.
 */
export const deleteCurrentScoresByScoreIdQuery = `
DELETE FROM currentScores
WHERE scoreId = ?;
`;


/**
 * Delete query for a position by its ID.
 * Number of parameters: 1
 * - positionId (Number): The position identifier used to delete the position row.
 */
export const deletePositionsForPositionIdQuery = `
DELETE FROM positions
WHERE positionId = ?;
`;


/**
 * Delete query for employee positions associated with a position ID.
 * Number of parameters: 1
 * - positionId (Number): The position identifier used to delete related employee position rows.
 */
export const deleteEmployeePositionsForPositionIdQuery = `
DELETE FROM employeePositions
WHERE positionId = ?;
`;


/**
 * Delete query for position requirements associated with a skill ID.
 * Number of parameters: 1
 * - skillId (Number): The skill identifier used to delete related position requirement rows.
 */
export const deletePositionRequirementsForSkillByIdQuery = `
DELETE FROM positionRequirements
WHERE skillId = ?;
`; 



/**
 * Delete query for department-skill links associated with a skill ID.
 * Number of parameters: 1
 * - skillId (Number): The skill identifier used to delete related department-skill rows.
 */
export const deleteDepartmentSkillsForSkillByIdQuery = `
DELETE FROM departmentSkills
WHERE skillId = ?;
`;

/**
 * Delete query for one department-skill link by composite primary key.
 * Number of parameters: 2
 * - departmentId (Number): The department identifier.
 * - skillId (Number): The skill identifier.
 */
export const deleteDepartmentSkillByDepartmentAndSkillQuery = `
DELETE FROM departmentSkills
WHERE departmentId = ?
  AND skillId = ?;
`;

// --> delete skillGroup by its id 

/**
 * Delete query for scores associated with all skills inside a skill group.
 * Number of parameters: 1
 * - skillGroupId (Number): The skill group identifier used to resolve and delete related score rows.
 */
export const deleteScoresForSkillGroupByIdQuery = `
    DELETE FROM scores
    WHERE skillId IN (
      SELECT skillId
      FROM (
        SELECT skillId
        FROM skills
        WHERE skillGroupId = ?
      ) s
    )
`;



/**
 * Function to delete position requirements by position ID.
 * Number of parameters: 1
 * - positionId (Number): The position identifier used to delete related position requirement rows.
 */
export const deletePositionRequirementsForPositionIdQuery = `
  DELETE FROM positionRequirements WHERE positionId = ?;
`;



/**
 * Delete query for position requirements associated with all skills inside a skill group.
 * Number of parameters: 1
 * - skillGroupId (Number): The skill group identifier used to resolve and delete related position requirement rows.
 */
export const deletePositionRequirementsForSkillGroupByIdQuery = `
    DELETE FROM positionRequirements
    WHERE skillId IN (
      SELECT skillId
      FROM (
        SELECT skillId
        FROM skills
        WHERE skillGroupId = ?
      ) s
    )
`;

/**
 * Delete query for department-skill links associated with all skills inside a skill group.
 * Number of parameters: 1
 * - skillGroupId (Number): The skill group identifier used to resolve and delete related department-skill rows.
 */
export const deleteDepartmentSkillsForSkillGroupByIdQuery = `
DELETE FROM departmentSkills
WHERE skillId IN (
    SELECT skillId
    FROM (
    SELECT skillId
    FROM skills
    WHERE skillGroupId = ?
    ) s
)
`;

/**
 * Delete query for all skills associated with a skill group ID.
 * Number of parameters: 1
 * - skillGroupId (Number): The skill group identifier used to delete related skill rows.
 */
export const deleteSkillsForSkillGroupByIdQuery = `
DELETE FROM skills
WHERE skillGroupId = ?
`; 


/**
 * Delete queries for skill groups and skills.
 * Number of parameters
 */
export const deleteSkillGroupByIdQuery = `
    DELETE FROM skillGroups
    WHERE skillGroupId = ?;
`;



