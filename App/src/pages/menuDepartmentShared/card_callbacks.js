import { unwrap, fail, failCatch } from "../../functions/utils.js";
import { isFileBuffer, isObject, isNonEmptyString } from "../../functions/utilities/type_utilities.js";

const MICROSOFT_GRAPH_RESUMABLE_UPLOAD_THRESHOLD_BYTES = 10 * 1024 * 1024;

/**
 * Opens the SharePoint DriveItem associated with a card in the default browser.
 *
 * @param {Event} e Mouse event.
 * @param {Object} args SharePoint item location.
 * @param {string} args.siteURL The URL of the SharePoint site.
 * @param {string} args.driveName The name of the drive.
 * @param {string} args.filepath The path to the file within the drive.
 * @returns {Promise<{ok: true, data: {webURL: string}} | {ok: false, error: {message: string}}>} Standard async result.
 */
export async function onClickCardViewButton(e, args = {}) {
  const functionName = "onClickCardViewButton";

  if (typeof e?.preventDefault === "function") e.preventDefault();
  if (typeof e?.stopPropagation === "function") e.stopPropagation();

  let {
    siteURL,
    driveName,
    filepath
  } = isObject(args) ? args : {};

  if (!isNonEmptyString(siteURL)) return fail(functionName, "siteURL should be a non-empty string");
  if (!isNonEmptyString(driveName)) return fail(functionName, "driveName should be a non-empty string");
  if (!isNonEmptyString(filepath)) return fail(functionName, "filepath should be a non-empty string");

  siteURL = siteURL.trim();
  driveName = driveName.trim();
  filepath = filepath.trim();

  try {
    const resultItem = await unwrap(
      window.api.getDriveItemByLocation(siteURL, driveName, filepath)
    );
    if (!isObject(resultItem)) {
      return fail(functionName, "Failed to get a valid result item");
    }
    if (!isNonEmptyString(resultItem.webUrl)) {
      return fail(functionName, "Failed to get a valid web URL");
    }

    let parsedWebURL;
    try {
      parsedWebURL = new URL(resultItem.webUrl.trim());
    } catch {
      return fail(functionName, "Microsoft Graph returned an invalid web URL");
    }

    if (parsedWebURL.protocol !== "https:") {
      return fail(functionName, "Microsoft Graph web URL must use HTTPS");
    }

    // we should call the main API in order to open that out.
    const webURL = parsedWebURL.href;
    await unwrap(window.api.openExternal(webURL));

    return { ok: true, data: { webURL } };
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }
};


/**
 * Callback function to get the file and make the upload.
 * @param {Event} e
 * @param {Object} args object that contains the paremeters inside.
 * @param {string} args.siteURL The URL of the SharePoint site.
 * @param {string} args.driveName The name of the drive within the site.
 * @param {string} args.filepath The path to the file within the drive.
 * @returns {Promise<{ok: true, data: Object} | {ok: false, error: {message: string}}>} Standard upload result.
 */
export async function onClickCardUploadButton(e, args = {}) {
  // define the functionName
  const functionName = "onClickCardUploadButton";

  if (typeof e?.preventDefault === "function") e.preventDefault();
  if (typeof e?.stopPropagation === "function") e.stopPropagation();

  let {
    siteURL,
    driveName,
    filepath
  } = isObject(args) ? args : {};

  if (!isNonEmptyString(siteURL)) return fail(functionName, "siteURL should be a non-empty string");
  if (!isNonEmptyString(driveName)) return fail(functionName, "driveName should be a non-empty string");
  if (!isNonEmptyString(filepath)) return fail(functionName, "filepath should be a non-empty string");

  siteURL = siteURL.trim();
  driveName = driveName.trim();
  filepath = filepath.trim();

  let localFilepath;
  // should open a dialog with the user to search for the .pdf file-extension.
  try {
    const pickResult = await window.api.pickFile("pdf");
    if (!pickResult?.ok) {
      const pickError = typeof pickResult?.error === "string"
        ? pickResult.error
        : pickResult?.error?.message;
      if (typeof pickError === "string" && /cancel/i.test(pickError)) {
        return {ok: true, data: {cancelled: true}};
      }
      return fail(functionName, pickError ?? "Failed to select a PDF file");
    }

    localFilepath = pickResult.data;
    if (!isNonEmptyString(localFilepath)) return fail(functionName, "No file selected");
    localFilepath = localFilepath.trim();
    if (!localFilepath.toLowerCase().endsWith(".pdf")) return fail(functionName, "Selected file is not a PDF");
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown file-selection error.");
  }

  // Read the PDF once; byteLength is also the authoritative file size.
  let fileBuffer;

  try {
    fileBuffer = await unwrap(window.api.readPDF(localFilepath));
    if (!isFileBuffer(fileBuffer) || fileBuffer.byteLength <= 0) {
      return fail(functionName, "Failed to read non-empty PDF data");
    }
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }

  // Resolve the existing destination item and obtain its parent drive ID.
  let driveId;
  try {
    const driveItem = await unwrap(
      window.api.getDriveItemByLocation(siteURL, driveName, filepath)
    );
    if (!isObject(driveItem)) {
      return fail(functionName, "Failed to get a valid result item");
    }
    if (!isNonEmptyString(driveItem.parentReference?.driveId)) {
      return fail(functionName, "Microsoft Graph did not return a valid drive ID");
    }

    driveId = driveItem.parentReference.driveId.trim();
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }

  // Use a direct upload for smaller files and a resumable session for larger files.
  try {
    const useUploadSession = fileBuffer.byteLength > MICROSOFT_GRAPH_RESUMABLE_UPLOAD_THRESHOLD_BYTES;
    const uploadResult = await unwrap(useUploadSession
      ? window.api.createUploadSessionForDriveItem(driveId, filepath, fileBuffer)
      : window.api.putDriveItemByPath(driveId, filepath, fileBuffer));

    return {
      ok: true,
      data: {
        ...uploadResult,
        uploadMethod: useUploadSession ? "uploadSession" : "direct",
      },
    };
  } catch (err) {
    return failCatch(functionName, err?.message ?? "Unknown error.");
  }
}





export function onClickDepartmentCard(e, departmentContext = {}) {
  if (typeof e?.preventDefault === "function") e.preventDefault();

  const {
    departmentKey = "",
    departmentName = ""
  } = departmentContext || {};

  console.log("Department card selected:", {
    departmentKey,
    departmentName
  });

  return {
    ok: true,
    data: {
      departmentKey,
      departmentName
    }
  };
}

export function onClickPositionRequirementsCard(e, positionContext = {}) {
  if (typeof e?.preventDefault === "function") e.preventDefault();

  const {
    departmentKey = "",
    departmentName = "",
    positionTitle = ""
  } = positionContext || {};

  console.log("Position requirements card selected:", {
    departmentKey,
    departmentName,
    positionTitle
  });

  return {
    ok: true,
    data: {
      departmentKey,
      departmentName,
      positionTitle
    }
  };
}
