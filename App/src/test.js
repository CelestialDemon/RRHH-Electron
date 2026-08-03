import * as table_loader from "../test/ipcHandlers/pokeFetch.js";
import * as table_renderer from "../src/functions/table_renderer.js"; 
import * as arquero_pipelines from "../src/functions/arquero_pipelines.js"; 
import * as db from "../main/ipcHandlers/DatabaseHandler.js";
import aq from "../src/lib/aq.js";
import e from "express";

// ModTable and MainTable will be loaded on the run. 
// Tables as global values. 
let InitModTableDataframe;    // Despues de la lectura de la tabla y de la asignacion del _id _search, se crea esta tabla, sobre la que aplicaremos los filtros.
let InitMainTableDataframe;   // "" "" "" ... 

let ModTableFilters;          // Lista de filtros aplicados a la ModTable.
let MainTableFilters;         // Lista de filtros aplicados a la MainTable.

// Filtered table.  (what the user is watching).
let FilteredModDataFrame; 
let FilteredMainDataFrame; 

async function loadTables() {
  // read the table.
  const pokemons = await table_loader.fetchPokemon(50);
  // transform to arquero.
  let table = aq.from(pokemons);
  // Get columnNames before applying the _id _search.
  const columnList = table.columnNames();

  // add _id and _search columns.
  table = arquero_pipelines.addIdAndSearchColumns(table);
  console.log("This is the table"); 
  console.log(table);

  // classes of the structures of the table.
  const classesTable = {
    'table' : ["table", "table--striped"], 
    'thead': ["table__head"], 
    'tbody': ["table__body"]
  };

  // classes of the structures of the menu.
  const classesMenu = {
    'div': ['checkbox'], 
    'label': ['col-option'], 
  }

  // Render into the containers, giving the tables their IDs
  await table_renderer.renderHTMLFromArqueroTable(table, "containerModTable", "ModTable", classesTable);
  await table_renderer.renderHTMLFromArqueroTable(table, "containerMainTable", "MainTable", classesTable);

  // Render it's menus
  // table_render.renderHTML
  await table_renderer.renderHTMLCheckboxColumnSelector(columnList, "colPickerMasterTable", classesMenu); 
  await table_renderer.renderHTMLCheckboxColumnSelector(columnList, "colPickerModTable", classesMenu); 

  // NOW the tables exist → capture references
  const ModTable  = document.getElementById('ModTable');
  const MainTable = document.getElementById('MainTable');

  // Attach listeners AFTER tables are created
  ModTable.addEventListener('click', onRowClick);
  MainTable.addEventListener('click', onRowClick);

  ModTable.addEventListener('dblclick', onRowDoubleClick);
  MainTable.addEventListener('dblclick', onRowDoubleClick);
}

// make sure this runs after DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  loadTables();
  // 
  // btn / picker / commitButton listeners can be attached here too
});


// BOTONES Y DEMAS, previo a la tabla como tal. 

const btnModTable = document.getElementById('btnColumnsModTable');
const pickerModTable = document.getElementById('colPickerModTable');

const btnMasterTable = document.getElementById('btnColumnsMasterTable');
const pickerMasterTable = document.getElementById('colPickerMasterTable');

const commitButton = document.getElementById('commitIcon');



// load download buttons.
const loadButtonModTable = document.getElementById('loadModTable'); 
const downloadButtonModTable = document.getElementById('downloadModTable'); 

loadButtonModTable.addEventListener('click', (e) => {
  const menu = loadButtonModTable.querySelector('.dropdown'); 
  menu.classList.toggle('hidden');
});

downloadButtonModTable.addEventListener('click', (e) => {
  const menu = downloadButtonModTable.querySelector('.dropdown'); 
  menu.classList.toggle('hidden'); 
});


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
 * Function to make the database reading.
 * @param {*} tableName Name of the table that we are going to read. RSA, Stellantis, Master.
 * @param {*} database_info Info from the database to connect. (JSON with the info)
 * @returns 
 */
async function readDatabaseTable(tableName, database_info){
  // Data adquisition.
  // tableName dictionaries. 
  tablename_dict = {
    "RSA": "RSALinkTable", 
    "Master" : "VehicleTable",
    "Stellantis" : "StellantisLinkTable"
  };

  // get the name of the tabledatabase to query.
  const tableQuery = tableName_dict[tableName]; 

  // Check for tablaName and check for its validity. 
  if (typeof tableName !== 'string') return;
  if (!Objects.keys(tableName_dict).includes(tableName)) return;

  // Ideally commented.
  // database info.
  // database_info = {
  //   "database": "defta_Budget",
  //   "host": "vl28119.dinaserver.com",
  //   "user": "BudgetRW",
  //   "password": "YJuv2h8#55%%",
  //   "port": 3306
  // }; 

  // stablish the pool connection and read the table.
  const conn = await db.getPoolMySQL(database_info);
  
  // database table reading. 
  const query = await db.dynamicSelect({"table": tableQuery}, conn);
  const {rows} = await db.executeMySQL(query, conn); 
  
  // from rows create the arquero table.
  const table = aq.from(rows);  

  console.log("Database reading process completed."); 

  return table;
}


/**
 * The idea is that we pass the data already read from the database.
 * @param aqTable arquero table from the database read.
 * @param classesMainTable classes for the main table.
 * classesMainTable = {
    'table' : ["table", "table--striped"], 
    'thead': ["table__head"], 
    'tbody': ["table__body"]
  };
 * @param classesDropdownMenu classes for the dropdown menu.
 * classesDropdownMenu = {
 *   'div': ['checkbox'], 
 *   'label': ['col-option'], 
  }
  By passing this we will format. 
 * @param tableId Id of that table that we are going to create.
 * @param containerId Id of the container .
 */
async function loadTable(aqTable, containerId, tableId, classesMainTable, classesDropdownMenu){

  // check if the aqTable is an arquero table.
  if(typeof aqTable.columnNames !== 'function') return;

  // _id _search addition
  const tableWithIdSearch = arquero_pipelines.addIdAndSearchColumns(aqTable);
  
  // render table
  await table_renderer.renderHTMLFromArqueroTable(tableWithIdSearch, containerId, tableId, classesMainTable);
  
  // render menu 
  await table_renderer.renderHTMLCheckboxColumnSelector(aqTable.columnNames(), `colPicker${tableId}`, classesDropdownMenu);
  
  return; 

}


async function firstTableLoad(database_info, tableName, containerId, tableId, classesMainTable, classesDropdownMenu){

  // read table from the database. 
  const aqTable = await readDatabaseTable(tableName, database_info); 

  // load the table into the container.
  await loadTable(aqTable, containerId, tableId, classesMainTable, classesDropdownMenu);

  return;
}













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

