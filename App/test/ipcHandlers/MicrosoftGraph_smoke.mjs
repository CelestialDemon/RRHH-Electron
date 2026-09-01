import {
  createGraphClient,
  getDriveIdByName,
  getDriveIdByNameFromDrives,
  getDriveItemByPath,
  getDrives,
  getSiteId,
  getURLOfDocument,
} from "../../main/ipcHandlers/MicrosoftGraph.js";
import { Client } from "@microsoft/microsoft-graph-client";
import { isMicrosoftGraphClient } from "../../src/functions/utilities/type_utilities.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

for (const invalidToken of [undefined, null, "", "   "]) {
  const result = createGraphClient(invalidToken);
  assert(result.ok === false, `expected ${String(invalidToken)} to be rejected`);
  assert(
    result.error?.message?.includes("accessToken must be a non-empty string"),
    "expected a useful validation error",
  );
}

const result = createGraphClient("  test-access-token  ");
assert(result.ok === true, result.error?.message ?? "expected client creation to succeed");
assert(typeof result.data?.api === "function", "expected a Microsoft Graph Client instance");
assert(isMicrosoftGraphClient(result.data, Client), "expected instanceof validation to accept the Graph client");
assert(!isMicrosoftGraphClient({}, Client), "expected a plain object to be rejected");
assert(!isMicrosoftGraphClient(result.data), "expected a missing constructor to be rejected");

const suppliedToken = await result.data.config.authProvider.getAccessToken();
assert(suppliedToken === "test-access-token", "expected the trimmed token from the auth provider");

const requests = [];
const responses = new Map([
  ["/sites/contoso.sharepoint.com:/sites/HR%20Documents", { id: "site-id" }],
  [
    "/sites/site-id/drives",
    { value: [null, { id: " drive-id ", name: "Shared Documents" }] },
  ],
  [
    "/drives/drive-id/root:/Shared%20Documents/HR%20Files/Employee%20%231.pdf",
    {
      id: "file-id",
      name: "Employee #1.pdf",
      size: 1024,
      file: { mimeType: "application/pdf" },
      parentReference: { driveId: "drive-id" },
      webUrl: "https://contoso.sharepoint.com/Shared%20Documents/Employee%20%231.pdf",
    },
  ],
]);

result.data.api = (endpoint) => {
  const request = {
    endpoint,
    selection: undefined,
    select(selection) {
      this.selection = selection;
      return this;
    },
    async get() {
      requests.push({ endpoint: this.endpoint, selection: this.selection });
      if (!responses.has(this.endpoint)) throw new Error(`Unexpected endpoint: ${this.endpoint}`);
      return responses.get(this.endpoint);
    },
  };
  return request;
};

const siteResult = await getSiteId(
  result.data,
  "  https://contoso.sharepoint.com/sites/HR Documents/  ",
);
assert(siteResult.ok === true && siteResult.data === "site-id", siteResult.error?.message ?? "expected site ID");

const drivesResult = await getDrives(result.data, siteResult.data);
assert(drivesResult.ok === true, drivesResult.error?.message ?? "expected drives collection");

const driveFromCollectionResult = getDriveIdByNameFromDrives(
  drivesResult.data,
  "  Shared Documents  ",
);
assert(
  driveFromCollectionResult.ok === true && driveFromCollectionResult.data === "drive-id",
  driveFromCollectionResult.error?.message ?? "expected drive ID from the collection",
);

const driveResult = await getDriveIdByName(result.data, siteResult.data, "  Shared Documents  ");
assert(driveResult.ok === true && driveResult.data === "drive-id", driveResult.error?.message ?? "expected drive ID");

const documentResult = await getURLOfDocument(
  result.data,
  siteResult.data,
  driveResult.data,
  " /Shared Documents//HR Files/ ",
  "Employee #1.pdf",
  "pdf",
);
assert(documentResult.ok === true, documentResult.error?.message ?? "expected document webUrl");
assert(
  documentResult.data === "https://contoso.sharepoint.com/Shared%20Documents/Employee%20%231.pdf",
  "expected the Graph driveItem webUrl",
);

