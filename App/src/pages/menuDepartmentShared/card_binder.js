import { fail, unwrapEventListenerCallback } from "../../functions/utils.js";
import { isNonEmptyString, isObject } from "../../functions/utilities/type_utilities.js";
import {
  onClickCardUploadButton,
  onClickCardViewButton,
} from "./card_callbacks.js";

function bindCardActionButton(
  buttonId,
  SharePointDriveInfo,
  sharepointFilepath,
  callback,
  boundAttribute,
  functionName,
) {
  if (!isNonEmptyString(buttonId)) {
    return fail(functionName, "buttonId should be a non-empty string");
  }
  if (!isObject(SharePointDriveInfo)) {
    return fail(functionName, "SharePointDriveInfo should be an object");
  }

  const { siteURL, driveName } = SharePointDriveInfo;
  if (!isNonEmptyString(siteURL)) {
    return fail(functionName, "SharePointDriveInfo.siteURL should be a non-empty string");
  }
  if (!isNonEmptyString(driveName)) {
    return fail(functionName, "SharePointDriveInfo.driveName should be a non-empty string");
  }
  if (!isNonEmptyString(sharepointFilepath)) {
    return fail(functionName, "sharepointFilepath should be a non-empty string");
  }

  buttonId = buttonId.trim();
  const button = document.getElementById(buttonId);
  if (!(button instanceof HTMLElement)) {
    return fail(functionName, `No HTML element found with id "${buttonId}"`);
  }
  if (button.getAttribute(boundAttribute) === "true") return { ok: true };

  const callbackArgs = {
    siteURL: siteURL.trim(),
    driveName: driveName.trim(),
    filepath: sharepointFilepath.trim(),
  };

  button.setAttribute(boundAttribute, "true");
  button.addEventListener("click", async (event) => {
    try {
      await unwrapEventListenerCallback(callback(event, callbackArgs));
    } catch (err) {
      console.error(`Error caught in [${functionName}]: ${err?.message ?? "Unknown error"}`);
    }
  });

  return { ok: true };
}

/** Bind a position card's upload button to its SharePoint PDF. */
export function bindCardUploadButton(buttonId, SharePointDriveInfo, sharepointFilepath) {
  return bindCardActionButton(
    buttonId,
    SharePointDriveInfo,
    sharepointFilepath,
    onClickCardUploadButton,
    "data-card-upload-button-bound",
    "bindCardUploadButton",
  );
}

/** Bind a position card's view button to its SharePoint PDF. */
export function bindCardViewButton(buttonId, SharePointDriveInfo, sharepointFilepath) {
  return bindCardActionButton(
    buttonId,
    SharePointDriveInfo,
    sharepointFilepath,
    onClickCardViewButton,
    "data-card-view-button-bound",
    "bindCardViewButton",
  );
}
