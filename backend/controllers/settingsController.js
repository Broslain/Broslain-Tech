const pool = require("../config/database");

// ========================================
// RÉCUPÉRER LES PARAMÈTRES ADMIN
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
                logo: null
            });
        }

        const row = result.rows[0];

        return res.json({
            success: true,
            settings: row.settings,
            logo: row.logo,
            updatedAt: row.updated_at
        });

    } catch (error) {
        console.error("Erreur récupération paramètres :", error);

        res.status(500).json({
            success: false,
            message: "Impossible de récupérer les paramètres."
        });
    }
};

// ========================================
// MODIFIER LES PARAMÈTRES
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

        res.status(500).json({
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
            settings: result.rows[0].settings
        });

    } catch (error) {
        console.error("Erreur import logo :", error);

        res.status(500).json({
            success: false,
            message: "Impossible d'importer le logo."
        });
    }
};

// ========================================
// RÉCUPÉRER LE LOGO PUBLIC
// ========================================

exports.getPublicSettings = async (req, res) => {
    try {
        const result = await pool.query(`
            SELECT settings, logo
            FROM platform_settings
            WHERE id = 1
        `);

        const row = result.rows[0];

        if (!row) {
            return res.status(404).json({
                success: false,
                message: "Paramètres introuvables."
            });
        }

        const settings = row.settings || {};

        // Paramètres autorisés pour le site public
        const publicSettings = {
            platformName: settings.platformName || "Broslain Tech",
            slogan: settings.slogan || "",
            description: settings.description || "",

            // Apparence
            theme: settings.theme || "light",
            primaryColor: settings.primaryColor || "#0B63CE",
            secondaryColor: settings.secondaryColor || "#00C896",

            // Langue et devise
            language: settings.language || "fr",
            currency: settings.currency || "XAF",

            // Fonctionnement de la plateforme
            maintenanceMode: settings.maintenanceMode ?? false,
            paymentEnabled: settings.paymentEnabled ?? true
        };

        return res.status(200).json({
            success: true,
            logo: row.logo || null,
            settings: publicSettings,

            // Compatibilité avec les anciens composants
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