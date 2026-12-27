const db = require("../config/database");

// ======================================================
// NOTIFICATIONS ADMINISTRATEUR
// ======================================================

// Créer une notification administrateur
const createNotification = async ({
    type,
    titre,
    message,
    lien = null,
    reference_id = null,
    reference_table = null
}) => {
    const result = await db.query(
        `INSERT INTO admin_notifications (
            type, titre, message, lien,
            reference_id, reference_table
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *`,
        [type, titre, message, lien, reference_id, reference_table]
    );

    return result.rows[0];
};

// Récupérer les notifications administrateur
const getNotifications = async (limit = 20, offset = 0) => {
    const result = await db.query(
        `SELECT *
         FROM admin_notifications
         ORDER BY created_at DESC
         LIMIT $1 OFFSET $2`,
        [limit, offset]
    );

    return result.rows;
};

// Compter les notifications non lues
const getUnreadCount = async () => {
    const result = await db.query(
        `SELECT COUNT(*) AS total
         FROM admin_notifications
         WHERE lu = FALSE`
    );

    return Number(result.rows[0].total);
};

// Marquer comme lue
const markAsRead = async (id) => {
    const result = await db.query(
        `UPDATE admin_notifications
         SET lu = TRUE
         WHERE id = $1
         RETURNING *`,
        [id]
    );

    return result.rows[0] || null;
};

// Tout marquer comme lu
const markAllAsRead = async () => {
    const result = await db.query(
        `UPDATE admin_notifications
         SET lu = TRUE
         WHERE lu = FALSE`,
        []
    );

    return result.rowCount;
};

// Supprimer une notification
const deleteNotification = async (id) => {
    const result = await db.query(
        `DELETE FROM admin_notifications
         WHERE id = $1
         RETURNING *`,
        [id]
    );

    return result.rows[0] || null;
};


// ======================================================
// NOTIFICATIONS DES APPRENANTS
// ======================================================

const PREFERENCES_AUTORISEES = [
    "nouvelles_formations",
    "nouveaux_cours",
    "exercices",
    "examens",
    "certificats",
    "paiements",
    "annonces"
];

// Créer une notification personnelle
const createUserNotification = async ({
    user_id,
    type,
    titre,
    message,
    lien = null,
    reference_id = null,
    reference_table = null,
    preference
}) => {
    if (!PREFERENCES_AUTORISEES.includes(preference)) {
        throw new Error("Préférence de notification invalide.");
    }

    // Vérifier les préférences de l'apprenant
    const settings = await db.query(
        `SELECT ${preference}
         FROM user_notification_settings
         WHERE user_id = $1`,
        [user_id]
    );

    // Si la préférence est désactivée, ne pas notifier
    if (
        settings.rows.length > 0 &&
        settings.rows[0][preference] === false
    ) {
        return null;
    }

    const result = await db.query(
        `INSERT INTO user_notifications (
            user_id,
            type,
            titre,
            message,
            lien,
            reference_id,
            reference_table
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *`,
        [
            user_id,
            type,
            titre,
            message,
            lien,
            reference_id,
            reference_table
        ]
    );

    return result.rows[0];
};


// Récupérer les notifications d'un apprenant
const getUserNotifications = async (userId, limit = 20, offset = 0) => {
    const result = await db.query(
        `SELECT *
         FROM user_notifications
         WHERE user_id = $1
         ORDER BY created_at DESC
         LIMIT $2 OFFSET $3`,
        [userId, limit, offset]
    );

    return result.rows;
};


// Compter les notifications non lues
const getUserUnreadCount = async (userId) => {
    const result = await db.query(
        `SELECT COUNT(*) AS total
         FROM user_notifications
         WHERE user_id = $1
         AND lu = FALSE`,
        [userId]
    );

    return Number(result.rows[0].total);
};


// Marquer une notification comme lue
const markUserAsRead = async (id, userId) => {
    const result = await db.query(
        `UPDATE user_notifications
         SET lu = TRUE
         WHERE id = $1
         AND user_id = $2
         RETURNING *`,
        [id, userId]
    );

    return result.rows[0] || null;
};


// Tout marquer comme lu
const markAllUserAsRead = async (userId) => {
    const result = await db.query(
        `UPDATE user_notifications
         SET lu = TRUE
         WHERE user_id = $1
         AND lu = FALSE`,
        [userId]
    );

    return result.rowCount;
};


// Supprimer une notification personnelle
const deleteUserNotification = async (id, userId) => {
    const result = await db.query(
        `DELETE FROM user_notifications
         WHERE id = $1
         AND user_id = $2
         RETURNING *`,
        [id, userId]
    );

    return result.rows[0] || null;
};


// ======================================================
// EXPORTATIONS
// ======================================================

module.exports = {
    // Administrateur
    createNotification,
    getNotifications,
    getUnreadCount,
    markAsRead,
    markAllAsRead,
    deleteNotification,

    // Apprenants
    createUserNotification,
    getUserNotifications,
    getUserUnreadCount,
    markUserAsRead,
    markAllUserAsRead,
    deleteUserNotification
};