const db = require("../config/database");
const bcrypt = require("bcryptjs");

// ======================================================
// CONFIGURATION
// ======================================================

const STATUTS_VALIDES = ["actif", "attente", "bloque"];

const BCRYPT_ROUNDS = 12;

// Verrou PostgreSQL partagé par les opérations administrateur
const ADMIN_LOCK_ID = 741852963;

// ======================================================
// VALIDATION
// ======================================================

const verifierId = (id) => {
    const numero = Number(id);

    return Number.isSafeInteger(numero) && numero > 0;
};

const normaliserEmail = (email) => {
    if (typeof email !== "string") return null;

    const valeur = email.trim().toLowerCase();

    if (
        valeur.length > 254 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valeur)
    ) {
        return null;
    }

    return valeur;
};

const validerNom = (nom) => {
    return (
        typeof nom === "string" &&
        nom.trim().length >= 1 &&
        nom.trim().length <= 100
    );
};

const validerStatut = (statut) => {
    return STATUTS_VALIDES.includes(statut);
};

// ======================================================
// TRANSACTION AVEC VERROU ADMINISTRATEUR
// ======================================================

const executerTransactionAdmin = async (callback) => {
    const client = await db.connect();

    try {
        await client.query("BEGIN");

        // Empêche plusieurs opérations sensibles simultanées
        await client.query(
            "SELECT pg_advisory_xact_lock($1)",
            [ADMIN_LOCK_ID]
        );

        const resultat = await callback(client);

        await client.query("COMMIT");

        return resultat;

    } catch (error) {
        await client.query("ROLLBACK");
        throw error;

    } finally {
        client.release();
    }
};

// ======================================================
// VÉRIFIER LE NOMBRE D'ADMINISTRATEURS ACTIFS
// ======================================================

const compterAdministrateursActifs = async (client) => {
    const result = await client.query(`
        SELECT COUNT(*) AS total
        FROM users
        WHERE LOWER(role) = 'admin'
        AND statut = 'actif'
    `);

    return Number(result.rows[0].total);
};

// ======================================================
// VÉRIFIER QU'IL RESTERA UN ADMINISTRATEUR ACTIF
// ======================================================

const protegerDernierAdministrateur = async (client) => {
    const total = await compterAdministrateursActifs(client);

    if (total <= 1) {
        const error = new Error(
            "Impossible : vous devez conserver au moins un administrateur actif."
        );

        error.status = 409;

        throw error;
    }
};

// ======================================================
// RÉVOQUER LES SESSIONS D'UN ADMINISTRATEUR
// ======================================================

const revoquerSessionsAdmin = async (client, userId) => {
    await client.query(
        `
        UPDATE user_sessions
        SET revoked = TRUE
        WHERE user_id = $1
        AND revoked = FALSE
        `,
        [userId]
    );
};

// ======================================================
// GESTION DES ERREURS
// ======================================================

const gererErreur = (res, error, operation) => {
    console.error(`Erreur ${operation} :`, error);

    if (error.status) {
        return res.status(error.status).json({
            success: false,
            message: error.message
        });
    }

    if (error.code === "23505") {
        return res.status(409).json({
            success: false,
            message: "Cette adresse email est déjà utilisée."
        });
    }

    return res.status(500).json({
        success: false,
        message: "Une erreur interne est survenue."
    });
};

// ======================================================
// LISTE DES ADMINISTRATEURS
// ======================================================

