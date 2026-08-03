# App Structure Schema

Generated: 2026-07-28

## High-Level Shape

This app is an Electron desktop application with a MySQL-backed data layer and browser-rendered pages.

```mermaid
flowchart LR
  User[User] --> Renderer[src/pages/* renderer pages]
  Renderer --> SharedUI[src/functions callbacks binders utilities]
  Renderer --> Components[src/components HTML snippets and images]
  Renderer --> Preload[preload/preload.cjs window.api]
  SharedUI --> Preload
  Preload --> Main[main.js ipcMain handlers]
  Main --> DBHandler[main/ipcHandlers/DatabaseHandler.js]
  Main --> QueryHandler[main/ipcHandlers/QueryHandler.js]
  Main --> FileHandler[main/ipcHandlers/FileHandler.js]
  DBHandler --> MySQL[(MySQL database)]
  QueryHandler --> SQL[Parameterized SQL]
  FileHandler --> Files[CSV XLSX JSON files]
  Renderer --> Libraries[Arquero Tabulator ECharts]
```

## Runtime Flow

1. `package.json` starts the app with `electron .`.
2. `main.js` reads `config_files/paths.json` and `config_files/database_info.json`.
3. `main.js` creates the `BrowserWindow`, attaches `preload/preload.cjs`, and opens `src/pages/menu/index.html`.
4. `preload/preload.cjs` exposes safe renderer APIs through `window.api`.
5. Renderer pages call `window.api` for database operations, file import/export, and native dialogs.
6. `main.js` receives those calls through IPC channels from `preload/data.cjs`.
7. `main/ipcHandlers/*` performs database, query-building, and file work.
8. Renderer-side modules convert rows into Arquero tables, store them in page state, and render Tabulator grids or ECharts graphs.

## Root Schema

```text
App/
|-- package.json              Electron app metadata, scripts, dependencies
|-- package-lock.json         Locked npm dependency versions
|-- main.js                   Electron main process and IPC registrations
|-- database_info.json        Root-level database info copy
|-- layout_table_selector.txt Layout notes/config text
|-- test.json                 Small test fixture/config
|-- config_files/             App configuration JSON and mappings
|-- main/                     Main-process helper modules
|-- preload/                  Renderer-to-main bridge
|-- src/                      Renderer UI, shared frontend logic, assets, queries
|-- test/                     Smoke tests and comparison scripts
```

## Main Process Layer

```text
main.js
|-- creates BrowserWindow
|-- loads src/pages/menu/index.html
|-- registers ipcMain.handle(...) channels
|-- delegates work to main/ipcHandlers/*

main/ipcHandlers/
|-- DatabaseHandler.js        MySQL pool and query execution
|-- QueryHandler.js           Safe dynamic SELECT INSERT UPDATE DELETE builders
|-- FileHandler.js            CSV XLSX JSON read/write helpers
|-- ArqueroHandler.js         Present in folder, not wired from main.js in the inspected code
```

IPC channel names live in:

```text
preload/data.cjs
```

The renderer API exposed as `window.api` lives in:

```text
preload/preload.cjs
```

Important exposed API groups:

```text
Database:
|-- dbInit()
|-- dbExecute()
|-- dbExecuteBatch()
|-- db_getSelectQuery()
|-- db_getInsertQuery()
|-- db_getUpdateQuery()
|-- db_getDeleteQuery()

Files:
|-- readCSV()
|-- readExcel()
|-- readJSON()
|-- saveCSV()
|-- saveExcel()
|-- saveJSON()
|-- pickFile()
|-- saveFile()

Dialogs:
|-- confirmInsert()
|-- showErrorDialog()
|-- showSuccessDialog()
|-- confirmInsertKeyColumn()
|-- showRejectInsertKeyColumn()
|-- showCommitValidationDialog()
```

## Renderer Layer

```text
src/
|-- style.css                 Main shared stylesheet
|-- styles_check.css          Style checking/support file
|-- lib/
|   |-- aq.js                 Arquero browser import wrapper
|-- components/
|   |-- html/                 Reusable HTML snippets
|   |-- images/               SVG/PNG UI assets
|   |-- css/                  Component CSS folder
|-- pages/                    App screens
|-- functions/                Shared renderer logic
|-- queries/                  SQL query helpers/wrappers
```

## Page Modules

Most data-heavy pages follow this repeated module pattern:

```text
src/pages/<page>/
|-- index.html                Page shell; imports CSS, libraries, renderer.js
|-- renderer.js               Page bootstrap and orchestration
|-- tables_info.js            Page table metadata, columns, IDs, classes
|-- tables_states.js          Page state object built from createTablesStates()
|-- table_behavior_profiles.js Tabulator event behavior configuration
|-- grid_registry.js          Registry for Tabulator grid instances
|-- callbacks/                Page-specific event callbacks
|-- popup/ or popUp/          Modal/popup-specific callbacks, hooks, binders
|-- graphs/                   Chart callbacks/hooks when the page has graphs
```

Current page folders:

