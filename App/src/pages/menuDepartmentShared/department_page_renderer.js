import { unwrap, unwrapSync } from '../../functions/utils.js';
import { renderAvatarToElement } from '../../functions/utilities/render_utilities.js';
import { bindCardMenuElements, bindSidebarElementToURL } from '../../functions/binders/menu_binders.js';
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from '../theme.js';
import { departmentPages } from './department_data.js';

const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
}[char]));

const slugify = (value) => String(value)
  .toLowerCase()
  .replace(/&/g, " and ")
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "");

function renderPositionCard(position) {
  const cardId = `${slugify(position.title)}--card`;
  const chips = position.features
    .map((feature) => `<span class="chip">${escapeHTML(feature)}</span>`)
    .join("\n                  ");

  return `
            <article id="${cardId}" class="card card--indigo card--no-icon">
              <div class="card__header">
                <div class="title-badge--wrapper">
                  <h3 class="title__indigo">${escapeHTML(position.title)}</h3>
                  <span class="badge badge__indigo">Position</span>
                </div>
              </div>
              <div class="card__body">
                <h6 class="card__label">Key Competencies</h6>
                <div class="chips">
                  ${chips}
                </div>
              </div>
              <footer class="card__footer">
                <a class="card__link" href="#">View requirements <span aria-hidden="true">&rarr;</span></a>
              </footer>
            </article>`;
}

function buildPositionCardNavigationInfo(department) {
  return department.positions.map((position) => {
    const navItem = {
      cardId: `${slugify(position.title)}--card`,
      callback: position.callback,
      callbackArgs: position.callbackArgs,
      callbackKey: position.callbackKey
    };

    if (typeof position.targetURL === "string" && position.targetURL.trim().length > 0) {
      navItem.targetURL = position.targetURL;
    }

    return navItem;
  });
}

function renderDepartmentCards() {
  const departmentKey = document.body?.dataset?.departmentKey;
  const department = departmentPages[departmentKey];

  if (!department) {
    console.error(`No department data found for key "${departmentKey}".`);
    return [];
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
    return [];
  }

  cardsContainer.innerHTML = department.positions.map(renderPositionCard).join("\n");
  return buildPositionCardNavigationInfo(department);
}

async function loadUserInfo() {
  const path = "C:/Users/diego.SPLELAP133/Desktop/RRHH/App/config_files/paths.json";
  const filepaths = await unwrap(window.api.readJSON(path));
  return unwrap(window.api.readJSON(filepaths?.user_info_path));
}

function validateSidebarElements() {
  const requiredElementIds = [
    "home--button",
    "employees--button",
    "position-requirements--button",
    "competences--button"
  ];

  for (const elementId of requiredElementIds) {
    const element = document.getElementById(elementId);
    if (!(element instanceof HTMLElement)) {
      console.error(`${elementId} not found or is not an HTML element.`);
    }
  }
}

export async function initDepartmentPositionsPage(navigationInfo) {
  try {
    unwrapSync(loadTheme());
  } catch (err) {
    console.error(`Error loading the theme: ${err?.message ?? "Unknown error"}`);
  }

  try {
    unwrapSync(bindThemeElement("moon", "sun", iconsTheme, "hidden", 0));
    unwrapSync(bindThemeElement("sun", "moon", iconsTheme, "hidden", 0));
    console.log("Theme icons are binded");
  } catch (err) {
    console.log(`Error binding the theme icons: ${err?.message ?? "Unknown error"}`);
  }

  const positionNavigationInfo = renderDepartmentCards();
  validateSidebarElements();

  let userInfo;
  try {
    userInfo = await loadUserInfo();
  } catch (err) {
    console.error("Error reading user_info.json:", err);
  }

  let {
    name,
    surname,
    initials,
    position
  } = userInfo || {};

  if (!name || !surname || !initials || !position) {
    console.error("User info is incomplete. Please check user_info.json");
  }

  if (typeof name !== "string" || typeof surname !== "string" || typeof initials !== "string" || typeof position !== "string") {
    console.error("User info has invalid data types. Please check user_info.json");
  }

  name = typeof name === "string" ? name.trim() : "";
  surname = typeof surname === "string" ? surname.trim() : "";
  initials = typeof initials === "string" ? initials.trim() : "";
  position = typeof position === "string" ? position.trim() : "";

  if (name.length === 0 || surname.length === 0 || initials.length === 0 || position.length === 0) {
    console.error("User info contains empty strings. Please check user_info.json");
  }

  try {
    unwrapSync(renderAvatarToElement("user--avatar", initials, `${name} ${surname}`, position));
  } catch (err) {
    console.log("Error rendering the user avatar:", err);
  }

  try {
    unwrapSync(bindSidebarElementToURL("sidebarContainer", "contentContainer", navigationInfo));
    unwrapSync(bindCardMenuElements("sidebarContainer", "contentContainer", [...navigationInfo, ...positionNavigationInfo], ["top-bar"], "selected", "hidden"));
  } catch (err) {
    console.error("Error in the navigation logic:", err);
  }
}
