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
-- TABLE: departmentCategories
-- Stores department category names
-- Example: Production, Quality, Maintenance, HR
-- =========================================================
CREATE TABLE departmentCategories (
    categoryName VARCHAR(20) PRIMARY KEY
);


-- =========================================================
-- TABLE: departments
-- Stores department information
-- Each department belongs to one plant and one category
-- =========================================================
CREATE TABLE departments (
    departmentId INT AUTO_INCREMENT PRIMARY KEY,
    departmentName VARCHAR(50) NOT NULL,
    categoryName VARCHAR(20) NOT NULL,
    plantCode VARCHAR(15) NOT NULL,

    CONSTRAINT uq_departments_name_plant
        UNIQUE (departmentName, plantCode),

    CONSTRAINT fk_departments_categories
        FOREIGN KEY (categoryName)
        REFERENCES departmentCategories(categoryName)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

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
    employeeName VARCHAR(20) NOT NULL,
    employeeSurname VARCHAR(50) NOT NULL,
    employeeFullName VARCHAR(70) NOT NULL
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
    specifications VARCHAR(50),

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
    skillGroup VARCHAR(100) NOT NULL,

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
    skillName VARCHAR(100) NOT NULL,
    skillGroupId INT NOT NULL,

    CONSTRAINT uq_skills_name_group
        UNIQUE (skillName, skillGroupId),

    CONSTRAINT fk_skills_skillGroups
        FOREIGN KEY (skillGroupId)
        REFERENCES skillGroups(skillGroupId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
);


-- =========================================================
-- TABLE: departmentSkills
-- Stores which skills are required by department
-- This is a many-to-many relationship between departments and skills
-- requiredScore defines the expected score for that skill in that department
-- Required score allowed values: 0, 1, 2, 3, 4
-- =========================================================
CREATE TABLE departmentSkills (
    departmentId INT NOT NULL,
    skillId INT NOT NULL,
    requiredScore INT DEFAULT 0,

    PRIMARY KEY (departmentId, skillId),

    CONSTRAINT fk_departmentSkills_departments
        FOREIGN KEY (departmentId)
        REFERENCES departments(departmentId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_departmentSkills_skills
        FOREIGN KEY (skillId)
        REFERENCES skills(skillId)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,

    CONSTRAINT chk_required_score
        CHECK (requiredScore IN (0, 1, 2, 3, 4))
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
-- TABLE: employeeAccess
-- Stores employee access configuration
-- Defines which departments each employee can access
-- =========================================================
CREATE TABLE employeeAccess (
    employeeId VARCHAR(7) NOT NULL,
    departmentId INT NOT NULL,

    PRIMARY KEY (employeeId, departmentId),

    CONSTRAINT fk_employeeAccess_employees
        FOREIGN KEY (employeeId)
        REFERENCES employees(employeeId)
        ON UPDATE CASCADE
        ON DELETE CASCADE,

    CONSTRAINT fk_employeeAccess_departments
        FOREIGN KEY (departmentId)
        REFERENCES departments(departmentId)
        ON UPDATE CASCADE
        ON DELETE CASCADE
);


-- =========================================================
-- INDEXES
-- Improve filtering and query performance
-- =========================================================

CREATE INDEX idx_departments_category
    ON departments(categoryName);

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

CREATE INDEX idx_employeeAccess_department
    ON employeeAccess(departmentId);