```text
src/pages/
|-- menu/                         Main landing/menu page
|-- menuParts/                    Parts section menu
|-- menuVolumes/                  Volumes section menu
|-- menuDepartments/              Department selector menu
|-- menuDepartmentShared/         Shared department page renderer/data/callbacks
|-- menuDepartmentsFinance/
|-- menuDepartmentsHR/
|-- menuDepartmentsMaintenance/
|-- menuDepartmentsOperations/
|-- menuDepartmentsPlantEngineering/
|-- menuDepartmentsProduction/
|-- menuDepartmentsProjectEngineering/
|-- menuDepartmentsPurchasing/
|-- menuDepartmentsQuality/
|-- masterParts/                  Master parts data page
|-- actualPrices/                 Actual prices data page
|-- priceChanges/                 Price changes data page
|-- insertPage/                   Data insertion page
|-- vehicleLinkPage/              Vehicle/plant link page
|-- vehicleLinkPageOneTable/      Alternative one-table vehicle link page
|-- partLinkPage/                 Part link page
|-- volumesManagement/            Volumes management page
|-- budgetManagement/             Budget dashboard/table/graph page
|-- budgetPriceSetting/           Budget price changes page
|-- budgetQtySetting/             Budget quantity changes page
|-- popUps/                       Popup test/support page
```

## Shared Renderer Logic

```text
src/functions/
|-- utils.js                      Shared wrappers, DB/file helpers, event helpers
|-- arquero_pipelines.js          Arquero table transforms and filtering helpers
|-- tables_states.js              Factory for per-page table state objects
|-- binders/
|   |-- menu_binders.js           Sidebar/card navigation binding
|   |-- icon_binders.js           Theme/icons/popup bindings
|   |-- history_binder.js         Undo/redo keyboard bindings
|   |-- input_binders.js          Input writing bindings
|   |-- field_input_binders.js    Field/form input bindings
|   |-- formulary_binders.js      Form bindings
|   |-- window_binder.js          Window-level key bindings
|-- callbacks/
|   |-- actions/                  Concrete UI/data actions
|   |-- tables/                   Tabulator grid callbacks and binding
|   |-- ui/                       Menu, table UI, grid/graph registry helpers
|-- operations/
|   |-- generation/               Creates operation objects
|   |-- application/              Applies operations to table state
|   |-- computation/              Computes derived operation results
|   |-- derivation/               Builds derived table views
|   |-- query/                    Converts operations to DB query params
|-- utilities/                    Small focused helpers for type, render, history, tables, etc.
```

## Navigation Shape

The menu pages are driven by `navigation_info.js` files. A navigation item usually maps either:

```text
cardId/sidebarElementId -> contentContainer/contentId
```

or:

```text
cardId/sidebarElementId -> targetURL
```

Important navigation files:

```text
src/pages/menu/navigation_info.js
src/pages/menuParts/navigation_info.js
src/pages/menuVolumes/navigation_info.js
src/pages/menuDepartments/navigation_info.js
src/pages/menuDepartmentShared/navigation_info.js
```

The department pages share data and rendering through:

```text
src/pages/menuDepartmentShared/department_data.js
src/pages/menuDepartmentShared/department_page_renderer.js
src/pages/menuDepartmentShared/card_callbacks.js
```

## Data And State Flow

```mermaid
flowchart TD
  Renderer[renderer.js] --> LoadCfg[Read paths and tables_info JSON]
  LoadCfg --> QueryCfg[Build query config]
  QueryCfg --> WindowAPI[window.api db_getSelectQuery/dbExecute]
  WindowAPI --> IPC[Electron IPC]
  IPC --> QueryHandler[QueryHandler dynamic SQL]
  IPC --> DatabaseHandler[DatabaseHandler execute MySQL]
  DatabaseHandler --> Rows[Rows from database]
  Rows --> Arquero[Arquero table]
  Arquero --> TablesStates[tablesStates]
  TablesStates --> RenderCallbacks[render_callbacks/render_tables_html]
  RenderCallbacks --> Tabulator[Tabulator grids]
  TablesStates --> GraphCallbacks[graph_callbacks]
  GraphCallbacks --> ECharts[ECharts graphs]
```

## Operation Flow

User interactions are modeled as operations before they affect the UI or database.

```text
User action
-> callbacks/actions or callbacks/tables
-> operations/generation
-> operations/application or operations/computation
-> tablesStates update
-> render/re-render grid or graph
-> optional commit
-> operations/query
-> window.api db query execution
-> MySQL
```

Common operation areas:

```text
generation/load_ops.js
generation/filter_ops.js
generation/mutable_ops.js
generation/style_ops.js
generation/class_ops.js
generation/visual_ops.js
application/operation_application.js
query/query_from_ops.js
utilities/operation_utilities.js
utilities/history_utilities.js
```

## Configuration

```text
config_files/
|-- paths.json                 Absolute paths to other config files and project root
|-- database_info.json         MySQL connection settings
|-- tables_info.json           Table/link/alias metadata
|-- user_info.json             User profile data rendered in menus
|-- colorMappings.js           Color mapping config
|-- README.md                  Notes about config purpose
```

`config_files/tables_info.json` currently has these top-level groups:

```text
tables
links
aliases
```

## Tests

```text
test/
|-- *_smoke.mjs                       Smoke checks for page/business flows
|-- *_legacy_vs_*.mjs                 Legacy vs optimized comparison checks
|-- ipcHandlers/                      IPC/database handler tests
```

The tests focus on search/filter behavior, class operation replay/recompute, budget management hooks/graphs, and budget scenario wrappers/operations.

## Observed Structure Notes

These are not part of the intended schema, but they are worth knowing:

```text
1. Several files import query modules that are not present in the current src/queries folder:
   - src/queries/budgetScenarioLoads/*
   - src/queries/budgetScenarioOperations/*
   - src/queries/loadTables/*

2. Renderer pages that read path configuration are aligned to Desktop/RRHH/App/config_files/paths.json.

3. main/ipcHandlers/ArqueroHandler.js exists, but main.js does not import or register it in the inspected code.
```
