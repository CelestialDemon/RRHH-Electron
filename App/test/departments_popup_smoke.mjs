// Run with the existing headless popup runner, passing departments_popup_smoke.html.
// Database reads and dialogs are mocked; no database writes occur.
const resultElement = document.getElementById("result");
const errors = [];
const dialogs = [];
const checks = [];
let idReads = 0;
let failIdRead = false;
window.addEventListener("error", event => errors.push(event.message));
window.addEventListener("unhandledrejection", event => errors.push(String(event.reason)));
window.api = {
    dbExecute: async (query, readOnly) => {
        if (!readOnly || !query.sql.includes("AUTO_INCREMENT")) throw new Error("Unexpected database request");
        idReads++;
        return failIdRead ? {ok: false, error: {message: "ID lookup unavailable"}} : {ok: true, data: [{AUTO_INCREMENT: 2}]};
    },
    showErrorDialog: async (...args) => { dialogs.push({type: "error", args}); return {ok: true}; },
    showSuccessDialog: async (...args) => { dialogs.push({type: "success", args}); return {ok: true}; }
};
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const tick = () => new Promise(resolve => setTimeout(resolve, 30));
const field = name => document.querySelector(`.field-input[data-source-field-name="${name}"]`);
const input = name => field(name).querySelector("input.field-input__input");
const menu = () => field("plantCode").querySelector("div.dropdown");
const checked = () => Array.from(menu().querySelectorAll(":checked"), checkbox => checkbox.value);
const overlay = document.getElementById("insertDepartmentsPopUpContainer");
async function selectPlants(...plantCodes) {
    menu().classList.remove("hidden");
    for (const checkbox of menu().querySelectorAll('input[type="checkbox"]')) {
        if (checkbox.checked !== plantCodes.includes(checkbox.value)) checkbox.click();
    }
    await tick();
    assert(JSON.stringify(checked()) === JSON.stringify(plantCodes), "Wrong checked plant codes");
    assert(input("plantCode").value === plantCodes.join(", "), "Plant summary does not match checked values");
    assert(!menu().classList.contains("hidden"), "Plant menu closed during multiselection");
}
async function confirm() {
    const button = document.getElementById("insertDepartmentsConfirmPopupButton");
    button.click();
    for (let attempt = 0; attempt < 100 && button.disabled; attempt++) await tick();
    assert(!button.disabled, "Confirmation did not finish");
}

