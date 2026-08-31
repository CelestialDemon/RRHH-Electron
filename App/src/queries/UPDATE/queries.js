/**
 * Queries for the following tables:
 * - skillGroups
 * - skills
 * - plants
 * - employeeCategories
 * - departments
 * - employees
 * - positions
 * - employeePositions
 * - departmentSkills
 * - positionRequirements
 * - scores
 * - hierarchy
 * - currentScores
*/

/**
 * Query to make a REPLACE INTO the skillGroup tables.
 * 
 * Number of parameters: 2
 * - skillGroupId: The ID of the skill group to be renamed.
 * - skillGroup: The new name for the skill group.
 */
export const replaceIntoSkillGroupQuery = `
    REPLACE INTO skillGroups (
        skillGroupId,
        skillGroup
    )
    VALUES (
        ?,  -- skillGroupId
        ?   -- skillGroup
    );
`;


/**
 * Query to make a REPLACE INTO the plants table.
 * 
 * Number of parameters: 4
 * - plantCode: The plant code to be inserted or updated.
 * - plantName: The name of the plant.
 * - country: The country where the plant is located.
 * - city: The city where the plant is located.
 */
export const replaceIntoPlantsQuery = `
REPLACE INTO plants (
    plantCode,
    plantName,
    country,
    city
)
VALUES (?, ?, ?, ?);
`;



/**
 * Query to make a REPLACE INTO the departments table for modification issues.
 * 
 * Number of parameters: 3
 * - departmentId: The ID of the department to be inserted or updated.
 * - departmentName: The name of the department.
 * - plantCode: The plant code associated with the department.
 */
export const replaceIntoDepartmentsQuery = `
REPLACE INTO departments (
    departmentId,
    departmentName,
    plantCode
)
VALUES (?, ?, ?);
`;


/**
 * Query to make an UPDATE on the employeeCategories table.
 * 
 * Number of parameters: 2
 * - category: The new name of the employee category.
 * - categoryId: The ID of the employee category to be updated.
 */
export const updateEmployeeCategoriesQuery = `
    UPDATE employeeCategories
    SET category = ?
    WHERE categoryId = ?;
`;

/**
 * Query to make an UPDATE on the departments table.
 * 
 * Number of parameters: 3
 * - departmentName: The new name of the department.
 * - plantCode: The plant code of the department.
 * - departmentId: The ID of the department to be updated.
 */
export const updateDepartmentsQuery = `
    UPDATE departments
    SET
        departmentName = ?,
        plantCode = ?
    WHERE departmentId = ?;
`;

/**
 * Query to make a REPLACE INTO the employees table.
 * 
 * Number of parameters: 5
 * - employeeId: The ID of the employee to be inserted or updated.
 * - Name: The first name of the employee.
 * - Surname: The surname of the employee.
 * - FullName: The full name of the employee.
 * - categoryId: The ID of the employee category to which the employee belongs.
 */
export const replaceIntoEmployeesQuery = `
REPLACE INTO employees (
    employeeId,
    Name,
    Surname,
    FullName,
    categoryId
)
VALUES (?, ?, ?, ?, ?);
`;


/**
 * Query to make an UPDATE on the positions table.
 * 
 * Number of parameters: 3
 * - positionName: The new name of the position.
 * - departmentId: The ID of the department to which the position belongs.
 * - positionId: The ID of the position to be updated.
 */
export const updatePositionsQuery = `
    UPDATE positions
    SET
        positionName = ?,
        departmentId = ?
    WHERE positionId = ?;
`;

/**
 * Query to make a REPLACE INTO the employeePositions table.
 * 
 * Number of parameters: 3
 * - employeeId: The ID of the employee to be inserted or updated.
 * - positionId: The ID of the position assigned to the employee.
 * - specifications: Additional specifications for the employee position assignment.
 */
export const replaceIntoEmployeePositionsQuery = `
REPLACE INTO employeePositions (
    employeeId,
    positionId,
    specifications
)
VALUES (?, ?, ?);
`;


/**
 * Query to make an UPDATE on the skillGroups table.
 * 
 * Number of parameters: 2
 * - skillGroup: The new name of the skill group.
 * - skillGroupId: The ID of the skill group to be updated.
 */
export const updateSkillGroupsQuery = `
    UPDATE skillGroups
    SET skillGroup = ?
    WHERE skillGroupId = ?;
`;

/**
 * Query to make an UPDATE on the skills table.
 * 
 * Number of parameters: 3
 * - skillName: The new name of the skill.
 * - skillGroupId: The ID of the skill group to which the skill belongs.
 * - skillId: The ID of the skill to be updated.
 */
export const updateSkillsQuery = `
    UPDATE skills
    SET
        skillName = ?,
        skillGroupId = ?
    WHERE skillId = ?;
`;

/**
 * Query to make a REPLACE INTO the departmentSkills table.
 * 
 * Number of parameters: 3
 * - departmentId: The ID of the department to be inserted or updated.
 * - skillId: The ID of the skill associated with the department.
 * - requiredPeople: The number of people required for the skill in the department.
 */
export const replaceIntoDepartmentSkillsQuery = `
REPLACE INTO departmentSkills (
    departmentId,
    skillId,
    requiredPeople
)
VALUES (?, ?, ?);
`;


/**
 * Query to make a REPLACE INTO the positionRequirements table.
 * 
 * Number of parameters: 3
 * - positionId: The ID of the position to be inserted or updated.
 * - skillId: The ID of the skill required for the position.
 * - requiredScore: The score required for the skill.
 */
export const replaceIntoPositionRequirementsQuery = `
REPLACE INTO positionRequirements (
    positionId,
    skillId,
    requiredScore
)
VALUES (?, ?, ?);
`;


/**
 * Query to make an UPDATE on the scores table.
 * 
 * Number of parameters: 7
 * - employeeId: The ID of the employee associated with the score.
 * - skillId: The ID of the skill associated with the score.
 * - score: The score value.
 * - evaluationDate: The date on which the score was evaluated.
 * - evaluatedBy: The person who evaluated the score.
 * - comments: Additional comments about the score.
 * - scoreId: The ID of the score record to be updated.
 */
export const updateScoresQuery = `
    UPDATE scores
    SET
        employeeId = ?,
        skillId = ?,
        score = ?,
        evaluationDate = ?,
        evaluatedBy = ?,
        comments = ?
    WHERE scoreId = ?;
`;


/**
 * Query to make an UPDATE on the currentScores table.
 * 
 * Number of parameters: 3
 * - scoreId: The ID of the score to be set as the current score.
 * - employeeId: The ID of the employee associated with the current score.
 * - skillId: The ID of the skill associated with the current score.
 */
export const updateCurrentScoresQuery = `
    UPDATE currentScores
    SET
        scoreId = ?
    WHERE employeeId = ? AND skillId = ?;
`;