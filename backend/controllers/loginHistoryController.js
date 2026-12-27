const {
    getAllLoginHistory,
    getLoginStatistics
} = require("../services/loginHistoryService");

// ======================================================
// RÉCUPÉRER L'HISTORIQUE DES CONNEXIONS
// ======================================================

exports.getLoginHistory = async (req, res) => {
    try {
        let limit = parseInt(req.query.limit, 10) || 50;
        let offset = parseInt(req.query.offset, 10) || 0;

        // Sécuriser la pagination
        limit = Math.min(Math.max(limit, 1), 100);
        offset = Math.max(offset, 0);

        const history = await getAllLoginHistory(
            limit + 1,
            offset
        );

        const hasMore = history.length > limit;

        if (hasMore) {
            history.pop();
        }

        return res.status(200).json({
            success: true,
            message: "Historique récupéré avec succès.",
            history,
            pagination: {
                limit,
                offset,
                hasMore
            }
        });

    } catch (error) {
        console.error(
            "ERREUR HISTORIQUE CONNEXIONS :",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer l'historique."
        });
    }
};


// ======================================================
// STATISTIQUES DES CONNEXIONS
// ======================================================

exports.getLoginStatistics = async (req, res) => {
    try {
        const statistics = await getLoginStatistics();

        return res.status(200).json({
            success: true,
            message: "Statistiques récupérées avec succès.",
            statistics
        });

    } catch (error) {
        console.error(
            "ERREUR STATISTIQUES CONNEXIONS :",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les statistiques."
        });
    }
};