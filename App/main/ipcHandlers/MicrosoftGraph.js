import { isMicrosoftGraphClient, isNonEmptyString, isObject } from "../../src/functions/utilities/type_utilities.js";
import { fail, failCatch } from "../../src/functions/utils.js";
import { Client } from "@microsoft/microsoft-graph-client";


/**
 * Creates a Microsoft Graph SDK client whose authentication provider supplies
 * the given bearer token.
 * @param {string} accessToken Non-empty Microsoft Graph access token.
 * @returns {{ok: true, data: import("@microsoft/microsoft-graph-client").Client} | {ok: false, error: {message: string}}} Standard result containing the client.
 */
export function createGraphClient(accessToken) {
    const functionName = "createGraphClient";

    if (!isNonEmptyString(accessToken)) {
        return fail(functionName, "accessToken must be a non-empty string");
    }
    accessToken = accessToken.trim();

    try {
        const client = Client.init({
            authProvider: (done) => {
                done(null, accessToken);
            },
        });
        return { ok: true, data: client };
    } catch (error) {
        return failCatch(functionName, error?.message);
    }
}

/**
 * Encodes user-controlled Microsoft Graph path segments without encoding the
 * slash separators between them.
 * @param {string} pathValue Relative drive or site path.
 * @returns {string} Canonical percent-encoded path.
 */
function encodeGraphPath(pathValue) {
    return pathValue
        .replaceAll("\\", "/")
        .split("/")
        .filter((segment) => segment.length > 0)
        .map((segment) => {
            try {
                return encodeURIComponent(decodeURIComponent(segment));
            } catch {
                return encodeURIComponent(segment);
            }
        })
        .join("/");
}


/**
 * Resolves a SharePoint site ID from its HTTPS site URL.
 * @param {import("@microsoft/microsoft-graph-client").Client} client Microsoft Graph client instance.
 * @param {string} siteURL HTTPS URL of the SharePoint site.
 * @returns {Promise<{ok: true, data: string} | {ok: false, error: {message: string}}>} Standard result containing the site ID.
 */
export async function getSiteId(client, siteURL) {
    const functionName = "getSiteId";

    if (!isMicrosoftGraphClient(client, Client)) {
        return fail(functionName, "client must be a valid Microsoft Graph client instance");
    }
    if (!isNonEmptyString(siteURL)) {
        return fail(functionName, "siteURL must be a non-empty string");
    }

    let parsedSiteURL;
    try {
        parsedSiteURL = new URL(siteURL.trim());
    } catch {
        return fail(functionName, "siteURL must be a valid HTTPS URL");
    }

    if (parsedSiteURL.protocol !== "https:" || !isNonEmptyString(parsedSiteURL.hostname)) {
        return fail(functionName, "siteURL must be a valid HTTPS URL");
    }

    const relativePath = encodeGraphPath(parsedSiteURL.pathname);
    const endpoint = relativePath
        ? `/sites/${parsedSiteURL.hostname}:/${relativePath}`
        : `/sites/${parsedSiteURL.hostname}`;

    try{
        const site = await client.api(endpoint).select("id").get();
        if (!isObject(site) || !isNonEmptyString(site.id)) {
            return fail(functionName, "Microsoft Graph did not return a valid site ID");
        }
        return { ok: true, data: site.id.trim() };
    } catch (error) {
        return failCatch(functionName, error?.message);
    }
}


/**
 * Lists the drives available on a SharePoint site. Only each drive's `id` and
 * `name` fields are requested from Microsoft Graph.
 * @param {import("@microsoft/microsoft-graph-client").Client} client Microsoft Graph client instance.
 * @param {string} siteId Microsoft Graph ID of the SharePoint site.
 * @returns {Promise<{ok: true, data: Array<{id: string, name: string}>} | {ok: false, error: {message: string}}>} Standard result containing the drives array.
 */
