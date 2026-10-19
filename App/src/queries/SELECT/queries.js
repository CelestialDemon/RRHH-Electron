/**
 * Query the next MySQL auto-increment value for a table.
 * Number of parameters: 1
 * - tableName (String): table name.
 */
export const getAutoIncrementValueForTableQuery = `
SELECT AUTO_INCREMENT
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = ?;
`;


/**
 * Query to get all the employees of the table with their category joined.
 * Number of parameters: 0
 */
export const getAllEmployeesQuery = `
SELECT
    e.employeeId,
    e.Name,
    e.Surname,
    e.FullName,
    c.category,
    e.username
FROM employees AS e
INNER JOIN employeeCategories AS c
    ON e.categoryId = c.categoryId
ORDER BY e.Surname;
`;


/**
 * Query to get the employee and position information for a specific employee ID.
 * Number of parameters: 1
 * - employeeId (String): ID of the employee.
 */
export const getEmployeeAndPositionInformationForEmployeeIdQuery = `
SELECT 
    e.employeeId,
    e.Name,
    e.Surname,
    e.FullName,
    e.username,
    p.positionId,
    p.positionName
FROM employees AS e
LEFT JOIN employeePositions AS ep
    ON e.employeeId = ep.employeeId
LEFT JOIN positions AS p
    ON ep.positionId = p.positionId
WHERE e.employeeId = ?;
`;



/**
 * Query to get all the employee categories of the table.
 * Number of parameters: 0
 */
export const getAllEmployeeCategoriesQuery = `
SELECT
    c.categoryId,
    c.category
FROM employeeCategories AS c
ORDER BY c.category DESC;
`;


/**
 * Query to get the employee data from it's username.
 * Number of parameters: 1
 * - username (String): username of the employee.
 */
export const getEmployeeByUsernameQuery = `
SELECT
    e.employeeId,
    e.Name,
    e.Surname,
    e.FullName,
    c.category,
    e.username
FROM employees AS e
WHERE e.username = ?
`;


/**
 * Query to get all the employees that are under the supervision of the user. 
 * Number of paraemters: 1
 * - employeeId list: ('1/0087', '887', ...) asi en string. 
 */
export const getSupervisedEmployeesQuery = `
SELECT
    e.employeeId,
    e.Name,
    e.Surname,
    e.FullName,
    c.category
FROM employees AS e
INNER JOIN employeeCategories AS c
    ON e.categoryId = c.categoryId
WHERE e.employeeId IN (?)
ORDER BY e.Surname;
`;


/** 
 * Query to get all the skills of the table with their skill group joined.
 * Number of parameters: 0 
 */
export const getAllSkillsQuery = `
SELECT 
    s.skillId, 
    s.skillName, 
    sg.skillGroup
FROM skills AS s
INNER JOIN skillGroups AS sg
    ON s.skillGroupId = sg.skillGroupId
ORDER BY s.skillId ASC;
`;   


/**
 * Query to get all the skill groups of the table. 
 * Number of parameters: 0
 */
export const getAllSkillGroupsQuery = `
SELECT
    sg.skillGroupId,
    sg.skillGroup
FROM skillGroups AS sg
ORDER BY sg.skillGroupId ASC;
`;


/**
 * Query to get the skills based on an id.
 * Number of parameters: 1
 * - skillId list: ('1', '2', ...) as strings.
 */
export const getSkillByIdQuery = `
SELECT
    s.skillId,
    s.skillName,
    sg.skillGroup
FROM skills AS s
INNER JOIN skillGroups AS sg
    ON s.skillGroupId = sg.skillGroupId
WHERE s.skillId IN (?);
`;

            
/**
 * Query to get all the positions of the table with their corresponding department joined.
 * Number of parameters: 0
 */
export const getAllPositionsQuery = `
SELECT
    p.positionId,
    p.positionName,
    d.departmentName,
    d.plantCode
FROM positions AS p
INNER JOIN departments AS d
    ON p.departmentId = d.departmentId
ORDER BY
    d.plantCode,
    p.positionName;
`;


/**
 * Query to get the plants table with all its columns.
 */
export const getAllPlantsQuery = `
SELECT * FROM plants as pl
`;


/**
 * Query to get all employee positions of the table with their corresponding employee and position joined.
 * Number of parameters: 0
 */
