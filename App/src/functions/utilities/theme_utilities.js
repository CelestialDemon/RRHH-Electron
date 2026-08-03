// helpers to state the theme in the correct way.
const KEY = "theme";

// import the unwrap helpers
import { unwrapSync, unwrap } from "../utils.js";
// import the valid themes from theme.js of the pages
import { actualTheme, setActualTheme, validThemes } from "../../../src/pages/theme.js";

/**
 * Function to get the them from localStorage, if it is not there, it will return the default theme (light).
 * @returns {String} the current theme of the app. 
 */
export function getThemeFromLocalStorage() {
    // get the them from the localStorage.
    const theme = localStorage.getItem(KEY) || actualTheme;
    // check the theme
    if (!validThemes.has(theme)) {
        return "light";
    }
    return theme;
}


/**
 * Function to set the theme to another one. 
 * @param {String} theme theme we want to set. 
 * @return {{ok: true} || {ok: false, error: {message: String}}} standard response object.
 */
export function setTheme(theme) {
    // helper for the fail
    const fail = (msg) => ({ok: false, error: {message: `Error in [setTheme] ${msg ?? 'Unknown error'}`}});
    // guard theme 
    if (!theme || typeof theme !== "string") return fail("'theme' must be a non-empty string");
    // trim for safety
    theme = theme.trim();
    // check the length
    if (theme.length === 0) return fail("'theme' must be a non-empty string");

    // check if the theme is a valid theme 
    if (!validThemes.has(theme)) {
        return fail(`'${theme}' is not a valid theme, it must be contained in the set of valid themes of 'theme.js'`);
    };

    // try to set the theme.
    try{
        // set the theme in the localStorage.
        localStorage.setItem(KEY, theme);
        // set the theme in the document, applied to the CSS.
        document.documentElement.dataset.theme = theme; // or setAttribute("data-theme", theme)
        // set it on the global variable common for all of the pages. 
        unwrapSync(setActualTheme(theme));
    }catch(e){
        return {
            ok: false, 
            error: {
                message: `Error caught in [setTheme]: ${e.message || 'Unknown error'}`
            }
        }; 
    }; 

    return {ok: true};
}

    
/**
 * Function to be used at the beginning of the .js modules loaded by the HMTML pages.
 * Function loads the actual theme value intot he page using the setTheme function.
 * 
 * Function directly reads the global variable 'actualTheme' from the 'theme.js' module.
 * 
 * @return {{ok: true} || {ok: false, error: {message: String}}} standard response object.
 */
export function loadTheme() {
    try{
        const theme = getThemeFromLocalStorage();
        unwrapSync(setTheme(theme));
    }catch(err){
        return {
            ok: false, 
            error: {
                message: `Error caught in [loadTheme]: ${err.message || 'Unknown error'}`
            }
        };
    };

    return {ok: true};
}