export async function getDrives(client, siteId) {
    const functionName = "getDrives";

    if (!isMicrosoftGraphClient(client, Client)) {
        return fail(functionName, "client must be a valid Microsoft Graph client instance");
    }
    if (!isNonEmptyString(siteId)) {
        return fail(functionName, "siteId must be a non-empty string");
    }
    siteId = siteId.trim();

    try {
        const drives = await client.api(`/sites/${siteId}/drives`).select(["id", "name"]).get();
        if (!isObject(drives) || !Array.isArray(drives.value)) {
            return fail(functionName, "Microsoft Graph did not return a valid drives collection");
        }
        return { ok: true, data: drives.value };
    } catch (error) {
        return failCatch(functionName, error?.message);
    }
}


/**
 * Finds a drive by its exact name in an existing drives array.
 * @param {Array<{id?: string, name?: string}>} drives Drive objects to search.
 * @param {string} driveName Exact drive name to find. Surrounding whitespace is ignored.
 * @returns {{ok: true, data: string} | {ok: false, error: {message: string}}} Standard result containing the drive ID.
 */
export function getDriveIdByNameFromDrives(drives, driveName) {
    const functionName = "getDriveIdByNameFromDrives";

    if (!Array.isArray(drives)) {
        return fail(functionName, "drives must be an array");
    }
    if (!isNonEmptyString(driveName)) {
        return fail(functionName, "driveName must be a non-empty string");
    }
    driveName = driveName.trim();

    const drive = drives.find(
        (candidate) => isObject(candidate) && candidate.name === driveName,
    );
    if (!isObject(drive) || !isNonEmptyString(drive.id)) {
        return fail(functionName, "Drive with the specified name not found");
    }
    return { ok: true, data: drive.id.trim() };
}


/**
 * Resolves a drive ID by listing a SharePoint site's drives and matching the
 * requested exact drive name.
 * @param {import("@microsoft/microsoft-graph-client").Client} client Microsoft Graph client instance.
 * @param {string} siteId Microsoft Graph ID of the SharePoint site.
 * @param {string} driveName Exact drive name to find.
 * @returns {Promise<{ok: true, data: string} | {ok: false, error: {message: string}}>} Standard result containing the drive ID.
 */
export async function getDriveIdByName(client, siteId, driveName) { 
    const functionName = "getDriveIdByName";
    if (!isMicrosoftGraphClient(client, Client)) {
        return fail(functionName, "client must be a valid Microsoft Graph client instance");
    }
    if (!isNonEmptyString(siteId)) {
        return fail(functionName, "siteId must be a non-empty string");
    }
    if (!isNonEmptyString(driveName)) {
        return fail(functionName, "driveName must be a non-empty string");
    }

    siteId = siteId.trim();
    driveName = driveName.trim();

    const drivesResult = await getDrives(client, siteId);
    if (!drivesResult.ok) {
        return drivesResult;
    }
    
    return getDriveIdByNameFromDrives(drivesResult.data, driveName);
}



/**
 * Resolves the browser URL of a document from its drive, directory, file name,
 * and extension.
 * @param {import("@microsoft/microsoft-graph-client").Client} client Microsoft Graph client instance.
 * @param {string} siteId Microsoft Graph site ID used to validate the call context.
 * @param {string} driveId Microsoft Graph ID of the drive containing the document.
 * @param {string} directory Directory path within the drive.
 * @param {string} filename File name, with or without the requested extension.
 * @param {string} [extension=".pdf"] File extension to append when filename does not already contain it.
 * @returns {Promise<{ok: true, data: string} | {ok: false, error: {message: string}}>} Standard result containing the document `webUrl`.
 */
