import {
    isObject,
    isNonEmptyString,
    isArqueroTable,
    isNumeric
} from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync } from "../../../functions/utils.js";
import { reRenderTable } from "../../../functions/callbacks/actions/render_callbacks.js";
import { insertSkillQueryParams} from "../../../queries/INSERT/queryWrappers.js";
import { getAutoIncrementValueForTableQueryParams } from "../../../queries/SELECT/queryWrappers.js";
import { checkRecordExistsByColumns, getRecordsThatMatchFilterPattern, insertRow } from "../../../functions/arquero_pipelines.js"; 
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeInsertRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";


const MISSING_FIELD_CLASS = "missing-field";

const FIELD_NAME_ALIASES = {
    "Skill Name": "skillName",
    "skillName": "skillName",
    "Skill Group": "skillGroup",
    "skillGroup": "skillGroup"
};

function createOperationGroupId() {
    const randomUuid = globalThis.crypto?.randomUUID?.();
    const groupId = isNonEmptyString(randomUuid) ? randomUuid : `${Date.now()}-${Math.random()}`;
    return isNonEmptyString(groupId) ? groupId.trim() : "";
}

function getCanonicalFieldName(fieldInputElement, input) {
    const rawFieldName = fieldInputElement.dataset.sourceFieldName
        || input.dataset.sourceFieldName
        || input.dataset.fieldName
        || fieldInputElement.dataset.fieldName
        || input.name
        || input.id
        || fieldInputElement.querySelector(".field-input__label, label")?.textContent
        || "";

    const trimmedFieldName = isNonEmptyString(rawFieldName) ? rawFieldName.trim() : "";
    return FIELD_NAME_ALIASES[trimmedFieldName] ?? trimmedFieldName;
}

function clearPopupInputs(popup, fieldInputSelector, inputSelector) {
    for (const fieldInputElement of popup.querySelectorAll(fieldInputSelector)) {
        if (fieldInputElement instanceof HTMLElement) fieldInputElement.classList.remove(MISSING_FIELD_CLASS);

        const input = fieldInputElement.querySelector(inputSelector);
        if (!(input instanceof HTMLInputElement)) continue;
        input.value = "";
        input.classList.remove(MISSING_FIELD_CLASS);
        delete input.dataset.value;
        delete input.dataset.displayValue;
    }
}

function normalizeClassList(value, fallback = ["hidden"]) {
    if (Array.isArray(value)) {
        const normalized = value
            .filter(isNonEmptyString)
            .map((className) => className.trim());
        return normalized.length > 0 ? normalized : fallback;
    }

    if (isNonEmptyString(value)) return [value.trim()];
    return fallback;
}

function getPopupHiddenClasses(cfg) {
    const dynamics = isObject(cfg?.dynamics) ? cfg.dynamics : {};
    const popupDynamics = isObject(dynamics.popup) ? dynamics.popup : {};
    const formularyDynamics = isObject(dynamics.formulary) ? dynamics.formulary : {};

    const classCandidate = popupDynamics.click?.toggleClasses
        ?? popupDynamics.toggleClasses
        ?? formularyDynamics.click?.toggleClasses
        ?? formularyDynamics.toggleClasses
        ?? dynamics.hiddenClass;

    return normalizeClassList(classCandidate, ["hidden"]);
}

function isNumericLike(value) {
    return isNumeric(value) || (isNonEmptyString(value) && Number.isFinite(Number(value)));
}

function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}

async function getNextAutoIncrementValue(tableName) {
    const queryParams = unwrapSync(getAutoIncrementValueForTableQueryParams(tableName));
    const dbResult = await unwrap(window.api.dbExecute(queryParams, true));
    const rows = Array.isArray(dbResult) ? dbResult : dbResult?.rows;

    if (!Array.isArray(rows) || rows.length !== 1 || !isObject(rows[0])) {
        throw new Error(`Could not read the next AUTO_INCREMENT value for "${tableName}".`);
    }

    const row = rows[0];
    const rawValue = row.AUTO_INCREMENT ?? row.auto_increment ?? Object.values(row)[0];
    if (!isNumericLike(rawValue)) {
        throw new Error(`The next AUTO_INCREMENT value for "${tableName}" is not numeric.`);
    }

    const nextValue = isNumeric(rawValue) ? rawValue : Number(rawValue);
    if (!Number.isInteger(nextValue) || nextValue <= 0) {
        throw new Error(`The next AUTO_INCREMENT value for "${tableName}" must be a positive integer.`);
    }

    return nextValue;
}

