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