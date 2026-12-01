# RRHH Codebase Guide For Agents

Generated: 2026-08-28

This repository is a human resources CRUD/skills application. It combines:

- An Electron desktop app in `App/`.
- A MySQL HR/skills database schema and data assets in `Data/`.
- Excel-based data generation/loading scripts in `Data/scripts/`.
- Position/competency PDF documents in `Data/positions/` and `Puestos/`.
- Power BI and schema-image artifacts used to document or analyze the data.

Use this file as a first-read handoff for coding agents. It is intentionally written as a map of responsibilities, conventions, and risks rather than a complete file index.

## Quick Start

Work from the repository root:

```powershell
C:\Users\diego.SPLELAP133\Desktop\RRHH
```

Run the Electron app from `App/`:

```powershell
cd App
npm start
```

Useful checks:

```powershell
cd App
node --check main.js
node test/query_generate_sql_from_cfg_smoke.mjs
node test/budgetManagement_hooks_smoke.mjs
```

There is no `npm test` script in `App/package.json` at the time this guide was written. Smoke tests are plain `.mjs` files under `App/test/` and are usually run directly with `node`.

## Repository Root

```text
RRHH/
|-- README.md                       Short project description
|-- AGENT_CODEBASE_GUIDE.md         This handoff guide
|-- App/                            Electron desktop application
|-- Data/                           Database assets, Excel inputs, PDFs, scripts, Power BI
|-- Puestos/                        Position PDFs grouped by department
|-- databaseCreation.sql            Older/root schema copy
|-- rrhhDatabaseSchema.png          Root schema image copy
```

Root-level `databaseCreation.sql` is older than `Data/database/sql/databaseCreation.sql`. The newer `Data/` schema contains `employeeCategories`, `positionRequirements`, `hierarchy`, and `currentScores`; the root schema still refers to `departmentCategories` and `employeeAccess`. Check the intended target before editing schema.

## App Overview

`App/` is an Electron app with a MySQL-backed data layer and browser-rendered pages.

```text
App/
|-- package.json                    Electron scripts and dependencies
|-- package-lock.json               Locked npm dependencies
|-- main.js                         Electron main process and IPC registrations
|-- APP_STRUCTURE_SCHEMA.md         Existing app-level structure doc
|-- config_files/                   JSON/JS runtime configuration
|-- main/ipcHandlers/               Main-process database, query, file, system handlers
|-- preload/                        Context bridge from renderer to main
|-- src/                            Renderer pages, UI components, queries, shared logic
|-- test/                           Smoke and comparison scripts
```

Important dependencies:

- `electron` for the desktop shell.
- `mysql2` for MySQL connections in the main process.
- `arquero` for table/dataframe-like transformations.
- `tabulator-tables` for grid rendering.
- `echarts` for charts.
- `xlsx` for Excel import/export.
- `@azure/msal-browser` appears available for auth-related work.

## Runtime Flow

1. `App/package.json` starts Electron with `electron .`.
2. `App/main.js` imports `preload/data.cjs`, Electron APIs, and main-process handlers.
3. `main.js` reads `App/config_files/paths.json`, then reads the database config file referenced there.
4. `main.js` creates a MySQL pool through `main/ipcHandlers/DatabaseHandler.js`.
5. `main.js` creates a `BrowserWindow` with `preload/preload.cjs`.
6. The preload bridge exposes `window.api` to renderer pages.
7. Renderer pages call `window.api` for database queries, file operations, dialogs, and system username lookup.
8. IPC handlers in `main.js` delegate database, dynamic query, file, and system work to `main/ipcHandlers/*`.
9. Renderer modules turn returned rows into Arquero tables, store them in page state, and render Tabulator grids or ECharts charts.

Current code note: `main.js` currently loads `src/pages/departmentLinkSkills/index.html` and opens DevTools. The older `App/APP_STRUCTURE_SCHEMA.md` says startup opens `src/pages/menu/index.html`, so trust the current code if these differ.

## Main Process And IPC

```text
App/main.js
|-- creates BrowserWindow
|-- creates MySQL connection pool
|-- registers ipcMain.handle(...) channels
|-- delegates to main/ipcHandlers/*

App/main/ipcHandlers/
|-- DatabaseHandler.js              MySQL pool and query execution
|-- QueryHandler.js                 Safe dynamic SELECT/INSERT/UPDATE/DELETE builders
|-- FileHandler.js                  CSV, Excel, JSON read/write helpers
|-- SystemHandler.js                OS/user helpers
|-- ArqueroHandler.js               Present, but not wired in current main.js
```

IPC channel constants live in:

```text
App/preload/data.cjs
```

Renderer API exposure lives in:

```text
App/preload/preload.cjs
```

Key `window.api` groups:

- Database: `dbInit`, `dbExecute`, `dbExecuteBatch`, `db_getSelectQuery`, `db_getInsertQuery`, `db_getUpdateQuery`, `db_getDeleteQuery`.
- Files: `readCSV`, `readExcel`, `readJSON`, `saveCSV`, `saveExcel`, `saveJSON`, `pickFile`, `saveFile`.
- Dialogs: `confirmInsert`, `showErrorDialog`, `showSuccessDialog`, `confirmInsertKeyColumn`, `showRejectInsertKeyColumn`, `showCommitValidationDialog`.
- System: `getUsername`.

Most async results use the standard shape:

```js
{ ok: true, data: value }
{ ok: false, error: { message: "..." } }
```

Renderer code typically unwraps these through `utils.unwrap(...)` or `utils.unwrapSync(...)`.

## Renderer Structure

```text
App/src/
|-- style.css                       Main shared stylesheet
|-- styles_check.css                Style checking/support file
|-- lib/aq.js                       Arquero browser wrapper
|-- components/html/                Reusable HTML snippets
|-- components/images/              SVG/PNG assets
|-- functions/                      Shared renderer logic
|-- pages/                          Application screens
|-- queries/                        SQL query constants and wrappers
```

External browser libraries are generally imported from page HTML and accessed through globals such as `window.aq` and `window.Tabulator`. Local modules are ES modules.

## Pages

Current `App/src/pages/` folders:

```text
actualPrices
budgetManagement
budgetQtySetting
departmentLinkSkills
employeeLinkPositions
insertPage
masterParts
menu
menuDepartments
menuDepartmentsFinance
menuDepartmentShared
menuDepartmentsHR
menuDepartmentsMaintenance
menuDepartmentsOperations
menuDepartmentsPlantEngineering
menuDepartmentsProduction
menuDepartmentsProjectEngineering
menuDepartmentsPurchasing
menuDepartmentsQuality
menuParts
menuVolumes
partLinkPage
popUps
priceChanges
skillGroups
skills
vehicleLinkPage
vehicleLinkPageOneTable
volumesManagement
```

Most data pages follow this pattern:

```text
src/pages/<page>/
|-- index.html                      Page shell and script imports
|-- renderer.js                     Page bootstrap/orchestration
|-- tables_info.js                  Page table metadata/classes
|-- tables_states.js                Page state object creation
|-- table_behavior_profiles.js      Tabulator/callback behavior configuration
|-- grid_registry.js                Registry for Tabulator grid instances
|-- callbacks/                      Page-specific callbacks
|-- popup/ or popUp/                Popup-specific callbacks/hooks/binders
|-- graphs/                         Chart-specific callbacks/hooks when present
```

Menu pages are driven by `navigation_info.js`. Navigation entries map card IDs and/or sidebar IDs either to SPA-style content sections or to `targetURL` HTML pages.

Shared department menu behavior is in:

```text
App/src/pages/menuDepartmentShared/
|-- department_data.js
|-- department_page_renderer.js
|-- card_callbacks.js
|-- navigation_info.js
```

## Shared Renderer Logic

```text
App/src/functions/
|-- utils.js                        Result unwrapping, DOM event binding, DB/file helpers
|-- arquero_pipelines.js            Arquero transforms, filtering, table utilities
|-- tables_states.js                Factory for table state objects
|-- binders/                        DOM, menu, input, icon, history, window binders
|-- callbacks/actions/              UI/data actions such as render, load, commit, CRUD
|-- callbacks/tables/               Tabulator grid callbacks and binding
|-- callbacks/ui/                   Menu and table UI helpers
|-- operations/generation/          Operation object factories
|-- operations/application/         Applies operations to table state
|-- operations/computation/         Computes derived operation results
|-- operations/derivation/          Builds derived table views
|-- operations/query/               Converts operations to query params
|-- utilities/                      Type, render, table, history, hook, grid helpers
```

Important conventions:

- `tablesStates` contains base table data, `Init<tableId>` snapshots, undo/redo stacks, and an `op` operation buffer.
- `tableData` usually has `bases` and `views`. Base tables are stored in `tablesStates`; views are derived/rendered from base data.
- User edits are modeled as operation objects before rendering, history, and optional database commits.
- `grid_registry.js` files hold per-page Tabulator instances and expose `getGrid`, `setGrid`, `destroyGrid`, etc.
- `init_table_ui.js` applies toolbar/search/column-selector behavior after grids are rendered.

## Query Layer

```text
App/src/queries/
|-- SELECT/queries.js
|-- SELECT/queryWrappers.js
|-- INSERT/queries.js
|-- INSERT/queryWrappers.js
|-- UPDATE/queries.js
|-- UPDATE/queryWrapper.js
|-- DELETE/queries.js
|-- DELETE/queryWrappers.js
```

