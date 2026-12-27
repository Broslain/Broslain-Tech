const express = require("express");
const router = express.Router();

// ======================================================
// IMPORTATION DES CONTRÔLEURS
// ======================================================

const adminController = require("../controllers/adminController");
const loginHistoryController = require("../controllers/loginHistoryController");
const securityAlertController = require("../controllers/securityAlertController");
const notificationController = require("../controllers/notificationController");

// ======================================================
// IMPORTATION DU MIDDLEWARE
// ======================================================

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

// ======================================================
// PROTECTION DE TOUTES LES ROUTES ADMINISTRATEUR
// ======================================================

router.use(authenticateToken, requireAdmin);

// ======================================================
// VÉRIFICATION DES CONTRÔLEURS
// ======================================================

const requiredFunctions = [
    // Administration
    ["adminController.getStats", adminController.getStats],
    ["adminController.getUsers", adminController.getUsers],
    ["adminController.updateUser", adminController.updateUser],
    ["adminController.updateUserStatus", adminController.updateUserStatus],
    ["adminController.deleteUser", adminController.deleteUser],

    ["adminController.getAdministrateurs", adminController.getAdministrateurs],
    ["adminController.createAdministrateur", adminController.createAdministrateur],
    ["adminController.updateAdministrateur", adminController.updateAdministrateur],
    ["adminController.updateStatutAdministrateur", adminController.updateStatutAdministrateur],
    ["adminController.deleteAdministrateur", adminController.deleteAdministrateur],

    // Mon profil
    ["adminController.getMonProfil", adminController.getMonProfil],
    ["adminController.updateMonProfil", adminController.updateMonProfil],
    ["adminController.updateMonMotDePasse", adminController.updateMonMotDePasse],

    // Historique des connexions
    ["loginHistoryController.getLoginHistory", loginHistoryController.getLoginHistory],
    ["loginHistoryController.getLoginStatistics", loginHistoryController.getLoginStatistics],

    // Alertes de sécurité
    ["securityAlertController.getSecurityAlerts", securityAlertController.getSecurityAlerts],
    ["securityAlertController.getSecurityAlertStatistics", securityAlertController.getSecurityAlertStatistics],
    ["securityAlertController.updateSecurityAlertStatus", securityAlertController.updateSecurityAlertStatus],

    // Notifications
    ["notificationController.getNotifications", notificationController.getNotifications],
    ["notificationController.getUnreadCount", notificationController.getUnreadCount],
    ["notificationController.markAsRead", notificationController.markAsRead],
    ["notificationController.markAllAsRead", notificationController.markAllAsRead],
    ["notificationController.supprimerNotification", notificationController.supprimerNotification]
];

for (const [name, fn] of requiredFunctions) {
    if (typeof fn !== "function") {
        throw new Error(
            `ERREUR ROUTE ADMIN : ${name} est undefined. Vérifie les exports du contrôleur correspondant.`
        );
    }
}

// ======================================================
// MON PROFIL ADMINISTRATEUR
// ======================================================

// Récupérer les informations du profil
router.get(
    "/profil",
    adminController.getMonProfil
);

// Modifier les informations du profil
router.put(
    "/profil",
    adminController.updateMonProfil
);

// Modifier le mot de passe
router.patch(
    "/profil/mot-de-passe",
    adminController.updateMonMotDePasse
);

// ======================================================
// TABLEAU DE BORD
// ======================================================

router.get(
    "/stats",
    adminController.getStats
);

// ======================================================
// GESTION DES UTILISATEURS
// ======================================================

// Liste des utilisateurs
router.get(
    "/users",
    adminController.getUsers
);

// Modifier un utilisateur
router.put(
    "/users/:id",
    adminController.updateUser
);

// Modifier le statut d'un utilisateur
router.patch(
    "/users/:id/statut",
    adminController.updateUserStatus
);

// Supprimer un utilisateur
router.delete(
    "/users/:id",
    adminController.deleteUser
);

// ======================================================
// GESTION DES ADMINISTRATEURS
// ======================================================

// Liste des administrateurs
router.get(
    "/administrateurs",
    adminController.getAdministrateurs
);

// Créer un administrateur
router.post(
    "/administrateurs",
    adminController.createAdministrateur
);

// Modifier un administrateur
router.put(
    "/administrateurs/:id",
    adminController.updateAdministrateur
);

// Modifier le statut d'un administrateur
router.patch(
    "/administrateurs/:id/statut",
    adminController.updateStatutAdministrateur
);

// Supprimer un administrateur
router.delete(
    "/administrateurs/:id",
    adminController.deleteAdministrateur
);

// ======================================================
// HISTORIQUE DES CONNEXIONS
// ======================================================

// Récupérer l'historique
router.get(
    "/login-history",
    loginHistoryController.getLoginHistory
);

// Statistiques de connexion
router.get(
    "/login-history/statistics",
    loginHistoryController.getLoginStatistics
);

// ======================================================
// ALERTES DE SÉCURITÉ
// ======================================================

// Récupérer les alertes
router.get(
    "/security-alerts",
    securityAlertController.getSecurityAlerts
);

// Statistiques des alertes
router.get(
    "/security-alerts/statistics",
    securityAlertController.getSecurityAlertStatistics
);

// Modifier le statut d'une alerte
router.patch(
    "/security-alerts/:id/status",
    securityAlertController.updateSecurityAlertStatus
);

// ======================================================
// NOTIFICATIONS ADMINISTRATEUR
// ======================================================

// Récupérer les notifications
router.get(
    "/notifications",
    notificationController.getNotifications
);

// Nombre de notifications non lues
router.get(
    "/notifications/unread-count",
    notificationController.getUnreadCount
);

// Marquer une notification comme lue
router.patch(
    "/notifications/:id/read",
    notificationController.markAsRead
);

// Marquer toutes les notifications comme lues
router.patch(
    "/notifications/read-all",
    notificationController.markAllAsRead
);

// Supprimer une notification
router.delete(
    "/notifications/:id",
    notificationController.supprimerNotification
);

// ======================================================
// EXPORTATION DU ROUTER
// ======================================================

module.exports = router;