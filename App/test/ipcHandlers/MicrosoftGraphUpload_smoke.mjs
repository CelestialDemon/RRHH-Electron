import {
  MICROSOFT_GRAPH_UPLOAD_CHUNK_GRANULARITY_BYTES,
  createGraphClient,
  createUploadSessionForDriveItem,
  isValidMicrosoftGraphUploadChunkSize,
  putDriveItemByPath,
  uploadFileBufferToUploadSession,
} from "../../main/ipcHandlers/MicrosoftGraph.js";

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const clientResult = createGraphClient("test-access-token");
assert(clientResult.ok, clientResult.error?.message ?? "expected a Graph client");
const client = clientResult.data;

const chunkSize = MICROSOFT_GRAPH_UPLOAD_CHUNK_GRANULARITY_BYTES;
const fileBuffer = Buffer.alloc((chunkSize * 2) + 17, 7);
const uploadURL = "https://uploads.example.test/session-id";
const requests = [];
let failNextChunk = false;
let cancelledSessions = 0;

client.api = (endpoint) => {
  const request = {
    endpoint,
    requestHeaders: {},
    select(selection) {
      this.selection = selection;
      return this;
    },
    headers(headers) {
      this.requestHeaders = headers;
      return this;
    },
    responseType() {
      return this;
    },
    async get() {
      requests.push({ method: "GET", endpoint: this.endpoint });
      return { id: "item-id", name: "file.pdf" };
    },
    async post() {
      requests.push({ method: "POST", endpoint: this.endpoint });
      return {
        uploadUrl: uploadURL,
        expirationDateTime: "2030-01-01T00:00:00.000Z",
      };
    },
    async put(body) {
      requests.push({
        method: "PUT",
        endpoint: this.endpoint,
        headers: this.requestHeaders,
        byteLength: body.byteLength,
      });

      if (this.endpoint !== uploadURL) {
        return { id: "item-id", name: "file.pdf", size: body.byteLength };
      }
      if (failNextChunk) {
        failNextChunk = false;
        throw new Error("Simulated fragment failure");
      }

      const rangeMatch = /^bytes (\d+)-(\d+)\/(\d+)$/.exec(this.requestHeaders["Content-Range"]);
      assert(rangeMatch, "expected a valid Content-Range header");
      const end = Number(rangeMatch[2]);
      const total = Number(rangeMatch[3]);
      const isFinalChunk = end === total - 1;

      return new Response(JSON.stringify(isFinalChunk
        ? { id: "item-id", name: "file.pdf", size: total }
        : {
            expirationDateTime: "2030-01-01T00:00:00.000Z",
            nextExpectedRanges: [`${end + 1}-`],
          }), {
        status: isFinalChunk ? 201 : 202,
        headers: { "Content-Type": "application/json" },
      });
    },
    async delete() {
      requests.push({ method: "DELETE", endpoint: this.endpoint });
      cancelledSessions += 1;
      return new Response(null, { status: 204 });
    },
  };

  return request;
};

const directResult = await putDriveItemByPath(client, "drive-id", "Folder/file.pdf", fileBuffer);
assert(directResult.ok, directResult.error?.message ?? "expected direct upload to succeed");
assert(directResult.data?.size === fileBuffer.byteLength, "expected direct PUT metadata");

const sessionResult = await createUploadSessionForDriveItem(client, "drive-id", "Folder/file.pdf");
assert(sessionResult.ok, sessionResult.error?.message ?? "expected upload-session creation");

const chunkedResult = await uploadFileBufferToUploadSession(
  client,
  sessionResult.data,
  fileBuffer,
  "file.pdf",
  chunkSize,
);
assert(chunkedResult.ok, chunkedResult.error?.message ?? "expected chunked upload to succeed");
assert(chunkedResult.data?.bytesUploaded === fileBuffer.byteLength, "expected all bytes to upload");
assert(chunkedResult.data?.chunksUploaded === 3, "expected the file to be split into three chunks");
assert(cancelledSessions === 0, "expected a completed session not to be cancelled");

const fragmentRequests = requests.filter(
  (request) => request.method === "PUT" && request.endpoint === uploadURL,
);
assert(fragmentRequests.length === 3, "expected three sequential fragment requests");
assert(fragmentRequests[0].headers["Content-Range"] === `bytes 0-${chunkSize - 1}/${fileBuffer.byteLength}`, "expected first range");
assert(fragmentRequests[1].headers["Content-Range"] === `bytes ${chunkSize}-${(chunkSize * 2) - 1}/${fileBuffer.byteLength}`, "expected second range");
assert(fragmentRequests[2].byteLength === 17, "expected a smaller final fragment");

failNextChunk = true;
const failedResult = await uploadFileBufferToUploadSession(
  client,
  sessionResult.data,
  fileBuffer,
  "file.pdf",
  chunkSize,
);
assert(!failedResult.ok, "expected a fragment failure to fail the upload");
assert(cancelledSessions === 1, "expected a failed upload session to be cancelled");

assert(isValidMicrosoftGraphUploadChunkSize(chunkSize), "expected 320 KiB to be valid");
assert(!isValidMicrosoftGraphUploadChunkSize(chunkSize + 1), "expected a non-multiple to be invalid");

console.log("PASS Microsoft Graph upload smoke test");
