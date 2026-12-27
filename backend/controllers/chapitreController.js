const db = require("../config/database");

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
// RÉCUPÉRER LES CHAPITRES
// ============================================

exports.getChapitres = async (req, res) => {
    try {
        const { formation_id } = req.query;

        const admin = isAdmin(req);

        let sql = `
            SELECT
                c.*,
                COUNT(l.id)::INTEGER AS nombre_lecons

            FROM chapitres c

            LEFT JOIN lecons l
                ON l.chapitre_id = c.id
                ${admin ? "" : "AND l.statut = 'publie'"}

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE 1 = 1
        `;

        const values = [];

        // Les apprenants ne voient que les contenus publiés
        if (!admin) {
            sql += `
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `;
        }

        if (formation_id) {
            if (!isValidId(formation_id)) {
                return res.status(400).json({
                    success: false,
                    message: "Identifiant de formation invalide."
                });
            }

            values.push(formation_id);
            sql += ` AND c.formation_id = $${values.length}`;
        }

        sql += `
            GROUP BY c.id
            ORDER BY c.ordre ASC, c.id ASC
        `;

        const result = await db.query(sql, values);

        return res.status(200).json({
            success: true,
            total: result.rows.length,
            chapitres: result.rows
        });

    } catch (error) {
        console.error("ERREUR GET CHAPITRES :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement des chapitres."
        });
    }
};


// ============================================
// RÉCUPÉRER UN CHAPITRE
// ============================================

exports.getChapitreById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!isValidId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de chapitre invalide."
            });
        }

        const admin = isAdmin(req);

        const result = await db.query(
            `
            SELECT
                c.*,
                COUNT(l.id)::INTEGER AS nombre_lecons

            FROM chapitres c

            LEFT JOIN lecons l
                ON l.chapitre_id = c.id
                ${admin ? "" : "AND l.statut = 'publie'"}

            INNER JOIN formations f
                ON f.id = c.formation_id

            WHERE c.id = $1

            ${admin ? "" : `
                AND c.statut = 'publie'
                AND f.statut = 'publie'
            `}

            GROUP BY c.id
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Chapitre introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            chapitre: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR GET CHAPITRE :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement du chapitre."
        });
    }
};


// ============================================
// CRÉER UN CHAPITRE
// ============================================

exports.createChapitre = async (req, res) => {
    try {
        const {
            formation_id,
            titre,
            description = "",
            ordre = 1,
            statut = "brouillon"
        } = req.body;

        if (!formation_id || !titre?.trim()) {
            return res.status(400).json({
                success: false,
                message: "La formation et le titre sont obligatoires."
            });
        }

        if (!isValidId(formation_id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant de formation invalide."
            });
        }

        if (!STATUTS.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const ordreNumber = Number(ordre);

        if (!Number.isSafeInteger(ordreNumber) || ordreNumber < 1) {
            return res.status(400).json({
                success: false,
                message: "L'ordre doit être un entier positif."
            });
        }

        const formation = await db.query(
            "SELECT id FROM formations WHERE id = $1",
            [formation_id]
        );

        if (formation.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Formation introuvable."
            });
        }

        const result = await db.query(
            `
            INSERT INTO chapitres (
                formation_id,
                titre,
                description,
                ordre,
                statut
            )
            VALUES ($1, $2, $3, $4, $5)
            RETURNING *
            `,
            [
                formation_id,
                titre.trim(),
                description,
                ordreNumber,
                statut
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Chapitre créé avec succès.",
            chapitre: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR CREATE CHAPITRE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de créer le chapitre."
        });
    }
};


// ============================================
// MODIFIER UN CHAPITRE
// ============================================

exports.updateChapitre = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            formation_id,
            titre,
            description = "",
            ordre = 1,
            statut = "brouillon"
        } = req.body;

        if (!isValidId(id) || !isValidId(formation_id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        if (!titre?.trim()) {
            return res.status(400).json({
                success: false,
                message: "Le titre est obligatoire."
            });
        }

        if (!STATUTS.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const ordreNumber = Number(ordre);

        if (!Number.isSafeInteger(ordreNumber) || ordreNumber < 1) {
            return res.status(400).json({
                success: false,
                message: "Ordre invalide."
            });
        }

        const result = await db.query(
            `
            UPDATE chapitres

            SET
                formation_id = $1,
                titre = $2,
                description = $3,
                ordre = $4,
                statut = $5

            WHERE id = $6

            RETURNING *
            `,
            [
                formation_id,
                titre.trim(),
                description,
                ordreNumber,
                statut,
                id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Chapitre introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Chapitre modifié avec succès.",
            chapitre: result.rows[0]
        });

    } catch (error) {
        console.error("ERREUR UPDATE CHAPITRE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de modifier le chapitre."
        });
    }
};


// ============================================
// SUPPRIMER UN CHAPITRE
// ============================================

exports.deleteChapitre = async (req, res) => {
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
            DELETE FROM chapitres
            WHERE id = $1
            RETURNING id
            `,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Chapitre introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Chapitre supprimé avec succès."
        });

    } catch (error) {
        console.error("ERREUR DELETE CHAPITRE :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de supprimer le chapitre."
        });
    }
};