const driveItemResult = await getDriveItemByPath(
  result.data,
  driveResult.data,
  " /Shared Documents//HR Files/Employee #1.pdf ",
);
assert(driveItemResult.ok === true, driveItemResult.error?.message ?? "expected a DriveItem");
assert(driveItemResult.data.id === "file-id", "expected the complete DriveItem response");
assert(
  driveItemResult.data.webUrl === "https://contoso.sharepoint.com/Shared%20Documents/Employee%20%231.pdf",
  "expected the DriveItem webUrl to remain available",
);

assert(requests[0]?.endpoint === "/sites/contoso.sharepoint.com:/sites/HR%20Documents", "expected encoded site path");
assert(requests[0]?.selection === "id", "expected only the site ID to be selected");
assert(requests[1]?.endpoint === "/sites/site-id/drives", "expected the site drives collection endpoint");
assert(
  JSON.stringify(requests[1]?.selection) === JSON.stringify(["id", "name"]),
  "expected drive IDs and names to be selected",
);
assert(requests[2]?.endpoint === "/sites/site-id/drives", "expected the composed lookup to retrieve the drives");
assert(
  requests[3]?.endpoint === "/drives/drive-id/root:/Shared%20Documents/HR%20Files/Employee%20%231.pdf",
  "expected a canonical encoded drive-item path without a duplicated extension",
);
assert(requests[3]?.selection === "webUrl", "expected only the document webUrl to be selected");
assert(
  requests[4]?.endpoint === "/drives/drive-id/root:/Shared%20Documents/HR%20Files/Employee%20%231.pdf",
  "expected the DriveItem path to be encoded",
);
assert(
  JSON.stringify(requests[4]?.selection) ===
    JSON.stringify(["id", "name", "webUrl", "size", "file", "parentReference"]),
  "expected the useful DriveItem fields to be selected",
);

for (const invalidDrives of [null, {}, { value: null }]) {
  const invalidDrivesResult = getDriveIdByNameFromDrives(invalidDrives, "Shared Documents");
  assert(invalidDrivesResult.ok === false, "expected malformed drives collections to be rejected");
}

const invalidDriveNameResult = getDriveIdByNameFromDrives(drivesResult.data, "   ");
assert(invalidDriveNameResult.ok === false, "expected an empty drive name to be rejected");

const invalidSiteResult = await getSiteId(result.data, "not-a-url");
assert(invalidSiteResult.ok === false, "expected an invalid SharePoint URL to be rejected");

const invalidDirectoryResult = await getURLOfDocument(result.data, "site-id", "drive-id", "/../", "file", ".pdf");
assert(invalidDirectoryResult.ok === false, "expected relative directory segments to be rejected");

const invalidDriveItemPathResult = await getDriveItemByPath(result.data, "drive-id", "/../file.pdf");
assert(invalidDriveItemPathResult.ok === false, "expected relative DriveItem paths to be rejected");

const originalApi = result.data.api;
result.data.api = () => ({
  select() {
    return this;
  },
  async get() {
    return {};
  },
});
const missingWebUrlResult = await getURLOfDocument(result.data, "site-id", "drive-id", "Documents", "file", ".pdf");
assert(missingWebUrlResult.ok === false, "expected a missing webUrl to fail validation");

const missingDriveItemResult = await getDriveItemByPath(result.data, "drive-id", "Documents/file.pdf");
assert(missingDriveItemResult.ok === false, "expected a malformed DriveItem to fail validation");

result.data.api = () => ({
  select() {
    return this;
  },
  async get() {
    throw new Error("Graph request failed");
  },
});
const graphFailureResult = await getURLOfDocument(result.data, "site-id", "drive-id", "Documents", "file", ".pdf");
assert(graphFailureResult.ok === false, "expected Graph request failures to use the error result shape");
assert(graphFailureResult.error?.message?.includes("Graph request failed"), "expected the Graph error message to be preserved");
result.data.api = originalApi;

const ipcResult = driveItemResult;
assert(
  JSON.stringify(structuredClone(ipcResult)) === JSON.stringify(ipcResult),
  "expected the DriveItem result to be safe for Electron IPC",
);

console.log("PASS Microsoft Graph client smoke test");
