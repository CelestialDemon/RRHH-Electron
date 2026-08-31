// helper that will be used from the main.js to get the access token
// auth/getAccessToken.js

import { PublicClientApplication } from "@azure/msal-node";
import electron from "electron";
import { unwrap, unwrapSync } from "../../src/functions/utils.js";
import { isNonEmptyString, isString, isNumeric, isObject } from "../../src/functions/utilities/type_utilities.js";

const { shell } = electron;

const fail = (functionName, msg) => ({ok: false, error: {message: `Error in ${functionName}: ${msg?? "Unknown error."}`}});
const failCatch = (functionName, msg) => ({ok: false, error: {message: `Error caught in ${functionName}: ${msg?? "Unknown error."}`}}); 

/**
 * Helper function to get an access token using MSAL.
 * @param {string} appId The application (client) ID.
 * @param {string} tenantId The Azure AD tenant ID.
 * @param {Array<string>} scopes The scopes for which the access token is requested.
 * @returns {Promise<{ok: boolean, data: Object}> || Promise<{ok: false, error: {message: String}}>} Result object containing the access token or an error message.
 * The result looks something like this: 
 * 
 * result = {
  accessToken: "eyJ0eXAiOiJKV1QiLCJhbGciOi...",
  idToken: "...",
  account: {
    username: "user@example.com",
    homeAccountId: "...",
    tenantId: "..."
  },
  scopes: [
    "Files.Read",
    "Sites.Read.All"
  ],
  expiresOn: Date,
  tokenType: "Bearer",
  // ...
}
 * 
*/
export async function getAccessToken({ appId, tenantId, scopes }) {
  const pca = new PublicClientApplication({
    auth: {
      clientId: appId,
      authority: `https://login.microsoftonline.com/${tenantId}`
    }
  });
  let result;
  try {
    result = await pca.acquireTokenInteractive({
        scopes,
        openBrowser: async (url) => {
          await shell.openExternal(url);
        }
    });
  }catch(err){
    return failCatch("getAccessToken", err?.message);
  };

  if (!isObject(result) || !isNonEmptyString(result.accessToken)) {
    return fail("getAccessToken", "Failed to acquire access token.");
  }

  return { ok: true, data: result }; 
};