`queries.js` files hold SQL strings. `queryWrappers.js` or `queryWrapper.js` files validate and normalize inputs, then return:

```js
{ sql: "...", params: [...] }
```

`App/main/ipcHandlers/QueryHandler.js` also provides generic dynamic query builders for SELECT/INSERT/UPDATE/DELETE. It validates identifiers and parameterizes values. It refuses UPDATE/DELETE without a WHERE unless explicitly allowed.

Known query import issue: several current files reference folders that are not present under `App/src/queries/` in this checkout:

```text
App/src/queries/budgetScenarioLoads/*
App/src/queries/budgetScenarioOperations/*
App/src/queries/loadTables/*
```

These imports appear in budget/volumes/master-parts code and some tests. Verify whether those folders are missing, ignored, or expected from another branch before working in those areas.

## Configuration

```text
App/config_files/
|-- README.md                       Brief config notes
|-- app_info.json                   App metadata/config
|-- colorMappings.js                Color mapping config
|-- database_info.json              MySQL connection settings
|-- paths.json                      Absolute paths to project/config files
|-- tables_info.json                Table/link/alias metadata
|-- user_info.json                  User profile/config data
```

`paths.json` currently contains absolute Windows paths under `C:/Users/diego.SPLELAP133/Desktop/RRHH/App`. If the repo moves, update this file and any hard-coded path literals in code.

Do not paste database credentials into prompts, docs, tickets, or logs. `database_info.json` and some Python loader scripts contain connection details.

`tables_info.json` has top-level groups:

```text
tables
links
aliases
```

Renderer helpers use this file to infer table names, allowed columns, views, aliases, and relationships.

## Database And Data Model

The primary schema file is:

```text
Data/database/sql/databaseCreation.sql
```

Schema images live in:

```text
Data/database/schema/
|-- rrhhDatabaseSchema.png
|-- rrhhDatabaseSchemaPowerBI.png
```

Main tables in the current `Data/` schema:

- `plants`: plants/sites, keyed by `plantCode`.
- `employeeCategories`: employee category labels.
- `departments`: departments belonging to plants.
- `employees`: employee master data, keyed by `employeeId`; includes `username`.
- `positions`: job positions belonging to departments.
- `employeePositions`: many-to-many employee-position assignments.
- `skillGroups`: skill group labels.
- `skills`: individual skills belonging to skill groups.
- `departmentSkills`: required people per department/skill.
- `positionRequirements`: required score per position/skill.
- `scores`: employee skill score history.
- `hierarchy`: supervisor/supervised position relationships.
- `currentScores`: pointer to current score per employee/skill.

High-level relationship shape:

```text
plants -> departments -> positions -> employeePositions -> employees
skillGroups -> skills
departments + skills -> departmentSkills
positions + skills -> positionRequirements
positions -> hierarchy
employees + skills -> scores -> currentScores
```

Important constraints:

- `employeeId` is a `VARCHAR(7)`.
- Many numeric IDs are `INT AUTO_INCREMENT`.
- `score` and `requiredScore` are constrained to values from 0 through 4.
- Several foreign keys use `ON DELETE RESTRICT`; dependent rows often need to be removed first.
- Some update wrappers use MySQL `REPLACE INTO`, which has delete-and-insert semantics and can conflict with foreign keys.

## Data Folder

```text
Data/
|-- README.md
|-- database/sql/databaseCreation.sql
|-- database/schema/*.png
|-- excels/                         Normalized Excel inputs/outputs for DB loading
|-- positions/                      Position PDF docs grouped by department
|-- scripts/                        Python generators, loaders, helpers
|-- DatabaseInsertionScripts/        Older/alternate insertion scripts and source Excel files
|-- powerBI/rrhh.pbix               Power BI report
|-- tables.xlsx                     Root-level Excel data artifact
|-- puestos.zip                     Position-document archive
```

`Data/excels/` contains database-oriented spreadsheets such as:

```text
actualscores.xlsx
departments.xlsx
departmentskills.xlsx
employeecategories.xlsx
employeepositions.xlsx
employees.xlsx
hierarchy.xlsx
plants.xlsx
positionrequirements.xlsx
positions.xlsx
scores.xlsx
skillgroups.xlsx
skills.xlsx
tables.xlsx
```

`Data/positions/` contains PDFs by department. The README says these are uploaded to SharePoint and referenced by the app through direct HTML links. `Puestos/` at the repo root appears to be a second/older copy of similar position PDFs.

## Python Scripts

