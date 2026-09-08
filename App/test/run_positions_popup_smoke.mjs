// Usage: node test/run_positions_popup_smoke.mjs [path-to-Chrome-or-Edge] [test-page.html]
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {readFile, mkdtemp, rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {resolve, relative, isAbsolute, extname, join} from "node:path";
import {fileURLToPath} from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const profile = await mkdtemp(join(tmpdir(), "rrhh-positions-test-"));
const chromePath = process.argv[2] ?? "C:/Program Files/Google/Chrome/Application/chrome.exe";
const testPage = process.argv[3] ?? "positions_popup_smoke.html";
const server = createServer(async (req, res) => {
    try {
        const filename = resolve(root, `.${decodeURIComponent(new URL(req.url, "http://localhost").pathname)}`);
        const pathInRoot = relative(root, filename);
        if (pathInRoot.startsWith("..") || isAbsolute(pathInRoot)) throw new Error("Path outside app");
        const data = await readFile(filename);
        res.setHeader("Content-Type", [".js", ".mjs"].includes(extname(filename)) ? "text/javascript" : "text/html");
        res.end(data);
    } catch {
        res.writeHead(404).end();
    }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const browser = spawn(chromePath, [
    "--headless", "--disable-gpu", "--no-first-run", "--no-default-browser-check",
    "--disable-background-networking", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"
], {windowsHide: true, stdio: ["ignore", "ignore", "pipe"]});
let socket;
const pending = new Map();
let nextId = 0;
function send(method, params = {}, sessionId) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`Chrome timed out: ${method}`)), 10000);
        pending.set(id, {
            resolve: result => { clearTimeout(timer); resolve(result); },
            reject: error => { clearTimeout(timer); reject(error); }
        });
        socket.send(JSON.stringify({id, method, params, sessionId}));
    });
}
try {
    const endpoint = await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Chrome did not start")), 15000);
        browser.once("error", reject);
        browser.once("exit", code => reject(new Error(`Chrome exited with ${code}`)));
        browser.stderr.on("data", chunk => {
            const url = String(chunk).match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
            if (url) { clearTimeout(timeout); resolve(url); }
        });
    });
    socket = new WebSocket(endpoint);
    await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
    socket.onmessage = event => {
        const message = JSON.parse(event.data);
        const entry = pending.get(message.id);
        if (!entry) return;
        pending.delete(message.id);
        if (message.error) entry.reject(new Error(message.error.message));
        else entry.resolve(message.result);
    };
    const {targetId} = await send("Target.createTarget", {url: "about:blank"});
    const {sessionId} = await send("Target.attachToTarget", {targetId, flatten: true});
    await send("Page.navigate", {url: `http://127.0.0.1:${server.address().port}/test/${encodeURIComponent(testPage)}`}, sessionId);
    let result = "RUNNING";
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
        const response = await send("Runtime.evaluate", {
            expression: 'document.getElementById("result")?.textContent ?? "RUNNING"', returnByValue: true
        }, sessionId);
        result = response.result.value;
        if (result?.startsWith("PASS") || result?.startsWith("FAIL")) break;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    console.log(result);
    if (!result?.startsWith("PASS")) process.exitCode = 1;
    await send("Browser.close");
} catch (error) {
    console.error(error);
    process.exitCode = 1;
} finally {
    socket?.close();
    if (browser.exitCode === null) {
        browser.kill();
        await new Promise(resolve => browser.once("exit", resolve));
    }
    await new Promise(resolve => server.close(resolve));
    // Only remove the exact temporary profile created by this test runner.
    const profileRelative = relative(resolve(tmpdir()), resolve(profile));
    if (!isAbsolute(profileRelative) && profileRelative.startsWith("rrhh-positions-test-") && !profileRelative.includes("/") && !profileRelative.includes("\\")) {
        await rm(profile, {recursive: true, force: true, maxRetries: 5, retryDelay: 100});
    }
}
