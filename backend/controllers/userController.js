
const db = require("../config/database");
const bcrypt = require("bcryptjs");

// =============================================
// CONFIGURATION ET FONCTIONS UTILITAIRES
// =============================================

const STATUTS_VALIDES = ["actif", "attente", "bloque"];

const normaliserEmail = (email) => {
    return String(email || "").trim().toLowerCase();
};

const validerId = (id) => {
    return /^\d+$/.test(String(id)) &&
        Number.isSafeInteger(Number(id)) &&
        Number(id) > 0;
};

const emailValide = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const validerNom = (nom) => {
    return typeof nom === "string" &&
        nom.trim().length >= 2 &&
        nom.trim().length <= 100;
};

const validerTelephone = (telephone) => {
    return telephone === undefined ||
        telephone === null ||
        (
            typeof telephone === "string" &&
            telephone.trim().length <= 30
        );
};

// =============================================
// LISTE DES UTILISATEURS
// =============================================

exports.getUsers = async (req, res) => {
    try {
        const page = Math.max(
            1,
            Math.floor(Number(req.query.page) || 1)
        );

        const limit = Math.min(
            100,
            Math.max(1, Math.floor(Number(req.query.limit) || 8))
        );

        const offset = (page - 1) * limit;

        const recherche = String(
            req.query.recherche || ""
        ).trim().slice(0, 100);

        const role = String(req.query.role || "").trim();
        const statut = String(req.query.statut || "").trim();

        if (role && !["admin", "user"].includes(role)) {
            return res.status(400).json({
                success: false,
                message: "Rôle invalide."
            });
        }

        if (statut && !STATUTS_VALIDES.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const values = [];
        const conditions = [];

        if (recherche) {
            values.push(`%${recherche}%`);

            conditions.push(
                `(nom ILIKE $${values.length}
                OR email ILIKE $${values.length})`
            );
        }

        if (role) {
            values.push(role);
            conditions.push(`role = $${values.length}`);
        }

        if (statut) {
            values.push(statut);
            conditions.push(`statut = $${values.length}`);
        }

        const where = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const count = await db.query(
            `SELECT COUNT(*) AS total
             FROM users
             ${where}`,
            values
        );

        const result = await db.query(
            `SELECT
                id,
                nom,
                email,
                telephone,
                role,
                statut,
                photo,
                created_at
             FROM users
             ${where}
             ORDER BY created_at DESC
             LIMIT $${values.length + 1}
             OFFSET $${values.length + 2}`,
            [...values, limit, offset]
        );

        const statsResult = await db.query(`
            SELECT
                COUNT(*) AS total,
                COUNT(*) FILTER (
                    WHERE statut = 'actif'
                ) AS actifs,
                COUNT(*) FILTER (
                    WHERE statut = 'attente'
                ) AS attente,
                COUNT(*) FILTER (
                    WHERE statut = 'bloque'
                ) AS bloques
            FROM users
            WHERE role = 'admin'
        `);

        const stats = statsResult.rows[0];

        const total = Number(count.rows[0].total);

        return res.json({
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
                pages: Math.max(1, Math.ceil(total / limit))
            }
        });

    } catch (error) {
        console.error("Erreur getUsers :", error.message);

        return res.status(500).json({
            success: false,
            message: "Erreur lors du chargement des utilisateurs."
        });
    }
};

// =============================================
// CRÉER UN ADMINISTRATEUR
// =============================================

