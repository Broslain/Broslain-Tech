const pool = require("../config/database");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { once } = require("events");
const cloudinary = require("cloudinary").v2;

// ========================================
// CONFIGURATION CLOUDINARY
// ========================================

cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET
});

// ========================================
// RÉCUPÉRER LES PARAMÈTRES
// ========================================

exports.getSettings = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT settings, logo, updated_at
            FROM platform_settings
            WHERE id = 1
        `);

        if (!result.rows.length) {
            return res.json({
                success: true,
                settings: {},
                logo: null,
                updatedAt: null
            });
        }

        const row = result.rows[0];

        return res.json({
            success: true,
            settings: row.settings || {},
            logo: row.logo || null,
            updatedAt: row.updated_at
        });

    } catch (error) {
        console.error("Erreur récupération paramètres :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les paramètres."
        });
    }
};

// ========================================
// ENREGISTRER LES PARAMÈTRES
// ========================================

exports.updateSettings = async (req, res) => {
    try {
        const settings = req.body.settings || req.body;

        if (
            !settings ||
            typeof settings !== "object" ||
            Array.isArray(settings)
        ) {
            return res.status(400).json({
                success: false,
                message: "Paramètres invalides."
            });
        }

        const result = await pool.query(`
            INSERT INTO platform_settings (
                id,
                settings,
                updated_by,
                updated_at
            )
            VALUES (1, $1::jsonb, $2, CURRENT_TIMESTAMP)

            ON CONFLICT (id)
            DO UPDATE SET
                settings = EXCLUDED.settings,
                updated_by = EXCLUDED.updated_by,
                updated_at = CURRENT_TIMESTAMP

            RETURNING settings, logo, updated_at
        `, [
            JSON.stringify(settings),
            req.user.id
        ]);

        return res.json({
            success: true,
            message: "Paramètres enregistrés avec succès.",
            settings: result.rows[0].settings,
            logo: result.rows[0].logo,
            updatedAt: result.rows[0].updated_at
        });

    } catch (error) {
        console.error("Erreur modification paramètres :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de l'enregistrement."
        });
    }
};

// ========================================
// IMPORTER LE LOGO SUR CLOUDINARY
// ========================================

exports.uploadLogo = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Veuillez sélectionner un logo."
            });
        }

        // Vérifier la configuration Cloudinary
        if (
            !process.env.CLOUDINARY_CLOUD_NAME ||
            !process.env.CLOUDINARY_API_KEY ||
            !process.env.CLOUDINARY_API_SECRET
        ) {
            return res.status(500).json({
                success: false,
                message: "La configuration Cloudinary est incomplète."
            });
        }

        // Envoyer directement le fichier en mémoire vers Cloudinary
        const uploadResult = await new Promise((resolve, reject) => {
            const stream = cloudinary.uploader.upload_stream(
                {
                    folder: "broslain-tech/settings",
                    public_id: `logo-${Date.now()}`,
                    resource_type: "image",
                    overwrite: false
                },
                (error, result) => {
                    if (error) {
                        return reject(error);
                    }

                    resolve(result);
                }
            );

            stream.end(req.file.buffer);
        });

        // URL HTTPS du logo hébergé sur Cloudinary
        const logo = uploadResult.secure_url;

        // Enregistrer l'URL dans PostgreSQL
        const result = await pool.query(`
            INSERT INTO platform_settings (
                id,
                settings,
                logo,
                updated_by,
                updated_at
            )
            VALUES (
                1,
                '{}'::jsonb,
                $1,
                $2,
                CURRENT_TIMESTAMP
            )

            ON CONFLICT (id)
            DO UPDATE SET
                logo = EXCLUDED.logo,
                updated_by = EXCLUDED.updated_by,
                updated_at = CURRENT_TIMESTAMP

            RETURNING settings, logo, updated_at
        `, [
            logo,
            req.user.id
        ]);

        return res.json({
            success: true,
            message: "Logo importé avec succès sur Cloudinary.",
            logo: result.rows[0].logo,
            settings: result.rows[0].settings,
            updatedAt: result.rows[0].updated_at
        });

    } catch (error) {
        console.error("Erreur import Cloudinary :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible d'importer le logo sur Cloudinary."
        });
    }
};

// ========================================
// RÉCUPÉRER LES PARAMÈTRES PUBLICS
// ========================================

exports.getPublicSettings = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT settings, logo
            FROM platform_settings
            WHERE id = 1
        `);

        const row = result.rows[0] || {};
        const settings = row.settings || {};

        const publicSettings = {
            platformName: settings.platformName || "Broslain Tech",
            slogan: settings.slogan || "",
            description: settings.description || "",
            theme: settings.theme || "light",
            primaryColor: settings.primaryColor || "#0B63CE",
            secondaryColor: settings.secondaryColor || "#00C896",
            language: settings.language || "fr",
            currency: settings.currency || "XAF",
            maintenanceMode: settings.maintenanceMode ?? false,
            paymentEnabled: settings.paymentEnabled ?? true
        };

        return res.json({
            success: true,
            logo: row.logo || null,
            settings: publicSettings,
            ...publicSettings
        });

    } catch (error) {
        console.error("Erreur paramètres publics :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les paramètres publics."
        });
    }
};

