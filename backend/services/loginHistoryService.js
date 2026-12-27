const db = require("../config/database");

// =============================================
// ENREGISTRER UNE TENTATIVE DE CONNEXION
// =============================================

exports.recordLoginHistory = async ({
    userId = null,
    email,
    ipAddress = null,
    userAgent = null,
    statut,
    motif = null
}) => {
    try {
        await db.query(
            `
            INSERT INTO login_history (
                user_id,
                email,
                ip_address,
                user_agent,
                statut,
                motif
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            `,
            [
                userId,
                email,
                ipAddress,
                userAgent,
                statut,
                motif
            ]
        );

        return true;

    } catch (error) {
        console.error(
            "Erreur enregistrement historique connexion :",
            error.message
        );

        return false;
    }
};


// =============================================
// RÉCUPÉRER L'HISTORIQUE D'UN UTILISATEUR
// =============================================

exports.getUserLoginHistory = async (userId) => {
    const result = await db.query(
        `
        SELECT *
        FROM login_history
        WHERE user_id = $1
        ORDER BY created_at DESC
        `,
        [userId]
    );

    return result.rows;
};


// =============================================
// RÉCUPÉRER TOUT L'HISTORIQUE
// =============================================

exports.getAllLoginHistory = async (limit = 100, offset = 0) => {
    const result = await db.query(
        `
        SELECT
            lh.id,
            lh.user_id,
            lh.email,
            lh.ip_address,
            lh.user_agent,
            lh.statut,
            lh.motif,
            lh.created_at,
            u.nom,
            u.prenom,
            u.role
        FROM login_history lh
        LEFT JOIN users u ON u.id = lh.user_id
        ORDER BY lh.created_at DESC
        LIMIT $1 OFFSET $2
        `,
        [limit, offset]
    );

    return result.rows;
};


// =============================================
// STATISTIQUES DE CONNEXION
// =============================================

exports.getLoginStatistics = async () => {
    const result = await db.query(
        `
        SELECT
            COUNT(*) AS total,

            COUNT(*) FILTER (
                WHERE statut = 'reussie'
            ) AS connexions_reussies,

            COUNT(*) FILTER (
                WHERE statut = 'echouee'
            ) AS connexions_echouees,

            COUNT(*) FILTER (
                WHERE created_at >= CURRENT_DATE
            ) AS tentatives_aujourd_hui

        FROM login_history
        `
    );

    return result.rows[0];
};