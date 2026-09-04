import { unwrap, unwrapSync } from "../../functions/utils.js";
import { bindThemeElement } from "../../functions/binders/icon_binders.js";
import { bindCardMenuElements, bindSidebarElementToURL } from "../../functions/binders/menu_binders.js";
import { renderAvatarToElement } from "../../functions/utilities/render_utilities.js";
import { loadTheme } from "../../functions/utilities/theme_utilities.js";
import { isNonEmptyString } from "../../functions/utilities/type_utilities.js";
import { iconsTheme } from "../theme.js";
import { bindCardUploadButton, bindCardViewButton } from "./card_binder.js";
import { onClickDepartmentCard } from "./card_callbacks.js";
import { departmentData } from "./department_data.js";

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (character) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;",
}[character]));

const slugify = (value) => String(value)
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

const getPositionButtonId = (position, action) =>
  `${slugify(position.title)}--${action}-button`;

function renderDepartmentCard([, department]) {
  const positionChips = department.positions
    .map(({ title }) => `<span class="chip">${escapeHTML(title)}</span>`)
    .join("\n                  ");

  return `
            <article id="${slugify(department.name)}--card" class="card card--indigo">
              <div class="card__header">
                <div class="icon--wrapper">
                  <svg class="icon" aria-hidden="true">
                    <use href="${escapeHTML(department.icon)}"></use>
                  </svg>
                </div>
                <div class="title-badge--wrapper">
                  <h3 class="title__indigo">${escapeHTML(department.name)}</h3>
                  <span class="badge badge__indigo">Department</span>
                </div>
              </div>
              <div class="card__body">
                <p class="card__desc">${escapeHTML(department.description)}</p>
                <h6 class="card__label">Positions</h6>
                <div class="chips">
                  ${positionChips}
                </div>
              </div>
              <footer class="card__footer">
                <a class="card__link" href="#">Access this department <span aria-hidden="true">&rarr;</span></a>
              </footer>
            </article>`;
}

function renderPositionCard(position) {
  const competencyChips = position.features
    .map((feature) => `<span class="chip">${escapeHTML(feature)}</span>`)
    .join("\n                  ");
  const viewButton = position.viewButtonEnabled === true
    ? `<button id="${getPositionButtonId(position, "view")}" class="button card__action card__action--view" type="button" aria-label="View requirements for ${escapeHTML(position.title)}">View</button>`
    : "";
  const uploadButton = position.updateButtonEnabled === true
    ? `<button id="${getPositionButtonId(position, "upload")}" class="button card__action card__action--upload" type="button" aria-label="Upload requirements for ${escapeHTML(position.title)}">Upload</button>`
    : "";
  const footer = viewButton || uploadButton
    ? `<footer class="card__footer card__footer--actions">
                ${viewButton}
                ${uploadButton}
              </footer>`
    : "";

  return `
            <article id="${slugify(position.title)}--card" class="card card--indigo card--no-icon card--position">
              <div class="card__header">
                <div class="title-badge--wrapper">
                  <h3 class="title__indigo">${escapeHTML(position.title)}</h3>
                  <span class="badge badge__indigo">Position</span>
                </div>
              </div>
              <div class="card__body">
                <h6 class="card__label">Key Competencies</h6>
                <div class="chips">
                  ${competencyChips}
                </div>
              </div>
              ${footer}
            </article>`;
}

function renderDepartmentMenu() {
  const cardsContainer = document.getElementById("department-cards");
  if (!(cardsContainer instanceof HTMLElement)) {
    console.error("Department card container not found.");
    return [];
  }

  const departments = Object.entries(departmentData.departments);
  cardsContainer.innerHTML = departments.map(renderDepartmentCard).join("\n");

  return departments.map(([departmentKey, department]) => ({
    cardId: `${slugify(department.name)}--card`,
    targetURL: department.targetURL,
    callback: onClickDepartmentCard,
    callbackArgs: [{
      departmentKey,
      departmentName: department.name,
    }],
  }));
}

