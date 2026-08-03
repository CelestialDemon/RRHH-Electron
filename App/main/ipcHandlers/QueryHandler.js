// Separated from the Database Handler so that the renderer can also use it. (no mysql2)

/*
SUPPORT FUNCTIONS FOR DYNAMIC QUERYING 
With this functions we can make the different parts of the statement. 
WHERE, ORDER BY, and check for column validity.
*/
import { isObject, isNonEmptyString, isNumeric, isBoolean } from "../../src/functions/utilities/type_utilities.js";

/**
 * Function to check for the validity of a string based on it's content 
 * used for table validation.
 * @param {string} s Normal string (generally name).
 * @returns {boolean} Case satisfies condition true, else false.
 */
function isSafeIdent(s){
  return typeof s === "string" && /^[A-Za-z0-9_]+$/.test(s); 
}; 


/**
 * Function to get safe qualified identifiers, that are the ones that can be used for the table names and the columns in the query.
 * @param {String} s Normal string (generally name or name with alias separated by a dot). 
 * @returns {boolean} Case satisfies condition true, else false.
 */
function isSafeQualifiedIdent(s) {
  return (
    typeof s === "string" &&
    /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)?$/.test(s)
  );
}


/**
 * Function that checks if a string is a safe select expression.
 * Function should allow wildcard *, with an alias included, like p.* and simple qualified idenifiers like p.id
 * @param {*} s 
 * @returns 
 */
function isSafeSelectExpr(s) {
  return typeof s === "string" && (
    s === "*" ||
    /^[A-Za-z0-9_]+\.\*$/.test(s) ||
    /^[A-Za-z0-9_]+(\.[A-Za-z0-9_]+)?$/.test(s)
  );
}

/**
 * Function to fix the problem from `u.id` (invalid SQL) -> to `u`.`id` (valid SQL) 
 * @param {String} s column with punctuation or qualified identifier. 
 * @returns {String} formatted string in the proper way.
 */
function quoteQualifiedIdent(s) {
  if (!isSafeQualifiedIdent(s)) {
    throw new Error(`Unsafe identifier: ${s}`);
  }

  const parts = s.split(".");
  return parts.map(part => `\`${part}\``).join(".");
}

/**
 * Function to quote a safe select expression.
 * @param {*} s 
 * @returns 
 */
function quoteSelectExpr(s) {
  if (!isSafeSelectExpr(s)) {
    throw new Error(`Unsafe select expression: ${s}`);
  }

  if (s === "*") return "*";

  if (/^[A-Za-z0-9_]+\.\*$/.test(s)) {
    const alias = s.split(".")[0];
    return `\`${alias}\`.*`;
  }

  return quoteQualifiedIdent(s);
}


/**
Function to check for the validity of the columns. 
If the column is not allow

Case AllowedColumns exists => checks, Otherwise, it simple checks for t
he isSafeIdent(); 

Expects a cols array with the columns that we want to select. 
Also posible to give it just a string column, it will generate the array from the column and return 
in case is safeIdent.
 
 * @param {Array, string} cols columns to check for their validity. 
 * @param {Array | undefined} AllowedCols columns to check wether they are valid or not. 
 * @returns Filtered columns that will be allowed to be queried.
 */

function pickAllowed(cols, AllowedCols) {
  // guard the cols to be an array
  cols = Array.isArray(cols) ? cols : [cols];

  // if cols is only "*" then return all allowed cols, otherwise return "*"
  if (cols.length === 1 && cols[0] === "*") {
    return AllowedCols ? [...AllowedCols] : cols;
  }

  // if there are no allowed cols, validate only by safe select expressions
  if (!AllowedCols || AllowedCols.length === 0) {
    return cols.filter(isSafeSelectExpr);
  }

  // if allowedCols exists, only return those present in the whitelist
  const set = new Set(AllowedCols);
  return cols.filter(x => set.has(x) && isSafeSelectExpr(x));
}



