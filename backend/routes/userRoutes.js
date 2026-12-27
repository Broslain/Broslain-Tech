const express = require("express");
const router = express.Router();

const {
  authenticateToken,
  requireAdmin,
} = require("../middleware/authMiddleware");

const {
  getUsers,
  createUser,
  updateUser,
  updateUserStatus,
  deleteUser,
} = require("../controllers/userController");

// Toutes les routes sont réservées aux administrateurs.
router.use(authenticateToken, requireAdmin);

// Liste des administrateurs et utilisateurs
router.get("/", getUsers);

// Création
router.post("/", createUser);

// Modification
router.put("/:id", updateUser);

// Modification du statut
router.patch("/:id/statut", updateUserStatus);

// Suppression
router.delete("/:id", deleteUser);

module.exports = router;