export async function getURLOfDocument(client, siteId, driveId, directory, filename, extension = ".pdf") {
    // define the functionName
    const functionName = "getURLOfDocument";

    if (!isMicrosoftGraphClient(client, Client)) {
        return fail(functionName, "client must be a valid Microsoft Graph client instance");
    };
    if (!isNonEmptyString(driveId)) {
        return fail(functionName, "driveId must be a non-empty string");
    };
    if (!isNonEmptyString(siteId)) {
        return fail(functionName, "siteId must be a non-empty string");
    };
    if (!isNonEmptyString(directory)) {
        return fail(functionName, "directory must be a non-empty string");
    };
    if (!isNonEmptyString(filename)) {
        return fail(functionName, "filename must be a non-empty string");
    };

    driveId = driveId.trim();
    filename = filename.trim();
    siteId = siteId.trim();
    extension = isNonEmptyString(extension) ? extension.trim() : ".pdf";

    if (filename.includes("/") || filename.includes("\\")) {
        return fail(functionName, "filename must not contain path separators");
    }

    if (!extension.startsWith(".")) extension = `.${extension}`;
    if (extension === "." || extension.includes("/") || extension.includes("\\")) {
        return fail(functionName, "extension must be a valid file extension");
    }

    const directorySegments = directory
        .trim()
        .replaceAll("\\", "/")
        .split("/")
        .filter((segment) => segment.length > 0);

    if (directorySegments.length === 0) {
        return fail(functionName, "directory must contain at least one path segment");
    }
    if (directorySegments.some((segment) => segment === "." || segment === "..")) {
        return fail(functionName, "directory must not contain relative path segments");
    }

    const documentName = filename.toLowerCase().endsWith(extension.toLowerCase())
        ? filename
        : `${filename}${extension}`;
    const encodedDocumentPath = encodeGraphPath(`${directorySegments.join("/")}/${documentName}`);
    const endpoint = `/drives/${driveId}/root:/${encodedDocumentPath}`;

    try {
        const driveItem = await client.api(endpoint).select("webUrl").get();
        if (!isObject(driveItem) || !isNonEmptyString(driveItem.webUrl)) {
            return fail(functionName, "Microsoft Graph did not return a valid document webUrl");
        }
        return { ok: true, data: driveItem.webUrl.trim() };
    } catch (error) {
        return failCatch(functionName, error?.message);
    }
};



/**
 * Gets a Microsoft Graph DriveItem by its path within a drive. The request is
 * limited to `id`, `name`, `webUrl`, `size`, `file`, and `parentReference`.
 * @param {import("@microsoft/microsoft-graph-client").Client} client Microsoft Graph client instance.
 * @param {string} driveId Microsoft Graph ID of the drive containing the item.
 * @param {string} path Path to the item relative to the drive root.
 * @returns {Promise<{ok: true, data: {id: string, name?: string, webUrl?: string, size?: number, file?: Object, parentReference?: Object}} | {ok: false, error: {message: string}}>} Standard result containing the selected DriveItem fields.
 */
export async function getDriveItemByPath(client, driveId, path) {
    const functionName = "getDriveItemByPath";

    if (!isMicrosoftGraphClient(client, Client)) {
        return fail(functionName, "client must be a valid Microsoft Graph client instance");
    }
    if (!isNonEmptyString(driveId)) {
        return fail(functionName, "driveId must be a non-empty string");
    }
    if (!isNonEmptyString(path)) {
        return fail(functionName, "path must be a non-empty string");
    }

    driveId = driveId.trim();
    const pathSegments = path
        .trim()
        .replaceAll("\\", "/")
        .split("/")
        .filter((segment) => segment.length > 0);

    if (pathSegments.length === 0) {
        return fail(functionName, "path must contain at least one path segment");
    }
    if (pathSegments.some((segment) => segment === "." || segment === "..")) {
        return fail(functionName, "path must not contain relative path segments");
    }

    const encodedPath = encodeGraphPath(pathSegments.join("/"));
    const endpoint = `/drives/${driveId}/root:/${encodedPath}`;

    try {
        const driveItem = await client
            .api(endpoint)
            .select(["id", "name", "webUrl", "size", "file", "parentReference"])
            .get();
        if (!isObject(driveItem) || !isNonEmptyString(driveItem.id)) {
            return fail(functionName, "Microsoft Graph did not return a valid DriveItem");
        }
        return { ok: true, data: driveItem };
    } catch (error) {
        return failCatch(functionName, error?.message);
    }
}
