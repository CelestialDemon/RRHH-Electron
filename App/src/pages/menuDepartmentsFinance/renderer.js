import {unwrap, unwrapSync} from '../../functions/utils.js'
import { renderAvatarToElement } from '../../functions/utilities/render_utilities.js';
import * as typeUtilities from '../../functions/utilities/type_utilities.js';
import { navigationInfo } from './navigation_info.js';
import { bindCardMenuElements, bindSidebarElement, bindSidebarElementToURL } from '../../functions/binders/menu_binders.js';
import { bindThemeElement } from '../../functions/binders/icon_binders.js';
import { loadTheme } from '../../functions/utilities/theme_utilities.js';
import { iconsTheme } from '../theme.js';
import { pageReturnWithoutCommitChanges } from '../../functions/callbacks/actions/commit_callbacks.js';
import * as utils from '../../functions/utils.js';


// load the theme first
try{
    unwrapSync(loadTheme());
}catch(err){
    console.error(`Error loading the theme: ${err?.message ?? 'Unknown error'}`);
};


// Light mode dynamics
const darkIconId = "moon";
const lightIconId = "sun";

try{
    utils.unwrapSync(bindThemeElement(darkIconId, lightIconId, iconsTheme, 'hidden', 0)); 
    utils.unwrapSync(bindThemeElement(lightIconId, darkIconId, iconsTheme, 'hidden', 0)); 

  console.log("Theme icons are binded");

}catch(err){
  console.log(`Error binding the theme icons: ${err?.message ?? 'Unknown error'}`);
}; 


// get element id's
const homeButton = document.getElementById('home--button');
const employeesButton = document.getElementById('employees--button');
const positionRequirementsButton = document.getElementById('position-requirements--button');
const competencesButton = document.getElementById('competences--button');

// check if they are HTML Elements 
if (!(homeButton instanceof HTMLElement)){
    console.error("Home button not found or is not an HTML element.");
}
if (!(employeesButton instanceof HTMLElement)){
    console.error("Employees button not found or is not an HTML element.");
}
if (!(positionRequirementsButton instanceof HTMLElement)){
    console.error("Position requirements button not found or is not an HTML element.");
}   
if (!(competencesButton instanceof HTMLElement)){
    console.error("Competences button not found or is not an HTML element.");
}

// define the filepaths variable
let path = "C:/Users/diego.SPLELAP133/Desktop/RRHH/App/config_files/paths.json"; 
let filepaths; 
// read it 
try{
    filepaths = await unwrap(window.api.readJSON(path));
}catch(err){
    console.error("Error reading paths.json:", err);
}

// read the user info.
let userInfoPath = filepaths?.user_info_path;
let userInfo;
try{
    userInfo = await unwrap(window.api.readJSON(userInfoPath));
}catch(err){
    console.error("Error reading user_info.json:", err);
};

// de-structure the data
let {
    name, 
    surname, 
    initials, 
    position
} = userInfo || {};

// validate they are not undefined or null
if (name == null || surname == null || initials == null || position == null){
    console.error("User info is incomplete. Please check user_info.json");
}

// validate if they are valid strings
if (!typeUtilities.isString(name) || !typeUtilities.isString(surname) || !typeUtilities.isString(initials) || !typeUtilities.isString(position)){
    console.error("User info has invalid data types. Please check user_info.json");
}

// trim for safety
name = typeUtilities.isNonEmptyString(name) ? name.trim() : "";
surname = typeUtilities.isNonEmptyString(surname) ? surname.trim() : "";
initials = typeUtilities.isNonEmptyString(initials) ? initials.trim() : "";
position = typeUtilities.isNonEmptyString(position) ? position.trim() : "";

// check the lengths
if (name.length === 0 || surname.length === 0 || initials.length === 0 || position.length === 0){
    console.error("User info contains empty strings. Please check user_info.json");
}; 

// Variable with the id of each nav-item and the corresponding page to load.
// Since we are using the same sidebar for all the pages, we should toggle the hidden class to both the nav item and the 
// container with the cards of each page. `
try{
    unwrapSync(renderAvatarToElement("user--avatar", initials, `${name} ${surname}`, position));
}catch(err){
    console.log("Error in the navigation logic:", err);
}

const sidebarContainerId = "sidebarContainer";
const contentContainerId = "contentContainer";
const classNameSelected = "selected";
const classNameHidden = "hidden";

try{
    // unwrapSync(bindSidebarElement(sidebarContainerId, contentContainerId, navigationInfo, ['top-bar'], classNameSelected, classNameHidden));
    unwrapSync(bindSidebarElementToURL(sidebarContainerId, contentContainerId, navigationInfo)); 
    unwrapSync(bindCardMenuElements(sidebarContainerId, contentContainerId, navigationInfo, ['top-bar'], classNameSelected, classNameHidden));
}catch(err){
    console.error("Error in the navigation logic:", err);
}