exports.createUser = async (req, res) => {
    try {
        const {
            nom,
            email,
            telephone,
            mot_de_passe,
            statut
        } = req.body;

        if (!validerNom(nom)) {
            return res.status(400).json({
                success: false,
                message: "Le nom doit contenir entre 2 et 100 caractères."
            });
        }

        if (
            typeof email !== "string" ||
            !emailValide(normaliserEmail(email))
        ) {
            return res.status(400).json({
                success: false,
                message: "Adresse email invalide."
            });
        }

        if (!validerTelephone(telephone)) {
            return res.status(400).json({
                success: false,
                message: "Numéro de téléphone invalide."
            });
        }

        if (
            typeof mot_de_passe !== "string" ||
            mot_de_passe.length < 8 ||
            Buffer.byteLength(mot_de_passe, "utf8") > 72
        ) {
            return res.status(400).json({
                success: false,
                message: "Le mot de passe doit contenir au moins 8 caractères et respecter la limite de sécurité."
            });
        }

        const emailNormalise = normaliserEmail(email);

        const selectedStatus = STATUTS_VALIDES.includes(statut)
            ? statut
            : "actif";

        const passwordHash = await bcrypt.hash(
            mot_de_passe,
            12
        );

        const result = await db.query(
            `INSERT INTO users (
                nom,
                email,
                telephone,
                role,
                statut,
                password
            )
            VALUES ($1, $2, $3, 'admin', $4, $5)
            RETURNING
                id,
                nom,
                email,
                telephone,
                role,
                statut,
                created_at`,
            [
                nom.trim(),
                emailNormalise,
                telephone ? telephone.trim() : null,
                selectedStatus,
                passwordHash
            ]
        );

        return res.status(201).json({
            success: true,
            message: "Administrateur créé avec succès.",
            user: result.rows[0]
        });

    } catch (error) {
        console.error("Erreur createUser :", error.message);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Cette adresse email existe déjà."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la création de l'administrateur."
        });
    }
};

// =============================================
// MODIFIER UN ADMINISTRATEUR
// =============================================

exports.updateUser = async (req, res) => {
    let client;

    try {
        const { id } = req.params;

        const {
            nom,
            email,
            telephone,
            statut
        } = req.body;

        if (!validerId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant administrateur invalide."
            });
        }

        if (!validerNom(nom)) {
            return res.status(400).json({
                success: false,
                message: "Nom invalide."
            });
        }

        if (
            typeof email !== "string" ||
            !emailValide(normaliserEmail(email))
        ) {
            return res.status(400).json({
                success: false,
                message: "Adresse email invalide."
            });
        }

        if (!validerTelephone(telephone)) {
            return res.status(400).json({
                success: false,
                message: "Téléphone invalide."
            });
        }

        if (!STATUTS_VALIDES.includes(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        if (
            Number(req.user.id) === Number(id) &&
            statut !== "actif"
        ) {
            return res.status(403).json({
                success: false,
                message: "Vous ne pouvez pas désactiver votre propre compte."
            });
        }

        client = await db.connect();

        await client.query("BEGIN");

        // Sérialiser les modifications sensibles des administrateurs.
        await client.query(
            "SELECT pg_advisory_xact_lock($1)",
            [73519001]
        );

        const currentResult = await client.query(
            `SELECT id, statut
             FROM users
             WHERE id = $1 AND role = 'admin'
             FOR UPDATE`,
            [id]
        );

        if (currentResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Administrateur introuvable."
            });
        }

        const currentUser = currentResult.rows[0];

        // Empêcher la désactivation du dernier administrateur actif.
        if (
            currentUser.statut === "actif" &&
            statut !== "actif"
        ) {
            const countResult = await client.query(`
                SELECT COUNT(*) AS total
                FROM users
                WHERE role = 'admin'
                  AND statut = 'actif'
            `);

            if (Number(countResult.rows[0].total) <= 1) {
                await client.query("ROLLBACK");

                return res.status(403).json({
                    success: false,
                    message: "Impossible de désactiver le dernier administrateur actif."
                });
            }
        }

        const result = await client.query(
            `UPDATE users
             SET nom = $1,
                 email = $2,
                 telephone = $3,
                 statut = $4
             WHERE id = $5
               AND role = 'admin'
             RETURNING
                id,
                nom,
                email,
                telephone,
                role,
                statut,
                created_at`,
            [
                nom.trim(),
                normaliserEmail(email),
                telephone ? telephone.trim() : null,
                statut,
                id
            ]
        );

        // Révoquer toutes les sessions si le compte est désactivé.
        if (statut !== "actif") {
            await client.query(
                `UPDATE user_sessions
                 SET revoked = TRUE
                 WHERE user_id = $1
                   AND revoked = FALSE`,
                [id]
            );
        }

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Administrateur modifié avec succès.",
            user: result.rows[0]
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Erreur updateUser :", error.message);

        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Cette adresse email est déjà utilisée."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la modification."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

// =============================================
// MODIFIER LE STATUT D'UN ADMINISTRATEUR
// =============================================

