const notificationService = require("../services/notificationService");

// ======================================================
// NOTIFICATIONS ADMINISTRATEUR
// ======================================================

// RÉCUPÉRER LES NOTIFICATIONS
exports.getNotifications = async (req, res) => {
    try {
        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 20, 1),
            100
        );

        const offset = Math.max(
            parseInt(req.query.offset) || 0,
            0
        );

        const notifications =
            await notificationService.getNotifications(
                limit,
                offset
            );

        return res.status(200).json({
            success: true,
            notifications
        });

    } catch (error) {
        console.error("Erreur récupération notifications :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement des notifications."
        });
    }
};


// COMPTER LES NOTIFICATIONS NON LUES
exports.getUnreadCount = async (req, res) => {
    try {
        const total =
            await notificationService.getUnreadCount();

        return res.status(200).json({
            success: true,
            total
        });

    } catch (error) {
        console.error("Erreur compteur notifications :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de compter les notifications."
        });
    }
};


// MARQUER UNE NOTIFICATION COMME LUE
exports.markAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        const notification =
            await notificationService.markAsRead(id);

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marquée comme lue.",
            notification
        });

    } catch (error) {
        console.error("Erreur marquage notification :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la mise à jour."
        });
    }
};


// TOUT MARQUER COMME LU
exports.markAllAsRead = async (req, res) => {
    try {
        const total =
            await notificationService.markAllAsRead();

        return res.status(200).json({
            success: true,
            message: "Toutes les notifications sont lues.",
            total
        });

    } catch (error) {
        console.error("Erreur marquage global :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la mise à jour."
        });
    }
};


// SUPPRIMER UNE NOTIFICATION
exports.supprimerNotification = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        const notification =
            await notificationService.deleteNotification(id);

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification supprimée avec succès."
        });

    } catch (error) {
        console.error("Erreur suppression notification :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression."
        });
    }
};


// ======================================================
// NOTIFICATIONS DES APPRENANTS
// ======================================================

// RÉCUPÉRER SES NOTIFICATIONS
exports.getMyNotifications = async (req, res) => {
    try {
        const userId = req.user.id;

        const limit = Math.min(
            Math.max(parseInt(req.query.limit) || 20, 1),
            100
        );

        const offset = Math.max(
            parseInt(req.query.offset) || 0,
            0
        );

        const notifications =
            await notificationService.getUserNotifications(
                userId,
                limit,
                offset
            );

        return res.status(200).json({
            success: true,
            notifications
        });

    } catch (error) {
        console.error("Erreur notifications apprenant :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de récupérer les notifications."
        });
    }
};


// COMPTER SES NOTIFICATIONS NON LUES
exports.getMyUnreadCount = async (req, res) => {
    try {
        const total =
            await notificationService.getUserUnreadCount(
                req.user.id
            );

        return res.status(200).json({
            success: true,
            total
        });

    } catch (error) {
        console.error("Erreur compteur apprenant :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de compter les notifications."
        });
    }
};


// MARQUER UNE NOTIFICATION COMME LUE
exports.markMyNotificationAsRead = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        const notification =
            await notificationService.markUserAsRead(
                id,
                req.user.id
            );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification marquée comme lue.",
            notification
        });

    } catch (error) {
        console.error("Erreur lecture notification apprenant :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la mise à jour."
        });
    }
};


// TOUT MARQUER COMME LU
exports.markAllMyNotificationsAsRead = async (req, res) => {
    try {
        const total =
            await notificationService.markAllUserAsRead(
                req.user.id
            );

        return res.status(200).json({
            success: true,
            message: "Toutes les notifications sont lues.",
            total
        });

    } catch (error) {
        console.error("Erreur lecture globale apprenant :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la mise à jour."
        });
    }
};


// SUPPRIMER UNE NOTIFICATION PERSONNELLE
exports.deleteMyNotification = async (req, res) => {
    try {
        const { id } = req.params;

        if (!/^\d+$/.test(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        const notification =
            await notificationService.deleteUserNotification(
                id,
                req.user.id
            );

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Notification supprimée avec succès."
        });

    } catch (error) {
        console.error("Erreur suppression notification apprenant :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression."
        });
    }
};