// ========================================
// SAUVEGARDE COMPLÈTE POSTGRESQL
// ========================================

exports.backupDatabase = async (req, res) => {
    let backupPath = null;

    try {
        // ====================================
        // 1. RÉCUPÉRER DATABASE_URL
        // ====================================

        const databaseUrl = process.env.DATABASE_URL;

        if (!databaseUrl || !databaseUrl.trim()) {
            return res.status(500).json({
                success: false,
                message: "DATABASE_URL n'est pas configurée sur le serveur."
            });
        }

        // ====================================
        // 2. ANALYSER L'URL
        // ====================================

        let database;

        try {
            database = new URL(databaseUrl.trim());
        } catch {
            return res.status(500).json({
                success: false,
                message: "L'adresse PostgreSQL est invalide."
            });
        }

        const databaseName = decodeURIComponent(
            database.pathname.replace(/^\/+/, "")
        );

        // ====================================
        // 3. DIAGNOSTIC SÉCURISÉ
        // ====================================

        const diagnostic = {
            protocol: database.protocol,
            hostnamePresent: Boolean(database.hostname),
            usernamePresent: Boolean(database.username),
            passwordPresent: Boolean(database.password),
            databasePathPresent: Boolean(databaseName),
            port: database.port || "5432"
        };

        console.log(
            "DIAGNOSTIC POSTGRESQL :",
            diagnostic
        );

        // ====================================
        // 4. VÉRIFIER LES INFORMATIONS
        // ====================================

        if (
            !["postgres:", "postgresql:"].includes(database.protocol) ||
            !database.hostname ||
            !database.username ||
            !database.password ||
            !databaseName
        ) {
            return res.status(500).json({
                success: false,
                message: "Les informations de connexion PostgreSQL sont incomplètes.",
                diagnostic
            });
        }

        // ====================================
        // 5. CONFIGURER POSTGRESQL
        // ====================================

        const env = {
            ...process.env,

            PGHOST: database.hostname,

            PGPORT: database.port || "5432",

            PGUSER: decodeURIComponent(database.username),

            PGPASSWORD: decodeURIComponent(database.password),

            PGDATABASE: databaseName,

            PGSSLMODE: "require"
        };

        // ====================================
        // 6. CRÉER LE FICHIER TEMPORAIRE
        // ====================================

        const filename =
            `broslain-tech-backup-${Date.now()}.dump`;

        backupPath = path.join(
            os.tmpdir(),
            filename
        );

        console.log("------------------------------------");
        console.log("DÉBUT SAUVEGARDE POSTGRESQL");
        console.log("Serveur :", database.hostname);
        console.log("Base :", databaseName);
        console.log("------------------------------------");

        // ====================================
        // 7. LANCER PG_DUMP
        // ====================================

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

        dump.stderr.on("data", (chunk) => {
            errorOutput += chunk.toString();
        });

        // ====================================
        // 8. ÉCRIRE LE FICHIER
        // ====================================

        const output = fs.createWriteStream(backupPath);

        dump.stdout.pipe(output);

        // ====================================
        // 9. ATTENDRE LA FIN DE LA SAUVEGARDE
        // ====================================

        const [code] = await Promise.all([
            new Promise((resolve, reject) => {
                dump.once("error", reject);

                dump.once("close", (exitCode) => {
                    resolve(exitCode);
                });
            }),

            once(output, "finish")
        ]);

        // ====================================
        // 10. VÉRIFIER LE RÉSULTAT
        // ====================================

        if (code !== 0) {
            console.error(
                "ERREUR PG_DUMP :",
                errorOutput
            );

            throw new Error(
                errorOutput || "Échec de la sauvegarde."
            );
        }

        // ====================================
        // 11. VÉRIFIER LA TAILLE
        // ====================================

        const stats = await fs.promises.stat(backupPath);

        if (stats.size <= 0) {
            throw new Error(
                "Le fichier de sauvegarde généré est vide."
            );
        }

        console.log(
            "SAUVEGARDE RÉUSSIE :",
            stats.size,
            "octets"
        );

        // ====================================
        // 12. TÉLÉCHARGER LE FICHIER
        // ====================================

        res.download(
            backupPath,
            filename,
            async (error) => {
                try {
                    await fs.promises.unlink(backupPath);
                } catch (cleanupError) {
                    console.error(
                        "Erreur suppression fichier temporaire :",
                        cleanupError.message
                    );
                }

                if (error) {
                    console.error(
                        "Erreur téléchargement :",
                        error.message
                    );

                    if (!res.headersSent) {
                        return res.status(500).json({
                            success: false,
                            message: "Erreur pendant le téléchargement."
                        });
                    }
                }
            }
        );

    } catch (error) {
        console.error(
            "ERREUR SAUVEGARDE POSTGRESQL :",
            error.message
        );

        if (backupPath) {
            try {
                await fs.promises.unlink(backupPath);
            } catch {}
        }

        if (!res.headersSent) {
            let message =
                "La sauvegarde PostgreSQL a échoué. Consultez les journaux Render.";

            if (error.code === "ENOENT") {
                message =
                    "pg_dump est introuvable sur le serveur Render. Le client PostgreSQL doit être installé.";
            }

            return res.status(500).json({
                success: false,
                message
            });
        }

        res.destroy();
    }
};