/**
Build a parameterized WHERE clause from a filters object.

Accepted filter shapes:
filters = {
  id: 10,
  name: { op: "like", value: "%doe%" },
  price: { op: "between", value: [10, 99] },
  status: { op: "in", value: ["open", "closed"] },
  created_at: { op: "gte", value: "2025-01-01T00:00:00" },
  deleted_at: { op: "isnull" }
}

Object.entries(filters) would return something like this: 
[
  ["id", 10],
  ["name", { op: "like", value: "%doe%" }],
  ["price", { op: "between", value: [10, 99] }],
  ["status", { op: "in", value: ["open", "closed"] }],
  ["created_at", { op: "gte", value: "2025-01-01T00:00:00" }],
  ["deleted_at", { op: "isnull" }]
]

Supported operators: eq, neq, gt, gte, lt, lte, like, in, between, isnull, notnull.
For a primitive value (for example `{ id: 10 }`), the default behavior is `= ?`.
Columns that are not safe identifiers or not included in `AllowedCols` are skipped.

@param {Object} [filters={}] Filters to apply in the WHERE clause.
@param {string[]} [AllowedCols] Optional whitelist of allowed column names.
@returns {{sql: string, params: any[]}} SQL fragment and bound parameters.
*/
function buildWhere(filters = {}, AllowedCols){
    // Object.entries
    const clauses = [];
    const params = []

    // Iterate over the object entries.
    // col is the column and spec can be either a value or an object with values 
    // and operation {op:__, value:__}
    for (const [col, spec] of Object.entries(filters)){
        // Check for the validity of the columns. 
        if(!isSafeQualifiedIdent(col) || (AllowedCols && !AllowedCols.includes(col))) continue;

        // If there are spec (specifications and it is an object, just check for the operation 
        // and form that part of the query.
        if(spec && typeof spec === "object" && "op" in spec){
            // Un-block the spec into 'op' and 'value'.
            const {op, value} = spec;
            switch(op){
                case "eq":
                    clauses.push(`${quoteQualifiedIdent(col)} = ?`); params.push(value); break; 
                case "neq":
                    clauses.push(`${quoteQualifiedIdent(col)} <> ?`); params.push(value); break;
                case "gt":
                    clauses.push(`${quoteQualifiedIdent(col)} > ?`); params.push(value); break;
                case "gte":
                    clauses.push(`${quoteQualifiedIdent(col)} >= ?`); params.push(value); break;
                case "lt":
                    clauses.push(`${quoteQualifiedIdent(col)} < ?`); params.push(value); break;
                case "lte":
                    clauses.push(`${quoteQualifiedIdent(col)} <= ?`); params.push(value); break;
                case "like":
                    clauses.push(`${quoteQualifiedIdent(col)} LIKE ?`); params.push(value); break;
                case "in":
                    if(!Array.isArray(value) || value.length === 0) break;
                    clauses.push(`${quoteQualifiedIdent(col)} IN (${value.map(() => "?").join(", ")})`);
                    params.push(...value);
                    break; 
                    
                case "between":
                    if(!Array.isArray(value) || value.length !== 2) break; 
                    clauses.push(`${quoteQualifiedIdent(col)} BETWEEN ? AND ?`); params.push(...value); break; 

                case "isnull":
                    clauses.push(`${quoteQualifiedIdent(col)} IS NULL`); break;

                case "notnull":
                  clauses.push(`${quoteQualifiedIdent(col)} IS NOT NULL`); break;

                default: 
                    // ignore the clause if not registered here
                    break;
            }
        // If spec is not an object, we simply push the column name and an = sign to the clauses array 
        // and we push the spec value to the clauses array.
        }else{
            clauses.push(`${quoteQualifiedIdent(col)} = ?`);
            params.push(spec);
        }
    }
    // If clauses has length, then join them all with 'AND' in between to check them all.
    const sql = clauses.length? `WHERE ${clauses.join("\n    AND ")}` : "";
    // sql will have ? as values, we need to to fill this in the transaction witht the values 
    // inside the params array. We really need this part.
    return {sql, params}; 
}


