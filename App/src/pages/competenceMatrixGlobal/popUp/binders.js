import { isObject, isNonEmptyString } from "../../../functions/utilities/type_utilities.js";
import { fail, failCatch } from "../../../functions/utils.js";

function normalizeClassList(value, fallback = ["hidden"]) {
    if (Array.isArray(value)) {
        const normalized = value
            .filter(isNonEmptyString)
            .map((className) => className.trim());
        return normalized.length > 0 ? normalized : fallback;
    }

    if (isNonEmptyString(value)) return [value.trim()];
    return fallback;
}

function getPopupHiddenClasses(cfg) {
    const dynamics = isObject(cfg?.dynamics) ? cfg.dynamics : {};
    const popupDynamics = isObject(dynamics.popup) ? dynamics.popup : {};
    const formularyDynamics = isObject(dynamics.formulary) ? dynamics.formulary : {};

    const classCandidate = popupDynamics.click?.toggleClasses
        ?? popupDynamics.toggleClasses
        ?? formularyDynamics.click?.toggleClasses
        ?? formularyDynamics.toggleClasses
        ?? dynamics.hiddenClass;

    return normalizeClassList(classCandidate, ["hidden"]);
};


/**
 * Function to bind on the click of an icon to close the popup by adding its hidden classes.
 * @param {string} sourceElementId id of the element that triggers the close action on the click.
 * @param {string} containerId id of the element whose hidden class will be added.
 * @param {object} cfg configuration object containing dynamics for the popup.
 */
export function bindClosePopupOnClick(sourceElementId, containerId, cfg = {}){ 
    // define the function
    const functionName = 'bindClosePopupOnClick';

    // validate input 
    if (!isNonEmptyString(sourceElementId)) fail(functionName, 'Invalid sourceElementId');
    if (!isNonEmptyString(containerId)) fail(functionName, 'Invalid containerId');

    // trim for safety
    sourceElementId = sourceElementId.trim();
    containerId = containerId.trim();

    // resolve the classes 
    const hiddenClasses = getPopupHiddenClasses(cfg);
    const sourceElement = document.getElementById(sourceElementId);
    const containerElement = document.getElementById(containerId);

    if (!sourceElement) fail(functionName, `Source element with id "${sourceElementId}" not found`);
    if (!containerElement) fail(functionName, `Container element with id "${containerId}" not found`);

    // hide the popup on click
    sourceElement.addEventListener('click', () => {
        try{
            for (const hiddenClass of hiddenClasses) {
                containerElement.classList.add(hiddenClass);
            }
        }catch(e){
            failCatch(functionName, `Error toggling hidden classes: ${e.message}`);
            // here I could add a binder
        }
    });

    return {ok: true}; 

}; 
