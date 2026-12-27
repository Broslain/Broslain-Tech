const db = require("../config/database");
const bcrypt = require("bcryptjs");

const STATUTS_VALIDES = ["actif", "attente", "bloque"];

const verifierId = (id) => {
    return Number.isInteger(Number(id)) && Number(id) > 0;
};

// ======================================================
// LISTE DES ADMINISTRATEURS
// ======================================================

const getAdministrateurs = async (req, res) => {
    try {
        const page = Math.max(parseInt(req.query.page) || 1, 1);
        const limit = Math.min(Math.max(parseInt(req.query.limit) || 8, 1), 100);
        const offset = (page - 1) * limit;

        const recherche = (req.query.recherche || "").trim();
        const statut = (req.query.statut || "").trim();

        const conditions = ["LOWER(role) = 'admin'"];
        const params = [];

        if (recherche) {
            params.push(`%${recherche}%`);

            conditions.push(`
                (
                    nom ILIKE $${params.length}
                    OR prenom ILIKE $${params.length}
                    OR email ILIKE $${params.length}
                    OR telephone ILIKE $${params.length}
                )
            `);
        }

        if (statut && STATUTS_VALIDES.includes(statut)) {
            params.push(statut);
            conditions.push(`statut = $${params.length}`);
        }

        const where = conditions.join(" AND ");

        const totalResult = await db.query(
            `SELECT COUNT(*) AS total
             FROM users
             WHERE ${where}`,
            params
        );

        const total = Number(totalResult.rows[0].total);

        const result = await db.query(
            `SELECT
                id,
                nom,
                prenom,
                telephone,
                email,
                role,
                statut,
                created_at
             FROM users
             WHERE ${where}
             ORDER BY id DESC
             LIMIT $${params.length + 1}
             OFFSET $${params.length + 2}`,
            [...params, limit, offset]
        );

        const statsResult = await db.query(`
            SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE statut = 'actif') AS actifs,
                COUNT(*) FILTER (WHERE statut = 'attente') AS attente,
                COUNT(*) FILTER (WHERE statut = 'bloque') AS bloques
            FROM users
            WHERE LOWER(role) = 'admin'
        `);

        const stats = statsResult.rows[0];

        return res.status(200).json({
            success: true,
            users: result.rows,
            stats: {
                total: Number(stats.total),
                actifs: Number(stats.actifs),
                attente: Number(stats.attente),
                bloques: Number(stats.bloques)
            },
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit)
            }
        });

    } catch (error) {
        console.error("Erreur getAdministrateurs :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de charger les administrateurs."
        });
    }
};

// ======================================================
// CRÉER UN ADMINISTRATEUR
// ======================================================

const createAdministrateur = async (req, res) => {
    try {
        const {
            nom,
            prenom,
            telephone,
            email,
            mot_de_passe,
            password,
            statut
        } = req.body;

        const motDePasse = mot_de_passe || password;

        if (!nom || !email || !motDePasse) {
            return res.status(400).json({
                success: false,
                message: "Le nom, l'email et le mot de passe sont obligatoires."
            });
        }

        if (String(motDePasse).length < 8) {
            return res.status(400).json({
                success: false,
                message: "Le mot de passe doit contenir au moins 8 caractères."
            });
        }

        const emailNormalise = email.trim().toLowerCase();

        const existe = await db.query(
            "SELECT id FROM users WHERE LOWER(email) = $1",
            [emailNormalise]
        );

        if (existe.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Cette adresse email existe déjà."
            });
        }

        const statutFinal = STATUTS_VALIDES.includes(statut)
            ? statut
            : "actif";

        const passwordHash = await bcrypt.hash(motDePasse, 12);

        const result = await db.query(
            `INSERT INTO users (
                nom,
                prenom,
                telephone,
                email,
                password,
                role,
                statut
            )
            VALUES ($1, $2, $3, $4, $5, 'admin', $6)
            RETURNING
                id,
                nom,
                prenom,
                telephone,
                email,
                role,
                statut,
                created_at`,
            [
                nom.trim(),
                (prenom || "").trim(),
                telephone || null,
                emailNormalise,
                passwordHash,
                statutFinal
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Administrateur créé avec succès.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur createAdministrateur :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la création de l'administrateur."
        });
    }
};

// ======================================================
// MODIFIER UN ADMINISTRATEUR
// ======================================================

const updateAdministrateur = async (req, res) => {
    try {
        const { id } = req.params;

        const {
            nom,
            prenom,
            telephone,
            email,
            statut
        } = req.body;

        if (!verifierId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        if (!nom || !email) {
            return res.status(400).json({
                success: false,
                message: "Le nom et l'email sont obligatoires."
            });
        }

        const emailNormalise = email.trim().toLowerCase();

        const existe = await db.query(
            `SELECT id
             FROM users
             WHERE LOWER(email) = $1
             AND id <> $2`,
            [emailNormalise, id]
        );

        if (existe.rows.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Cette adresse email est déjà utilisée."
            });
        }

        const statutFinal = STATUTS_VALIDES.includes(statut)
            ? statut
            : "actif";

        const result = await db.query(
            `UPDATE users
             SET
                nom = $1,
                prenom = $2,
                telephone = $3,
                email = $4,
                statut = $5
             WHERE id = $6
             AND LOWER(role) = 'admin'
             RETURNING
                id,
                nom,
                prenom,
                telephone,
                email,
                role,
                statut,
                created_at`,
            [
                nom.trim(),
                (prenom || "").trim(),
                telephone || null,
                emailNormalise,
                statutFinal,
                id
            ]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Administrateur introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Administrateur modifié avec succès.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur updateAdministrateur :", error);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la modification."
        });
    }
};

// ======================================================
// MODIFIER LE STATUT D'UN ADMINISTRATEUR
// ======================================================

const updateStatutAdministrateur = async (req, res) => {
    try {
        const { id } = req.params;
        const { statut } = req.body;

        if (!verifierId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        if (!STATUTS_VALIDES.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        if (Number(req.user.id) === Number(id) && statut !== "actif") {
            return res.status(403).json({
                success: false,
                message: "Vous ne pouvez pas bloquer votre propre compte."
            });
        }

        const result = await db.query(
            `UPDATE users
             SET statut = $1
             WHERE id = $2
             AND LOWER(role) = 'admin'
             RETURNING id, nom, prenom, email, role, statut`,
            [statut, id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Administrateur introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Statut modifié avec succès.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur updateStatutAdministrateur :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de modifier le statut."
        });
    }
};

// ======================================================
// SUPPRIMER UN ADMINISTRATEUR
// ======================================================

const deleteAdministrateur = async (req, res) => {
    try {
        const { id } = req.params;

        if (!verifierId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant invalide."
            });
        }

        if (Number(req.user.id) === Number(id)) {
            return res.status(403).json({
                success: false,
                message: "Vous ne pouvez pas supprimer votre propre compte."
            });
        }

        const result = await db.query(
            `DELETE FROM users
             WHERE id = $1
             AND LOWER(role) = 'admin'
             RETURNING id`,
            [id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Administrateur introuvable."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Administrateur supprimé avec succès."
        });

    } catch (error) {
        console.error("Erreur deleteAdministrateur :", error);

        return res.status(500).json({
            success: false,
            message: "Impossible de supprimer cet administrateur."
        });
    }
};

module.exports = {
    getAdministrateurs,
    createAdministrateur,
    updateAdministrateur,
    updateStatutAdministrateur,
    deleteAdministrateur
};