export const getAllEmployeePositionsQuery = `
SELECT
    ep.employeeId,
    ep.positionId,
    p.positionName,
    d.departmentName,
    pl.plantCode,
    ep.specifications
FROM employeePositions ep
INNER JOIN positions p
    ON ep.positionId = p.positionId
INNER JOIN departments d
    ON p.departmentId = d.departmentId
INNER JOIN plants pl
    ON d.plantCode = pl.plantCode
ORDER BY ep.employeeId, p.positionName;
`;


/**
 * Query to get all the positions of the people that are superthat are supervised by the user.
 * Number of parameters: 1
 * - employeeId list: ('1/0087', '887', ...) as strings.
 */
export const getEmployeePositionsByEmployeeIdQuery = `
    SELECT
        e.employeeId,
        e.Name,
        e.Surname,
        ep.positionId,
        p.positionName,
        d.departmentName,
        pl.plantCode,
        ep.specifications
    FROM employeePositions ep
    INNER JOIN employees e
        ON ep.employeeId = e.employeeId
    INNER JOIN positions p
        ON ep.positionId = p.positionId
    INNER JOIN departments d
        ON p.departmentId = d.departmentId
    INNER JOIN plants pl
        ON d.plantCode = pl.plantCode
    WHERE e.employeeId IN (?)
    ORDER BY e.employeeId, p.positionName;
`;


/**
 * Query to get all the skills required by the departments.
 * Number of parameters: 0 
 */
export const getAllDepartmentSkillsQuery = `
SELECT * FROM departmentSkills AS ds;
`;


/**
 * Query to get all the skills required by the departments with their corresponding department.
 * Number of parameters: 0
 */
export const getAllDepartmentsSkillsExtendedQuery = `
SELECT
    ds.departmentId,
    d.departmentName,
    pl.plantCode,
    ds.skillId,
    s.skillName,
    sg.skillGroup,
    ds.requiredPeople
FROM departmentSkills ds
INNER JOIN departments d
    ON ds.departmentId = d.departmentId
INNER JOIN plants pl
    ON d.plantCode = pl.plantCode
INNER JOIN skills s
    ON ds.skillId = s.skillId
INNER JOIN skillGroups sg
    ON s.skillGroupId = sg.skillGroupId
ORDER BY
    pl.plantCode,
    d.departmentName,
    sg.skillGroup,
    s.skillName;
`; 


export const getAllDepartmentsQuery = `
SELECT * FROM departments AS d
`;


/**
 * Query to get all the scores of the table.
 * Number of parameters: 0
 */
export const getAllScoresQuery = `
SELECT * from scores as s;
`;

/**
 * Query to get all the current score pointers.
 * Number of parameters: 0
 */
export const getAllCurrentScoresQuery = `
SELECT * FROM currentScores AS cs;
`;


/**
 * Query to get all the positions from a given department name and position name for ALL plants.
 * Number of parameters: 2
 * - departmentName: Name of the department.
 * - positionName: Name of the position.
 */
export const getAllPositionsFromDepartmentNameAndPositionNameQuery = `
SELECT
    p.positionId
FROM positions AS p
INNER JOIN departments AS d
    ON p.departmentId = d.departmentId
WHERE
    d.departmentName = ? AND p.positionName = ?;
`;


/**
 * Query to get all the positions that are supervised by the user.
 * Number of parameters: 1
 * - employeeId: Id of the employee that is using the app.
 */
export const getSupervisedPositionsQuery = `
WITH RECURSIVE PositionHierarchy AS (
    -- Directly supervised positions from every position
    -- assigned to the selected supervisor employee
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp
    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId
    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h
    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId,
    p.positionName,
    d.departmentName,
    d.plantCode, 
    pl.country

FROM PositionHierarchy AS ph

JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId

JOIN departments AS d
    ON d.departmentId = p.departmentId

JOIN plants AS pl
    ON d.plantCode = pl.plantCode

ORDER BY
    d.plantCode ,
    d.departmentName,
    p.positionName;
`;


/**
 * Query to get all the positions that are supervised by the user along with all the skills and requiredScores
 * associated with the departments that bear the positions.
 * Number of parameters: 1
 * - employeeId: Id of the employee that is using the app.
 */
