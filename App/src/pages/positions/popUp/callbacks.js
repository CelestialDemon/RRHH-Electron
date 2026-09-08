import {
    isObject,
    isNonEmptyString,
    isArqueroTable
} from "../../../functions/utilities/type_utilities.js";
import { unwrap, unwrapSync, createOperationGroupId } from "../../../functions/utils.js";
import { reRenderTable, renderInputFieldManually } from "../../../functions/callbacks/actions/render_callbacks.js";
import { bindFieldInput } from "../../../functions/binders/field_input_binders.js";
import { insertPositionQueryParams } from "../../../queries/INSERT/queryWrappers.js";
import { getNextAutoIncrementValue } from "../../../functions/utilities/database_utilities.js";
import { getMaxIntegerColumnValue } from "../../../functions/utilities/arquero_utilities.js";
import { checkRecordExistsByColumns, getRecordsThatMatchFilterPattern, getValuesThatSatisfyColumnFilter, insertRow } from "../../../functions/arquero_pipelines.js";
import { updateTableOnTablesStates } from "../../../functions/operations/application/operation_application.js";
import { makeInsertRowOpForComposedTable } from "../../../functions/operations/generation/mutable_ops.js";


const MISSING_FIELD_CLASS = "missing-field";

const FIELD_NAME_ALIASES = {
    "Position Name": "positionName",
    "Department Name": "departmentName",
    "Plant Code": "plantCode"
};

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
        input.removeAttribute("title");
        input.classList.remove(MISSING_FIELD_CLASS);
        delete input.dataset.value;
        delete input.dataset.displayValue;

        const dropdown = fieldInputElement.querySelector("div.dropdown");
        dropdown?.classList.add("hidden");
        for (const checkbox of fieldInputElement.querySelectorAll('input[type="checkbox"]')) checkbox.checked = false;
        fieldInputElement.querySelector("svg")?.classList.remove("icon--rotated");
        if (getCanonicalFieldName(fieldInputElement, input) === "departmentName") {
            dropdown?.replaceChildren();
            input.disabled = true;
            input.placeholder = "Select a plant first";
        }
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

function waitForGridInteractionToSettle() {
    return new Promise(resolve => {
        if (typeof requestAnimationFrame === "function") {
            requestAnimationFrame(() => requestAnimationFrame(resolve));
        } else {
            setTimeout(resolve, 0);
        }
    });
}

