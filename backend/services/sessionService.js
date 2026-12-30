const db = require("../config/database");

// ======================================================
// VALIDATION DES PARAMÈTRES
// ======================================================

const validateUserId = (userId) => {
    const id = Number(userId);

    if (!Number.isSafeInteger(id) || id <= 0) {
        throw new TypeError("Identifiant utilisateur invalide.");
    }

    return id;
};

const validateSessionId = (sessionId) => {
    const id = String(sessionId ?? "").trim();

    if (!/^[1-9]\d*$/.test(id)) {
        throw new TypeError("Identifiant de session invalide.");
    }

    return id;
};

const validateTokenId = (tokenId) => {
    if (
        typeof tokenId !== "string" ||
        tokenId.trim().length === 0 ||
        tokenId.length > 100
    ) {
        throw new TypeError("Identifiant de jeton invalide.");
    }

    return tokenId.trim();
};

const validateExpirationDate = (expiresAt) => {
    const date = new Date(expiresAt);

    if (
        !expiresAt ||
        Number.isNaN(date.getTime()) ||
        date.getTime() <= Date.now()
    ) {
        throw new TypeError("Date d'expiration invalide.");
    }

    return date;
};

// ======================================================
// CRÉER UNE SESSION
// ======================================================

exports.createSession = async (userId, tokenId, expiresAt) => {
    try {
        const validUserId = validateUserId(userId);
        const validTokenId = validateTokenId(tokenId);
        const validExpirationDate = validateExpirationDate(expiresAt);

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
            RETURNING
                id,
                user_id,
                token_id,
                expires_at,
                revoked,
                created_at
            `,
            [
                validUserId,
                validTokenId,
                validExpirationDate
            ]
        );

        return result.rows[0];

    } catch (error) {
        console.error("Erreur création session :", error.message);
        throw error;
    }
};


// ======================================================
// VÉRIFIER SI UNE SESSION EST VALIDE
// ======================================================

exports.isSessionValid = async (userId, tokenId) => {
    try {
        const validUserId = validateUserId(userId);
        const validTokenId = validateTokenId(tokenId);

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
            [validUserId, validTokenId]
        );

        return result.rowCount > 0;

    } catch (error) {
        console.error("Erreur vérification session :", error.message);
        throw error;
    }
};


// ======================================================
// RÉVOQUER UNE SESSION PAR TOKEN
// ======================================================

exports.revokeSession = async (tokenId) => {
    try {
        const validTokenId = validateTokenId(tokenId);

        const result = await db.query(
            `
            UPDATE user_sessions
            SET revoked = TRUE
            WHERE token_id = $1
              AND revoked = FALSE
            RETURNING id
            `,
            [validTokenId]
        );

        return result.rowCount > 0;

    } catch (error) {
        console.error("Erreur révocation session :", error.message);
        throw error;
    }
};


// ======================================================
// RÉVOQUER TOUTES LES SESSIONS D'UN UTILISATEUR
// ======================================================

exports.revokeAllUserSessions = async (userId) => {
    try {
        const validUserId = validateUserId(userId);

        const result = await db.query(
            `
            UPDATE user_sessions
            SET revoked = TRUE
            WHERE user_id = $1
              AND revoked = FALSE
            RETURNING id
            `,
            [validUserId]
        );

        return result.rowCount;

    } catch (error) {
        console.error("Erreur révocation globale :", error.message);
        throw error;
    }
};


// ======================================================
// RÉCUPÉRER LES SESSIONS D'UN UTILISATEUR
// ======================================================

exports.getUserSessions = async (userId, currentTokenId) => {
    try {
        const validUserId = validateUserId(userId);

        const validCurrentTokenId =
            currentTokenId == null
                ? null
                : validateTokenId(currentTokenId);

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
            [validUserId, validCurrentTokenId]
        );

        return result.rows;

    } catch (error) {
        console.error("Erreur récupération sessions :", error.message);
        throw error;
    }
};


// ======================================================
// NETTOYER LES ANCIENNES SESSIONS
// CONSERVATION DE L'HISTORIQUE PENDANT 30 JOURS
// ======================================================

exports.cleanExpiredSessions = async () => {
    try {
        const result = await db.query(
            `
            DELETE FROM user_sessions
            WHERE
                (
                    revoked = TRUE
                    OR expires_at <= CURRENT_TIMESTAMP
                )
                AND created_at < CURRENT_TIMESTAMP - INTERVAL '30 days'
            RETURNING id
            `
        );

        console.log(
            `${result.rowCount} ancienne(s) session(s) supprimée(s).`
        );

        return result.rowCount;

    } catch (error) {
        console.error(
            "Erreur nettoyage anciennes sessions :",
            error.message
        );

        throw error;
    }
};


// ======================================================
// RÉVOQUER UNE SESSION PARTICULIÈRE
// ======================================================

exports.revokeUserSession = async (sessionId, userId) => {
    try {
        const validSessionId = validateSessionId(sessionId);
        const validUserId = validateUserId(userId);

        const result = await db.query(
            `
            UPDATE user_sessions
            SET revoked = TRUE
            WHERE id = $1
              AND user_id = $2
              AND revoked = FALSE
              AND expires_at > CURRENT_TIMESTAMP
            RETURNING id
            `,
            [validSessionId, validUserId]
        );

        return result.rowCount > 0;

    } catch (error) {
        console.error(
            "Erreur révocation session individuelle :",
            error.message
        );

        throw error;
    }
};