function getMaxNumericColumnValue(aqTable, columnName) {
    if (!isArqueroTable(aqTable)) return null;
    if (!isNonEmptyString(columnName)) return null;

    columnName = columnName.trim();
    if (!aqTable.columnNames().includes(columnName)) return null;

    let maxValue = null;
    for (const row of aqTable.objects()) {
        const value = row?.[columnName];
        if (!isNumericLike(value)) continue;

        const numericValue = isNumeric(value) ? value : Number(value);
        if (!Number.isInteger(numericValue)) continue;
        if (maxValue == null || numericValue > maxValue) maxValue = numericValue;
    }

    return maxValue;
}

async function getNextLocalSkillId(skills) {
    const nextDatabaseSkillId = await getNextAutoIncrementValue("skills");
    const maxLoadedSkillId = getMaxNumericColumnValue(skills, "skillId");
    const nextLoadedSkillId = maxLoadedSkillId == null ? 1 : maxLoadedSkillId + 1;

    return Math.max(nextDatabaseSkillId, nextLoadedSkillId);
}

/**
 * Cancel the insert-skill popup interaction.
 *
 * @param {MouseEvent} e click event from the Cancel button.
 * @param {string} popupContainerId DOM id of the popup wrapper/container to hide.
 * @param {object} [tablesStates] shared table state, accepted for callback signature parity.
 * @param {object} [cfg={}] popup render/dynamics configuration.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onClickCancelButtonInsertSkillPopUp (e, popupContainerId, tablesStates, cfg = {}) {
    // helper for the fail
    const functionName = "onClickCancelButtonInsertSkillPopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // target
    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // validate tablesStates when the caller provides it.
    if (tablesStates != null && (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function")) {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    }
    if (!isNonEmptyString(popupContainerId)) return fail("popupContainerId must be a non-empty string.");
    popupContainerId = popupContainerId.trim();

    // get the container
    const popupContainer = document.getElementById(popupContainerId);
    if (!(popupContainer instanceof HTMLElement)) return fail(`No HTML element found with id "${popupContainerId}".`);

    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};

    // get the popup element
    const dynamicsCfg = isObject(cfg.render) ? cfg.render : {};

    // get the selector for the renderCfg
    const popupSelector = isNonEmptyString(dynamicsCfg.popupSelector) ? dynamicsCfg.popupSelector.trim() : '.popup';
    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    // get the fieldInputInput selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);

    // close the popup adding the hidden class to the popup element
    for (const hiddenClass of getPopupHiddenClasses(cfg)) {
        popupContainer.classList.add(hiddenClass);
    }

    return {ok: true};

};

/**
 * Confirm and create a new skill from the insert-skill popup.
 *
 * Workflow:
 * 1. Stops the click event and validates the event target, table ids, shared
 *    table state, registry, table metadata, behaviors, and render options.
 * 2. Resolves the popup from the clicked Confirm button and reads every
 *    configured field input inside it.
 * 3. Validates required popup values: `skillName` and `skillGroup`. Missing
 *    required fields are marked with the missing-field class and returned in
 *    the result data.
 * 4. Checks the loaded `skills` table for an existing `skillName` +
 *    `skillGroup` pair. If found, it shows a duplicate-record dialog and exits
 *    without mutating state.
 * 5. Looks up the selected `skillGroup` in the loaded `skillGroups` table to
 *    resolve the `skillGroupId` needed by the database insert query.
 * 6. Resolves the next local `skillId` from the database AUTO_INCREMENT and
 *    already-loaded pending rows, builds the insert query params, creates a
 *    composed-table insert operation, inserts the row into the local Arquero
 *    table, and stores both the operation and updated table in `tablesStates`.
 * 7. Clears popup inputs, hides the popup container, shows a success dialog, and
 *    refreshes the `skills` table so active filters and grid rendering stay in
 *    sync with the new row.
 * 
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} skillsTableId table-state id for the loaded skills table.
 * @param {string} skillGroupsTableId table-state id for the loaded skillGroups table.
 * @param {object} tableData current base/view table registry data.
 * @param {object} tablesStates shared table state containing `op`, `getOpCounter`, and source tables.
 * @param {object} registry grid registry.
 * @param {object} tablesInformation shared table metadata.
 * @param {object} behaviors behavior configuration.
 * @param {object} [cssClasses={}] optional CSS class configuration.
 * @param {Array} [syncElementInstructions=[]] optional sync element instructions.
 * @param {object} [options={}] optional render/refresh options.
 * @param {object} [cfg={}] popup render/dynamics configuration.
 * @returns {Promise<{ok: true, data?: object} | {ok: false, error: {message: string}}>}
 */
