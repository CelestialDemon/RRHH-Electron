// module to have a global source of truth for the theme of the app, so that it can be easily changed in any of the pages and remain
// constant for the rest of them. 

// actualy theme constant
export let actualTheme = "dark"; 

// possible themes that can be there
export const validThemes = new Set(['light', 'dark']);

// object with the id of the icons as the key and the theme they represent as the value.
export const iconsTheme = {
    "sun": "light",
    "moon": "dark"
};


/**
 * Setter function to mutate the actualThem from other modules.
 * 
 * @param {string} theme theme we want to change the theme to.
 * @return {{ok: true} | {ok: false, error: {message: string}}} standard response to unwrap with Sync.
 */
export function setActualTheme(theme) {
    // helper for fail return
    const fail = (msg) => ({ok: false, error: {message: `Error in [setActualTheme]: ${msg ?? `Error setting actual theme for theme ${theme}.`}`}});
    // check the theme
    if (!theme || typeof theme !== "string") return fail(`theme must be a valid string`);
    // trim for safety
    theme = theme.trim();
    // check the length 
    if (theme.length === 0) return fail(`theme must be a valid string`);

    // set the new value to the global variable.
    actualTheme = theme;

    return {ok: true };
}

