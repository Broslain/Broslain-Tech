const db = require("../config/database");
const bcrypt = require("bcryptjs");

// ======================================================
// CONFIGURATION
// ======================================================

const validStatuts = ["actif", "inactif", "suspendu"];

const normalizeStatus = (status) => {
    const value = String(status || "actif").trim().toLowerCase();

    return validStatuts.includes(value) ? value : null;
};

const isValidId = (id) => {
    return Number.isInteger(Number(id)) && Number(id) > 0;
};

const isValidEmail = (email) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(email || "").trim());
};

const asyncHandler = (fn) => {
    return async (req, res) => {
        try {
            await fn(req, res);
        } catch (error) {
            console.error("Erreur adminController :", error);

            if (!res.headersSent) {
                res.status(500).json({
                    success: false,
                    message: "Une erreur interne est survenue.",
                });
            }
        }
    };
};

// ======================================================
// VÉRIFIER L'EXISTENCE D'UNE TABLE
// ======================================================

const tableExists = async (tableName) => {
    const result = await db.query(
        `SELECT to_regclass($1) AS table_name`,
        [`public.${tableName}`]
    );

    return Boolean(result.rows[0]?.table_name);
};

// ======================================================
// VÉRIFIER L'EXISTENCE D'UNE COLONNE
// ======================================================

const columnExists = async (tableName, columnName) => {
    const result = await db.query(
        `
        SELECT EXISTS (
            SELECT 1
            FROM information_schema.columns
            WHERE table_schema = 'public'
              AND table_name = $1
              AND column_name = $2
        ) AS exists
        `,
        [tableName, columnName]
    );

    return result.rows[0].exists;
};

// ======================================================
// COMPTER LES ENREGISTREMENTS D'UNE TABLE
// ======================================================

const countTable = async (tableName, condition = "") => {
    const allowedTables = [
        "users",
        "contacts",
        "messages",
        "devis",
        "produits",
        "formations",
        "articles",
        "commandes",
        "admin_notifications",
    ];

    if (!allowedTables.includes(tableName)) {
        return 0;
    }

    if (!(await tableExists(tableName))) {
        return 0;
    }

    const result = await db.query(
        `SELECT COUNT(*)::INTEGER AS total FROM "${tableName}" ${condition}`
    );

    return result.rows[0].total || 0;
};

// ======================================================
// STATISTIQUES DU TABLEAU DE BORD
// ======================================================

exports.getStats = asyncHandler(async (req, res) => {
    const [
        totalUsers,
        totalAdmins,
        totalContacts,
        totalMessages,
        totalDevis,
        totalProduits,
        totalFormations,
        totalArticles,
        totalNotifications,
    ] = await Promise.all([
        countTable("users", "WHERE role = 'user'"),
        countTable("users", "WHERE role = 'admin'"),
        countTable("contacts"),
        countTable("messages"),
        countTable("devis"),
        countTable("produits"),
        countTable("formations"),
        countTable("articles"),
        countTable("admin_notifications"),
    ]);

    const stats = {
        utilisateurs: totalUsers,
        administrateurs: totalAdmins,
        contacts: totalContacts,
        messages: totalMessages,
        devis: totalDevis,
        produits: totalProduits,
        formations: totalFormations,
        articles: totalArticles,
        notifications: totalNotifications,
    };

    res.status(200).json({
        success: true,
        stats,
    });
});

// ======================================================
// RÉCUPÉRER LES UTILISATEURS
// ======================================================

// ======================================================
// RÉCUPÉRER LES UTILISATEURS
// ======================================================