const getAdministrateurs = async (req, res) => {
    try {
        const page = Math.max(
            parseInt(req.query.page, 10) || 1,
            1
        );

        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 8, 1),
            100
        );

        const offset = (page - 1) * limit;

        const recherche =
            typeof req.query.recherche === "string"
                ? req.query.recherche.trim()
                : "";

        const statut =
            typeof req.query.statut === "string"
                ? req.query.statut.trim()
                : "";

        const conditions = [
            "LOWER(role) = 'admin'"
        ];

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

        if (statut && validerStatut(statut)) {
            params.push(statut);

            conditions.push(
                `statut = $${params.length}`
            );
        }

        const where = conditions.join(" AND ");

        const totalResult = await db.query(
            `
            SELECT COUNT(*) AS total
            FROM users
            WHERE ${where}
            `,
            params
        );

        const total = Number(totalResult.rows[0].total);

        const result = await db.query(
            `
            SELECT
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
            OFFSET $${params.length + 2}
            `,
            [...params, limit, offset]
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
        return gererErreur(
            res,
            error,
            "getAdministrateurs"
        );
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

        if (!validerNom(nom)) {
            return res.status(400).json({
                success: false,
                message: "Le nom est obligatoire."
            });
        }

        const emailNormalise = normaliserEmail(email);

        if (!emailNormalise) {
            return res.status(400).json({
                success: false,
                message: "Adresse email invalide."
            });
        }

        if (
            typeof motDePasse !== "string" ||
            motDePasse.length < 8 ||
            motDePasse.length > 128
        ) {
            return res.status(400).json({
                success: false,
                message: "Le mot de passe doit contenir entre 8 et 128 caractères."
            });
        }

        if (statut !== undefined && !validerStatut(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const statutFinal = statut || "actif";

        const passwordHash = await bcrypt.hash(
            motDePasse,
            BCRYPT_ROUNDS
        );

        const user = await executerTransactionAdmin(
            async (client) => {

                const existe = await client.query(
                    `
                    SELECT id
                    FROM users
                    WHERE LOWER(email) = $1
                    `,
                    [emailNormalise]
                );

                if (existe.rows.length > 0) {
                    const error = new Error(
                        "Cette adresse email existe déjà."
                    );

                    error.status = 409;

                    throw error;
                }

                const result = await client.query(
                    `
                    INSERT INTO users (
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
                        created_at
                    `,
                    [
                        nom.trim(),
                        typeof prenom === "string"
                            ? prenom.trim()
                            : "",
                        telephone || null,
                        emailNormalise,
                        passwordHash,
                        statutFinal
                    ]
                );

                return result.rows[0];
            }
        );

        return res.status(201).json({
            success: true,
            message: "Administrateur créé avec succès.",
            user
        });

    } catch (error) {
        return gererErreur(
            res,
            error,
            "createAdministrateur"
        );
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

        if (!validerNom(nom)) {
            return res.status(400).json({
                success: false,
                message: "Le nom est obligatoire."
            });
        }

        const emailNormalise = normaliserEmail(email);

        if (!emailNormalise) {
            return res.status(400).json({
                success: false,
                message: "Adresse email invalide."
            });
        }

        if (statut !== undefined && !validerStatut(statut)) {
            return res.status(400).json({
                success: false,
                message: "Statut invalide."
            });
        }

        const user = await executerTransactionAdmin(
            async (client) => {

                const actuel = await client.query(
                    `
                    SELECT id, statut
                    FROM users
                    WHERE id = $1
                    AND LOWER(role) = 'admin'
                    FOR UPDATE
                    `,
                    [id]
                );

                if (actuel.rows.length === 0) {
                    const error = new Error(
                        "Administrateur introuvable."
                    );

                    error.status = 404;

                    throw error;
                }

                const ancienStatut = actuel.rows[0].statut;
                const nouveauStatut = statut ?? ancienStatut;

                if (
                    Number(req.user.id) === Number(id) &&
                    nouveauStatut !== "actif"
                ) {
                    const error = new Error(
                        "Vous ne pouvez pas désactiver votre propre compte."
                    );

                    error.status = 403;

                    throw error;
                }

                if (
                    ancienStatut === "actif" &&
                    nouveauStatut !== "actif"
                ) {
                    await protegerDernierAdministrateur(client);
                }

                const result = await client.query(
                    `
                    UPDATE users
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
                        created_at
                    `,
                    [
                        nom.trim(),
                        typeof prenom === "string"
                            ? prenom.trim()
                            : "",
                        telephone || null,
                        emailNormalise,
                        nouveauStatut,
                        id
                    ]
                );

                if (nouveauStatut !== "actif") {
                    await revoquerSessionsAdmin(client, id);
                }

                return result.rows[0];
            }
        );

        return res.status(200).json({
            success: true,
            message: "Administrateur modifié avec succès.",
            user
        });

    } catch (error) {
        return gererErreur(
            res,
            error,
            "updateAdministrateur"
        );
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

        if (!validerStatut(statut)) {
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
                message: "Vous ne pouvez pas bloquer votre propre compte."
            });
        }

        const user = await executerTransactionAdmin(
            async (client) => {

                const actuel = await client.query(
                    `
                    SELECT id, statut
                    FROM users
                    WHERE id = $1
                    AND LOWER(role) = 'admin'
                    FOR UPDATE
                    `,
                    [id]
                );

                if (actuel.rows.length === 0) {
                    const error = new Error(
                        "Administrateur introuvable."
                    );

                    error.status = 404;

                    throw error;
                }

                if (
                    actuel.rows[0].statut === "actif" &&
                    statut !== "actif"
                ) {
                    await protegerDernierAdministrateur(client);
                }

                const result = await client.query(
                    `
                    UPDATE users
                    SET statut = $1
                    WHERE id = $2
                    AND LOWER(role) = 'admin'
                    RETURNING
                        id,
                        nom,
                        prenom,
                        email,
                        role,
                        statut
                    `,
                    [statut, id]
                );

                if (statut !== "actif") {
                    await revoquerSessionsAdmin(client, id);
                }

                return result.rows[0];
            }
        );

        return res.status(200).json({
            success: true,
            message: "Statut modifié avec succès.",
            user
        });

    } catch (error) {
        return gererErreur(
            res,
            error,
            "updateStatutAdministrateur"
        );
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

        await executerTransactionAdmin(
            async (client) => {

                const actuel = await client.query(
                    `
                    SELECT id, statut
                    FROM users
                    WHERE id = $1
                    AND LOWER(role) = 'admin'
                    FOR UPDATE
                    `,
                    [id]
                );

                if (actuel.rows.length === 0) {
                    const error = new Error(
                        "Administrateur introuvable."
                    );

                    error.status = 404;

                    throw error;
                }

                if (actuel.rows[0].statut === "actif") {
                    await protegerDernierAdministrateur(client);
                }

                // Révoquer les sessions avant suppression
                await revoquerSessionsAdmin(client, id);

                const result = await client.query(
                    `
                    DELETE FROM users
                    WHERE id = $1
                    AND LOWER(role) = 'admin'
                    RETURNING id
                    `,
                    [id]
                );

                if (result.rows.length === 0) {
                    const error = new Error(
                        "Administrateur introuvable."
                    );

                    error.status = 404;

                    throw error;
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "Administrateur supprimé avec succès."
        });

    } catch (error) {
        return gererErreur(
            res,
            error,
            "deleteAdministrateur"
        );
    }
};

// ======================================================
// EXPORTATION
// ======================================================

module.exports = {
    getAdministrateurs,
    createAdministrateur,
    updateAdministrateur,
    updateStatutAdministrateur,
    deleteAdministrateur
};