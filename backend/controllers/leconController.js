const db = require("../config/database");

const path = require("path");
const fs = require("fs");

const TYPES = ["video", "pdf", "texte", "lien"];
const STATUTS = ["publie", "brouillon"];

const isAdmin = (req) => {
    const role = String(req.user?.role || "")
        .trim()
        .toLowerCase();

    return ["admin", "administrateur"].includes(role);
};

const isValidId = (id) => {
    return /^\d+$/.test(String(id)) &&
        BigInt(id) > 0n;
};

// ============================================
// RÉCUPÉRER LES LEÇONS
// ============================================

exports.getLecons = async (req, res) => {
    try {
        const { chapitre_id } = req.query;

        const admin = isAdmin(req);
        const utilisateurId = req.user?.id;

        let sql = `
            SELECT
                l.*,

                c.titre AS chapitre_titre,
                c.formation_id,

                f.titre AS formation_titre,

                ${
                    admin
                        ? `
                            NULL::INTEGER AS progression,
                            NULL::VARCHAR AS statut_progression
                        `
                        : `
                            COALESCE(p.progression, 0)::INTEGER AS progression,
                            COALESCE(p.statut, 'non_commencee') AS statut_progression
                        `
                }

            FROM lecons l

            INNER JOIN chapitres c
                ON c.id = l.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            ${
                admin
                    ? ""
                    : `
                        LEFT JOIN progression_lecons p
                            ON p.lecon_id = l.id
                            AND p.utilisateur_id = $1
                    `
            }

            WHERE 1 = 1
        `;

        const values = [];

        if (!admin) {
            values.push(utilisateurId);

            sql += `
                AND l.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `;
        }

        if (chapitre_id) {
            if (!isValidId(chapitre_id)) {
                return res.status(400).json({
                    success: false,
                    message: "Identifiant de chapitre invalide."
                });
            }

            values.push(chapitre_id);

            sql += ` AND l.chapitre_id = $${values.length}`;
        }

        sql += `
            ORDER BY
                l.ordre ASC,
                l.id ASC
        `;

        const result = await db.query(sql, values);

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            lecons: result.rows
        });

    } catch (error) {
        console.error("ERREUR GET LECONS :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement des leçons."
        });
    }
};

// ============================================
// RÉCUPÉRER UNE LEÇON
// ============================================

exports.getLeconById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de leçon invalide."
            });
        }

        const admin = isAdmin(req);

        const values = [id];

        let sql = `
            SELECT
                l.*,

                c.titre AS chapitre_titre,
                c.formation_id,

                f.titre AS formation_titre
        `;

        if (admin) {
            sql += `
                ,
                NULL::INTEGER AS progression,
                NULL::VARCHAR AS statut_progression
            `;
        } else {
            sql += `
                ,
                COALESCE(p.progression, 0)::INTEGER AS progression,
                COALESCE(p.statut, 'non_commencee') AS statut_progression
            `;
        }

        sql += `
            FROM lecons l

            INNER JOIN chapitres c
                ON c.id = l.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id
        `;

        if (!admin) {
            sql += `
                LEFT JOIN progression_lecons p
                    ON p.lecon_id = l.id
                    AND p.utilisateur_id = $2
            `;

            values.push(req.user.id);
        }

        sql += ` WHERE l.id = $1`;

        if (!admin) {
            sql += `
                AND l.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `;
        }

        const result = await db.query(sql, values);

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Leçon introuvable ou non publiée."
            });
        }

        return res.status(200).json({
            success: true,
            lecon: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR GET LECON :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement de la leçon."
        });
    }
};

// ============================================
// VALIDATION DES DONNÉES
// ============================================

const validateLecon = (data) => {

    const {
        chapitre_id,
        titre,
        type_contenu = "texte",
        statut = "brouillon",
        duree_minutes = 0,
        ordre = 1
    } = data;

    if (!chapitre_id || !titre?.trim()) {
        return "Le chapitre et le titre sont obligatoires.";
    }

    if (!isValidId(chapitre_id)) {
        return "Identifiant de chapitre invalide.";
    }

    if (!TYPES.includes(type_contenu)) {
        return "Type de contenu invalide.";
    }

    if (!STATUTS.includes(statut)) {
        return "Statut invalide.";
    }

    if (
        !Number.isSafeInteger(Number(duree_minutes)) ||
        Number(duree_minutes) < 0
    ) {
        return "La durée doit être un entier positif ou nul.";
    }

    if (
        !Number.isSafeInteger(Number(ordre)) ||
        Number(ordre) < 1
    ) {
        return "L'ordre doit être un entier positif.";
    }

    return null;
};

// ============================================
// CRÉER UNE LEÇON
// ============================================

exports.createLecon = async (req, res) => {
    try {

        const errorMessage = validateLecon(req.body);

        if (errorMessage) {
            return res.status(400).json({
                success: false,
                message: errorMessage
            });
        }

        const {
            chapitre_id,
            titre,
            description = "",
            type_contenu = "texte",
            url_video = "",
            contenu = "",
            duree_minutes = 0,
            ordre = 1,
            statut = "brouillon"
        } = req.body;

        const fichier_pdf = req.file
            ? `/uploads/lecons/${req.file.filename}`
            : null;

        if (type_contenu === "pdf" && !fichier_pdf) {
            return res.status(400).json({
                success: false,
                message: "Veuillez importer un document PDF."
            });
        }

        const chapitre = await db.query(
            "SELECT id FROM chapitres WHERE id = $1",
            [chapitre_id]
        );

        if (chapitre.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Chapitre introuvable."
            });
        }

        const result = await db.query(
            `
            INSERT INTO lecons (
                chapitre_id,
                titre,
                description,
                type_contenu,
                url_video,
                fichier_pdf,
                contenu,
                duree_minutes,
                ordre,
                statut
            )

            VALUES (
                $1,$2,$3,$4,$5,$6,$7,$8,$9,$10
            )

            RETURNING *
            `,
            [
                chapitre_id,
                titre.trim(),
                description,
                type_contenu,
                url_video || null,
                fichier_pdf,
                contenu,
                Number(duree_minutes),
                Number(ordre),
                statut
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Leçon créée avec succès.",
            lecon: result.rows[0]
        });

    } catch (error) {

        console.error("ERREUR CREATE LECON :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de créer la leçon."
        });
    }
};