exports.getUsers = asyncHandler(async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const limit = Math.min(
        Math.max(parseInt(req.query.limit, 10) || 10, 1),
        100
    );

    const offset = (page - 1) * limit;

    // Compatibilité avec les deux noms de paramètres
    const search = String(
        req.query.search || req.query.recherche || ""
    ).trim();

    const statut = String(req.query.statut || "").trim();

    const conditions = ["role = 'user'"];
    const params = [];

    // Recherche
    if (search) {
        params.push(`%${search}%`);
        const index = params.length;

        conditions.push(`
            (
                nom ILIKE $${index}
                OR prenom ILIKE $${index}
                OR email ILIKE $${index}
                OR telephone ILIKE $${index}
            )
        `);
    }

    // Filtre par statut
    if (validStatuts.includes(statut)) {
        params.push(statut);
        conditions.push(`statut = $${params.length}`);
    }

    const where = `WHERE ${conditions.join(" AND ")}`;

    // Total des utilisateurs correspondant aux filtres
    const totalResult = await db.query(
        `
        SELECT COUNT(*)::INTEGER AS total
        FROM users
        ${where}
        `,
        params
    );

    const total = totalResult.rows[0].total;

    // Liste des utilisateurs
    const usersResult = await db.query(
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
        ${where}
        ORDER BY id DESC
        LIMIT $${params.length + 1}
        OFFSET $${params.length + 2}
        `,
        [...params, limit, offset]
    );

    // Statistiques générales : tous les utilisateurs
    const statsResult = await db.query(`
        SELECT
            COUNT(*)::INTEGER AS total,

            COUNT(*) FILTER (
                WHERE statut = 'actif'
            )::INTEGER AS actifs,

            COUNT(*) FILTER (
                WHERE statut = 'inactif'
            )::INTEGER AS attente,

            COUNT(*) FILTER (
                WHERE statut = 'suspendu'
            )::INTEGER AS bloques

        FROM users
        WHERE role = 'user'
    `);

    const totalPages = Math.ceil(total / limit);

    res.status(200).json({
        success: true,
        users: usersResult.rows,
        stats: statsResult.rows[0],
        pagination: {
            page,
            limit,
            total,
            totalPages,
            pages: totalPages
        }
    });
});
// ======================================================
// MODIFIER LE STATUT D'UN UTILISATEUR
// ======================================================

exports.updateUserStatus = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const statut = normalizeStatus(req.body.statut);

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Identifiant utilisateur invalide.",
        });
    }

    if (!statut) {
        return res.status(400).json({
            success: false,
            message: "Statut invalide.",
        });
    }

    const result = await db.query(
        `
        UPDATE users
        SET statut = $1
        WHERE id = $2
          AND role = 'user'
        RETURNING id, nom, prenom, email, statut
        `,
        [statut, id]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Utilisateur introuvable.",
        });
    }

    res.status(200).json({
        success: true,
        message: "Statut de l'utilisateur modifié.",
        user: result.rows[0],
    });
});

// ======================================================
// MODIFIER UN UTILISATEUR
// ======================================================

exports.updateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { nom, prenom, telephone, email, statut } = req.body;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Identifiant invalide.",
        });
    }

    if (!nom || !String(nom).trim()) {
        return res.status(400).json({
            success: false,
            message: "Le nom est obligatoire.",
        });
    }

    if (!email || !isValidEmail(email)) {
        return res.status(400).json({
            success: false,
            message: "Adresse email invalide.",
        });
    }

    const normalizedStatus = statut !== undefined
        ? normalizeStatus(statut)
        : null;

    if (statut !== undefined && !normalizedStatus) {
        return res.status(400).json({
            success: false,
            message: "Statut invalide.",
        });
    }

    const result = await db.query(
        `
        UPDATE users
        SET
            nom = $1,
            prenom = COALESCE($2, prenom),
            telephone = $3,
            email = $4,
            statut = COALESCE($5, statut)
        WHERE id = $6
          AND role = 'user'
        RETURNING id, nom, prenom, telephone, email, statut
        `,
        [
            String(nom).trim(),
            prenom !== undefined ? String(prenom).trim() : null,
            telephone ? String(telephone).trim() : null,
            String(email).trim().toLowerCase(),
            normalizedStatus,
            id,
        ]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Utilisateur introuvable.",
        });
    }

    res.status(200).json({
        success: true,
        message: "Utilisateur modifié avec succès.",
        user: result.rows[0],
    });
});

// ======================================================
// SUPPRIMER UN UTILISATEUR
// ======================================================

exports.deleteUser = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Identifiant invalide.",
        });
    }

    const result = await db.query(
        `
        DELETE FROM users
        WHERE id = $1
          AND role = 'user'
        RETURNING id
        `,
        [id]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Utilisateur introuvable.",
        });
    }

    res.status(200).json({
        success: true,
        message: "Utilisateur supprimé avec succès.",
    });
});

// ======================================================
// RÉCUPÉRER LES ADMINISTRATEURS
// ======================================================

exports.getAdministrateurs = asyncHandler(async (req, res) => {
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

    const limit = Math.min(
        Math.max(parseInt(req.query.limit, 10) || 10, 1),
        100
    );

    const offset = (page - 1) * limit;
    const search = String(req.query.search || "").trim();
    const statut = String(req.query.statut || "").trim();

    const conditions = ["role = 'admin'"];
    const params = [];

    if (search) {
        params.push(`%${search}%`);

        conditions.push(`
            (
                nom ILIKE $${params.length}
                OR prenom ILIKE $${params.length}
                OR email ILIKE $${params.length}
                OR telephone ILIKE $${params.length}
            )
        `);
    }

    if (statut && validStatuts.includes(statut)) {
        params.push(statut);
        conditions.push(`statut = $${params.length}`);
    }

    const where = `WHERE ${conditions.join(" AND ")}`;

    const totalResult = await db.query(
        `SELECT COUNT(*)::INTEGER AS total FROM users ${where}`,
        params
    );

    const total = totalResult.rows[0].total;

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
        ${where}
        ORDER BY id DESC
        LIMIT $${params.length + 1}
        OFFSET $${params.length + 2}
        `,
        [...params, limit, offset]
    );

    const statsResult = await db.query(`
        SELECT
            COUNT(*)::INTEGER AS total,
            COUNT(*) FILTER (
                WHERE statut = 'actif'
            )::INTEGER AS actifs,
            COUNT(*) FILTER (
                WHERE statut = 'inactif'
            )::INTEGER AS inactifs,
            COUNT(*) FILTER (
                WHERE statut = 'suspendu'
            )::INTEGER AS suspendus
        FROM users
        WHERE role = 'admin'
    `);

    res.status(200).json({
        success: true,
        administrateurs: result.rows,
        users: result.rows,
        stats: statsResult.rows[0],
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit),
        },
    });
});

