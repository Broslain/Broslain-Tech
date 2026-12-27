const express = require("express");

const router = express.Router();

const tentativeController = require("../controllers/tentativeController");

const {
    authenticateToken
} = require("../middleware/authMiddleware");

// Authentification obligatoire
router.use(authenticateToken);

// Historique de l'apprenant
router.get(
    "/historique",
    tentativeController.getHistorique
);

// Démarrer un exercice
router.post(
    "/:id/demarrer",
    tentativeController.demarrerExercice
);

// Soumettre les réponses
router.post(
    "/:id/soumettre",
    tentativeController.soumettreExercice
);

module.exports = router;