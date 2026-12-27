const express = require("express");
const router = express.Router();

const devisController = require("../controllers/devisController");

const {
  authenticateToken,
  requireAdmin
} = require("../middleware/authMiddleware");

// Route publique
router.post("/", devisController.createDevis);

// Routes administrateur
router.get("/", authenticateToken, requireAdmin, devisController.getDevis);

router.get("/:id", authenticateToken, requireAdmin, devisController.getDevisById);

router.put("/:id", authenticateToken, requireAdmin, devisController.updateDevis);

router.delete("/:id", authenticateToken, requireAdmin, devisController.deleteDevis);

module.exports = router;