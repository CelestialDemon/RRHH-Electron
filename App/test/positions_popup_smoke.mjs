// Open positions_popup_smoke.html in a browser served from the app directory.
// All database reads, dialogs and grid selection are stubbed; no writes are made.
const resultElement = document.getElementById("result");
const failures = [];
const dialogs = [];
const calls = [];
const checks = [];
let selectedRows = [];
let allowRemoval = true;
window.addEventListener("error", event => failures.push(event.message));
window.addEventListener("unhandledrejection", event => failures.push(String(event.reason)));
const originalConsoleError = console.error;
console.error = (...args) => {
    failures.push(args.map(String).join(" "));
    originalConsoleError(...args);
};
window.api = {
    dbExecute: async (query, readOnly) => {
        calls.push(query);
        if (!readOnly || !query.sql.includes("AUTO_INCREMENT")) throw new Error("Unexpected database request");
        return {ok: true, data: [{AUTO_INCREMENT: 2}]};
    },
    showErrorDialog: async (...args) => { dialogs.push(args); return {ok: true}; },
    showSuccessDialog: async (...args) => { dialogs.push(args); return {ok: true}; },
    showCommitValidationDialog: async () => ({ok: true, data: allowRemoval})
};

const assert = (condition, message) => { if (!condition) throw new Error(message); };
const tick = () => new Promise(resolve => setTimeout(resolve, 30));
const field = name => document.querySelector(`[data-source-field-name="${name}"].field-input`);
const input = name => field(name).querySelector("input");
const menu = name => field(name).querySelector("div.dropdown");
const values = name => name === "plantCode"
    ? Array.from(menu(name).querySelectorAll('input[type="checkbox"]'), checkbox => checkbox.value)
    : Array.from(menu(name).querySelectorAll("button"), button => button.textContent);
async function setPlants(...plantCodes) {
    menu("plantCode").classList.remove("hidden");
    for (const checkbox of menu("plantCode").querySelectorAll('input[type="checkbox"]')) {
        if (checkbox.checked !== plantCodes.includes(checkbox.value)) {
            checkbox.click();
            await tick();
        }
    }
    const checkedValues = Array.from(menu("plantCode").querySelectorAll(":checked"), checkbox => checkbox.value);
    assert(checkedValues.length === plantCodes.length && plantCodes.every(code => checkedValues.includes(code)), "Plant checkboxes do not match the selection");
    assert(input("plantCode").value === checkedValues.join(", "), "Selected plants were not displayed");
    assert(!menu("plantCode").classList.contains("hidden"), "Plant menu must remain open for multiple selections");
}
async function select(name, value) {
    const button = Array.from(menu(name).querySelectorAll("button")).find(option => option.textContent === value);
    assert(button, `Missing ${name} option ${value}`);
    menu(name).classList.remove("hidden");
    button.click();
    await tick();
    assert(input(name).value === value, `${name} selection was not assigned`);
    assert(menu(name).classList.contains("hidden"), `${name} dropdown was not hidden`);
}
async function confirm() {
    const button = document.getElementById("insertPositionConfirmPopupButton");
    button.click();
    for (let attempt = 0; attempt < 100 && button.disabled; attempt++) await tick();
    assert(!button.disabled, "Confirm did not finish");
}