// ======================================================
// CRÉER UN ADMINISTRATEUR
// ======================================================

exports.createAdministrateur = asyncHandler(async (req, res) => {
    const {
        nom,
        prenom,
        telephone,
        email,
        password,
        mot_de_passe,
        statut,
    } = req.body;

    // --------------------------------------------------
    // NORMALISATION DES DONNÉES
    // --------------------------------------------------

    const nomNormalise = String(nom || "").trim();

    // IMPORTANT :
    // prenom ne doit jamais être NULL.
    // La colonne users.prenom est NOT NULL.
    const prenomNormalise = String(prenom || "").trim();

    const telephoneNormalise = String(telephone || "").trim();

    const emailNormalise = String(email || "").trim().toLowerCase();

    const passwordNormalise = String(
        password || mot_de_passe || ""
    );

    const statutNormalise = normalizeStatus(statut || "actif");

    // --------------------------------------------------
    // VALIDATIONS
    // --------------------------------------------------

    if (!nomNormalise) {
        return res.status(400).json({
            success: false,
            message: "Le nom est obligatoire.",
        });
    }

    if (!emailNormalise || !isValidEmail(emailNormalise)) {
        return res.status(400).json({
            success: false,
            message: "Adresse email invalide.",
        });
    }

    if (!passwordNormalise || passwordNormalise.length < 8) {
        return res.status(400).json({
            success: false,
            message: "Le mot de passe doit contenir au moins 8 caractères.",
        });
    }

    if (!statutNormalise) {
        return res.status(400).json({
            success: false,
            message: "Statut invalide.",
        });
    }

    // --------------------------------------------------
    // VÉRIFIER SI L'EMAIL EXISTE
    // --------------------------------------------------

    const existingUser = await db.query(
        "SELECT id FROM users WHERE LOWER(email) = $1",
        [emailNormalise]
    );

    if (existingUser.rowCount > 0) {
        return res.status(409).json({
            success: false,
            message: "Cette adresse email est déjà utilisée.",
        });
    }

    // --------------------------------------------------
    // HASHER LE MOT DE PASSE
    // --------------------------------------------------

    const hashedPassword = await bcrypt.hash(
        passwordNormalise,
        12
    );

    // --------------------------------------------------
    // INSERTION DANS USERS
    // --------------------------------------------------

    const result = await db.query(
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
            nomNormalise,
            prenomNormalise,
            telephoneNormalise || null,
            emailNormalise,
            hashedPassword,
            statutNormalise,
        ]
    );

    res.status(201).json({
        success: true,
        message: "Administrateur créé avec succès.",
        administrateur: result.rows[0],
    });
});

// ======================================================
// MODIFIER UN ADMINISTRATEUR
// ======================================================