function renderDepartmentPositions() {
  const departmentKey = document.body?.dataset?.departmentKey;
  const department = departmentData.departments[departmentKey];

  if (!department) {
    console.error(`No department data found for key "${departmentKey}".`);
    return null;
  }

  const menuContainer = document.getElementById("menu--department");
  if (menuContainer instanceof HTMLElement) {
    menuContainer.id = `menu--${slugify(department.name)}`;
  }

  const subtitle = document.getElementById("department-subtitle");
  if (subtitle instanceof HTMLElement) {
    subtitle.textContent = `Choose the position in the ${department.subtitleDepartmentName} department whose requirements you want to search`;
  }

  const cardsContainer = document.getElementById("position-cards");
  if (!(cardsContainer instanceof HTMLElement)) {
    console.error("Position card container not found.");
    return null;
  }

  cardsContainer.innerHTML = department.positions.map(renderPositionCard).join("\n");
  return department;
}

function bindPositionCardButtons(department) {
  if (!department) return;

  for (const position of department.positions) {
    try {
      if (position.viewButtonEnabled === true) {
        unwrapSync(bindCardViewButton(
          getPositionButtonId(position, "view"),
          departmentData.SharePointDriveInfo,
          position.sharepointFilepath,
        ));
      }
      if (position.updateButtonEnabled === true) {
        unwrapSync(bindCardUploadButton(
          getPositionButtonId(position, "upload"),
          departmentData.SharePointDriveInfo,
          position.sharepointFilepath,
        ));
      }
    } catch (err) {
      console.error(`Error binding buttons for position "${position.title}": ${err?.message ?? "Unknown error"}`);
    }
  }
}

async function loadUserInfo() {
  const path = "C:/Users/diego.SPLELAP133/Desktop/RRHH/App/config_files/paths.json";
  const filepaths = await unwrap(window.api.readJSON(path));
  return unwrap(window.api.readJSON(filepaths?.user_info_path));
}

async function initializeSharedPage(navigationInfo, cardNavigationInfo = []) {
  try {
    unwrapSync(loadTheme());
  } catch (err) {
    console.error(`Error loading the theme: ${err?.message ?? "Unknown error"}`);
  }

  try {
    unwrapSync(bindThemeElement("moon", "sun", iconsTheme, "hidden", 0));
    unwrapSync(bindThemeElement("sun", "moon", iconsTheme, "hidden", 0));
  } catch (err) {
    console.error(`Error binding the theme icons: ${err?.message ?? "Unknown error"}`);
  }

  for (const elementId of [
    "home--button",
    "competences-manager--button",
    "management-manager--button",
    "position-requirements-manager--button",
  ]) {
    if (!(document.getElementById(elementId) instanceof HTMLElement)) {
      console.error(`${elementId} not found or is not an HTML element.`);
    }
  }

  try {
    const userInfo = await loadUserInfo();
    const { name, surname, initials, position } = userInfo || {};
    if (![name, surname, initials, position].every(isNonEmptyString)) {
      console.error("User info is incomplete or invalid. Please check user_info.json");
    } else {
      unwrapSync(renderAvatarToElement(
        "user--avatar",
        initials.trim(),
        `${name.trim()} ${surname.trim()}`,
        position.trim(),
      ));
    }
  } catch (err) {
    console.error(`Error rendering the user avatar: ${err?.message ?? "Unknown error"}`);
  }

  try {
    unwrapSync(bindSidebarElementToURL("sidebarContainer", "contentContainer", navigationInfo));
    unwrapSync(bindCardMenuElements(
      "sidebarContainer",
      "contentContainer",
      [...navigationInfo, ...cardNavigationInfo],
      ["top-bar"],
      "selected",
      "hidden",
    ));
  } catch (err) {
    console.error(`Error in the navigation logic: ${err?.message ?? "Unknown error"}`);
  }
}

export async function initDepartmentsPage(navigationInfo) {
  const departmentNavigationInfo = renderDepartmentMenu();
  await initializeSharedPage(navigationInfo, departmentNavigationInfo);
}

export async function initDepartmentPositionsPage(navigationInfo) {
  const department = renderDepartmentPositions();
  bindPositionCardButtons(department);
  await initializeSharedPage(navigationInfo);
}