export const getSupervisedPositionsWithSkillsAndRequiredScoreQuery = `
WITH RECURSIVE PositionHierarchy AS (
    -- Directly supervised positions from every position
    -- assigned to the selected supervisor employee
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp
    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId
    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h
    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId,
    p.positionName,
    pr.skillId,
    s.skillName,
    s.skillGroupId,
    sg.skillGroup, 
    pr.requiredScore,
    d.departmentId,
    d.departmentName,
    d.plantCode, 
    ds.requiredPeople,
    pl.country

FROM PositionHierarchy AS ph

JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId

JOIN positionRequirements AS pr
    ON p.positionId = pr.positionId

JOIN skills AS s 
    ON s.skillId = pr.skillId
    
JOIN skillGroups AS sg 
    ON sg.skillGroupId = s.skillGroupId

JOIN departments AS d
    ON d.departmentId = p.departmentId
    
JOIN departmentSkills AS ds 
    ON ds.departmentId = d.departmentId
    AND ds.skillId = pr.skillId

JOIN plants AS pl
    ON d.plantCode = pl.plantCode
   

ORDER BY
    d.plantCode ,
    d.departmentName,
    p.positionName;
`;


/**
 * Query to get all the supervised positions along with the employees occupying them and their skill scores.
 * Number of parameters: 1
 * - employeeId: Id of the employee that is using the app.
 */
export const getSupervisedPositionAndEmployeesWithSkillsCurrentScoresQuery = `
WITH RECURSIVE PositionHierarchy AS (

    -- Directly supervised positions
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp

    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId

    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h

    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId,
    p.positionName,
    d.departmentName,
    d.plantCode,
    ep.employeeId,
    e.FullName,
    pr.skillId,
    sk.skillName,
    cs.scoreId,
    s.score

FROM PositionHierarchy AS ph

JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId

JOIN departments AS d
    ON d.departmentId = p.departmentId

JOIN employeePositions AS ep
    ON ep.positionId = p.positionId
    
JOIN employees AS e 
    ON e.employeeId = ep.employeeId

-- Missing JOIN added here
JOIN positionRequirements AS pr
    ON pr.positionId = p.positionId

-- Get skill name
JOIN skills AS sk
    ON sk.skillId = pr.skillId  

LEFT JOIN currentScores AS cs
    ON cs.employeeId = ep.employeeId
    AND cs.skillId = pr.skillId

LEFT JOIN scores AS s
    ON s.scoreId = cs.scoreId
    AND s.employeeId = cs.employeeId
    AND s.skillId = cs.skillId

ORDER BY
    ep.employeeId;
`;


/**
 * Query to get the all the scores registry for all supervised positions.
 * Number of parameters: 1
 * - employeeId: Id of the employee that is using the app.
 */
export const getSupervisedPositionsAndEmployeesWithSkillsAndAllScoresQuery = `
WITH RECURSIVE PositionHierarchy AS (

    -- Directly supervised positions
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp

    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId

    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h

    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId,
    p.positionName,
    ep.employeeId,
    pr.skillId,
    sk.skillName,
    s.scoreId,
    s.evaluationDate,
    s.evaluatedBy,
    s.comments
    

FROM PositionHierarchy AS ph

JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId

JOIN employeePositions AS ep
    ON ep.positionId = p.positionId

-- Missing JOIN added here
JOIN positionRequirements AS pr
    ON pr.positionId = p.positionId

-- Get skill name
JOIN skills AS sk
    ON sk.skillId = pr.skillId

JOIN scores AS s
    ON s.employeeId = ep.employeeId
    AND s.skillId = pr.skillId
    
ORDER BY
    ep.employeeId;
`; 



/**
 * Query to get just the ids of all positions that are supervised by the user.
 * Number of parameters: 1
 * - employeeId: Id of the employee that is using the app.
 */
export const getSupervisedPositionIdsQuery = `
WITH RECURSIVE PositionHierarchy AS (
    -- Directly supervised positions from every position
    -- assigned to the selected supervisor employee
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp
    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId
    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h
    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId
FROM PositionHierarchy AS ph
JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId
ORDER BY
    p.positionId;
`;


/**
 * Query to get all the positions that are supervised by the user.
 */