export async function onClickConfirmButtonInsertSkillPopUp (e, skillsTableId, skillGroupsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    // helper function for the failer
    const functionName = "onClickConfirmButtonInsertSkillPopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // stop propagation to avoid triggering other click events
    e?.stopPropagation?.();
    e?.preventDefault?.();

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // validate table ids
    if (!isNonEmptyString(skillsTableId)) return fail("skillsTableId must be a non-empty string.");
    if (!isNonEmptyString(skillGroupsTableId)) return fail("skillGroupsTableId must be a non-empty string.");

    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // trim for safety
    skillsTableId = skillsTableId.trim();
    skillGroupsTableId = skillGroupsTableId.trim();

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    };

    // get the skills table state
    const skills = tablesStates[skillsTableId];
    if (!isArqueroTable(skills)) return fail(`The table state for skillsTableId "${skillsTableId}" is not a valid Arquero table.`);

    // get the skillGroups table state
    const skillGroups = tablesStates[skillGroupsTableId];
    if (!isArqueroTable(skillGroups)) return fail(`The table state for skillGroupsTableId "${skillGroupsTableId}" is not a valid Arquero table.`);

    // guard the cfg
    cfg = isObject(cfg) ? cfg : {};
    cssClasses = isObject(cssClasses) ? cssClasses : {};
    syncElementInstructions = Array.isArray(syncElementInstructions) ? syncElementInstructions : [];
    options = isObject(options) ? options : {};

    // get the popup element
    const dynamicsCfg = isObject(cfg.render) ? cfg.render : {};

    // get the selector for the renderCfg
    const popupSelector = isNonEmptyString(dynamicsCfg.popupSelector) ? dynamicsCfg.popupSelector.trim() : '.popup';
    const popup = target.closest(popupSelector);
    if (!(popup instanceof HTMLElement)) return fail(`No popup element found with selector "${popupSelector}".`);

    // get the fieldInput element selector
    const fieldInputSelector = isNonEmptyString(dynamicsCfg.fieldInput?.selector) ? dynamicsCfg.fieldInput.selector.trim() : 'div.field-input';
    const fieldInputs = Array.from(popup.querySelectorAll(fieldInputSelector));
    if (fieldInputs.length === 0) return fail(`No field input elements found with selector "${fieldInputSelector}" inside the popup.`);

    // get the fieldInput's input element selector
    const fieldInputInputSelector = isNonEmptyString(dynamicsCfg.fieldInputInput?.selector) ? dynamicsCfg.fieldInputInput.selector.trim() : 'input';

    // get the fieldInput element inside the popup
    const fieldInputValues = {};
    const missingFields = [];
    const requiredFields = new Set(["skillName", "skillGroup"]);
    
    // iterate over the field inputs to get their values
    for (const fieldInputElement of fieldInputs) {

        if (!(fieldInputElement instanceof HTMLElement)) return fail(`One of the field input elements is not a valid HTML element.`);

        const fieldInputId = fieldInputElement.id;
        if (!isNonEmptyString(fieldInputId)) return fail(`One of the field input elements is missing an id attribute.`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside field input "${fieldInputId}".`);

        let value = input.value.trim();
        const fieldName = getCanonicalFieldName(fieldInputElement, input);

        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;
        fieldInputElement.classList.toggle(MISSING_FIELD_CLASS, fieldIsMissing);
        input.classList.remove(MISSING_FIELD_CLASS);

        if (fieldIsMissing) missingFields.push(fieldName);
        if (fieldName === "Notes" && value.length === 0) value = " ";
        fieldInputValues[fieldName] = value;
    };

    let skillName;
    let skillGroup;

    try{
        if (missingFields.length > 0) {
            return {ok: true, data: {missingFields}};
        }

        else {
            // de-structure the fieldInputValues to get the values for each field and then call the querywrapper.
            ({
                skillName,
                skillGroup
            } = fieldInputValues);

            skillName = isNonEmptyString(skillName) ? skillName.trim() : "";
            skillGroup = isNonEmptyString(skillGroup) ? skillGroup.trim() : "";

            if (skillName.length === 0) throw new Error("Skill Name cannot be empty.");
            if (skillGroup.length === 0) throw new Error("Skill Group cannot be empty.");
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        }
    }; 

    // get the skillGroupId and generate the new query parameters for the insertion
    let skillGroupId;
    try{
        // check if the value is a repeated one
        let isRepeatedValue = unwrapSync(checkRecordExistsByColumns(skills, {skillName, skillGroup}, ["skillName", "skillGroup"]));
        if (isRepeatedValue) {
            const title = "Duplicate record";
            const message = `A skill named "${skillName}" already exists in the "${skillGroup}" group.`;
            const detail = `If you want to modify this record, do it directly in the table.`;
            await unwrap(window.api.showErrorDialog(message, detail, title));

            return {ok: true};
        };

        // get the skillGroupId related to that skillGroup
        const filterInstructions = {'skillGroup': skillGroup};
        let matchingRecords = unwrapSync(getRecordsThatMatchFilterPattern(skillGroups, filterInstructions));
        if (matchingRecords.length === 0) throw new Error(`No matching skillGroup found for "${skillGroup}".`);
        if (matchingRecords.length > 1) throw new Error(`More than one skillGroupId found for "${skillGroup}".`);

        skillGroupId = matchingRecords[0]?.skillGroupId ?? null;
        if (!isNumericLike(skillGroupId)) throw new Error(`Invalid skillGroupId for skillGroup "${skillGroup}".`);
        // map to a real numeric value.
        skillGroupId = isNumeric(skillGroupId)? skillGroupId : Number(skillGroupId);

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        };
    };

    // make the insertion in the table, log the operation with the query parameters for the query commit and then refresh the table to show the new record.
    try{
        // generate the groupId
        const groupId = createOperationGroupId();
        
        if (!skills.columnNames().includes("skillId")) throw new Error(`The skills table must contain a "skillId" column.`);
        const skillId = await getNextLocalSkillId(skills);
        
        // make the new row insertion
        const newRow = {skillId, skillName, skillGroup};
        
        // generate the insertion queryParams for the operation
        const skillInsertionQueryParams = unwrapSync(insertSkillQueryParams(skillName, skillGroupId)); 

        // generate the operation
        const opId = tablesStates.getOpCounter();
        const op = makeInsertRowOpForComposedTable(groupId, opId, skillsTableId, newRow, [skillInsertionQueryParams], true);
        if (!op) throw new Error("Could not create the insert-row operation for the new skill.");

        // make a new row insertion
        const skillsTable = unwrapSync(insertRow(skills, newRow));
        
        // push the operation to the tablesStates 
        tablesStates.op.push(op);
        // update the tablesStates for this table
        tablesStates[skillsTableId] = skillsTable;

    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while inserting new skill: ${err?.message ?? "Unknown error"}`
            }
        };
    };

    // clear the inputs.
    try{
        clearPopupInputs(popup, fieldInputSelector, fieldInputInputSelector);
        const popupContainer = popup.parentElement instanceof HTMLElement ? popup.parentElement : popup;
        for (const hiddenClass of getPopupHiddenClasses(cfg)) {
            popupContainer.classList.add(hiddenClass);
        }
        await unwrap(window.api.showSuccessDialog(
            "New skill inserted.",
            "",
            "Skills"
        ));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}] while showing success dialog: ${err?.message ?? "Unknown error"}`
            }
        };
    };


    // Re-render from local state. refreshTable() replays the original load op,
    // which destroys/recreates Tabulator and can leave stale cell targets behind.
    try{
        await waitForGridInteractionToSettle();
        unwrapSync(updateTableOnTablesStates(skillsTableId, tablesStates));
        unwrapSync(reRenderTable(tablesStates[skillsTableId], skillsTableId, tablesStates, tableData, registry, options));
    }catch(err){
        return {
            ok: false,
            error: {
                message: `Error caught in [${functionName}]: ${err?.message ?? "Unknown error re-rendering the table after insertion."}`
            }
        }
    }

    return {ok: true};

};
