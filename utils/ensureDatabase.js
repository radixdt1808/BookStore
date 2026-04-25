'use strict';

const mysql = require('mysql2/promise');

/**
 * Creates the MySQL database (catalog) if missing. Sequelize `sync` only creates tables
 * inside an existing database — this step is optional for local setups.
 */
async function ensureDatabaseExists() {
  if (process.env.AUTO_CREATE_DATABASE !== 'true') return;

  const name = process.env.DB_NAME || '';
  if (!/^[a-zA-Z0-9_]+$/.test(name)) {
    throw new Error(
      'AUTO_CREATE_DATABASE: DB_NAME must contain only letters, numbers, and underscores'
    );
  }

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD === undefined ? '' : process.env.DB_PASSWORD,
  });

  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();
}

module.exports = { ensureDatabaseExists };