exports.updateAdministrateur = asyncHandler(async (req, res) => {
    const { id } = req.params;

    const {
        nom,
        prenom,
        telephone,
        email,
        password,
        mot_de_passe,
        statut,
    } = req.body;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Identifiant administrateur invalide.",
        });
    }

    const nomNormalise = String(nom || "").trim();

    const emailNormalise = String(email || "").trim().toLowerCase();

    if (!nomNormalise) {
        return res.status(400).json({
            success: false,
            message: "Le nom est obligatoire.",
        });
    }

    if (!emailNormalise || !isValidEmail(emailNormalise)) {
        return res.status(400).json({
            success: false,
            message: "Adresse email invalide.",
        });
    }

    const normalizedStatus = statut !== undefined
        ? normalizeStatus(statut)
        : null;

    if (statut !== undefined && !normalizedStatus) {
        return res.status(400).json({
            success: false,
            message: "Statut invalide.",
        });
    }

    // Vérifier l'existence de l'administrateur.
    const adminExists = await db.query(
        `
        SELECT id
        FROM users
        WHERE id = $1
          AND role = 'admin'
        `,
        [id]
    );

    if (adminExists.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Administrateur introuvable.",
        });
    }

    // Vérifier si l'email est déjà utilisé par un autre compte.
    const emailExists = await db.query(
        `
        SELECT id
        FROM users
        WHERE LOWER(email) = $1
          AND id <> $2
        `,
        [emailNormalise, id]
    );

    if (emailExists.rowCount > 0) {
        return res.status(409).json({
            success: false,
            message: "Cette adresse email est déjà utilisée.",
        });
    }

    let hashedPassword = null;

    const newPassword = String(password || mot_de_passe || "");

    if (newPassword) {
        if (newPassword.length < 8) {
            return res.status(400).json({
                success: false,
                message: "Le mot de passe doit contenir au moins 8 caractères.",
            });
        }

        hashedPassword = await bcrypt.hash(newPassword, 12);
    }

    // IMPORTANT :
    // Si prenom est absent, on conserve l'ancien.
    // Si prenom est une chaîne vide, on enregistre "".
    // On n'envoie jamais NULL dans la colonne prenom.

    const prenomNormalise = prenom !== undefined
        ? String(prenom).trim()
        : null;

    const telephoneNormalise = telephone !== undefined
        ? String(telephone).trim() || null
        : null;

    const result = await db.query(
        `
        UPDATE users
        SET
            nom = $1,
            prenom = COALESCE($2, prenom),
            telephone = CASE
                WHEN $3::BOOLEAN THEN $4
                ELSE telephone
            END,
            email = $5,
            statut = COALESCE($6, statut),
            password = COALESCE($7, password)
        WHERE id = $8
          AND role = 'admin'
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
            nomNormalise,
            prenomNormalise,
            telephone !== undefined,
            telephoneNormalise,
            emailNormalise,
            normalizedStatus,
            hashedPassword,
            id,
        ]
    );

    res.status(200).json({
        success: true,
        message: "Administrateur modifié avec succès.",
        administrateur: result.rows[0],
    });
});

// ======================================================
// MODIFIER LE STATUT D'UN ADMINISTRATEUR
// ======================================================

exports.updateStatutAdministrateur = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const statut = normalizeStatus(req.body.statut);

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Identifiant administrateur invalide.",
        });
    }

    if (!statut) {
        return res.status(400).json({
            success: false,
            message: "Statut invalide.",
        });
    }

    const currentAdminId = Number(req.user?.id);

    if (currentAdminId === Number(id) && statut !== "actif") {
        return res.status(403).json({
            success: false,
            message: "Vous ne pouvez pas désactiver votre propre compte.",
        });
    }

    const result = await db.query(
        `
        UPDATE users
        SET statut = $1
        WHERE id = $2
          AND role = 'admin'
        RETURNING id, nom, prenom, email, statut
        `,
        [statut, id]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Administrateur introuvable.",
        });
    }

    res.status(200).json({
        success: true,
        message: "Statut de l'administrateur modifié.",
        administrateur: result.rows[0],
    });
});

// ======================================================
// SUPPRIMER UN ADMINISTRATEUR
// ======================================================

exports.deleteAdministrateur = asyncHandler(async (req, res) => {
    const { id } = req.params;

    if (!isValidId(id)) {
        return res.status(400).json({
            success: false,
            message: "Identifiant administrateur invalide.",
        });
    }

    const currentAdminId = Number(req.user?.id);

    if (currentAdminId === Number(id)) {
        return res.status(403).json({
            success: false,
            message: "Vous ne pouvez pas supprimer votre propre compte.",
        });
    }

    const result = await db.query(
        `
        DELETE FROM users
        WHERE id = $1
          AND role = 'admin'
        RETURNING id
        `,
        [id]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Administrateur introuvable.",
        });
    }

    res.status(200).json({
        success: true,
        message: "Administrateur supprimé avec succès.",
    });
});

// ======================================================
// RÉCUPÉRER LE PROFIL DE L'ADMINISTRATEUR CONNECTÉ
// ======================================================

exports.getMonProfil = asyncHandler(async (req, res) => {
    const adminId = Number(req.user?.id);

    if (!isValidId(adminId)) {
        return res.status(401).json({
            success: false,
            message: "Session administrateur invalide."
        });
    }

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
        WHERE id = $1
          AND role = 'admin'
        LIMIT 1
        `,
        [adminId]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Profil administrateur introuvable."
        });
    }

    res.status(200).json({
        success: true,
        user: result.rows[0]
    });
});


