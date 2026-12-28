
const { Pool } = require("pg");
const path = require("path");

require("dotenv").config({
    path: path.resolve(__dirname, "../.env")
});

const pool = new Pool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 5432,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,

    // SSL obligatoire sur Render
    ssl: process.env.DB_SSL === "true"
        ? { rejectUnauthorized: false }
        : false,

    connectionTimeoutMillis: 10000,
    idleTimeoutMillis: 30000
});

pool.on("connect", () => {
    console.log("PostgreSQL : connexion établie.");
});

pool.on("error", (err) => {
    console.error("Erreur PostgreSQL :", err.message);
});

module.exports = pool;