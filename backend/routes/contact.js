const express = require("express");
const router = express.Router();

const contactController = require("../controllers/contactController");

const {
  authenticateToken,
  requireAdmin
} = require("../middleware/authMiddleware");

// ==========================================
// ROUTE PUBLIQUE
// ==========================================

// Envoyer un message sans connexion
router.post("/", contactController.createContact);

// ==========================================
// PROTECTION ADMINISTRATEUR
// ==========================================

router.use(authenticateToken, requireAdmin);

// Afficher tous les messages
router.get("/", contactController.getContacts);

// Afficher un message
router.get("/:id", contactController.getContactById);

// Modifier un message
router.put("/:id", contactController.updateContact);

// Modifier uniquement le statut
router.patch("/:id/statut", contactController.updateContactStatus);

// Supprimer un message
router.delete("/:id", contactController.deleteContact);

module.exports = router;