/**
 * Cancel the insert-position popup interaction.
 *
 * @param {MouseEvent} e click event from the Cancel button.
 * @param {string} popupContainerId DOM id of the popup wrapper/container to hide.
 * @param {object} [tablesStates] shared table state, accepted for callback signature parity.
 * @param {object} [cfg={}] popup render/dynamics configuration.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onClickCancelButtonInsertPositionPopUp (e, popupContainerId, tablesStates, cfg = {}) {
    // helper for the fail
    const functionName = "onClickCancelButtonInsertPositionPopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // event
    e?.stopPropagation?.();
    e?.preventDefault?.();

    // target
    const target = e?.target instanceof Element ? e.target : e?.currentTarget;
    if (!(target instanceof Element)) return fail("Event target is not a valid DOM element.");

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
 * Confirm and create a new position from the insert-position popup.
 *
 * Workflow:
 * 1. Stops the click event and validates the event target, table ids, shared
 *    table state, registry, table metadata, behaviors, and render options.
 * 2. Resolves the popup from the clicked Confirm button and reads every
 *    configured field input inside it.
 * 3. Validates required popup values: `positionName` and `departmentName` and `plantCode`. Missing
 *    required fields are marked with the missing-field class and returned in
 *    the result data.
 * 4. Reads the checked plant codes and requires the department name to exist
 *    in every selected plant, then resolves their matching department ids.
 * 5. Rejects duplicate (positionName, departmentId) pairs before making changes.
 * 6. Stages positions and their INSERT queries as one operation group, clears
 *    and hides the popup, and refreshes the positions grid from local state.
 * @param {MouseEvent} e click event from the Confirm button.
 * @param {string} positionsTableId table-state id for the loaded positions table.
 * @param {string} departmentsTableId table-state id for the loaded departments table.
 * @param {string} plantsTableId table-state id for the loaded plants table.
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
export async function onClickConfirmButtonInsertPositionPopUp (e, positionsTableId, departmentsTableId, plantsTableId, tableData, tablesStates, registry, tablesInformation, behaviors, cssClasses = {}, syncElementInstructions = [], options = {}, cfg = {}) {
    // helper function for the failer
    const functionName = "onClickConfirmButtonInsertPositionPopUp";
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    // stop propagation to avoid triggering other click events
    e?.stopPropagation?.();
    e?.preventDefault?.();

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLElement)) return fail("Event target is not a valid HTML element.");

    // validate table ids
    if (!isNonEmptyString(positionsTableId)) return fail("positionsTableId must be a non-empty string.");
    if (!isNonEmptyString(departmentsTableId)) return fail("departmentsTableId must be a non-empty string.");
    if (!isNonEmptyString(plantsTableId)) return fail("plantsTableId must be a non-empty string.");

    if (!isObject(tableData) || !isObject(tableData.bases) || !isObject(tableData.views)) return fail("tableData must contain bases and views objects.");
    if (!isObject(registry) || typeof registry.getGrid !== "function") return fail("registry must be an object with a getGrid function.");
    if (!isObject(tablesInformation)) return fail("tablesInformation must be an object.");
    if (!isObject(behaviors)) return fail("behaviors must be an object.");

    // trim for safety
    positionsTableId = positionsTableId.trim();
    departmentsTableId = departmentsTableId.trim();
    plantsTableId = plantsTableId.trim();

    // validate tablesStates
    if (!isObject(tablesStates) || !Array.isArray(tablesStates.op) || typeof tablesStates.getOpCounter !== "function") {
        return fail("tablesStates does not have the standard format (missing op or getOpCounter).");
    };

    // get the positions table state
    const positions = tablesStates[positionsTableId];
    if (!isArqueroTable(positions)) return fail(`The table state for positionsTableId "${positionsTableId}" is not a valid Arquero table.`);

    // get the departments table state
    const departments = tablesStates[departmentsTableId];
    if (!isArqueroTable(departments)) return fail(`The table state for departmentsTableId "${departmentsTableId}" is not a valid Arquero table.`);

    // get the plants table state
    const plants = tablesStates[plantsTableId];
    if (!isArqueroTable(plants)) return fail(`The table state for plantsTableId "${plantsTableId}" is not a valid Arquero table.`);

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
    const requiredFields = new Set(["departmentName", "plantCode", "positionName"]);
    
    // iterate over the field inputs to get their values
    for (const fieldInputElement of fieldInputs) {

        if (!(fieldInputElement instanceof HTMLElement)) return fail(`One of the field input elements is not a valid HTML element.`);

        const fieldInputId = fieldInputElement.id;
        if (!isNonEmptyString(fieldInputId)) return fail(`One of the field input elements is missing an id attribute.`);

        const input = fieldInputElement.querySelector(fieldInputInputSelector);
        if (!(input instanceof HTMLInputElement)) return fail(`No input element found with selector "${fieldInputInputSelector}" inside field input "${fieldInputId}".`);

        let value = input.value.trim();
        const fieldName = getCanonicalFieldName(fieldInputElement, input);
        if (fieldName === "plantCode") {
            fieldInputValues.plantCodes = Array.from(
                fieldInputElement.querySelectorAll('input[type="checkbox"]:checked'), checkbox => checkbox.value
            );
            value = fieldInputValues.plantCodes.join(", ");
        }

        const fieldIsMissing = requiredFields.has(fieldName) && value.length === 0;
        fieldInputElement.classList.toggle(MISSING_FIELD_CLASS, fieldIsMissing);
        input.classList.remove(MISSING_FIELD_CLASS);

        if (fieldIsMissing) missingFields.push(fieldName);
        fieldInputValues[fieldName] = value;
    };

    let departmentName;
    let plantCodes;
    let positionName;

    try{
        if (missingFields.length > 0) {
            return {ok: true, data: {missingFields}};
        }

        else {
            // de-structure the fieldInputValues to get the values for each field and then call the querywrapper.
            ({
                departmentName,
                plantCodes,
                positionName
            } = fieldInputValues);

            departmentName = isNonEmptyString(departmentName) ? departmentName.trim() : "";
            positionName = isNonEmptyString(positionName) ? positionName.trim() : "";

            if (departmentName.length === 0) throw new Error("Department Name cannot be empty.");
            if (!Array.isArray(plantCodes) || plantCodes.length === 0) throw new Error("Select at least one plant code.");
            if (positionName.length === 0) throw new Error("Position Name cannot be empty.");
        }
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while validating field values: ${err?.message ?? "Unknown error"}`
            }
        }
    }; 

    // Validate the shared department choice before staging any position inserts.
    let departmentIds; 
    try{
        for (const plantCode of plantCodes) {
            const matchingPlants = unwrapSync(getRecordsThatMatchFilterPattern(plants, {plantCode}));
            if (matchingPlants.length === 0) return fail(`No matching plant found for "${plantCode}".`);
        }

        const availableDepartments = unwrapSync(getValuesThatSatisfyColumnFilter(departments, "departmentName", "plantCode", plantCodes));
        if (!availableDepartments.some(name => String(name ?? "").trim() === departmentName)) {
            await unwrap(window.api.showErrorDialog(
                `The department "${departmentName}" is not available in every selected plant (${plantCodes.join(", ")}).`,
                "Please select a department shared by all checked plants.",
                `No Matching Departments`
            ));
            return {ok: true};
        }; 

        const matchingDepartments = plantCodes.flatMap(plantCode =>
            unwrapSync(getRecordsThatMatchFilterPattern(departments, {departmentName, plantCode}))
        );
        // get the department ids from the matching departments
        departmentIds = [...new Set(matchingDepartments.map(department => department.departmentId))];

    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while checking for matching departments: ${err?.message ?? "Unknown error"}`
            }
        };
    }; 

    // generate a groupId
    const groupId = createOperationGroupId(); 


    // iterate over the department ids and perform necessary operations for each department
    try{
        for (const departmentId of departmentIds) {
            const isRepeatedValue = unwrapSync(checkRecordExistsByColumns(positions, {positionName, departmentId}, ["positionName", "departmentId"]));
            if (isRepeatedValue) {
                const title = "Duplicate record";
                const message = `A position named "${positionName}" already exists in the department with ID "${departmentId}".`;
                const detail = `If you want to modify this record, do it directly in the table.`;
                await unwrap(window.api.showErrorDialog(message, detail, title));
                return {ok: true};
            };
        }

        if (!positions.columnNames().includes("positionId")) return fail('The positions table must contain a "positionId" column.');
        let nextLocalPositionId = Math.max(
            await getNextAutoIncrementValue("positions"),
            (getMaxIntegerColumnValue(positions, "positionId") ?? 0) + 1
        );
        let updatedPositions = positions;
        const operations = [];
        for (const departmentId of departmentIds) {
            // create the row 
            const newRow = {positionId: nextLocalPositionId, positionName, departmentId};
            // create the operation for inserting the new row
            const positionInsertionQueryParams = unwrapSync(insertPositionQueryParams(positionName, departmentId)); 
            


            // generate the operation
            const opId = tablesStates.getOpCounter();
            const op = makeInsertRowOpForComposedTable(groupId, opId, positionsTableId, newRow, [positionInsertionQueryParams], true);
            if (!op) throw new Error("Could not create the insert-row operation for the new position.");

            // make a new row insertion
            updatedPositions = unwrapSync(insertRow(updatedPositions, newRow));
            nextLocalPositionId++;

            operations.push(op);
        }; 
        tablesStates.op.push(...operations);
        tablesStates[positionsTableId] = updatedPositions;
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [${functionName}] while iterating over department ids: ${err?.message ?? "Unknown error"}`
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
            departmentIds.length === 1 ? "New position inserted." : "New positions inserted.",
            "",
            "Positions"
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
        unwrapSync(updateTableOnTablesStates(positionsTableId, tablesStates));
        unwrapSync(reRenderTable(tablesStates[positionsTableId], positionsTableId, tablesStates, tableData, registry, options));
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





/**
 * Rebuild the department dropdown when a plant checkbox is changed.
 * Reads all checked plant codes and uses getValuesThatSatisfyColumnFilter to
 * offer department names shared by every selected plant. No checked plants
 * means no department options. The plant menu stays open for more selections.
 * The department field is recreated with stable ids and rebound so its icon
 * and option listeners refer to the new menu. Changing plants clears the old
 * department selection.
 * @param {Event} e Change event from a plant checkbox.
 * @param {string} departmentNameDropdownId Id of the dependent dropdown.
 * @param {string} departmentsTableId Id of the loaded departments table.
 * @param {object} tableStates Shared table state.
 * @param {object} binderContext Shared field binder arguments.
 * @param {object} departmentCfg Render and event configuration for the department field.
 * @returns {{ok: true} | {ok: false, error: {message: string}}}
 */
