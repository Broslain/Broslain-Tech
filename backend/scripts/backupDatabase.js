const {
    S3Client,
    PutObjectCommand,
    ListObjectsV2Command,
    DeleteObjectsCommand
} = require("@aws-sdk/client-s3");

const { spawn } = require("child_process");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { pipeline } = require("stream/promises");

require("dotenv").config();

const BUCKET = process.env.R2_BUCKET_NAME;
const ENDPOINT = process.env.R2_ENDPOINT;
const ACCOUNT_ID = process.env.R2_ACCOUNT_ID;

const REQUIRED_VARIABLES = [
    "DATABASE_URL",
    "R2_ACCESS_KEY_ID",
    "R2_SECRET_ACCESS_KEY",
    "R2_BUCKET_NAME",
    "R2_ENDPOINT",
    "R2_ACCOUNT_ID"
];

for (const variable of REQUIRED_VARIABLES) {
    if (!process.env[variable]) {
        console.error(`Variable manquante : ${variable}`);
        process.exit(1);
    }
}

const s3 = new S3Client({
    region: "auto",
    endpoint: ENDPOINT,
    credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID,
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY
    }
});

async function createBackup() {
    const databaseUrl = new URL(process.env.DATABASE_URL);

    const databaseName = decodeURIComponent(
        databaseUrl.pathname.replace(/^\/+/, "")
    );

    if (!databaseName || !databaseUrl.hostname || !databaseUrl.username) {
        throw new Error("URL PostgreSQL incomplète.");
    }

    const timestamp = new Date()
        .toISOString()
        .replace(/[:.]/g, "-");

    const filename = `broslain-tech-${timestamp}.dump`;
    const backupPath = path.join(os.tmpdir(), filename);

    const env = {
        ...process.env,
        PGHOST: databaseUrl.hostname,
        PGPORT: databaseUrl.port || "5432",
        PGUSER: decodeURIComponent(databaseUrl.username),
        PGPASSWORD: decodeURIComponent(databaseUrl.password),
        PGDATABASE: databaseName,
        PGSSLMODE: databaseUrl.searchParams.get("sslmode") || "require"
    };

    console.log("Début de la sauvegarde PostgreSQL...");

    const dump = spawn(
        "pg_dump",
        [
            "--no-owner",
            "--no-acl",
            "--format=custom",
            "--verbose"
        ],
        {
            env,
            stdio: ["ignore", "pipe", "pipe"]
        }
    );

    let errorOutput = "";

    dump.stderr.on("data", chunk => {
        errorOutput += chunk.toString();
    });

    const output = fs.createWriteStream(backupPath);

    try {
        const [exitCode] = await Promise.all([
            new Promise((resolve, reject) => {
                dump.once("error", reject);
                dump.once("close", resolve);
            }),
            pipeline(dump.stdout, output)
        ]);

        if (exitCode !== 0) {
            throw new Error(errorOutput || `pg_dump terminé avec le code ${exitCode}`);
        }

        const stats = await fs.promises.stat(backupPath);

        if (stats.size === 0) {
            throw new Error("Le fichier de sauvegarde est vide.");
        }

        console.log(`Sauvegarde créée : ${stats.size} octets`);

        const key = `postgresql/${filename}`;

        await s3.send(new PutObjectCommand({
            Bucket: BUCKET,
            Key: key,
            Body: fs.createReadStream(backupPath),
            ContentLength: stats.size,
            ContentType: "application/octet-stream"
        }));

        console.log("Sauvegarde envoyée vers Cloudflare R2.");

        await deleteOldBackups();

        console.log("Sauvegarde terminée avec succès.");
    } finally {
        await fs.promises.rm(backupPath, { force: true });
    }
}

async function deleteOldBackups() {
    console.log("Vérification des anciennes sauvegardes...");

    const response = await s3.send(
        new ListObjectsV2Command({
            Bucket: BUCKET,
            Prefix: "postgresql/"
        })
    );

    const expirationDate = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const oldFiles = (response.Contents || [])
        .filter(file =>
            file.LastModified &&
            file.LastModified.getTime() < expirationDate
        );

    if (oldFiles.length === 0) {
        console.log("Aucune ancienne sauvegarde à supprimer.");
        return;
    }

    await s3.send(new DeleteObjectsCommand({
        Bucket: BUCKET,
        Delete: {
            Objects: oldFiles.map(file => ({
                Key: file.Key
            })),
            Quiet: true
        }
    }));

    console.log(`${oldFiles.length} ancienne(s) sauvegarde(s) supprimée(s).`);
}

createBackup()
    .catch(error => {
        console.error("ÉCHEC DE LA SAUVEGARDE :", error.message);
        process.exitCode = 1;
    });