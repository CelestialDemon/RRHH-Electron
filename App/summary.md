# RRHH Skill Manager — Application Brief

## Purpose

RRHH Skill Manager is a Windows desktop application for managing employee and position data, viewing and updating competence matrices, and accessing position requirement documents. It is built with Electron and uses a MySQL-backed data layer. The UI is organized around three main areas: **Competences**, **Management**, and **Position Requirements**.

## Application structure

- **Electron shell (`main.js`)** — Starts the desktop window and opens the home page. It handles operating-system integration and routes renderer requests through IPC.
- **Preload bridge (`preload/`)** — Exposes the limited `window.api` interface used by pages to request database, file, dialog, identity, and Microsoft Graph operations.
- **Main-process handlers (`main/ipcHandlers/`)** — Implement database access and query operations, file handling, system functions, Microsoft authentication, and SharePoint/Microsoft Graph integration.
- **Renderer (`src/pages/`)** — HTML and JavaScript screens for the home page, the three modules, and their data-management pages.
- **Shared UI and data logic (`src/functions/`)** — Reusable navigation, table/grid behavior, callbacks, data transformations, rendering, and utilities.
- **Reusable components and assets (`src/components/`)** — Shared HTML fragments, icons, and images.
- **Libraries** — Arquero is used for tabular data transformations; Tabulator for interactive tables; ECharts for charts. The app also uses MySQL, spreadsheet, and Microsoft Graph libraries.

Typical data flow: a page requests data through `window.api`; the preload bridge forwards the request to Electron's main process; a handler reads or updates the database or a file service; the renderer formats and displays the result in a table, matrix, or chart.

## The three main modules

### 1. Competences

The Competences area offers two matrix views:

- **Department Matrix** — A plant- and department-oriented view of competences.
- **Global Matrix** — A broader view across plants and departments, useful for comparison.

The matrix functionality supports viewing and updating skill/competence scores and required scores. The code also includes employee score updates and a flexibility check, so managers can compare assessed skill levels with requirements. Skills and their department associations are maintained through Management.

### 2. Management (database table management)

Management provides screens for maintaining core records and relationships:

- **Core/master data:** employees, plants, skills, skill groups, employee categories, and positions.
- **Relationships:** department-to-skill links, employee-to-position assignments, and hierarchy/supervisor links.

The pages provide table viewing and, where supported, record insertion, editing, and deletion. Relationship pages support linking and unlinking records. The Management navigation route uses an access-validation callback.

### 3. Position Requirements

This area guides the user from a department list to position cards. Each position card shows configured key competencies and provides **View** and **Upload** actions for its requirement document. The document actions operate on PDF files through the Microsoft Graph/SharePoint integration.

The department and position catalogue currently configured in the app covers:

- Finance
- HR
- Maintenance
- Operations
- Plant Engineering
- Production
- Project Engineering
- Purchasing
- Quality

The app's UI calls these role documents “CVs”; in this flow, they are position requirement PDFs associated with job titles, not employee CV/resume records. The department catalogue, displayed competency bullets, and SharePoint file paths are configured in the renderer's department data.

## Data and presentation

- MySQL is the application's data store for records used by the management and competence workflows.
- Matrix and management screens present structured data in interactive tables; matrix pages can also provide visual comparisons.
- The position-requirement flow is backed by PDF files in SharePoint rather than being described here as an employee-CV repository.
- Database credentials, tenant settings, and other environment-specific values are intentionally omitted from this brief.

## Suggested directive-level presentation

Keep the presentation broad and outcome-focused. Explain that the app brings workforce master-data administration, competence visibility, and position requirement documents into one desktop tool. Avoid implementation detail unless it helps explain the operating model. Do not invent user counts, savings, adoption, automated scoring outcomes, or business KPIs; none are established by this brief.

### Copy-and-paste prompt for Claude Code

> Create a concise, executive-facing PowerPoint presentation for company leadership that broadly explains what the RRHH Skill Manager application can do. Use `App/summary.md` as the source of truth and inspect the app only if a detail needs verification.
>
> Audience: directive / senior leadership. Keep the deck non-technical, visually clean, and easy to present in a short meeting. Use a simple flow or diagram to show how the three areas fit together.
>
> Cover:
> 1. What the application is for and the workforce-management problem it addresses.
> 2. The three modules: Competences (department and global matrices, skill scores and requirements), Management (employee/position/skill master data and relationships), and Position Requirements (department-to-position navigation and PDF view/upload).
> 3. A high-level example of how a manager could move from organizational data to competence visibility to a position requirement document.
> 4. The value to leadership, stated as capabilities and potential benefits—not as measured results.
> 5. A brief closing slide summarizing the application’s scope.
>
> Use approximately 5–7 slides, with short titles, limited text, and clear visuals. Label the position documents accurately: in this application, “CVs” refers to position requirement PDFs, not employee resumes. Do not include credentials, employee data, configuration values, unverified metrics, or claims that the app automates decisions. Add brief speaker notes where useful and include a final source note referencing `App/summary.md`.