// ============================================
// MODIFIER UNE LEÇON
// ============================================

exports.updateLecon = async (req, res) => {
    try {

        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de leçon invalide."
            });
        }

        const errorMessage = validateLecon(req.body);

        if (errorMessage) {
            return res.status(400).json({
                success: false,
                message: errorMessage
            });
        }

        const {
            chapitre_id,
            titre,
            description = "",
            type_contenu = "texte",
            url_video = "",
            contenu = "",
            duree_minutes = 0,
            ordre = 1,
            statut = "brouillon"
        } = req.body;

        // Récupération de l'ancienne leçon
        const ancienneLecon = await db.query(
            `
            SELECT fichier_pdf
            FROM lecons
            WHERE id = $1
            `,
            [id]
        );

        if (ancienneLecon.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Leçon introuvable."
            });
        }

        // Nouveau PDF ou conservation de l'ancien
        const fichier_pdf = req.file
            ? `/uploads/lecons/${req.file.filename}`
            : ancienneLecon.rows[0].fichier_pdf;

        if (type_contenu === "pdf" && !fichier_pdf) {
            return res.status(400).json({
                success: false,
                message: "Veuillez importer un document PDF."
            });
        }

        const chapitre = await db.query(
            "SELECT id FROM chapitres WHERE id = $1",
            [chapitre_id]
        );

        if (chapitre.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Chapitre introuvable."
            });
        }

        const result = await db.query(
            `
            UPDATE lecons

            SET
                chapitre_id = $1,
                titre = $2,
                description = $3,
                type_contenu = $4,
                url_video = $5,
                fichier_pdf = $6,
                contenu = $7,
                duree_minutes = $8,
                ordre = $9,
                statut = $10

            WHERE id = $11

            RETURNING *
            `,
            [
                chapitre_id,
                titre.trim(),
                description,
                type_contenu,
                url_video || null,
                fichier_pdf,
                contenu,
                Number(duree_minutes),
                Number(ordre),
                statut,
                id
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Leçon modifiée avec succès.",
            lecon: result.rows[0]
        });

    } catch (error) {

        console.error("ERREUR UPDATE LECON :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de modifier la leçon."
        });
    }
};

// ============================================
// SUPPRIMER UNE LEÇON
// ============================================

exports.deleteLecon = async (req, res) => {
    try {

        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        const result = await db.query(
            `
            DELETE FROM lecons
            WHERE id = $1
            RETURNING id
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Leçon introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Leçon supprimée avec succès."
        });

    } catch (error) {

        console.error("ERREUR DELETE LECON :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de supprimer la leçon."
        });
    }
};

// ============================================
// TÉLÉCHARGEMENT PDF SÉCURISÉ
// ============================================

exports.downloadLeconPdf = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de leçon invalide."
            });
        }

        const admin = isAdmin(req);

        const result = await db.query(
            `
            SELECT
                l.id,
                l.titre,
                l.type_contenu,
                l.fichier_pdf,
                l.statut AS lecon_statut,
                c.statut AS chapitre_statut,
                f.statut AS formation_statut

            FROM lecons l

            INNER JOIN chapitres c
                ON c.id = l.chapitre_id

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE l.id = $1

            ${admin ? "" : `
                AND l.statut = 'publie'
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `}
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Leçon introuvable ou non accessible."
            });
        }

        const lecon = result.rows[0];

        if (
            lecon.type_contenu !== "pdf" ||
            !lecon.fichier_pdf
        ) {
            return res.status(404).json({
                success: false,
                message: "Aucun document PDF disponible."
            });
        }

        const nomFichier = path.basename(
            lecon.fichier_pdf
        );

        const dossierPDF = path.resolve(
            __dirname,
            "../uploads/lecons"
        );

        const cheminFichier = path.resolve(
            dossierPDF,
            nomFichier
        );

        if (
            !cheminFichier.startsWith(
                dossierPDF + path.sep
            )
        ) {
            return res.status(403).json({
                success: false,
                message: "Accès au fichier refusé."
            });
        }

        if (
            !fs.existsSync(cheminFichier) ||
            !fs.statSync(cheminFichier).isFile()
        ) {
            return res.status(404).json({
                success: false,
                message: "Document PDF introuvable."
            });
        }

        res.setHeader(
            "Content-Type",
            "application/pdf"
        );

        res.setHeader(
            "Content-Disposition",
            `inline; filename="${nomFichier}"`
        );

        res.setHeader(
            "X-Content-Type-Options",
            "nosniff"
        );

        res.setHeader(
            "Cache-Control",
            "private, no-store"
        );

        return res.sendFile(
            cheminFichier,
            (error) => {
                if (error && !res.headersSent) {
                    console.error(
                        "ERREUR ENVOI PDF :",
                        error
                    );

                    res.status(500).json({
                        success: false,
                        message: "Impossible de transmettre le PDF."
                    });
                }
            }
        );

    } catch (error) {
        console.error(
            "ERREUR TÉLÉCHARGEMENT PDF :",
            error
        );

        return res.status(500).json({
            success: false,
            message: "Erreur lors du téléchargement du PDF."
        });
    }
};