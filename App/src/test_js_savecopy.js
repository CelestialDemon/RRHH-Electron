import * as table_loader from "../test/ipcHandlers/pokeFetch.js";
import * as table_renderer from "../src/functions/table_renderer.js"; 
import * as arquero_pipelines from "../src/functions/arquero_pipelines.js"; 
import * as aq from "../src/lib/aq.js";

const btnModTable = document.getElementById('btnColumnsModTable');
const pickerModTable = document.getElementById('colPickerModTable');

const btnMasterTable = document.getElementById('btnColumnsMasterTable');
const pickerMasterTable = document.getElementById('colPickerMasterTable');

const commitButton = document.getElementById('commitIcon');

const ModTable = document.getElementById('ModTable');
const MainTable = document.getElementById('MainTable');

// Click sobre las tablas (simplemente se seleccionan).
ModTable.addEventListener('click', onRowClick);
MainTable.addEventListener('click', onRowClick);

// Double-Click sobre las tablas (se crea un input para modificar el valor de la celda insitu).
ModTable.addEventListener('dblclick', onRowDoubleClick);
MainTable.addEventListener('dblclick', onRowDoubleClick);  


commitButton.addEventListener('click', commitButtonClick);

btnModTable.addEventListener('click', (e) => {
  pickerModTable.classList.toggle('hidden');
  // rotate only the arrow inside the button
  const arrow = btnModTable.querySelector('.icon--triangle-right');
  if (arrow) arrow.classList.toggle('icon--rotated');

  // a11y
  const expanded = pickerModTable.classList.contains('hidden') ? 'false' : 'true';
  btnModTable.setAttribute('aria-expanded', expanded);
});


btnMasterTable.addEventListener('click', (e) => {
  pickerMasterTable.classList.toggle('hidden');
  // rotate only the arrow inside the button
  const arrow = btnMasterTable.querySelector('.icon--triangle-right');
  if (arrow) arrow.classList.toggle('icon--rotated');

  // a11y
  const expanded = pickerMasterTable.classList.contains('hidden') ? 'false' : 'true';
  btnMasterTable.setAttribute('aria-expanded', expanded);
});

/**
 * Function to toggle a CSS class and change the style of the row.
 * @param {*} e element selected.
 * @returns
 */

async function onRowClick(e) {
  // Avoid selecting if clicking inside an <input> or other control
  if (e.target.closest('input')) return;
  if (e.target.closest('thead')) return;

  const tr = e.target.closest('tr');
  if (!tr) return;

  tr.classList.toggle('selected');
}

/**
 * Function for the change commit (Changing the projectId)
 * @param {*} e event object.; 
 * @returns 
 */
async function commitButtonClick(e) {
  // get the selected rows for both the main table and the mods table
  const modRows  = ModTable.querySelectorAll('.selected');
  const mainRows = MainTable.querySelectorAll('.selected');

  // Clear selection helper
  const clearSelection = () => {
    mainRows.forEach(r => r.classList.remove('selected'));
    modRows.forEach(r => r.classList.remove('selected'));
  };

  // Validation: need exactly 1 main row selected and at least 1 mod row
  if (modRows.length === 0 || mainRows.length !== 1) {
    // Introduce error clause that appears
    clearSelection();
    return;
  }

  // Get the main row's ID cell
  const mainIdCell  = mainRows[0].querySelector('td[data-col="id"]');
  const mainIdValue = mainIdCell.textContent.trim();

  // Update ID of all selected mod rows
  modRows.forEach(row => {
    const idCell = row.querySelector('td[data-col="id"]');
    if (idCell) idCell.textContent = mainIdValue;
  });

  // Clear selection after commit
  clearSelection();
  return;
}



/**
 * Function to insert an input into a td cell.
 * @param e element selected.
 * @returns  
 */
async function onRowDoubleClick(e) {

  // Get the clicked cell
  const td = e.target.closest('td');
  if (!td) return;

  // If it's in the header, skip
  if (td.closest("thead")) return;

  // If it's already an input cell, skip
  if (td.classList.contains("insertion")) return;

  // Save old content
  const oldContent = td.textContent.trim();

  // Generate input element
  td.innerHTML = `<input class="insertion" type="text" value="${oldContent}">`;

  const input = td.querySelector("input");
  input.focus();
  input.select();

  // (Optional) add commit logic:
  input.addEventListener("keydown", evt => {
    if (evt.key === "Enter") finishEdit(td, input.value);
    if (evt.key === "Escape") finishEdit(td, oldContent);
  });

  input.addEventListener("blur", () => {
    finishEdit(td, input.value);
  });
}

function finishEdit(td, value) {
  td.classList.remove("insertion");
  td.textContent = value;
}

