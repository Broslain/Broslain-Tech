const pool = require("../config/database");
const { spawn } = require("child_process");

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
    try {
        const databaseUrl = process.env.DATABASE_URL;

        if (!databaseUrl) {
            return res.status(500).json({
                success: false,
                message: "DATABASE_URL n'est pas configurée sur le serveur."
            });
        }

        let database;

        try {
            database = new URL(databaseUrl);
        } catch {
            return res.status(500).json({
                success: false,
                message: "L'adresse de connexion PostgreSQL est invalide."
            });
        }

        const env = {
            ...process.env,
            PGHOST: database.hostname,
            PGPORT: database.port || "5432",
            PGUSER: decodeURIComponent(database.username),
            PGPASSWORD: decodeURIComponent(database.password),
            PGDATABASE: database.pathname.replace(/^\//, ""),
            PGSSLMODE: database.searchParams.get("sslmode") || "require"
        };

        const filename = `broslain-tech-backup-${new Date()
            .toISOString()
            .replace(/[:.]/g, "-")}.dump`;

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
        let responseStarted = false;

        dump.stderr.on("data", (chunk) => {
            errorOutput += chunk.toString();
        });

        dump.on("error", (error) => {
            console.error("Erreur pg_dump :", error);

            if (!responseStarted && !res.headersSent) {
                return res.status(500).json({
                    success: false,
                    message:
                        "pg_dump est introuvable sur le serveur. " +
                        "Installez PostgreSQL Client pour activer cette sauvegarde."
                });
            }

            if (responseStarted) {
                res.destroy(error);
            }
        });

        dump.on("close", (code) => {
            if (code !== 0) {
                console.error("Échec sauvegarde PostgreSQL :", errorOutput);

                if (!res.headersSent) {
                    return res.status(500).json({
                        success: false,
                        message: "La sauvegarde PostgreSQL a échoué."
                    });
                }

                return res.destroy();
            }
        });

        res.setHeader(
            "Content-Type",
            "application/octet-stream"
        );

        res.setHeader(
            "Content-Disposition",
            `attachment; filename="${filename}"`
        );

        responseStarted = true;

        dump.stdout.pipe(res);

    } catch (error) {
        console.error("Erreur sauvegarde base :", error);

        if (!res.headersSent) {
            return res.status(500).json({
                success: false,
                message: "Impossible de sauvegarder la base PostgreSQL."
            });
        }

        res.destroy(error);
    }
};