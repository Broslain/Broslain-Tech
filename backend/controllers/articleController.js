const db = require("../config/database");

// ========================================
// LISTE DES ARTICLES ADMIN + STATISTIQUES
// ========================================

exports.getArticles = async (req, res) => {
    try {
        const page = Math.max(1, Number(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 8));
        const offset = (page - 1) * limit;

        const recherche = (req.query.recherche || "").trim();
        const categorie = req.query.categorie || "";
        const statut = req.query.statut || "";

        const values = [];
        const conditions = [];

        if (recherche) {
            values.push(`%${recherche}%`);
            conditions.push(`
                (
                    a.titre ILIKE $${values.length}
                    OR a.description ILIKE $${values.length}
                    OR a.contenu ILIKE $${values.length}
                )
            `);
        }

        if (categorie) {
            values.push(categorie);
            conditions.push(`a.categorie = $${values.length}`);
        }

        if (statut) {
            values.push(statut);
            conditions.push(`a.statut = $${values.length}`);
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const count = await db.query(
            `
            SELECT COUNT(*) AS total
            FROM articles a
            ${where}
            `,
            values
        );

        const result = await db.query(
            `
            SELECT
                a.id,
                a.titre,
                a.description,
                a.contenu,
                a.categorie,
                a.image,
                a.statut,
                a.auteur_id,
                a.date_publication,
                a.created_at,
                u.nom AS auteur
            FROM articles a
            LEFT JOIN users u ON u.id = a.auteur_id
            ${where}
            ORDER BY a.created_at DESC
            LIMIT $${values.length + 1}
            OFFSET $${values.length + 2}
            `,
            [...values, limit, offset]
        );

        const statsResult = await db.query(`
            SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE statut = 'publie') AS publies,
                COUNT(*) FILTER (WHERE statut = 'planifie') AS planifies,
                COUNT(*) FILTER (WHERE statut = 'brouillon') AS brouillons
            FROM articles
        `);

        const stats = statsResult.rows[0];
        const total = Number(count.rows[0].total);

        return res.json({
            success: true,
            articles: result.rows,
            stats: {
                total: Number(stats.total),
                publies: Number(stats.publies),
                planifies: Number(stats.planifies),
                brouillons: Number(stats.brouillons)
            },
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        console.error("Erreur getArticles :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement des articles.",
            error: error.message
        });
    }
};


// ========================================
// CONSULTER UN ARTICLE ADMIN
// ========================================

exports.getArticleById = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            `
            SELECT
                a.*,
                u.nom AS auteur
            FROM articles a
            LEFT JOIN users u ON u.id = a.auteur_id
            WHERE a.id = $1
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Article introuvable."
            });
        }

        return res.json({
            success: true,
            article: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur getArticleById :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la consultation.",
            error: error.message
        });
    }
};


// ========================================
// AJOUTER UN ARTICLE AVEC IMAGE
// ========================================

exports.createArticle = async (req, res) => {
    try {
        const {
            titre,
            description,
            contenu,
            categorie,
            statut
        } = req.body;

        if (
            !titre?.trim() ||
            !contenu?.trim() ||
            !categorie?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Le titre, le contenu et la catégorie sont obligatoires."
            });
        }

        const image = req.file
            ? `/uploads/${req.file.filename}`
            : null;

        const statuts = ["publie", "brouillon", "planifie"];

        const selectedStatus = statuts.includes(statut)
            ? statut
            : "brouillon";

        const result = await db.query(
            `
            INSERT INTO articles (
                titre,
                description,
                contenu,
                categorie,
                image,
                statut,
                auteur_id,
                date_publication
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
            RETURNING *
            `,
            [
                titre.trim(),
                description || null,
                contenu.trim(),
                categorie.trim(),
                image,
                selectedStatus,
                req.user.id,
                selectedStatus === "publie" ? new Date() : null
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Article créé avec succès.",
            article: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR DÉTAILLÉE CREATE ARTICLE :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la création de l'article.",
            error: error.message,
            code: error.code
        });
    }
};


// ========================================
// MODIFIER UN ARTICLE AVEC IMAGE
// ========================================

exports.updateArticle = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            titre,
            description,
            contenu,
            categorie,
            statut
        } = req.body;

        console.log("========== MODIFICATION ARTICLE ==========");
        console.log("ID :", id);
        console.log("BODY :", req.body);
        console.log("FICHIER :", req.file);

        if (
            !titre?.trim() ||
            !contenu?.trim() ||
            !categorie?.trim()
        ) {
            return res.status(400).json({
                success: false,
                message: "Le titre, le contenu et la catégorie sont obligatoires."
            });
        }

        const statuts = ["publie", "brouillon", "planifie"];

        if (!statuts.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide.",
                statut_recu: statut
            });
        }

        // Vérifier que l'article existe
        const articleExistant = await db.query(
            `
            SELECT id, image, date_publication
            FROM articles
            WHERE id = $1
            `,
            [id]
        );

        if (articleExistant.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Article introuvable."
            });
        }

        // Conserver l'image précédente si aucune nouvelle image
        const ancienneImage = articleExistant.rows[0].image;

        const nouvelleImage = req.file
            ? `/uploads/${req.file.filename}`
            : ancienneImage;

        const result = await db.query(
            `
            UPDATE articles
            SET
                titre = $1,
                description = $2,
                contenu = $3,
                categorie = $4,
                image = $5,
                statut = $6,
                date_publication = CASE
                    WHEN $6 = 'publie'
                    THEN COALESCE(date_publication, CURRENT_TIMESTAMP)
                    ELSE NULL
                END,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $7
            RETURNING *
            `,
            [
                titre.trim(),
                description || null,
                contenu.trim(),
                categorie.trim(),
                nouvelleImage,
                statut,
                id
            ]
        );

        console.log("ARTICLE MODIFIÉ :", result.rows[0]);

        return res.json({
            success: true,
            message: "Article modifié avec succès.",
            article: result.rows[0]
        });

    } catch (error) {
        console.error("========== ERREUR UPDATE ARTICLE ==========");
        console.error("Message :", error.message);
        console.error("Code PostgreSQL :", error.code);
        console.error("Détail :", error.detail);
        console.error("Table :", error.table);
        console.error("Colonne :", error.column);
        console.error("Contrainte :", error.constraint);
        console.error("Stack :", error.stack);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la modification.",
            error: error.message,
            code: error.code,
            detail: error.detail,
            column: error.column
        });
    }
};


// ========================================
// MODIFIER LE STATUT
// ========================================

exports.updateArticleStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { statut } = req.body;

        const statuts = ["publie", "brouillon", "planifie"];

        if (!statuts.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const result = await db.query(
            `
            UPDATE articles
            SET
                statut = $1,
                date_publication = CASE
                    WHEN $1 = 'publie'
                    THEN CURRENT_TIMESTAMP
                    ELSE NULL
                END,
                updated_at = CURRENT_TIMESTAMP
            WHERE id = $2
            RETURNING *
            `,
            [statut, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Article introuvable."
            });
        }

        return res.json({
            success: true,
            message: "Statut modifié avec succès.",
            article: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur updateArticleStatus :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du changement de statut.",
            error: error.message,
            code: error.code
        });
    }
};


// ========================================
// SUPPRIMER UN ARTICLE
// ========================================

exports.deleteArticle = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            `
            DELETE FROM articles
            WHERE id = $1
            RETURNING id
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Article introuvable."
            });
        }

        return res.json({
            success: true,
            message: "Article supprimé avec succès."
        });

    } catch (error) {
        console.error("Erreur deleteArticle :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression.",
            error: error.message
        });
    }
};


