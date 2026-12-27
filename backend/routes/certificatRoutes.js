const express = require("express");

const router = express.Router();

const certificatController = require("../controllers/certificatController");

const certificatPdfController = require("../controllers/certificatPdfController");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

// Toutes les routes nécessitent une authentification.
router.use(authenticateToken);

// ======================================================
// MES CERTIFICATS
// GET /api/certificats/mes-certificats
// ======================================================

router.get(
    "/mes-certificats",
    certificatController.getMesCertificats
);

// ======================================================
// DEMANDER UN CERTIFICAT
// POST /api/certificats/demander/:formationId
// ======================================================

router.post(
    "/demander/:formationId",
    certificatController.demanderCertificat
);

// ======================================================
// GÉNÉRER UN CERTIFICAT PDF
// POST /api/certificats/:id/generer-pdf
// ADMIN UNIQUEMENT
// ======================================================

router.post(
    "/:id/generer-pdf",
    requireAdmin,
    certificatPdfController.genererCertificatPDF
);

// ======================================================
// TÉLÉCHARGER UN CERTIFICAT PDF
// GET /api/certificats/:id/telecharger
// ======================================================

router.get(
    "/:id/telecharger",
    certificatPdfController.telechargerCertificatPDF
);

module.exports = router;