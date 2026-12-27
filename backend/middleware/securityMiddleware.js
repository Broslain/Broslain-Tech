const db = require("../config/database");

// Récupérer les paramètres de sécurité
const getSecuritySettings = async () => {
    const result = await db.query(`
        SELECT settings
        FROM platform_settings
        WHERE id = 1
    `);

    const settings = result.rows[0]?.settings || {};

    return {
        maxAttempts: Math.max(
            1,
            Math.min(20, Number(settings.maxAttempts) || 5)
        ),

        sessionDuration: Math.max(
            5,
            Math.min(1440, Number(settings.sessionDuration) || 60)
        )
    };
};

// Vérifier si une adresse est temporairement bloquée
exports.checkLoginAttempts = async (email, ip) => {
    const result = await db.query(
        `
        SELECT attempts, locked_until
        FROM login_attempts
        WHERE email = $1 AND ip_address = $2
        `,
        [email, ip]
    );

    if (result.rows.length === 0) {
        return { blocked: false };
    }

    const record = result.rows[0];

    if (
        record.locked_until &&
        new Date(record.locked_until) > new Date()
    ) {
        return {
            blocked: true,
            lockedUntil: record.locked_until
        };
    }

    // Si le blocage est terminé, réinitialiser le compteur
    if (
        record.locked_until &&
        new Date(record.locked_until) <= new Date()
    ) {
        await db.query(
            `
            UPDATE login_attempts
            SET attempts = 0,
                locked_until = NULL,
                updated_at = CURRENT_TIMESTAMP
            WHERE email = $1 AND ip_address = $2
            `,
            [email, ip]
        );
    }

    return { blocked: false };
};

// Enregistrer une tentative échouée
exports.recordFailedLogin = async (email, ip) => {
    const settings = await getSecuritySettings();

    const result = await db.query(
        `
        INSERT INTO login_attempts (
            email,
            ip_address,
            attempts,
            last_attempt
        )
        VALUES ($1, $2, 1, CURRENT_TIMESTAMP)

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
                THEN NULL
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
};

// Réinitialiser après une connexion réussie
exports.resetLoginAttempts = async (email, ip) => {
    await db.query(
        `
        DELETE FROM login_attempts
        WHERE email = $1 AND ip_address = $2
        `,
        [email, ip]
    );
};

// Récupérer la durée de session
exports.getSessionDuration = async () => {
    const settings = await getSecuritySettings();

    return settings.sessionDuration;
};