```text
Data/scripts/
|-- helpers/
|   |-- DBHelper.py                 MySQL helper and dynamic INSERT generation
|   |-- dataframes.py               Pandas dataframe helpers
|   |-- generics.py
|   |-- transformations.py
|-- loaders/
|   |-- main.py                     Orchestrates all database loaders
|   |-- plants.py
|   |-- employeeCategories.py
|   |-- departments.py
|   |-- employees.py
|   |-- positions.py
|   |-- skillGroups.py
|   |-- skills.py
|   |-- employeePositions.py
|   |-- departmentSkills.py
|   |-- positionRequirements.py
|   |-- scores.py
|   |-- hierarchy.py
|   |-- actualscores.py
|-- generators/
|   |-- departments/generator.py
|   |-- departmentskills/generator.py
|   |-- positionRequirements/generator.py
|   |-- scores/generator.py
|   |-- skillgroups/generator.py
|   |-- skills/generator.py
```

The loader orchestrator order is:

```text
plants
employeeCategories
departments
employees
positions
skillGroups
skills
employeePositions
departmentSkills
positionRequirements
scores
hierarchy
actualscores
```

Generators are intended to be run from `Data/scripts` as modules, for example:

```powershell
cd Data\scripts
python -m generators.departments.generator
```

A similar pattern should work for the loader orchestrator:

```powershell
cd Data\scripts
python -m loaders.main
```

Check each loader before running it. Some loader scripts contain hard-coded database connection dictionaries and old absolute `FILE_DIR` paths.

## Tests

```text
App/test/
|-- *_smoke.mjs                     Smoke checks for hooks, wrappers, query generation
|-- *_legacy_vs_*.mjs               Legacy vs optimized comparison checks
|-- *_check.mjs                     Consistency/replay checks
|-- ipcHandlers/                    IPC/database handler tests
```

Examples:

```powershell
cd App
node test/query_generate_sql_from_cfg_smoke.mjs
node test/class_recompute_smoke.mjs
node test/filter_search_legacy_vs_new.mjs
```

Some tests import the missing query folders listed above, so they may fail until those modules are restored or the imports are corrected.

## Common Change Recipes

Add or modify an Electron IPC API:

1. Add or update the channel constant in `App/preload/data.cjs`.
2. Expose a renderer function in `App/preload/preload.cjs`.
3. Register an `ipcMain.handle(...)` in `App/main.js`.
4. Put reusable main-process logic in `App/main/ipcHandlers/<Name>Handler.js`.
5. Return the standard `{ ok, data, error }` shape.

Add or modify a data page:

1. Work under `App/src/pages/<page>/`.
2. Update `index.html`, `renderer.js`, `tables_states.js`, `tables_info.js`, `table_behavior_profiles.js`, and `grid_registry.js` as needed.
3. Define base tables and derived views in the page `tableData` object.
4. Use shared callbacks/utilities from `App/src/functions/` where possible.
5. Wire navigation in the relevant `navigation_info.js`.

Add or modify a database table:

1. Update `Data/database/sql/databaseCreation.sql`.
2. Update `App/config_files/tables_info.json`.
3. Add or update SQL constants/wrappers in `App/src/queries/`.
4. Update Python generators/loaders if data is sourced from Excel.
5. Add or adjust smoke tests in `App/test/`.

Add a reusable renderer behavior:

1. Prefer `App/src/functions/utilities/` for small pure helpers.
2. Prefer `App/src/functions/callbacks/actions/` for user-triggered actions.
3. Prefer `App/src/functions/operations/` for operation creation/application/query conversion.
4. Keep page-specific code in the page folder if it only applies there.

## Watch-Outs For Agents

- The git worktree was already dirty when this guide was created. Do not reset or revert unrelated changes.
- Do not expose credentials from config files or Python loader scripts.
- Many paths are absolute and Windows-specific.
- There are checked-in generated/binary files: `.xlsx`, `.xlsm`, `.pdf`, `.pbix`, `.png`, `.zip`, and `__pycache__`. Avoid unnecessary churn in these.
- Some README files have mojibake/encoding artifacts. Preserve existing encoding unless intentionally cleaning docs.
- The root `databaseCreation.sql` and `Data/database/sql/databaseCreation.sql` differ materially.
- The existing `App/APP_STRUCTURE_SCHEMA.md` is useful but appears stale on the startup page and current page list.
- Query folders used by budget/volume code may be missing in this checkout.
- MySQL `REPLACE INTO` can behave like delete plus insert, which matters for tables with foreign keys.
- If adding frontend code, follow the existing pattern: HTML shell, ES module renderer, shared callbacks/utilities, page-local registries, and `window.api` for privileged operations.

## Suggested Handoff Prompt

When giving this repo to another agent, you can start with:

```text
Read AGENT_CODEBASE_GUIDE.md first. Then inspect the specific files related to the task. Preserve existing user changes, do not expose database credentials, and use the existing Electron/preload/window.api, tablesStates/tableData, query wrapper, and Python loader/generator patterns.
```