/** 
Function to make the ORDER BY part of the query.

As an argument, it expexts somehting like this: [["created_at","DESC"], ["id","ASC"]] 
Symply is iterating the array and joinning the operation and pushing it to an array.

runned_columns array skips possible column repetitions.

 * 
 * @param {Array} orderBy [['column', 'DESC/ASC'], ...]
 * @param {Array, string} AllowedCols 
 * @returns {Object<string, Array>} 
 */
function buildOrderBy(orderBy = [], AllowedCols){
  // In parts we will have the complete operations that we will join later.
  const parts = []; 
  // Array to skip possible column repetition.
  const runned_columns = [];      
  // Iterate over the input example.
  for (const item of orderBy) {
    if (!Array.isArray(item) || item.length === 0) continue;
    const [col, op] = item;
    if(!isSafeQualifiedIdent(col) || (AllowedCols && !AllowedCols.includes(col))) continue;
    if(!runned_columns.includes(col)){
        // Skip repetition.
        runned_columns.push(col); 
        // Check for the operation, otherwise just put "ASC" to skip 
        // possible wrong sorting operations. In case op is valid, takes op, otherwise takes "ASC".
        const operation = String(op || "ASC").toUpperCase();                 
        const safeOp = operation === "DESC" ? "DESC" : "ASC";
        // Push the operation to the parts array.
        parts.push(`${quoteQualifiedIdent(col)} ${safeOp}`); 
    }
  }
  // In case we have length on the array, we join the operations.
  return parts.length ? `ORDER BY ${parts.join(", \n    ")}` : "";
}


/*                                                 DYNAMIC QUERYING: SELECT, UPDATE, INSERT                                                         */

/* DYNAMIC SELECT */
/**
 * Function that allows the dynamic SELECT query generation from a configuration object.
 * 
 * Function supports all column selection
 * Function supports aliases for tables
 * Function supports multiple joins with multiple conditions.
 * Function supports groupBY.
 * Function supports orderBY.
 * Function supports limit and offset.
 * Function expects an input parameter like this.
 * 
 * @param {Object} cfg configuration object with the following structure: 
 *
 const queryConfig = {
  // SELECT columns (qualified for robustness)
  select: ["u.id", "u.name", "o.total", "o.status"],

  // FROM base table
  from: {
    table: "users",
    alias: "u"
  },

  // JOINS
  joins: [
    {
      type: "LEFT",
      table: "orders",
      alias: "o",
      on: [
        { left: "u.id", right: "o.user_id" }
      ]
    }
  ],

  // WHERE filters (parameterized)
  filters: {
    "u.status": { op: "in", value: ["active", "pending"] },
    "o.total": { op: "gte", value: 100 },
    "o.created_at": { op: "between", value: ["2025-01-01", "2025-12-31"] },
    "o.deleted_at": { op: "isnull" }
  },

  // GROUP BY
  groupBy: ["u.id", "u.name"],

  // ORDER BY
  orderBy: [
    ["o.created_at", "DESC"],
    ["u.name", "ASC"]
  ],

  // LIMIT / OFFSET
  limit: 10,
  offset: 0,

  // whitelist of allowed columns (must match qualified format)
  allowedCols: [
    "u.id",
    "u.name",
    "u.status",
    "o.total",
    "o.status",
    "o.created_at",
    "o.deleted_at",
    "o.user_id"
  ]
};

 * @returns {{ok: true, data: String} || {ok: false, error: {message: String}}} standard response for sync function with data return.
 */
