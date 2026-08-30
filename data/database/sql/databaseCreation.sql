-- =========================================================
-- TABLE: plants
-- Stores plant information
-- A plant is uniquely identified by plantCode
-- The combination (plantName, country, city) is also unique
-- =========================================================
CREATE TABLE plants (
    plantCode VARCHAR(15) PRIMARY KEY,
    plantName VARCHAR(50) NOT NULL,
    country VARCHAR(50) NOT NULL,
    city VARCHAR(50) NOT NULL,

    CONSTRAINT uq_plants_location
        UNIQUE (plantName, country, city)
);


-- =========================================================
-- TABLE: employeeCategories
-- Stores employee category names
-- Example: Production, Quality, Maintenance, HR
-- =========================================================
CREATE TABLE employeeCategories (
    categoryId INT PRIMARY KEY AUTO_INCREMENT, 
    category VARCHAR(20) UNIQUE NOT NULL
);


-- =========================================================
-- TABLE: departments
-- Stores department information
-- Each department belongs to one plant
-- =========================================================
CREATE TABLE departments (
    departmentId INT AUTO_INCREMENT PRIMARY KEY,
    departmentName VARCHAR(50) NOT NULL,
    plantCode VARCHAR(15) NOT NULL,

    CONSTRAINT uq_departments_name_plant
        UNIQUE (departmentName, plantCode),

    CONSTRAINT fk_departments_plants
        FOREIGN KEY (plantCode)
        REFERENCES plants(plantCode)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- =========================================================
-- TABLE: employees
-- Stores employee information
-- Each employee is uniquely identified by employeeId
-- =========================================================
CREATE TABLE employees (
    employeeId VARCHAR(7) PRIMARY KEY,
    `Name` VARCHAR(20) NOT NULL,
    Surname VARCHAR(50) NOT NULL,
    FullName VARCHAR(70) NOT NULL, 
    categoryId INT NOT NULL,
    username VARCHAR(50),
    
    CONSTRAINT fk_employee_categories
        FOREIGN KEY (categoryId)
        REFERENCES employeeCategories(categoryId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- =========================================================
-- TABLE: positions
-- Stores job positions
-- Each position belongs to one department
-- =========================================================
CREATE TABLE positions (
    positionId INT AUTO_INCREMENT PRIMARY KEY,
    positionName VARCHAR(100) NOT NULL,
    departmentId INT NOT NULL,

    CONSTRAINT uq_positions_name_department
        UNIQUE (positionName, departmentId),

    CONSTRAINT fk_positions_departments
        FOREIGN KEY (departmentId)
        REFERENCES departments(departmentId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- =========================================================
-- TABLE: employeePositions
-- Stores which positions are assigned to each employee
-- This allows employees to have one or more positions
-- Specifications can describe extra details about the assigned position
-- =========================================================
CREATE TABLE employeePositions (
    employeeId VARCHAR(7) NOT NULL,
    positionId INT NOT NULL,
    specifications VARCHAR(100),

    PRIMARY KEY (employeeId, positionId),

    CONSTRAINT fk_employeePositions_employees
        FOREIGN KEY (employeeId)
        REFERENCES employees(employeeId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_employeePositions_positions
        FOREIGN KEY (positionId)
        REFERENCES positions(positionId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- =========================================================
-- TABLE: skillGroups
-- Stores skill groups
-- Example: Safety, Technical, Quality, Leadership
-- =========================================================
CREATE TABLE skillGroups (
    skillGroupId INT AUTO_INCREMENT PRIMARY KEY,
    skillGroup VARCHAR(150) NOT NULL,

    CONSTRAINT uq_skillGroups_name
        UNIQUE (skillGroup)
);


-- =========================================================
-- TABLE: skills
-- Stores individual skills
-- Each skill belongs to one skill group
-- =========================================================
CREATE TABLE skills (
    skillId INT AUTO_INCREMENT PRIMARY KEY,
    skillName VARCHAR(200) NOT NULL,
    skillGroupId INT NOT NULL,

    CONSTRAINT uq_skills_name_group
        UNIQUE (skillName, skillGroupId),

    CONSTRAINT fk_skills_skillGroups
        FOREIGN KEY (skillGroupId)
        REFERENCES skillGroups(skillGroupId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- ==========================================================================
-- TABLE: departmentSkills
-- Stores the number of people that the department that should satisfy the skill level required 
-- by their corresponding position.
-- This is a many-to-many relationship between departments and skills
-- requiredScore defines the expected score for that skill in that department
-- ==========================================================================
CREATE TABLE departmentSkills (
    departmentId INT NOT NULL,
    skillId INT NOT NULL,
    requiredPeople INT NOT NULL DEFAULT 0,

    PRIMARY KEY (departmentId, skillId),

    CONSTRAINT chk_required_people
        CHECK (requiredPeople >= 0),

    CONSTRAINT fk_departmentSkills_departments
        FOREIGN KEY (departmentId)
        REFERENCES departments(departmentId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_departmentSkills_skills
        FOREIGN KEY (skillId)
        REFERENCES skills(skillId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);

-- =========================================================
-- TABLE: positionRequirements
-- Stores which skills are required by each position.
-- This is a many-to-many relationship between positions and skills.
-- requiredScore defines the expected score for that skill in that position.
-- Allowed requiredScore values: 0, 1, 2, 3, 4.
-- =========================================================
CREATE TABLE positionRequirements (
    positionId INT NOT NULL,
    skillId INT NOT NULL,
    requiredScore INT NOT NULL,

    PRIMARY KEY (positionId, skillId),

    CONSTRAINT fk_positionRequirements_positions
        FOREIGN KEY (positionId)
        REFERENCES positions(positionId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_positionRequirements_skills
        FOREIGN KEY (skillId)
        REFERENCES skills(skillId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_required_score
        CHECK (requiredScore BETWEEN 0 AND 4)
);


-- =========================================================
-- TABLE: scores
-- History table
-- Stores each employee's skill evaluation history
-- Each new evaluation creates a new row
-- Score allowed values: 0, 1, 2, 3, 4
-- evaluatedBy stores the employee or supervisor who approved the score
-- =========================================================
CREATE TABLE scores (
    scoreId INT AUTO_INCREMENT PRIMARY KEY,
    employeeId VARCHAR(7) NOT NULL,
    skillId INT NOT NULL,
    score TINYINT NOT NULL,
    evaluationDate DATETIME DEFAULT CURRENT_TIMESTAMP,
    evaluatedBy VARCHAR(7),
    comments VARCHAR(500),

    CONSTRAINT chk_score_value
        CHECK (score IN (0, 1, 2, 3, 4)),

    CONSTRAINT fk_scores_employees
        FOREIGN KEY (employeeId)
        REFERENCES employees(employeeId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_scores_skills
        FOREIGN KEY (skillId)
        REFERENCES skills(skillId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT fk_scores_evaluators
        FOREIGN KEY (evaluatedBy)
        REFERENCES employees(employeeId)
        ON UPDATE CASCADE
        ON DELETE SET NULL
);


-- =========================================================
-- TABLE: hierarchy
-- Stores reporting relationships between positions
-- One supervisor position can supervise multiple positions
-- A position cannot supervise itself
-- =========================================================
CREATE TABLE hierarchy (
    supervisorPositionId INT NOT NULL,
    supervisedPositionId INT NOT NULL,

    PRIMARY KEY (
        supervisorPositionId,
        supervisedPositionId
    ),

--     CONSTRAINT chk_hierarchy_not_self
--         CHECK (supervisorPositionId <> supervisedPositionId),

    CONSTRAINT fk_hierarchy_supervisor_position
        FOREIGN KEY (supervisorPositionId)
        REFERENCES positions(positionId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_hierarchy_supervised_position
        FOREIGN KEY (supervisedPositionId)
        REFERENCES positions(positionId)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);


-- =========================================================
-- TABLE: currentScores
-- Stores the updated scores with a pointer to its corresponding 
-- register in the scores table.
-- One supervisor position can supervise multiple positions
-- A position cannot supervise itself
-- =========================================================
CREATE TABLE currentScores (
    employeeId VARCHAR(7) NOT NULL,
    skillId INT NOT NULL,
    scoreId INT NOT NULL,

    PRIMARY KEY (employeeId, skillId),
    UNIQUE (scoreId),

    FOREIGN KEY (employeeId)
        REFERENCES employees(employeeId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    FOREIGN KEY (skillId)
        REFERENCES skills(skillId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    FOREIGN KEY (scoreId)
        REFERENCES scores(scoreId)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);


-- =========================================================
-- INDEXES
-- Improve filtering and query performance
-- =========================================================

CREATE INDEX idx_departments_plant
    ON departments(plantCode);

CREATE INDEX idx_positions_department
    ON positions(departmentId);

CREATE INDEX idx_employeePositions_position
    ON employeePositions(positionId);

CREATE INDEX idx_skills_group
    ON skills(skillGroupId);

CREATE INDEX idx_departmentSkills_skill
    ON departmentSkills(skillId);

CREATE INDEX idx_scores_employee_skill_date
    ON scores(employeeId, skillId, evaluationDate);

CREATE INDEX idx_scores_skill
    ON scores(skillId);

CREATE INDEX idx_scores_evaluator
    ON scores(evaluatedBy);

CREATE INDEX idx_hierarchy_supervisorPosition
    ON hierarchy(supervisorPositionId);
    
CREATE INDEX idx_hierarchy_supervisedPosition
    ON hierarchy(supervisedPositionId);
    
CREATE INDEX idx_currentScores_skills_employee
    ON currentScores(employeeId, skillId)
    