export const getHierarchyPositionDetailsQuery = `
SELECT
    h.supervisorPositionId,
    supervisorPosition.positionName AS supervisorPositionName,
    supervisorDepartment.departmentId AS supervisorDepartmentId,
    supervisorDepartment.departmentName AS supervisorDepartmentName,
    supervisorPlant.plantCode AS supervisorPlantCode,
    supervisorPlant.country AS supervisorCountry,

    h.supervisedPositionId,
    supervisedPosition.positionName AS supervisedPositionName,
    supervisedDepartment.departmentId AS supervisedDepartmentId,
    supervisedDepartment.departmentName AS supervisedDepartmentName,
    supervisedPlant.plantCode AS supervisedPlantCode,
    supervisedPlant.country AS supervisedCountry

FROM hierarchy AS h

-- Supervisor information
JOIN positions AS supervisorPosition
    ON supervisorPosition.positionId = h.supervisorPositionId

JOIN departments AS supervisorDepartment
    ON supervisorDepartment.departmentId = supervisorPosition.departmentId

JOIN plants AS supervisorPlant
    ON supervisorPlant.plantCode = supervisorDepartment.plantCode

-- Supervised information
JOIN positions AS supervisedPosition
    ON supervisedPosition.positionId = h.supervisedPositionId

JOIN departments AS supervisedDepartment
    ON supervisedDepartment.departmentId = supervisedPosition.departmentId

JOIN plants AS supervisedPlant
    ON supervisedPlant.plantCode = supervisedDepartment.plantCode

ORDER BY
    supervisorPlant.country,
    supervisorDepartment.departmentName,
    supervisorPosition.positionName,
    supervisedPlant.country,
    supervisedDepartment.departmentName,
    supervisedPosition.positionName;
`;


/**
 * Query to get all the position's supervised positions in a recursive way. 
 * Allows to see which positions are supervised by which positions.
 * Number of parameters: 1
 * - employeeId: Id of the employee that is using the app.
 */
export const getHierarchyPositionDetailsBySupervisorPositionQuery =  `
WITH RECURSIVE PositionHierarchy AS (
    -- Direct relationships for positions assigned to the employee
    SELECT
        h.supervisorPositionId,
        h.supervisedPositionId
    FROM employeePositions AS ep
    JOIN hierarchy AS h
        ON h.supervisorPositionId = ep.positionId
    WHERE ep.employeeId = ?

    UNION

    -- Relationships below the directly supervised positions
    SELECT
        h.supervisorPositionId,
        h.supervisedPositionId
    FROM hierarchy AS h
    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    ph.supervisorPositionId,
    supervisorPosition.positionName AS supervisorPositionName,
    supervisorDepartment.departmentId AS supervisorDepartmentId,
    supervisorDepartment.departmentName AS supervisorDepartmentName,
    supervisorPlant.plantCode AS supervisorPlantCode,
    supervisorPlant.country AS supervisorCountry,

    ph.supervisedPositionId,
    supervisedPosition.positionName AS supervisedPositionName,
    supervisedDepartment.departmentId AS supervisedDepartmentId,
    supervisedDepartment.departmentName AS supervisedDepartmentName,
    supervisedPlant.plantCode AS supervisedPlantCode,
    supervisedPlant.country AS supervisedCountry

FROM PositionHierarchy AS ph

-- Supervisor details
JOIN positions AS supervisorPosition
    ON supervisorPosition.positionId = ph.supervisorPositionId

JOIN departments AS supervisorDepartment
    ON supervisorDepartment.departmentId =
       supervisorPosition.departmentId

JOIN plants AS supervisorPlant
    ON supervisorPlant.plantCode =
       supervisorDepartment.plantCode

-- Supervised details
JOIN positions AS supervisedPosition
    ON supervisedPosition.positionId = ph.supervisedPositionId

JOIN departments AS supervisedDepartment
    ON supervisedDepartment.departmentId =
       supervisedPosition.departmentId

JOIN plants AS supervisedPlant
    ON supervisedPlant.plantCode =
       supervisedDepartment.plantCode

ORDER BY
    supervisorPlant.country,
    supervisorDepartment.departmentName,
    supervisorPosition.positionName,
    supervisedPlant.country,
    supervisedDepartment.departmentName,
    supervisedPosition.positionName;
`;


/**
 * Query to get the scores of the employees that we have access to, together with the required skill per department.
 * Query to gets the data without initially knowing the positions to which the user has access to.
 * 
 * Number of parameters: 1 
 * - employeeId: Id of the employee that is using the app.
 */