export function dynamicSelect(cfg) {
  // helper function for standardized error output
  const fail = (msg) => ({
    ok: false,
    error: { message: `Error in [dynamicSelect]: ${msg ?? "Unknown error."}` }
  });

  // helper to normalize values into arrays
  const toArray = (v) =>
    v === undefined || v === null ? [] : Array.isArray(v) ? v : [v];

  try {
    // ---------- INPUT VALIDATION ----------
    // check if cfg is a valid object
    if (!isObject(cfg)) return fail("The query configuration must be an object.");

    // destructuring with defaults
    let {
      select = ["*"],
      from,
      joins = [],
      filters = {},
      groupBy = [],
      orderBy = [],
      limit,
      offset,
      allowedCols
    } = cfg;

    console.log(`:AllowedCols ${allowedCols}`); 

    // ---------- FROM ----------
    // validate the base table
    if (!isObject(from)) return fail("'from' must be an object.");
    if (!isNonEmptyString(from.table)) return fail("'from.table' must be a non-empty string.");

    const table = from.table.trim();

    // validate safe identifier
    if (!isSafeIdent(table)) return fail("Unsafe table name.");

    // optional alias
    let alias = "";
    if (isNonEmptyString(from.alias)) {
      const a = from.alias.trim();
      if (!isSafeIdent(a)) return fail("Unsafe alias in 'from.alias'.");
      alias = ` ${a}`;
    }

    // ---------- ALLOWED COLS ----------
    // whitelist validation
    if (allowedCols !== undefined) {
      if (!Array.isArray(allowedCols) || allowedCols.length === 0) {
        return fail("'allowedCols' must be a non-empty array if provided.");
      }
      for (const col of allowedCols) {
        if (!isSafeSelectExpr(col)) {
          return fail("All 'allowedCols' must be safe qualified identifiers.");
        }
      }
    }

    // ---------- SELECT ----------
    // normalize select input
    select = toArray(select)
      .filter(isNonEmptyString)
      .map((x) => x.trim());

    if (select.length === 0) return fail("'select' must not be empty.");

    // filter allowed columns
    const selectCols = pickAllowed(select, allowedCols);

    if (!Array.isArray(selectCols) || selectCols.length === 0) {
      return fail("No valid columns in 'select'.");
    }

    // build SELECT clause
    const selectClause = `SELECT ${selectCols.map(quoteSelectExpr).join(", \n    ")}`;

    // ---------- FROM CLAUSE ----------
    const fromClause = `FROM ${table}${alias}`;

    // ---------- JOINS ----------
    joins = toArray(joins);
    const joinSegments = [];

    for (const join of joins) {
      // validate join structure
      if (!isObject(join)) return fail("Each join must be an object.");

      const { type, table: jt, alias: ja, on } = join;

      if (
        !isNonEmptyString(type) ||
        !isNonEmptyString(jt) ||
        !Array.isArray(on) ||
        on.length === 0
      ) {
        return fail("Each join must have 'type', 'table', and non-empty 'on'.");
      }

      // validate table name
      if (!isSafeIdent(jt)) return fail(`Unsafe join table: ${jt}`);

      // normalize join type
      const joinType = type.trim().toUpperCase();
      const allowedJoinTypes = new Set(["INNER", "LEFT", "RIGHT", "FULL", "CROSS"]);

      if (!allowedJoinTypes.has(joinType)) {
        return fail(`Invalid join type: ${type}`);
      }

      // optional alias
      let joinAlias = "";
      if (isNonEmptyString(ja)) {
        if (!isSafeIdent(ja.trim())) return fail(`Unsafe join alias: ${ja}`);
        joinAlias = ` ${ja.trim()}`;
      }

      // build ON conditions
      const conditions = [];
      for (const cond of on) {
        if (
          !isObject(cond) ||
          !isNonEmptyString(cond.left) ||
          !isNonEmptyString(cond.right)
        ) {
          return fail("Each join condition must have 'left' and 'right'.");
        }

        const left = cond.left.trim();
        const right = cond.right.trim();

        // validate qualified identifiers
        if (!isSafeQualifiedIdent(left) || !isSafeQualifiedIdent(right)) {
          return fail(`Unsafe join condition: ${left} = ${right}`);
        }

        conditions.push(
          `${quoteQualifiedIdent(left)} = ${quoteQualifiedIdent(right)}`
        );
      }

      // push full JOIN segment
      joinSegments.push(
        `${joinType} JOIN ${jt}${joinAlias} 
          ON ${conditions.join("\n    AND ")}`
      );
    }

    // ---------- WHERE ----------
    // build parameterized WHERE clause
    if (!isObject(filters)) return fail("'filters' must be an object.");
    const where = buildWhere(filters, allowedCols);

    // ---------- GROUP BY ----------
    groupBy = toArray(groupBy)
      .filter(isNonEmptyString)
      .map((x) => x.trim())
      .filter(
        (x) => isSafeQualifiedIdent(x) && (!allowedCols || allowedCols.includes(x))
      );

    const groupByClause = groupBy.length? `GROUP BY ${groupBy.map(quoteQualifiedIdent).join(", \n    ")}` : "";

    // ---------- ORDER BY ----------
    const orderClause = buildOrderBy(orderBy, allowedCols);

    // ---------- LIMIT / OFFSET ----------
    let limitClause = "";
    let offsetClause = "";

    if (limit !== undefined && limit !== null) {
      if (!isNumeric(limit) || !Number.isInteger(Number(limit)) || Number(limit) < 0) {
        return fail("'limit' must be a non-negative integer.");
      }
      limitClause = `LIMIT ${Number(limit)}`;
    }

    if (offset !== undefined && offset !== null) {
      if (!isNumeric(offset) || !Number.isInteger(Number(offset)) || Number(offset) < 0) {
        return fail("'offset' must be a non-negative integer.");
      }
      offsetClause = `OFFSET ${Number(offset)}`;
    }

    // ---------- FINAL QUERY ----------
    // assemble query parts
    const sql =
      [
        selectClause,
        fromClause,
        ...joinSegments,
        where.sql,
        groupByClause,
        orderClause,
        limitClause,
        offsetClause
      ]
        .filter(Boolean)
        .join("\n") + ";";

    // ---------- RETURN ----------
    return {
      ok: true,
      data: {
        sql,
        params: where.params
      }
    };

  } catch (err) {
    // catch unexpected errors
    return fail(err?.message || "Unexpected error.");
  }
}


