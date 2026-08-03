function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function assertFail(result, expectedMessagePart, label) {
  assert(result && result.ok === false, `${label}: expected ok=false result.`);
  assert(
    String(result.error?.message ?? "").includes(expectedMessagePart),
    `${label}: expected error to include '${expectedMessagePart}', got '${result.error?.message ?? ""}'.`,
  );
}

async function main() {
  globalThis.window = {
    aq: {
      from(rows) {
        return {
          _rows: Array.isArray(rows) ? rows : [],
          columnNames() { return Object.keys(this._rows[0] ?? {}); },
          objects() { return this._rows; },
          numRows() { return this._rows.length; },
        };
      },
    },
    api: {
      async db_getSelectQuery(cfg) {
        const table = cfg?.from?.table ?? "";
        return { ok: true, data: { sql: `SELECT * FROM ${table}` } }; // params intentionally omitted
      },
      async dbExecute(queryParams, read) {
        if (!read) return { ok: false, error: { message: "expected read=true" } };
        if (!Array.isArray(queryParams?.params)) {
          return { ok: false, error: { message: "params must be an array" } };
        }
        return { ok: true, data: { rows: [{ Id: 1, Name: "A" }], info: {} } };
      },
    },
  };

  globalThis.document = { getElementById() { return null; } };
  globalThis.HTMLElement = class HTMLElementMock {};

  const { readDatabaseTableFromCfg } = await import("../src/functions/utils.js");

  // Case 1: valid cfg with db_getSelectQuery omitting params should still pass.
  const case1 = await readDatabaseTableFromCfg({ from: { table: "DemoTable" } });
  assert(case1?.ok === true, `Case 1 failed: ${case1?.error?.message ?? "Unknown error"}`);
  assert(Array.isArray(case1.data), "Case 1: expected rows array.");
  assert(case1.data.length === 1, `Case 1: expected one row, got ${case1.data.length}`);

  // Case 2: invalid cfg shape should fail early.
  const case2 = await readDatabaseTableFromCfg(undefined);
  assertFail(case2, "Configuration object is not a valid object", "Case 2");

  // Case 3: invalid from.table should fail.
  const case3 = await readDatabaseTableFromCfg({ from: { table: "   " } });
  assertFail(case3, "must have a non-empty string 'table' property", "Case 3");

  console.log("PASS readDatabaseTableFromCfg smoke test");
}

await main();
