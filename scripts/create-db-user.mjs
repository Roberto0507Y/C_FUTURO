import "../src/loadEnv.js";
import { config } from "../src/config.js";
import mysql from "mysql2/promise";

// Crea/actualiza un usuario MySQL con permisos minimos sobre el esquema.
// Lee NEW_DB_USER / NEW_DB_PASS / NEW_DB_HOST (opcional) desde env.

const newUser = process.env.NEW_DB_USER || "cfuturo_app";
const newPass = process.env.NEW_DB_PASS || "";
const newHost = process.env.NEW_DB_HOST || "%";

if (!newPass) {
  console.error("[create-db-user] FAIL: define NEW_DB_PASS para crear el usuario.");
  process.exit(1);
}

const schema = config.db.database;

const conn = await mysql.createConnection({
  host: config.db.host,
  user: config.db.user,
  password: config.db.password,
  port: config.db.port,
  multipleStatements: true,
});

// Identificadores de usuario/host van entre comillas simples en MySQL.
await conn.query(
  `CREATE USER IF NOT EXISTS '${newUser}'@'${newHost}' IDENTIFIED BY ?;`,
  [newPass]
);

// Backticks para el esquema.
await conn.query(
  "GRANT SELECT, INSERT, UPDATE, DELETE ON `" + schema + "`.* TO '" + newUser + "'@'" + newHost + "';"
);

await conn.query("FLUSH PRIVILEGES;");

console.log(
  `[create-db-user] OK: usuario ${newUser}@${newHost} creado/actualizado con permisos CRUD en ${schema}.*`
);

await conn.end();