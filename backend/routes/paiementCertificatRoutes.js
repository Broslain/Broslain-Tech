const express = require("express");

const router = express.Router();

const paiementCertificatController = require(
    "../controllers/paiementCertificatController"
);

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

// ======================================================
// AUTHENTIFICATION
// ======================================================

router.use(authenticateToken);

// ======================================================
// PARAMÈTRES DE PAIEMENT
// ======================================================

// Coordonnées accessibles aux utilisateurs connectés
router.get(
    "/parametres",
    paiementCertificatController.getParametresPaiement
);

// ======================================================
// ROUTES APPRENANT
// ======================================================

// Mes paiements
router.get(
    "/mes-paiements",
    paiementCertificatController.getMesPaiements
);

// Créer un paiement
router.post(
    "/:certificatId",
    paiementCertificatController.creerPaiement
);

// ======================================================
// ROUTES ADMINISTRATEUR
// ======================================================

// Liste des paiements
router.get(
    "/admin",
    requireAdmin,
    paiementCertificatController.getTousLesPaiements
);

// Notifications
router.get(
    "/admin/notifications",
    requireAdmin,
    paiementCertificatController.getNotificationsPaiements
);

// Récupérer les paramètres
router.get(
    "/admin/parametres",
    requireAdmin,
    paiementCertificatController.getParametresPaiement
);

// Modifier les paramètres
router.put(
    "/admin/parametres",
    requireAdmin,
    paiementCertificatController.modifierParametresPaiement
);

// Confirmer un paiement
router.patch(
    "/:id/confirmer",
    requireAdmin,
    paiementCertificatController.confirmerPaiement
);

// Rejeter un paiement
router.patch(
    "/:id/rejeter",
    requireAdmin,
    paiementCertificatController.rejeterPaiement
);

module.exports = router;