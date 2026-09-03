import {
  onClickCardUploadButton,
  onClickCardViewButton,
} from "../src/pages/menuDepartmentShared/card_callbacks.js";
import { departmentPages } from "../src/pages/menuDepartmentShared/department_data.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const calls = [];
let driveItemWebURL = "https://deftagroup.sharepoint.com/document.pdf";

globalThis.window = {
  api: {
    getDriveItemByLocation: async (siteURL, driveName, filepath) => {
      calls.push({ method: "getDriveItemByLocation", siteURL, driveName, filepath });
      return {
        ok: true,
        data: {
          id: "item-1",
          webUrl: driveItemWebURL
        }
      };
    },
    openExternal: async (url) => {
      calls.push({ method: "openExternal", url });
      return { ok: true };
    }
  }
};

let prevented = false;
const result = await onClickCardViewButton(
  { preventDefault: () => { prevented = true; } },
  {
    siteURL: " https://deftagroup.sharepoint.com/sites/Test ",
    driveName: " RRHH Positions ",
    filepath: " Finance/document.pdf "
  }
);

assert(result.ok, "expected the callback to succeed");
assert(prevented, "expected the callback to prevent the link's default behavior");
assert(calls[0]?.siteURL === "https://deftagroup.sharepoint.com/sites/Test", "expected a trimmed site URL");
assert(calls[0]?.driveName === "RRHH Positions", "expected a trimmed drive name");
assert(calls[0]?.filepath === "Finance/document.pdf", "expected a trimmed file path");
assert(calls[1]?.method === "openExternal", "expected the external opener to be called");
assert(calls[1]?.url === driveItemWebURL, "expected the Graph web URL to be opened");

driveItemWebURL = "http://example.com/document.pdf";
const invalidURLResult = await onClickCardViewButton(
  {},
  {
    siteURL: "https://deftagroup.sharepoint.com/sites/Test",
    driveName: "RRHH Positions",
    filepath: "Finance/document.pdf"
  }
);

assert(!invalidURLResult.ok, "expected a non-HTTPS Graph URL to be rejected");
assert(calls.filter((call) => call.method === "openExternal").length === 1, "expected an invalid URL not to be opened");

const uploadCalls = [];
let selectedFileBuffer = new Uint8Array([1, 2, 3]);
let cancelSelection = false;
globalThis.window.api = {
  pickFile: async (mode) => {
    uploadCalls.push({ method: "pickFile", mode });
    return cancelSelection
      ? { ok: false, error: "User cancelled file selection" }
      : { ok: true, data: "C:/Documents/REQUIREMENTS.PDF" };
  },
  readPDF: async (filepath) => {
    uploadCalls.push({ method: "readPDF", filepath });
    return { ok: true, data: selectedFileBuffer };
  },
  getDriveItemByLocation: async (siteURL, driveName, filepath) => {
    uploadCalls.push({ method: "getDriveItemByLocation", siteURL, driveName, filepath });
    return {
      ok: true,
      data: {
        id: "item-id",
        parentReference: { driveId: "drive-id" },
      },
    };
  },
  putDriveItemByPath: async (driveId, filepath, fileBuffer) => {
    uploadCalls.push({ method: "putDriveItemByPath", driveId, filepath, fileBuffer });
    return { ok: true, data: { id: "item-id", size: fileBuffer.byteLength } };
  },
  createUploadSessionForDriveItem: async (driveId, filepath, fileBuffer) => {
    uploadCalls.push({ method: "createUploadSessionForDriveItem", driveId, filepath, fileBuffer });
    return {
      ok: true,
      data: { driveItem: { id: "item-id" }, bytesUploaded: fileBuffer.byteLength },
    };
  },
};

let uploadPropagationStopped = false;
const uploadArgs = {
  siteURL: " https://deftagroup.sharepoint.com/sites/Test ",
  driveName: " RRHH Positions ",
  filepath: " HR/CSR Manager.pdf ",
};
const directUploadResult = await onClickCardUploadButton(
  {
    preventDefault() {},
    stopPropagation() {
      uploadPropagationStopped = true;
    },
  },
  uploadArgs,
);

assert(directUploadResult.ok, directUploadResult.error?.message ?? "expected direct upload to succeed");
assert(directUploadResult.data?.uploadMethod === "direct", "expected a small PDF to use direct upload");
assert(uploadPropagationStopped, "expected the upload button not to trigger its parent card");
assert(uploadCalls[0]?.mode === "pdf", "expected the PDF picker filter");
assert(uploadCalls[1]?.method === "readPDF", "expected the selected PDF to be read");
assert(uploadCalls[2]?.method === "getDriveItemByLocation", "expected the destination DriveItem lookup");
assert(uploadCalls[3]?.method === "putDriveItemByPath", "expected the direct upload API");
assert(uploadCalls[3]?.driveId === "drive-id", "expected the parentReference drive ID");
assert(uploadCalls[3]?.filepath === "HR/CSR Manager.pdf", "expected the normalized remote path");

selectedFileBuffer = new Uint8Array((10 * 1024 * 1024) + 1);
const sessionUploadResult = await onClickCardUploadButton({}, uploadArgs);
assert(sessionUploadResult.ok, sessionUploadResult.error?.message ?? "expected session upload to succeed");
assert(sessionUploadResult.data?.uploadMethod === "uploadSession", "expected a large PDF to use an upload session");
assert(uploadCalls.at(-1)?.method === "createUploadSessionForDriveItem", "expected the chunked upload API");

cancelSelection = true;
const cancelledResult = await onClickCardUploadButton({}, uploadArgs);
assert(cancelledResult.ok && cancelledResult.data?.cancelled, "expected file-picker cancellation to be silent");

const csrManager = departmentPages.hr.positions.find((position) => position.title === "CSR Manager");
assert(typeof csrManager?.buttons?.view?.callback === "function", "expected the view button callback");
assert(typeof csrManager?.buttons?.update?.callback === "function", "expected the update button callback");
assert(csrManager?.buttons?.update?.callbackArgs?.[0]?.filepath === "HR/CSR Manager.pdf", "expected the derived Graph path");

console.log("PASS card callbacks smoke test");
