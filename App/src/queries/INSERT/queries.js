/**
 * Query to make the insertion of a new employee.
 * Number of parameters: 6
 * - employeeId (String): The ID of the employee to insert.
 * - Name (String): The first name of the employee.
 * - Surname (String): The last name of the employee.
 * - FullName (String): The full name of the employee.
 * - categoryId (Number): The ID of the category to which the employee belongs.
 * - username (String): The username of the employee.
 */
export const insertEmployeeQuery = `
    INSERT INTO employees (
        employeeId,
        Name,
        Surname,
        FullName,
        categoryId,
        username
    ) VALUES (?, ?, ?, ?, ?, ?);
`; 


/**
 * Query to make the insertion of a new employee category.
 * Number of parameters: 1
 * - categoryName (String): The name of the employee category to insert.
 */
export const insertEmployeeCategoryQuery = `
    INSERT INTO employeeCategories (
        categoryName
    )
    VALUES (?);
`;


/**
 * Insert a skill group into the skillGroups table.
 * Number of parameters: 1
 * - skillGroup (String): The name of the skill group to insert.
 */
export const insertSkillGroupQuery = `
    INSERT INTO skillGroups (
        skillGroup
    )
    VALUES (?);
`;

/**
 * Insert a skill into the skills table.
 * Number of parameters: 1 
 * - skillName (String): The name of the skill to insert 
 * - skillGroupId (Number): The ID of the skill group to which the skill belongs.
 */
export const insertSkillQuery = `
    INSERT INTO skills (
        skillName,
        skillGroupId
    )
    VALUES (?, ?);
`;


/**
 * Insert a position into the positions table.
 * Number of parameters: 2
 * - positionName (String): The name of the position to insert.
 * - departmentId (Number): The ID of the department to which the position belongs.
 */
export const insertPositionQuery = `
    INSERT INTO positions (
        positionName,
        departmentId
    )
    VALUES (?, ?);
`;


/**
 * Insert a employee positions record into the employeePositions table.
 * Number of parameters: 3
 * - employeeId (String): The ID of the employee.
 * - positionId (String): The ID of the position.
 * - specifications (String): Any additional specifications for the employee position. (optional parameter)
 */
export const insertEmployeePositionQuery = `
    INSERT INTO employeePositions (
        employeeId,
        positionId, 
        specifications
    )
    VALUES (?, ?, ?);
`; 


/**
 * Insert a score into the scores table.
 * Number of parameters: 5
 * - employeeId (String): The ID of the employee for whom the score is being recorded.
 * - skillId (String): The ID of the skill being scored.
 * - score (Number): The score value.
 * - evaluatedBy (String): The ID of the employee who evaluated the score.
 * - comments (String): Any additional comments regarding the score.
 */
export const insertScoreQuery = `
    INSERT INTO scores (
        employeeId,
        skillId,
        score,
        evaluatedBy,
        comments
    )
    VALUES (?, ?, ?, ?, ?);
`;


/**
 * Insert a current score reference into the currentScores table.
 * Number of parameters: 3
 * - employeeId (String): The ID of the employee for whom the current score is being recorded.
 * - skillId (String): The ID of the skill being scored.
 * - scoreId (Number): The ID of the score entry that is now the current score.
 */
export const insertCurrentScoreQuery = `
    INSERT INTO currentScores (
        employeeId,
        skillId,
        scoreId
    )
    VALUES (?, ?, ?);
`;


/**
 * Insert a department skill requirement into the departmentSkills table.
 * Number of parameters: 3
 * - departmentId (Number): The ID of the department that requires the skill.
 * - skillId (Number): The ID of the required skill.
 * - requiredPeople (Number): The number of people required to have the skill.
 */
export const insertDepartmentSkillQuery = `
    INSERT INTO departmentSkills (
        departmentId,
        skillId,
        requiredPeople
    )
    VALUES (?, ?, ?);
`;


/**
 * Insert a department into the departments table.
 * Number of parameters: 2
 * - departmentName (String): The name of the department to insert.
 * - plantCode (String): The code of the plant to which the department belongs.
 */
export const insertDepartmentQuery = `
    INSERT INTO departments (
        departmentName,
        plantCode
    )
    VALUES (?, ?);
`;


/**
 * Insert a plant into the plants table.
 * Number of parameters: 4
 * - plantCode (String): The code of the plant to insert.
 * - plantName (String): The name of the plant to insert.
 * - country (String): The country where the plant is located.
 * - city (String): The city where the plant is located.
 */
export const insertPlantQuery = `
    INSERT INTO plants (
        plantCode,
        plantName,
        country,
        city
    )
    VALUES (?, ?, ?, ?);
`;


/**
 * Insert a hierarchy relationship into the hierarchy table.
 * Number of parameters: 2
 * - supervisorPositionId (Number): The ID of the supervisor position.
 * - supervisedPositionId (Number): The ID of the supervised position.
 */
export const insertHierarchyQuery = `
    INSERT INTO hierarchy (
        supervisorPositionId,
        supervisedPositionId
    )
    VALUES (?, ?);
`;