// ======================================================
// MODIFIER LE PROFIL DE L'ADMINISTRATEUR CONNECTÉ
// ======================================================

exports.updateMonProfil = asyncHandler(async (req, res) => {
    const adminId = Number(req.user?.id);

    const {
        nom,
        prenom,
        telephone,
        email
    } = req.body;

    if (!isValidId(adminId)) {
        return res.status(401).json({
            success: false,
            message: "Session administrateur invalide."
        });
    }

    const nomNormalise = String(nom || "").trim();
    const prenomNormalise = String(prenom || "").trim();
    const emailNormalise = String(email || "").trim().toLowerCase();
    const telephoneNormalise = String(telephone || "").trim();

    if (!nomNormalise || !prenomNormalise) {
        return res.status(400).json({
            success: false,
            message: "Le nom et le prénom sont obligatoires."
        });
    }

    if (!isValidEmail(emailNormalise)) {
        return res.status(400).json({
            success: false,
            message: "Adresse e-mail invalide."
        });
    }

    // Vérifier que l'adresse e-mail n'appartient pas à un autre compte
    const emailExists = await db.query(
        `
        SELECT id
        FROM users
        WHERE LOWER(email) = $1
          AND id <> $2
        LIMIT 1
        `,
        [emailNormalise, adminId]
    );

    if (emailExists.rowCount > 0) {
        return res.status(409).json({
            success: false,
            message: "Cette adresse e-mail est déjà utilisée."
        });
    }

    const result = await db.query(
        `
        UPDATE users
        SET
            nom = $1,
            prenom = $2,
            telephone = $3,
            email = $4
        WHERE id = $5
          AND role = 'admin'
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
            nomNormalise,
            prenomNormalise,
            telephoneNormalise || null,
            emailNormalise,
            adminId
        ]
    );

    if (result.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Administrateur introuvable."
        });
    }

    res.status(200).json({
        success: true,
        message: "Votre profil a été modifié avec succès.",
        user: result.rows[0]
    });
});


// ======================================================
// CHANGER LE MOT DE PASSE DE L'ADMINISTRATEUR CONNECTÉ
// ======================================================

exports.updateMonMotDePasse = asyncHandler(async (req, res) => {
    const adminId = Number(req.user?.id);

    const {
        ancienMotDePasse,
        nouveauMotDePasse,
        confirmationMotDePasse
    } = req.body;

    if (!isValidId(adminId)) {
        return res.status(401).json({
            success: false,
            message: "Session administrateur invalide."
        });
    }

    if (
        !ancienMotDePasse ||
        !nouveauMotDePasse ||
        !confirmationMotDePasse
    ) {
        return res.status(400).json({
            success: false,
            message: "Tous les champs du mot de passe sont obligatoires."
        });
    }

    if (nouveauMotDePasse.length < 8) {
        return res.status(400).json({
            success: false,
            message: "Le nouveau mot de passe doit contenir au moins 8 caractères."
        });
    }

    if (nouveauMotDePasse !== confirmationMotDePasse) {
        return res.status(400).json({
            success: false,
            message: "Les deux nouveaux mots de passe ne correspondent pas."
        });
    }

    if (ancienMotDePasse === nouveauMotDePasse) {
        return res.status(400).json({
            success: false,
            message: "Le nouveau mot de passe doit être différent de l'ancien."
        });
    }

    const adminResult = await db.query(
        `
        SELECT id, password
        FROM users
        WHERE id = $1
          AND role = 'admin'
        LIMIT 1
        `,
        [adminId]
    );

    if (adminResult.rowCount === 0) {
        return res.status(404).json({
            success: false,
            message: "Administrateur introuvable."
        });
    }

    const admin = adminResult.rows[0];

    const passwordValid = await bcrypt.compare(
        ancienMotDePasse,
        admin.password
    );

    if (!passwordValid) {
        return res.status(400).json({
            success: false,
            message: "L'ancien mot de passe est incorrect."
        });
    }

    const hashedPassword = await bcrypt.hash(
        nouveauMotDePasse,
        12
    );

    await db.query(
        `
        UPDATE users
        SET password = $1
        WHERE id = $2
          AND role = 'admin'
        `,
        [hashedPassword, adminId]
    );

    res.status(200).json({
        success: true,
        message: "Votre mot de passe a été modifié avec succès."
    });
});