/* DYNAMIC INSERT */
/**
Build a parameterized INSERT statement.

This function is intended to receive the same options shape generated by
getQueryParamFromOperation() for the "insert-row" case:
{
  tableName: "Energias",
  data: { v1: 10, v2: 20, v3: 30 },
  allowedCols: ["v1", "v2", "v3"]
}

The INSERT statement only includes columns present in data that are valid SQL
identifiers and, when allowedCols is provided, included in that whitelist.

* @param {Object} options                    Query options.
* @param {string} options.tableName          Table name.
* @param {Object} options.data               Columns to insert -> values.
* @param {string[]} [options.allowedCols]    Optional whitelist of insertable columns.
* @returns {{ok:true, data: { sql: string, params: any[] }} | {ok: false, error: {message: String}}} SQL and parameters.
* Example of a return:
{
  ok: true,
  data: {
    sql: 'INSERT INTO `Energias` (`v1`, `v2`, `v3`) VALUES (?, ?, ?);',
    params: [10, 20, 30]
  }
}
*/
export function dynamicInsert(options) {
  // helper function for the failing and return.
  const fail = (msg) => ({ok: false, error: {message: `Error in [dynamicInsert]: ${msg?? 'Unknown error.'}`}});
  try {

  // decouple the options
  let {
    tableName,
    data,
    allowedCols = undefined,
  } = options || {};

  // validate the tableName
  if (!tableName || typeof tableName !== 'string') return fail(`"tableName" variable must be a valid string.`);
  // trim for safety
  tableName = tableName.trim();
  // check the length of the variable
  if (tableName.length === 0) return fail(`"tableName" must be a non-empty string.`);
  // check that it is actually a valid table name.
  if (!isSafeIdent(tableName)) return fail('"tableName" is not a valid tableName.');

  // check the data as an object
  if (!isObject(data)) return fail(`"data" variable must be a valid object with key:value pairs for the columns to insert.`);
  if (Object.keys(data).length === 0) return fail(`"data" variable must be a non-empty object.`);

  // check if allowedCols is an array
  const allowedColsIsArray = Array.isArray(allowedCols);
  // guard the allowedCols
  allowedCols = allowedColsIsArray ? allowedCols : undefined;

  // if it is an array, it should not be empty, otherwise the code will interpret there are no valid allowed columns.
  if (allowedColsIsArray && allowedCols.length === 0) return fail(`"allowedCols" array must not be empty if provided.`);

  // iterate over the cols to check that they are all strings and trim then.
  if (allowedColsIsArray){
    // iteration
    for (let col of allowedCols){
      // check the cols inside allowedCols
      if (!col || typeof col !== 'string' || col.trim().length === 0) return fail(`All cols inside "allowedCols" must be valid non-empty strings.`);
      if (!isSafeIdent(col.trim())) return fail(`All cols inside "allowedCols" must be safe identifiers.`);
    };
    // map the allowed cols just in case
    allowedCols = allowedCols.map((col) => col.trim());
  };

  // Create the INSERT clauses. Only simple identifiers are valid column names in this context.
  const columns = [];
  const params = [];

  // build columns and parameters together so their order always matches.
  for (const [rawCol, value] of Object.entries(data)) {
    if (!rawCol || typeof rawCol !== 'string') continue;

    const col = rawCol.trim();

    // skip unsafe or not-whitelisted columns in the same spirit as update/delete dynamic builders.
    if (!isSafeIdent(col)) continue;
    if (allowedCols && !allowedCols.includes(col)) continue;
    if (value === undefined) return fail(`"data.${col}" cannot be undefined. Use null to insert SQL NULL.`);

    columns.push(col);
    params.push(value);
  }

  // if there are no OK columns, just don't return anything.
  if (columns.length === 0) return fail("No valid columns to insert after filtering with allowedCols and isSafeIdent.");

  // Get the INSERT query and return it together with the params.
  const columnsSql = columns.map((col) => `\`${col}\``).join(", ");
  const placeholdersSql = columns.map(() => "?").join(", ");
  const sql = `INSERT INTO \`${tableName}\` (${columnsSql}) VALUES (${placeholdersSql});`;  // maybe in the future I can change this to a replace into.

  // make the standard format for the return
  const queryParams = { sql, params };
  // return the data in the standard format to use unwrap and unwrapSync.
  return {ok: true, data: queryParams};
  } catch (error) {
    return fail(error?.message || "Unexpected error while building INSERT query.");
  }
}


