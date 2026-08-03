import { isValidQueryParams } from "../../src/functions/utilities/type_utilities.js";
import { readFileJSON } from "./FileHandler.js";
import mysql from "mysql2/promise";

// Function to stablish communication with database 'conn'.
// The idea behind this function is to create the connection Pool.
/**
 * 
 * @param {*} data : Plain JS Object that contains the data to connect to DB.
 * @returns Pool MySQL connection.
 */
async function getPoolMySQL(data) {
  try {
    if (!data.host || !data.user || !data.database) {
      throw new Error("Invalid DB configuration file");
    }

    const pool = mysql.createPool({
      host: data.host,
      user: data.user,
      password: data.password,
      database: data.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true
    });

    return pool;

  } catch (err) {
     
    throw err; // let caller decide how to handle it
  }
}


/**
 * Function to get the conn MySQL Pool in a Synchronous way.
 * @param {Object} data with the database info to for connection pool. 
 * @returns connection pool.
 */
function getPoolSyncMySQL(data) {
  try {
    if (!data.host || !data.user || !data.database) {
      throw new Error("Invalid DB configuration file");
    }

    const pool = mysql.createPool({
      host: data.host,
      user: data.user,
      password: data.password,
      database: data.database,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      dateStrings: true
    });

    return pool;

  } catch (err) {
     
    throw err; // let caller decide how to handle it
  }
}


/* 
Function to execute a query and read from a MySQL database from a pool connection 
@params conn: mysql Pool.
@params query_params: {sql, params}
@params read: true 
*/
/** 
 * Executes a query (SELECT) using a MySQL connection pool and returns something or not
 * depending on the parameter 'read'.
 * Automatically handles transaction and errors safely.
 * 
 * @param {import("mysql2/promise").Pool} conn - MySQL pool
 * @param {{ sql: string, params?: any[] }} query_params - Query configuration
 * @param read: true - default set to true for reading, but can also write if set to false.
 * @returns {Promise<{ rows: any[], info: any }>} - Query result
 */
async function executeMySQL(conn, query_params, read=true) {
  if (!conn) throw new Error("Connection pool is required to query the database.");
  if (!query_params || typeof query_params !== "object") {
    throw new Error("query_params must be an object containing { sql, params }.");
  }

  const { sql, params = [] } = query_params;
  
  console.log("[executeMySQL] query_params:", query_params);
  console.log("[executeMySQL] read:", read);
  console.log("[executeMySQL] conn: ", conn);
  if (!sql || typeof sql !== "string" || sql.trim().length === 0) {
    throw new Error("Cannot execute an empty SQL query.");
  }

  let connection; // actual connection from the pool

  try {
    // 1️Get a connection from the pool
    connection = await conn.getConnection();

    // Start a transaction (optional for reads, but consistent)
    await connection.beginTransaction();

    // Execute the query
    const [rows, info] = await connection.execute(sql, params);

    // Commit transaction 
    await connection.commit();

    // If read is true then we return.
    if (read) return { rows, info };
  
  } catch (err) {
    // Rollback if something fails
    if (connection) await connection.rollback().catch(() => {});
    throw err;
  } finally {
    // Always release connection back to pool
    if (connection) connection.release();
  }
}


/**
 * 
 * Executes multiple MySQL write queries in batches.
 *
 * Important: once a batch is committed it cannot be rolled back if a later
 * batch fails. Use a batch size >= queryParamsArray.length for all-or-nothing.
 *
 * @param {import("mysql2/promise").Pool} conn - MySQL pool
 * @param {{ sql: string, params: any[] }[]} queryParamsArray - Query configs
 * @param {number} batchSize - Number of statements per transaction
 * @returns {Promise<void>}
 */
async function executeMySQLBatch(conn, queryParamsArray, batchSize = 10000) {
  // validate the input parameters 
  if (!conn) throw new Error("Connection pool is required to query the database.");
  if (!Array.isArray(queryParamsArray) || queryParamsArray.some(qp => !qp || typeof qp !== "object")) {
    throw new Error("queryParamsArray must be an array of objects containing { sql, params }.");
  }

  // check that all the query parameters are valid.
  const allQueryParamsValid = queryParamsArray.every(qp => isValidQueryParams(qp));
  // otherwise, we throw an error.
  if (!allQueryParamsValid) throw new Error("All query parameters must be valid and contain { sql: string, params?: any[] }.");
  
  batchSize = Number(batchSize);
  if (!Number.isInteger(batchSize) || batchSize <= 0) {
    throw new Error("batchSize must be a positive integer.");
  }

  if (queryParamsArray.length === 0) {
    return;
  }
 
  let connection;
  let transactionOpen = false;
  let executedQueries = 0;

  try {
    // get a connection from the pool
    connection = await conn.getConnection();

    // start the first batch transaction.
    await connection.beginTransaction();
    transactionOpen = true;

    // make a counter
    let batchCounter = 0;
    
    // iterate over the queryParamsArray in batches and execute them sequentially.
    for (const queryParams of queryParamsArray) {
      const {sql, params} = queryParams;
      await connection.execute(sql, params);

      executedQueries++;
      batchCounter++;

      if (batchCounter >= batchSize) {
        await connection.commit(); // commit the batch
        transactionOpen = false;
        batchCounter = 0; // reset counter

        if (executedQueries < queryParamsArray.length) {
          await connection.beginTransaction();
          transactionOpen = true;
        }
      }
    }

    // commit pending transactions 
    if (transactionOpen) {
      await connection.commit();
      transactionOpen = false;
    }

  } catch (err) {
    // Rollback if something fails
    if (connection && transactionOpen) await connection.rollback().catch(() => {});
    throw err;

  } finally {
    // Always release connection back to pool
    if (connection) connection.release();
  }
}; 

const executeMultipleMySQLQueries = executeMySQLBatch;

// Module function exports.
export {getPoolMySQL, executeMySQL, executeMySQLBatch, executeMultipleMySQLQueries, getPoolSyncMySQL}; 
