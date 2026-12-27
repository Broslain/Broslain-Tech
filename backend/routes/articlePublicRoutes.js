const express = require("express");
const router = express.Router();

const {
    getPublicArticles,
    getPublicArticleById
} = require("../controllers/articleController");

// ======================================
// ROUTES PUBLIQUES DU BLOG
// ======================================

// Liste des articles publiés
router.get("/public", getPublicArticles);

// Détails d'un article publié
router.get("/public/:id", getPublicArticleById);

module.exports = router;