
const express = require("express");

const router = express.Router();

const exerciceController = require("../controllers/exerciceController");

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

// ======================================================
// AUTHENTIFICATION
// Toutes les routes nécessitent une connexion
// ======================================================

router.use(authenticateToken);

// ======================================================
// ROUTES ADMINISTRATION
// ======================================================

// Liste de tous les exercices
router.get(
    "/admin",
    requireAdmin,
    exerciceController.getAllExercicesAdmin
);

// Détail complet d'un exercice
router.get(
    "/admin/:id",
    requireAdmin,
    exerciceController.getExerciceAdminById
);

// Créer un exercice
router.post(
    "/",
    requireAdmin,
    exerciceController.createExercice
);

// Modifier un exercice
router.put(
    "/:id",
    requireAdmin,
    exerciceController.updateExercice
);

// Supprimer un exercice
router.delete(
    "/:id",
    requireAdmin,
    exerciceController.deleteExercice
);

// Publier un exercice
router.patch(
    "/:id/publier",
    requireAdmin,
    exerciceController.publierExercice
);

// Mettre un exercice en brouillon
router.patch(
    "/:id/brouillon",
    requireAdmin,
    exerciceController.mettreEnBrouillon
);

// Ajouter une question
router.post(
    "/:id/questions",
    requireAdmin,
    exerciceController.createQuestion
);

// Modifier une question
router.put(
    "/questions/:questionId",
    requireAdmin,
    exerciceController.updateQuestion
);

// Supprimer une question
router.delete(
    "/questions/:questionId",
    requireAdmin,
    exerciceController.deleteQuestion
);

// Ajouter une réponse
router.post(
    "/questions/:questionId/reponses",
    requireAdmin,
    exerciceController.createReponse
);

// Modifier une réponse
router.put(
    "/reponses/:reponseId",
    requireAdmin,
    exerciceController.updateReponse
);

// Supprimer une réponse
router.delete(
    "/reponses/:reponseId",
    requireAdmin,
    exerciceController.deleteReponse
);

// ======================================================
// ROUTES APPRENANT : CHEMINS SPÉCIFIQUES
// IMPORTANT : déclarer avant /:id
// ======================================================

// Historique des examens
router.get(
    "/mes-tentatives",
    exerciceController.getMesTentatives
);

// Historique des notes
router.get(
    "/mes-resultats",
    exerciceController.getMesResultats
);

// Soumettre les réponses
router.post(
    "/tentatives/:tentativeId/soumettre",
    exerciceController.soumettreTentative
);

// Consulter le résultat d'une tentative
router.get(
    "/tentatives/:tentativeId/resultat",
    exerciceController.getResultatTentative
);

// ======================================================
// ROUTES APPRENANT : EXERCICES
// ======================================================

// Liste des exercices publiés d'un chapitre
router.get(
    "/",
    exerciceController.getExercices
);

// Démarrer une tentative
router.post(
    "/:id/tentatives",
    exerciceController.demarrerTentative
);

// Détail d'un exercice publié
router.get(
    "/:id",
    exerciceController.getExerciceById
);

// ======================================================
// EXPORTATION
// ======================================================

module.exports = router;