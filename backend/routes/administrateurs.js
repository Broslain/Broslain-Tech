const express = require("express");
const router = express.Router();

const {
    getAdministrateurs,
    createAdministrateur,
    updateAdministrateur,
    updateStatutAdministrateur,
    deleteAdministrateur
} = require("../controllers/administrateursController");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

router.use(authenticateToken, requireAdmin);

router.get("/", getAdministrateurs);
router.post("/", createAdministrateur);
router.put("/:id", updateAdministrateur);
router.patch("/:id/statut", updateStatutAdministrateur);
router.delete("/:id", deleteAdministrateur);



module.exports = router;