/**
Funnction to make dynamic UPDATE of existing elements. 

* Build a parameterized UPDATE statement.
* 
* @param {string} tableName                     Table name.
* @param {Object} data                      Columns to update -> values. e.g. {name: "John", price: 12.5}.
* @param {Object} [filters={}]              WHERE filters object (same shape as what buildWhere() expects).
* @param {string[]} [allowedCols]           Optional whitelist of allowed columns.
* @param {boolean} [allowAll=false]         If false, refuses to run without WHERE.
* @returns {{ sql: string, params: any[]}}  SQL quote string and its corresponding parameters. 
* Example of a return (has a 'gte' op for v2):
{
  ok: true,
  data: {
    sql: 'UPDATE `Energias` SET `v1` = ?, `v2` = ?, `v3` = ?, `i1` = ?, `i2` = ?, `i3` = ? WHERE `v1` = ? AND `v2` >= ?',
    params: [
       10,  20, 30, 100,
      200, 300, 10, 200
    ]
  }
}
*/
export function dynamicUpdate(options) {
  // use a helper function for the error return.
  const fail = (msg) => ({ok: false, error: {message: `Error in [dynamicUpdate]: ${msg?? 'Unknown error.'}`}});
  try {

  // de-couple the options from the input. 
  let {
    tableName, 
    data, 
    filters = {}, 
    allowedCols, 
    allowAll = false
  } = options || {};

  // validate the tableName
  if (!tableName || typeof tableName !== 'string') return fail(`"tableName" variable must be a valid string.`);
  // trim for safety
  tableName = tableName.trim();
  // check for the length of the tableName
  if (tableName.length === 0) return fail(`"tableName" must be a non-empty string`);

  // check that it is actually a valid table name.
  if (!isSafeIdent(tableName)) return fail("Unsafe tablename for update");

  // check the data as an object
  if (!isObject(data)) return fail(`"data" variable must be a valid object with key:value pairs for the columns to update.`);

  // check if allowedCols is an array
  const allowedColsIsArray = Array.isArray(allowedCols);

  // guard the allowedCols 
  allowedCols = allowedColsIsArray ? allowedCols : undefined;

  // if it is an array, it should not be empty, otherwise the code will interpret there are no valid allowed columns. 
  if (allowedColsIsArray && allowedCols.length === 0) return fail(`"allowedCols" array must not be empty if provided.`);
  
  // iterate over the cols to check that they are all strings and trim then.
  if (allowedColsIsArray){
    // iteration
    for (let col of allowedCols){
      // check the cols inside allowedCols
      if (!col || typeof col !== 'string' || col.trim().length === 0) return fail(`All cols inside "allowedCols" must be valid non-empty strings`);
      };  
    // map the allowed cols just in case
    allowedCols = allowedCols.map((col) => col.trim());   
  }; 

  // guard the defaults
  filters = isObject(filters) ? filters : {};
  allowAll = typeof allowAll === 'boolean' ? allowAll : false;

  // get all the columns of where we are going to update the data.
  const cols = Object.keys(data);
  // filter to get only allowed columns or isSafeIdent if there are no allowedCols.
  const picked = pickAllowed(cols, allowedCols);

  // if there are no OK columns, just don't return anything.
  if (!picked || picked.length === 0) return fail("No valid columns to update after filtering with allowedCols and isSafeIdent."); 

  // Create the SET clause.
  const setParts = [];        // set clauses like `fieldName` = ?
  const parameters = [];      // parameters pushed into an array that would fill the ?

  // This would generate the first part of the clause, SET `fieldName` = '?', `fieldName2` = '?', ... 
  for (const col of picked) {
    setParts.push(`\`${col}\` = ?`);
    parameters.push(data[col]);
  }

  // set with the fields that we want to update.
  const setSql = `SET ${setParts.join(", ")}`;

  // WHERE clause (reuses your buildWhere).
  const { sql: whereSql, params: whereParams } = buildWhere(filters, allowedCols);

  // Safety: block full-table updates unless explicitly allowed
  // In case we don't allowAll and the wheresql query is not Okay, just throw an error. 
  if (!allowAll && (!whereSql || whereSql.trim() === "")) return fail(`Refusing to build UPDATE without WHERE (set allowAll=true to override).`);

  // Get the query and return it together with the params.
  const sql = `UPDATE \`${tableName}\` ${setSql} ${whereSql}`.trim();

  // Same return format as the other dynamicQuerying functions (SELECT, UPDATE and INSERT). 
  // Main SQL purposes.
  // return { sql, params: [...params, ...whereParams] }; ...setParameters, ...whereParameters -> basicamente. 
  const params = [...parameters, ...whereParams];
  // join the sql and params in one object to return. 
  const queryParams = { sql, params };

  // return the standard format.
  return {ok: true, data: queryParams};
  } catch (error) {
    return fail(error?.message || "Unexpected error while building UPDATE query.");
  }
}