try {
    const {renderInsertDepartmentsPopup} = await import("../src/functions/callbacks/actions/render_popup_callbacks.js");
    const {createTablesStates} = await import("../src/functions/tables_states.js");
    const {updateTableOnTablesStates} = await import("../src/functions/operations/application/operation_application.js");
    const {unwrapSync} = await import("../src/functions/utils.js");
    const state = createTablesStates({tableIds: ["departments", "plants"]});
    state.departments = state.Initdepartments = window.aq.from([
        {departmentId: 9, departmentName: "Existing", plantCode: "B", _id: 0, _search: "existing"}
    ]);
    state.plants = state.Initplants = window.aq.from([
        {plantCode: "A"}, {plantCode: "B"}, {plantCode: "C, North"}, {plantCode: "D"}
    ]);
    const plantsSnapshot = JSON.stringify(state.plants.objects());
    const tableData = {bases: {departments: {render: false}}, views: {}};
    const info = {tables: {}};
    const registry = {getGrid: () => ({ok: true, data: null})};
    const cfg = {
        render: {
            fieldInput: {classes: ["field-input"]},
            fieldInputControl: {classes: ["field-input__control"]},
            fieldInputInput: {classes: ["field-input__input"]},
            fieldInputLabel: {classes: ["field-input__label"]},
            fieldInputIcon: {classes: ["icon", "icon--triangle-right"]},
            fieldInputDropdown: {classes: ["dropdown", "dropdown--selector", "dropdown--field", "dropdown--field--toolbar", "hidden"]}
        },
        dynamics: {bindInputWritingEnabled: false}
    };
    unwrapSync(renderInsertDepartmentsPopup(overlay.id, "plants", state, info, tableData, {}, registry, [], {}, {}, cfg));
    overlay.classList.remove("hidden");
    assert(input("departmentName").value === "" && input("plantCode").value === "" && checked().length === 0, "Popup must start blank and unchecked");
    assert(menu().querySelectorAll(".checkbox .col-option input").length === 4, "Checkbox markup does not match column selectors");
    assert(input("plantCode").readOnly, "Plant summary should be read only");
    field("plantCode").querySelector("svg").dispatchEvent(new MouseEvent("click", {bubbles: true}));
    assert(!menu().classList.contains("hidden"), "Plant dropdown icon was not bound");
    await confirm();
    assert(document.querySelectorAll(".missing-field").length === 2 && idReads === 0, "Required fields were not validated before reading the database");
    input("departmentName").value = "Quality";
    input("plantCode").value = "A, B";
    await confirm();
    assert(state.departments.numRows() === 1 && idReads === 0, "Input text must not substitute for checked plants");
    await selectPlants("A", "B");
    const plantB = Array.from(menu().querySelectorAll("input")).find(checkbox => checkbox.value === "B");
    plantB.closest("label").click();
    await tick();
    assert(input("plantCode").value === "A" && !plantB.checked, "Label click did not update selection");
    await selectPlants();
    assert(input("plantCode").value === "", "Unchecking every plant must clear the summary");
    checks.push("checkbox layout, blank defaults, menu behavior, labels and required selections");

    await selectPlants("A", "B");
    input("departmentName").value = "Existing";
    const opCountBeforeDuplicate = state.op.length;
    await confirm();
    assert(dialogs.at(-1).args[2] === "Duplicate record", "Duplicate was not reported");
    assert(state.departments.numRows() === 1 && state.op.length === opCountBeforeDuplicate && idReads === 0, "A duplicate in the second plant must not partially insert the first");
    assert(!overlay.classList.contains("hidden") && checked().length === 2, "Validation failure must preserve the form");
    input("departmentName").value = "  Quality  ";
    input("plantCode").value = "Ignored summary";
    await confirm();
    assert(state.departments.numRows() === 3 && idReads === 1, "Expected one department per checked plant and one id lookup");
    const operations = state.op.filter(op => op.kind === "insert-row");
    assert(operations.length === 2 && operations.every(op => op.tableId === "departments"), "Insertions targeted the wrong table");
    assert(operations[0].groupId === operations[1].groupId, "Batch must share one operation group");
    assert(JSON.stringify(state.departments.objects().slice(1).map(row => [row.departmentId, row.departmentName, row.plantCode])) === '[[10,"Quality","A"],[11,"Quality","B"]]', "Incorrect department combinations or local ids");
    assert(JSON.stringify(operations.map(op => op.payload.queryParamsArray[0].params)) === '[["Quality","A"],["Quality","B"]]', "Incorrect INSERT query parameters");
    assert(overlay.classList.contains("hidden") && checked().length === 0 && input("departmentName").value === "" && input("plantCode").value === "", "Successful confirmation did not reset the popup");
    state.op = state.op.filter(op => !operations.includes(op));
    unwrapSync(updateTableOnTablesStates("departments", state));
    assert(state.departments.numRows() === 1, "Removing the insertion group did not restore the original rows");
    state.op.push(...operations);
    unwrapSync(updateTableOnTablesStates("departments", state));
    assert(state.departments.numRows() === 3, "Replaying the insertion group lost rows");
    checks.push("duplicate rejection without partial insertion, combinations, SQL, local ids and history replay");

    overlay.classList.remove("hidden");
    await selectPlants("C, North");
    input("departmentName").value = "Planning";
    await confirm();
    const commaRow = state.departments.objects().at(-1);
    assert(state.departments.numRows() === 4 && commaRow.departmentId === 12 && commaRow.plantCode === "C, North", "A plant code containing a comma was split or given a conflicting id");
    overlay.classList.remove("hidden");
    await selectPlants("A", "B");
    input("departmentName").value = "Logistics";
    const beforeFailure = state.op.length;
    state.plants = state.plants.filter(window.aq.escape(row => row.plantCode !== "B"));
    await confirm();
    assert(state.op.length === beforeFailure && state.departments.numRows() === 4 && dialogs.at(-1).type === "error", "A no-longer-loaded plant must not cause partial insertion");
    state.plants = state.Initplants;
    failIdRead = true;
    await confirm();
    assert(state.op.length === beforeFailure && state.departments.numRows() === 4, "ID lookup failure changed departments");
    failIdRead = false;
    document.getElementById("insertDepartmentsCancelPopupButton").click();
    await tick();
    assert(overlay.classList.contains("hidden") && checked().length === 0 && input("plantCode").value === "", "Cancel did not reset selected plants");
    overlay.classList.remove("hidden");
    await selectPlants("B");
    document.querySelector("#insertDepartmentsPopupCloseIcon use").dispatchEvent(new MouseEvent("click", {bubbles: true}));
    await tick();
    assert(overlay.classList.contains("hidden") && checked().length === 0, "Close icon did not reset the checkboxes");
    assert(JSON.stringify(state.plants.objects()) === plantsSnapshot, "Department insertion changed plants");
    checks.push("comma-containing codes, pending ids, invalid plants, failed id lookup and cancel/close reset");

    state.plants = state.plants.filter(window.aq.escape(() => false));
    unwrapSync(renderInsertDepartmentsPopup(overlay.id, "plants", state, info, tableData, {}, registry, [], {}, {}, cfg));
    assert(menu().querySelectorAll('input[type="checkbox"]').length === 0, "Empty plants table must render an empty checkbox menu");
    input("departmentName").value = "Empty plants";
    const readsBeforeEmpty = idReads;
    await confirm();
    assert(idReads === readsBeforeEmpty && state.departments.numRows() === 4, "No plants must prevent insertion");
    checks.push("empty plants table");
    assert(errors.length === 0, errors.join("\n"));
    resultElement.textContent = `PASS\n${checks.join("\n")}`;
} catch (error) {
    resultElement.textContent = `FAIL\n${error.stack ?? error}\n${errors.join("\n")}`;
}
