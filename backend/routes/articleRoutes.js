const express = require("express");
const router = express.Router();

const {
    authenticateToken,
    requireAdmin
} = require("../middleware/authMiddleware");

const uploadArticle = require("../middleware/uploadArticle");

const {
    getArticles,
    getArticleById,
    createArticle,
    updateArticle,
    updateArticleStatus,
    deleteArticle
} = require("../controllers/articleController");

// ============================================
// PROTECTION ADMINISTRATEUR
// ============================================

router.use(authenticateToken);
router.use(requireAdmin);

// ============================================
// LISTE DES ARTICLES
// GET /api/admin/articles
// ============================================

router.get("/", getArticles);

// ============================================
// CONSULTER UN ARTICLE
// GET /api/admin/articles/:id
// ============================================

router.get("/:id", getArticleById);

// ============================================
// CRÉER UN ARTICLE AVEC IMAGE
// POST /api/admin/articles
// ============================================

router.post(
    "/",
    uploadArticle.single("image"),
    createArticle
);

// ============================================
// MODIFIER UN ARTICLE AVEC IMAGE
// PUT /api/admin/articles/:id
// ============================================

router.put(
    "/:id",
    uploadArticle.single("image"),
    updateArticle
);

// ============================================
// CHANGER LE STATUT
// PATCH /api/admin/articles/:id/statut
// ============================================

router.patch("/:id/statut", updateArticleStatus);

// ============================================
// SUPPRIMER UN ARTICLE
// DELETE /api/admin/articles/:id
// ============================================

router.delete("/:id", deleteArticle);

module.exports = router;