exports.updateUserStatus = async (req, res) => {
    let client;

    try {
        const { id } = req.params;
        const { statut } = req.body;

        if (!validerId(id)) {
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

        if (
            Number(req.user.id) === Number(id) &&
            statut !== "actif"
        ) {
            return res.status(403).json({
                success: false,
                message: "Vous ne pouvez pas désactiver votre propre compte."
            });
        }

        client = await db.connect();

        await client.query("BEGIN");

        await client.query(
            "SELECT pg_advisory_xact_lock($1)",
            [73519001]
        );

        const currentResult = await client.query(
            `SELECT id, statut
             FROM users
             WHERE id = $1
               AND role = 'admin'
             FOR UPDATE`,
            [id]
        );

        if (currentResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Administrateur introuvable."
            });
        }

        const currentUser = currentResult.rows[0];

        if (
            currentUser.statut === "actif" &&
            statut !== "actif"
        ) {
            const countResult = await client.query(`
                SELECT COUNT(*) AS total
                FROM users
                WHERE role = 'admin'
                  AND statut = 'actif'
            `);

            if (Number(countResult.rows[0].total) <= 1) {
                await client.query("ROLLBACK");

                return res.status(403).json({
                    success: false,
                    message: "Impossible de désactiver le dernier administrateur actif."
                });
            }
        }

        const result = await client.query(
            `UPDATE users
             SET statut = $1
             WHERE id = $2
               AND role = 'admin'
             RETURNING id, nom, email, statut`,
            [statut, id]
        );

        if (statut !== "actif") {
            await client.query(
                `UPDATE user_sessions
                 SET revoked = TRUE
                 WHERE user_id = $1
                   AND revoked = FALSE`,
                [id]
            );
        }

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Statut modifié avec succès.",
            user: result.rows[0]
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error(
            "Erreur updateUserStatus :",
            error.message
        );

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la modification du statut."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};

// =============================================
// SUPPRIMER UN ADMINISTRATEUR
// =============================================

exports.deleteUser = async (req, res) => {
    let client;

    try {
        const { id } = req.params;

        if (!validerId(id)) {
            return res.status(400).json({
                success: false,
                message: "Identifiant administrateur invalide."
            });
        }

        if (Number(req.user.id) === Number(id)) {
            return res.status(403).json({
                success: false,
                message: "Vous ne pouvez pas supprimer votre propre compte."
            });
        }

        client = await db.connect();

        await client.query("BEGIN");

        await client.query(
            "SELECT pg_advisory_xact_lock($1)",
            [73519001]
        );

        const currentResult = await client.query(
            `SELECT id, statut
             FROM users
             WHERE id = $1
               AND role = 'admin'
             FOR UPDATE`,
            [id]
        );

        if (currentResult.rows.length === 0) {
            await client.query("ROLLBACK");

            return res.status(404).json({
                success: false,
                message: "Administrateur introuvable."
            });
        }

        const currentUser = currentResult.rows[0];

        if (currentUser.statut === "actif") {
            const countResult = await client.query(`
                SELECT COUNT(*) AS total
                FROM users
                WHERE role = 'admin'
                  AND statut = 'actif'
            `);

            if (Number(countResult.rows[0].total) <= 1) {
                await client.query("ROLLBACK");

                return res.status(403).json({
                    success: false,
                    message: "Impossible de supprimer le dernier administrateur actif."
                });
            }
        }

        // Révoquer les sessions avant la suppression.
        await client.query(
            `UPDATE user_sessions
             SET revoked = TRUE
             WHERE user_id = $1
               AND revoked = FALSE`,
            [id]
        );

        await client.query(
            `DELETE FROM users
             WHERE id = $1
               AND role = 'admin'`,
            [id]
        );

        await client.query("COMMIT");

        return res.json({
            success: true,
            message: "Administrateur supprimé avec succès."
        });

    } catch (error) {
        if (client) {
            await client.query("ROLLBACK").catch(() => {});
        }

        console.error("Erreur deleteUser :", error.message);

        return res.status(500).json({
            success: false,
            message: "Erreur lors de la suppression."
        });

    } finally {
        if (client) {
            client.release();
        }
    }
};