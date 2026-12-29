const pool = require("../config/database");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");
const os = require("os");
const { once } = require("events");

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
// IMPORTER LE LOGO
// ========================================

exports.uploadLogo = async (req, res) => {
    try {
        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "Veuillez sélectionner un logo."
            });
        }

        const logo = `/uploads/settings/${req.file.filename}`;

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
            message: "Logo importé avec succès.",
            logo: result.rows[0].logo,
            settings: result.rows[0].settings,
            updatedAt: result.rows[0].updated_at
        });

    } catch (error) {
        console.error("Erreur import logo :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible d'importer le logo."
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
        // Vérifier DATABASE_URL
        const databaseUrl = process.env.DATABASE_URL;

        if (!databaseUrl) {
            return res.status(500).json({
                success: false,
                message: "DATABASE_URL n'est pas configurée sur le serveur."
            });
        }

        // Vérifier l'adresse PostgreSQL
        let database;

        try {
            database = new URL(databaseUrl);
        } catch {
            return res.status(500).json({
                success: false,
                message: "L'adresse PostgreSQL est invalide."
            });
        }

        if (
            !database.hostname ||
            !database.username ||
            !database.pathname
        ) {
            return res.status(500).json({
                success: false,
                message: "Les informations de connexion PostgreSQL sont incomplètes."
            });
        }

        const databaseName = decodeURIComponent(
            database.pathname.replace(/^\//, "")
        );

        // Configuration PostgreSQL
        const env = {
            ...process.env,
            PGHOST: database.hostname,
            PGPORT: database.port || "5432",
            PGUSER: decodeURIComponent(database.username),
            PGPASSWORD: decodeURIComponent(database.password),
            PGDATABASE: databaseName,
            PGSSLMODE: "require"
        };

        const filename = `broslain-tech-backup-${Date.now()}.dump`;

        backupPath = path.join(os.tmpdir(), filename);

        console.log("====================================");
        console.log("DÉBUT SAUVEGARDE POSTGRESQL");
        console.log("Serveur :", database.hostname);
        console.log("Base :", databaseName);
        console.log("====================================");

        // Créer le fichier temporaire
        const output = fs.createWriteStream(backupPath);

        // Lancer pg_dump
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

        // Écrire le fichier
        dump.stdout.pipe(output);

        // Attendre la fin de pg_dump
        const [code] = await Promise.all([
            new Promise((resolve, reject) => {
                dump.once("error", reject);

                dump.once("close", (exitCode) => {
                    resolve(exitCode);
                });
            }),

            once(output, "finish")
        ]);

        // Vérifier le code de sortie
        if (code !== 0) {
            console.error("Erreur pg_dump :", errorOutput);

            throw new Error(
                errorOutput || "Échec de la génération PostgreSQL."
            );
        }

        // Vérifier le fichier
        const stats = await fs.promises.stat(backupPath);

        if (!stats.size || stats.size <= 0) {
            throw new Error("La sauvegarde PostgreSQL est vide.");
        }

        console.log(
            "SAUVEGARDE RÉUSSIE :",
            stats.size,
            "octets"
        );

        // Télécharger le fichier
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
            const message = error.code === "ENOENT"
                ? "pg_dump est introuvable sur le serveur. Le client PostgreSQL doit être installé."
                : "La sauvegarde PostgreSQL a échoué. Consultez les journaux Render.";

            return res.status(500).json({
                success: false,
                message
            });
        }

        res.destroy();
    }
};