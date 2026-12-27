
const db = require("../config/database");
const {
    createNotification
} = require("./notificationService");

// ======================================================
// CRÉATION D'UNE ALERTE DE SÉCURITÉ
// ======================================================

const createSecurityAlert = async ({
    userId = null,
    email = null,
    ipAddress = null,
    type,
    severity = "moyenne",
    message
}) => {
    try {
        // Éviter les alertes répétitives pendant 30 minutes
        const existing = await db.query(
            `SELECT id
             FROM security_alerts
             WHERE type = $1
               AND COALESCE(email, '') = COALESCE($2, '')
               AND COALESCE(ip_address, '') = COALESCE($3, '')
               AND statut = 'nouvelle'
               AND created_at >= NOW() - INTERVAL '30 minutes'
             LIMIT 1`,
            [type, email, ipAddress]
        );

        if (existing.rows.length > 0) {
            return false;
        }

        // Enregistrer l'alerte
        const result = await db.query(
            `INSERT INTO security_alerts
                (user_id, email, ip_address, type, severity, message)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING *`,
            [userId, email, ipAddress, type, severity, message]
        );

        const alert = result.rows[0];

        // Créer la notification correspondante
        try {
            await createNotification({
                type: "securite",
                titre: "Nouvelle alerte de sécurité",
                message: `${severity.toUpperCase()} : ${message}`,
                lien: "/admin/alertes-securite",
                reference_id: alert.id,
                reference_table: "security_alerts"
            });

        } catch (notificationError) {
            console.error(
                "Erreur notification sécurité :",
                notificationError.message
            );
        }

        console.log(`⚠️ Alerte de sécurité : ${type}`);

        return true;

    } catch (error) {
        console.error(
            "Erreur création alerte sécurité :",
            error.message
        );

        return false;
    }
};


// ======================================================
// ANALYSE AUTOMATIQUE D'UNE CONNEXION
// ======================================================

const analyzeLoginEvent = async ({
    userId = null,
    email,
    ipAddress,
    statut
}) => {
    try {
        if (!email || !ipAddress) {
            return;
        }

        // --------------------------------------------------
        // 1. Plusieurs échecs depuis la même adresse IP
        // --------------------------------------------------

        const failuresByIp = await db.query(
            `SELECT COUNT(*) AS total
             FROM login_history
             WHERE ip_address = $1
               AND statut = 'echouee'
               AND created_at >= NOW() - INTERVAL '15 minutes'`,
            [ipAddress]
        );

        const totalFailuresIp = Number(
            failuresByIp.rows[0].total
        );

        if (totalFailuresIp >= 5) {
            await createSecurityAlert({
                userId,
                email,
                ipAddress,
                type: "tentatives_multiples_ip",
                severity: "elevee",
                message:
                    `${totalFailuresIp} tentatives de connexion échouées ` +
                    `ont été détectées depuis cette adresse IP en 15 minutes.`
            });
        }

        // --------------------------------------------------
        // 2. Une même IP essaie plusieurs comptes
        // --------------------------------------------------

        const multipleAccounts = await db.query(
            `SELECT COUNT(DISTINCT email) AS total
             FROM login_history
             WHERE ip_address = $1
               AND created_at >= NOW() - INTERVAL '15 minutes'`,
            [ipAddress]
        );

        const totalAccounts = Number(
            multipleAccounts.rows[0].total
        );

        if (totalAccounts >= 3) {
            await createSecurityAlert({
                userId,
                email,
                ipAddress,
                type: "plusieurs_comptes_meme_ip",
                severity: "elevee",
                message:
                    `Cette adresse IP a tenté d'accéder à ` +
                    `${totalAccounts} comptes différents en 15 minutes.`
            });
        }

        // --------------------------------------------------
        // 3. Connexion réussie après plusieurs échecs
        // --------------------------------------------------

        if (statut === "reussie") {
            const previousFailures = await db.query(
                `SELECT COUNT(*) AS total
                 FROM login_history
                 WHERE email = $1
                   AND ip_address = $2
                   AND statut = 'echouee'
                   AND created_at >= NOW() - INTERVAL '15 minutes'`,
                [email, ipAddress]
            );

            const totalPreviousFailures = Number(
                previousFailures.rows[0].total
            );

            if (totalPreviousFailures >= 3) {
                await createSecurityAlert({
                    userId,
                    email,
                    ipAddress,
                    type: "connexion_apres_echecs",
                    severity: "moyenne",
                    message:
                        `Une connexion réussie a été détectée après ` +
                        `${totalPreviousFailures} tentatives échouées.`
                });
            }

            // --------------------------------------------------
            // 4. Connexion depuis une nouvelle adresse IP
            // --------------------------------------------------

            if (userId) {
                const previousIp = await db.query(
                    `SELECT id
                     FROM login_history
                     WHERE user_id = $1
                       AND statut = 'reussie'
                       AND ip_address IS NOT NULL
                       AND ip_address <> $2
                     LIMIT 1`,
                    [userId, ipAddress]
                );

                if (previousIp.rows.length > 0) {
                    await createSecurityAlert({
                        userId,
                        email,
                        ipAddress,
                        type: "nouvelle_adresse_ip",
                        severity: "faible",
                        message:
                            "Une connexion a été détectée depuis une adresse IP " +
                            "différente des précédentes connexions réussies."
                    });
                }
            }
        }

    } catch (error) {
        console.error(
            "Erreur analyse sécurité :",
            error.message
        );
    }
};


module.exports = {
    createSecurityAlert,
    analyzeLoginEvent
};
