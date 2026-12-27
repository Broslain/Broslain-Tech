const db = require("../config/database");

// ======================================================
// RÉCUPÉRER LES ALERTES DE SÉCURITÉ
// ======================================================

exports.getSecurityAlerts = async (req, res) => {
    try {
        let limit = parseInt(req.query.limit, 10) || 50;
        let offset = parseInt(req.query.offset, 10) || 0;

        limit = Math.min(Math.max(limit, 1), 100);
        offset = Math.max(offset, 0);

        const statut = req.query.statut;
        const severity = req.query.severity;

        let conditions = [];
        let values = [];
        let index = 1;

        if (statut) {
            conditions.push(`sa.statut = $${index++}`);
            values.push(statut);
        }

        if (severity) {
            conditions.push(`sa.severity = $${index++}`);
            values.push(severity);
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const countResult = await db.query(
            `SELECT COUNT(*) AS total
             FROM security_alerts sa
             ${whereClause}`,
            values
        );

        const total = Number(countResult.rows[0].total);

        values.push(limit);
        values.push(offset);

        const result = await db.query(
            `SELECT
                sa.id,
                sa.user_id,
                sa.email,
                sa.ip_address,
                sa.type,
                sa.severity,
                sa.message,
                sa.statut,
                sa.created_at,
                sa.resolved_at,
                u.nom,
                u.prenom,
                u.role
             FROM security_alerts sa
             LEFT JOIN users u ON u.id = sa.user_id
             ${whereClause}
             ORDER BY
                CASE sa.severity
                    WHEN 'critique' THEN 1
                    WHEN 'elevee' THEN 2
                    WHEN 'moyenne' THEN 3
                    WHEN 'faible' THEN 4
                END,
                sa.created_at DESC
             LIMIT $${index++}
             OFFSET $${index}`,
            values
        );

        return res.json({
            success: true,
            message: "Alertes de sécurité récupérées.",
            alerts: result.rows,
            pagination: {
                total,
                limit,
                offset,
                hasMore: offset + result.rows.length < total
            }
        });

    } catch (error) {
        console.error("Erreur alertes sécurité :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les alertes."
        });
    }
};


// ======================================================
// STATISTIQUES DES ALERTES
// ======================================================

exports.getSecurityAlertStatistics = async (req, res) => {
    try {
        const result = await db.query(`
            SELECT
                COUNT(*) AS total,

                COUNT(*) FILTER (
                    WHERE statut = 'nouvelle'
                ) AS nouvelles,

                COUNT(*) FILTER (
                    WHERE statut = 'en_cours'
                ) AS en_cours,

                COUNT(*) FILTER (
                    WHERE statut = 'resolue'
                ) AS resolues,

                COUNT(*) FILTER (
                    WHERE statut = 'ignoree'
                ) AS ignorees,

                COUNT(*) FILTER (
                    WHERE severity = 'critique'
                      AND statut = 'nouvelle'
                ) AS critiques,

                COUNT(*) FILTER (
                    WHERE severity = 'elevee'
                      AND statut = 'nouvelle'
                ) AS elevees

            FROM security_alerts
        `);

        return res.json({
            success: true,
            statistics: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur statistiques sécurité :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les statistiques."
        });
    }
};


// ======================================================
// MODIFIER LE STATUT D'UNE ALERTE
// ======================================================

// ======================================================
// MODIFIER LE STATUT D'UNE ALERTE
// ======================================================

exports.updateSecurityAlertStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { statut } = req.body || {};

        const allowedStatuses = [
            "nouvelle",
            "en_cours",
            "resolue",
            "ignoree"
        ];

        if (!allowedStatuses.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const result = await db.query(
            `UPDATE security_alerts
             SET statut = $1::varchar,
                 resolved_at = CASE
                    WHEN $1::varchar = 'resolue'
                    THEN CURRENT_TIMESTAMP
                    ELSE NULL
                 END
             WHERE id = $2::bigint
             RETURNING *`,
            [statut, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Alerte introuvable."
            });
        }

        return res.json({
            success: true,
            message: "Statut de l'alerte mis à jour avec succès.",
            alert: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur modification alerte :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de modifier cette alerte.",
            error: error.message
        });
    }
};