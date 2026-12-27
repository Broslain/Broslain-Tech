const express = require("express");

const router = express.Router();

const progressionController = require(
    "../controllers/progressionController"
);

const {
    authenticateToken
} = require("../middleware/authMiddleware");

// Toutes les routes nécessitent une authentification.
router.use(authenticateToken);

// Progression générale
router.get(
    "/",
    progressionController.getProgression
);

// Statistiques
router.get(
    "/statistiques",
    progressionController.getStatistiques
);

// Enregistrer une progression
router.post(
    "/",
    progressionController.saveProgression
);

// Démarrer une vidéo
router.post(
    "/visionnage/:leconId/demarrer",
    progressionController.demarrerVisionnage
);

// Envoyer un signal de lecture
router.post(
    "/visionnage/:leconId/coeur",
    progressionController.heartbeatVisionnage
);

// Consulter le temps visionné
router.get(
    "/visionnage/:leconId",
    progressionController.getVisionnage
);

module.exports = router;