const express = require("express");

const router = express.Router();

const chapitreController = require("../controllers/chapitreController");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

router.use(authenticateToken);

// Consultation
router.get("/", chapitreController.getChapitres);
router.get("/:id", chapitreController.getChapitreById);

// Administration
router.post("/", requireAdmin, chapitreController.createChapitre);
router.put("/:id", requireAdmin, chapitreController.updateChapitre);
router.delete("/:id", requireAdmin, chapitreController.deleteChapitre);

module.exports = router;