try {
    const {renderInsertPositionPopup} = await import("../src/functions/callbacks/actions/render_popup_callbacks.js");
    const {createTablesStates} = await import("../src/functions/tables_states.js");
    const {bindShowPopupOnClick} = await import("../src/functions/binders/icon_binders.js");
    const {bindRemovePositionsButton} = await import("../src/pages/positions/callbacks/binders.js");
    const {updateTableOnTablesStates} = await import("../src/functions/operations/application/operation_application.js");
    const {unwrapSync} = await import("../src/functions/utils.js");
    const state = createTablesStates({tableIds: ["positions", "plants", "departments"]});
    state.positions = state.Initpositions = window.aq.from([
        {positionId: 9, positionName: "Existing", departmentId: 1, _id: 0, _search: "existing"},
        {positionId: 10, positionName: "Taken", departmentId: 3, _id: 1, _search: "taken"}
    ]);
    state.plants = state.Initplants = window.aq.from([{plantCode: "A"}, {plantCode: "B"}, {plantCode: "C"}, {plantCode: "A"}]);
    state.departments = state.Initdepartments = window.aq.from([
        {departmentId: 1, plantCode: "A", departmentName: "Quality"},
        {departmentId: 2, plantCode: "A", departmentName: "Production"},
        {departmentId: 3, plantCode: "B", departmentName: "Quality"},
        {departmentId: 4, plantCode: "D", departmentName: "Quality"}
    ]);
    const departmentSnapshot = JSON.stringify(state.departments.objects());
    const info = {tables: {}};
    const tableData = {bases: {positions: {render: false}}, views: {}};
    const registry = {getGrid: () => ({ok: true, data: {getSelectedRows: () => selectedRows}})};
    const overlay = document.getElementById("insertPositionPopUpContainer");
    unwrapSync(renderInsertPositionPopup(overlay.id, "plants", "departments", state, info, tableData, {}, registry));
    unwrapSync(bindShowPopupOnClick("insertPositionsButton", overlay.id, state, "hidden", 0));
    unwrapSync(bindRemovePositionsButton("removePositionsButton", "positions", tableData, state, registry, info, {}));

    assert(field("positionName").closest(".left").textContent.includes("Position Info"), "Position layout is incorrect");
    assert(field("plantCode").closest(".right").textContent.includes("Department Info"), "Department layout is incorrect");
    assert(["positionName", "plantCode", "departmentName"].every(name => input(name).value === ""), "Inputs must start blank");
    assert(values("plantCode").join() === "A,B,C", "Plant options must be unique");
    assert(menu("plantCode").querySelectorAll(".checkbox .col-option input[type=checkbox]").length === 3, "Plant selector must use column-selector checkbox markup");
    assert(menu("plantCode").querySelectorAll(":checked").length === 0, "All plant checkboxes must start unchecked");
    assert(values("departmentName").length === 0, "Departments must start empty");
    document.getElementById("insertPositionsButton").click();
    await tick();
    assert(!overlay.classList.contains("hidden"), "+ did not show popup");
    checks.push("layout, checkbox styling, blank initial fields, unique plants and + binding");

    await confirm();
    assert(document.querySelectorAll(".missing-field").length === 3, "Required fields were not marked");
    assert(calls.length === 0, "Missing values must not read the database");
    await setPlants("A");
    assert(values("departmentName").join() === "Quality,Production", "Departments were not filtered by plant");
    await select("departmentName", "Quality");
    const originalMenu = menu("departmentName");
    await setPlants("A", "B");
    assert(!originalMenu.isConnected && input("departmentName").value === "", "Plant change must replace the menu and clear department");
    assert(values("departmentName").join() === "Quality", "Only departments shared by every checked plant should appear");
    field("departmentName").querySelector("svg").dispatchEvent(new MouseEvent("click", {bubbles: true}));
    assert(!menu("departmentName").classList.contains("hidden"), "Replacement dropdown icon is not bound");
    await select("departmentName", "Quality");
    await setPlants("A");
    assert(values("departmentName").join() === "Quality,Production", "Unchecking a plant should restore newly available departments");
    const plantBCheckbox = Array.from(menu("plantCode").querySelectorAll("input")).find(checkbox => checkbox.value === "B");
    plantBCheckbox.closest("label").click();
    await tick();
    assert(plantBCheckbox.checked && input("plantCode").value === "A, B", "Clicking the checkbox label must update the selected plants");
    assert(values("departmentName").join() === "Quality", "Label clicks must refresh the department filter");
    await setPlants("A", "C");
    assert(values("departmentName").length === 0 && input("departmentName").disabled, "A checked plant with no departments must make the shared list empty");
    await setPlants("C");
    await setPlants();
    assert(values("departmentName").length === 0 && input("departmentName").disabled, "Unchecking every plant must empty departments");
    const readsBeforeEmptySelection = calls.length;
    input("plantCode").value = "A";
    input("departmentName").value = "Quality";
    input("positionName").value = "Unselected";
    await confirm();
    assert(calls.length === readsBeforeEmptySelection && state.positions.numRows() === 2 && field("plantCode").classList.contains("missing-field"), "Confirmation must require checked plants instead of trusting the input text");
    await setPlants("A");
    await select("departmentName", "Production");
    checks.push("required fields, shared departments, checkbox/label changes, rebuilt bindings and empty selection");

    document.getElementById("insertPositionCancelPopupButton").click();
    await tick();
    assert(overlay.classList.contains("hidden"), "Cancel did not hide popup");
    assert(["positionName", "plantCode", "departmentName"].every(name => input(name).value === ""), "Cancel did not clear fields");
    assert(values("departmentName").length === 0, "Cancel left stale departments");
    assert(menu("plantCode").querySelectorAll(":checked").length === 0, "Cancel did not uncheck plants");
    document.getElementById("insertPositionsButton").click();
    await tick();
    await setPlants("A");
    await select("departmentName", "Quality");
    input("positionName").value = "Engineer";
    await confirm();
    let insertions = state.op.filter(op => op.kind === "insert-row");
    assert(state.positions.numRows() === 3 && insertions.length === 1, "Confirmation did not insert exactly one position");
    assert(insertions[0].tableId === "positions", "Insertion targeted the wrong table");
    assert(state.positions.objects().at(-1).positionId === 11, "Local position id must account for pending rows");
    assert(JSON.stringify(insertions[0].payload.queryParamsArray[0].params) === '["Engineer",1]', "Incorrect insert parameters");
    assert(JSON.stringify(state.departments.objects()) === departmentSnapshot, "Insertion changed departments");
    assert(overlay.classList.contains("hidden"), "Confirmation did not close the popup");
    assert(menu("plantCode").querySelectorAll(":checked").length === 0, "Confirmation did not reset plant checkboxes");
    checks.push("cancel/reset, successful insertion, SQL parameters and local ids");

    document.getElementById("insertPositionsButton").click();
    await tick();
    await setPlants("A");
    await select("departmentName", "Quality");
    input("positionName").value = "Engineer";
    const readsBeforeDuplicate = calls.length;
    await confirm();
    assert(state.positions.numRows() === 3 && calls.length === readsBeforeDuplicate, "Duplicate insertion changed state or fetched an id");
    assert(!overlay.classList.contains("hidden") && dialogs.at(-1)[2] === "Duplicate record", "Duplicate must keep the popup open");
    input("positionName").value = "Engineer 2";
    await confirm();
    assert(state.positions.numRows() === 4 && state.positions.objects().at(-1).positionId === 12, "Different position in the same department must be allowed");

    // Only checked plants participate in insertion, and validation is atomic.
    document.getElementById("insertPositionsButton").click();
    await tick();
    await setPlants("A", "B");
    input("positionName").value = "Not shared";
    input("departmentName").value = "Production";
    const readsBeforeInvalidDepartment = calls.length;
    await confirm();
    assert(state.positions.numRows() === 4 && calls.length === readsBeforeInvalidDepartment && dialogs.at(-1)[2] === "No Matching Departments", "Confirmation must reject a department missing from a selected plant");
    await select("departmentName", "Quality");
    input("positionName").value = "Taken";
    const beforeBatch = state.op.length;
    await confirm();
    assert(state.op.length === beforeBatch && state.positions.numRows() === 4, "A duplicate in a later department must not partially insert");
    input("positionName").value = "Planner";
    await confirm();
    assert(state.positions.numRows() === 6, "Confirmation did not insert a position in each checked plant's department");
    assert(!state.positions.objects().some(row => row.departmentId === 4), "Confirmation inserted into an unchecked plant");
    insertions = state.op.filter(op => op.kind === "insert-row");
    assert(insertions.at(-1).groupId === insertions.at(-2).groupId, "Batch insertions must share a history group");
    const batchOps = state.op.splice(state.op.length - 2, 2);
    unwrapSync(updateTableOnTablesStates("positions", state));
    assert(state.positions.numRows() === 4, "Removing the insertion group did not restore the previous table");
    state.op.push(...batchOps);
    unwrapSync(updateTableOnTablesStates("positions", state));
    assert(state.positions.numRows() === 6, "Reapplying the insertion group lost rows");
    checks.push("duplicates, shared-department validation, atomic multi-plant insertion and operation replay");

    document.getElementById("insertPositionsButton").click();
    await tick();
    document.querySelector("#insertPositionPopupCloseIcon use").dispatchEvent(new MouseEvent("click", {bubbles: true}));
    assert(overlay.classList.contains("hidden"), "Close icon did not cancel the popup");
    document.getElementById("removePositionsButton").click();
    await tick();
    assert(dialogs.at(-1)[2] === "No position selected", "- did not invoke removal callback");
    selectedRows = [{getData: () => state.positions.objects()[0]}];
    allowRemoval = false;
    document.getElementById("removePositionsButton").click();
    await tick();
    assert(state.positions.numRows() === 6, "Cancelled removal changed rows");
    allowRemoval = true;
    document.getElementById("removePositionsButton").click();
    for (let attempt = 0; attempt < 100 && state.positions.numRows() === 6; attempt++) await tick();
    await tick();
    assert(state.positions.numRows() === 5, "- did not remove the selected position");
    const removal = state.op.find(op => op.kind === "remove-row");
    assert(removal?.tableId === "positions" && removal.payload.queryParamsArray.length === 3, "Missing removal queries");
    assert(JSON.stringify(state.departments.objects()) === departmentSnapshot, "Departments changed during position actions");
    checks.push("close icon, - binding, cancelled removal and selected-position removal");

    assert(failures.length === 0, failures.join("\n"));
    resultElement.textContent = `PASS\n${checks.join("\n")}`;
} catch (error) {
    resultElement.textContent = `FAIL\n${error.stack ?? error}\n${failures.join("\n")}`;
}