export const getSupervisedEmployeeSkillMatrixWithoutEmployeeIdsQuery = `
WITH RECURSIVE PositionHierarchy AS (
    -- Directly supervised positions from every position
    -- assigned to the selected supervisor employee
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp
    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId
    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h
    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId,
    p.positionName,

    d.departmentId,
    d.departmentName,
    d.plantCode,

    e.employeeId,
    e.FullName,

    sk.skillId,
    sk.skillName,

    pr.requiredScore,
    ds.requiredPeople,

    cs.scoreId AS currentScoreId,
    s.score,
    s.evaluationDate,
    s.evaluatedBy,
    s.comments,

    CASE
        WHEN cs.scoreId IS NULL THEN 'Not evaluated'
        WHEN s.score >= pr.requiredScore THEN 'Meets requirement'
        ELSE 'Below requirement'
    END AS scoreStatus

FROM PositionHierarchy AS ph

JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId

JOIN departments AS d
    ON d.departmentId = p.departmentId

JOIN employeePositions AS ep
    ON ep.positionId = p.positionId

JOIN employees AS e
    ON e.employeeId = ep.employeeId

JOIN positionRequirements AS pr
    ON pr.positionId = p.positionId

JOIN skills AS sk
    ON sk.skillId = pr.skillId

JOIN departmentSkills AS ds
    ON ds.departmentId = d.departmentId
    AND ds.skillId = pr.skillId

LEFT JOIN currentScores AS cs
    ON cs.employeeId = e.employeeId
    AND cs.skillId = sk.skillId

LEFT JOIN scores AS s
    ON s.scoreId = cs.scoreId
    AND s.employeeId = cs.employeeId
    AND s.skillId = cs.skillId

ORDER BY
    d.departmentName,
    p.positionName,
    e.FullName,
    sk.skillName;
`; 


/**
 * Query to get the scores of the employees that we have access to, together with the required skill per department.
 * Query to gets the data without initially knowing the positions to which the user has access to.
 * 
 * Number of parameters: 1 
 * - employeeIds: Array with all the employee ids to which the user has access to.
 */
export const getSupervisedEmployeeSkillMatrixWithEmployeeIdsQuery = `
WITH RECURSIVE PositionHierarchy AS (
    -- Directly supervised positions from every position
    -- assigned to the selected supervisor employee
    SELECT
        h.supervisedPositionId
    FROM employeePositions AS supervisorEp
    JOIN hierarchy AS h
        ON h.supervisorPositionId = supervisorEp.positionId
    WHERE supervisorEp.employeeId = ?

    UNION

    -- Indirectly supervised positions
    SELECT
        h.supervisedPositionId
    FROM hierarchy AS h
    JOIN PositionHierarchy AS ph
        ON h.supervisorPositionId = ph.supervisedPositionId
)

SELECT DISTINCT
    p.positionId,
    p.positionName,

    d.departmentId,
    d.departmentName,

    e.employeeId,
    e.FullName,

    sk.skillId,
    sk.skillName,

    pr.requiredScore,
    ds.requiredPeople,

    cs.scoreId AS currentScoreId,
    s.score AS currentScore,
    s.evaluationDate,
    s.evaluatedBy,
    s.comments,

    CASE
        WHEN cs.scoreId IS NULL THEN 'Not evaluated'
        WHEN s.score >= pr.requiredScore THEN 'Meets requirement'
        ELSE 'Below requirement'
    END AS scoreStatus

FROM PositionHierarchy AS ph

JOIN positions AS p
    ON p.positionId = ph.supervisedPositionId

JOIN departments AS d
    ON d.departmentId = p.departmentId

JOIN employeePositions AS ep
    ON ep.positionId = p.positionId

JOIN employees AS e
    ON e.employeeId = ep.employeeId

JOIN positionRequirements AS pr
    ON pr.positionId = p.positionId

JOIN skills AS sk
    ON sk.skillId = pr.skillId

JOIN departmentSkills AS ds
    ON ds.departmentId = d.departmentId
    AND ds.skillId = pr.skillId

LEFT JOIN currentScores AS cs
    ON cs.employeeId = e.employeeId
    AND cs.skillId = sk.skillId

LEFT JOIN scores AS s
    ON s.scoreId = cs.scoreId
    AND s.employeeId = cs.employeeId
    AND s.skillId = cs.skillId

ORDER BY
    d.departmentName,
    p.positionName,
    e.FullName,
    sk.skillName;
`; 

