import {unwrap, unwrapSync} from '../../functions/utils.js'
import { renderAvatarToElement } from '../../functions/utilities/render_utilities.js';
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

// render avatar to the element with id 'avatar-container'
try{
    const {position, fullName, initials} = await unwrap(window.api.getEmployeeAvatarInfo());
    unwrapSync(renderAvatarToElement('user--avatar', initials, fullName, position));
}catch(err){
    console.error(`Error rendering avatar: ${err?.message ?? 'Unknown error'}`);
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
const positionRequirements = document.getElementById('position-requirements-manager--button');
const databaseManagementButton = document.getElementById('management-manager--button');
const competencesButton = document.getElementById('competences-manager--button');

// check if they are HTML Elements 
if (!(homeButton instanceof HTMLElement)){
    console.error("Home button not found or is not an HTML element.");
}
if (!(positionRequirements instanceof HTMLElement)){
    console.error("Position Requirements button not found or is not an HTML element.");
}
if (!(databaseManagementButton instanceof HTMLElement)){
    console.error("Management button not found or is not an HTML element.");
}   
if (!(competencesButton instanceof HTMLElement)){
    console.error("Competences button not found or is not an HTML element.");
}


// Variable with the id of each nav-item and the corresponding page to load.
// Since we are using the same sidebar for all the pages, we should toggle the hidden class to both the nav item and the 
// container with the cards of each page. `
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