export function onPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu(e, departmentNameDropdownId, departmentsTableId, tableStates, binderContext = {}, departmentCfg = {}) {
    const functionName = `onPlantCodeDropdownChangeReRenderDepartmentNameDropdownMenu`;
    const fail = (msg) => ({ok: false, error: {message: `Error in [${functionName}]: ${msg ?? "Unknown error"}`}});

    e?.stopPropagation?.();

    const target = e?.target instanceof HTMLElement ? e.target : e?.currentTarget;
    if (!(target instanceof HTMLInputElement) || target.type !== "checkbox") return fail("No plant checkbox event target found.");
    if (!isNonEmptyString(departmentNameDropdownId)) return fail("departmentNameDropdownId must be a non-empty string.");
    if (!isNonEmptyString(departmentsTableId)) return fail("departmentsTableId must be a non-empty string.");
    if (!isObject(tableStates) || !isObject(binderContext) || !isObject(departmentCfg)) return fail("Invalid state or field configuration.");

    const plantField = target.closest("div.field-input");
    const plantInput = plantField?.querySelector('input:not([type="checkbox"])');
    if (!(plantInput instanceof HTMLInputElement)) return fail("No plant input found.");
    const plantCodes = Array.from(plantField.querySelectorAll('input[type="checkbox"]:checked'), checkbox => checkbox.value);
    plantInput.value = plantCodes.join(", ");
    plantInput.title = plantInput.value;
    plantInput.dataset.value = JSON.stringify(plantCodes);
    plantInput.dataset.displayValue = plantInput.value;
    if (plantCodes.length > 0) plantField.classList.remove(MISSING_FIELD_CLASS);

    const departmentNameDropdown = document.getElementById(departmentNameDropdownId.trim());
    const departmentField = departmentNameDropdown?.closest("div.field-input");
    const departmentInput = departmentField?.querySelector("input");
    if (!(departmentField instanceof HTMLElement) || !(departmentInput instanceof HTMLInputElement)) return fail("No department field found.");

    const departmentsTable = tableStates[departmentsTableId.trim()];
    if (!isArqueroTable(departmentsTable)) return fail("The departments table is not a valid Arquero table.");
    if (!["plantCode", "departmentName"].every(column => departmentsTable.columnNames().includes(column))) return fail("The departments table must contain plantCode and departmentName.");

    try {
        // The pipeline requires a nonempty selection. Clearing the last
        // checkbox must empty the department menu instead of matching all rows.
        const availableNames = plantCodes.length === 0 ? [] : unwrapSync(
            getValuesThatSatisfyColumnFilter(departmentsTable, "departmentName", "plantCode", plantCodes)
        );
        const departmentNames = [...new Set(availableNames
            .filter(isNonEmptyString)
            .map(name => name.trim()))];
        const nextCfg = {
            ...departmentCfg,
            events: departmentNames.length > 0 ? departmentCfg.events : {},
            render: {
                ...departmentCfg.render,
                fieldInput: {...departmentCfg.render?.fieldInput, id: departmentField.id},
                fieldInputInput: {...departmentCfg.render?.fieldInputInput, id: departmentInput.id},
                fieldInputDropdown: {...departmentCfg.render?.fieldInputDropdown, id: departmentNameDropdown.id, enabled: true}
            }
        };
        const nextField = unwrapSync(renderInputFieldManually("Department Name", departmentNames, nextCfg));
        nextField.dataset.sourceFieldName = "departmentName";
        nextField.dataset.fieldName = "departmentName";
        const nextInput = nextField.querySelector("input");
        nextInput.dataset.sourceFieldName = "departmentName";
        nextInput.dataset.fieldName = "departmentName";
        nextInput.required = true;
        nextInput.readOnly = true;
        nextInput.disabled = departmentNames.length === 0;
        nextInput.placeholder = plantCodes.length === 0 ? "Select a plant first"
            : departmentNames.length === 0 ? "No departments available" : "Select a department";

        departmentField.replaceWith(nextField);
        const {tablesInformation, tableData, behaviors, registry, cssClasses, options} = binderContext;
        unwrapSync(bindFieldInput(tableStates, tablesInformation, tableData, behaviors, registry, cssClasses, options, nextCfg));
    } catch (err) {
        return fail(err?.message ?? "Could not render or bind the department dropdown.");
    }


    return {ok: true};
};