// ========================================
// LISTE PUBLIQUE DES ARTICLES
// ========================================

exports.getPublicArticles = async (req, res) => {
    try {
        const recherche = (req.query.recherche || "").trim();
        const categorie = (req.query.categorie || "").trim();

        const values = [];

        const conditions = [
            "a.statut = 'publie'",
            "(a.date_publication IS NULL OR a.date_publication <= CURRENT_TIMESTAMP)"
        ];

        if (recherche) {
            values.push(`%${recherche}%`);

            conditions.push(`
                (
                    a.titre ILIKE $${values.length}
                    OR a.description ILIKE $${values.length}
                    OR a.contenu ILIKE $${values.length}
                )
            `);
        }

        if (categorie) {
            values.push(categorie);
            conditions.push(`a.categorie = $${values.length}`);
        }

        const result = await db.query(
            `
            SELECT
                a.id,
                a.titre,
                a.description,
                a.contenu,
                a.categorie,
                a.image,
                a.statut,
                a.auteur_id,
                a.date_publication,
                a.created_at,
                u.nom AS auteur
            FROM articles a
            LEFT JOIN users u ON u.id = a.auteur_id
            WHERE ${conditions.join(" AND ")}
            ORDER BY
                a.date_publication DESC NULLS LAST,
                a.created_at DESC
            `,
            values
        );

        return res.json({
            success: true,
            total: result.rows.length,
            articles: result.rows
        });

    } catch (error) {
        console.error("Erreur getPublicArticles :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de charger les articles.",
            error: error.message
        });
    }
};


// ========================================
// DÉTAIL D'UN ARTICLE PUBLIC
// ========================================

exports.getPublicArticleById = async (req, res) => {
    try {
        const { id } = req.params;

        const result = await db.query(
            `
            SELECT
                a.id,
                a.titre,
                a.description,
                a.contenu,
                a.categorie,
                a.image,
                a.statut,
                a.date_publication,
                a.created_at,
                u.nom AS auteur
            FROM articles a
            LEFT JOIN users u ON u.id = a.auteur_id
            WHERE a.id = $1
            AND a.statut = 'publie'
            AND (
                a.date_publication IS NULL
                OR a.date_publication <= CURRENT_TIMESTAMP
            )
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Article introuvable ou non disponible."
            });
        }

        return res.json({
            success: true,
            article: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur getPublicArticleById :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de consulter cet article.",
            error: error.message
        });
    }
};