/**
Build a parameterized DELETE statement.

Expected options shape:
{
  table: 'vip_values',
  filters: { id: 10, status: { op: 'in', value: ['open', 'closed'] } },
  allowedCols: ['id', 'status'],
  limit: 1,
  allowAll: false
}

* @param {Object} cfg                      Query options.
* @param {string} cfg.tableName            Table name.
* @param {Object} [cfg.filters={}]         WHERE filters (same shape as buildWhere).
* @param {string[]} [cfg.allowedCols]      Optional whitelist of filterable columns.
* @param {number} [cfg.limit]              Optional positive integer LIMIT.
* @param {boolean} [cfg.allowAll=false]    If false, refuses to run without WHERE.
* @returns {{ok:true, data: { sql: string, params: any[] }} | {ok: false, error: {message: String}}}    SQL and parameters.
* Example of a return: 
{
  ok: true,
  data: {
    sql: 'DELETE FROM `Energias` WHERE `v1` = ? AND `v2` >= ? LIMIT 1;',
    params: [ 10, 200 ]
  }
}
*/
export function dynamicDelete(options) {
  // helper function for the failing and return.
  const fail = (msg) => ({ok: false, error: {message: `Error in [dynamicDelete]: ${msg?? 'Unknown error.'}`}});
  try {

  // decouple the options
  let {
    tableName,
    filters = {},
    allowedCols = undefined,
    limit = 1,
    allowAll = false,
  } = options || {};

  // check the tableName 
  if (!tableName || typeof tableName !== 'string') return fail(`"tableName" variable must be a valid string.`);
  if (!isSafeIdent(tableName)) return fail('"tableName" is not a valid tableName');
  // trim for safety
  tableName = tableName.trim();
  // check length of the variable
  if (tableName.length === 0) return fail(`"tableName" must be a non-epty string`);
  
  // check if allowedCols is an array
  const allowedColsIsArray = Array.isArray(allowedCols);
  // guard the allowedCols 
  allowedCols = allowedColsIsArray ? allowedCols : undefined;

  // if it is an array, it should not be empty, otherwise the code will interpret there are no valid allowed columns. 
  if (allowedColsIsArray && allowedCols.length === 0) return fail(`"allowedCols" array must not be empty if provided.`);
  
  // iterate over the cols to check that they are all strings and trim then.
  if (allowedColsIsArray){
    // iteration
    for (let col of allowedCols){
      // check the cols inside allowedCols
      if (!col || typeof col !== 'string' || col.trim().length === 0) return fail(`All cols inside "allowedCols" must be valid non-empty strings`);
      };  
    // map the allowed cols just in case
    allowedCols = allowedCols.map((col) => col.trim());   
  }; 

  // guard variables than can have a pre-default value
  filters = isObject(filters)? filters : {};
  limit = Number.isFinite(limit)? limit : 1; 
  allowAll = typeof allowAll === 'boolean'? allowAll : false;

  // build the where clause using the same utility as for updates.
  const { sql: whereSql, params } = buildWhere(filters, allowedCols);
  // boolean that indicates if we have a where clause or not.
  const hasWhere = Boolean(whereSql && whereSql.trim().toUpperCase().startsWith("WHERE"));

  // Prevent accidental full-table deletes unless explicitly allowed.
  if (!allowAll && !hasWhere) return fail(`Refusing to build DELETE without WHERE (set allowAll=true to override).`);
  
  // make a limit just for safety (we can't delete it all, otherwise we may delete everything, and this is not even considerable).
  const lim = Number.isInteger(limit) && limit > 0 ? `LIMIT ${limit}` : "";
  // make the SQL Query. 
  const sql = [`DELETE FROM \`${tableName}\``, hasWhere ? whereSql : "", lim]
    .filter(Boolean)
    .join(" ")
    .trim() + ";";

  // make the standard format for the return
  const queryParams = { sql, params };
  // return the data in the standard format to use unwrap and unwrapSync.
  return {ok: true, data: queryParams};
  } catch (error) {
    return fail(error?.message || "Unexpected error while building DELETE query.");
  }
}
