const db = require("../config/database");

// ======================================================
// CRÉER UNE SESSION
// ======================================================

exports.createSession = async (userId, tokenId, expiresAt) => {
    try {
        const result = await db.query(
            `
            INSERT INTO user_sessions (
                user_id,
                token_id,
                expires_at,
                revoked,
                created_at
            )
            VALUES ($1, $2, $3, FALSE, CURRENT_TIMESTAMP)
            RETURNING id, user_id, token_id, expires_at, revoked, created_at
            `,
            [userId, tokenId, expiresAt]
        );

        return result.rows[0];

    } catch (error) {
        console.error("Erreur création session :", error);
        throw error;
    }
};


// ======================================================
// VÉRIFIER SI UNE SESSION EST VALIDE
// ======================================================

exports.isSessionValid = async (userId, tokenId) => {
    try {
        const result = await db.query(
            `
            SELECT id
            FROM user_sessions
            WHERE user_id = $1
              AND token_id = $2
              AND revoked = FALSE
              AND expires_at > CURRENT_TIMESTAMP
            LIMIT 1
            `,
            [userId, tokenId]
        );

        return result.rows.length > 0;

    } catch (error) {
        console.error("Erreur vérification session :", error);
        throw error;
    }
};


// ======================================================
// RÉVOQUER UNE SESSION
// ======================================================

exports.revokeSession = async (tokenId) => {
    try {
        const result = await db.query(
            `
            UPDATE user_sessions
            SET revoked = TRUE
            WHERE token_id = $1
              AND revoked = FALSE
            RETURNING id
            `,
            [tokenId]
        );

        return result.rowCount > 0;

    } catch (error) {
        console.error("Erreur révocation session :", error);
        throw error;
    }
};


// ======================================================
// RÉVOQUER TOUTES LES SESSIONS D'UN UTILISATEUR
// ======================================================

exports.revokeAllUserSessions = async (userId) => {
    try {
        const result = await db.query(
            `
            UPDATE user_sessions
            SET revoked = TRUE
            WHERE user_id = $1
              AND revoked = FALSE
            RETURNING id
            `,
            [userId]
        );

        return result.rowCount;

    } catch (error) {
        console.error("Erreur révocation globale :", error);
        throw error;
    }
};


// ======================================================
// RÉCUPÉRER LES SESSIONS D'UN UTILISATEUR
// ======================================================

exports.getUserSessions = async (userId) => {
    try {
        const result = await db.query(
            `
            SELECT
                id,
                user_id,
                expires_at,
                revoked,
                created_at,
                CASE
                    WHEN revoked = TRUE THEN 'révoquée'
                    WHEN expires_at <= CURRENT_TIMESTAMP THEN 'expirée'
                    ELSE 'active'
                END AS status
            FROM user_sessions
            WHERE user_id = $1
            ORDER BY created_at DESC
            `,
            [userId]
        );

        return result.rows;

    } catch (error) {
        console.error("Erreur récupération sessions :", error);
        throw error;
    }
};


// ======================================================
// NETTOYER LES SESSIONS EXPIRÉES
// ======================================================

exports.cleanExpiredSessions = async () => {
    try {
        const result = await db.query(
            `
            DELETE FROM user_sessions
            WHERE expires_at <= CURRENT_TIMESTAMP
               OR revoked = TRUE
            RETURNING id
            `
        );

        console.log(
            `${result.rowCount} session(s) nettoyée(s).`
        );

        return result.rowCount;

    } catch (error) {
        console.error("Erreur nettoyage sessions :", error);
        throw error;
    }
};

// ======================================================
// RÉCUPÉRER LES SESSIONS D'UN UTILISATEUR
// ======================================================

exports.getUserSessions = async (userId, currentTokenId) => {
    try {
        const result = await db.query(
            `
            SELECT
                id,
                expires_at,
                revoked,
                created_at,
                (token_id = $2) AS is_current,
                CASE
                    WHEN revoked = TRUE THEN 'révoquée'
                    WHEN expires_at <= CURRENT_TIMESTAMP THEN 'expirée'
                    ELSE 'active'
                END AS status
            FROM user_sessions
            WHERE user_id = $1
            ORDER BY created_at DESC
            `,
            [userId, currentTokenId]
        );

        return result.rows;

    } catch (error) {
        console.error("Erreur récupération sessions :", error);
        throw error;
    }
};


// ======================================================
// RÉVOQUER UNE SESSION PARTICULIÈRE
// ======================================================

exports.revokeUserSession = async (sessionId, userId) => {
    try {
        const result = await db.query(
            `
            UPDATE user_sessions
            SET revoked = TRUE
            WHERE id = $1
              AND user_id = $2
              AND revoked = FALSE
            RETURNING id
            `,
            [sessionId, userId]
        );

        return result.rowCount > 0;

    } catch (error) {
        console.error("Erreur révocation session individuelle :", error);
        throw error;
    }
};