const db = require("../config/database");

// ============================================
// RÉCUPÉRER LES PARAMÈTRES DE SÉCURITÉ
// ============================================

const getSecuritySettings = async () => {
    try {
        const result = await db.query(`
            SELECT settings
            FROM platform_settings
            WHERE id = 1
            LIMIT 1
        `);

        const settings = result.rows[0]?.settings || {};

        const maxAttempts = Number(settings.maxAttempts);
        const sessionDuration = Number(settings.sessionDuration);

        return {
            maxAttempts: Number.isFinite(maxAttempts)
                ? Math.max(1, Math.min(20, Math.floor(maxAttempts)))
                : 5,

            sessionDuration: Number.isFinite(sessionDuration)
                ? Math.max(5, Math.min(1440, Math.floor(sessionDuration)))
                : 60
        };

    } catch (error) {
        console.error(
            "Erreur récupération paramètres sécurité :",
            error.message
        );

        throw new Error(
            "Impossible de récupérer les paramètres de sécurité."
        );
    }
};

// ============================================
// NORMALISER LES DONNÉES
// ============================================

const normalizeEmail = (email) =>
    String(email || "").trim().toLowerCase();

const normalizeIp = (ip) =>
    String(ip || "").trim() || "unknown";

// ============================================
// VÉRIFIER LES TENTATIVES
// ============================================

exports.checkLoginAttempts = async (email, ip) => {
    try {
        email = normalizeEmail(email);
        ip = normalizeIp(ip);

        if (!email) {
            throw new Error("Adresse email invalide.");
        }

        const result = await db.query(
            `
            SELECT
                attempts,
                locked_until,
                (
                    locked_until IS NOT NULL
                    AND locked_until > CURRENT_TIMESTAMP
                ) AS is_locked
            FROM login_attempts
            WHERE email = $1
              AND ip_address = $2
            LIMIT 1
            `,
            [email, ip]
        );

        if (result.rows.length === 0) {
            return { blocked: false };
        }

        const record = result.rows[0];

        if (record.is_locked) {
            return {
                blocked: true,
                lockedUntil: record.locked_until
            };
        }

        // Réinitialisation atomique après expiration du blocage.
        if (
            record.locked_until &&
            !record.is_locked
        ) {
            await db.query(
                `
                UPDATE login_attempts
                SET
                    attempts = 0,
                    locked_until = NULL,
                    updated_at = CURRENT_TIMESTAMP
                WHERE email = $1
                  AND ip_address = $2
                  AND locked_until <= CURRENT_TIMESTAMP
                `,
                [email, ip]
            );
        }

        return { blocked: false };

    } catch (error) {
        console.error(
            "Erreur vérification tentatives :",
            error.message
        );

        throw error;
    }
};

// ============================================
// ENREGISTRER UNE TENTATIVE ÉCHOUÉE
// ============================================

exports.recordFailedLogin = async (email, ip) => {
    try {
        email = normalizeEmail(email);
        ip = normalizeIp(ip);

        if (!email) {
            throw new Error("Adresse email invalide.");
        }

        const settings = await getSecuritySettings();

        const result = await db.query(
            `
            INSERT INTO login_attempts (
                email,
                ip_address,
                attempts,
                last_attempt,
                locked_until,
                updated_at
            )
            VALUES (
                $1,
                $2,
                1,
                CURRENT_TIMESTAMP,
                CASE
                    WHEN $3 <= 1
                    THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes'
                    ELSE NULL
                END,
                CURRENT_TIMESTAMP
            )

            ON CONFLICT (email, ip_address)

            DO UPDATE SET

                attempts = CASE
                    WHEN login_attempts.locked_until IS NOT NULL
                     AND login_attempts.locked_until <= CURRENT_TIMESTAMP
                    THEN 1
                    ELSE login_attempts.attempts + 1
                END,

                locked_until = CASE
                    WHEN login_attempts.locked_until IS NOT NULL
                     AND login_attempts.locked_until <= CURRENT_TIMESTAMP
                    THEN
                        CASE
                            WHEN $3 <= 1
                            THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes'
                            ELSE NULL
                        END

                    WHEN login_attempts.attempts + 1 >= $3
                    THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes'

                    ELSE login_attempts.locked_until
                END,

                last_attempt = CURRENT_TIMESTAMP,
                updated_at = CURRENT_TIMESTAMP

            RETURNING attempts, locked_until
            `,
            [email, ip, settings.maxAttempts]
        );

        return result.rows[0];

    } catch (error) {
        console.error(
            "Erreur enregistrement tentative échouée :",
            error.message
        );

        throw error;
    }
};

// ============================================
// RÉINITIALISER APRÈS CONNEXION RÉUSSIE
// ============================================

exports.resetLoginAttempts = async (email, ip) => {
    try {
        email = normalizeEmail(email);
        ip = normalizeIp(ip);

        if (!email) return;

        await db.query(
            `
            DELETE FROM login_attempts
            WHERE email = $1
              AND ip_address = $2
            `,
            [email, ip]
        );

    } catch (error) {
        console.error(
            "Erreur réinitialisation tentatives :",
            error.message
        );

        throw error;
    }
};

// ============================================
// RÉCUPÉRER LA DURÉE DE SESSION
// ============================================

exports.getSessionDuration = async () => {
    const settings = await getSecuritySettings();

    return settings.sessionDuration;
};