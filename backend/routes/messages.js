const express = require("express");
const router = express.Router();

const {
  authenticateToken,
  requireAdmin
} = require("../middleware/authMiddleware");

const {
  getMessages,
  getMessageById,
  updateMessageStatus,
  deleteMessage,
} = require("../controllers/messageController");

// Toutes les routes sont réservées aux administrateurs
router.use(authenticateToken, requireAdmin);

// Liste des messages
router.get("/", getMessages);

// Consulter un message
router.get("/:id", getMessageById);

// Modifier le statut
router.patch("/:id/statut", updateMessageStatus);

// Supprimer un message
router.delete("/:id", deleteMessage);

module.exports = router;