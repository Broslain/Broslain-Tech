const express = require("express");
const router = express.Router();

const authController = require("../controllers/authController");

const {
    authenticateToken
} = require("../middleware/authMiddleware");

const notificationController = require("../controllers/notificationController");


// ======================================================
// TEST DES ROUTES
// ======================================================

router.get("/test", (req, res) => {
    res.json({
        success: true,
        message: "Routes auth chargées."
    });
});


// ======================================================
// INSCRIPTION
// ======================================================

router.post("/register", authController.register);


// ======================================================
// CONNEXION
// ======================================================

router.post("/login", authController.login);


// ======================================================
// CONNEXION ADMINISTRATEUR
// ======================================================

router.post("/admin/login", authController.loginAdmin);


// ======================================================
// DÉCONNEXION DE LA SESSION ACTUELLE
// ======================================================

router.post(
    "/logout",
    authenticateToken,
    authController.logout
);


// ======================================================
// DÉCONNEXION DE TOUS LES APPAREILS
// ======================================================

router.post(
    "/logout-all",
    authenticateToken,
    authController.logoutAll
);


// ======================================================
// SÉCURITÉ DU COMPTE
// ======================================================

// Récupérer toutes les sessions
router.get(
    "/sessions",
    authenticateToken,
    authController.getMySessions
);


// Déconnecter un appareil particulier
router.delete(
    "/sessions/:id",
    authenticateToken,
    authController.revokeMySession
);

// ======================================================
// PROFIL ET PARAMÈTRES UTILISATEUR
// ======================================================

// Récupérer son profil
router.get(
    "/me",
    authenticateToken,
    authController.getMyProfile
);

// Modifier ses informations personnelles
router.put(
    "/me",
    authenticateToken,
    authController.updateMyProfile
);

// Modifier son mot de passe
router.put(
    "/change-password",
    authenticateToken,
    authController.changeMyPassword
);

// ======================================================
// PRÉFÉRENCES DE NOTIFICATIONS
// ======================================================

router.get(
    "/notification-settings",
    authenticateToken,
    authController.getNotificationSettings
);

router.put(
    "/notification-settings",
    authenticateToken,
    authController.updateNotificationSettings
);

// ======================================================
// NOTIFICATIONS PERSONNELLES DES APPRENANTS
// ======================================================

router.get(
    "/notifications",
    authenticateToken,
    notificationController.getMyNotifications
);

router.get(
    "/notifications/unread-count",
    authenticateToken,
    notificationController.getMyUnreadCount
);

router.patch(
    "/notifications/:id/read",
    authenticateToken,
    notificationController.markMyNotificationAsRead
);

router.patch(
    "/notifications/read-all",
    authenticateToken,
    notificationController.markAllMyNotificationsAsRead
);

router.delete(
    "/notifications/:id",
    authenticateToken,
    notificationController.deleteMyNotification
);

console.log("AUTH ROUTES CHARGÉES");

module.exports = router;